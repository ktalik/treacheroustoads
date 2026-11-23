# Iteration 76 - README: how to hand an issue to the Issue Reaper (PROJECT.md section 23 point 2)

**Status: done.** Worked by the Issue Reaper itself, from GitHub issue #1. Documentation only: nothing under
`src/` or `tests/` changes, so the browser suites are not run; no model is called.

## The point, verbatim

> 2. README: say how to hand an issue to the Issue Reaper. Test issue for the Issue Reaper
> (section 23). README.md is two lines. Add a short section saying that labelling an issue
> `issue-reaper` hands it to the AI agent, which opens a pull request, and link to
> `.agents/apps/issue-reaper/README.md` for the details. Keep it to a few lines; nothing else
> changes. (GitHub issue #1)

## Plan

- `README.md` gets one section, `## Handing an issue to the AI agent`, of a few lines: label an
  issue `issue-reaper` and the Issue Reaper works it and opens a pull request into `master`,
  which Konrad reviews and merges; the link to `.agents/apps/issue-reaper/README.md`.
- The existing two lines (title, badge, one-line description) stay as they are.
- `still-to-build.md`: the Issue Reaper's end-to-end item gains the fact that issue #1 was
  this first run; `history.md` gets one line.

## Assumptions

- "Nothing else changes" is read as nothing else in `README.md`; the workflow's own records
  (`PROJECT.md`, this file, the design docs) still change, as the reaper's prompt requires.
- The section names the trigger label literally, so a change to the trigger label must also
  change `README.md`; that is noted next to the rule in `.agents/apps/issue-reaper/README.md`.
