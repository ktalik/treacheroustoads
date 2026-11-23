#!/usr/bin/env python3
"""The Issue Reaper: a GitHub App that picks up an issue and works it as an AI agent.

One runner for both environments. `run` claims an issue with the app's token, runs Claude Code
headless in a worktree on its own branch, then pushes the branch and opens the pull request as
the app. `poll` is the local loop around `run`; the GitHub Actions workflow calls `run` once per
event. See README.md next to this file. Python 3 standard library, plus `openssl` (the JWT's
RS256 signature), `git` and `claude`.
"""

import argparse
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(HERE, "config")
PROMPT_PATH = os.path.join(HERE, "prompt.md")
WORKFLOW_PATH = os.path.join(HERE, "..", "..", "..", ".github", "workflows", "issue-reaper.yml")
API = "https://api.github.com"
ENVIRONMENTS = ("local", "ci")
CONFIG_KEYS = (
    "ENVIRONMENT_SWITCH", "APP_ID", "APP_SLUG", "BOT_ID", "REPOSITORY", "BASE_BRANCH", "MODEL",
    "TRIGGER_LABEL", "WORKING_LABEL", "DONE_LABEL", "PRIVATE_KEY_FILE",
    "LOCAL_PERMISSION_MODE", "WORKTREES",
)
# What the app has to be granted on the repository for `run` to do its job.
NEEDED_PERMISSIONS = {"contents": "write", "issues": "write", "pull_requests": "write",
                      "metadata": "read", "actions_variables": "read"}
WRITE_ACCESS = ("admin", "maintain", "write")
# Never handed to the Claude Code session: every GitHub write goes through this runner.
SECRET_ENV = ("GH_TOKEN", "GITHUB_TOKEN", "GH_ENTERPRISE_TOKEN", "REAPER_PRIVATE_KEY")
LABEL_COLOURS = {"TRIGGER_LABEL": "5319e7", "WORKING_LABEL": "fbca04", "DONE_LABEL": "0e8a16"}


class ReaperError(Exception):
    pass


class UsageError(ReaperError):
    pass


# --- configuration -----------------------------------------------------------------------

def parse_config(text, environ):
    """KEY=value lines and `#` comments; an environment variable of the same name wins."""
    cfg = {}
    for n, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if "=" not in line:
            raise UsageError("config line %d: expected KEY=value, got %r" % (n, raw))
        key, value = line.split("=", 1)
        key = key.strip()
        if key not in CONFIG_KEYS:
            raise UsageError("config line %d: unknown key %s" % (n, key))
        if key in cfg:
            raise UsageError("config line %d: %s given twice" % (n, key))
        cfg[key] = value.strip()
    for key in CONFIG_KEYS:
        if environ.get(key):
            cfg[key] = environ[key]
        if not cfg.get(key):
            raise UsageError("config: %s is missing" % key)
    return cfg


def load_config():
    with open(CONFIG_PATH, encoding="utf-8") as f:
        return parse_config(f.read(), os.environ)


def bot_login(cfg):
    return cfg["APP_SLUG"] + "[bot]"


def bot_email(cfg):
    return "%s+%s@users.noreply.github.com" % (cfg["BOT_ID"], bot_login(cfg))


# --- the prompt --------------------------------------------------------------------------

def fill(template, values):
    """Each `{name}` replaced once; a placeholder with no value is an error, never a blank.
    Values are not scanned again, so braces in an issue's text stay as written."""
    def one(m):
        if m.group(1) not in values:
            raise ReaperError("prompt.md: no value for {%s}" % m.group(1))
        return str(values[m.group(1)])
    return re.sub(r"\{(\w+)\}", one, template)


def render_comments(comments, cfg):
    shown = [c for c in comments if (c.get("user") or {}).get("login") != bot_login(cfg)]
    if not shown:
        return "(No comments.)"
    parts = ["### Comments, oldest first"]
    for c in shown:
        parts.append("**@%s** wrote:\n\n%s" % (c["user"]["login"], (c.get("body") or "").strip()))
    return "\n\n".join(parts)


def render_prompt(cfg, issue, comments, branch, port):
    with open(PROMPT_PATH, encoding="utf-8") as f:
        template = f.read()
    return fill(template, {
        "app_slug": cfg["APP_SLUG"], "repository": cfg["REPOSITORY"], "base": cfg["BASE_BRANCH"],
        "number": issue["number"], "title": issue["title"], "url": issue["html_url"],
        "author": issue["user"]["login"], "body": (issue.get("body") or "(No description.)").strip(),
        "comments": render_comments(comments, cfg), "branch": branch, "port": port,
    })


def parse_status(message):
    """The agent's final message starts with `STATUS: done` or `STATUS: blocked`."""
    lines = (message or "").strip().splitlines()
    while lines and not lines[0].strip():
        lines.pop(0)
    if lines:
        m = re.fullmatch(r"\**STATUS:\s*(done|blocked)\**", lines[0].strip(), re.I)
        if m:
            return m.group(1).lower(), "\n".join(lines[1:]).strip()
    return "unknown", (message or "").strip()


# --- which issues qualify ----------------------------------------------------------------

def label_names(issue):
    return [l["name"] if isinstance(l, dict) else l for l in issue.get("labels", [])]


def triggered(issue, cfg):
    # The label only: GitHub does not let an issue be assigned to this app (checked 2026-11-23).
    return cfg["TRIGGER_LABEL"] in label_names(issue)


def eligibility(issue, cfg):
    """(True, "") when the reaper should pick the issue up, else (False, why not)."""
    if "pull_request" in issue:
        return False, "it is a pull request"
    if issue.get("state") != "open":
        return False, "it is closed"
    if not triggered(issue, cfg):
        return False, "it is not labelled %s" % cfg["TRIGGER_LABEL"]
    for key in ("WORKING_LABEL", "DONE_LABEL"):
        if cfg[key] in label_names(issue):
            return False, "it is labelled %r" % cfg[key]
    return True, ""


# --- GitHub ------------------------------------------------------------------------------

def b64url(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


class Key:
    """The app's private key as a file openssl can read: the configured file, or the
    REAPER_PRIVATE_KEY secret written to a private temporary file for as long as it is needed."""

    def __init__(self, cfg):
        self.temp = None
        pem = os.environ.get("REAPER_PRIVATE_KEY", "").strip()
        if pem:
            fd, self.path = tempfile.mkstemp(prefix="reaper-key-", suffix=".pem")
            with os.fdopen(fd, "w") as f:
                f.write(pem + "\n")
            self.temp = self.path
        else:
            self.path = os.path.expanduser(cfg["PRIVATE_KEY_FILE"])
            if not os.path.isfile(self.path):
                raise ReaperError(
                    "no private key: %s does not exist and REAPER_PRIVATE_KEY is not set "
                    "(download one from the app's settings page, see README.md)" % self.path)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        if self.temp:
            os.remove(self.temp)


def app_jwt(app_id, key_path, now=None):
    """An RS256 JWT for the app, valid ten minutes (GitHub's limit), backdated for clock skew."""
    now = int(time.time() if now is None else now)
    header = b64url(json.dumps({"alg": "RS256", "typ": "JWT"}).encode())
    payload = b64url(json.dumps({"iat": now - 60, "exp": now + 540, "iss": str(app_id)}).encode())
    signing_input = (header + "." + payload).encode()
    if not shutil.which("openssl"):
        raise ReaperError("openssl is not on PATH; it signs the app's JWT")
    out = subprocess.run(["openssl", "dgst", "-sha256", "-sign", key_path],
                         input=signing_input, capture_output=True)
    if out.returncode != 0:
        raise ReaperError("openssl could not sign with %s: %s" % (key_path, out.stderr.decode().strip()))
    return header + "." + payload + "." + b64url(out.stdout)


class GitHubError(ReaperError):
    def __init__(self, status, method, path, message):
        super().__init__("GitHub %s %s: %s %s" % (method, path, status, message))
        self.status = status


def api(method, path, token, body=None):
    url = path if path.startswith("http") else API + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        "Authorization": "Bearer " + token,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "issue-reaper",
    })
    if data is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = resp.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        try:
            message = json.loads(e.read()).get("message", "")
        except ValueError:
            message = e.reason
        raise GitHubError(e.code, method, path, message) from None
    except urllib.error.URLError as e:
        raise ReaperError("GitHub %s %s: %s" % (method, path, e.reason)) from None


def api_pages(path, token):
    sep = "&" if "?" in path else "?"
    page, items = 1, []
    while True:
        batch = api("GET", "%s%sper_page=100&page=%d" % (path, sep, page), token)
        items.extend(batch)
        if len(batch) < 100:
            return items
        page += 1


class App:
    """The app's view of one repository: its installation, and a token kept fresh (an
    installation token lasts an hour, and a run can outlast it)."""

    def __init__(self, cfg):
        self.cfg = cfg
        self.repo = cfg["REPOSITORY"]
        self._token, self._expires = None, 0
        self.installation = None

    def jwt(self):
        with Key(self.cfg) as key:
            return app_jwt(self.cfg["APP_ID"], key.path)

    def token(self):
        if self._token and time.time() < self._expires - 300:
            return self._token
        jwt = self.jwt()
        try:
            self.installation = api("GET", "/repos/%s/installation" % self.repo, jwt)
        except GitHubError as e:
            if e.status == 404:
                raise ReaperError(
                    "the app is not installed on %s: install it at "
                    "https://github.com/apps/%s/installations/new" % (self.repo, self.cfg["APP_SLUG"]))
            raise
        got = api("POST", "/app/installations/%d/access_tokens" % self.installation["id"], jwt,
                  {"repositories": [self.repo.split("/")[1]]})
        self._token, self._expires = got["token"], time.time() + 3600
        return self._token

    def call(self, method, path, body=None):
        return api(method, path.replace("{repo}", self.repo), self.token(), body)

    def comment(self, number, text):
        self.call("POST", "/repos/{repo}/issues/%d/comments" % number, {"body": text})

    def add_label(self, number, name):
        self.call("POST", "/repos/{repo}/issues/%d/labels" % number, {"labels": [name]})

    def remove_label(self, number, name):
        try:
            self.call("DELETE", "/repos/{repo}/issues/%d/labels/%s" % (number, urllib.parse.quote(name, safe="")))
        except GitHubError as e:
            if e.status != 404:
                raise

    def ensure_labels(self):
        made = []
        for key, colour in LABEL_COLOURS.items():
            try:
                self.call("POST", "/repos/{repo}/labels", {"name": self.cfg[key], "color": colour,
                          "description": "The Issue Reaper (%s)" % self.cfg["APP_SLUG"]})
                made.append(self.cfg[key])
            except GitHubError as e:
                if e.status != 422:  # 422: it exists already
                    raise
        return made

    def has_write_access(self, login):
        try:
            got = self.call("GET", "/repos/{repo}/collaborators/%s/permission" % urllib.parse.quote(login))
        except GitHubError as e:
            if e.status == 404:
                return False
            raise
        return got.get("permission") in WRITE_ACCESS


def environment(cfg, app=None):
    """Where the agent works: the repository variable ENVIRONMENT_SWITCH names, `ci`, or
    `local` when it says so or is unset. A workflow hands the value in as an environment
    variable of the same name; anywhere else it is read with the app's token. A variable, not
    a file, because the workflow's job-level `if:` can read it before any runner starts."""
    name = cfg["ENVIRONMENT_SWITCH"]
    value = os.environ.get(name)
    if value is None:
        try:
            value = (app or App(cfg)).call("GET", "/repos/{repo}/actions/variables/%s" % name)["value"]
        except GitHubError as e:
            if e.status == 404:
                value = ""
            elif e.status == 403:
                raise ReaperError("the app cannot read the repository variable %s: grant it "
                                  "Variables: Read-only in the app's settings" % name)
            else:
                raise
    value = value.strip() or "local"
    if value not in ENVIRONMENTS:
        raise UsageError("the repository variable %s is %r, expected local or ci" % (name, value))
    return value


# --- git ---------------------------------------------------------------------------------

def git(args, cwd, env=None, check=True):
    out = subprocess.run(["git"] + args, cwd=cwd, env=env, capture_output=True, text=True)
    if check and out.returncode != 0:
        raise ReaperError("git %s: %s" % (" ".join(args), (out.stderr or out.stdout).strip()))
    return out.stdout.strip()


def repo_root():
    return git(["rev-parse", "--show-toplevel"], HERE)


def authed_git_env(token):
    """git config through the environment only, so nothing is written to .git/config: the
    app's token as the Authorization header for github.com."""
    env = dict(os.environ)
    basic = base64.b64encode(("x-access-token:" + token).encode()).decode()
    pairs = [("http.https://github.com/.extraheader", "AUTHORIZATION: basic " + basic)]
    env["GIT_CONFIG_COUNT"] = str(len(pairs))
    for i, (k, v) in enumerate(pairs):
        env["GIT_CONFIG_KEY_%d" % i], env["GIT_CONFIG_VALUE_%d" % i] = k, v
    env["GIT_TERMINAL_PROMPT"] = "0"
    return env


def remote_url(cfg):
    return "https://github.com/%s.git" % cfg["REPOSITORY"]


def prepare_worktree(cfg, app, root, number):
    """The issue's branch in its own worktree: resumed when it already exists here, else made
    from the pushed branch (an earlier run), else from the base."""
    branch = "reaper/issue-%d" % number
    worktrees = cfg["WORKTREES"]
    if not os.path.isabs(worktrees):
        worktrees = os.path.normpath(os.path.join(root, worktrees))
    path = os.path.join(worktrees, "issue-%d" % number)
    env = authed_git_env(app.token())
    base = cfg["BASE_BRANCH"]
    git(["fetch", "--quiet", remote_url(cfg), "+refs/heads/%s:refs/remotes/origin/%s" % (base, base)], root, env)
    pushed = git(["ls-remote", "--heads", remote_url(cfg), branch], root, env)
    if pushed:
        git(["fetch", "--quiet", remote_url(cfg), "+refs/heads/%s:refs/remotes/origin/%s" % (branch, branch)], root, env)
    if os.path.isdir(path):
        return branch, path, git(["rev-parse", "HEAD"], path)
    os.makedirs(worktrees, exist_ok=True)
    has_local = git(["rev-parse", "--verify", "--quiet", "refs/heads/" + branch], root, check=False)
    if has_local:
        git(["worktree", "add", "--quiet", path, branch], root)
    else:
        start = "origin/" + (branch if pushed else base)
        git(["worktree", "add", "--quiet", "-b", branch, path, start], root)
    return branch, path, git(["rev-parse", "HEAD"], path)


# --- the agent ---------------------------------------------------------------------------

def agent_env(cfg, port, gh_config_dir):
    env = {k: v for k, v in os.environ.items() if k not in SECRET_ENV}
    name, email = bot_login(cfg), bot_email(cfg)
    env.update({"GIT_AUTHOR_NAME": name, "GIT_AUTHOR_EMAIL": email,
                "GIT_COMMITTER_NAME": name, "GIT_COMMITTER_EMAIL": email,
                "TT_PORT": str(port),
                # An empty gh config: the session cannot reach GitHub as the person running it either.
                "GH_CONFIG_DIR": gh_config_dir})
    return env


def run_agent(cfg, environment, prompt, cwd, port, max_minutes):
    if not shutil.which("claude"):
        raise ReaperError("claude (Claude Code) is not on PATH")
    mode = cfg["LOCAL_PERMISSION_MODE"] if environment == "local" else "bypassPermissions"
    cmd = ["claude", "-p", "--model", cfg["MODEL"], "--permission-mode", mode,
           "--output-format", "json"]
    with tempfile.TemporaryDirectory(prefix="reaper-gh-") as gh_dir:
        try:
            out = subprocess.run(cmd, cwd=cwd, env=agent_env(cfg, port, gh_dir), input=prompt,
                                 stdout=subprocess.PIPE, text=True,
                                 timeout=max_minutes * 60 if max_minutes else None)
        except subprocess.TimeoutExpired:
            return {"result": "The run was stopped after %d minutes." % max_minutes, "is_error": True}
    try:
        got = json.loads(out.stdout)
    except ValueError:
        got = {"result": out.stdout.strip(), "is_error": True}
    if out.returncode != 0:
        got["is_error"] = True
    return got


# --- run ---------------------------------------------------------------------------------

def run_url():
    if os.environ.get("GITHUB_RUN_ID"):
        return "%s/%s/actions/runs/%s" % (os.environ.get("GITHUB_SERVER_URL", "https://github.com"),
                                          os.environ["GITHUB_REPOSITORY"], os.environ["GITHUB_RUN_ID"])
    return None


def where(environment):
    if environment == "ci":
        url = run_url()
        return "GitHub CI" + (" ([run](%s))" % url if url else "")
    return "Claude Code on a local machine"


def open_pull_request(app, cfg, number, title, branch, status, text, environment, model_note):
    closing = "Closes #%d." % number if status == "done" else "Part of #%d (blocked, see the issue)." % number
    body = "%s\n\n%s\n\n---\nWorked by `%s` (%s) in %s.%s" % (
        text or "(The agent left no description.)", closing, cfg["APP_SLUG"], cfg["MODEL"],
        where(environment), model_note)
    try:
        pr = app.call("POST", "/repos/{repo}/pulls", {
            "title": "#%d: %s" % (number, title), "head": branch, "base": cfg["BASE_BRANCH"],
            "body": body, "draft": status != "done"})
        return pr["html_url"], True
    except GitHubError as e:
        if e.status != 422:
            raise
        owner = cfg["REPOSITORY"].split("/")[0]
        existing = app.call("GET", "/repos/{repo}/pulls?state=open&head=%s:%s" % (owner, urllib.parse.quote(branch)))
        if not existing:
            raise
        app.comment(existing[0]["number"], "Another run on #%d:\n\n%s" % (number, body))
        return existing[0]["html_url"], False


def cmd_run(cfg, args):
    app, number = App(cfg), args.issue
    configured = environment(cfg, app)
    if configured != args.environment:
        print("The Issue Reaper works in %s (%s), not %s: nothing to do."
              % (configured, cfg["ENVIRONMENT_SWITCH"], args.environment))
        return 0
    issue = app.call("GET", "/repos/{repo}/issues/%d" % number)
    ok, why = eligibility(issue, cfg)
    if not ok and not args.force:
        print("Issue #%d is not for the reaper: %s." % (number, why))
        return 0
    author = issue["user"]["login"]
    if not app.has_write_access(author):
        app.comment(number, "I only work on issues opened by someone with write access to this "
                            "repository; @%s does not have it." % author)
        app.add_label(number, cfg["DONE_LABEL"])
        return 0

    app.add_label(number, cfg["WORKING_LABEL"])
    app.comment(number, "Picked up by `%s` (%s), working in %s. I will open a pull request from "
                        "`reaper/issue-%d` when I am done." % (cfg["APP_SLUG"], cfg["MODEL"], where(args.environment), number))
    print("Working on #%d: %s" % (number, issue["title"]), flush=True)
    worktree = None
    try:
        root = repo_root()
        branch, worktree, start = prepare_worktree(cfg, app, root, number)
        comments = app.call("GET", "/repos/{repo}/issues/%d/comments?per_page=100" % number)
        port = 8800 + number % 100
        prompt = render_prompt(cfg, issue, comments, branch, port)
        got = run_agent(cfg, args.environment, prompt, worktree, port, args.max_minutes)
        status, text = parse_status(got.get("result", ""))
        if got.get("is_error") and status == "unknown":
            status = "failed"
        cost = got.get("total_cost_usd")
        note = (" Session cost reported by Claude Code: $%.2f." % cost) if isinstance(cost, (int, float)) else ""
        commits = int(git(["rev-list", "--count", start + "..HEAD"], worktree) or 0)
        dirty = git(["status", "--porcelain"], worktree)
        print("Agent finished: status %s, %d new commit(s)%s" % (status, commits, ", uncommitted changes left" if dirty else ""), flush=True)

        pr_url = None
        if commits or git(["rev-list", "--count", "origin/%s..HEAD" % cfg["BASE_BRANCH"]], worktree) != "0":
            git(["push", "--quiet", remote_url(cfg), "HEAD:refs/heads/" + branch], worktree, authed_git_env(app.token()))
            pr_url, _ = open_pull_request(app, cfg, number, issue["title"], branch, status, text,
                                          args.environment, note)
        lines = []
        if status == "done":
            lines.append("Done: %s" % pr_url if pr_url else "Done, but the run made no commits.")
        elif status == "blocked":
            lines.append("I am blocked and need an answer before I can go on.")
        else:
            lines.append("The run ended without a status line (%s)." % ("an error" if status == "failed" else "unknown"))
        if status != "done" or not pr_url:
            if text:
                lines.append(text)
            if pr_url:
                lines.append("What I committed so far: %s" % pr_url)
            lines.append("To run me again, answer here and remove `%s`." % cfg["DONE_LABEL"])
        if dirty:
            lines.append("Uncommitted changes were left in the worktree and not pushed.")
        app.comment(number, "\n\n".join(lines))
        if pr_url and not dirty:
            git(["worktree", "remove", worktree], root, check=False)
        return 0 if status == "done" else 1
    except Exception as e:
        app.comment(number, "The run failed before it could finish: `%s`.%s" % (
            str(e).replace("`", "'"), "\n\nThe worktree is kept at `%s`." % worktree if worktree else ""))
        raise
    finally:
        # The trigger label stays for good: it says the issue was handed to a reaper (this one
        # or a successor); `reaper: done` says the run is over.
        app.remove_label(number, cfg["WORKING_LABEL"])
        app.add_label(number, cfg["DONE_LABEL"])


# --- the other commands ------------------------------------------------------------------

def pending(cfg, app):
    issues = api_pages("/repos/%s/issues?state=open" % cfg["REPOSITORY"], app.token())
    return [i for i in issues if eligibility(i, cfg)[0]]


def cmd_pending(cfg, args):
    app = App(cfg)
    for issue in pending(cfg, app):
        print("#%d  %s" % (issue["number"], issue["title"]))
    return 0


def cmd_poll(cfg, args):
    app = App(cfg)
    if environment(cfg, app) != "local":
        raise UsageError("%s is ci: the local poller only runs when it is local" % cfg["ENVIRONMENT_SWITCH"])
    while True:
        # Read again every round: the switch can be flipped while the poller runs.
        for issue in (pending(cfg, app) if environment(cfg, app) == "local" else []):
            try:
                cmd_run(cfg, argparse.Namespace(issue=issue["number"], environment="local",
                                                force=False, max_minutes=args.max_minutes))
            except Exception as e:  # noqa: BLE001 (one issue failing must not stop the loop)
                print("#%d failed: %s" % (issue["number"], e), file=sys.stderr, flush=True)
        if args.once:
            return 0
        time.sleep(args.every)


def cmd_labels(cfg, args):
    made = App(cfg).ensure_labels()
    print("Created: %s" % ", ".join(made) if made else "All three labels exist.")
    return 0


def cmd_token(cfg, args):
    print(App(cfg).token())
    return 0


def cmd_environment(cfg, args):
    print(environment(cfg))
    return 0


def cmd_check(cfg, args):
    """Every precondition of a run, in order; spends nothing and writes nothing."""
    failures = []

    def report(ok, what, fix=""):
        print("  %s %s%s" % ("ok  " if ok else "FAIL", what, "" if ok else "\n       " + fix))
        if not ok:
            failures.append(what)
        return ok

    print("Issue Reaper %s (app %s) on %s" % (cfg["APP_SLUG"], cfg["APP_ID"], cfg["REPOSITORY"]))
    report(bool(shutil.which("openssl")), "openssl on PATH", "install OpenSSL (Git for Windows ships one)")
    report(bool(shutil.which("git")), "git on PATH")
    report(bool(shutil.which("claude")), "claude on PATH", "install Claude Code")
    try:
        with Key(cfg):
            have_key = report(True, "private key")
    except ReaperError as e:
        have_key = report(False, "private key", str(e))
    if have_key:
        app = App(cfg)
        try:
            me = api("GET", "/app", app.jwt())
            report(me.get("slug") == cfg["APP_SLUG"], "the key belongs to %s" % cfg["APP_SLUG"],
                   "it belongs to %s" % me.get("slug"))
            app.token()
            report(True, "installed on %s (installation %d)" % (cfg["REPOSITORY"], app.installation["id"]))
            granted = app.installation.get("permissions", {})
            for name, level in NEEDED_PERMISSIONS.items():
                has = granted.get(name)
                report(has == level or (level == "read" and has == "write"), "permission %s: %s" % (name, level),
                       "granted: %s; change it in the app's settings, then accept it on the installation" % has)
            names = [l["name"] for l in api_pages("/repos/%s/labels" % cfg["REPOSITORY"], app.token())]
            for key in LABEL_COLOURS:
                report(cfg[key] in names, "label %r" % cfg[key], "run: reaper.py labels")
            where_now = environment(cfg, app)
            report(True, "works in %s (repository variable %s)" % (where_now, cfg["ENVIRONMENT_SWITCH"]))
        except ReaperError as e:
            report(False, "GitHub", str(e))
            where_now = None
    if have_key and where_now == "ci":
        print("  (CI also needs the repository secrets REAPER_PRIVATE_KEY and CLAUDE_CODE_OAUTH_TOKEN;"
              " the API cannot read them back, see `gh secret list`.)")
    print("All good." if not failures else "%d problem(s)." % len(failures))
    return 0 if not failures else 1


# --- self-test ---------------------------------------------------------------------------

def self_test():
    """No network: the config, the prompt, eligibility, the status line, the JWT, the workflow."""
    results = []

    def case(name, fn):
        try:
            fn()
            results.append((name, None))
        except Exception as e:  # noqa: BLE001 (a failing case is any exception)
            results.append((name, e))

    def raises(fn, kind=ReaperError):
        try:
            fn()
        except kind:
            return
        raise AssertionError("did not raise")

    with open(CONFIG_PATH, encoding="utf-8") as f:
        text = f.read()
    cfg = parse_config(text, {})

    case("the committed config parses", lambda: None)
    case("an environment variable wins", lambda: assert_eq(parse_config(text, {"MODEL": "m"})["MODEL"], "m"))

    def switch(value):
        name = cfg["ENVIRONMENT_SWITCH"]
        os.environ[name] = value
        try:
            return environment(cfg)
        finally:
            del os.environ[name]
    case("the switch: ci", lambda: assert_eq(switch("ci"), "ci"))
    case("the switch: unset in a workflow is local", lambda: assert_eq(switch(""), "local"))
    case("the switch: anything else is refused", lambda: raises(lambda: switch("cloud")))
    case("an unknown key", lambda: raises(lambda: parse_config(text + "\nCOLOUR=red\n", {})))
    case("a key given twice", lambda: raises(lambda: parse_config(text + "\nMODEL=x\n", {})))
    case("a line with no =", lambda: raises(lambda: parse_config(text + "\njunk\n", {})))
    case("a missing key", lambda: raises(lambda: parse_config(re.sub(r"(?m)^MODEL=.*$", "", text), {})))
    case("the bot's commit email", lambda: assert_eq(
        bot_email({"BOT_ID": "42", "APP_SLUG": "some-reaper"}), "42+some-reaper[bot]@users.noreply.github.com"))

    case("fill: a missing placeholder throws", lambda: raises(lambda: fill("{a} {b}", {"a": 1})))
    case("fill: braces in a value stay", lambda: assert_eq(fill("x {a}", {"a": "{b}"}), "x {b}"))
    issue = {"number": 7, "title": "T", "html_url": "u", "user": {"login": "ktalik"}, "body": "use {x}",
             "state": "open", "labels": [], "assignees": []}
    comments = [{"user": {"login": "ktalik"}, "body": "more"},
                {"user": {"login": bot_login(cfg)}, "body": "Picked up"}]
    def prompt_ok():
        p = render_prompt(cfg, issue, comments, "reaper/issue-7", 8807)
        for needle in ("#7: T", "use {x}", "**@ktalik** wrote:", "reaper/issue-7", "TT_PORT=8807"):
            assert needle in p, needle
        assert "Picked up" not in p, "the bot's own comment reached the prompt"
    case("the prompt renders every placeholder, without the bot's comments", prompt_ok)

    def elig(**kw):
        return eligibility(dict(issue, **kw), cfg)[0]
    label = {"name": cfg["TRIGGER_LABEL"]}
    case("not triggered", lambda: assert_eq(elig(), False))
    case("triggered by the label", lambda: assert_eq(elig(labels=[label]), True))
    case("assignment alone does not trigger", lambda: assert_eq(elig(assignees=[{"login": bot_login(cfg)}]), False))
    case("working label blocks", lambda: assert_eq(elig(labels=[label, {"name": cfg["WORKING_LABEL"]}]), False))
    case("done label blocks", lambda: assert_eq(elig(labels=[label, {"name": cfg["DONE_LABEL"]}]), False))
    case("closed", lambda: assert_eq(elig(labels=[label], state="closed"), False))
    case("a pull request", lambda: assert_eq(elig(labels=[label], pull_request={}), False))

    case("status: done", lambda: assert_eq(parse_status("STATUS: done\n\nBody"), ("done", "Body")))
    case("status: bold and blank lines first", lambda: assert_eq(parse_status("\n**STATUS: Blocked**\nQ?"), ("blocked", "Q?")))
    case("status: missing", lambda: assert_eq(parse_status("I did things")[0], "unknown"))

    def jwt_ok():
        if not shutil.which("openssl"):
            raise AssertionError("openssl is not on PATH")
        with tempfile.TemporaryDirectory(prefix="reaper-test-") as d:
            key, pub = os.path.join(d, "k.pem"), os.path.join(d, "p.pem")
            subprocess.run(["openssl", "genpkey", "-algorithm", "RSA", "-pkeyopt", "rsa_keygen_bits:2048",
                            "-out", key], check=True, capture_output=True)
            subprocess.run(["openssl", "pkey", "-in", key, "-pubout", "-out", pub], check=True, capture_output=True)
            token = app_jwt(5861922, key, now=1000)
            h, p, s = token.split(".")
            pad = lambda x: x + "=" * (-len(x) % 4)
            assert_eq(json.loads(base64.urlsafe_b64decode(pad(h))), {"alg": "RS256", "typ": "JWT"})
            assert_eq(json.loads(base64.urlsafe_b64decode(pad(p))), {"iat": 940, "exp": 1540, "iss": "5861922"})
            sig = os.path.join(d, "s.bin")
            with open(sig, "wb") as f:
                f.write(base64.urlsafe_b64decode(pad(s)))
            v = subprocess.run(["openssl", "dgst", "-sha256", "-verify", pub, "-signature", sig],
                               input=(h + "." + p).encode(), capture_output=True)
            assert v.returncode == 0, v.stdout + v.stderr
    case("the JWT is RS256 and verifies", jwt_ok)

    def secrets_ok():
        os.environ["GH_TOKEN"] = "secret"
        try:
            env = agent_env(cfg, 8807, "/nowhere")
        finally:
            del os.environ["GH_TOKEN"]
        for k in SECRET_ENV:
            assert k not in env, k
        assert_eq(env["GIT_AUTHOR_NAME"], bot_login(cfg))
        assert_eq(env["GH_CONFIG_DIR"], "/nowhere")
    case("the agent gets no token and commits as the bot", secrets_ok)

    def workflow_ok():
        with open(WORKFLOW_PATH, encoding="utf-8") as f:
            wf = f.read()
        for needle in ("vars.%s == 'ci'" % cfg["ENVIRONMENT_SWITCH"],
                       "${{ vars.%s }}" % cfg["ENVIRONMENT_SWITCH"],
                       "github.event.label.name == '%s'" % cfg["TRIGGER_LABEL"],
                       "github.event.label.name == '%s'" % cfg["DONE_LABEL"],
                       "github.event.issue.labels.*.name, '%s'" % cfg["TRIGGER_LABEL"]):
            assert needle in wf, "the workflow does not say %s (config changed?)" % needle
    case("the workflow names the configured switch and labels", workflow_ok)

    failed = [(n, e) for n, e in results if e]
    for n, e in results:
        print("  %s %s%s" % ("FAIL" if e else "ok  ", n, ": %s" % e if e else ""))
    print("%d of %d cases pass" % (len(results) - len(failed), len(results)))
    return 1 if failed else 0


def assert_eq(got, want):
    if got != want:
        raise AssertionError("got %r, want %r" % (got, want))


# --- main --------------------------------------------------------------------------------

def main(argv=None):
    p = argparse.ArgumentParser(description="The Issue Reaper: a GitHub App working on issues.")
    p.add_argument("--self-test", action="store_true", help="check the pieces that need no network")
    sub = p.add_subparsers(dest="command")
    sub.add_parser("check", help="check every precondition of a run (spends nothing)")
    sub.add_parser("environment", help="print where the agent works: local or ci (the repository variable)")
    sub.add_parser("token", help="print an installation token, to act as the app with gh")
    sub.add_parser("labels", help="create the trigger and status labels")
    sub.add_parser("pending", help="list the open issues the reaper would pick up")
    r = sub.add_parser("run", help="work one issue")
    r.add_argument("issue", type=int)
    r.add_argument("--environment", choices=ENVIRONMENTS, default="local",
                   help="where this run executes; it does nothing unless the switch agrees")
    r.add_argument("--force", action="store_true", help="run even if the issue does not qualify")
    r.add_argument("--max-minutes", type=int, default=0, help="stop the agent after this long")
    q = sub.add_parser("poll", help="the local loop: run every pending issue, then wait")
    q.add_argument("--every", type=int, default=300, help="seconds between looks (default 300)")
    q.add_argument("--once", action="store_true", help="look once and exit")
    q.add_argument("--max-minutes", type=int, default=0, help="stop each agent after this long")
    args = p.parse_args(argv)
    try:
        if args.self_test:
            return self_test()
        if not args.command:
            p.print_help()
            return 2
        cfg = load_config()
        return {"check": cmd_check, "environment": cmd_environment, "token": cmd_token,
                "labels": cmd_labels, "pending": cmd_pending, "run": cmd_run,
                "poll": cmd_poll}[args.command](cfg, args)
    except UsageError as e:
        print("reaper: %s" % e, file=sys.stderr)
        return 2
    except ReaperError as e:
        print("reaper: %s" % e, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
