# Iteration 77 - iteration records out of the Slop Gate's grade (PROJECT.md section 22 point 3)

**Status: done.** References: `.agents/gates/slop-gate/slop-gate.py`,
`.agents/gates/slop-gate/README.md`, `agnec.yaml` (header comment),
`.agents/iterations/74-the-slop-gate.md` (how the gate was built). Nothing under `src/` or
`tests/` changes, so the browser suites are not run; no model is called.

## The point, verbatim

> 3. Exclude .agents/iterations/ markdown files from the Slop Gate report. No grade increase when
> markdown files are created in the iterations folder.

## Why

On PR #2 the gate graded MEDIUM with one finding, `file added outside every component:
.agents/iterations/76-readme-issue-reaper.md`. The workflow adds such a record in every
iteration, so every iteration graded at least Medium for no architectural reason. The rule
behind it (an added unowned file is Medium, so a new subsystem outside every component cannot
grade Low) stays for every other file.

## Plan

- One named rule in the script, `EXCLUDED_DIR` and `EXCLUDED_SUFFIX` (`.agents/iterations/`
  and `.md`), and one function `excluded(path)` that every caller uses. A file under that
  directory, at any depth, whose name ends in `.md` is excluded; anything else in the folder is
  not.
- A changed file is excluded when every path it touches is excluded: an added, modified or
  deleted record, or a record renamed inside the folder. A rename that crosses the boundary (a
  record moved out to `docs/`, or a file moved in from elsewhere) is graded as before, because
  one of its two sides is an ordinary file.
- Excluded files produce no finding, are not in `changed_files`, `unowned` or the component
  statistics, and do not count in the changed-files total.
- To keep the report honest without changing the grade, they are summarised in one neutral
  line, `Excluded (iteration records, never graded): N`, and the JSON carries the same facts as
  `excluded` (the paths with status and lines) and `totals.excluded`.
- `--coverage` applies the same rule (one rule, applied everywhere): the records are not listed
  as unowned and not counted in the total; one line says how many were left out, and the JSON
  carries `excluded`.
- Self-test: an added record alone grades Low; a record plus a real Medium finding still grades
  Medium; a non-`.md` file added under `.agents/iterations/` still grades Medium; the JSON agrees
  (`excluded`, `unowned`, `findings`); a record renamed out of the folder is still graded;
  `--coverage` leaves the records out. All 29 existing cases still pass.
- The gate README's grade table and membership section, the `agnec.yaml` header comment,
  `history.md` (one line), and `still-to-build.md` if an open item remains.

## What was built

Built as planned. `slop-gate.py` has one rule, `EXCLUDED_DIR = '.agents/iterations/'` and
`EXCLUDED_SUFFIX = '.md'`, behind one function `excluded(path)`, used by both `grade()` and
`coverage()`. The gate README gained the exclusion under "What the script measures", a row in
the grade table, and a sentence on the Medium rule for unowned files; the `agnec.yaml` header
comment says the records are never graded while the rest of its "left out on purpose" list is.

## Decisions

- **Summarised, not silent.** The text report prints one neutral line,
  `Excluded (iteration records, never graded): N`, without the paths, so a reader can see that
  something was left out without it reading as a finding. A silent drop would make the report
  claim fewer changed files than the diff has.
- **`--json` carries the same facts**: `excluded` (each record's status, path and lines) and
  `totals.excluded`. The records are absent from `changed_files`, `unowned`, `findings`,
  `all_findings`, the component statistics and `totals.files`.
- **`--coverage` applies the same rule**: the records are not listed as unowned and not counted
  in its total; one line gives their number, and its JSON has `excluded` (the paths). One rule,
  applied everywhere, rather than a grade-only exception.
- **Only Markdown is excluded.** Any other file under `.agents/iterations/` (a script, a
  `notes.md.bak`) is graded like any other file, so adding one grades Medium.
- **A rename is excluded only when both sides are records.** A record moved out of the folder,
  or a file moved or copied into it from elsewhere, is graded as usual, because one side is an
  ordinary file.

## Self-test

29 cases before, 34 after, all passing. The five new ones: only records added and modified
grade Low, with `excluded` listing both and the text report printing the count but not the
paths; a record plus an unowned file added grades Medium, set by the unowned file alone; a
non-Markdown file and a `.md.bak` under `.agents/iterations/` grade Medium as unowned; a record
renamed out of the folder is still in `changed_files`; `--coverage` leaves the records out and
still lists a `.py` file in the folder as unowned.

## The gate on this branch

Run with no flags in the worktree, before the final commit (base `origin/master`, which was
`cbce123`, one commit behind `master`):

```
Slop Gate: the architectural risk of the unmerged changes
Base: origin/master (merge-base cbce123ed397), agnec.yaml present, 13 entries
Head: working tree (HEAD f1c6829369a5 plus staged, unstaged and untracked files), 13 entries

GRADE: LOW (exit 0)

Entries: 0 added, 0 removed, 0 changed

Components touched: 1
  Build and Deployment Pipeline "Slop Gate"
    code: 0 added, 0 deleted, 1 modified, 0 renamed; lines +95 -6
    docs: 0 added, 0 deleted, 1 modified, 0 renamed; lines +15 -1

Unowned files: 3
  M PROJECT.md  +1 -0
  M docs/design/history.md  +3 -0
  M docs/design/still-to-build.md  +2 -1

Files changed: 6 (2 owned, 3 unowned, agnec.yaml itself)
Excluded (iteration records, never graded): 1
Overlaps (head files that are code of more than one component): 2
  src/sim/checkpoint.js: Domain Logic "The Game"; Backup and Recovery
  src/sim/fakeModel.js: Domain Logic "The Game"; Automated Test Suite
Stale paths (match no file at the head): 0
```

This record is the one excluded file; before this change the same branch would have graded
Medium on it. The two overlaps are the ones iteration 74 recorded, not new.

## Left out

- No open item. The exclusion is a fixed rule, not a setting: a second folder of records would
  be a new rule for Konrad to ask for.

## After the iteration

- **Konrad's ruling: `README.md` is not excluded.** "It's one of the main files": the folder's
  own definition of what a record is. `excluded()` now leaves out any `README.md` under
  `.agents/iterations/` (the constant `EXCLUDED_NOT`), so modifying it grades Low and adding one
  grades Medium, like any unowned file. The first exclusion case uses two records instead of the
  README, and a new case checks the README both ways: 35 of 35 pass.
