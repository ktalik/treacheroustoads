# Still to build: open items and accepted limitations

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 4439-5421). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### Still to build

Milestone 1 is finished, and so are milestone 2 points **1–42**, **49** and **50**, plus
all of `## 3` (Current bugs), points **1–8**, **all of `## 4`** (Small UI tweaks),
**all of `## 5`** (Improving the experience),
`## 6` (Improve the management) points **1–7**, **all of `## 7`** (Interview), **all of
`## 8`** (Another round of small fixes), **all of `## 9`** (Attempt to resolve silence),
**all of `## 10`** (Another fixes), **all of `## 11`** (Preset configurations), **all of
`## 12`** (Small fixes), **all of `## 13`** (Competition time size), **all of `## 14`**
(Track the interviews and results), **all of `## 15`** (Personal notes that last), **all of
`## 16`** (Two tabs must not lose a season), **all of `## 17`** (Remove Agatha Christie
effect), **all of `## 18`** (Bug fixes), **all of `## 19`** (Small improvements),
**all of `## 20`** (Videos), **all of `## 21`** (Last episode ending) and `## 22`
(Maintenance gates) points **1** and **2** (the Slop Gate and `agnec.yaml`), and `## 23`
(GitHub App) point **1** (the Issue Reaper).
Ending titles (an earlier `## 20`) were built in iteration 67, then removed with their section at
Konrad's request — do not rebuild
them; the ending screen is the stair and its card, nothing after them.
**`PROJECT.md` keeps growing** — points have been added mid-iteration four times now, 30+ arrived while
iteration 17 was running, and section 4 gained a **new point 12** after iteration 34 landed,
which pushed "sad looks like angry" to 13 — so re-read it before assuming there is nothing
left, and quote a point's text rather than its number. A point
covered by a documented iteration is marked `[ITERATION n]` immediately and that marker is
**replaced** by `[DONE]` when the work lands.

**This paragraph has split into two half-merged copies of itself four times**, once on
each of the last four merges that touched it, and twice it was declared fixed while
still doubled. A merge joins the two lists cleanly, so no conflict marker ever appears —
check it by eye after every merge rather than trusting a grep.

- **The agnec standard has gaps this project fell into** (section 22 point 2, iteration 74).
  `docs/agnec/standard.yaml` is Konrad's draft and was not edited; the proposals are in
  `.agents/iterations/74-the-slop-gate.md` ("Gaps in the standard"). In short: the video export
  is filed as a third `User Interface` for want of a media-encoding type (Konrad: fine as it
  is); the gate is a `Build and Deployment Pipeline` (Konrad's ruling: CI/CD testing includes
  gates); the agent instructions (`AGENTS.md`, `.agents/README.md`, `.claude/`) and the
  project's own records (`PROJECT.md`, iteration records, `history.md`, `still-to-build.md`)
  have no type and stay unowned; the stand-in model
  (`fakeModel.js`) is both test code and the app's dry-run mode, so it is code of two
  components. Each is Konrad's to rule on.
- **The Slop Gate runs only when asked** (section 22 point 1). AGENTS.md tells an agent to run
  it before pushing to `master`, but nothing schedules it and no hook runs it: a `pre-push` git
  hook, or a scheduled agent, would. Its exit codes (0/10/20/2) are there for that.
- **The Issue Reaper has never run end to end** (section 23 point 1, iteration 75). The app's
  setup is Konrad's (install it on the repository, set its permissions, generate its private
  key, the two CI secrets: `.agents/apps/issue-reaper/README.md`, Setup), so `reaper.py check`
  stopped at "no private key" and nothing that talks to GitHub as the app has been exercised;
  `--self-test` covers the rest. Its first real issue is its test: GitHub issue #1 (section 23
  point 2, iteration 76, the README section on handing an issue over) was written to be it.
- **An issue cannot be assigned to the app** (Konrad would rather assign than label). Checked
  on 2026-11-23 with the app installed: the assignees endpoint answers 404 for
  `kondzio-issue-reaper-model-o5-5[bot]`, and the repository's assignable actors (GraphQL
  `suggestedActors`, `CAN_BE_ASSIGNED`) are `ktalik` alone. So the label `issue-reaper` is the
  only trigger, by Konrad's ruling; assignment was taken out of the plan, the runner and the
  workflow, until GitHub opens it to apps.
- **The browser suites cannot run in the Issue Reaper's CI**: `run-tests.sh` hard-codes the
  Windows Chrome and the dev server is started with `py`. A `CHROME` override and `python3`
  on Linux would let a CI run test its own change.
- **The local Issue Reaper only works while `reaper.py poll` runs**; nothing starts it with
  the machine. `poll --once` is meant for cron or Task Scheduler.
- **The gate's coverage counts scaffolding as unowned** (iteration 74): 122 of 206 files owned
  once the gate became a component (`agnec.yaml` itself not counted). Every one of the 84
  unowned files is left out on purpose, as `agnec.yaml`'s header comment lists, and 75 of them
  are under `.agents/` (the iteration records and `.agents/README.md`). The number moves with every iteration record, so read it as "unowned files not on
  that list": zero.
- **Konrad's own "5 Players Game 1" was never opened by this iteration** (section 21 point 2):
  it lives only in his browser's IndexedDB. The procedure (the iteration 72 record) was proven
  on dry-run days made by the previous commit's own code whose night is decisive under the
  strict rule, and it carries its own check: the Regenerate dialog on the ending's line says in
  words whether "Tonight's envelope gives the Toads the castle" or "does not end the season".
  **Under the strict rule a five-player day 2 is decisive only if a Shield saved a name at its
  breakfast** — the likelier shape of his day (breakfast took a Frog, the vote a Toad) leaves
  one Toad and one Frog, a tie, and the season goes on to a day 3. If so, section 21 point 2
  cannot be met on day 2 at all, and the finale comes later if it comes: day 3's breakfast
  leaves one and one and the Round Table of two ends it at the vote, with the stair.
- **The win is strict: the Toads must outnumber the Frogs** (Konrad, iteration 72). Ties go on.
  A Round Table of one Toad and one Frog is one vote each and Molly settles it at random, out
  loud — which decides the season by a coin, in effect. Accepted; a different tie rule (e.g. a
  revote, or the Toads winning a tied table) would be Konrad's to make.
- **A Frog win still ends on the stair, and a Frog win at the Round Table does not stop the day**
  (section 21 is about the Toads; point 3 says "when the Toads outnumber the Frogs"). A Toad win
  on the night's envelope ends on point 1's finale and a Toad win at the Round Table ends the day
  at the table on point 3's (iteration 73). The last Toad voted out, though, still plays the
  evening and a meeting with nobody in it, and ends on the stair's end-of-season card — the
  behaviour from before section 21, kept on purpose. Whether a Frog win at the table should also
  stop the day, and whether it should have a finale of its own, is Konrad's to ask for.
- **Konrad's "5 Players Game 1" day 2 was not opened by iteration 73 either** (section 21
  point 3): the procedure in the iteration 73 record — the last line of day 2, Regenerate, "The
  Round Table's vote gave the Toads the castle…", "Between 0 and 0 model calls" — was proven on
  dry-run days made by the previous commit's own code (with and without an editor, dry and not:
  0 stand-in answers, 0 network requests). If his dialog says anything else, his day 2 is not the
  8b7fe10 shape and the procedure does not apply.
- **The papers on the Round Table's finale are small** (section 21 point 3). One sheet per vote
  lies on the table, turned over one by one, but at 1536 × 718 the table is mostly behind the
  player seated in front of it and the papers read as a pale pile; the vote itself is on the card.
  Molly's held-up paper reads well. Not enlarged: the ring and the table are point 1's, and
  growing either moves point 1's picture too.
- **"Carry on" from a run stopped inside the evening of a day the table won keeps the half it
  had** (iteration 73). Only a day made before the rule can be in that state; the engine skips
  the rest, and Regenerate (which moves the restart point back to the vote) is the clean way out.
- **The finale's cards sit in the right half of the frame, as the stair's does**, so in a very
  narrow stage (the log column dragged wide) they come closer to the ring; the ring is kept left
  of the viewBox's centre for exactly that reason. Checked at 1536 × 718 and in the 1280 × 720
  video layout, not at every column width.
- **A video is made in Chromium only** (section 20), by Konrad's decision. Any other browser
  is told, in one sentence, that it is not supported; nothing was built or checked for it.
- **Making a video is 3–5× faster than watching it, not 30×** (section 20). The cost is the
  browser rasterising an SVG `<foreignObject>` of the stage, ~20–40ms a frame at 1080p, and a
  sixth of the nominal frames still have to be drawn (every word change, and 30fps while
  anything moves). Levers not taken: drawing at 720p (about 1.4× faster, measured), fewer
  motion frames per second, or skipping entrances. A ten-player day of about 25 minutes takes
  several minutes, with the page busy the whole time.
- **The page is busy while a video is made** (section 20). The loop runs in the page's own
  thread, one frame at a time with an `await` between, so the app stays usable but sluggish,
  and a second tab generating a day at the same time slows both. There is no worker: the frame
  is DOM, and DOM cannot be laid out off the main thread.
- **A second automatic download may be held back** (section 20). The file downloads by itself
  when it is done, outside the click that started it; Chrome asks before a page's second such
  download. The finished job keeps its file and the line offers **Save again**. Only the last
  video is kept, and nothing is stored — not in IndexedDB, not in the folder.
- **The download itself was not driven by a test** (section 20), exactly as 6.7's is not: an
  object URL on a temporary `<a download>`. Konrad to verify by hand that the file lands and
  plays in the OS's own player.
- **A bubble near the frame's edge can still be cut off in the video** (section 20). The scene
  is drawn at 70% of the 16:9 frame so bubbles have side room; the widest two-line bubble over
  a frog at the very end of the longest hall has not been measured case by case the way 5.13's
  boat card was.
- **The video is 16:9 at 1080p or 4K, and those are the only settings** (section 20, iteration
  69) — no bitrate (3 Mbps / 10 Mbps), no frame rate, no 1440p. A 1080p file is ~70–90MB for a
  20–24-minute day; a 4K one ~200–290MB — and since iteration 70 about 24MB more for the
  soundtrack (128 kbps AAC, not a setting either).
- **4K is 1.6× as long to make in a window and 2.4× headless, about real time** (iteration 69).
  The cost is `new VideoFrame(canvas)` reading a 33MB canvas back (20ms a frame in a window,
  172ms headless) and the encoder's queue, not rasterising. The lever not taken is handing the
  encoder the `ImageBitmap`/image itself rather than the canvas; unmeasured.
- **4K's bitrate was chosen on one day and four frames** (iteration 69). 10 Mbps was at or better
  than 1080p on every one of them at full resolution; a day with more fine texture (the stair, a
  crowded hall of twenty) was not measured. The live page's own thumbnail comparison cannot see
  the difference between 8 and 12 Mbps, so a regression in 4K quality would pass it.
- **A 4K video holds its whole file in memory until the end** (iteration 69): the JS heap peaks at
  about the file size plus ~70MB (365MB for a 24-minute day), and the chunks and the Blob are both
  alive for a moment at the end. A ten-player day of 40+ minutes would be ~0.5–1GB. Writing chunks
  into the Blob as they arrive would halve that; not needed at the sizes measured.
- **The 4K choice is not offered to a browser that cannot encode it until the button is pressed**
  (iteration 69): the select always lists 4K, and a browser without a level 5.1 H.264 encoder is
  told so in the failure line afterwards. Asking `isConfigSupported` when the page draws would be
  an async answer on a synchronous render.
- **Headless 4K decodes sit near the live page's bar** (iteration 69): 3.7–9.1 of 255 against a bar
  of 10 (1080p headless: 3.4–8.6). The short 4K pass in `run-live-video.sh` compares frames from
  the opening, which sit lower; a whole 4K day headless is the run most likely to flake.
- **The main tree's sweep kills a long live run until iteration 69 is merged** (iteration 69).
  `clean-chrome.sh`'s two-hour grace for `tt-livevid-` only works once the hook runs the new
  script.
- **The blink is filmed at 30fps for as long as the silence label is up** (section 20), because
  it never stops moving; one beat per silent round.
- **A video can be cancelled but not paused or resumed** (section 20), and one is made at a
  time. Navigating away from the season page does not stop it — the job is outside the view,
  and the file still downloads — but reloading the tab loses it.
- **Only the video has sound** (iteration 70). The day player in the browser is silent: the
  soundtrack was asked for "when rendering the video", and nothing plays anywhere else.
- **The levels were chosen by measurement, not by ear** (iteration 70): music at -12 dB, the
  speech sound at +10.9 dB (it is recorded quiet). Nothing clips, but whether the blip sits well
  over the music — and whether the music is too loud or too soft for a video with no voices — is
  Konrad's to hear. Both are constants in `audio.js`. The tracks are not loudness-matched to each
  other (their RMS spans about 6 dB as mastered).
- **A boat card's line keeps its speech sound** (iteration 70). The boat card rides the first
  line of boat two onwards, which is a player speaking; "no sound on boat cards" was read as the
  card being silent, not the line under it. One line in `film.segments()` if he meant the beat.
- **The music has to be served as a directory listing** (iteration 70). `py -m http.server`
  lists a folder; PyCharm's built-in server and most static hosts do not, and then the video has
  no music (said in the status line). A committed manifest would fix that at the cost of
  keeping a list of gitignored files in step by hand.
- **Tracks join back to back, and the music does not follow the episode** (iteration 70): a
  track can change in the middle of a line or a ceremony, and the loop restarts mid-phase. Only
  the last 2s fade. Nothing ducks the music under a title card or a card.
- **A transient fetch failure is retried, a persistent one skips the track** (iteration 70). The
  cause of "Failed to fetch" on the second video made in one page (the live page's second pass)
  was not established — it followed the page decoding a whole day's audio, so memory pressure is
  the guess. Four attempts over ~6s recovered it on the first retry every time it was seen.
- **Not interleaved** (iteration 70): one chunk per track, the sound after the picture in `mdat`.
  Right for a file played from disk; a player streaming it over HTTP has to fetch the sound from
  the end of the file first. Interleaving per second is the fix if a file is ever streamed.
- **The Windows player was not driven by a test** (iteration 70): AAC-LC in an MP4 is what the OS
  player plays, and Chrome's own demuxer reads the file back in step, but Konrad to confirm the
  file plays with sound in Films & TV / Media Player, in step with the bubbles.
- **A track's name moves corners if a ballot appears while it is up** (iteration 71). It yields
  the top-right corner to the Round Table's tally and sits bottom-right while the tally is up,
  so a track starting within ~14s before a vote has its name jump down the frame when the first
  paper is read (and back if it is still up when the vote ends). Deciding the corner once per
  name would need to know, when it appears, whether a ballot is coming — a look ahead the frame
  loop does not have. The alternative, the name following the ballot's bottom edge, steps down
  with every paper read.
- **The name ignores what else is on screen** (iteration 71): it is drawn over a title card's
  veil, a thought card's corner, the ending's veil — everything but the ballot. Measured clear of
  every overlay looked at (it sits in the 12–42px strip at the top-right, where only the ballot
  lives), but it is a caption over the picture by design, not a stage overlay that yields.
- **The fade timings are read, not asked** (iteration 71): 2s in, 10s at full strength, 2s out,
  eased. "Staying on screen for 10 seconds" could also mean 10s in all; Konrad to say. Three
  constants in `nowplaying.js`. A small quaver before the name was added unasked (one block in
  `drawNowPlaying`).
- **The name uses the film host's system font through canvas `fillText`**, not the DOM: same face,
  but canvas text is not subject to the stage's CSS (no `text-shadow`, no `letter-spacing`) —
  the plate is what makes it readable over a bright or a dark room.
- **The name is as good as the file name** (iteration 71). Only the last extension is dropped;
  an underscored or numbered file name ("01_bonecrafter_final.mp3") is shown as it is.
- **The team dot is red and green and nothing else** (section 19 point 1). 5.12's chip carries
  the words because those two colours are no distinction to a colour-blind viewer, and a dot
  beside a name has no room for any. The roster's `TOADS` plate is the only worded version, on
  two phases of day 1. A shape difference (a ring for Frogs, a disc for Toads) is the cheap
  lever if it matters; it was not asked for.
- **The dot tells the viewer what the room does not know** (section 19 point 1), which is the
  point's own ask and 5.12's position: the Round Table's loser has a dot at the exit door before
  they state their role. It reaches no entry, beat, scene or prompt.
- **The stage's dot is a font glyph** (section 19 point 1). U+25CF comes from whichever face the
  machine falls back to; the bubble's and the roster's are drawn and are not. A `<circle>` on
  the stage would need the tag's rendered width, which is a layout read `frameTo()`'s way.
- **No dot on the phase preview, the thought card's frog, the log panel or the Players popup**
  (section 19 point 1). The preview has no beat to ask `roleAt` at; the card has 5.12's chip;
  the other two are not "in-game". The dot cannot be turned off, like every other overlay.
- **Nothing measures whether the Agatha Christie effect is gone** (section 17), and here that gap
  decides whether the iteration worked at all. Every word is asserted to be in the real prompts of
  a real generated day 2 — which is the day the point is about — but whether a real cast stops
  interrogating each other at breakfast is prose, and a live run is the only thing that can say.
  Same standing gap as 2.24, 5.1, 5.2, 5.4, section 9 and section 12 point 4.
- **Nothing was added to the urgency ladder** (section 17), which is where the decision to
  interrogate is actually priced. `player-intent.md` puts "someone has accused you" at 90-100, so a
  table where everybody accuses everybody keeps every urgency at 95 all morning. The brief now says
  what the day is for; it does not say that a fourth round of the same question is low urgency.
  That is the obvious next lever and it costs tokens on ~70% of the day's calls, which is why
  nothing was put there this time (the brief already reaches that prompt).
- **A day already on disk keeps its old night** (section 17). The announcement is written at
  generation time, so a day 2 generated before this still reads "X was taken by the Toads in the
  night"; the brief is read at call time, so a *regenerated* day gets the new text and a played one
  keeps its own log. Regenerating the day is the only fix, exactly as after 3.1, 3.7, 5.9, 7.1,
  section 9 and section 12 point 4.
- **`mystery` is not on the forbidden list** (section 17), so a future prompt could reach for it
  without the genre check noticing. It is an ordinary English word for a teasing riddle and Molly's
  competition tease legitimately ends "the mystery is the point"; the judgement is recorded in the
  check's own comment, and the alternative was the exception list 5.8 bought its way out of.
- **The welcome and the choosing are still day 1 only** (section 17). The fixture is named in three
  authored texts, but only the brief and the envelope's line reach day 2 — which is where the
  effect was reported, and is why the brief carries the whole thing rather than leaning on the
  welcome.
- **`REMOVAL_NOTE` is now nine lines on the most expensive prompt there is** (section 17), on top
  of section 15's five-day notebook. If the input bill ever needs cutting, the two sentences added
  here are the cheapest thing to move onto `player-action.md` alone — at the cost of the
  metaprompt, which is where the decision to speak is made, not seeing them.
- **A season deleted in one tab comes back if the other is still generating it** (section 16).
  The tombstones only cover the tab that pressed Delete; a generating tab defers its re-read,
  keeps the season in memory, and its next `writeSeason` recreates the records and its next
  index write the row. This is the one thing the `.tab-notice` line exists to warn about, and
  closing it means tombstones in the **store** rather than in a tab — a `deleted/<id>` record
  every tab reads and honours, plus a rule for when one may be cleared, which is a second kind
  of shared state and a decision to put to Konrad.
- **Two tabs generating at once still lose a day list** (section 16). Only the **index** is
  merged; `writeSeason` still writes a season's whole day list from memory, so the last save
  decides it. The re-read makes that rare rather than impossible, and in precisely the wrong
  direction: a tab that is generating is the tab that will not re-read. Merging the season
  record the way the index is merged would mean deciding, per field, which tab is right about
  a cast and a day list — a much larger change than point 1.
- **A re-read is deferred for as long as a run is in flight** (section 16), which for a
  whole-day run is twenty minutes. The tab is exactly as stale as it was before this
  iteration, and the line says so ("This one is busy, so it will re-read as soon as it is
  not"). That is the price of never replacing a season object under a run, and it is the right
  way round.
- **Nothing re-reads the folder** (section 16). Point 1 covers both stores — the folder's index
  is merged too — but only the browser's own store is announced and re-read, so two tabs
  mirroring to one folder pick each other's seasons up on a reconnect and not before. The
  folder also has no transaction, so its index write is read-then-write with a real window in
  it.
- **`others` counts tabs that have spoken, not tabs that exist** (section 16). `hello`/`here`
  makes them find each other in practice and a `pagehide` `bye` takes a closed one off the
  list, but a tab killed without a `pagehide` — or one in a browser with no
  `BroadcastChannel` — is counted wrongly until this tab reloads. `describeTabs` says the
  no-channel case for *this* browser and cannot know about another one.
- **A remote removal is taken without a gate** (section 16), where removing a day locally
  needs 6.4's typed phrase. The argument is that the user already typed it, in their other
  tab, in this browser — and that keeping the season would resurrect it. It is still the one
  destructive thing a message can do.
- **An index row for a season whose records have gone is kept for ever** (section 16).
  `mergeIndex` runs inside a transaction and so cannot read records to check; `readAll` skips
  such a row, so it is invisible rather than harmful, but nothing sweeps it. Same family as
  "a store that has been reloaded from the folder leaves orphan records behind".
- **`catchUp()` re-reads every day log of every season** (section 16) — tens of megabytes on
  one click. Acceptable as an explicit act, and it is exactly why the *message* path is narrow
  instead.
- **The tab notice cannot be turned off**, like the title card, the boat card, the roster, the
  silence label and the thought cards before it.
- **On the seasons page the notice is below the fold** (section 16). It sits under the storage
  bar and the `.storage-room` line, which is where its register lives — measured in a
  screenshot at the owner's 1536 × 718 with one season, it starts at about 689px and its
  **Catch up** button is off screen until you scroll. Same shape as "the preset card pushes
  the Cast card below the fold" (section 11), and the half that matters while it matters is on
  the day view instead.
- **A notebook cut at the limit says nothing to anybody** (section 15 point 1). `setNotes`
  slices silently, as it always has; the model is told the number in the prompt, told the
  notebook is replaced whole, told the end is cut off, and told again in the schema
  description — and if it writes 6000 characters anyway the last thousand are simply gone.
  The lever not taken is a line in an invisible room (which the log panel does show under the
  hidden-rooms switch), and that is a new kind of entry for a thing no player did.
- **Nothing measures whether a model actually writes compactly** (section 15 point 1). The
  prompt argues the budget at length and drops nothing; whether the answers come back under
  the limit, and whether they carry what a player will want in four days, is prose that only
  a live run can say. Same standing gap as 2.24, 5.1, 5.2 and section 9.
- **A day already *generated* keeps its empty notebooks** (section 15 point 2), because the
  carry-over is applied when a day's log is created and that day's log exists. A day 2 made
  before this opened blank, and resuming or rewinding it deliberately keeps what its own log
  holds; regenerating it is the only fix, exactly as after 3.1, 3.7, 5.9, 7.1 and section 9. A
  day still *pending* on disk carries normally, because the previous day's log is right there.
  The **limit**, by contrast, needs no regeneration at all: it only bounds what is written
  next.
- **A removed player's notebook is carried for ever and never read again** (section 15 point
  2). Nothing filters it, deliberately — a removed player is never prompted, and
  `player.removed` is the *current* state `carriedNotes` exists not to read (`roleAt`'s trap).
  It costs at most one notebook per departed player per day, and it means the Players popup
  shows a dead player's last notes rather than a blank.
- **The notebook is the only thing that crosses a night** (section 15 point 2), and that is
  the point. A player's personal log is still day-scoped, so anything they did not write down
  is gone to them even though the whole transcript is still on disk — which is what makes the
  budget a real decision rather than a formality, and also means a model that never writes
  notes plays every day from scratch.
- **Only `player-action` explains the notebook**; the other seven prompts that read one say
  nothing about where it came from or that it has to last. Right (only that call can write
  one), but a reader of `player-intent` is looking at five days of notes with no idea they are
  not today's.
- **A day 1 already on disk has no preferences** (section 14 point 1), and nothing in the file
  could stand in for them: the answer is written at generation time, so an old day 1 draws the
  roster without the column. Regenerating the day is the only fix, exactly as after 5.4, 7.1,
  section 9 and section 12 point 4. The **Toads plate** needs no regeneration at all, because
  it comes off `mollys-mind`, which every day 1 has carried since the first commit — and
  neither does the **gate** (section 18 point 4), which is why a day generated with iteration
  61 shows the right value rather than none.
- **A preference is what a player *said*, and nothing measures whether it was true**
  (section 14 point 1). The prompt says it is not a promise and that nothing in the castle is
  decided by it; whether a model that answered `wants` then plays to be picked is prose. And
  nothing measures whether Molly *picked* differently for having heard it — she is shown the
  transcript, not the field, which is 7.1's own standing gap.
- **During the Interviews the roster names one player, where the strip named the cast**
  (section 18 point 3). That is the trade the point asks for and the row it draws is the
  player the camera is looking at — but the phase is half of day 1 and the overview of who
  wants what, which is what iteration 61 built, is only on screen at the choosing now.
  Bringing it back means a panel whose rows do not come off the labels, and that is the one
  thing a roster must not have (a hooded Toad would be named).
- **The preference cannot be turned off**, like the title card, the boat card, the roster it
  now rides, the silence label and the thought cards before it.
- **The roster's column is full at ten players** (section 18 point 3, then section 19 point 1).
  At 1536 × 760 the widest row fills all 288px of the 28% column at 10.81px (six players) and
  now **8.92px** (ten, with plates, the longest model name in the game and section 19's dot,
  which took 0.30px) — **0.92px above the 8px floor**, so the next thing anybody puts on a row
  reaches it. At the owner's 1536 × 718 the band still binds first and there are 13px of column
  left, which is why the dot cost that viewport nothing.
- **A row with no preference draws nothing where the strip drew a dash** (section 18 point 3).
  "Not asked yet" and "no preference" are still different states in the data and the second one
  says so in words, but the first is now silence rather than a mark — right for a list of one or
  two rows, and it does mean the choosing's roster has ten rows of which some are bare with
  nothing saying why.
- **A Frog's row says so in colour and not in words** (section 14 point 2, section 19 point 1).
  The dot now marks every row from the choosing on, green or red, so "a row with no plate is a
  Frog" is stated rather than inferred — but only by colour, which a colour-blind viewer cannot
  use. The `TOADS` plate is the worded half and exists only for Toads, on two phases.
- **An editor can cut the beats the column hangs on** (section 14). It is derived per beat, so
  a cut beat simply means the column is drawn on whatever beat the episode kept — the same
  standing limitation as every derived overlay, and much milder than a ceremony's, because
  every beat of those two phases carries it.
- **The gate is matched against her question's exact words** (section 18 point 4). `molly()`
  appends `INTERVIEW_QUESTIONS[n]` as its own `text`, so the match is exact rather than a
  parse — but **rewording either question orphans every day already on disk**, which would then
  show no preferences at all. Same standing condition as everything else read back off a log,
  and cheaper than a marker that reaches no old day.
- **A value given before she asks is kept on the log and never shown** (section 18 point 4).
  The field rides every answer, which is what makes it robust to a failed call, so the first
  answer of a visit carries a preference that is now read past. It is in the log panel under
  the hidden-rooms switch if anybody wants to know what somebody said before being asked.
- **Nothing measures whether half time makes the field work harder** (section 18 point 2).
  That her line lands once, where the arithmetic says, and reaches every later prompt of the
  day is asserted; whether a room that has been told gets on with it is prose, and only a live
  run can say. Same standing gap as 2.24, 5.4, section 9 and 13.2.
- **A competition that ends early never hears about its own clock** (section 18 point 2), and
  that is correct rather than a gap — she judges before she calls the time, so a field she has
  just declared finished has already left the loop. It does mean the line is not guaranteed to
  be said in any given competition.
- **An editor can cut the halfway line** (section 18 point 2). It is one visible beat like
  `SILENCE_NOTE` and `SILENCE_PLEA`; with no editor — the default — `uncutCut` keeps it. Cut, the
  field is still *asked* on the round it lands on, because the line goes into the log rather
  than into the episode — so unlike a ceremony's line, cutting it costs the viewer the moment
  and costs the players nothing.
- **A line can still be addressed to Molly while she is absent** (section 18 point 1).
  `applyAction` accepts `to: 'molly'` because `names.molly` always resolves, and that is left
  alone deliberately: refusing it would replace a line addressed to an absent host with a line
  addressed to the room, which is a worse record of what the model actually did. A dry run
  cannot produce the case — `fakeModel` never sets `to` — so whether the stated absence is
  enough is Konrad's live run to judge.
- **Her absence is stated and her *presence next door* is not** (section 18 point 1). During
  the Interviews a player waiting in the hall is told she is not there and cannot hear them,
  which is true, and nothing says she is in the next room seeing people one at a time — which
  the room watched happen and which the "called through to the chamber" lines say anyway.
- **A spoken line still frames only its addressee, not names it mentions** (section 12 point
  1) — **a question for Konrad.** The point's premise is half true today: 8.2's chip frames the
  person being *addressed*, and reading it the other way would mark mentioned names inside
  every speech bubble in the game. The card was chosen because it is HTML with real line
  boxes; a bubble lays its own text out by measuring characters in SVG, so `frameTo()` needs a
  mounted layout and a chip per mentioned word would be one rect per word per visible line.
  `mentionsOf` is pure and exported and would be re-used whole.
- **A sentence-initial common noun that is also somebody's name is still marked** (section 12
  point 1). The case guard cannot tell "Sage said nothing" from "Sage remarks are cheap" at
  the start of a sentence. Sentence position *is* on the token, so it could be used — but a
  name genuinely can open a sentence, which is the commonest way one is used, so the fix would
  cost more than the bug.
- **A multi-token name is never marked** (section 12 point 1), which today means only
  `Player 3` — right, because matching across spans would put the marking's box across a line
  break. A chosen name of two words would be missed too; nothing has produced one.
- **The card's title line is not marked** (section 12 point 1). "Showing the internal thoughts
  of Bramble" already says whose head it is, in the seat colour, under the frog (4.9).
- **The chip cannot be turned off**, like the title card, the boat card, the roster, the
  silence label and the thought cards before it.
- **The blink runs on the wall clock and so ignores the speed slider** (section 12 point 3),
  which is the trade for having no ticker — see "The silence label blinks". And
  `prefers-reduced-motion` is not honoured, here or anywhere else in this codebase: the
  karaoke, every ceremony and every entrance ignore it too. It would be one media query per
  animation and a decision about what a paused stage looks like.
- **Spacebar is the only key** (section 12 point 2). No `k`, no arrow keys — the point asks
  for one. `stepLine` and `goToScene` are the obvious next two and would want the same four
  guards. And Space on a focused button deliberately does nothing new (the browser clicks it),
  which does mean the shortcut appears not to work immediately after a mouse press on the
  transport.
- **A day already on disk has no plea** (section 12 point 4). Its legs ended on their second
  silence, and nothing in the log could stand in for a round that was never asked.
  Regenerating the day is the only fix, exactly as after 3.1, 3.7, 5.9, 7.1 and section 9.
- **An editor can cut the plea** (section 12 point 4), which leaves the viewer watching three
  identical empty charts with nothing between two of them. With no editor — the default —
  `uncutCut` keeps it. Same standing limitation as every ceremony line.
- **Only the Round Table gets a plea** (section 12 point 4). The competition is the longest
  loop in the day and falls silent the same way with Molly in the room — but the point names
  the Round Table, and "this is your one chance" is only true where a vote follows.
- **A leg is pleaded with once, ever, not once per opening silence** (section 12 point 4). A
  table that opens silent, is pleaded with, talks, and falls quiet again at round seven ends
  there. Same reading as section 9's `askedAgain` and for the same two reasons: "their only
  opportunity" is false of something that can happen twice, and it keeps the cost a number
  rather than a multiplier.
- **Nothing measures whether the plea works** (section 12 point 4). That her line reaches
  every waiting player's personal log and therefore every later prompt is asserted; whether a
  model that said "nothing to say" twice says something on the third ask is prose, and only a
  live run can say. Same standing gap as 2.24, 5.4 and section 9.
- **`tests/ui.html` mounts a dozen day views and never tears them down.** Found while writing
  section 12 point 2's teardown check: every one of them holds a live `keydown` listener on
  `document`, and before that iteration they held live timers. Nothing about the app is wrong —
  `app.js` always dispatches `view:teardown` before swapping — but it is why that check watches
  the playhead rather than `defaultPrevented`. Fixing it is a dozen `dispatchEvent` calls and a
  pass over what each block still reads afterwards.
- **A preset is a snapshot of the catalogue, taken once** (section 11). Every one of the
  twenty-one ids was resolved against the live list on the day it was written; a model
  retired tomorrow empties its seat, names itself in the note and is never substituted —
  which is right, but nothing re-resolves it and nobody is told until they open the form.
  `tests/index.html` asserts all of them are still served, so the suite is the thing that
  reports it, exactly as it already does for `DEFAULT_CAST_MODELS`.
- **Two production seats do not match the names `PROJECT.md` gives them** (section 11), and
  the file is deliberately not edited to agree: it is Konrad's. Seat 5's "Gemini 3.7" is
  `google/gemini-3.1-pro-preview` and seat 8's "Ox Alpha" is `qwen/qwen3.7-plus`; the reason
  for each is in `defaults.js` beside the id and in the section above. Same family as
  `PROJECT.md`'s own schedule still listing breakfast and the greeting as two phases (3.7) —
  the code follows the later word and reconciling the document is his.
- **A preset can only be applied while a season is being made** (section 11), which is what
  "during creating a new season" asks for. There is nothing on the season page that re-casts
  an existing season from a preset, and there could not be without deciding what it means for
  days already generated — the cast is keyed on `player.id` and every entry in every log is
  about those ids.
- **There is no "save this draft as a preset"** (section 11). Two authored line-ups is what
  the point asks for; a user-defined one is a third store to write, name and validate, and
  nobody has asked.
- **The preset card pushes the Cast card below the fold** (section 11). At the owner's
  1536 × 718 the form now shows the name, the presets and the top of Crew, so the pill and the
  episode estimate a preset moves are off screen until you scroll — the note in the preset's
  own card is the feedback you see without moving. The form has always been a scrolling
  document and any cast above about five scrolled anyway; the card was cut from three lines a
  button to two for this reason and there is nothing else cheap left to cut.
- **The confirmation says how many seats the user picked, not which** (section 11). It counts
  them off `autoFilled`, and naming them would mean listing up to forty seats in a `confirm`.
  Applying is also not undoable — the same standing position as 6.1's removal, one register
  down: the question is the whole of the safety, and keeping the previous draft somewhere as
  an undo buffer would be a second copy of the thing the user is still editing.
- **The thought card overflows its own `max-height` at the owner's viewport, and did before
  section 10 point 2 as well.** A long reflection with a face wants **315px** against a cap
  of 298 (317 before), so the emotion badge is drawn about 17px below the card's bottom
  border. It is legible and reads almost as a deliberate hanging badge, which is presumably
  why nobody has reported it. The levers are the 215px text window (four line boxes instead
  of five gives back 43px), the face row, or 4.9's identity row. `AGENTS.md` said "within a
  few pixels of its own max-height" for three iterations; the slack is negative.
- **In a frame narrower than about 883px the card's title takes two lines** (section 10
  point 2). The card is `min(860px, 92%)`, so below that the measure drops under the 813px
  the bold line needs. The owner's frame is 1030px and a narrower one is a dragged log
  column. Same shape as 5.13's "narrower than about 780px the two cards touch"; making the
  title responsive would be a change to every card in the game.
- **Nothing measures whether the reply is a reply** (section 10 point 1). The prompt quotes
  her comment and asks for an answer to it; whether the model answers the question or
  changes the subject is prose. Same standing gap as 2.24, 5.1 and the rest of 7.1.
- **A day 1 already on disk has her comments unanswered** (section 10 point 1), because
  that is what its log says happened. Regenerating the day is the only fix, exactly as after
  3.1, 3.7, 5.9 and 7.1. **The card's title needs no regeneration at all**, by contrast — it
  is derived at render time, so every day on disk shows the new one on the next reload.
- **A visit is up to two lines longer and still cannot be resumed part-way** (7.1, section
  10 point 1). Ceremonies emit no action checkpoints, so the whole phase is replayed; the
  replay is marginally more expensive and no less correct.
- **The competition is the most expensive phase in the game by a long way** (section 8
  point 1, then 13.1), and at ten players it is **273 of day 1's 740 calls** — well over a
  third of the day, on one phase, where it was a quarter at three times the budget. That is
  what the point asks for and it is a *multiplier*, so the lever is the number in the field:
  a user who wants the old competition types 2 or 6 rather than 10. Nothing warns that the
  competition is charged five times; the generate dialog quotes the day as one bracket.
  Section 13 point 2's early exit is the only thing that can bring it in under that, and it
  is a model's judgement rather than a setting.
- **Five times the budget is five times the beats as well as the calls** (section 8 point 1,
  then 13.1). A six-player competition went from 19 visible beats to 46 and now to **73**, of
  a day-1 total of 250 — so the field is nearly three tenths of the episode, at the karaoke's
  pace. Whether a competition that long is *better* is a viewing question nobody has
  answered — the point is about how much happens on the field, and the speed slider scales
  the watching half of it.
- **Nothing measures whether Molly kept the rules out of her welcome** (section 8 point 3).
  Her task says not to explain the game and the seven lines say it for her, but whether the
  generated welcome still walks through the rules in its own words is prose — the same
  standing gap as 2.24, 5.1 and 7.1. And, 5.4's again: nothing measures whether a player
  played day 1 differently for having been told.
- **A day 1 already on disk has no welcome rules** (section 8 point 3), and nothing in the
  file could stand in for them — the same standing position as 5.4's statement and 7.1's
  Interviews. Regenerating the day is the only fix.
- **An editor can cut the welcome rules, and a half-cut set is worse than none** (section 8
  point 3). Seven visible beats like any others; with no editor — the default — `uncutCut`
  keeps them all. Same limitation as 5.4's five.
- **The welcome rules do not mention The Pond Shield** (section 8 point 3). It is a real rule
  and it was left out deliberately: Molly announces it at the competition when it is in play,
  the finder is told what it does when they find it, and putting it in the opening briefing
  would have every player hunting for something that may not be there. Konrad's call if it
  should be in.
- **Seven more lines enter every prompt of day 1** (section 8 point 3), about 190 words of
  them, on top of `closeFloor`'s nameless line per phase. Day logs are day-scoped, so this is
  day 1 only — which is exactly where the point wants it — but it is the largest single block
  of authored text any prompt in the game carries.
- **The addressee's frame never appears on a detached stage** (section 8 point 2). It is
  measured, so it needs a layout: the phase preview, `tests/index.html` and anything else
  that renders a scene without mounting it draws the run unframed. Right for all of those,
  and it does mean the frame is the one thing on this stage that cannot be checked from
  markup alone.
- **The run can in principle straddle the wrap, and nothing has ever drawn it** (section 8
  point 2). `wrap` breaks on whole words and the prefix is always at the start of a line, so
  it takes a chosen name of about 32 characters to split `→ Name:` across two lines. The code
  draws one rect per line for it; no test can produce the case with a realistic name.
- **The log row's `→ Corvin:` is not coloured** (section 8 point 2). The point names the
  message bubble and that is what changed; the log row now goes through the same `toPrefix`
  so the two cannot come to disagree about the wording, but the prefix there is still plain
  text. Colouring it is one line and one argument.
- **The Interviews are the longest phase in the day by a factor of five** (section 7 point 1),
  and at ten players they are **half of day 1** — 616s of 20.6 minutes, against 110s for the
  next longest. Two questions, up to three speeches and every player is the point's own shape,
  so this is Konrad's call rather than something to fix; the levers are dropping Molly's
  comment, dropping the second question, or the speed slider (4× puts it at 2m34s).
- **The camera cuts hall → chamber → hall → chamber, twice per player** (section 7 point 1).
  Structurally necessary — a shot is grouped by room and the chamber seats two — and not
  5.9's bug, which was two *ongoing* conversations interleaved; but it is twenty shots at ten
  players where every other phase is one to seven.
- **One visible line per player enters every waiting player's log** (section 7 point 1):
  "Bramble is called through to the chamber." The same kind of price `closeFloor`'s nameless
  line pays and rather more of it, and unlike that one it names somebody — though only that
  they were called, which the room watched happen.
- **Her interview questions and comments land in `hostLog`** (section 7 point 1), so the
  choosing's own host turn is handed twenty-odd extra lines on day 1. Harmless — the
  transcripts reach `chooseToads` by a different route — but her day-1 prompts are bigger.
- **A visit cannot be resumed part-way** (section 7 point 1). Ceremonies emit no action
  checkpoints, so the finest grain is the boundary before the phase and the whole of it is
  replayed: the same contract as a Round Table, and the only honest thing to do with half an
  interview.
- **An editor can cut the hall line a visit's shot boundary depends on** (section 7 point 1),
  in which case two visits merge into one shot and the whole cast is drawn round a two-seat
  table. Same standing limitation as every ceremony line, one step worse for the reason
  section 3 bug 4's is.
- **Nothing measures whether Molly kept her comment out of the way** (section 7 point 1). The
  prompt forbids a decision, an opinion and a speech, and `clampToSentence` holds the length;
  whether what survives is a nod or a verdict is prose. Same standing gap as 2.24 and 5.1. And
  nothing measures whether she *picked* differently for having read the transcripts, which is
  5.4's "nothing measures whether the rules were understood" again.
- **A day 1 already on disk has no Interviews** (section 7 point 1), and nothing in the file
  could stand in for them. Regenerating the day is the only fix, exactly as after 3.1, 3.7
  and 5.9.
- **`mollys-chamber` has not been asked to hold anything but two** (section 7 point 1). Its
  `anchors` degrade into a row rather than throwing, but nobody has looked at it and nothing
  in the game calls it with more than one player.
- **The stage frame wastes about 40% of its width, in every room** (5.5). It is roughly 3:1
  (1030 × 330 at the owner's viewport) and `renderScene` fits the viewBox to the **floor
  grid**, which projects to 2:1 — so the height always binds and every scene is letterboxed
  left and right. Fitting the frame to the scene's *contents* instead, and letting the floor's
  two empty corners run off the edges, measures about **+26%** of scale in a twenty-player
  hall and something in every other room. It is the single biggest lever left on how large
  anything on this stage is drawn, and it rezooms every scene in the game, so it wants an
  iteration and a decision rather than a corner of one.
- **Twenty players are small, and that is the frame rather than the hall** (5.5). 23px of frog
  against 40px for a cast of six. Everything is legible and nothing overlaps or is clipped —
  which the old hall could not say — but it is a wide shot of a long table and reads like one.
- **Nothing caps a side of the breakfast table at ten** (5.5). `MAX_SEATS` allows forty and
  `hallPlan(40)` obligingly builds a twenty-a-side table in a fifty-four-tile hall. It
  degrades smoothly rather than breaking, but nobody has looked at it; a third row is the
  answer if it ever matters.
- **The far row is drawn over the table rather than cut off by it** (5.5). Their feet clear
  the tabletop's far edge, so it reads as standing behind it, which is what a room with no
  chairs can say. Sitting *at* a table wants chairs, and chairs want a primitive and a
  painter's-order argument of their own.
- **The other rooms have not been asked to hold twenty** (5.5). The Round Table's ring, the
  Chimney Room's ring and the boats were sized for a cast of six or so, and 4.2 already
  records that four boats clear each other by 2.4px. The point was about the breakfast table.
- **Molly has no name tag on stage.** `MOLLY` in `stage.js` carries `name`, not `label`, so
  `frogLabel` draws an empty string for her. Pre-dates 5.5 and nobody had noticed, because she
  used to stand alone at the back; at the head of a table of twenty it is more obvious.
- **The team badge cannot be turned off** (5.12), and does not ride `state.showInvisible` the
  way the Players popup's role does. It shows the viewer something the players do not know,
  which is what the whole card already does — but a preference for it is the owner's decision
  rather than an implementation one.
- **Nothing measures whether the rules were understood** (5.4). They are said, they are in
  every personal log from that evening, and the removal half is repeated privately in every
  brief — but whether a model plays differently for having been told is prose. Same standing
  gap as "nothing measures whether Molly kept the morning short" (2.24).
- **An editor can cut the rules statement, and a half-cut one is worse than none** (5.4). Five
  visible beats like any others; with no editor — the default — `uncutCut` keeps them all, and
  with one a model may drop some, which says the rules *wrong* rather than not at all. Same
  standing limitation as every ceremony line, one step worse for the reason section 3 bug 4's
  is.
- **A day 1 already on disk has no rules statement** (5.4), and unlike section 3 bug 4 there is
  no earlier line meaning the same thing to fall back to. Regenerating the day is the only fix.
- **The statement is day 1 only** (5.4), which is what "after Molly selects the first Toads"
  asks for. The point also says "repeated every episode", which is read as *the same words
  every season* — which is what a static text is. Read the other way it would be a phase that
  recites the rules every morning, which nobody asked for.
- **Nothing makes a model say something short** (5.2, revised). The clamp that used to try
  was removed for cutting mid-phrase more often than it fell back to a sentence, so a
  reflection is now exactly as long as the model made it and the card scrolls. Unmeasured:
  whether the strengthened prompt actually shortens the answers, which only a live run can
  say. `because` — the metaprompt's private reason, the third thing that reaches an
  inner-thought card — was never clamped and still is not.
- **A title card cannot be turned off** (5.1). Nine of them a day at 5.2 seconds is about
  forty-five seconds of episode, on top of the three reasoning cards each floor loop plays
  (5.10). There is no preference for it, for
  the same reason there is none for the thought cards: that is the owner's decision, and the
  speed slider already scales all of it.
- **A day 2 generated before 3.7 gets no card on its breakfast** (5.1). Its header names the
  phase id `breakfast`, which the schedule no longer has, and a card names a phase — guessing
  a title from the phases either side would put the wrong words on screen in 52px type.
  Nothing in the file could say otherwise, exactly as with a checkpoint written before
  `phaseId` existed. Every other day already on disk *does* show the card, because everything
  but Molly's line comes off the schedule and the log.
- **Molly wears the same face on every title card** (5.1). `TITLE_SCHEMA` asks for a line and
  no emotion, so the card draws her `HOST_APPEARANCE` — which reads as character rather than
  as a mood, since she is the one figure allowed a permanent expression. An emotion field
  would be one enum, as 2.38 showed, and it would need somewhere on the card to draw it.
- **She is drawn standing, not walking on** (5.1). What is animated is the veil, the title
  rising and Molly fading up under it — a CSS entrance, which is what having no ticker buys. A
  figure that walks into frame would need a position, a ticker and view state, which is the
  ceremony machinery this deliberately is not.
- **Nothing measures whether the title line was catchy** (5.1). `clampToSentence` holds its
  *length*; whether the sentence is nonchalant, or about the right thing, is prose — the same
  standing gap as "nothing measures whether Molly kept the morning short" (2.24).
- **The season-length estimate takes a player count, not a season** (6.2). It answers "how
  long will a season of ten be?", so nothing compares a running season's days against it and
  a live cast — dealt roles, real removals — cannot be handed to it. That would be a second
  function seeding the walk from `livingToads`/`livingFrogs` rather than from `toadCountFor`.
- **The estimate models only the shortest season** (6.2). "The Toads win" is what the point
  asks for, so the walk never lets the Frogs vote out a Toad; the longest season is the
  mirror of it and is a second number nobody asked for. **The Pond Shield is not in it
  either** — it blocks one Toads Meeting removal, so a season where it is found and used runs
  a day longer, and whether Molly hides one at all is a decision a model makes on a morning
  that does not exist yet.
- **Shrinking the cast is a refusal, not an offer** (6.2). Going from twelve assigned seats to
  six means pressing ✕ six times. The alternative — drop from the end and name what was
  dropped — was rejected because a model in a seat is the user's own configuration; if it
  becomes annoying, the honest version is a confirmation naming the seats, never a silent
  truncation. And `MAX_SEATS` is enforced by the field alone: `createSeason` will still make
  a season of any size from a draft built some other way, and nothing has measured what a
  cast of forty does to the isometric rooms or the Round Table's ring.
- **Only the last day can be taken back, one at a time** (6.1). Removing day 5 then day 4
  then day 3 works and is the way to walk a season backwards; there is no "remove days 3-5"
  and no removal of a day in the middle, because the rollback target is the *previous* day's
  checkpoint and a gap in the day list has no meaning. That is what the point asks for.
- **A day generated before checkpoints existed cannot be removed from above** (6.1). If
  day N-1 carries no `checkpoint`, `removeLastDay` refuses and says so; regenerating that
  day gives it one. Nothing in the file could say otherwise, exactly as with a checkpoint
  written before `phaseId` existed.
- **A removal is not undoable** (6.1). The confirmation is the whole of the safety, the way
  2.16's `confirmDiscardDay` is; keeping the day's two files somewhere as an undo buffer
  would be a second, silent copy of the largest thing the app writes.
- **`disconnectFolder` can race a drain in flight** (pre-dates 6.1, and its day-removal
  queue inherits it). It nulls `folder` and clears the queues while `drain` may be inside
  an `await`, so the next write in that batch logs "could not write to the folder". Caught,
  not fatal, and it costs at most the writes the user just asked to stop.
- **The ending card is authored, not asked of Molly** (2.40). Two templates keyed on the day
  number and on `winner(season)`, and no model call. Asking her was rejected for one reason
  that is not cost: **she knows what is in the envelope**, so her prompt would have to be
  either starved of the day she just hosted or trusted not to say the name, and a schema
  description is a request rather than a guarantee. **5.1 is the other half of that sentence
  and it went the other way**: she *does* say the line over every phase's title card, because
  none of those lines has a secret in it — and the way it stays that way is the same lever,
  applied at the prompt rather than at the call: she is told the hour, the phase and the room
  and nothing else at all.
- **The stair overlaps the caption.** The caption owns the bottom-left corner of every frame
  and the flight runs from the top of the frame to the bottom through it, so the two cross.
  Both are legible (the caption carries a text shadow) and the card has the right half to
  itself, but moving the axis further right to clear the caption would push the card off the
  frame.
- **The ending is a still frame after three turns.** `stairEnd()` is `STAIR_TURNS`, and the
  ticker stops there — on the frame it started from, since `t = 3` lands on `stepPhase` zero.
  Keeping a timer alive for ever on a screen nobody is watching is worse than a still frame,
  and the beat can always be stepped onto again.
- **The stair does not know which day it is.** `detail.ending` carries the day number and the
  winner and the card prints them, but the drawing is the same every night: no lamp lit per
  removal, nothing that counts the season down. Anything of that kind would be state on the
  ending rather than a template.
- **Fifteen seconds is a long hold at five props** (4.6), and it does read as one: nothing
  else on the stage moves while the field names itself, so the only thing changing is one
  short name sliding along the row. It is the point's own number and it stands; three or
  four props is the common case, and the speed slider covers the rest (4× puts the whole
  five-prop sequence at 3.75s). If it ever wants shortening the lever is `LABEL_MS`.
- **A prop with nothing drawn for it still stretches the beat** (4.6). `maxEnd` is
  `detail.placed.length`, but `fieldScene` walks only the labels the stage actually drew —
  a focused item nobody is carrying — so a rewind onto the lay-out line with props already
  in hands holds longer than it names anything. A bound that depended on the built scene is
  the thing `maxEnd` exists to avoid, and `robesScene`/`sealingScene` have the same shape.
- **Nothing labels a prop when it is picked up** (4.6). The point is about the field at the
  beginning of the competition; a `pick_up` beat focuses its own item and draws that one
  label exactly as it always did — and since 4.6a it gets no ring either, for the same
  reason: the ring belongs to the naming sequence, not to a label.
- **The label runs across the bottom of its own ring** (4.6a). The circle is centred on the
  prop and the name sits 16 units under the prop's feet, so the ring's lower arc passes
  behind the text. It stays readable because the label already carries a dark
  `paint-order: stroke` halo; the levers not taken were moving the label down while a ring is
  up (a layout that changes under the viewer) and shrinking the ring past what contains the
  banner.
- **One radius for twelve glyphs, so a small prop gets a roomy ring** (4.6a). The key and the
  torch reach 20 and 18 units against the banner's 21.6, so their rings have a few units more
  air in them. A radius per kind is the fix and it is a second catalogue beside `itemShapes`;
  measuring the drawing instead needs a layout, which `paintField` does not have.
- **Nothing rings a prop the stage did not draw** (4.6a). The ring follows the label, and
  `fieldScene` walks only the labels `renderScene` actually drew — so on a rewind onto the
  lay-out line with a prop already in somebody's hands, that prop is neither named nor
  circled. Same shape as the bound above it.
- **An editor can cut the header a title card hangs on** (5.1), and that beat is worse than
  the rest: the header is what the *robes* hang on too, so cutting it in the Toads Meeting
  loses the card and the hooded still together. Same standing limitation, one step worse for
  the same reason section 3 bug 4's is.
- **An editor can cut any ceremony animation's line** (2.36, 2.37, 2.39, 2.40, 4.6). With no
  editor — the default for a new season — `uncutCut` keeps every visible beat and all four
  always play; a season with one hands the phase to a model that may drop the walk, the
  arrival, the sealing or the ending line like any other, and each moment then reads as it did
  before. The ending is the worst case, because its phase writes *only* that line: cut, the
  whole screen is missing rather than a moment of it. Protecting
  particular lines from the cut would be a new rule about what an editor is for.
- **An animation's position is view state, not day state** (2.36–2.40, 4.6). Reloading
  mid-beat starts it again from frame one. Putting `state.animT` on the day would be storing
  presentation in the episode.
- **The robed reveal is a cross-fade, not a hood coming off a visible frog** (2.37). The frog
  is at opacity 0 while hooded, so the face arrives *with* the hood going back rather than
  being uncovered by it. That is the price of the anonymity guarantee living on opacity
  rather than on geometry, and it is the right price — a literal uncovering needs a robe that
  contains a frog at every build, which is the thing that failed twice.
- **A hooded figure has no shadow of its own** (2.37). The frog's shadow ellipse is inside
  the node whose opacity goes to 0, so a robe floats very slightly. It does not read at the
  scale a figure is drawn.
- **A day already on disk keeps its hood** (section 3 bug 4, reopened and closed). It did
  spoil its own reveal for five iterations — the marker is written at generation time, so a
  night generated before it had none — and `robesFor` now falls back to a bounded forward
  look for the arrival, which every day has carried since 2.37. See the rule under
  **Simulation**. What is left is the case with nothing recorded to look for at all: a night
  generated before **2.37**, which has no arrival line either, still plays as it did.
- **Only the Toads Meeting's header is marked.** It is a `phase.id === 'toads-meeting'`
  conditional on the one header the engine writes, so any future phase that opens on
  something the room must not see yet needs its own clause. A general "hide the cast until
  the phase's first line" would be a rule about what a header is, which it is not: a header
  documents the room as a structure (1.15) and that is all.
- **With an editor, the header can outlive the arrival it brackets** (section 3 bug 4). A
  season with one hands the phase to a model that may drop the arrival line and keep the
  header, and the shot is then an empty chamber followed by three seated Toads appearing
  from nowhere. Without an editor — the default — `uncutCut` keeps both. Same standing
  limitation as every other ceremony line, one step worse because two beats now depend on
  each other.
- **The head in her hood carries no name** (section 3 bug 5). She is not an occupant in
  either scene, so there is no `.iso-label` for her and nothing draws one; she is recognised
  by her face, which is what `HOST_BROW` and `HOST_EYES` are for. A name tag would be a node
  the two paint functions own and remove, for a figure the caption already names.
- **The robe's *body* is still a tub** (5.3). The point was the head opening, and the cowl is
  a cowl now — but below the collar it is the same trapezoid with a rim curve across the top
  and two sleeve arcs inside it, and at stage scale that is what a tub looks like. The levers
  are a mantle falling over the shoulder seam, or a hem that breaks rather than curving in one
  arc; both change the silhouette rather than the opening, which is a decision to put to
  Konrad.
- **The gather line did not survive** (5.3). One stroke creasing the crown was drawn and
  removed: at 1.1 width and half opacity it is invisible at stage scale, and a stroke nobody
  can see is noise in a file where every path is measured. What carries "cloth" at this size
  is the brim's doubled edge.
- **`ROBE_TOP` has 5.4 units of margin left** (5.3). The cowl reaches 50 where the tallest
  frog reaches 44.6, and the check is `-ROBE_TOP > FROG_RISE * frogScale({build: MAX_BUILD})`
  — so a taller build in the catalogue, or a bigger `FROG_RISE`, would fail it rather than
  silently drawing a frog through the hood. That is the right failure and it is also a
  narrower margin than the 13 the cone had.
- **Molly's hooded frame is right for the first time, and nothing draws it** (5.3). Both her
  robes pose `hood: 1`, so the head fade only ever runs at its end point. If a future scene
  ever poses her hood up or part-way, that is where to look first.
- **The sealing does not name who writes** (2.39). The point does not say, and choosing a
  scribe by anything about a player would be reading a seat, so the sheet simply appears on
  the table with the writing going onto it.
- **A scripted day never goes quiet on its own.** `INTENT_URGENCIES` is a cycle with one zero
  in eight, so a whole round of stand-in answers cannot come back empty, and adding a second
  zero to the cycle would move every call count in the suite. Since section 9 there is an
  instrument instead — `setFakeSilence(predicate)`, null by default — and four pages use it:
  `sim.html` and `game.html` drive whole silent days, `estimate.html` checks a silent day
  against the ceiling. What is still hand-built rather than generated is the *presentation*:
  the quiet chart and the label live on fixtures in `tests/index.html` and `tests/ui.html`,
  because those are claims about what the stage draws.
- **A day already on disk has no second poll** (section 9). Its legs ended on their first
  silence, and nothing in the log could stand in for a round that was never asked.
  Regenerating the day is the only fix, exactly as after 3.1, 3.7, 5.9 and 7.1.
- **An editor can cut the announcement** (section 9), which leaves the viewer watching two
  identical empty charts with nothing between them and no label on either — the marker on the
  first round survives, but the beat its chart was up for is gone. With no editor, the
  default, `uncutCut` keeps it. Same standing limitation as every ceremony line.
- **Nothing measures whether being told actually changes an answer** (section 9). That the
  silence reaches every waiting player's personal log is asserted; whether a model that said
  "nothing to say" says something else when asked again is prose, and only a live run can say.
  Same standing gap as 2.24 and 5.4.
- **A leg is asked again once, ever, not once per silence** (section 9). A phase that falls
  quiet at round two, is answered, and falls quiet again at round seven ends there. That is
  the reading of "one last time"; the alternative is one line in `engine.js` and a **doubled**
  ceiling in `floorCost`, because a silence somebody breaks is the designed happy path rather
  than a rare one.
- **The announcement is the same sentence every time** (section 9). `SILENCE_NOTE` is a
  constant, like `TOAD_RULES` and `endingText()` — a model call on a beat that exists to save
  the phase would be a third thing to pay for, and there is nothing for it to be about. A room
  that goes quiet three times in a day hears the same words three times.
- **A round that gives the floor to somebody who then walks out counts as "somebody acted"**
  (section 9). `roundOutcome` reads `floor.length`, not the actions that completed, and the
  engine `continue`s past a player who left the room — so such a round resets nothing and ends
  nothing, and the leg goes round again on the budget it has not spent. Pre-existing shape,
  unchanged.
- **The label cannot be turned off**, like the title card, the boat card, the roster and the
  thought cards before it.
- **A scripted round is not a real one, and card counts differ because of it** (5.10). The
  same cycle gave a ten-player round *two* floor winners where Konrad's real cast gave it
  four — so the bug he reported as six boxes measured as four on a dry run. The mechanism was
  identical; only the number was not. Do not read a card count, or anything else that depends
  on how many players want to act at once, off a dry run without saying it is one.
- **Nine phases of cards is a lot of screen time** (2.41, cut back by 5.10). Every floor loop
  plays three cards — the one who took the floor, and the two who were asked — each read out
  word by word, and the arrival plays three per boat. There is no "skip thoughts" preference
  — that is the owner's decision, not an implementation one — and the karaoke speed slider
  already scales all of it.
- **The opening card is the *first* round's, not the loudest round's** (5.10). "When the
  first intent test is done" is what the point says, so a phase whose opening round was tepid
  and whose fourth was furious shows the tepid one.
- **A winner who walks out of the room before their turn shows no card** (5.10). The engine
  skips that slot, so the line the card would hang on never exists and no later line
  substitutes for it. Falling through to the second-loudest speaker would put a card about a
  line the viewer never heard.
- **2.49's totals are per *leg*, not per room** (5.9 closed most of this, 5.10 the rest of
  what could be closed). One closing line is written per leg, in that leg's first room, so in
  the boats — the one phase with more than one leg — each boat closes on its own two
  thoughts, and since 5.10 its closing line *shows* only its own two rather than every boat's.
  What is left is a phase whose single leg really does hold two rooms: the morning chats span
  the hall and the quiet corner, and a frog who wandered to the corner can still appear on a
  card shown over the hall. The opening card is picked across the round for that reason —
  narrowing it per room would let such a phase show four cards.
- **A card can cover the caption.** It is centred in the frame and a four-line reflection
  reaches over the bottom-left corner. Nothing is lost — the caption says where and when,
  and neither changes while a card is up — but they overlap.
- **An editor can cut the line either card hangs on** (2.42, 2.49), exactly as it can cut the
  choosing's walk line. With no editor — the default — `uncutCut` keeps every visible beat.
- **A passing feeling's words never reach the screen** (2.50). Only the emotion is drawn, as
  the point asks, so the sentence a model wrote sits in the log panel under the hidden-rooms
  switch. Asking for it is what makes the answer a feeling rather than a pick from a list of
  twelve; showing it would be a card, which is the one thing the point rules out.
- **The badge is the standalone emotion bubble, so it inherits both of its habits** (2.50).
  The emotion's *name* reaches ~90 user units to its left (2.18) and can cross a neighbouring
  frog's name tag, and the badge sits 78px above its owner's anchor — which in a seated ring
  is roughly where the frog behind-left stands. The seat colour disambiguates and it has read
  this way for every `emote` beat since 1.16, but at the choosing it happens six times in one
  lap.
- **The round of feelings is one `Promise.all`**, so nothing is on screen while six calls are
  outstanding — the same gap as a floor round, and the first badge cannot appear until the
  whole round is back.
- **`PASS_ARC` is one number for every cast size** (2.50). Nine frogs get the same 1.7s window
  as five, packed into the same lap; and the two seats beside the gap she sets off from have
  their windows clipped by `FIRST_LAP` (about 6% at a cast of six). Sizing the arc per cast
  would make `passAt` depend on the room's population.
- **A day saved before 2.50 replays with an empty first lap.** `choosingFor` finds no
  `passing` entries and `walkFrame` draws no faces, so the walk is exactly what 2.36 built.
  Nothing in the file could say otherwise; it is tested as a case rather than left to chance.
- **`PROJECT.md`'s own schedule section still lists breakfast and the greeting as two
  phases** (3.7). Its "Game plan" numbers them 1 and 2, at 08:00 and 09:00; section 3 point 7
  says they are the same meeting, and the code follows the bug report because it is the later
  word. Reconciling the two is Konrad's, not something to do quietly on his behalf.
- **A day already on disk keeps the day it was generated with** (3.7). A day 2 made before
  this has both meetings in it and two good mornings, because that is what its log says
  happened; a mid-phase checkpoint saying `breakfast` no longer resolves by id and comes
  back by index instead — which happens to land on the merged phase, but by arithmetic
  rather than by name. Regenerating the day is the only real fix, exactly as after 3.1.
- **The stage still over-draws anybody who leaves a *room* mid-shot** (3.1). A shot's cast
  is a union of audiences, so a frog who walks from the hall to the nook halfway through the
  morning chats is drawn in the hall for the whole shot as well as in the nook. The
  consistency test is about removals, not moves, and deliberately excludes it: narrowing the
  cast per beat rather than per shot changes what a scene is.
- **A day already on disk keeps the old order** (3.1). A day 2 generated before this reveals
  the night at the greeting and has the taken player in its breakfast shots, because that is
  what its log says happened. Regenerating the day is the only fix, exactly as with a
  checkpoint written before `phaseId` existed.
- **Two frogs facing each other on a bench still overlap** (4.2). They sit 46.5px apart on
  screen against a 61px frog, which is below AGENTS.md's own 2.6-tile rule. 4.2 made the boat
  hold them; sitting them further apart widens everything that has to contain them, and the
  point was about the boat.
- **Four boats now clear each other by 2.4px, where they used to have 17** (4.2). The river's
  screen area holds about four hulls of this size and no more, so a cast of 21 would overlap
  — in the phase *preview* only, since a played arrival shot draws one boat.
- **`TOUCH_RISE` tracks the build, not the brow.** A `bare`-browed frog is touched with
  about five pixels to spare where a `ridge`-browed one of the same size is touched exactly.
  Closing that means a height per brow id, for five pixels.
- **A twenty-player roster is not a roster** (section 7 point 3). The band between the top of
  the frame and the caption is about 100px at the owner's viewport, so ten names and a count is
  the most that fits; the ten it keeps are the first ten seats, and there is no reading of
  "seat order" that makes the eleventh player less worth naming. The real fix is more frame —
  the standing "the stage frame wastes about 40% of its width" (5.5).
- **The roster lags the robed arrival's last fifth** (section 7 point 3). `paint` moves nodes
  without re-rendering, so once the hoods are back the names are on the stage and the roster is
  not, until the next beat. It errs the safe way; closing it would mean re-reading the labels
  from inside `paint`.
- **The roster is not on the pre-generation phase preview**, because that stage has no shot and
  no labels. Right (nobody has a name yet), but the one screen where you might check the
  line-up does not show it; the Cast panel on the season page is where that lives.
- **A player who has not chosen a name yet is listed by seat** (section 7 point 3). During the
  arrival the roster reads "Player 3 is GPT-5" until they introduce themselves — `nameOf`'s
  answer everywhere else in the player, and 5.13's "a list of Player 6" objection one beat
  later.
- **Molly is on no roster.** The point asks for players and she has no seat colour to be
  "properly colored" in; `HOST_COLOR` is already outside the player palette, so adding her is
  one line and one argument.
- **The roster cannot be turned off**, like the title card, the boat card and the thought cards
  before it.
- **The floor chart shares the frame with the speech bubble.** That is what 2.33 asks for
  ("for now"), and at the owner's viewport the two are cleanly separated — bubbles upper
  middle, chart lower right. At `MAX_CHART_ROWS` (nine) the panel is about 300px tall and
  starts to reach back into the bubble band; a cast that big would want two columns or a
  shorter row.
- **The ballot's width cannot grow, and that is Molly** (5.7). She stands at the ring's
  `gapTop`, which projects to the top of the frame and right of centre, so her box lands
  within a pixel of the panel's left edge — measured across a whole Round Table. Anything
  wider needs her out of that corner, which means moving where the host stands in a ring, or
  the panel somewhere the reveal is not looking.
- **The floor chart's note is clamped to two lines too** (5.7). It was clamped for the
  ballot's sake — a tie between eight candidates names all eight — and the rule is on
  `.stage-chart-note`, so a floor round where four frogs tie loses the tail of its sentence.
  The bars still say it; a rule per chart would be two places to keep in step for one
  sentence.
- **`MAX_CHART_ROWS` does not apply to the ballot.** The floor chart slices at nine; the
  tally maps every candidate, because dropping one would be dropping a vote the room heard.
  A cast big enough to spread its votes over more than nine names would overflow the frame.
- **The arrival is not cheaper, only better ordered** (5.9). Splitting a phase into legs
  splits its rounds too, so the metaprompt count is invariant — see "Cost". A genuinely
  cheaper arrival would mean asking fewer people, not asking them in a different order.
- **A day already on disk keeps the old interleaving** (5.9). An arrival generated before
  this cuts between the boats every round, because that is what its log says happened; the
  legs are a fact about how a phase is *run*, and nothing in the file could stand in for one.
  Regenerating day 1 is the only fix, exactly as after 3.1 and 3.7.
- **A boat can be given nought actions** (5.9). At a budget smaller than the number of boats
  the last ones get no floor loop at all: their passengers introduce themselves, the boat
  closes, and the shot moves on. That is the right answer against a floor of one — which
  would spend more than the budget — but it does mean a very small `actionsPerPhase` now
  silences a whole boat rather than thinning every boat equally.
- **A boat's card can be cut by an editor** (5.13). It hangs on the first *kept* beat of the
  boat only when that is also the first *logged* one; a season with an editor can drop the
  opening line of boat two's leg, and the lookup then correctly says the camera has been here
  already. Same standing limitation as every derived overlay — and with an editor a whole
  boat's shot can disappear from the episode, card and all.
- **A day generated before 5.9 gets one card per boat and no more** (5.13). Its boats
  interleave, so the camera cuts back and forth without a card; the legs are a fact about how
  a phase is *run* and nothing in the log can stand in for one. Regenerating day 1 is the only
  fix.
- **In a frame narrower than about 780px the two cards touch** (5.13). The phase card's type
  is in `rem` and centred, so its title is 374px wide in any frame, while the boat card takes
  a share of the left band: 54px apart at the owner's 1030px frame, 9px of overlap at 764px.
  Making the phase card's title responsive is a change to every phase in the game.
- **The boat card names the boat, not who is in it** (5.13). It lands on the beat where the
  first passenger is introducing themselves, so nobody in the boat has a name yet.
- **The Toads Meeting is not charted.** Their picks are logged as plain speech with no
  `detail.vote`, so there is nothing to accumulate — and it is a sealed decision the room
  never hears, which is a different thing from a vote read out loud.
- **A line mid-action still rewinds to the boundary before it.** 2.12 keeps the selected
  line when a snapshot sits exactly after it; otherwise the nearest restart point is
  earlier and the few beats above are remade too. The dialog says so, but a finer grain
  would need a checkpoint per *entry* rather than per action. 3.8 does **not** change this
  — it moves the playhead onto whatever the rewind kept, which in that case is a line or two
  above the one picked. The two look the same from the sofa and are different things.
- **A paused long speech shows only its first two lines.** The karaoke makes the whole line
  readable *while playing*; stopped on a line longer than the window, the rest is in the
  log panel rather than on the stage. Growing the bubble when paused would change the
  stage's zoom mid-scene, so it was left alone. Same for the act variant (2.29), and the
  same for a long thought on a card since it gained a window of its own (section 3, bug 2)
  — paused, it shows the five lines the highlight is in rather than the whole thought.
- **Play at the very end of a day waits before it stops.** Playback that runs out of episode
  stops where it stopped (2.41's rule, and section 3 bug 6's fix); press Play again and,
  since `play()` now resumes rather than restarts (section 3, bug 3), there is nothing left
  to read out, so the transport holds `MIN_BEAT_MS` and then stops again. It used to re-read
  the last line instead. Making it rewind to the start of the last beat would be `play()`
  moving the playhead, which is the thing that caused the bug.
- **A wide speech bubble can hang about 36px past the viewBox.** The frame is fitted from
  occupant positions and `BUBBLE_HEADROOM`, not from the bubble node, so a wide line over a
  frog near an edge is clipped. Measured across a whole day; pre-existing, and the act
  variant does not add to it. Fitting the viewBox to bubble extents would rezoom every
  scene that has ever had a wide line in it.
- **An import is one season, and it always makes a new one** (6.7). There is no "update the
  season this file came from", because knowing which season that is means trusting the id in
  the file, and acting on that trust means overwriting days — the one thing this feature must
  never be able to do. Merging two copies afterwards is `removeLastDay` and a re-import, by
  hand. There is also no whole-archive export: a single file of every season is tens of
  megabytes and is not something anybody wants back.
- **A season file carries the day logs whole, prompts included** (6.7). It is exactly what
  the folder writes, so a ten-player season is tens of megabytes and there is no pruning
  option. `JSON.stringify` on the largest one measured 58ms, so it does not freeze the page
  — but a *worker* is the lever if a season ever gets big enough that it does.
- **Nothing verifies a file against the season it came from** (6.7). An import that lands a
  season whose `player.id`s collide with another season's is harmless (ids are scoped by
  `getSeason`), but a hand-edited file whose log names players its cast does not have will
  import happily and render as `Player {seat}` gaps. The guard is the format stamp and the
  cast check, which is the same depth `usableSeasons` goes to.
- **The download itself has no automated check** (6.7). `downloadSeason` is an object URL on
  a temporary `<a download>` and headless Chrome will not save a file; the Blob's *contents*
  are asserted through the pure functions and the round trip through `memoryStore()`, and
  the click was verified by hand in a real browser.
- **A store that has been reloaded from the folder leaves orphan records behind.**
  `reloadFolder()` discards seasons the folder does not have, and the index it rewrites stops
  listing them — which is the only thing `readAll` follows, so they are invisible — but their
  records stay in IndexedDB taking up room. Sweeping keys the index does not name would be
  the fix, and it has to be a sweep rather than a removal at drop time, because "the folder
  does not have it" is not the same as "delete it".
- **Chrome refused persistent storage, and the app cannot argue** (6.5). `persist()` returns
  false in a fresh profile: Chrome grants it on *site engagement* — bookmarked, high
  engagement, installed, or notifications allowed — and a dev-server origin visited a handful
  of times has none. So the honest state on this machine is "best-effort, and the line says
  so"; a folder on disk is the copy the browser cannot touch, which is what the wording
  points at. Asking again would be the loop 6.5 forbids, so nothing retries.
- **The estimate does not know a folder is connected** (6.6). It reports the browser's own
  store, which is right — that is the store with a quota — but a user mirroring everything to
  disk reads the same warning as one who is not, and their exposure is quite different. The
  advice names the folder as the fix, which is the most that can be said without
  `describeStorage` taking a second argument about a thing it has no business knowing.
- **Only the seasons page says how full the store is** (6.6). The day view has no line, so
  a run that fills the last of the quota over three hours of generating says nothing until
  the write actually fails and 6.3's card appears — which is the "after, not before" this
  point exists to fix, still true for the one screen where it costs most. Putting the line
  on the day view would be a fourth thing on a control bar that is a fixed 66px and does not
  wrap; putting it in the fault card would make a warning look like a failure.
- **`day.checkpoints` grows with the day, and section 15 made the notebooks the biggest
  thing in it.** One snapshot per action, each carrying the cast, occupancy, **notes** and
  items. This bullet said "a few KB each, a couple of hundred KB over a day" for a dozen
  iterations; measured at 10 players and 10 actions a phase it is 212 KB with the stand-in's
  near-empty notes, **1.30 MB** with every notebook carried and held at the old 1000-character
  limit, and **5.70 MB** at 5000 — 39% of a 14.79 MB day, and `oneActionCp` went 1.3 KB →
  51.4 KB because a carried notebook makes the day's *first* snapshot as heavy as its last.
  **Thinning was considered in section 15 and deliberately not done.** The lever AGENTS.md
  has always named — keep every action in the last phase, every fifth before that — would
  leave about 30 of the 110 snapshots and take roughly 4.1 MB off that worst case, and it
  buys that by spending 2.2's finest restart grain, which is a feature Konrad asked for, on
  storage IndexedDB has (the 5 MB `localStorage` budget that lost a day is gone since 6.3,
  and 6.5/6.6 now report how full the store is). The worst case is also a worst case: every
  player rewriting a maximal notebook on every one of 110 turns. At a plausible 1500
  characters the day is 8.36 MB with 1.85 MB of snapshots, against 7.55/1.30 at the old limit.
  Written only at phase boundaries either way, so the write *frequency* is unchanged.
- **Streaming is per line now, except through a metaprompt round.** The floor loop acts one
  frog at a time and drains after each, so the log and the episode both move per line. The
  gap that remains is the round itself: everyone is asked at once, and nothing reaches the
  screen while that batch is outstanding. The transport line names the model it is waiting
  on, so a round of six is still one long wait. **2.33 softens it rather than fixing it**:
  the wait is unchanged — it is one `Promise.all` — but what lands afterwards is now the
  whole round on a chart, who wanted the floor and by how much, instead of one line with no
  context. Actually closing the gap would mean streaming the metaprompts as they return,
  which would have to be an incomplete chart that fills in.
- **A competition is still not a task with a state machine, and section 13 point 2 leans on
  that rather than fixing it.** Players pick things up, put them down and use them, and it is
  all logged — but nothing checks whether the rope actually got round the post, so the game
  is still won by talking about it. 2.31 did not change that: Molly *judges* the result from
  what the log says happened, which is a reading of the talk. **What has changed is the
  consequence.** The point asks the phase to end "when players met the victory conditions",
  and there are none, so the phase now ends on that same reading of the talk taken once a
  round — which means **a room that convincingly says it has finished has finished**, and the
  thing standing between a group and an early exit is a prompt that tells her talking about a
  thing is not doing it. A real state machine would make the question a measurement instead;
  it would also be the largest single change anybody has made to this simulation, and
  `done_when` — a criterion a model wrote about a field that does not exist yet — is the
  nearest thing to a specification the game has.
- **`done_when` is a sentence, not a condition** (section 13 point 2). The prompt asks for
  something she "could walk out and check", and nothing checks that it is: a model that
  answers "when they have worked well together" gets a finish line that can never be
  measured, only felt. The lever is the prompt, and a model that fails it fails softly — the
  phase then runs to its budget, which is what it did before.
- **Nothing measures whether she stops it at the right moment** (section 13 point 2). That
  she is asked, that she is asked about the field and not about the Shield, and that the
  phase really stops on her word are all asserted; whether a real model says `true` too early
  (a group that declared victory), too late (never at all, and every competition runs to five
  times the budget), or at the moment the task was actually done is prose. Same standing gap
  as 2.24, 5.1, 5.4 and section 9 — and here it is the gap that decides whether point 1 was
  affordable.
- **A judged verdict lands in `hostLog`**, so her own later prompts carry every "not yet" she
  wrote — about two dozen short lines on a five-times competition. `mollys-mind` is her
  notebook and that is where a note about the field belongs, so this is the right room; but
  it does mean her competition-result and Round Table prompts are bigger, the same standing
  cost as "her interview questions and comments land in `hostLog`" (7.1). No player can read
  any of it.
- **The room is not told that the phase ended early** (section 13 point 2). `closeFloor`
  writes its ordinary closing line and Molly announces the result at 11:30 as usual, so from
  the sofa a field that finished in nine rounds and one that ran out of clock look the same.
  She told them the limit and that she might call it sooner (point 3), which is the most that
  is said; a visible "that is it, well done" line would be more text in every later prompt
  and the result phase is already the beat that exists to say it.
- **A resumed competition is judged again from scratch** (section 13 point 2). `judgedAt` is
  not read back off the log (see the section above for why), so a mid-phase resume asks her
  once about a field she may already have judged — one call, and one duplicate line in an
  invisible room. And a phase that *ended* early leaves an action checkpoint short of its
  budget, so resuming from it re-asks and may run the field on: the same contract as
  "replaying the phase re-judges the result" (2.31).
- **The early exit cannot be reached in a dry run** (section 13 point 2), so every measured
  number in this file is a competition that spent its whole budget. What an early exit is
  actually worth — how often a real cast finishes, and how many rounds early — is the one
  figure here that only a live run can produce. `setFakeTaskDone` walks the path; it cannot
  tell you how often a model would take it.
- **An editor can cut nothing about it, which is the one place a ceremony line's standing
  limitation does not apply** (section 13 point 2): the judgement is in an invisible room and
  the exit is a `break`, so a cut changes what the viewer sees of the competition and never
  how long it was.
- **Item state during replay is reconstructed from the log**, beat by beat, from the
  `placed`, `itemMove` and `itemMoves` payloads on entries. Exact, but an episode whose log
  was pruned would lose the field.
- **Two more pairs of faces are near-collisions** (4.13). `happy` and `relieved` are two
  closed-eye arcs over a smile whose only structural difference is the curvature — arcs up
  against arcs down — with `relieved`'s breath-dash the one mark present in one and absent in
  the other; `smug` and `suspicious` are both flat lines over small pupils, separated by a
  lopsided smile against a straight mouth. Looked at, reported, and left alone: one face was in
  scope to change. Either would be fixed the same way `sad` was — mark the strokes that carry
  the signal and check their direction, never the markup.
- **Most ceremonies still have no faces.** The vote, the exit statement and the Toads'
  decision are among the most charged moments of the day and none of them carries an emotion
  — each needs its own schema field (see
  `.agents/iterations/05-faces-and-shorter-logs.md`). 2.38's first-night reaction is the
  first one that does have a face, and it cost one enum, so the rest are cheap too.
- **Nothing measures whether Molly kept the morning short.** `shortTease()` clamps the
  *hint*; the greeting itself is prose and could still ramble. A word cap on her turn was
  rejected — cutting a host mid-sentence is worse than a long greeting.
- **The call info disappears below about 440px of stage.** The divider allows that width;
  the owner's 1536px window never reaches it.
- **The escalation ladder has never met a real provider** (2.35). Every rung is exercised
  against a stubbed `fetch` — the request bodies are asserted to differ, the salvage is
  asserted on four shapes of wrapped answer — but whether
  `provider: {require_parameters: true}` finds a provider for the models in the owner's
  cast, and whether a real `json_object` answer honours the prompt-level key list, only a
  live call can say. The escape hatch for being starved of providers exists precisely
  because that is the untested half. Nor do we yet know *what* the failing model actually
  said: the evidence was being discarded, and this is also the instrument that will tell
  us. If it turns out to be a refusal rather than a fence, the fix is a prompt.


