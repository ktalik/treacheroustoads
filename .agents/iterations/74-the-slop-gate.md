# Iteration 74 - the Slop Gate and the first agnec.yaml (PROJECT.md section 22 points 1 and 2)

**Status: plan.** Everything marked *hypothesis* was guessed before the code was read closely.
Read first: `docs/agnec/README.md` and `docs/agnec/standard.yaml` in full (Konrad's draft
standard, commit 814b79f), `.agents/README.md`, `AGENTS.md`, and `docs/design/testing.md`
(only for the Chrome and scratch-file rules; this iteration does not touch the game).

**Typography rule for every file this iteration writes:** no em dash, no en dash, no other
dash-like character. Use a plain hyphen-minus `-`. (Konrad's global instruction. Older
records use em dashes, so do not copy their punctuation.)

## The points, verbatim

Section 22's preamble:

> A gate is a scenario (prompt) for an AI agent to execute when asked or scheduled. Often
> contains executable scripts doing deterministic actions and returning ground truth data.

> 1. We need a new gate. Create a directory ".agents/gates/slop-gate/". Slop Gate is a gate
> that takes care of minimizing the introduction of "AI slop" into the project.
> ".agents/gates/slop-gate" has to contain a README.md file, and an executable script. Keep in
> the readme file the short explanation of the goal of the gate. In the script itself, implement
> hard measures an AI agent can exec to reduce the "AI slop". In case there are actions needed
> for the AI agent that require inference, implement that as a separate instructions chapter in
> the readme file. The main measure is to consult the risks of unmerged changes towards merging
> to the master branch. Main action of the script: checks the agnec.yaml file of this project
> and gives hard numbers: which architectural components are changed/added/deleted and by how
> much? Which files don't belong to any architectural components? New component? -> High risk.
> Component removal? -> High risk. Component changes -> Medium risk. Only changes in existing
> files -> Low risk. In the gate instructions, instruct the gate executing agent to process the
> results. In case of High risk, consult the current agnec.yaml file and see if the current
> architecture doesn't already implement what is needed. If there is a new architectural
> component_type introduced, but that component_type is already present - raise it as a
> warning, in the gate report. In case of High risk and Medium risk, investigate if there are
> any migrations or instrumentations needed before the changes are merged and pushed to
> production.

> 2. agnec.yaml file is an Agnostic Generalized Networking and Engineering Components
> specification - an architectural design summary, in a strict YAML form. The details of the
> agnec specs are in docs/agnec/ directory. Propose the first version of an agnec.yaml file for
> our project.

**Order: point 2 first.** The gate reads `agnec.yaml`, and the gate's first real run is its
own test against the real file.

## Assumptions (stated, not asked)

1. **"Unmerged changes" = everything not yet on `origin/master`**: the commits on HEAD since
   `git merge-base origin/master HEAD`, **plus** the working tree (staged, unstaged and
   untracked files that `.gitignore` does not exclude). Konrad commits directly on `master`, so
   "unmerged" in practice means "not pushed yet" plus "not committed yet". The base falls back
   to local `master` when there is no `origin/master`. `--base REF` overrides it. `--head REF`
   compares two commits and ignores the working tree.
2. **Reading the risk table.** "Component changes" and "only changes in existing files" overlap
   if read literally, because every existing file belongs to some component. The reading here:
   - **High**: an `agnec.yaml` entry is added, or one is removed (compared as base file against
     head file, keyed by `(component_type, name)`).
   - **Medium**: an existing entry's definition changed (its `code`, `docs` or
     `short_description`), **or** a component gained or lost files (a file added, deleted or
     renamed inside its `code` paths).
   - **Low**: only modifications to files that already existed. No file is added or deleted
     inside a component, and no entry changes.
   - **Files that belong to no component** are always listed with their line counts. An *added*
     unowned file raises the grade to at least **Medium**. It may be an undeclared new component,
     and the agent has to judge that (see the instructions chapter). This is one step beyond the
     spec's table: the alternative is that a new subsystem placed outside every listed path
     grades Low. Say so in the README.
   - The overall grade is the highest grade of any finding.
3. **Membership.** A file belongs to a component when it matches one of the component's `code`
   or `docs` paths. A path is a file, a directory (ends with `/`, or exists as a directory:
   everything below it), or a glob (`*`, `**`, `?`). Code and docs counts are reported apart. A
   file matched by two components counts in both, and the overlap is reported (a hard fact the
   agent may want to know about), not an error.
4. **The script language: Python 3, standard library only** (`#!/usr/bin/env python3`, mode
   755 in git). The project has no Node and no dependencies. Parsing YAML in POSIX sh is fragile,
   and PyYAML is not guaranteed on Konrad's Windows machine. The `py` launcher there reads the
   shebang, so `py .agents/gates/slop-gate/slop-gate.py` and `./slop-gate.py` both work. Konrad's
   other scripts (`run-tests.sh`) run in Git Bash on Windows, so check every path the script
   prints and reads: forward slashes, as git prints them. Give the script a **parser for the
   strict subset agnec uses**: a top-level list of mappings; scalar keys; `>-` folded blocks;
   string lists; `#` comments. It **rejects** anything outside that subset with the line number.
   "Strict YAML form" is then something the gate enforces, not a convention. Validate every
   `component_type` against `docs/agnec/standard.yaml`, which the same parser reads. Validate
   that `name` is present when a type appears more than once, that `(component_type, name)` is
   unique, and that every `code`/`docs` path matches at least one tracked file (a stale path is a
   finding).
5. **Output.** A human-readable report on stdout by default, `--json` for the same facts as
   one JSON object. **Exit codes**: `0` Low, `10` Medium, `20` High, `2` usage or invalid
   `agnec.yaml` / `standard.yaml`. Schedulers and hooks can then branch on the grade without
   parsing text.
6. **The gate report** is the executing agent's final answer, in a fixed shape the README
   gives: the grade, the script's numbers quoted as they were printed, Warnings, the reuse check
   (High only), the migrations/instrumentation check (High and Medium), and Unowned files. The
   gate writes no file into the repo.
7. **`docs/agnec/standard.yaml` is Konrad's draft and is not edited.** If a part of this
   project fits no type in it, the gap goes into the iteration record as a proposal (with the
   SWEBOK topic it would rest on, per `docs/agnec/README.md`'s bar) for Konrad to rule on. Do
   not invent a `component_type` in `agnec.yaml` that the standard lacks. The validator would
   reject it anyway.

## Point 2: `agnec.yaml` at the repository root

The first version proposes the project's components. *Hypothesis* for the mapping (verify
against the code and `AGENTS.md`'s architecture table, then change it freely):

| component_type | name | code (sketch) |
|---|---|---|
| Domain Logic | The Game | `src/sim/` (except `fakeModel.js`?), `src/schedule.js`, `src/emotions.js`, `src/prompts.js`, `prompts/` |
| User Interface | The Player and Screens | `src/app.js`, `src/router.js`, `src/dom.js`, `src/views/`, `src/components/`, `index.html`, CSS |
| User Interface | The Stage | `src/world/` |
| User Interface | Video | `src/video/`? (no "media encoding" type exists: decide, or record a gap) |
| Supplier Service | OpenRouter | `src/llm.js`, `src/openrouter.js` |
| Runtime Configuration | | `src/env.js`, `.env.example`, `src/defaults.js`? |
| Cryptographic Material Management | | the OpenRouter key in `.env` (does the code earn this entry? `env.js` keeps the key out of prompts and logs: check) |
| Non-Relational Data Store | | `src/store.js`, `src/storage/state.js` (IndexedDB) |
| File Storage | Season Folder | `src/storage/files.js`, `src/storage/vault.js` |
| Backup and Recovery | | `src/storage/transfer.js`, `src/sim/checkpoint.js`? (export/import, checkpoints, rewind: decide which earn it) |
| File Storage | Static Files | `index.html`, `assets/` (served by `py -m http.server`) |
| Automated Test Suite | | `tests/`, `run-tests.sh`, `run-live-*.sh`, `count-checks.sh`, `src/sim/fakeModel.js`? |

Each entry: a `short_description` saying what the component does **in this project**, in the
standard's register; `code` with real paths; `docs` with the `docs/design/*.md` files that
cover it (use `AGENTS.md`'s "Design docs index"). Put a header comment at the top of the file
naming the standard it follows.

**Coverage is a hard number, not a feeling.** Give the script a `--coverage` mode that lists
every tracked file no component covers. Run it, and decide every remaining file on purpose.
Agent and project scaffolding (`AGENTS.md`, `CLAUDE.md`, `PROJECT.md`, `README.md`, `.agents/`,
`.claude/`, `.idea/`, `.gitignore`, `docs/agnec/`, `frogs-scratch.html`, `clean-chrome.sh`)
may stay unowned, or may go into an entry if a fitting type exists. The record lists what was
left out and why. Also record the coverage number (owned / tracked).

## Point 1: `.agents/gates/slop-gate/`

Files:

- `README.md`, with these chapters:
  1. **Goal**, short: what "AI slop" means here (architecture that grows without a decision:
     duplicate components, files that belong nowhere, unplanned migrations) and how the gate
     catches it before a merge or push to `master`.
  2. **Running it**: commands, flags, exit codes, the base it picks.
  3. **What the script measures**: the risk table, assumption 2 written for a reader, and
     membership rules.
  4. **Instructions for the executing agent** (the inference part), as numbered steps:
     - Run the script and quote its output. Never re-grade by hand. If it exits `2`, fixing
       `agnec.yaml` comes first.
     - **High**: for each added component, read the current `agnec.yaml` and the code of the
       existing components, and say whether the architecture already does what the new one is
       for (name the existing entry and the files). For each removed component, say where its
       responsibility went. **Warning** when an added component's `component_type` already
       exists in the base file (the script flags it as a fact; the agent states it as a warning
       and judges whether the two should be one component).
     - **High and Medium**: investigate migrations and instrumentation needed before merge or
       push. For this project, make it concrete: stored data shapes (IndexedDB, the season
       folder, exported season files, checkpoints: `docs/design/persistence.md`,
       `resume.md`), `index.json` merging, model-call cost (`cost.md`), and the tests a changed
       component needs. Keep the chapter general enough that it reads right in another project.
     - **Unowned files**: for each, say whether it belongs in an existing entry, deserves a new
       one, or is scaffolding.
     - **Report** in the fixed shape of assumption 6.
- `slop-gate.py`: executable, stdlib only, as in assumptions 1 to 5. Facts it prints: base ref
  and merge-base sha, head (or "working tree"); per component: files added/deleted/modified/
  renamed, lines +/-, split code/docs; entries added/removed/changed (with which field); added
  components whose type already existed (flag); unowned files with their status and lines;
  overlaps; stale paths; and the grade with the findings that set it. Binary files (`-` in
  `--numstat`) count as files, with lines shown as `binary`. Detect renames (`-M`).
- **Self-test**: `slop-gate.py --self-test` builds throwaway git repositories in a temporary
  directory (`tempfile`, never under `/tmp/tt-*`, never inside the repo). It asserts every
  grade and exit code: Low (modify a file), Medium (add a file to a component; change an
  entry's paths; add an unowned file), High (add an entry; remove an entry; add an entry whose
  type exists, flagged), `2` (unknown type, a non-strict construct, a duplicate key, a missing
  `name`), untracked files counted, `--head` ignoring the working tree, a rename, and a binary
  file. It prints one line per case and a total, and exits non-zero on any failure.

Also update:
- `.agents/README.md`: a `gates/` row, and one line saying what a gate is (section 22's
  preamble).
- `AGENTS.md`: in the Commands section, one line: before pushing to `master`, or when asked,
  run the Slop Gate (`.agents/gates/slop-gate/README.md`). In the design docs index: a row for
  `agnec.yaml` / `.agents/gates/` pointing to `docs/agnec/README.md` and the gate's README. Also
  say that `agnec.yaml` is updated in the same change that adds, removes or moves a component.
  Keep AGENTS.md to rules only.
- `docs/design/history.md` (one paragraph) and `still-to-build.md` (open items: standard
  gaps, scheduling the gate, anything left out).
- `PROJECT.md`: `[ITERATION 74]` on both points now, `[DONE]` when they land.

## What must not break, and what not to do

- `src/`, `tests/` and the served app are not touched, so the browser suites are not needed.
  If something under `src/` changes anyway, run `sh run-tests.sh` before committing.
- Never call OpenRouter. Nothing here needs a model.
- Scratch files go in the session scratchpad. Nothing is named `/tmp/tt-*`. Run
  `sh clean-chrome.sh` at the end, even though no Chrome should have run.
- Heredocs collapse `\\`: write the script with a file-editing tool, not a heredoc.
- Do not edit `docs/agnec/standard.yaml` or `docs/agnec/README.md`.

## Verification (record the measured numbers)

1. `--self-test`: all cases pass. Record the count.
2. The script against the real repo, with this iteration's own uncommitted changes: expected
   **High** (a new top-level file that is not yet in the base `agnec.yaml`, and new files under
   `.agents/`). Be careful: with no `agnec.yaml` at the base, every entry is "added". Decide how
   the script handles a base without the file (*hypothesis*: report "no agnec.yaml at base:
   every component is new" as High, with a note), and record what it printed.
3. After committing locally (not pushed), the same run against `origin/master` gives the same
   facts from the commit range.
4. `--coverage`: the owned/tracked number and the deliberate exclusions.
5. One full gate run: follow the README's instructions as the executing agent, on this
   iteration's own diff, and paste the resulting gate report into the record. That proves the
   instructions can be followed as written.
6. `git ls-files -s .agents/gates/slop-gate/slop-gate.py` shows mode `100755`.
7. `grep -nP '[\x{2010}-\x{2015}\x{2212}]'` over every file this iteration wrote finds nothing.

## Commits

On `master`, directly (no branch). First this plan together with `PROJECT.md`'s
`[ITERATION 74]` marks. Konrad's uncommitted rewording of point 2 is already in the working
tree, and it goes into this commit. Then the work, with this record rewritten as the done record
("Status: done", with what was built, the design choices, where the plan was wrong, and the
measured numbers, in the shape of iteration 73's record) and `PROJECT.md`'s `[DONE]`. Do not
push.
