# Iteration 58 — Two presets for a new season

**Points covered:** `PROJECT.md` section 11 (Preset configurations) — the whole section.

> Let's make two preset configurations for episodes - available in the UI during creating a new
> season.
>
> First: Cheap default test
>
> Molly: OpenAI GPT-5.6 Luna
> Players: 10
> 1. DeepSeek V4 Flash 0731 / 2. GPT-5.6 Luna / 3. Z.ai GLM 5.3 Flash / 4. Claude Haiku 4.5 /
> 5. Gemini 3.7 Flash / 6. Kimi K2.7 Code / 7. Grok 4.6 / 8. Muse Spark 1.3 Contributor /
> 9. Qwen3.7 Flash / 10. MiniMax M3
>
> Second: Target config (production)
>
> Molly: GPT-5.6 Luna
> Players: 10
> 1. DeepSeek V4 Pro 0423 / 2. GPT-5.6 Sol / 3. GLM 5.3 / 4. Claude Sonnet 5 / 5. Gemini 3.7 /
> 6. Nemotron 3 Ultra / 7. Kimi K3 / 8. Ox Alpha / 9. Laguna S 2.1 / 10. MiniMax M3

Read the section from `PROJECT.md` rather than from here — the list above is reflowed to fit
this document and the file is the source of truth.

---

## A note on this plan

**Everything below that is not a file path, a quoted line of existing code, or a model id in
the table below is a hypothesis.** The plans written for this project have been wrong
repeatedly and in one repeating way — confident arithmetic asserted from reading rather than
from running. Iteration 55's plan was wrong about text measurement in a way that changed the
whole design; 57's was wrong about which file its own warning applied to, and wrong about
which dimension bound the thing it was about. **Contradicting this plan is a success.** Carry
a **"Where the plan was wrong"** section in the record.

---

## The ids, already resolved

The point names models by their **display names**; `defaults.js` resolves by **id**. I fetched
the live catalogue (`GET https://openrouter.ai/api/v1/models`, public, no key, no spend) and
matched all 22 entries. Twenty resolve exactly:

| preset seat | name in the point | id |
|---|---|---|
| cheap, Molly | OpenAI GPT-5.6 Luna | `openai/gpt-5.6-luna` |
| cheap 1 | DeepSeek V4 Flash 0731 | `deepseek/deepseek-v4-flash-0731` |
| cheap 2 | GPT-5.6 Luna | `openai/gpt-5.6-luna` |
| cheap 3 | Z.ai GLM 5.3 Flash | `z-ai/glm-5.3-flash` |
| cheap 4 | Claude Haiku 4.5 | `anthropic/claude-haiku-4.5` |
| cheap 5 | Gemini 3.7 Flash | `google/gemini-3.7-flash` |
| cheap 6 | Kimi K2.7 Code | `moonshotai/kimi-k2.7-code` |
| cheap 7 | Grok 4.6 | `x-ai/grok-4.6` |
| cheap 8 | Muse Spark 1.3 Contributor | `meta/muse-spark-1.3-contributor` |
| cheap 9 | Qwen3.7 Flash | `qwen/qwen3.7-flash` |
| cheap 10 | MiniMax M3 | `minimax/minimax-m3` |
| prod, Molly | GPT-5.6 Luna | `openai/gpt-5.6-luna` |
| prod 1 | DeepSeek V4 Pro 0423 | `deepseek/deepseek-v4-pro` |
| prod 2 | GPT-5.6 Sol | `openai/gpt-5.6-sol` |
| prod 3 | GLM 5.3 | `z-ai/glm-5.3` |
| prod 4 | Claude Sonnet 5 | `anthropic/claude-sonnet-5` |
| prod 6 | Nemotron 3 Ultra | `nvidia/nemotron-3-ultra-550b-a55b` |
| prod 7 | Kimi K3 | `moonshotai/kimi-k3` |
| prod 9 | Laguna S 2.1 | `poolside/laguna-s-2.1` |
| prod 10 | MiniMax M3 | `minimax/minimax-m3` |

**Two do not, and they are Konrad's to settle rather than yours to guess:**

- **prod 5, "Gemini 3.7"** — there is no plain Gemini 3.7 in the catalogue. Every 3.x Gemini
  is a Flash or a Lite (3.5, 3.6, 3.7, 3.8 Flash; 3.1 Pro Preview is the nearest non-Flash).
  Using `google/gemini-3.7-flash` would make this seat **identical to the cheap preset's seat
  5**, which is almost certainly not what a "production" line-up means.
- **prod 8, "Ox Alpha"** — no match of any kind in 430-odd models.

I am asking him. **Do not block on the answer**, and do not substitute something plausible:
the existing rule covers this case exactly, and following it is the whole point —
`applyDefaults` resolves each id and *"a model that has been retired simply leaves its slot
empty rather than silently substituting something else"*. Leave the two seats empty, name them
in the status line, and the preset is still useful the moment it is applied. If his answer
arrives while you are working it is one line each.

Verify the twenty yourself against the catalogue the app actually loads rather than trusting
this table — `openrouter.js` caches it under `treacheroustoads.models.v1` and has an offline
fallback of eight models, so a test that resolves preset ids must supply a catalogue rather
than hope.

---

## Where the presets live

`src/defaults.js` already owns the model line-up, `resolveModel` and `applyDefaults`, so the
data belongs there beside `DEFAULT_CAST_MODELS`. Shape suggestion, not a requirement:

```js
export const PRESETS = [
  { id: 'cheap', name: 'Cheap default test', molly: '…', players: [ … ten ids … ] },
  { id: 'production', name: 'Target config (production)', molly: '…', players: [ … ] },
];
```

**The names are the point's own** — "Cheap default test" and "Target config (production)".
They are what a user recognises, so do not improve them.

The *application* should be a pure function beside `applyDefaults` — same shape, same
`{applied, missing}` reporting — so it can be checked as arithmetic without a form. The view
then does nothing but call it and render what came back.

---

## The hard part: a preset must break two rules the form is built on

This is the whole of the iteration and the plan is least confident here.

**Iteration 39 (6.2):** `setPlayerCount` *"grows by appending empty seats and shrinks by
dropping empty seats off the end, **stopping at the last assigned one** and saying where it
stopped. That is `applyDefaults`' rule from the other side — nothing may overwrite a model the
user chose."*

**Iteration 54 (6.2b):** `fillDefaults()` records the seats it filled in an `autoFilled`
`WeakSet`; a seat leaves the set the moment its picker is touched, and shrinking may drop a
seat that is empty **or** auto-filled. The comment is explicit: *"whatever is in this seat now,
the user put it there."*

A preset does both forbidden things at once: it **overwrites** whatever is in the seats, and it
**sets the count to ten**, which on a twelve-seat draft means dropping two seats that may be
assigned.

The resolution is that **applying a preset is itself the user's choice**, which is exactly the
distinction those two rules turn on — they exist to stop the *form* destroying a pick behind
the user's back, not to stop the user replacing their own draft. Three consequences to get
right:

- **The seats a preset fills are the user's, not the form's.** They must therefore be
  **removed from `autoFilled`**, or a later nudge of the count would silently drop the preset's
  own seats — reintroducing 39's bug through the back door.
- **Shrinking to ten has to be allowed here**, which `setPlayerCount` currently refuses. Do not
  loosen `setPlayerCount` to get it: that function's refusal is a rule about the *count field*
  and other callers depend on it. Give the preset its own path to the draft.
- **How explicit is explicit?** A preset applied by mis-click over a hand-built cast of twelve
  is real work lost. But this is an unsaved **draft**, not a season on disk, so 6.4's typed
  phrase would be badly out of proportion — that machinery is for destroying generated days,
  and borrowing it teaches the wrong thing about which controls are dangerous (that is section
  7 point 2's argument, in reverse). **Recommendation:** apply outright, with the control
  saying plainly that it replaces the cast, and no confirmation. If any gate is wanted, the
  proportionate one is a confirm *only* when the user has assigned seats themselves. Decide,
  and say which you chose and why.

**The Video Editor is not mentioned by the point.** `applyDefaults` deliberately skips an
editor the user switched off. The safe reading is that a preset says nothing about it and
leaves it exactly as it is; state that assumption in the record rather than silently switching
it on or off.

---

## The UI

It goes on the season **creation** form (`src/views/seasonForm.js`) — "available in the UI
during creating a new season". Two controls, one per preset, or one control offering both;
either reads fine and it is yours to choose.

Four things the form will bite you with, all from `CLAUDE.md`:

- **`MIN_PLAYERS` is the floor and there is only one floor message in the app.** The wording
  belongs to `validateSeasonConfig` and must not be repeated in a view. Ten is above the floor,
  so this should not arise — but check it rather than assume.
- **The count commits on `change`, not `input`**, and committing rebuilds the seats and
  remounts the page, handing the caret back with `focus({preventScroll: true})` — *"a plain
  `focus()` scrolls the page to the field somebody is already looking at, which is how it was
  caught in a screenshot."* A preset changes the count, so it goes through a remount too.
- **`input[type="text"] { width: 100% }` is an attribute selector** and outranks a bare class
  however far down the stylesheet it is written. Cost a screenshot once already.
- **A retired model must be named once, not once per seat.** `missing` already de-duplicates
  and a check asserts it; the production preset with two unresolvable seats is now the live
  case for that, which is convenient.

**Take a screenshot at 1536×760** of the form before and after applying each preset. The
status line, the `n / n assigned` pill and the episode estimate all move, and the estimate is
the number iteration 54 made big and green — a cast of ten should read "about 3 episodes".

---

## What must not break

- **A user's own pick is never overwritten except by their own request.** 39's rule, still
  true; the preset is the request.
- **Nothing substitutes for a model the catalogue does not serve** — empty seat, named once.
- **Two seats may share a model.** Both presets do (`openai/gpt-5.6-luna` is Molly *and* seat 2
  in the cheap one; `minimax/minimax-m3` is seat 10 in both). `validateSeasonConfig` has never
  had a duplicate rule and must not gain one.
- **No `:batch` ids.** `defaults.js` says why — they run through the batch API and are useless
  interactively. The catalogue has a `:batch` twin for several of these, so a fuzzy name match
  could pick one up; resolve by exact id.
- **The suite stays green**, six pages, **2261 checks or more**.
- **No live generation, ever.** A preset is a list of model ids; nothing here needs to call one.
- **Nothing in `PROJECT.md` gets renumbered.** Mark the section `[DONE]` in place.
