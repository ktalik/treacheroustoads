# Season configuration: defaults and presets

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 2861-2956). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

`openrouter.js` caches the catalogue separately under `treacheroustoads.models.v1`.

**Default models** (`src/defaults.js`) pre-fill the configuration screen once the catalogue
loads. They are resolved by id against the live list — a retired model leaves its slot empty
and is named in the status line, never silently substituted — and only empty slots are
touched, so a user's pick is never overwritten. Avoid `:batch` ids there; they run through
the batch API and are useless for an interactive run.

**The cast list is five long and `defaultCastModel(index)` cycles it** (6.2b), so seat 6 takes
the first model again and a cast of forty opens with forty filled seats. That is only legal
because two seats sharing a model is a legitimate matchup — `validateSeasonConfig` has never
had a duplicate rule. Cycling multiplies the retired-model case rather than changing it: one
retired default empties seats 3, 8 and 13, names itself **once** in `missing`, and substitutes
nothing.

**Growing the cast fills the new seats as they appear**, and the shrink rule had to learn the
difference. `seasonForm.js` reaches `applyDefaults` only through `fillDefaults()`, which
records the seats it filled in a `WeakSet` (`autoFilled`); a seat leaves the set the moment
its picker is touched. Shrinking drops seats that are empty **or** auto-filled and still stops
at the last one the user assigned. Without that, 6.2b would have made typing 12 a one-way
door: every new seat would arrive with a model in it and iteration 39's "never destroy a
pick" would refuse to give it back.

**`estimateNote()` returns the sentence in parts, never pre-baked** (6.2a): `{lead, count,
unit, assumed}`. The count is what the total-players field exists to answer and it took
seconds to find inside its own prose, so the view draws it as its own `<strong
class="cast-estimate-count">` in `--accent` at `1.5em`. Parts rather than a string the view
picks a number out of — a regex over your own sentence breaks on the next pluralisation. The
spaces around it are text nodes in the view, and the line is **inline flow, not flex**: a flex
item's trailing whitespace hangs off its own line box, which reads as "That is about3
episodes." The `assumed` half stays attached and the same size it was — iteration 39 put it
there because the estimate disagrees with 6.2's own arithmetic in two places, and making the
number louder must not make its footnote quieter.

### Two presets, and the one control allowed to overwrite a pick (section 11)

`PRESETS` in `src/defaults.js` is two whole configurations — "Cheap default test" and "Target
config (production)", the point's own names — each a Molly and ten seats, and they sit beside
`DEFAULT_CAST_MODELS` because that is where a model line-up lives. Two controls on the
season **creation** form apply one; `applyPreset(draft, preset, models)` is the pure half and
the view does nothing but call it and draw what came back.

**Applying a preset is the one thing in this app that may overwrite a model the user chose,
and that is not a loosening of 6.2's rule but the other side of it.** `applyDefaults` never
touches a filled slot and `setPlayerCount` will not shrink past an assigned seat, because
those rules stop the **form** destroying a pick behind the user's back — not the user
replacing their own draft. So a preset writes `draft.players` directly, and
`setPlayerCount` is untouched: its refusal is a rule about the *count field*, other callers
depend on it, and relaxing it to let a preset through would change what that field means
everywhere. Four things go with it:

- **The seats a preset leaves behind are the user's**, so `usePreset` clears every one of
  them from `autoFilled`. Left in that set they would be the form's own filling, and the next
  nudge of the count would silently drop the preset's own cast — iteration 39's bug coming
  back through the side door. `tests/ui.html` nudges the count after applying and asserts the
  refusal.
- **A `confirm`, and only when there is a pick to lose.** `presetConfirm(preset, handPicked)`
  returns **null** on a fresh form, where every slot holds a model this form put there and a
  dialog would be about nothing; it asks when the user has assigned seats or Molly herself.
  Not 6.4's typed phrase — that machinery is for destroying generated days and borrowing it
  would teach the wrong thing about which controls here are dangerous (7.2's argument, from
  the other side) — and not 7.2's no-gate either, because re-picking twelve seats by hand is
  not "type the old name back".
- **`fillDefaults` now marks the crew as well as the cast.** 54 only needed the seats;
  `presetConfirm` asks whether **Molly** is the user's too, and a default Molly outside the
  set would read as a pick. `pickerFor` has always cleared her from it, so this is the half
  that was missing.
- **The Video Editor is left exactly as it is.** The point says nothing about it, so a preset
  says nothing about it — `applyDefaults` already treats that slot as the user's to switch on.

**A preset never substitutes, and an unplaceable seat is emptied rather than left holding what
was there.** Same rule as a retired default, and `presetNote()` names every id the catalogue
could not serve — **once**, however many slots wanted it. Both presets resolve whole today, so
that path has no live case in the data and is checked against a catalogue with a model taken
out of it: the cheap preset's Molly, which is also its seat 2, so the check is about reporting
per *model* rather than per seat.

**Two production seats deliberately do not match the name `PROJECT.md` writes down**, and
both are Konrad's own substitutions rather than transcription slips — the comments beside them
in `defaults.js` say so, because an id alone cannot.

- **Seat 5, "Gemini 3.7" → `google/gemini-3.1-pro-preview`.** There is no plain Gemini 3.7:
  every 3.x Gemini the catalogue serves is a Flash or a Lite. The **tier** is what the seat is
  for, so a production line-up gives up the version number to get a Pro.
- **Seat 8, "Ox Alpha" → `qwen/qwen3.7-plus`.** No match of any kind for the name. He asked
  for a Qwen3.7 Pro and there is no Pro tier either (Flash, Plus, Max), and chose **Plus** on
  price: $0.32/$1.28 per million in/out against Max's $1.475/$4.425, and still a clear step up
  from the cheap preset's Qwen3.7 Flash at $0.03/$0.13.

`presetNote()` and `presetConfirm()` are pure and exported from `seasonForm.js`, beside
`estimateNote()` and for its reason: the wording is then checked rather than looked at. The
note is a **sentence** rather than 6.2a's parts, because there is no one number in it a reader
is hunting for and the half that matters is the prose naming what could not be placed. It is
plain text, and gold only when something is missing — "applied" is not a warning, and
`.cast-size-note`'s gold is spoken for by this screen's refusals.


