# agnec: Agnostic Generalized Networking and Engineering Components

agnec is a way to summarize a project's architecture as a strict YAML list of its
components. For each component, the list records what kind of component it is, which code
implements it, and which documents describe it. A project's summary is its `agnec.yaml` file.
This directory holds the standard that such files follow.

| File | What it is |
|---|---|
| `standard.yaml` | The component types an `agnec.yaml` may use, each with a short description and a template entry |
| `README.md` | This file: what the standard is and why it exists |

## Why

A codebase grows one file at a time. When change is fast, and especially when an AI agent
writes it, the architecture can grow just as quietly: a second persistence layer appears
next to the first, or a new service duplicates one that already exists. Nobody decided
either of those things; each just happened to be the shortest path to the task.

`agnec.yaml` makes the architecture something a script can check. Every component names its
code, so for any change one can count:

- which components the change touches, adds or removes, and by how much;
- which changed files belong to no component at all.

Those numbers let a review step, such as a CI job, a pre-merge check or an AI agent's review
pass, grade a change's architectural risk before it is merged into the main branch. A typical
grading:

| The change | Risk |
|---|---|
| Adds a component | High |
| Removes a component | High |
| Changes a component | Medium |
| Only changes existing files | Low |

For a high-risk change, the reviewer checks `agnec.yaml` for an existing component that
already does what the new one is for. A change that introduces a `component_type` the project
already has is worth a warning. For high-risk and medium-risk changes, the reviewer also
checks whether a migration or new instrumentation is needed before the change is merged.

## Agnostic and generalized

The component types describe what a part of the system *does*, not which product implements
it. `Relational Database` covers PostgreSQL, SQLite and any other relational database
management system. `Supplier Service` covers any third-party service the system calls over
the network. Because the types name roles rather than tools, the same vocabulary works in any
language, framework, cloud or hosting setup. It also works for any coding agent, and an
architecture keeps its summary when a tool is swapped for another.

## Grounded in SWEBOK

The types are taken from the IEEE *Guide to the Software Engineering Body of Knowledge*,
SWEBOK v4.0a (2026), and do not come from any vendor's catalogue. Every entry in `standard.yaml` carries a
comment that names the knowledge area (KA) and topic it comes from, and its
`short_description` uses SWEBOK's own wording where SWEBOK has any. Examples:

- **Feature Toggles** rather than "feature flags": Software Engineering Operations KA 3.2
  uses that term.
- **Identity and Access Management** is built on Software Security KA 1.1, which defines
  security as data access appropriate to each party's types and levels of authorization.
- **Relational Database** comes from Computing Foundations KA 6.3-6.5.

Where SWEBOK has no matching term, `standard.yaml` says so in the entry's comment. Static files
and user uploads are an example: both appear as `File Storage`, built on SWEBOK's storage
models, and are told apart by `name`.

A new type should meet the same bar. Before adding it, find the SWEBOK topic it rests on and
cite that topic in the entry's comment.

## The entry format

```yaml
- component_type: Relational Database   # a type from standard.yaml
  name: Customer Records                 # optional when the type appears only once
  short_description: >-
    What this component does in this project.
  code:
    - paths_to_code
  docs:
    - paths_to_docs
```

- `component_type` must be one of the types in `standard.yaml`.
- `name` tells apart two components of the same type. It may be omitted when a type appears
  only once in the file.
- `code` lists the paths that implement the component. Tooling uses these paths to map
  changed files to components.
- `docs` lists the documents that describe the component, such as design docs or READMEs.

A project's `agnec.yaml` copies only the entries it actually has, and replaces the stubs with
real paths.
