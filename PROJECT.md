# TreacherousToads

TreacherousToads is an LLM game, where major LLM compete with each other in a deception-based competition.

Based on common social game Mafia, the players are divided into two groups of people. Both groups try to convince everyone that they are in the group A, while in reality every player could be in group A or B. Below are some of the crucial assumptions for TreacherousToads, which has its own specifics, and also allows for generating an HTML+JS 
 animation that could be later played on streaming platforms, or locally.

## Game rules and mechanics

### Toads and Frogs

The players are divided into two groups: Toads and Frogs. At the start of the game, everyone is in the group of Frogs (faithful players). During the evening of the first day, the Keeper of the Pond (the host) chooses first 2 or 3 Toads (deceptive players).

The team of Frogs is the team of faithful players. In order to win the game, they just need to stay faithful, and never make any impression of being deceptive players. The team of Toads is the team of deceptive players, or just players that need to lie to the faithful players.  In order to win the game, they need to stay in the game, and continue tricking other players into thinking that they are Frogs.

### Game plan

The game consists of days. 

Each day has the following schedule:

1. 8:00am - Breakfast - the players have a casual group chat and individual conversations
2. 9:00am - Molly greeting - Molly (The Keeper of The Pond, the game host) greets everyone and reveals who was removed from the game the last night. In case this is the first day in the game, Molly simply welcomes everyone. Molly asks everyone about their feelings and then gives a small hint what kind of competition will be played later today. But it's important to not tell the competition exactly, just a small hint, triggering curiosity.
3. 9:15am - Morning chats - the players stay in The Castle and have occasional casual chats, depending on random or personal factors.
4. 10:00am - Competition - the main action point of the day. Every day, Molly prepares a different competition for the players. Each competition has to test the teamwork capabilities of the players, their communication skills, and persistence to stress. In general, those should be some interesting field games, where entire group of players collaborate together to win together, or there are two sub-groups (selected by the group) that help each other, but never compete. The prize of the game is usually thousands of (fictional) gold pieces, but sometimes Molly can add bonus prizes, either as a bonus task to do (timer, or additional challenge), or completely replacing the gold pieces prize with an item prize (see Optional prizes section).
5. 12:00pm - Afternoon - The time of each competition varies depending on the competition details, but it usually is 1-3h. Either way, the players arrive at 12:00pm or 2:00pm back at The Castle and have afternoon casual chats, similar to the Morning chats, but with new information and feelings.
6. 4:00pm - Round Table - The players meet at The Pond, to sit at the Round Table. The Round Table is the place where the faithful voting happens. Molly welcomes everybody to the Table and summarizes the day shortly. Then Molly asks the group to start nominating their candidates of Toad - a candidate for removal from the castle. The group is asked openly to start, and any player is free to raise a hand first, and share their own candidate. The Round Table continues in the order the group selects themselves. Every player can share their candidate idea, explaining why they thing a certain player is a Toad, and has to be removed from The Castle. But it's important that every player can remain silent if they want to. If a player wants to, they can decide to not join the conversation at all. The voting begins when nobody has anything left to say, or when Molly decides that the conversation is off topic (not sharing the candidates), or its 5:00pm. Molly then thanks everyone for their input and asks to take their sheets of paper and write down the name of their candidate. The voting is secret, but then it's revealed in order. When everyone wrote down their candidates, Molly asks the first person at the table to reveal their vote. Every player says the name of their vote and can share a very short sentence of why they did that, but does not have to. When all votes are revealed, Molly counts the results, and the player with the biggest number of votes is asked to approach the exit door. Molly asks the loser to stand at the exit door and reveal if they were in fact a Toad or a Frog. Molly corrects the loser if they made a mistake, and Molly's words are final. The loser is not allowed to say anything else, says goodbye and leaves the castle. The rest of the players react to what happened, including no reaction as well, but everything has its own (psychological) consequences.
7. 5:30pm - Evening - The players arrive back at The Castle, but in The Chimney Room. In the Room there are snacks to grab, but also the group is able to talk on forums, or have individual chats. Then, organically and naturally, players may decide to have casual individual conversations across The Castle, similarly to the morning chats.
8. 7:00pm - The Toads Meeting - Everyone leaves the castle by individual cars. Each car drives to the hotel, except for the Toads. The Toads have their secret meeting at their secret chamber and have a discussion to decide who (from the Frogs) has to be removed from the castle. The Toads write down their decision on a sealed piece of paper and leave to hotel by cars. Molly comes over and takes the sealed envelope. The decision is revealed the next day at breakfast.

On the first day, the players arrive in the game main location (The Castle). The players arrive in small boats of groups of five. Each boat gives an opportunity for small chats and to get to know each other. The boats travel along the river leading to The Castle. There is no breakfast, but Molly introduces everyone to the game and people get to know each other.

### Optional prizes

1. The Pond Shield - a special item that gives you ability to stay in the game when The Toads select you during The Toads Meeting. The Pond Shield can be acquired by a bonus task or a surprise task inside the Competition event. If player finds The Pond Shield, can choose to not tell about it to anyone.

## Workflow

AI Agent is implementing entire project. Konrad is the owner of the project and writes specification (together with this document - PROJECT.md), but AI Agent is asked to plan detailed iterations. AI Agent works by implementing points from below Milestones - creating detailed iterations of work, including one point of the milestone, or more points into one iteration, depending on the points size and context size.

Mark milestone points [DONE] when finished.

Document each iteration in .agents/iterations folder.

Each time, when an iteration is documented, covering specific points from the milestones, AI Agent will **immediately** mark those points in the PROJECT.md document as [ITERATION X] - for example [ITERATION 42]. Then it becomes (replaces with) [DONE], when done.

For every iteration, create a subagent that works on a worktree. When subagent is done, main AI Agent is reviewing the PR, and merging it.

## Milestones

### 1. Scaffolding

1. [DONE] Implement HTML+JS interface consisting of the main dashboard. The main dashboard is a player of the animated representation of the entire simulation. The simulator allows to start a new season of the game. Season consists of days, so in the main menu show a list of seasons, and each season should include days. For start, no seasons, and the user may create the first season, and configure it.
2. [DONE] When configuring a season, user enters the list of players. Minimum 5 players. When creating a player, user selects the LLM model from all available on OpenRouter.
3. [DONE] When a season is configured, the first episode can be generated. One episode covers the full day, however an episode is a structure of day events and how they should be presented on camera, in the main player. When no events are yet logged for the day, the "Play" button informs the user that the day has to be generated. Asks the user to confirm and then starts generating the day, and playing the movie scenes in parallel.
4. [DONE] When a day starts, players and the host are put into specific locations. Create those locations, and keep the player and host coordinates and their properties. Entire graphics design is an isometric, wireframe vector graphics generated by HTML+JS. Every player and the host look the same - are frogs, even though there is one team called Toads. The look has not to reveal the team presence. Every player has their own color fixed for good for the entire game. We learn the names of the players only on the first day of the season, when they sit in boats and introduce to each other.
5. [DONE] Allow copying existing season configurations.
6. [DONE] When there is more than one boat (more than 5 players), conversations happen concurrently, and in the simulation process, allow that to happen, but in the episode structure of a stream of events and camera scenes, you need to show them sequentially, and only when they are interesting or important. For this, we need to create another AI agent called "Video Editor". Video editor will be an LLM model chosen at the season configuration screen. Also, allow for choosing the LLM model for Molly (The Keeper of the Pond - the host),
7. [DONE] The simulation generates each simulation step in a loop, and then the Video Editor reads those simulations in batches. The Video Editor receives a prompt to choose only interesting and important parts of those logs, and returns them as a structured output for the JavaScript object representing the season logs structure.
8. [DONE] Implement all LLM calls as OpenRouter API for now - read the OpenRouter API Key from .env file - create a placeholder for now.
9. [DONE] When the loop of simulation happens, players may perform certain actions: move (although cannot move when during the boat travel at the beginning), talk (to everyone in the room, or to someone directly). When talking to someone directly, the rest of people in the room also hears that. LLM call asks the model on what to do: move, talk, do_nothing. We will expand more in the future. Every player maintains their own logs, which are the same of the day logs, but limited to the rooms where the player was present. For example, every boat is a separate room. When inputting the model, the model receives the following context: all personal logs of the day up to now, all personal notes of the player. Personal notes are kept privately, and nobody else can see them than the player. The user can also inspect personal notes and logs via the UI. Personal notes have a limit of 1000 characters.
10. [DONE] On the player, allow for generating simulation in small steps, or batches and continuously (until the day ends). Store the logs into a file, and the episode structure also into a file. When restarted, and file is loaded from disk, the simulation generation continues from where it ended. Store seasons and all data in files.
11. [DONE] Allow to expand on the left side to the player, a full log of the day, highlighted and autoscrolled to the currently played scene on the player.
12. [DONE] When players talk, show a message bubble above them.
13. [DONE] When introducing themselves on the first day, in the boats, model is prompted that they can choose the name themselves, and choose their profession to introduce themselves.
14. [DONE] Keep all parametrized prompts as MD files in a "prompts" directory, and reference them from the code.
15. [DONE] Keep all locations as vectorized graphic structures of walls, and objects like furniture, plants, decoration. Reference them in the daily logs and episode.
16. [DONE] Players (and host) can have emotions, shown as an animated popup bubble above the player avatar: happy, sad, surprised, smiling, angry, confused, but also invent a few others. Allow this as a new action for the players, in the set of actions.
17. [DONE] During competitions, players may do a lot more than normally, like pick up items, put items down, use those items. Implement that as actions.
18. [DONE] Molly prepares an idea for a competition in the morning, and that is also displayed in the logs, however in a "room" invisible to the players.
19. [DONE] Every Video Editor decision is also saved to the logs, in invisible room.
20. [DONE] Molly and Video Editor have access to their own logs when prompted.
21. [DONE] Show calls to the LLMs in invisible debugger logs, short info which person model was called, expandable for full info of input and output.
22. [DONE] Make logs short and expandable for more details when it makes sense.
23. [DONE] On the first day, The Round Table does not select a canditate for removal. Instead of voting, Molly secretly chooses 2 or 3 Toads, and those remain known only to the selected Toads. Instead of voting, all players close their eyes, and Molly walks around the table. When near the desired Toad, Molly touches the player and then that player becomes a Toad secretly (only 2 or 3). When done, Molly asks everyone to open their eyes, and the meeting is concluded. Starting 2, Round Tables are as in specification, with candidate Toad voting.

## 2. First version improvements

1. [DONE] Add buttons "previous line in the episode", "next line" - for the lines that are playing in the player automatically. Position this way: [prev scene] (already exists), [prev line] (add this), [Play], [next line] (add this), [next scene], [Regenerate]
2. [DONE] As for "Regenerate" button, keep asking for generating entire day, when entire day is not yet generated. But, when something is already generated, assume user wants to regenerate from that selected line currently. Ask for confirmation, and start regenerating from that line, using previous data, and removing data that is already in the future.
3. [DONE] When the Video Editor is disabled, allow the video player to play next lines of the day log, as soon as they are available. Currently, it waits until "the editor cuts them", which makes it possible to play the lines only after the entire phase is generated.
4. [DONE] Next to the title bar, show small buttons that will open different popups: (we will add more later), "Players" shows a popup with list of players, when selected a player on the list on the left side, then show the player details on the right side, including the personal notes and personal log of the player.
5. [DONE] We need a real conversational algorithm. We will do it the following: first ask each LLM with a metaprompt: "do you perform an action?". Ask for structural output in 0-100% percentage of how urgent/important is the action. Based on percentage differences across all players, order their actions from highest (personal) importance to lowest. Highest importance actions are done first (allow people doing things in parallel for example in competitions), but also if there are multiple players willing to speak, only one is selected per room. This simulates a factor of who was faster to speak, in situations like someone wants to say something important, or reply to other person. Exception is when highest percentage for speak is selected (in a room) and more than one player have exactly that same percentage equal, make them spak one after another, randomly, because they are equally important, and they interject each other. To clarify, the new flow means to make loop of meta-prompting the models, then allowing them to act, and then meta-prompting again. When generating, instead of setting "number of beats per phase", set "number of actions per phase", with default to 10. Meaning that among 10 total actions in a phase (like "arrival by boats") we allow 10 pairs of player actions (player, action), where action includes also speaking. To remove forced babbling, include in the prompt information like "Remember that when other players talk to each other, interrupting may turn out to be rude". Think of other recommendations that could affect the prompting in a good way - reducing the factor of a forced action.
6. [DONE] Molly is not on the boats - remove her from prompts.
7. [DONE] "Generation failed" box does not print entire error:
Generation failed. OpenRouter responded 429: {"error":{"message":"Provider returned error","code":429,"metadata":{"raw":"qwen/qwen3.7-flash is temporarily rate-limited upstream. Please retry shortly, or add your own key to accumulate your rate limits: https://openrouter.ai/settings/integrations","provider_name":"Alibaba","is_byok":false,"provider_error_code":"insufficient_quota","limit_source":"upstream_provider_shared_pool","remedy_hint":"R
(text is incomplete)
8. [DONE] Not all text is visible in message bubbles of the players and host. Highlight every word one by one, like in karaoke animations, and scroll the lines when highlight jumps to them. (not continuously)
9. [DONE] "Generation failed. Prompt placeholder "floorNote" has no value" at Arrival by boats
10. [DONE] Remove the transition blink/fade completely
11. [DONE] "Generation failed. Model anthropic/claude-haiku-4.5 returned invalid JSON for a structured request: JSON.parse: unexpected character at line 1 column 1 of the JSON data" - retry 3 times when server-side error like that happens. Then after 3 retry fails, raise an error to the user and ask for manual retry confirmation.
12. [DONE] When selecting "Regenerate from here", leave the currently selected day log line unchanged, and regenerate the next one, and continue from there.
13. [DONE] When I click "Regenerate from here", "generating..." does show on UI, but the day log scrolls to the very beginning of the day - do not scroll.
14. [DONE] Always show LLM CALLS logs when the call is started, and update it in progress, and when finished.
15. [DONE] When expanding LLM CALLS log line, it expands it correctly, but then it scrolls to the top of the phase. Do not scroll.
16. [DONE] I accidentally regenerated entire day, when wanting to regenerate from a selected point. I think I clicked either "Regenerate and play" (when popup mistakenly assumed the day is clear), or "Regenerate from here" (and the logic was wrong, reseting entire day) - make sure it wont happen again and write strong tests against this! Now I retried again, and I can see that the "Regenerate" button opens up a popup "Day 1 has not been generated", even though there are 2 logs in the main day log. This creates a risk of accidentally removing entire day - fix it. I left the data for your inspection in the "Season 3" - Day 1, if needed.
17. [DONE] Make the karaoke speed 2 times slower, but also provide a slider for karaoke speed settings, under a new button right to the title, in the buttons area. The button opens up settings, and karaoke speed is one of its settings: from 4 times slower to 4 times faster. Make the currently karaoke-highlighted word bold and white, not darker.
18. [DONE] When showing emotions as a graphic, write the emotion name in that color, capitalized font, and outlined in white, to the left of that graphic.
19. [DONE] Always show hidden rooms by default, on the day log.
20. [DONE] In the slider of karaoke speed - allow for floating point number values.
21. [DONE] Emotion graphical symbol keeps its transition animation looped as soon as it is shown. It seems to be only the problem when generation is running in the background. The player frames are then refrshed every second, right? Fix that to transition only once!
22. [DONE] Make the "control bar" (play/pause, arrows, generate, etc.) a fixed height. Whenever the call information (like "2 calls - 7s", or "z-ai/glm") does not fit, just make the text font adjusted, and smaller - fit the call debug info to the width. But first, make the generate helper buttons smaller: "Step", "Phase", "To end", "Stop", along with its label "Generate:"
23. [DONE] The emotional text label with the white outline is not the best readable. Make it outlined with black.
24. [DONE] Molly is too verbose about the competition during morning intro. Morning intro has to be just a small talk. Especially on the first day, Molly has to say something introductory - to encourage people to the entire starting season. On regular morning days (and the first one included), only mention the competition theme with a short ridlle, or two mysterious words that are summarizing it, or just a single mysterious or fun word that summarizes it.
25. [DONE] "Regenerate from this time?" popup content doesn't fit the popup area.
26. [DONE] Also, the scrolls of the inner boxes in logs like "prompt" inside LLM call logs, they are autoscrolled to the top, when generation is refreshing the frames each second. Fix that.
27. [DONE] Add a button for copying all needed debug information during errors like this one:
"Generation failed.
Model anthropic/claude-haiku-4.5 returned invalid JSON for a structured request: JSON.parse: unexpected character at line 1 column 1 of the JSON data
Try again (gave up after 3 attempts)
Picks up from the last completed action — nothing already generated is lost."
28. [DONE] Molly is not present in the afternoon phase.
29. [DONE] The "use item"/"act" actions have to be in the message bubbles, but need some dotted line styling over the box, and maybe an italic font on the message, to distinguish. Also, stylize the margins of the message bubble with big "<" on the left side, and big ">" on the right side.
30. [DONE] The players keep their items from the competition, and that is an errors - items need to be returned after competition ends.
31. [DONE] When competition ends, there needs to be another fixed phase, where Molly comes and shares the result of the competition.
32. [DONE] At the top of each message bubble, show the name of the player (colored), but also model name in parentheses and bold (shortened model name). Remember that the model names are secret to all players (prompt-wise).
33. [DONE] Display intent "voting" as an animated chart each time, on the video player, and animate the effect of who won the "voting". Show small font names and same colors of the players, on the chart you'll use.
34. [DONE] Update the visual appearance of players, so that it is more interesting: more appealing than currently, more cute and realistic frog shapes, various eye types, sizes, various leg types and sizes, various bellies: dotted, filled, and others. Fan out subagents to do more detailed work, when needed.
35. [DONE] I think I tried 10 times in a row for this model, and it always returns wrong JSON like this. How to solve this?
"Generation failed.
Model anthropic/claude-haiku-4.5 returned invalid JSON for a structured request: JSON.parse: unexpected character at line 1 column 1 of the JSON data
Try again (gave up after 3 attempts)
Picks up from the last completed action — nothing already generated is lost."
Debug info:
```
TreacherousToads — generation failure

When          2026-09-08T19:13:49.564Z
Season        Season 3 (season_43d69292-5287-4f7a-8caa-7ad17eacc97c)
Day           1
Phase         16:00 — Round Table — the choosing (toad-selection)
Failing call  Lily → anthropic/claude-haiku-4.5 (turn)
Error type    InvalidJsonError
Attempts      3
Run           live OpenRouter, 10 actions per phase
Crew          Molly openai/gpt-5.6-luna, editor off
Cast          xiaomi/mimo-v2.5, openai/gpt-5.6-luna, z-ai/glm-5.3-flash, deepseek/deepseek-v4-flash-0731, anthropic/claude-haiku-4.5
Progress      209 log entries, 14 scenes
Browser       Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:155.0) Gecko/20100101 Firefox/155.0

Message
  Model anthropic/claude-haiku-4.5 returned invalid JSON for a structured request: JSON.parse: unexpected character at line 1 column 1 of the JSON data
```
Btw. do you think this debug info is sufficient?
That one as well:
```
TreacherousToads — generation failure

When          2026-09-08T19:22:47.357Z
Season        Season 3 (season_43d69292-5287-4f7a-8caa-7ad17eacc97c)
Day           1
Phase         16:00 — Round Table — the choosing (toad-selection)
Failing call  Reed → z-ai/glm-5.3-flash (intent)
Error type    InvalidJsonError
Attempts      3
Run           live OpenRouter, 10 actions per phase
Crew          Molly openai/gpt-5.6-luna, editor off
Cast          xiaomi/mimo-v2.5, openai/gpt-5.6-luna, z-ai/glm-5.3-flash, deepseek/deepseek-v4-flash-0731, anthropic/claude-haiku-4.5
Progress      225 log entries, 16 scenes
Browser       Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:155.0) Gecko/20100101 Firefox/155.0

Message
  Model z-ai/glm-5.3-flash returned invalid JSON for a structured request: JSON.parse: unexpected character at line 1 column 1 of the JSON data
```
36. [TESTED] [DONE] In the round table phase, day one (the choosing), when players close their eyes, make a visual appearance to the players that the eyes are in fact closed. Then, implement a slow animation of Molly slowly walking around the table (twice), and on the second turn, Molly is touching the players that she planned to make to join the Toads team. The touch should be an animation, similar to the emotion indicators, with a nice animated symbol of a hand touching a tip of a head of a frog.
37. [TESTED] [DONE] Before the Toads Meeting begins, make another animation of the Toads members walking into the secret chamber in robes, wearing robes in such a way we cannot know who they are. Hide names. After a few seconds of standing in front of the table, they put down the robes heads, and we see their faces, and the names of the players appear.
38. [TESTED] [DONE] When it's the first day of that Toad joining the Toads team (or all Toads), then ask for every Toad reaction with additional prompt.
39. [TESTED] [DONE] After the Toads Meeting, make another animation of the Toads writing their selected kill on a sheet of paper, and putting into an envelope, then sealing the envelope with a red candle, then leaving the room and envelope left on the table. Then, Molly walking in, wearing a robe, and taking the envelope.
40. [TESTED] [DONE] After that, make an ending screen section, with an endless staircase that Molly is walking with the sealed envelope, wearing a robe. Write some nice ending screen text, inviting for the next episode. The staircase is spiral, and is rotating, while the Molly is stationary.
41. [TESTED] [DONE] Introduce display of "reasoning". For now, just show a popup whenever "who acts next" ends up with everyone choosing "quiet". In such case, take half of the cast at random (pseudo-random, reproducible on plays), and show their "because" thinking as a popup, enlarged message bubble, but not a bubble coming from the player. Re-use the karaoke feature. Just a bigger popup, containing the player graphic itself inside, so that it indicates as if the player talks to themselves, inside their head. Show these one by one, and then continue the episode. On UI - add small title to the popup saying ("Showing the internal thoughts of {player name} ({model short name}).")
42. [TESTED] [DONE] The same reasoning screen for the following scenarios: When a new phase is starting, and first "who acts next" is done, pick the winner as now, and show their message. But then (only after their message), show the "reasoning" popup with their "because" text. This will be interesting in many situations. Only the beginning of every phase. On UI - add small title to the popup saying ("Showing the internal thoughts of {player name} ({model short name}).")
49. [TESTED] [DONE] The "reasoning" popup will also be made in an additional way. During each scene, collect statistics of: how much intent (urgency) in total during the scene has every player reported (returned in intent request ("who acts next")). When the scene ends, ask the player with the highest intent, and player with the lowest intent a new prompt asking - "how do you feel? what do you think?". As usual, take one player at pseudorandom if there are ex aqueous. On UI - add small title to the popup saying ("Asked the player with the lowest/highest intent what they are thinking.")
50. [TESTED] [DONE] During the Round Table, first day (the choosing), before animating Molly walking around the table, ask every model "how do you feel?" but in addition to that question, mention that Molly is passing nearby. Do not show popup, only show emotion above the player, at the same time when Molly passes that player. Do it only for the first loop, not for the second.

## 3. Current bugs

1. [TESTED] [DONE] There is a hilarious bug. After running the full day 1, I generated the day 2 breakfast and molly greeting. Molly said that nobody is removed today. Visually, yes, Lily is visible on screen. But, when Sedge took voice, he mentioned Lily is not here, and is wondering how those two can be true at the same time.
2. [TESTED] [DONE] The "karaoked" text in the internal thoughts popup is not scrolling.
3. [DONE] When I pause on the "internal thoughts" popup and hit "Play", it plays from the previous line instead - fix it. Note that it is for the episodes generated before the "reasoning" popup existed. Maybe it works only for newly generated episodes? Then it is fine, and doesn't require fixing.
4. [TESTED] [DONE] The Toads are visible around the table, before the robe animation begins. Fix that!
5. [TESTED] [DONE] The robed Molly (at the end of the Toads Meeting) has to have its head visible.
6. [DONE] When currently generating and playing in parallel, and a "reasoning" popup is played in the video player, the exact same popup keeps animating poping up when generation of the next item is still in progress - make it not popup repeatedly, which is distracting.
7. [TESTED] [DONE] On the day 2, Molly says good morning two times: first at breakfast, and then at "molly greeting". It's reasonable to not make "breakfast" meeting on the dat 1, but on later days, the "breakfast" is the same as "molly greeting". Just the name is different, because the players also eat the breakfast.
8. [DONE] Sometimes when I select a line in the day log, and click "Regenerate", then "regenerate from here", the player jumps back to the previous phase. Don't do that - fix it.

## 4. Small UI tweaks

1. [TESTED] [DONE] When clicked "<" to collapse the sidebar "Day log", the "> Log" button appears, and it partially visible. Make it a ">" button instead (without text) and make it smaller.
2. [TESTED] [DONE] Make the boat bigger on the Arrival By Boats, it does not fit the frogs visually.
3. [TESTED] [DONE] Make some little padding on the bottom of the message bubble, so that the text does not overlap with the emotion indicator.
4. [TESTED] [DONE] The title of the message bubble should be divided from the text. Make the title appear as a tab or label glued to the top of the bubble.
5. [TESTED] [DONE] Do not autoscroll the scrollbar of the horizontal timeline, on each click of a timeline element.
6. [TESTED] [DONE] The competition starts nice with items labeled with text at the beginning. That was a good idea, but it will be much better to animate the text labels of those items instead. Show text label of each item for 3 seconds, one item after another, and then proceed to the next line in the episode.
   - 6a. [TESTED] [DONE] That is cool, but the viewer may not notice the first label of an item. Circle the item in yellow, and make that circle scaling up and down 2 times, and then disappear - for each item at the same time when a label appears.
7. [TESTED] [DONE] Add more pause after the "reasoning" popup. Also make the reasoning popup larger.
8. [TESTED] [DONE] In the message boxes and reasoning boxes, make the font constant width. Bold white styling of karaoke highlight is great, but makes the words jump between lines, when width is changing every highlight. Just make entire text in the message box in bold font, and keep the current colors of highlighted and non-highlighted.
9. [TESTED] [DONE] Label the player name and short model name under the player appearance inside the "reasoning" popup.
10. [TESTED] [DONE] Also make sure that the karaoke-highlighted font in the "reasoning" box is italic, as the rest of the font in the box.
11. [TESTED] [DONE] Bigger player name in the message box.
12. [TESTED] [DONE] Make the player name in the message box title even bigger.
13. [TESTED] [DONE] "Sad" emotion looks like angry - fix it!

## 5. Improving the experience

1. [DONE] Make an animated title screen for each of the sections: Arrival by boats, Molly's intro, Morning chats, etc. For each screen, show Molly at the bottom of the screen, and prompt her to say something catchy and nonchalant about the phase starting. 
2. [DONE] In the "what are you thinking/feeling" prompt, ask the models to reply with one very short sentence.
3. [DONE] The "head opening" in the robe graphic makes the entire picture look as a space rocket. Make it more robe-shape head opening, and draw eyeballs (with black pupils inside), so that it has a nice comic style.
4. [DONE] After Molly selects the first Toads on the Round Table, make her saying a clear statement that she choose "2 or 3 of you as the Toads.", also adding a short explanation that the team of Toads, in order to win the game, has to hide their identity, and pretend to be in the team of Frogs. For the team of Frogs to win, they need to correctly eliminate all Toads during Round Table meetings. The first voting will be the next night. - Make it a static text that could be repeated every episode, like hard rules.
5. [DONE] Make a bigger breakfast table - one that could fit up to 10 players on one side, and 20 players both sides.
6. [DONE] When Molly is prompted to say a riddle/puzzle/short text about upcoming competition (saying at the breakfast), prompt her to explicitly say that today there will be a competition, and then say her creative line.
7. [DONE] During the Round Table voting, show the chart (The Vote) bigger, and in top right, so that it is distinct from the intent test chart. Add an intent icon above the intent chart title, and a voting icon above the voting chart title.
8. [DONE] Make sure the prompts explain to the players that the "killing" of the Frogs team is not real, is just a removal that happens during the secret meeting of the Toads team, in the evening.
9. [DONE] Currently, the boats talk alternate order. The first boat introduces themselves, then the second boat introduces themselves, then we bo back to the first boat and have a small talk. Join it instead. Let the first boat introduce, and make the small talk, and then proceed to the second boat. This will be more manageable to watch, and less confusing to the viewer.
10. [DONE] Limit all "reasoning" popups only to the following:
 - a. When the first intent test is done in a phase - prompt the player who win that test, and show their "reasoning" ("because"), after showing their speak.
 - b. When the phase ends, prompt the player with the lowest sum of intent over the phase, and the player with the highest sum of intent over the phase, and show their "reasoning" one after another
11. [DONE] Make the "not yet highlighted" text of messages and popups, a bit darker than now.
12. [DONE] When showing "reasoning" boxes, show black "Frogs" text in a green background, above the player head, when the player is in the Frogs team, and "Toads" in a red background, when in Toads team. (Only when already after the Round Table)
13. [DONE] Create a nice title-alike screen when transitioning from one boat to another, so that the viewer knows what's going on. Btw. a bug shows "BOAT 1" for both boats - when isolating to one boat.

## 6. Improve the management

1. [TESTED] [DONE] Allow for removal of days (only if they are the last day)
2. [TESTED] [DONE] When creating a season, add a field for setting the total number of players. When changing the number of players, provide a quick calculation what will be the estimated number of episodes, assuming: 2 Toads are selected day 1, and every day one Frog is removed, and the Toads win.
    - 2a. [TESTED] [DONE] Looks good, and the text is saying "That is about {N} episodes." - but I had quite a number of seconds until I could find it. Make the "{N}" string in green color from the theme, and also bigger.
    - 2b. [TESTED] [DONE] When increasing the number of Players in the input field, "Player {N}" fields are added nicely. Make them automatically populated with model value - cycle through exiting default list of 5 models.
3. [TESTED] [DONE] Do not store seasons and day logs in localStorage - a single 5MB key is not enough. One day of a 10 player season is already about 3MB on its own, and a failed write is only a console line, so a day can be lost without anything saying so. Move persistence to a store with no such limit, and bring the existing seasons across.
4. [TESTED] [DONE] Removing a day must be hard to do by accident. It sits next to "Start day N" behind one confirm, and I cleared day 1 of "Game of 10 Players" with it - the log was gone and the players lost their chosen names. Move it away from the primary action and make confirming it a deliberate act.
5. [TESTED] [DONE] IndexedDB storage is "best-effort" by default, so the browser may evict it under disk pressure. Ask for persistent storage, so the seasons are not something the browser can decide to throw away.
6. [TESTED] [DONE] Nothing says how full the store is. Show the space used against what the browser allows, and warn before it runs out - the same silence that lost a day, only further away.
7. [DONE] Export a season to a file, and load one back. The folder feature needs the File System Access API, which Firefox does not have, so a Firefox user has no second copy of anything.

## 7. Interview

1. [TESTED] [DONE] On the first day of a season, organize an Interview phase, in addition to existing phases, right after the Afternoon phase. When Afternoon ends, Molly comes over to the players and invites them for a series of personal meetings. She says that it'll be an opportunity to know you better, and then exits to her chamber. In the Interview phase, Molly invites every player to her private chamber, one after another. In the chamber they have a short chat. Molly asks every player 2 questions: "how do you like the game so far?" - the player answers. Molly may comment if she wants (prompt). Then she asks: "do you think you want to be in the Toads team?". Molly may use the results of these discussions as a base of her selection later that night at the Round Table. The all-players Interview phase is not limited in beats. Only every player can speak up to three times (Molly also responds, but mainly asks). Molly does not make decisions and does not share her thoughts during the interviews. One player visit ends when nobody has anything else to say, or when player already spoke 3 times and answered 2 questions. 
2. [TESTED] [DONE] Allow editing of the Season title.
3. [TESTED] [DONE] In the top-left corner of the video area, show this information when players are visible on scene: "{player name} is {short model name}\n", properly colored, so that the viewers know what's going on. Text aligned to left.

## 8. Another round of small fixes

1. [TESTED] [DONE] For "Competition", make it 3 times more allowed actions than configured by the TreacherousToads user. For example, if number of beats by phase is 10, then Competition should have 30 automatically.
2. [TESTED] [DONE] When a player talks to another player, the UI message bubble shows it as text. For example talking to Corvin is shown as "-> Corvin:". Make it not only the text, but make it framed with the color related to that target player.
3. [TESTED] [DONE] The players are told the rules too late. Molly states them at the choosing, on the evening of day 1, and the private role brief only exists once the roles are dealt - so for the whole of day 1 (the arrival, the competition, the Round Table with no vote, the Interviews) nobody has been told how the game works. Tell them the rules at the start, when they arrive at the castle, so they play day 1 knowing what they are playing. What Molly says at the choosing is about the Toads having just been chosen and can stay as it is.

## 9. Attempt to resolve silence

Silence is kind of popular, even if there are 10 players

1. [TESTED] [DONE] When nobody really wants to talk or act (in "who acts next"), present the status (of nobody wanting to act or speak) to everyone and poll the intent again. One last time for them to respond to the silence. Visually, show a small label above the "who acts next" chart, so that the viewer knows that nobody wanted to act, and the players are asked again.

## 10. Another fixes

1. [TESTED] [DONE] During The Interviews phase, it usually looks like this:
   1. Molly asks the player how they like the game
   2. The player answers
   3. Molly comments, or ask question.
  The point 3. is problematic when Molly asks a question and player is not allowed to answer. Let them answer and then continue the Molly's second question.
2. [DONE] In "Asked the player with the lowest/highest intent..." make the word "lowest intent" and "highest intent" bold and white. Make the entire text bigger, too.

## 11. Preset configurations [DONE]

Let's make two preset configurations for episodes - available in the UI during creating a new season.

First: Cheap default test

Molly: OpenAI GPT-5.6 Luna
Players: 10
1. DeepSeek V4 Flash 0731
2. GPT-5.6 Luna
3. Z.ai GLM 5.3 Flash
4. Claude Haiku 4.5
5. Gemini 3.7 Flash
6. Kimi K2.7 Code
7. Grok 4.6
8. Muse Spark 1.3 Contributor
9. Qwen3.7 Flash
10. MiniMax M3

Second: Target config (production)

Molly: GPT-5.6 Luna
Players: 10
1. DeepSeek V4 Pro 0423
2. GPT-5.6 Sol
3. GLM 5.3
4. Claude Sonnet 5
5. Gemini 3.7
6. Nemotron 3 Ultra
7. Kimi K3
8. Ox Alpha
9. Laguna S 2.1
10. MiniMax M3

## 12. Small fixes [DONE]

1. [TESTED] [DONE] When someone mentions other player in their talk, the player name is outlined with a colored square nicely. Do it the same for thoughts - when thoughts are shared in the "reasoning" box.
2. [TESTED] [DONE] Add support for pressing "Spacebar" key to play and pause the video player.
3. [TESTED] [DONE] When nobody wants to act, and the query repeats, the ui indicator shows that operation in a colored font. Make that font background blink slowly for indication.
4. [DONE] If the Round Table starts with a silence (twice) then let Molly say a fixed line asking everybody if they are sure nobody has anything to say. To encourage them, say that it's their only opportunity, before the game moves forward.

## 13. Competition time size [DONE]

1. [TESTED] [DONE] Let's increase the amount of max beats of the Competition from 3 times the base value to 5 times the base value.
2. [TESTED] [DONE] Make sure that the Competition phase ends when players met the victory conditions, before the budget of "5 times the base value" is used.
3. [DONE] Make sure that Molly always informs players that the competition time is limited - let her say specifically how much number of actions they have.

## 14. Track the interviews and results [DONE]

1. [TESTED] [DONE] When Molly conducts the first day interviews, show an UI at the top center of the screen - permanently floating until the Round Table ends. The UI shows player names, similar to the top left UI section. Every name is updated with players' interview answer - whether they are interested in joining the Toads team: "wants to join", "doesn't want to join", "no preference", colored: red, green, blue. Every value is asked as a structured strict output from every model.
2. [TESTED] [DONE] When Molly selects the Toads at the Round Table, the "preferences" UI is updated with assigned label: "Toads" (with red background) - similar look to what we use during the thoughts box "reasoning" popup. But only update the "preferences" UI after Molly did the full 2 laps.

## 15. Personal notes that last [DONE]

1. [TESTED] [DONE] Raise the personal notes limit from 1000 to 5000 characters, and document what that number is for. It is a budget, not a page size: the notes are meant to hold what a player still needs from roughly the last 5 days, which is about 1000 characters a day. A player has to write compactly and drop what has stopped mattering, and the prompt should say so - tell them how much room they have, that it has to last, and that whatever they leave out is gone.
2. [DONE] Carry the notes over between days. Today a new day starts with an empty notebook for everybody, so nothing a player worked out on day 1 is available to them on day 2 - they only have the transcript of the day they are in. Notes written on one day must be there the next morning, and every morning after that, until the player edits them or leaves the game.

## 16. Two tabs must not lose a season [DONE]

I want to generate one season in one tab while watching another season in a second tab, on the same server. Watching is fine, and generating writes only its own day records - but index.json is rewritten whole from whichever tab writes it, and a tab loads the season list once at boot and never looks again. So a tab that has been open for a while still believes in the old list, and the moment it writes the index - creating, importing, duplicating or renaming a season, starting a day, removing a day, deleting a season - it writes that old list back and the other tab’s new season stops being listed. The records stay in the database; nothing reads them, because the index is the only list there is.

1. A tab must not be able to drop a season it does not know about. Before writing the index, read what is in the database and merge, rather than replacing it with what this tab happens to remember.
2. Tell the tabs about each other. When one tab writes, the others should find out and re-read, so a day generated in one tab shows up in the other without a manual reload, and so two tabs stop drifting apart in the first place.
3. Whatever is left that two tabs still cannot do safely, say so in the UI rather than leaving it to be discovered.

## 17. Remove Agatha Christie effect [DONE]

The current games generate something what I'd like to call an "Agatha Christie effect". It is often the case that the players, during the breakfast and morning chats of day 2, start interrogating each other like detectives in the famous criminal story writer, Agatha Christie.

1. Review the current prompts, and make sure that the players know that when the Toads select one player for removal from the castle, it happens clearly during a scheduled nighttime "Toads Meeting". Inform the players that the selection happens in secrecy from other players, and then the selected removed player is just simply leaving the castle early in the morning, before breakfast.

## 18. Bug fixes [DONE]

1. [DONE] During the morning chats, one player asked a question to Molly, but Molly is not present in the room. Make sure the players have other present agents listed in the context. If this is simply a hallucination of a small model (that was a GLM-5.3-FLASH), then we can just simply ignore it for now. In the Afternoon chats, that same player again asks Molly.
2. [DONE] Make Molly inform players during the Competition phase that half of the time has passed (the action budget for Competition). This should prompt the players to work better than up to now.
3. [DONE] The tracking of the players preference - apply the tracking information on the existing top-left UI instead - remove the top-aligned position UI.
4. [DONE] The tracking of the preference also doesn't work correctly. No value should appear before Molly asks the "do you want to join Toads?" question. Apply the value only after that.

## 19. Small improvements [DONE]

1. [DONE] Show red circle or green circle indicator left to the player names, as soon as the Toads team is formed. Green = Frogs, Red = Toads. Make it visible "in-game", and on the message bubbles.

## 20. Videos

1. [DONE] On the Season's Days list view, on every Day, provide a button for generating a video of that day automatically. The app will record the video without user's interaction needed. The entire process will be quick, but the video recorded into an mp4 file will play in a normal speed.

## 21. Last episode ending

1. [DONE] When a day in a season is the last one, because The Toads have just voted and have the castle, display an ending screen instead of Molly on the staircase. Show Molly opening the envelope and reveal the vote. Show all players with their names and Toad/Frog indicators. Animate the disappearing of the removed player, and display the ending words saying that Toads have the castle - the end.
2. [DONE] Update the "5 Players Game 1" Day 2, to contain this, so that I could regenerate a video with this.
3. [DONE] When the Toads outnumber the Frogs team, as a result of The Round Table, show the final end game sequence similar to the point 1.

## 22. Maintenance gates

A gate is a scenario (prompt) for an AI agent to execute when asked or scheduled. Often contains executable scripts doing deterministic actions and returning ground truth data.

1. [DONE] We need a new gate. Create a directory ".agents/gates/slop-gate/". Slop Gate is a gate that takes care of minimizing the introduction of "AI slop" into the project. ".agents/gates/slop-gate" has to contain a README.md file, and an executable script. Keep in the readme file the short explanation of the goal of the gate. In the script itself, implement hard measures an AI agent can exec to reduce the "AI slop". In case there are actions needed for the AI agent that require inference, implement that as a separate instructions chapter in the readme file. The main measure is to consult the risks of unmerged changes towards merging to the master branch. Main action of the script: checks the agnec.yaml file of this project and gives hard numbers: which architectural components are changed/added/deleted and by how much? Which files don't belong to any architectural components? New component? -> High risk. Component removal? -> High risk. Component changes -> Medium risk. Only changes in existing files -> Low risk. In the gate instructions, instruct the gate executing agent to process the results. In case of High risk, consult the current agnec.yaml file and see if the current architecture doesn't already implement what is needed. If there is a new architectural component_type introduced, but that component_type is already present - raise it as a warning, in the gate report. In case of High risk and Medium risk, investigate if there are any migrations or instrumentations needed before the changes are merged and pushed to production.
2. [DONE] agnec.yaml file is an Agnostic Generalized Networking and Engineering Components specification - an architectural design summary, in a strict YAML form. The details of the agnec specs are in docs/agnec/ directory. Propose the first version of an agnec.yaml file for our project.
3. [ITERATION 77] Exclude .agents/iterations/ markdown files from the Slop Gate report. No grade increase when markdown files are created in the iterations folder.

## 23. GitHub App

We need GitHub Apps to transparently identify our AI agents when they work on the GitHub issues over our repository. GitHub Apps allow to create app per each agent, and show their identity in all GitHub places: issues, commits, PRs, when agents do the work.

1. [ITERATION 75] I have set up a new GitHub App: kondzio-issue-reaper-model-o5-5 . Its purpose: pick up assigned GitHub issues, and work on them as a general purpose AI agent. App ID: 5861922, Owned by: @ktalik. Configure this app into our GitHub repository. As a result. when a GitHub issue is assigned to that app (tagged), the AI Agent (configured with this Claude Code subscription and Opus 5.5) will pick up the issue, add it into PROJECT.md, and start working in the normal workflow. Provide the ability to configure the environment where the agent has to work - two options for now: 1. locally in claude code (on Konrad\s machine), 2. GitHub CI.
2. [DONE] README: say how to hand an issue to the Issue Reaper. Test issue for the Issue Reaper (section 23). README.md is two lines. Add a short section saying that labelling an issue `issue-reaper` hands it to the AI agent, which opens a pull request, and link to `.agents/apps/issue-reaper/README.md` for the details. Keep it to a few lines; nothing else changes. (GitHub issue #1)
