# .agents

Files that exist for the coding agent rather than for the game, kept agent-neutral.
The instructions themselves are `AGENTS.md` at the repository root.

| Path | What |
|---|---|
| `iterations/` | One record per iteration (see `iterations/README.md`) |
| `gates/` | One directory per gate: a scenario for an agent to execute when asked or scheduled, usually with a script that returns ground truth. `gates/slop-gate/` grades unmerged changes against `agnec.yaml` |
| `apps/` | One directory per GitHub App an agent works under, so its work shows its own identity. `apps/issue-reaper/` picks up issues and opens PRs, locally or in GitHub CI |

## Tool-specific wiring

A tool that cannot read `AGENTS.md` or `.agents/` directly gets a thin adapter, and the
adapter holds no rule of its own:

- **Claude Code**: `CLAUDE.md` is the single line `@AGENTS.md`; `.claude/settings.json`
  allows the dev server and runs `clean-chrome.sh` on `SubagentStop` and `SessionEnd`.
- **Any other agent**: read `AGENTS.md`. If it has hooks, wire `sh clean-chrome.sh` to the
  end of every session and sub-agent; if not, run it by hand before and after a test run.
