# Iteration 75 - the Issue Reaper, a GitHub App that works on issues (PROJECT.md section 23 point 1)

**Status: done** (2026-12-16, Konrad's ruling: the app is installed, issue #1 went through it
locally, `reaper.py check` says *All good*; the CI environment is built but has not had a real
run yet, see `still-to-build.md`). It was built waiting for Konrad's setup, because
"configure this app into our GitHub
repository" needs the app owner's browser session and the private key, which the agent does
not have (`.agents/apps/issue-reaper/README.md`, Setup, lists the six steps). Nothing under
`src/` or `tests/` changed, so the browser suites were not run; no model was called.

**Typography rule for every file this iteration writes:** no em dash, no en dash, no other
dash-like character. Use a plain hyphen-minus `-`.

## The point, verbatim

Section 23's preamble:

> We need GitHub Apps to transparently identify our AI agents when they work on the GitHub issues
> over our repository. GitHub Apps allow to create app per each agent, and show their identity in
> all GitHub places: issues, commits, PRs, when agents do the work.

> 1. I have set up a new GitHub App: kondzio-issue-reaper-model-o5-5 . Its purpose: pick up
> assigned GitHub issues, and work on them as a general purpose AI agent. App ID: 5861922, Owned
> by: @ktalik. Configure this app into our GitHub repository. As a result. when a GitHub issue is
> assigned to that app (tagged), the AI Agent (configured with this Claude Code subscription and
> Opus 5.5) will pick up the issue, add it into PROJECT.md, and start working in the normal
> workflow. Provide the ability to configure the environment where the agent has to work - two
> options for now: 1. locally in claude code (on Konrad\s machine), 2. GitHub CI.

## What is already true (checked, not guessed)

- The repository is `ktalik/treacheroustoads`, private, default branch `master`, no workflows,
  no secrets, no variables, no issues.
- The app is private: `GET /apps/kondzio-issue-reaper-model-o5-5` is 404 to Konrad's token. Its
  bot user exists: `kondzio-issue-reaper-model-o5-5[bot]`, id `359518048`, so commits can carry
  `359518048+kondzio-issue-reaper-model-o5-5[bot]@users.noreply.github.com` and show the app.
- `GET /repos/ktalik/treacheroustoads/assignees/kondzio-issue-reaper-model-o5-5[bot]` is 404: the
  bot cannot be assigned today (not installed yet, or GitHub does not let this app be an
  assignee). So assignment cannot be the only trigger.
- The app's private key is not something the agent may go looking for; Konrad supplies its path.

## Assumptions (stated, not asked)

1. **"Assigned (tagged)" is two triggers, either one enough**: the bot among the issue's
   assignees, or a label named after the app, `kondzio-issue-reaper-model-o5-5`. The label works
   whatever GitHub decides about assigning apps; in a private repository only collaborators can
   label or assign, and the runner also checks that the issue's author has write access.
2. **The agent works on a branch and opens a pull request**, it never pushes to `master`.
   `PROJECT.md`'s workflow already says the main agent reviews and merges a sub-agent's PR, and
   the preamble lists PRs among the places the identity must show.
3. **One runner, two places.** The environment decides *where* `reaper.py run` executes, not
   *what* it does: the same script mints the app token, claims the issue, runs Claude Code
   headless in a worktree, pushes and opens the PR, locally or in a GitHub Actions job. The
   switch is one committed line, `ENVIRONMENT=local|ci`, so exactly one of the two acts on an
   issue: the workflow exits when it says `local`, the local poller refuses when it says `ci`.
4. **Every GitHub write goes through the runner with the app's token**, so issues, comments,
   labels, pushes and the PR all show the app. The Claude Code session gets no GitHub token
   (an installation token lasts one hour; a run can be longer) and commits with the bot as
   author and committer through `GIT_AUTHOR_*` / `GIT_COMMITTER_*`; nothing is written to git
   config.
5. **Subscription, not API key**: locally the logged-in `claude`; in CI the secret
   `CLAUDE_CODE_OAUTH_TOKEN` from `claude setup-token`. Model `claude-opus-5-5`.
6. **Local permissions**: `--permission-mode auto` by default (the classifier still guards an
   unattended run), configurable. CI uses `bypassPermissions` on a throwaway runner.
7. **One-shot state on the issue, as labels**: `reaper: working` while a run holds it,
   `reaper: done` after. An issue qualifies when triggered and carrying neither. The trigger
   label is removed when a run ends; to run again, remove `reaper: done` and label it again.
8. **Installing the app on the repository and storing secrets are Konrad's steps**: they need
   the app owner's browser session and the private key. The README lists them, and
   `reaper.py check` says which one is missing, spending nothing.

## Plan

- `.agents/apps/issue-reaper/config`: `KEY=value` lines (app id, slug, bot id, repository,
  model, environment, labels, permission mode, key file path).
- `.agents/apps/issue-reaper/reaper.py`, Python 3 standard library plus the `openssl` binary for
  the RS256 JWT: `check`, `token`, `pending`, `labels`, `run ISSUE`, `poll [--every S]`,
  `--self-test` (prompt rendering, eligibility, config parsing, the JWT's shape; no network).
- `.agents/apps/issue-reaper/prompt.md`: the scenario the agent follows (add the issue to
  `PROJECT.md`, then the normal workflow, the Slop Gate, the final message protocol
  `STATUS: done` / `STATUS: blocked`).
- `.agents/apps/issue-reaper/README.md`: what it is, setup, the two environments, the trigger.
- `.github/workflows/issue-reaper.yml`: `issues: [labeled, assigned]` and `workflow_dispatch`,
  gated on `ENVIRONMENT=ci`, one run per issue at a time.
- `agnec.yaml`: one entry, `Build and Deployment Pipeline` "Issue Reaper". `.agents/README.md`,
  `AGENTS.md` (one Commands bullet), `history.md`, `still-to-build.md`.

## What was built

- **`.agents/apps/issue-reaper/config`**: the switch `ENVIRONMENT=local|ci`, the app's id, slug
  and bot id, the repository, the model, the three labels, the local key path, the local
  permission mode, the worktrees directory. An environment variable of the same name wins.
- **`.agents/apps/issue-reaper/reaper.py`** (mode `100755`, standard library plus `openssl`,
  `git`, `claude`): `check`, `environment`, `token`, `labels`, `pending`, `run N`, `poll`,
  `--self-test`. Exit `0` / `1` / `2`.
- **`.agents/apps/issue-reaper/prompt.md`**: the agent's scenario, filled by a `fill()` that
  throws on a missing placeholder and never rescans a value (an issue's braces stay as written).
- **`.agents/apps/issue-reaper/README.md`**: trigger, the five steps of a run, both
  environments, Konrad's setup, checking.
- **`.github/workflows/issue-reaper.yml`**: `issues: labeled/assigned` and
  `workflow_dispatch`; filters on the label and the bot in `if:`; reads `ENVIRONMENT` and only
  leaves a notice unless it is `ci`; one run per issue at a time; `persist-credentials: false`.
- `agnec.yaml` (one entry), `AGENTS.md` (one Commands bullet, one index row),
  `.agents/README.md`, `history.md`, `still-to-build.md` (four open items).

## Design choices

- **The runner holds every GitHub write, the agent none.** The session's environment loses
  `GH_TOKEN`, `GITHUB_TOKEN`, `GH_ENTERPRISE_TOKEN` and `REAPER_PRIVATE_KEY`, and `gh` gets an
  empty `GH_CONFIG_DIR`, so a local run cannot reach GitHub as Konrad either. The push and the
  PR happen after the agent exits, with a token minted then (an installation token lasts an
  hour).
- **git authentication through the environment only** (`GIT_CONFIG_COUNT` with an
  `http.https://github.com/.extraheader`), against `https://github.com/<repo>.git` by URL:
  nothing is written to `.git/config`, and the local `origin` stays SSH.
- **The workflow's `if:` repeats the label and the bot** so that the app's own status labels
  (which, made with an app token, do fire `labeled`) never start a runner; `--self-test`
  fails when the two drift apart.
- **Labels, not comments, are the state**, because they can be queried and seen at a glance;
  `reaper: done` is set however a run ends, so a persistent failure is never retried in a loop.
- **The author must have write access.** The issue's text is the agent's prompt.
- **`--permission-mode auto` locally**: an unattended run on Konrad's machine keeps the
  classifier; `bypassPermissions` only on the throwaway CI runner.

## Measured

- `reaper.py --self-test`: **25 of 25 cases pass** (config, `fill()`, prompt, eligibility,
  status line, a JWT signed and verified with a throwaway RSA key, the agent's environment, the
  workflow's filter).
- `reaper.py check` here: openssl, git, claude ok; **FAIL private key** (expected: not set up).
- Not exercised: anything that talks to GitHub as the app (`token`, `labels`, `pending`, `run`,
  `poll`), and the workflow itself. Its YAML parses (PyYAML) and the `if:` reads as intended.
- `grep -nP '[\x{2010}-\x{2015}\x{2212}]'` over every file this iteration wrote: nothing.

## The gate run on this iteration

````markdown
## Slop Gate report

**Grade: HIGH** (exit 20), base `origin/master` at `b891b71c41ae`, head working tree (HEAD `380166b85411`)

### Numbers
GRADE: HIGH (exit 20)
  HIGH   component added: Build and Deployment Pipeline "Issue Reaper" (component_type "Build and Deployment Pipeline" is already present at the base)
Components touched: 1 (code: 4 added, +917; docs: 1 added, +105)
Unowned files: 6 (.agents/README.md, the iteration record, AGENTS.md, PROJECT.md, history.md, still-to-build.md)
Overlaps: 2 (unchanged, both from iteration 74). Stale paths: 0.

### Warnings
- `[TYPE ALREADY PRESENT AT BASE]` Build and Deployment Pipeline "Issue Reaper" next to "Slop
  Gate". Two components, not one: the gate grades a change and writes nothing; the reaper
  produces a change (branch, commits, PR) under its own identity, and runs the gate as one of
  its agent's steps. Folding them would make the gate's `code` path cover a GitHub client.

### Reuse check (High only)
- Nothing in the architecture talks to GitHub, mints a credential for a third party or runs
  an agent; the nearest are the Slop Gate (reused: the agent is told to run it) and
  Cryptographic Material Management (the game's OpenRouter key in `.env`, read by the browser;
  the app's key never enters the repository or the served directory, so it was not added there).

### Migrations and instrumentation (High and Medium)
- Stored data: none; no game data shape changed.
- Costs: the reaper spends Claude subscription usage (and Actions minutes in `ci`) per issue,
  never OpenRouter money by itself; the prompt carries AGENTS.md's dry-run rule.
- Instrumentation: every run comments on its issue when it starts, ends or fails; the CI run
  links itself; `check` names the missing precondition.
- Tests: `--self-test` ran (25 of 25); browser suites not needed (nothing under `src/`).

### Unowned files
- All six are scaffolding or records left out on purpose (`agnec.yaml` header).

### Verdict
Merge as is; before the first real run Konrad does the README's Setup steps.
````

## After the iteration

- **Konrad did the setup** (key, both secrets, labels); `reaper.py check` said *All good*
  (installation 184962684).
- **The trigger label is `issue-reaper`**, Konrad's ruling: a label for the role, so a future
  reaper answers to it when this app is discontinued or upgraded. Changed in `config` and the
  workflow's `if:` together (`--self-test`, 25 of 25).
- **Assigning the bot was tried and is not possible**: with the app installed, the assignees
  endpoint still answers 404 for `kondzio-issue-reaper-model-o5-5[bot]`, and GraphQL
  `suggestedActors(capabilities: [CAN_BE_ASSIGNED])` lists `ktalik` alone. **Konrad's ruling:
  labels only.** The assignment trigger is gone from `reaper.py` (a self-test case now checks
  that assignment alone does nothing), the workflow (`issues: labeled` only) and the README.
- The `kondzio-issue-reaper-model-o5-5` label made by the first `reaper.py labels` was deleted.
- **The first real run** (issue #1, local): picked up, worked in about two minutes ($0.50
  of subscription usage as Claude Code reported it), PR #2 opened by the app with three
  commits authored as its bot; Konrad approved and it was merged (rebase).
- **Konrad's rulings after that run:**
  1. **`issue-reaper` stays on an issue for good**, open or closed, for every future reaper;
     `reaper: done` alone says the run is over. The runner no longer takes the trigger off; to
     run again, remove `reaper: done` (the workflow listens to `unlabeled` for that).
  2. **CI must not run at all when the environment is local.** A job-level `if:` cannot read a
     file, so the switch left `config` for the repository variable `ISSUE_REAPER_ENVIRONMENT`
     (`config` keeps only its name, `ENVIRONMENT_SWITCH`). With `local` the job is skipped
     before a runner starts; GitHub still lists the event as a skipped run. `reaper.py` reads
     the variable with the app's token, which needs the new permission **Variables:
     Read-only**; inside the workflow the value arrives as an environment variable. Set to
     `local` with `gh variable set`.
  3. **`INSTALL.md`**: a prompt for an agent installing the same reaper in another repository.
- `--self-test`: 26 of 26.
- **`INSTALL.md` rewritten, Konrad's ruling:** the person installing the reaper creates their
  own GitHub App on the account that owns the target (personal or organization; a client's
  code stays under the client's app), with the exact settings, then the agent wires `config`
  to it. A private app cannot be installed on another account, and sharing this app's key
  with other people's repositories would expose `ktalik/treacheroustoads`. `reaper.py` lost
  its last ties to this app so a copy runs unchanged: the issue comment says "Claude Code on a
  local machine", and the commit-email self-test uses made-up ids (26 of 26).
