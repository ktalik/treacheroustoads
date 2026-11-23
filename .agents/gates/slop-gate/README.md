# The Slop Gate

A gate is a scenario for an AI agent to execute when asked or scheduled. This one has a
script that returns hard numbers, and a chapter of instructions for the parts that need
judgement.

## Goal

"AI slop", for this gate, is architecture that grows without anyone deciding it: a second
component that does what an existing one already does, files that belong to no component, a
component that quietly disappears, a stored data shape that changes with no migration. Each of
these is the shortest path to some task, and none of them shows up in a diff that only shows
lines.

The gate reads the project's architecture summary, `agnec.yaml` (the standard is
`docs/agnec/`), and grades the changes not yet on `master` by what they do to that
architecture: High, Medium or Low. The executing agent then does the inference the numbers
cannot: whether a new component duplicates an old one, and whether a migration or new
instrumentation is needed before the change is merged and pushed.

## Running it

From anywhere inside the repository (Python 3, standard library only):

```sh
.agents/gates/slop-gate/slop-gate.py              # Linux, macOS, Git Bash
py .agents/gates/slop-gate/slop-gate.py           # Windows (the py launcher reads the shebang)
```

| Flag | What it does |
|---|---|
| (none) | Grades every change not yet on the base: the commits since the merge-base, plus the working tree (staged, unstaged and untracked files that `.gitignore` does not exclude) |
| `--base REF` | Compare against `REF` instead of the default base |
| `--head REF` | Compare the merge-base with commit `REF`, ignoring the working tree |
| `--json` | The same facts as one JSON object (for a scheduler or a hook) |
| `--coverage` | Lists every file at the head that no component covers, with owned / total |
| `--self-test` | Builds throwaway git repositories in a temporary directory and checks every grade and exit code |
| `-C DIR` | Run as if started in `DIR` |

**The default base** is `origin/master`, or the local `master` when there is no
`origin/master`. On `master` with no remote the merge-base is `HEAD` itself, so only the
working tree is graded; pass `--base` to grade commits as well.

**Exit codes**: `0` Low, `10` Medium, `20` High, `2` a usage error or an invalid `agnec.yaml`
or `docs/agnec/standard.yaml` (the error names the file and line).

The script writes nothing into the repository. To see untracked files and renames in one diff
it adds the working tree to a throwaway copy of the git index in a temporary directory; the
real index is never touched.

## What the script measures

**Validation first.** `agnec.yaml` and `docs/agnec/standard.yaml` are read by one parser for
the strict subset agnec uses: a top-level list of mappings, scalar values (plain, or simply
quoted), `>-` folded blocks, lists of strings, and `#` comments. Flow collections, anchors,
aliases, tags, literal blocks, document markers and tabs are rejected with the line number.
Each entry may have only `component_type`, `name`, `short_description`, `code` and `docs`;
`component_type`, `short_description` and `code` are required. Every `component_type` must be a
type in `standard.yaml`; `name` is required when a type appears more than once; the pair
`(component_type, name)` must be unique. Any of these failing is exit `2`.

**Membership.** A file belongs to a component when it matches one of the component's paths: a
file, a directory (a path ending in `/`, or one that has files below it), or a glob (`*` within
one directory level, `**` across levels, `?`). A file matched by `docs` counts as docs, any
other match as code. A file may belong to two components; it is counted in both, and files that
are code of more than one component are listed as overlaps. A path that matches no file at the
head is listed as stale. `agnec.yaml` itself is reported through its entries, never as an
unowned file.

**The one exclusion: the iteration records.** A Markdown file under `.agents/iterations/` (at
any depth, name ending in `.md`, but never a `README.md`) is never graded: it sets no finding, is not listed as changed
or unowned, and does not count in the totals, whether it is added, modified, deleted or renamed
inside that folder. The workflow adds one in every iteration, so grading them would make every
iteration Medium for no architectural reason. The report still says how many there were, in one
line (`Excluded (iteration records, never graded): N`), and `--json` lists them under `excluded`
with their status and lines. `--coverage` applies the same rule: the records are not listed as
unowned and not counted in its total, and one line gives their number. Any other file in that
folder (a script, a `.md.bak`) is graded like any other file, and a rename that crosses the
folder's boundary is graded too, because one of its sides is an ordinary file. The rule is one
constant pair in the script, `EXCLUDED_DIR` and `EXCLUDED_SUFFIX`.

**The grade** is the highest grade of any finding:

| Finding | Grade |
|---|---|
| An entry added to `agnec.yaml` (keyed by `component_type` and `name`) | High |
| An entry removed | High |
| An entry's `short_description`, `code` or `docs` changed | Medium |
| A file added to, deleted from or renamed inside a component, or moved between components | Medium |
| A file added that belongs to no component | Medium |
| An existing file modified (owned or not) | Low |
| An iteration record (`.agents/iterations/**.md`, not `README.md`) added, modified, deleted or renamed | none (counted as excluded) |

The last Medium row goes one step past the plain table in `docs/agnec/README.md`: without it, a
new subsystem placed outside every listed path would grade Low. It may be an undeclared
component, which is for the agent to judge. The iteration records are the one exception to it
(see the exclusion above).

With no `agnec.yaml` at the base (or one that does not parse), every entry at the head is
added, so the grade is High, with a note saying why.

**Facts printed**, for every run: the base ref and merge-base, the head; entries added,
removed and changed (with the fields that changed); added entries whose `component_type` is
already present at the base, flagged `[TYPE ALREADY PRESENT AT BASE]`; per component, files
added, deleted, modified and renamed and lines added and deleted, code and docs apart (a binary
file counts as a file, with its lines shown as `binary`); unowned changed files with their
status and lines; overlaps; stale paths; and the findings that set the grade. Renames are
detected (`git diff -M`).

## Instructions for the executing agent

These are the steps that need inference. Follow them in order.

1. **Run the script and quote its output.** Run it without flags, unless the request names a
   base or a commit. Never re-grade by hand, and never soften a grade: the grade is the
   script's. If it exits `2`, fixing `agnec.yaml` (or reporting what is wrong with
   `standard.yaml`) comes before anything else; run it again after the fix.

2. **High: the reuse check.** For each added component, read the current `agnec.yaml` (the
   base version, `git show <merge-base>:agnec.yaml`, when the change edits it) and the code of
   the existing components that could do the same job. Say whether the architecture already
   implements what the new component is for, naming the existing entry and its files. Then
   say whether the new entry should stay, merge into the existing one, or be dropped in favour
   of it.
   - **Warning:** for every added entry flagged `[TYPE ALREADY PRESENT AT BASE]`, raise a
     warning in the report: a new component of a type the project already has. Judge whether
     the two should be one component, and say why they should or should not.
   - For each removed component, say where its responsibility went (which entry, which files),
     or that it was deliberately dropped and by whose decision.
   - When every component is new because the base has no `agnec.yaml`, check the entries
     against each other instead: is any pair of entries one component under two names?

3. **High and Medium: migrations and instrumentation.** For every component the change adds,
   removes or changes, decide what has to happen before the change is merged and pushed:
   - **Stored data.** Does the change alter a shape that is already stored somewhere the
     change does not rewrite: a database, files on a user's disk, exported files, saved
     checkpoints, caches? If so, name the migration (or the backward-compatible read) and
     whether it exists. In this project: the IndexedDB store and the season folder
     (`docs/design/persistence.md`), exported season files (`src/storage/transfer.js`),
     checkpoints and rewind (`docs/design/resume.md`), and the merged `index.json`, which is
     merged and never overwritten.
   - **Costs and external services.** Does it change how often a paid or rate-limited service
     is called? In this project: the model calls and their estimate (`docs/design/cost.md`).
   - **Instrumentation.** Can a failure of the new or changed behaviour be seen? Name the log,
     the error surface or the test that would show it, or say that none exists.
   - **Tests.** Which tests cover the changed component, and did they run on this change? In
     this project: `sh run-tests.sh` (and the live suites when `docs/design/testing.md` says
     so).
   If none is needed, say so per component, with the reason.

4. **Unowned files.** For each unowned file the script lists, say whether it belongs in an
   existing entry (name it, and propose the path to add), deserves a new entry (name a
   `component_type` from `docs/agnec/standard.yaml`), or is scaffolding that stays unowned
   (the files `agnec.yaml`'s header comment lists as left out on purpose). A stale path or an
   overlap that the change caused gets the same treatment.

5. **Report**, as your final answer, in this shape and nothing longer than it needs to be.
   The gate writes no file.

```markdown
## Slop Gate report

**Grade: HIGH | MEDIUM | LOW** (exit N), base `<ref>` at `<merge-base>`, head `<ref or working tree>`

### Numbers
<the script's output, quoted as printed>

### Warnings
- <one line per added entry whose component_type was already present, with the judgement>
- <anything else the agent thinks must be read before merging>
(or "None.")

### Reuse check (High only)
- <per added or removed component: what already does it, or where its job went>

### Migrations and instrumentation (High and Medium)
- <per component: stored data, costs, instrumentation, tests; or "none needed, because ...">

### Unowned files
- <per file: existing entry / new entry / scaffolding, with the reason>

### Verdict
<one or two sentences: merge as is, fix first (what), or ask the owner (what)>
```
