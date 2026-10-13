# Iteration 58 — Two presets for a new season

**Points covered:** `PROJECT.md` section 11 (Preset configurations) — the whole section.

> Let's make two preset configurations for episodes - available in the UI during creating a new
> season.
>
> First: Cheap default test — Molly: OpenAI GPT-5.6 Luna, Players: 10 …
> Second: Target config (production) — Molly: GPT-5.6 Luna, Players: 10 …

## Built

```
src/defaults.js          PRESETS (two line-ups, twenty-one ids), presetById(), applyPreset()
src/views/seasonForm.js  presetNote() and presetConfirm(), both pure and exported;
                         presetCard(), usePreset(), handPicked(); fillDefaults() extended
                         to mark the crew as well as the cast
assets/styles.css        .preset-list / .preset-btn / .preset-note (+ .is-warn)
tests/index.html         +28 checks — the data, applying it, never substituting, the wording
tests/ui.html            +18 checks — block 16c: a fresh form, both presets, the confirmation
                         and what a preset's seats are worth afterwards
PROJECT.md               section 11 marked [DONE]
CLAUDE.md                "Two presets, and the one control allowed to overwrite a pick",
                         six Still-to-build bullets, one project-state paragraph
```

Checks: **2261 → 2307**, all six pages green. `index` 985 → 1013, `ui` 645 → 663.

## The one real design problem, and how it was settled

A preset has to do the two things the season form is built to refuse: **overwrite** models
already in seats, and **set the count to ten**, which over a bigger draft means dropping
assigned seats. Iteration 39 made `setPlayerCount` refuse exactly that; iteration 54 added
the `autoFilled` `WeakSet` so the form could tell its own filling from a real pick.

The resolution the plan proposed is the one taken, and it holds up: **those rules stop the
form destroying a pick behind the user's back, not the user replacing their own draft.**
`applyPreset` therefore writes `draft.players` directly and `setPlayerCount` was not touched
— its refusal is a rule about the *count field*, other callers depend on it, and loosening it
would change what that field means everywhere.

**How explicit applying one is: a `confirm`, and only when there is a pick to lose.** The
plan recommended applying outright with no confirmation, and offered "confirm only when the
user has assigned seats themselves" as an alternative. The alternative was taken, because the
form already knows the difference and it costs one predicate:

```js
presetConfirm(preset, { seats, molly })  // null when there is nothing of the user's to lose
```

On a fresh form every slot holds a model this form put there, so the common case — open the
form, click a preset — asks nothing at all. Over a hand-built cast of twelve it asks once.
That is proportionate in a way neither extreme is: 6.4's typed phrase is for destroying
generated days and borrowing it would teach the wrong thing about which controls on this
screen are dangerous (7.2's argument, in reverse), while 7.2's no-gate is right for a rename
you can undo by typing the old name back and wrong for re-picking twelve seats by hand.

Three consequences came with it, and the third was not in the plan:

- **The seats a preset leaves behind are the user's**, so `usePreset` clears them from
  `autoFilled`. Left in it they would be the form's own filling and the next nudge of the
  count would silently drop the preset's own cast — 39's bug through the side door.
  `tests/ui.html` applies a preset, sets the count to 6 and asserts it refuses and says where
  it stopped.
- **An unresolvable id empties its slot and is named, never substituted** —
  `applyDefaults`' rule, and it also clears whatever was there, because half a preset over
  half a draft is a cast that is neither one.
- **`fillDefaults` had to start marking the crew.** Iteration 54 only recorded seats, so a
  *default* Molly was outside `autoFilled` and would have read as a hand-picked one — the
  confirmation would have fired on every fresh form. `pickerFor` has always cleared her from
  the set, so this was the missing half rather than a new idea.

**The Video Editor is left exactly as it is.** The point says nothing about it, and
`applyDefaults` already treats that slot as the user's to switch on. Asserted.

## The ids

All twenty of the plan's resolved ids were re-checked against the live catalogue
(`GET /api/v1/models`, public, no key, 445 models) rather than trusted, and all twenty were
right. `tests/index.html` asserts every preset id is still served — the same check
`DEFAULT_CAST_MODELS` already carries, so the suite is what reports a retirement.

**The two the plan could not resolve were settled by Konrad mid-iteration, and neither
matches the name in `PROJECT.md`.** Both are commented beside the id, because an id alone
cannot say why it differs, and `PROJECT.md` was deliberately left alone — it is his.

| seat | `PROJECT.md` says | id | why |
|---|---|---|---|
| production 5 | Gemini 3.7 | `google/gemini-3.1-pro-preview` | There is no plain Gemini 3.7 — every 3.x Gemini is a Flash or a Lite. The **tier** is what the seat is for, so a production line-up gives up the version number to get a Pro. |
| production 8 | Ox Alpha | `qwen/qwen3.7-plus` | No match of any kind. He asked for a Qwen3.7 Pro and there is no Pro tier either (Flash, Plus, Max), and took **Plus** on price: $0.32/$1.28 per million in/out against Max's $1.475/$4.425, and still a clear step up from the cheap preset's Qwen3.7 Flash at $0.03/$0.13. |

## What the screen looks like

A `Presets` card between the season name and the Crew card — above them because it fills
both. Each preset is one button carrying its name and one muted line, `10 players — small,
fast models, for trying a season out.`, and under the pair a note saying what the last one
did. Both buttons are dead until the catalogue arrives, for `pickerFor`'s reason: resolving
ten ids against an empty list would empty ten seats and report all ten as unserved.

Screenshots at 1536×760 before and after each preset, and again at 1536×2400 so the Cast card
is in frame. The verdict:

- The cheap preset lands seat for seat as the point writes it — DeepSeek V4 Flash 0731,
  GPT-5.6 Luna, GLM 5.3 Flash, Claude Haiku 4.5, Gemini 3.7 Flash, Kimi K2.7 Code, Grok 4.6,
  Muse Spark 1.3 Contributor, Qwen3.7 Flash, MiniMax M3 — with Molly on GPT-5.6 Luna as well,
  which is legal and is the case that proves a preset may share a model between two slots.
- The pill goes `5 / 5 assigned` → `10 / 10 assigned` and stays green; the Players field reads
  10; the estimate reads **That is about 3 episodes** with the 3 in the theme's accent, which
  is the number `CLAUDE.md` records for a cast of ten.
- The note reads `Cheap default test applied — Molly and all 10 players.` in plain text, not
  gold: "applied" is not a warning.
- The Video Editor stays off and empty in both.

**One thing the screenshots decided.** The button was three lines first (name, summary,
count) and the card came out 305px tall, which pushed the Cast card a whole card further down
a form that already scrolls. Folding the count into the summary line got it back ~36px, and
`.btn`'s `font-weight: 550` was inherited by the muted line, so it came out nearly as loud as
the name — `.preset-btn .muted { font-weight: 400 }`. Neither showed anywhere but in a
picture.

## Where the plan was wrong

- **It expected two unresolvable models and a design built around reporting them.** The plan
  was right that neither "Gemini 3.7" nor "Ox Alpha" exists, and the first version of this
  carried them as **the point's own words in the id list** so an unplaceable seat would be
  named on screen rather than left silently blank, with an exported `UNSERVED_PRESET_MODELS`
  and a check that neither is id-shaped. Konrad settled both mid-iteration, so all of that
  was deleted: every seat resolves, and the "never substitute" rule now has **no live case in
  the preset data**. It is checked against a catalogue with a model removed from it instead —
  and better than the accident would have been, because the model removed is the cheap
  preset's Molly, which is also its seat 2, so the check is about reporting per *model*
  rather than per seat.
- **It suggested `applyPreset` return `applyDefaults`' `{applied, missing}` shape.** It
  returns `{seats, filled, molly, missing}`, because the note needs the cast count separately
  from Molly and `applied` is then a redundant sum of the other two — 6.2a's own lesson
  about parts rather than a baked total, one level down.
- **It was unsure whether the `autoFilled` consequence needed a `delete` loop or fell out of
  fresh objects.** Both were possible; the loop was chosen deliberately. `applyPreset` reuses
  the seat objects it finds, so the rule lives in the view where the `WeakSet` lives and the
  line is load-bearing rather than a no-op that reads as live — `HOST_TASKS.breakfast`'s
  lesson.
- **It did not mention `fillDefaults` at all**, and extending it to the crew was needed for
  the confirmation to be right. Without it, every fresh form would have asked before applying
  a preset, which is precisely the dialog-about-nothing the gate was designed to avoid.
- **It said the floor "should not arise — but check it".** It does not: `MIN_PLAYERS` is 5,
  `MAX_SEATS` 40, and ten is between them. Checked rather than assumed, and there was nothing
  there.
- **It said the count "commits on `change` … so a preset goes through a remount too".** A
  preset does not go through the count field at all — it writes the draft and calls `render()`
  — so none of `focusCount`, the caret or `preventScroll` is involved. The remount warning was
  about the wrong path.
- **"The status line … moves"**, in the plan's screenshot instructions, is not what happens.
  `modelsNote` is the catalogue's own line (`445 models from cache.`) and applying a preset
  leaves it alone; the preset's own note is a new line in the preset card. Overwriting
  `modelsNote` would have thrown away where the catalogue came from.

## Left out

- **No preset on the season page.** "During creating a new season" is what the point says, and
  re-casting an existing season would mean deciding what that does to days already generated,
  every one of which is keyed on `player.id`.
- **No "save this draft as a preset".** Two authored line-ups is the point; a user-defined one
  is a third store to write, name and validate.
- **The confirmation counts the user's seats, it does not name them**, and applying is not
  undoable. Same standing position as 6.1's removal one register down: the question is the
  whole of the safety.
- **The Cast card is below the fold at the owner's viewport.** See the screenshot note above
  and the Still-to-build bullet; the form has always scrolled and the note in the preset's own
  card is the feedback that does not need a scroll.
- **A preset does not re-resolve itself later.** A model retired after today empties its seat
  and is named the next time the form is opened, which is right — but nothing watches for it
  except the suite.
