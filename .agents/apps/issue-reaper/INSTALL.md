# Install the Issue Reaper in another repository

This file is a prompt. Konrad hands it to an AI agent working in **another** repository (the
target) with a line such as "follow INSTALL.md from treacheroustoads". Everything below is
addressed to that agent.

---

You are installing the Issue Reaper in the repository you are working in (the target). The
reaper is a GitHub App, `kondzio-issue-reaper-model-o5-5` (app id `5861922`, bot id
`359518048`, owned by @ktalik), that picks up an issue labelled `issue-reaper`, works it with
Claude Code on `claude-opus-5-5` in its own worktree, and opens a pull request as the app. The
original lives in `ktalik/treacheroustoads` under `.agents/apps/issue-reaper/`; read its
`README.md` in full before you start, it is the reference for everything here.

## Rules

- **Do not spend anything to check your work.** `reaper.py --self-test` and `reaper.py check`
  spend nothing; a real issue run spends Konrad's Claude subscription and opens a PR, so it
  happens only when Konrad says so.
- **The private key never enters a repository**, a log or your final message.
- **Steps that need Konrad's browser or his secrets are his.** List them for him; do not work
  around them.
- **Keep the labels.** `issue-reaper`, `reaper: working` and `reaper: done` name the role, not
  the app, so that a successor reaper answers to the same labels. Do not rename them.
- If the target already has an `.agents/apps/` (or another reaper), read it first and fit in;
  if two readings of the target's layout give materially different installs, ask.

## 1. Learn the target

- Its owner and name (`gh repo view --json nameWithOwner,defaultBranchRef,visibility`), its
  default branch, and whether it is private (Actions minutes are metered there).
- Its agent instructions (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, or none) and its normal
  workflow for a change: where requirements are written down, whether work is planned and
  recorded, how tests run, what must never be done (spending money, ports in use, secrets).
- Where agent-owned files live. Prefer `.agents/apps/issue-reaper/`; use the target's own
  convention if it has one, and adjust every path below to match.

## 2. Copy the runner

From `ktalik/treacheroustoads` (`master`), copy without changes:

- `.agents/apps/issue-reaper/reaper.py` (keep it executable: `git update-index --chmod=+x`)
- `.github/workflows/issue-reaper.yml`

Read with `gh api repos/ktalik/treacheroustoads/contents/<path> --jq .content | base64 -d`, or
from a local checkout if one is at hand.

Then write these for the target:

- **`config`**: copy it, and change `REPOSITORY`, `BASE_BRANCH`, and `WORKTREES` (a sibling
  directory of the checkout, such as `../<repo>-reaper`). Keep `APP_ID`, `APP_SLUG`, `BOT_ID`,
  `MODEL`, the three labels and `ENVIRONMENT_SWITCH`. `PRIVATE_KEY_FILE` may stay as it is: the
  key belongs to the app, not to a repository, so one file serves every repository it is
  installed on. Rewrite the comments that name treacheroustoads.
- **`prompt.md`**: keep the top (who the agent is, the branch, "commit, do not push", "do not
  call GitHub"), `## The issue` and `## Your final message` **as they are**: the runner relies
  on them. Rewrite `## What to do` for the target's own workflow, from what you learnt in step 1:
  where the issue is written down (or that it is not), how work is planned, which tests to run,
  which checks to pass. Every `{placeholder}` you use must be one `render_prompt()` in
  `reaper.py` fills (`fill()` throws on any other), so do not invent new ones. If the target has
  no use for a port, drop the port line.
- **`README.md`**: the original's, with treacheroustoads' specifics (PROJECT.md, the Slop Gate,
  port 8777, `run-tests.sh`) replaced by the target's.

In the workflow, change nothing but what the target needs to run its tests (a language runtime,
a browser) as steps before **Work the issue**. Keep the job's `if:` names exactly as in
`config`: `reaper.py --self-test` fails when they drift.

If the target keeps an architecture summary (`agnec.yaml`) or a file index in its agent
instructions, add the reaper there in the same change.

## 3. Check without the network

```sh
.agents/apps/issue-reaper/reaper.py --self-test
```

Every case must pass. Fix the copy, never the test, unless the test names something the target
legitimately changed.

## 4. Konrad's steps

Give Konrad this list, filled in with the target's name, and wait for him:

1. **Install the app on the target**: the app's installation settings,
   <https://github.com/settings/installations>, *Configure* on
   `kondzio-issue-reaper-model-o5-5`, add the repository under *Only select repositories*.
   The app's permissions are already set (Contents, Issues, Pull requests: read and write;
   Variables: read; Metadata: read).
2. **The switch**: `gh variable set ISSUE_REAPER_ENVIRONMENT --body local -R <owner>/<repo>`
   (or `ci`).
3. **For CI** (`ci` only): `gh secret set REAPER_PRIVATE_KEY -R <owner>/<repo> < <key file>` and
   `gh secret set CLAUDE_CODE_OAUTH_TOKEN -R <owner>/<repo>` (the token from
   `claude setup-token`; the one already made for another repository can be reused).

## 5. Finish

Once Konrad says the app is installed:

```sh
.agents/apps/issue-reaper/reaper.py labels   # creates the three labels, as the app
.agents/apps/issue-reaper/reaper.py check    # until it says "All good"
```

Commit the install in the target's usual way. Report: what was copied, what was adapted (above
all `prompt.md`'s `## What to do`), the self-test and `check` results, and which of Konrad's
steps are still open. Offer a first run on a small throwaway issue; do not start one unasked.
