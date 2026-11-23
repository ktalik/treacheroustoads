# Iteration 77 - iteration records out of the Slop Gate's grade (PROJECT.md section 22 point 3)

**Status: plan.** References: `.agents/gates/slop-gate/slop-gate.py`,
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
