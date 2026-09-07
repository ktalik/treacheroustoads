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

Claude is implementing entire project. Konrad is the owner of the project and writes specification (together with this document - PROJECT.md), but Claude is asked to plan detailed iterations. Claude works by implementing points from below Milestones - creating detailed iterations of work, including one point of the milestone, or more points into one iteration, depending on the points size and context size.

Mark milestone points [DONE] when finished.

Document each iteration in .claude/iterations folder.

## Milestones

### 1. Scaffolding

1. [DONE] Implement HTML+JS interface consisting of the main dashboard. The main dashboard is a player of the animated representation of the entire simulation. The simulator allows to start a new season of the game. Season consists of days, so in the main menu show a list of seasons, and each season should include days. For start, no seasons, and the user may create the first season, and configure it.
2. [DONE] When configuring a season, user enters the list of players. Minimum 5 players. When creating a player, user selects the LLM model from all available on OpenRouter.
3. [DONE] When a season is configured, the first episode can be generated. One episode covers the full day, however an episode is a structure of day events and how they should be presented on camera, in the main player. When no events are yet logged for the day, the "Play" button informs the user that the day has to be generated. Asks the user to confirm and then starts generating the day, and playing the movie scenes in parallel.
4. [DONE] When a day starts, players and the host are put into specific locations. Create those locations, and keep the player and host coordinates and their properties. Entire graphics design is an isometric, wireframe vector graphics generated by HTML+JS. Every player and the host look the same - are frogs, even though there is one team called Toads. The look has not to reveal the team presence. Every player has their own color fixed for good for the entire game. We learn the names of the players only on the first day of the season, when they sit in boats and introduce to each other.
5. Allow copying existing season configurations.
6. [DONE] When there is more than one boat (more than 5 players), conversations happen concurrently, and in the simulation process, allow that to happen, but in the episode structure of a stream of events and camera scenes, you need to show them sequentially, and only when they are interesting or important. For this, we need to create another AI agent called "Video Editor". Video editor will be an LLM model chosen at the season configuration screen. Also, allow for choosing the LLM model for Molly (The Keeper of the Pond - the host),
7. [DONE] The simulation generates each simulation step in a loop, and then the Video Editor reads those simulations in batches. The Video Editor receives a prompt to choose only interesting and important parts of those logs, and returns them as a structured output for the JavaScript object representing the season logs structure.
8. [DONE] Implement all LLM calls as OpenRouter API for now - read the OpenRouter API Key from .env file - create a placeholder for now.
9. [DONE] When the loop of simulation happens, players may perform certain actions: move (although cannot move when during the boat travel at the beginning), talk (to everyone in the room, or to someone directly). When talking to someone directly, the rest of people in the room also hears that. LLM call asks the model on what to do: move, talk, do_nothing. We will expand more in the future. Every player maintains their own logs, which are the same of the day logs, but limited to the rooms where the player was present. For example, every boat is a separate room. When inputting the model, the model receives the following context: all personal logs of the day up to now, all personal notes of the player. Personal notes are kept privately, and nobody else can see them than the player. The user can also inspect personal notes and logs via the UI. Personal notes have a limit of 1000 characters.
10. [PARTIAL] On the player, allow for generating simulation in small steps, or batches and continuously (until the day ends). Store the logs into a file, and the episode structure also into a file. When restarted, and file is loaded from disk, the simulation generation continues from where it ended. Store seasons and all data in files.
11. [DONE] Allow to expand on the left side to the player, a full log of the day, highlighted and autoscrolled to the currently played scene on the player.
12. [DONE] When players talk, show a message bubble above them.
13. [DONE] When introducing themselves on the first day, in the boats, model is prompted that they can choose the name themselves, and choose their profession to introduce themselves.
14. [DONE] Keep all parametrized prompts as MD files in a "prompts" directory, and reference them from the code.
15. Keep all locations as vectorized graphic structures of walls, and objects like furniture, plants, decoration. Reference them in the daily logs and episode.
16. [DONE] Players (and host) can have emotions, shown as an animated popup bubble above the player avatar: happy, sad, surprised, smiling, angry, confused, but also invent a few others. Allow this as a new action for the players, in the set of actions.
17. During competitions, players may do a lot more than normally, like pick up items, put items down, use those items. Implement that as actions.
18. [DONE] Molly prepares an idea for a competition in the morning, and that is also displayed in the logs, however in a "room" invisible to the players.
19. [DONE] Every Video Editor decision is also saved to the logs, in invisible room.
20. [DONE] Molly and Video Editor have access to their own logs when prompted.
21. [DONE] Show calls to the LLMs in invisible debugger logs, short info which person model was called, expandable for full info of input and output.
22. [DONE] Make logs short and expandable for more details when it makes sense.
23. [DONE] On the first day, The Round Table does not select a canditate for removal. Instead of voting, Molly secretly chooses 2 or 3 Toads, and those remain known only to the selected Toads. Instead of voting, all players close their eyes, and Molly walks around the table. When near the desired Toad, Molly touches the player and then that player becomes a Toad secretly (only 2 or 3). When done, Molly asks everyone to open their eyes, and the meeting is concluded. Starting 2, Round Tables are as in specification, with candidate Toad voting.

## 2. First version improvements

1. Add buttons "previous line in the episode", "next line" - for the lines that are playing in the player automatically. Position this way: [prev scene] (already exists), [prev line] (add this), [Play], [next line] (add this), [next scene], [Regenerate]
2. As for "Regenerate" button, keep asking for generating entire day, when entire day is not yet generated. But, when something is already generated, assume user wants to regenerate from that selected line currently. Ask for confirmation, and start regenerating from that line, using previous data, and removing data that is already in the future.