# Iteration 75 - the Issue Reaper, a GitHub App that works on issues (PROJECT.md section 23 point 1)

**Status: plan.** Read first: `AGENTS.md`, `.agents/README.md`, `.agents/gates/slop-gate/README.md`,
`agnec.yaml`, `docs/agnec/standard.yaml`. Nothing under `src/` or `tests/` changes.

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
