# Iteration 74 - the Slop Gate and the first agnec.yaml (PROJECT.md section 22 points 1 and 2)

**Status: done.** References: `docs/agnec/README.md` and `docs/agnec/standard.yaml` (Konrad's
draft standard, commit 814b79f, not edited), `.agents/gates/slop-gate/README.md` (the gate),
`agnec.yaml` (the summary), `docs/design/history.md`, `docs/design/still-to-build.md`. Nothing
under `src/` or `tests/` changed, so the browser suites were not run; no model was called.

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

## What was built

- **`agnec.yaml`** at the root: eleven components, every `component_type` from
  `docs/agnec/standard.yaml`, every `code` and `docs` path real (0 stale), a header comment
  naming the standard, the strict subset and the files left out on purpose.

  | component_type | name | code |
  |---|---|---|
  | Domain Logic | The Game | `src/sim/`, `src/schedule.js`, `src/emotions.js`, `src/prompts.js`, `prompts/` |
  | User Interface | Screens | `index.html`, `assets/styles.css`, `src/app.js`, `src/router.js`, `src/dom.js`, `src/defaults.js`, `src/views/`, `src/components/` |
  | User Interface | The Stage | `src/world/` |
  | User Interface | Video | `src/video/` |
  | Supplier Service | OpenRouter | `src/llm.js`, `src/openrouter.js` |
  | Cryptographic Material Management | | `src/env.js`, `.env.example` |
  | Non-Relational Data Store | | `src/store.js`, `src/storage/state.js` |
  | File Storage | Season Folder | `src/storage/files.js`, `src/storage/vault.js` |
  | File Storage | Static Files | `assets/brand/`, `assets/sounds/`, `.idea/runConfigurations/` |
  | Backup and Recovery | | `src/sim/checkpoint.js`, `src/storage/transfer.js` |
  | Automated Test Suite | | `tests/`, `run-tests.sh`, `run-live-store.sh`, `run-live-video.sh`, `count-checks.sh`, `clean-chrome.sh`, `src/sim/fakeModel.js` |

  Docs follow `AGENTS.md`'s design docs index (for example `persistence.md` under all three
  stores, `speech-bubbles.md` under Screens and The Stage).
- **`.agents/gates/slop-gate/slop-gate.py`**, mode `100755`, Python 3 standard library only:
  - a parser for the strict subset (top-level list of mappings, plain or simply quoted scalars,
    `>-` folded blocks, string lists, `#` comments) that rejects everything else with the line
    number: flow collections, anchors, aliases, tags, literal blocks, document markers, tabs,
    unknown keys, duplicate keys, nested mappings;
  - validation: `standard.yaml` read by the same parser; every `component_type` in it; `name`
    required for a repeated type; `(component_type, name)` unique; `component_type`,
    `short_description` and `code` required; paths relative with forward slashes;
  - the snapshot: base `origin/master` (else `master`, else `--base`), merge-base, and either
    the working tree (a throwaway copy of the index in a temp directory with `git add -A`, so
    staged, unstaged and untracked-not-ignored files and renames come out of one
    `git diff --cached -M`) or `--head REF` (a commit range, working tree ignored);
  - the grade (High: entry added or removed; Medium: entry changed, a component gained, lost or
    renamed a file, or a file added outside every component; Low: existing files modified), per
    component counts code and docs apart, binary files counted with lines `binary`, unowned
    files with status and lines, code overlaps, stale paths, and the findings that set the grade;
  - `--json`, `--coverage`, `-C DIR`, `--self-test`; exit `0`/`10`/`20`/`2`.
- **`.agents/gates/slop-gate/README.md`**: Goal, Running it, What the script measures,
  Instructions for the executing agent (five numbered steps), and the report shape.
- **`AGENTS.md`**: one Commands bullet (run the gate before pushing to `master` or when asked;
  `agnec.yaml` changes in the same change that adds, removes or moves a component) and one row
  in the design docs index. **`.agents/README.md`**: the `gates/` row with section 22's
  definition. **`history.md`**: one paragraph, and the stale "Not a git repo" line corrected.
  **`still-to-build.md`**: the standard's gaps, scheduling, the coverage number.

## Design choices

- **The base is the merge-base with `origin/master`, plus the working tree.** Konrad commits on
  `master`, so "unmerged" means "not pushed" plus "not committed". On `master` with no remote,
  the local-`master` fallback makes the merge-base `HEAD` and only the working tree is graded;
  the README says so and `--base` is the way out.
- **The real index is never written.** A copy in a temp directory gets `git add -A`. Git writes
  blob objects for the untracked files into the object store, which is harmless (unreferenced,
  collected by `gc`); nothing else in `.git` changes.
- **An added unowned file is Medium**, one step past the spec's table, so that a new subsystem
  put outside every path cannot grade Low. A modified unowned file stays Low, and a renamed
  unowned file is not "added".
- **Overlaps count code only.** A design doc describing two components is normal (eight docs do
  here); a source file implementing two is the fact worth listing (two here: `checkpoint.js`,
  `fakeModel.js`).
- **Stale paths are listed, not graded.** A path gone stale because files were deleted already
  grades Medium through the deletions; a path stale in both base and head is old news. The README
  tells the agent to treat it like an unowned file.
- **`agnec.yaml` itself is never an unowned file**: it is reported through its entries.
- **No `agnec.yaml` at the base, or one that does not parse**, is "every entry added": High, with
  a note. A head `agnec.yaml` or `standard.yaml` that is missing or invalid is exit `2`.
- **Cryptographic Material Management instead of Runtime Configuration** for `src/env.js`: the
  only value `.env` holds is the OpenRouter key, and the module's work is the standard's
  description of that type (store it, hand it out, refuse a placeholder, keep it out of prompts:
  the key only ever goes into the `Authorization` header in `llm.js`, never into a logged body).
  A second entry over the same two files would have been an overlap with nothing to add.
- **`src/defaults.js` belongs to Screens**: it is the configuration screen's starting line-up
  (`config-screen.md`), not a setting bound at run time.
- **Static Files holds only the assets nobody edits as code** (brand images, the bubble sound)
  and the run configuration that serves them; `index.html` and `assets/styles.css` are the
  Screens' code. `assets/music/` is gitignored and so not listed (it would be a stale path).
- **The video is a third User Interface**, the episode presented as a file instead of a page. See
  the first gap below.

## Where the plan was wrong

- **The hypothesis table**: Runtime Configuration was dropped (see above); `defaults.js` went to
  Screens; `index.html` left Static Files; `checkpoint.js` and `fakeModel.js` sit in two
  components each (Domain Logic covers `src/sim/` as a directory, and both files really serve
  two roles: a checkpoint is the game's own resume point and a restore point; the stand-in model
  is test code and the app's dry-run mode). `docs/design/history.md` and `still-to-build.md` are
  project-wide records and stay unowned.
- **The self-test's base.** The first two committed-change cases graded Low, correctly: with
  only local `master`, the merge-base is `HEAD`. The test repositories now set
  `refs/remotes/origin/master` at their base commit, as a pushed repository would have.
- **"A stale path is a finding"** became a listed fact with no grade (see above).
- **Overlaps** were planned over all paths; docs overlaps turned out to be eight of ten and all by
  design, so only code overlaps are listed.
- **`history.md` said "Not a git repo. Do not assume `git` history exists."** That was stale and
  the gate depends on git, so the line now says the opposite.
- **`code` is required** in an entry; the standard's README shows it in every entry but does
  not say so. A docs-only component (see the third gap) would need that relaxed.

## Gaps in the standard (proposals for Konrad)

`docs/agnec/standard.yaml` was not edited. Each proposal names the SWEBOK area it would rest on;
the topic numbers were **not** checked against SWEBOK v4.0a here and need confirming before a
type is added, per `docs/agnec/README.md`'s bar.

1. **Media encoding.** `src/video/` films the stage, mixes audio and muxes an MP4 with
   WebCodecs. Filed as a third `User Interface` ("presents the system to its users") for want
   of a type for producing media files. A type such as `Media Processing` could rest on
   Computing Foundations KA (data representation and multimedia); to confirm.
2. **Agent and engineering tooling.** `.agents/` (iteration records, the gate), `AGENTS.md`,
   `CLAUDE.md`, `.claude/`. No type fits; the gate script is close to `Automated Test Suite` but
   it grades architecture, not behaviour, and most of the gate is instructions. A type such as
   `Quality Gate` could rest on the Software Quality KA (reviews and audits); to confirm.
   **Konrad's ruling (after the iteration):** no new type. CI/CD testing includes gates, so
   `.agents/gates/` is a `Build and Deployment Pipeline` named "Slop Gate", citing SWEBOK
   Software Maintenance KA 4.4 (Continuous Integration, Delivery, Testing, and Deployment).
   Point 1 (media) stays a `User Interface`, also by his ruling.
3. **Requirements and project records.** `PROJECT.md` is the requirements specification;
   `history.md`, `still-to-build.md` and the iteration records are its trace. A
   `Requirements Specification` type could rest on the Software Requirements KA; it would have
   `docs` but no `code`, so the entry format would need `code` optional.
4. **Test doubles shipped in the product.** `fakeModel.js` is both test code and the app's
   dry-run mode. Left as an overlap rather than a gap; noted in case Konrad prefers one owner.

## Measured

- **`--self-test`: 29 of 29 cases pass**: Low (modified file, no change, modified unowned file,
  binary file), Medium (committed file added, untracked file counted with an ignored one not,
  entry's `code` changed, unowned file added, rename, delete plus add), High (entry added, entry
  removed, entry of a type already present flagged, no `agnec.yaml` at the base), `--head`
  ignoring the working tree, `origin/master` preferred and `--base` overriding, `--coverage`,
  stale path, and exit `2` for an unknown `--base`, unknown type, flow list, literal block,
  duplicate key, missing `name`, duplicate component, unknown key, tab, missing `code`, anchor.
- **`--coverage`: 118 of 206 files owned (57.3%)**, `agnec.yaml` itself not counted, 0 stale
  paths. The 88 unowned files are all deliberate: 77 under `.agents/`, plus `.claude/settings.json`,
  `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `PROJECT.md`, `README.md`, `docs/agnec/README.md`,
  `docs/agnec/standard.yaml`, `docs/design/history.md`, `docs/design/still-to-build.md`,
  `frogs-scratch.html`. Every file under `src/`, `tests/`, `prompts/`, `assets/` and
  `docs/design/` (but the two records) is owned.
- **The gate on this iteration's own uncommitted diff: HIGH, exit 20** (no `agnec.yaml` at the
  base: 11 entries added), 8 unowned changed files, 2 code overlaps, 0 stale paths.
- **After committing (not pushed)**: the plain run and `--head HEAD` both give the same facts as
  the uncommitted run, from the commit range `origin/master..HEAD`: the `--json` output of all three runs is identical but for its `head` field, exit 20 each.
- `git ls-files -s .agents/gates/slop-gate/slop-gate.py`: mode `100755`.
- `grep -nP '[\x{2010}-\x{2015}\x{2212}]'` over every file this iteration wrote: nothing.

## The gate run on this iteration (the report, as the executing agent wrote it)

Run on the working tree just before commit 2 (base `origin/master` at 814b79f, plan commit
8fd0a58 on top, this iteration's work uncommitted), following
`.agents/gates/slop-gate/README.md` step by step.

````markdown
## Slop Gate report

**Grade: HIGH** (exit 20), base `origin/master` at `814b79fe3efd`, head working tree (HEAD `8fd0a58231b9`)

### Numbers
```
Slop Gate: the architectural risk of the unmerged changes
Base: origin/master (merge-base 814b79fe3efd), agnec.yaml absent, 0 entries
Head: working tree (HEAD 8fd0a58231b9 plus staged, unstaged and untracked files), 11 entries

GRADE: HIGH (exit 20)
Note: no agnec.yaml at the base: every component is new
Set by:
  HIGH   component added: Domain Logic "The Game"
  HIGH   component added: User Interface "Screens"
  HIGH   component added: User Interface "The Stage"
  HIGH   component added: User Interface "Video"
  HIGH   component added: Supplier Service "OpenRouter"
  HIGH   component added: Cryptographic Material Management
  HIGH   component added: Non-Relational Data Store
  HIGH   component added: File Storage "Season Folder"
  HIGH   component added: File Storage "Static Files"
  HIGH   component added: Backup and Recovery
  HIGH   component added: Automated Test Suite

Entries: 11 added, 0 removed, 0 changed
  + Domain Logic "The Game"
  + User Interface "Screens"
  + User Interface "The Stage"
  + User Interface "Video"
  + Supplier Service "OpenRouter"
  + Cryptographic Material Management
  + Non-Relational Data Store
  + File Storage "Season Folder"
  + File Storage "Static Files"
  + Backup and Recovery
  + Automated Test Suite

Components touched: 0

Unowned files: 8
  M .agents/README.md  +1 -0
  A .agents/gates/slop-gate/README.md  +170 -0
  A .agents/gates/slop-gate/slop-gate.py  +1148 -0
  A .agents/iterations/74-the-slop-gate.md  +294 -0
  M AGENTS.md  +5 -0
  M PROJECT.md  +2 -2
  M docs/design/history.md  +14 -1
  M docs/design/still-to-build.md  +18 -1

Files changed: 9 (0 owned, 8 unowned, agnec.yaml itself)
Overlaps (head files that are code of more than one component): 2
  src/sim/checkpoint.js: Domain Logic "The Game"; Backup and Recovery
  src/sim/fakeModel.js: Domain Logic "The Game"; Automated Test Suite
Stale paths (match no file at the head): 0
```

### Warnings
- No added entry is flagged `[TYPE ALREADY PRESENT AT BASE]`: the base has no `agnec.yaml`, so
  the flag cannot fire. Checked instead against each other (README step 2, last bullet):
  `User Interface` appears three times and `File Storage` twice. Each pair is judged in the
  reuse check below; none is one component under two names.
- Two source files are code of two components (`src/sim/checkpoint.js`, `src/sim/fakeModel.js`).
  Deliberate (see "Design choices"), but a change to either will count against both.

### Reuse check (High only)
- **All eleven entries are new because the file is new**; none adds code. The question is
  whether any two describe one component.
- **User Interface "Screens" / "The Stage" / "Video"**: three presentation surfaces with their
  own code and docs. The Stage (`src/world/`) builds and draws a beat; Screens (`src/views/`,
  `src/components/`) is the routed app around it; Video (`src/video/`) reuses the Stage's
  drawing through `raster.js` rather than duplicating it, and adds the encoding the others do
  not have. Three entries, kept.
- **File Storage "Season Folder" / Non-Relational Data Store**: both persist seasons, by design
  ("There are two backing stores and they are not alternatives", `src/store.js`;
  `persistence.md`): IndexedDB is always written, the folder is an opt-in mirror behind the same
  read/write/remove interface. Not a duplicate.
- **File Storage "Static Files" / "Season Folder"**: read-only assets served by the dev server,
  against user data written at run time. Different jobs, told apart by `name` as the standard
  intends.
- **Backup and Recovery / the stores**: `transfer.js` bundles the folder's own shapes
  (`seasonConfigOf`, `episodeOf`, `logOf` from `vault.js`) instead of inventing a second
  serialisation, so it reuses the stores rather than shadowing them.
- No component was removed.

### Migrations and instrumentation (High and Medium)
- **Stored data**: none needed. No file under `src/` changed, so no IndexedDB, season-folder,
  exported-file, checkpoint or `index.json` shape changed.
- **Costs**: none. No prompt, schedule or model call changed; the gate never calls a network API.
- **Instrumentation**: the gate is its own instrument: `--self-test` (29 of 29 cases pass) and
  `--coverage` (118 of 206 files owned, 0 stale paths).
- **Tests**: `sh run-tests.sh` not needed (nothing under `src/` or `tests/` changed, per
  `docs/design/testing.md`); the gate's self-test ran on this change.

### Unowned files
- `.agents/README.md`, `.agents/gates/slop-gate/README.md`, `.agents/gates/slop-gate/slop-gate.py`,
  `.agents/iterations/74-the-slop-gate.md`, `AGENTS.md`: agent scaffolding, left out on purpose
  (`agnec.yaml` header). The gate script is the one borderline file; the standard has no type
  for it (gap 2).
- `PROJECT.md`, `docs/design/history.md`, `docs/design/still-to-build.md`: the project's
  requirements and records, left out on purpose (gap 3).
- No stale path. Both overlaps are new with this file and deliberate.

### Verdict
Merge as is. Konrad to rule on the four standard gaps; none blocks the push.
````
