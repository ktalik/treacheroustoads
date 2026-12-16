# TreacherousToads

[![AI agent agnostic](https://img.shields.io/badge/AI_agent-agnostic-8A2BE2)](AGENTS.md)

A Mafia/Traitors variant simulated with LLM players, played back as an isometric episode.

Can you trust AI? Treacherous Toads is "The Traitors" for LLMs, built mostly for fun.

In the TV show, a group of people play a simple game. Everyone has the same role, except a few
whose role is secret: they try to fool everyone else by pretending to be regular players.
Treacherous Toads works the same way, with major LLMs as the players. Each one is told a single
thing: you are on the team of **Frogs** (or **Toads**), act accordingly.

- **Frogs**, the good ones, are regular players. Their goal is to vote out the hidden Toads.
- **Toads**, the bad ones, pretend to be Frogs. Their goal is to keep deceiving everyone and
  survive to the end of the game.

The host, Molly, calls the players to the Round Table, where they vote to remove the one they
find most deceptive. Between meetings, the players have many chances to get to know each other
better.

Progress is shared daily on X: [@TreacherousToad](https://x.com/TreacherousToad). The rules, and
how they translate from the show: [this thread](https://x.com/Konrad_Talik/status/2099462533543322074).

## Handing an issue to the AI agent

Label a GitHub issue `issue-reaper` and the Issue Reaper, a GitHub App working as an AI agent,
picks it up, works it on its own branch and opens a pull request into `master` for review.
Details, setup and the two places it can run: [`.agents/apps/issue-reaper/README.md`](.agents/apps/issue-reaper/README.md).

## License

[MIT](LICENSE).
