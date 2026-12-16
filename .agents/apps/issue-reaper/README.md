# The Issue Reaper

A GitHub App, [`kondzio-issue-reaper-model-o5-5`](https://github.com/settings/apps/kondzio-issue-reaper-model-o5-5)
(app id 5861922, owned by @ktalik), that picks up an issue and works on it as a general purpose
AI agent: Claude Code on the Claude subscription, model `claude-opus-5-5`. Every trace it leaves
on GitHub carries the app's name: the comments and labels on the issue, the commits, the push
and the pull request.

| File | What |
|---|---|
| `config` | The settings, `KEY=value` (where the agent works is a repository variable, not here) |
| `reaper.py` | The runner: the app's token, the claim, the worktree, the agent, the push, the PR |
| `prompt.md` | The scenario the agent is given, with the issue filled in |
| `../../../.github/workflows/issue-reaper.yml` | The CI environment: one job per triggered issue |
| `INSTALL.md` | A prompt for an agent installing the reaper in another repository, under a GitHub App the owner of that repository creates |

## How an issue is picked up

An open issue qualifies when it carries the label **`issue-reaper`** and neither status label,
`reaper: working` or `reaper: done`. Its author must have write access to the repository, or
the reaper says so on the issue and stops.

A run then:

1. labels the issue `reaper: working` and comments that it has started, and where;
2. makes the branch `reaper/issue-<n>` in its own worktree under `WORKTREES` (resuming that
   branch if an earlier run pushed it), outside the checkout that 8777 serves;
3. runs `claude -p` there with `prompt.md`: the agent adds the issue to `PROJECT.md` as a
   milestone point, works it in the repository's normal workflow (`AGENTS.md`), runs the Slop
   Gate, and commits. It commits as the app (`GIT_AUTHOR_*` / `GIT_COMMITTER_*`), and gets no
   GitHub token: `GH_TOKEN` and friends are removed and `gh` gets an empty config;
4. pushes the branch and opens a pull request into `master` with a fresh app token; the agent's
   final message is the description. `STATUS: done` opens a ready PR that closes the issue;
   `STATUS: blocked` opens a draft (if anything was committed) and puts the question on the
   issue;
5. swaps `reaper: working` for `reaper: done`, whatever happened.

**`issue-reaper` stays on the issue for good**, open or closed: it records that the issue was
handed to a reaper, this one or a successor. `reaper: done` says the run is over.

The reaper never pushes to `master` and never merges. **To run it again on the same issue**
(say after answering its question): remove `reaper: done`. The poller sees it on its next look;
in CI, taking the label off starts the workflow.

## The two environments

The switch is the **repository variable `ISSUE_REAPER_ENVIRONMENT`**: `ci`, or `local` (also
when it is unset). One value, read by both places, so exactly one acts on an issue. It is a
variable rather than a line in `config` because the workflow's job-level `if:` can read a
variable before any runner starts, and cannot read a file; and flipping it needs no commit:

```sh
gh variable set ISSUE_REAPER_ENVIRONMENT --body ci      # GitHub Actions works the issues
gh variable set ISSUE_REAPER_ENVIRONMENT --body local   # Konrad's machine does
.agents/apps/issue-reaper/reaper.py environment         # which one it is now
```

`reaper.py` reads it with the app's token (the app needs **Variables: Read-only**); inside the
workflow it arrives as an environment variable of the same name.

### `local`: Claude Code on Konrad's machine

Uses the `claude` you are logged in to, with `--permission-mode auto` (`LOCAL_PERMISSION_MODE`):
an unattended run, with the safety classifier still deciding what it may do.

```sh
.agents/apps/issue-reaper/reaper.py check        # every precondition; spends nothing
.agents/apps/issue-reaper/reaper.py pending      # what it would pick up
.agents/apps/issue-reaper/reaper.py poll         # look every 5 minutes, work what qualifies
.agents/apps/issue-reaper/reaper.py poll --once  # look once (for cron or Task Scheduler)
.agents/apps/issue-reaper/reaper.py run 12       # one issue now
```

On Windows put `py` in front. The machine must be on and polling for an issue to be picked up.
`poll` reads the switch again on every look, and leaves issues alone while it says `ci`.
Each issue gets the port `8800 + n % 100` for its tests (`TT_PORT`).

### `ci`: GitHub Actions

`.github/workflows/issue-reaper.yml` listens to `issues: labeled` and `unlabeled` (and runs by
hand, **Actions > Issue Reaper > Run workflow** with an issue number). Its job runs only when
the switch says `ci` and the event is `issue-reaper` added, or `reaper: done` removed from an
issue that carries `issue-reaper`; it installs Claude Code and calls
`reaper.py run <n> --environment ci`, with `--permission-mode bypassPermissions` on the
throwaway runner and a 270 minute limit. **With the switch on `local` no runner starts and no
minute is spent**; GitHub still lists each label event as a run with its job *skipped* (only a
disabled workflow lists nothing). Minutes count against the account's Actions quota (the
repository is private).

**Known limit:** `run-tests.sh` points at the Windows Chrome and serves with `py`, so on the
Linux runner the agent cannot run the browser suites; the prompt tells it to say so in the PR
rather than claim a pass.

## Setup (Konrad's steps)

Each needs the app owner's account or a secret, so the agent did not do them.

1. **Permissions** (the app's settings page, *Permissions & events*): Repository permissions
   **Contents: Read and write**, **Issues: Read and write**, **Pull requests: Read and
   write**, **Variables: Read-only**, **Metadata: Read** (mandatory). No webhook is needed (uncheck *Active*): the
   workflow listens to the repository's own events and `poll` asks.
2. **Install it on the repository**: <https://github.com/apps/kondzio-issue-reaper-model-o5-5/installations/new>,
   *Only select repositories*, `ktalik/treacheroustoads`.
3. **A private key**: *Generate a private key* on the app's settings page.
   - Local: save it as `~/.config/treacheroustoads/issue-reaper.private-key.pem`
     (`PRIVATE_KEY_FILE`), readable only by you. Never inside the repository.
   - CI: `gh secret set REAPER_PRIVATE_KEY < path/to/key.pem`.
4. **CI only, the subscription**: `claude setup-token` prints a long-lived token;
   `gh secret set CLAUDE_CODE_OAUTH_TOKEN`.
5. **The labels**: `reaper.py labels` creates the three (as the app).
6. **The switch**: `gh variable set ISSUE_REAPER_ENVIRONMENT --body local` (or `ci`).
7. **Merged branches go away**: `gh repo edit ktalik/treacheroustoads --delete-branch-on-merge`.
   `reaper.py` never deletes a `reaper/issue-<n>` branch, and PRs are rebase-merged, so git
   does not see the branch as merged either; without this setting each one stays on the remote
   (`reaper/issue-1` did). A PR closed unmerged keeps its branch: delete it by hand.
8. `reaper.py check` until it says *All good*.

**The label names the role, not the app.** `issue-reaper` and the two status labels stay when
this app is discontinued or replaced: a successor gets its own directory and slug under
`.agents/apps/`, and answers to the same labels. The repository's `README.md` names the trigger
label too, so a change to it changes that section in the same edit. To set the same reaper up in
another repository, give an agent `INSTALL.md` with this folder and the workflow: the owner
there creates their own app, and this one is never shared.

## Checking it

`reaper.py --self-test` needs no network and no key: the config, the prompt's placeholders
(`fill()` throws on a missing one), eligibility, the status line, an RS256 JWT verified with a
throwaway key, the agent's environment (no token, the bot as author), the switch's values, and
that the workflow names the configured switch and labels. Exit `0` when every case passes.

Exit codes of every command: `0` fine, `1` a failure (GitHub, git, the key, or a run that did
not end `done`), `2` a usage error or an invalid `config`.
