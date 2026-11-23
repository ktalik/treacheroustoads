# Project history

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 5-160). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

## Project state

**Milestone 1 is complete (23 points), milestone 2 is done up to point 42 plus 49 and
50, and sections 3–7 are finished.** `PROJECT.md` is
the source of truth, **its numbering has shifted before** (points have been inserted
mid-list), **it keeps growing** (points have been added mid-iteration four times now) and it
has since been **restructured into sections** — the bug list and the small UI tweaks are now
`## 3`, `## 4` and `## 5`, and what was point 51 became 50. So re-read it rather than trusting
remembered numbers, and quote a point's text rather than its number.

The game plays end to end, and **every phase of it now opens on a title card** (5.1) — the
hour, the phase name and the room over the dimmed scene, with Molly at the bottom saying one
line to camera. Molly picks Toads on day 1, the Round Table votes from day 2,
the Toads take someone each night, competitions put real equipment on the field — which
names itself one prop at a time as it goes out, a yellow ring pulsing round each in turn
(4.6, 4.6a) — and Molly
comes back at 11:30 with the result and the prize, and a season ends when one side wins.
The three ceremonies that change who is playing are on camera now — the choosing's circuit
(2.36, with a face on every frog as she passes it on the first lap since 2.50), the Toads'
robed arrival (2.37) and the sealing of the envelope (2.39) — and the day closes on an
ending screen: an endless spiral stair turning under a stationary robed Molly, with the
sealed envelope in her hand and a card inviting the next episode (2.40). She wears that robe
with her **hood back and her own head in it** in both of the last two (section 3 bug 5),
which is the one thing a robe in this castle is allowed to show. The hood itself stopped
being a nose cone in 5.3, and there are two eyes looking out of it now — the garment's own,
not anybody's.

**And the game now says its own rules out loud** (5.4): the choosing ends with Molly stating
them to the room, in five authored lines that name nobody and give no count. See "Game rules"
below — it is the second piece of authored text in the codebase and the reasoning behind it is
sharper than the ending card's.

**Day 1 now has an Interview phase** (section 7 point 1), at two in the afternoon, between
the afternoon and the choosing: Molly invites them as a group in the castle, goes through to
a chamber of her own, and sees every player alone for a short chat she may then use when she
picks the Toads that evening. It is the first phase in the game that runs **no floor loop**
and the first that is **not limited in beats**. See "The Interviews" below — it is also the
longest phase in the day by a factor of five.

**Day 1's arrival plays one boat at a time** (5.9): boat one introduces itself, makes its
small talk and closes, and only then does boat two begin. A phase is a sequence of **legs**
now — one leg holding every room, for every phase but that one. **And each boat says which
one it is** (5.13): a small card in the corner of the frame as the camera moves to it, and
the label beside the hull finally says "Boat 2" over boat two rather than "Boat 1" over all
of them.

**A floor loop shows exactly three reasoning cards** (5.10): the one player who took the
floor and spoke in its first round, and the two who were asked how they feel as it ends. It
used to show six. See "A frog thinks out loud, on a card" — where the title line now says
**which** band in bold full-strength text, a fifth larger than it was and still on one line
(section 10 point 2).

**And Molly's comment in an interview is answered** (section 10 point 1). A visit is
question, answer, comment, the answer to that, question, answer, out — her comment is often
a question and nobody used to answer it. `mollyMayComment` is what keeps that bounded; see
"The Interviews".

**And the roster says who wants to be a Toad** (section 14, moved there by section 18 point
3). Every answer in Molly's chamber carries one more structured field — `wants` / `declines`
/ `none` — and it is drawn in red, green or blue on the **top-left roster's own rows**, for
the Interviews and the choosing and nothing else, with a red `TOADS` plate once she has
chosen. Iteration 61 put it in a strip across the top of the frame and that strip is gone;
what it cost to fold it into a row was the *width* of that column, which the type now gives
ground on. And **no value appears before she has asked for it** (section 18 point 4): the
field rides every answer of a visit, which is deliberate, but it is shown only from the
answer to her Toads question onward. See "Who wants to be a Toad, on the roster".

**And every name says which team it is on, from the moment there are teams** (section 19
point 1). A green or red dot left of the name — on the tag under every frog, on a speech
bubble's tab and on the roster's rows — from the line that opens everyone's eyes at the
choosing onwards, read off `roleAt` at the beat on screen so a rewatched morning shows none,
and never on Molly. See "A team dot beside every name".

**And a room that falls silent is told so and asked once more** (section 9). A round nobody
wanted no longer ends a leg on the spot: the first one buys one more round, the second one
ends it, and the chart over the announcement says in gold that nobody wanted the floor and
they are being asked again — in gold on a background that **blinks slowly**, on the wall
clock so a rebuilt panel resumes mid-cycle (section 12 point 3). See "One more chance to break
the silence" — it is the first thing in the file whose cost a dry run cannot show, because a
scripted round never comes back empty. **And at the Round Table there is one rung below
that**: a vote that opens silent gets Molly herself, once, with a fixed line saying it is
their one chance, and then a last poll (section 12 point 4).

**Small things, all four of section 12.** A mentioned name inside a reasoning box is marked in
that player's own colour (see "A frog thinks out loud, on a card") — found in free prose,
because a thought has no addressee for 8.2's chip to frame. **Spacebar plays and pauses**, and
it goes through the Play button's own handler rather than a second definition of playing.

**The top-left corner says who is who** (7.3): one line per player on the stage, their name in
their seat colour and the model behind them beside it — read off the stage's own name tags, so
a hooded Toad is on no roster. It shares that corner with the boat card and is the one that
yields. And the **season can be renamed** (7.2), from a field on the season page, with no
confirmation and no typed phrase: it is the opposite kind of control from 6.4's day removal and
is meant to look like it.

**The rules are said when they arrive, not at the choosing** (section 8 point 3).
`WELCOME_RULES` in `ceremonies.js` is seven authored lines Molly states straight after her
welcome on day 1, so the whole of day 1 is played by people who know how the game works.
5.4's block at the choosing is unchanged and is about the Toads *having just been chosen*.
See "Game rules" below.

**The competition is worth five phases of anybody else, and it can stop before it spends
them** (section 8 point 1, then all of section 13). `actionScale` is a field on the phase in
`schedule.js`, `phaseActions(phase, actionsPerPhase)` is the only multiplication there is,
and the engine and the estimate both read it. Three became five in one character, and what
makes that a *ceiling* rather than a length is that **Molly is asked once a round whether the
task is finished** and the phase ends when she says it is — she has no victory conditions to
check, so it is 2.31's judgement asked early. She tells the field how many actions it has
before they start, and **calls half time** when half of them have gone (section 18 point 2) —
one authored line, once, at the same seam of the loop and deliberately independent of the
exit. See "The competition ends when Molly says it is over", "And half way through, she says
so" and "Cost".

**And a line addressed to somebody frames their name in their own colour** (section 8 point
2): the `→ Corvin:` run gets a chip behind it, measured off the glyphs rather than counted in
characters. See "The addressee's name is framed, and it had to be measured".

**And a new season can be cast in one click** (section 11). Two preset line-ups on the
configuration screen — a cheap one for testing and the one a real season is meant to run on,
each a Molly and ten players. It is the only control in the app allowed to overwrite a model
the user chose, and the reason it may is that the user asked; see "Two presets, and the one
control allowed to overwrite a pick".

**And a player's notebook now survives the night** (section 15). It holds 5000 characters
rather than 1000 — a budget for roughly the last five days rather than a page size — and a new
day opens with the notebooks the day before it ended on, so what somebody worked out on day 1
is still in front of them on day 4. The notes stay **day-scoped**, which is 5.12's `roleAt`
trap avoided rather than a filing choice; see "The notebook is a budget, and it survives the
night". It costs no calls and a great many tokens.

**And two tabs no longer lose a season** (section 16). `index.json` is the only list of
seasons there is, and it was rewritten whole from whichever tab wrote last — so a tab open for
a while wrote its stale list back and the other tab's new season stopped being listed, records
intact and unreachable. It is **merged** now, with the one thing a merge cannot work out for
itself (did this tab delete that season, or has it never heard of it?) handed to it; and the
tabs tell each other over a `BroadcastChannel`, so each re-reads what the other wrote — never
replacing a season object, and never while a run is in flight. What is left unsafe is said on
screen rather than left to be discovered. See "The index is shared state" under
**Persistence**.

**And the night is a fixture rather than a discovery** (section 17). Players were spending day 2's
breakfast interrogating each other like detectives; the audit found the facts nearly all present
and the loudest sentence about the night **not in a prompt file at all** — a personal log is
rendered into every later prompt, and the envelope's own line read "X was taken by the Toads in the
night", which is a body found at dawn. It names the hour and the decision now, the brief names the
**Toads Meeting** and places the departure before the table is laid, and two positive sentences say
what is known about a night and what the day is therefore for. Nothing forbids the genre, which is
5.8's rule one register up. See "The night is a fixture, not a discovery".

**And the architecture has a summary a script can check** (section 22, iteration 74).
`agnec.yaml` at the root is the project's first architecture summary in the agnec standard
(`docs/agnec/`): eleven components, each naming its code and its design docs, with the
agent scaffolding left out on purpose. The Slop Gate (`.agents/gates/slop-gate/`) is the first
gate: a stdlib-only Python script that validates `agnec.yaml` against `standard.yaml`, maps
every change not yet on `origin/master` (commits and working tree alike) to those components,
and grades it High (a component added or removed), Medium (a component's definition or its set
of files changed, or a file added outside every component) or Low (existing files modified),
with exit codes a scheduler can branch on. Its README tells the executing agent what to do with
the numbers: the reuse check, the migrations and instrumentation check, and a report in a fixed
shape.
Since iteration 77 (section 22 point 3) the iteration records, Markdown under
`.agents/iterations/` but its `README.md`, are never graded, only counted as excluded: every iteration adds one, so
every iteration had graded Medium for no architectural reason.

A new day carries `status: 'pending'` and no scenes until it is generated. A day that
stopped part-way carries a `checkpoint` and can be carried on rather than re-run. The
**last** day can also be taken back (6.1) — which undoes everything it did to the season,
not just its two files; see "A day can be taken back" under **Persistence**.

It is a git repository (it was not when this file began), and the Slop Gate reads its
history: the base it grades against is `origin/master`.

**And an agent can now be given an issue** (section 23, iteration 75). The GitHub App
`kondzio-issue-reaper-model-o5-5` picks up an issue labelled `issue-reaper` (a label for the role,
which a successor app answers to as well), adds it to `PROJECT.md`, works it in the normal workflow on the branch
`reaper/issue-<n>`, and opens the pull request; every comment, label, commit and PR shows the
app. `.agents/apps/issue-reaper/reaper.py` is the one runner, and the repository variable
`ISSUE_REAPER_ENVIRONMENT` says where it runs (a variable, so that with `local` the workflow's
job is skipped before a runner starts): Claude Code on Konrad's machine (`poll`) or a GitHub Actions job
(`.github/workflows/issue-reaper.yml`). Merging stays Konrad's.
Its first issue, #1 (iteration 76), was the `README.md` section that tells a reader how to hand
it one.


