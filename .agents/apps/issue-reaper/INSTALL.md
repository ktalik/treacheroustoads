# Install the Issue Reaper in a repository

This file is a prompt. Hand it to an AI agent working in the repository where you want the
reaper (the target), together with the reaper's files from the repository this file came from:
the folder `.agents/apps/issue-reaper/` and `.github/workflows/issue-reaper.yml`. Everything
below is addressed to that agent.

---

You are installing the Issue Reaper in the repository you are working in (the target), for the
person you are working with (the owner). The reaper turns a GitHub issue labelled
`issue-reaper` into a pull request: a runner, `reaper.py`, claims the issue, runs Claude Code
headless in its own worktree, and pushes the branch and opens the PR. Every trace on GitHub
(comments, labels, commits, the PR) carries the identity of a GitHub App.

**That app is the owner's own.** The owner creates it on the GitHub account (personal or
organization) that owns the target, so that the app, its private key and its access stay with
whoever owns the code. Never reuse an app that belongs to someone else, and never ask for
another person's private key. Read the reaper's `README.md` in full before you start; it
explains every part named here.

## Rules

- **Do not spend anything to check your work.** `reaper.py --self-test` and `reaper.py check`
  spend nothing. A real issue run spends the owner's Claude usage and opens a PR: start one
  only when the owner asks.
- **The private key never enters a repository**, a log, a commit message or your replies. You
  never need to see it; you only need its path.
- **Steps on github.com are the owner's.** Give them exact instructions and wait; do not work
  around a step you cannot do.
- **Keep the three labels as they are**: `issue-reaper`, `reaper: working`, `reaper: done`.
  They name the role, not the app, so that a later reaper answers to the same labels.
- If the target already has a reaper or an `.agents/apps/`, read it first and fit in. If two
  readings of the target give materially different installs, ask.

## 1. Learn the target

- `gh repo view --json nameWithOwner,owner,defaultBranchRef,visibility`: its owner account
  (and whether it is a user or an organization), name, default branch, and whether it is
  private (Actions minutes are metered there).
- Its agent instructions (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, or none) and its normal
  workflow for a change: where requirements live, whether work is planned and recorded, how
  tests run, which ports or services are taken, what must never be done.
- Where agent-owned files go. Prefer `.agents/apps/issue-reaper/`; follow the target's own
  convention if it has one, and adjust every path below to match.
- Ask the owner two things before going on: **which Claude account the agent will use** (their
  own subscription, or the account that the target's organization provides; for a client's or
  employer's code that is often required) and **where the agent works**: `local` (their machine
  polls) or `ci` (GitHub Actions). It can be switched later.

## 2. The owner creates the GitHub App

Give the owner these steps, filled in with the target's account, and wait until they are done.

1. **Open the form.** For a personal account: <https://github.com/settings/apps/new>. For an
   organization: `https://github.com/organizations/<org>/settings/apps/new` (an organization
   owner, or a member with the *App manager* role).
2. **GitHub App name**: unique on GitHub, short (GitHub caps the length); it names the agent
   everywhere it works, for example `<owner>-issue-reaper`. **Homepage URL**: the target's URL.
3. **Webhook**: untick **Active**. The workflow listens to the repository's own events, and the
   local poller asks.
4. **Repository permissions**: **Contents: Read and write**, **Issues: Read and write**,
   **Pull requests: Read and write**, **Variables: Read-only**. **Metadata: Read-only** is set
   by itself. Nothing under organization or account permissions, no events.
5. **Where can this GitHub App be installed?** **Only on this account.**
6. **Create GitHub App**, and write down the **App ID** at the top of the page and the app's
   **slug** (its URL ends in `/apps/<slug>`).
7. **Private keys > Generate a private key.** A `.pem` file downloads. Keep it outside every
   repository, readable only by the owner, for example
   `~/.config/issue-reaper/<slug>.private-key.pem` (`chmod 600`).
8. **Install App** (left of the app's settings) > the target's account > **Only select
   repositories** > the target.

Then look up the app's bot user yourself (commits are authored as it):

```sh
gh api "users/<slug>[bot]" --jq .id
```

## 3. Copy and adapt the files

Copy **unchanged**: `reaper.py` (keep it executable: `git update-index --chmod=+x`) and
`.github/workflows/issue-reaper.yml`.

Write for the target:

- **`config`**: from the original, with this app's `APP_ID`, `APP_SLUG` and `BOT_ID`; the
  target's `REPOSITORY` (`owner/name`) and `BASE_BRANCH`; `PRIVATE_KEY_FILE` where the owner
  keeps the key; `WORKTREES` as a sibling of the checkout (`../<name>-reaper`); `MODEL` as the
  owner chooses. Keep `ENVIRONMENT_SWITCH`, the three labels and `LOCAL_PERMISSION_MODE` unless
  the owner asks otherwise. Rewrite every comment that names the original project or person.
- **`prompt.md`**: keep the top (who the agent is, the branch, "commit, do not push", "do not
  call GitHub"), `## The issue` and `## Your final message` **word for word**: the runner relies
  on them. Rewrite `## What to do` for the target's own workflow, from step 1: where the issue
  is written down (or that it is not), how work is planned, which tests and checks to run, what
  never to do. Replace the original's port line with the target's (or drop it if nothing is
  served). Use only the `{placeholders}` that `render_prompt()` in `reaper.py` fills; `fill()`
  throws on any other.
- **`README.md`**: the original's, with the original project's specifics (its spec file, its
  gate, its ports, its test script, the original app's name and ids) replaced by the target's.
  Do not copy this `INSTALL.md` unless the owner wants to pass the reaper on again.

In the workflow, add only the steps the target needs for its tests (a language runtime, a
browser, dependencies) before **Work the issue**. Keep the job's `if:` names exactly as in
`config`: `reaper.py --self-test` fails when they drift. If the target keeps an architecture
summary or a file index in its agent instructions, add the reaper there in the same change.

## 4. Check without the network

```sh
.agents/apps/issue-reaper/reaper.py --self-test
```

Every case must pass. Fix the copy, never the test, unless the test names something the target
legitimately changed.

## 5. The owner's remaining steps

Give the owner the commands, filled in, and wait:

```sh
gh variable set ISSUE_REAPER_ENVIRONMENT --body local -R <owner>/<name>   # or ci
gh repo edit <owner>/<name> --delete-branch-on-merge
```

The second deletes each `reaper/issue-<n>` branch when its PR is merged; `reaper.py` never
does, so without it every merged branch stays on the remote.

For `ci` also, in the target:

```sh
gh secret set REAPER_PRIVATE_KEY -R <owner>/<name> < <path to the .pem>
claude setup-token                       # on the Claude account chosen in step 1
gh secret set CLAUDE_CODE_OAUTH_TOKEN -R <owner>/<name>
```

**Tell the owner plainly, before they choose `ci`:** anyone with write access to the target can
change its workflow and read `REAPER_PRIVATE_KEY` through it, and that key acts as the app
everywhere it is installed. Keeping the app installed on this repository alone limits that to
this repository. `local` keeps the key on the owner's machine.

Also tell them that anyone who can label issues (everyone with write access) can hand the agent
work, and that the reaper only acts on issues whose author has write access.

## 6. Finish

```sh
.agents/apps/issue-reaper/reaper.py labels   # creates the three labels, as the app
.agents/apps/issue-reaper/reaper.py check    # until it says "All good"
```

Commit the install in the target's usual way. Report: the app (name, id, bot id), what was
copied and what was adapted (above all `prompt.md`'s `## What to do`), the self-test and
`check` results, the environment chosen, and any owner's step still open. Offer a first run on a
small throwaway issue (label it `issue-reaper`, then `reaper.py run <n>` locally, or wait for
the workflow in `ci`); do not start one unasked.
