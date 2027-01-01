# I made a football game in a day with OpenAI Codex

[Play Matchday XI](https://ramonlinares.github.io/matchday-xi/) · [Original prompts](#the-actual-prompt-sequence) · [Recording instructions](#how-to-get-the-old-versions-on-screen)

The following is my production script. Links to archived builds, screenshots and recordings open files in the private editing kit.

**Working YouTube title** · Can Codex build a whole football game in one day?

**Thumbnail** · Freeze Parks in the middle of his knee slide. Put the detailed player on the left and the smiling one on the right. Use the words **I CHANGED MY MIND**. [Matching frame](artifacts/story/comparison.png)

[Watch both player designs](artifacts/story/players-before-after.mp4) · [Watch the final highlights](artifacts/highlights/Matchday-Highlights.mp4) · [Play offline](Matchday-XI.html)

**For the editor** — Unzip the local production kit before opening this file. Keep the folders together so the links work. The videos, ready-to-play builds and both character viewers work without Git or a development server. The kit contains private project files and retired model assets. Use the finished footage and credits for YouTube.

## The story I would tell

This is a voiceover draft. The times are an editing plan. The prompts farther down are the words I actually typed. Use the original chat on screen where possible. If you typeset a prompt, present it as a quote. The archive has footage of the game at different stages, but no continuous recording of the coding session.

### 0:00–0:25 · Start with a vote

**Picture** — Start on black. Play the [kick](public/audio/strike.mp3), cut to the ball hitting the net, then let the crowd take over. Run the first five seconds of the [side-by-side comparison](artifacts/story/players-before-after.mp4). Pause before revealing my choice.

> Same goal. Same player. Same shirt number. Which one would you keep?
>
> I spent part of today trying to make the guy on the left look more human. Then I asked Codex to get rid of him.
>
> I started the day with a question. If all I did was talk to Codex, could I finish the day with a football game I could actually play with a friend? Graphics, gameplay, sound, the lot. This is Matchday XI.

### 0:25–1:10 · The first prompt

**Picture** — Show the first prompt, highlighting “TV cameras” and “realistic sound effects”. Cut to a kickoff. Press **C** three times without cutting away. Open the League table, then the Cup bracket. The [archived goal](artifacts/previous/goal-celebration.mp4) opens on the early match camera.

> I asked for a Friendly, a League and a Cup. I left the clubs and players up to Codex. The thing I was surprisingly picky about was the sound.
>
> The game runs in a browser. Codex wrote the simulation in TypeScript, built the pitch, players and cameras with Three.js, and connected the sounds with Web Audio. We ended up with eight clubs, 88 players and four ways to watch the match.
>
> Here's my favourite way to demonstrate what's actually running. I'll switch from the TV camera to the view down by the grass while the ball is moving. That's the same play.

**Editing note** — The first saved Git build already has Fantasy and two-player controls. Call the opening shots “early footage”. We don't have a complete copy of the very first playable build.

### 1:10–1:55 · Let people hear the difference

**Picture** — Hold the same wide shot. Mute the narration. Layer in [stadium](public/audio/stadium.mp3), [terrace](public/audio/terrace.mp3), a [short pass](public/audio/touch.mp3), a [strike](public/audio/strike.mp3) and the [goal reaction](public/audio/goal.mp3). Replay the strike with the [miss](public/audio/miss.mp3) instead. Let the audience hear each ending before talking.

> That last sound tells you whether I scored even if you close your eyes. I asked Codex to use OpenAI Sound. We made the crowd, the referee, touches, tackles, saves and reactions separately. That gave the game a choice about what you hear next.
>
> Then I asked for title music. We got a 52-second instrumental. Listen to what happens when I start a match.

**Audio cue** — Let the [theme](public/audio/title.mp3) fade into the crowd at kickoff.

### 1:55–3:10 · The close-up that changed the game

**Picture** — Open the [old Player Studio](artifacts/previous/Player-Studio.html), rotate the model, then show the [original detailed goal](artifacts/previous/goal-celebration.mp4) full-screen. Cut to the prompt “just make them cute, not creepy”. Match the old knee slide to the [rounded version](artifacts/goal-celebration.mp4) around 4.5 seconds. Finish with the trophy comparison.

> The first time I asked for a celebration, I accidentally changed the brief. From the TV camera a footballer is tiny. Bring the camera down to his face and suddenly the whole game depends on how he smiles.
>
> I asked if there were better free models. At one point my entire review was, “they look so bad, man...” Then I found a player on Fab. We took the kit from that player, fitted it to a MakeHuman body in Blender and tried motion capture. We kept the simpler players on the pitch and used the detailed ones for the big moments.
>
> That was the problem. It felt like I'd scored in one game and started celebrating in another. So I asked for something simpler. Now look at Parks. Same hair, same boots, same number, whether he's running up the wing or sliding towards the camera.
>
> I'd keep the one on the right. What I wanted was to recognise him.

**Production note** — The blunt review came **before** the Fab experiment. Keep that order. The detailed kit, body and motions had outside sources. Include the credits at the end of this file if using that footage.

### 3:10–4:20 · Teach the game to pass

**Picture** — Freeze a cross in the [bicycle clip](artifacts/bicycle-kick.mp4). Mark where the runner is and where the ball will drop. Use a dotted arrow for the old behaviour and label it “illustration”. Resume to see the receiver meet the ball. Open [Squad](artifacts/skills.png) and compare two players.

> Playing uncovered things I hadn't thought to put in the first prompt. My goalkeeper sometimes looked the wrong way after saving a shot. My passes went exactly where I aimed them. Unfortunately, by the time the ball arrived, my teammate had left.
>
> The useful instruction was just to describe what I'd seen. Codex changed the pass so the player and the ball aim for the same future point. It estimates the flight time, including drag and bounce, then updates where the receiver should run.
>
> I also wanted a reason to care who had the ball. Players got speed, aim, stamina, passing and a fifth skill I called Fantasy. Now the player I want running onto the cross might be a different player from the one I want delivering it.

### 4:20–5:20 · One button, several different goals

**Picture** — Show **V** once on screen. Cut between the [scorpion](artifacts/fantasy-replay.mp4) and [bicycle kick](artifacts/bicycle-kick.mp4). Show the complete pass at normal speed first. Use the slow close-up on the second viewing.

> I didn't want to remember a different button combination for every trick. So I asked for a Fantasy button. Press it out wide and you might hit a rabona cross. Press it while the ball's coming in and you're asking the receiver to try something.
>
> Watch the direction he's facing. With his back to goal and the ball high enough, he can go for the bicycle kick. Change the angle or send a low ball and you'll get a different finish. He can also lose it.
>
> Then I watched a replay and realised we'd cut out the best bit, the pass. I said to include it if it wasn't too long. Then I had to clarify, “too long in time, i mean”. A long cross can be quick. We ended up keeping the assist if it came within three seconds of the shot.

**Show the mechanism** — The game records player and ball positions 120 times a second. It can put a different camera beside the action after the goal. Press **R** to replay, **C** to change angle and **Space** to resume. The three-second rule refers to live play. A turnover breaks the sequence.

### 5:20–6:10 · Make the cover tell the truth

**Picture** — Cut between [the original title screenshot](artifacts/story/original-title.png), [Silva's volley](artifacts/cover-volley.png), [his rabona](artifacts/cover-rabona.png) and the [new artwork](public/cover.png). Show [the palette choices](artifacts/Matchday-Colour-Options.png), then [the Sol menu](artifacts/story/04-title.png). Put the reply “I prefer sol” on screen.

> Now the footballers looked right, but the menu was still selling a completely different game. I asked Codex to take footage from our game and use it to make the cover.
>
> We took two frames of Silva. One gave ImageGen the movement, the other gave it his face and kit. We asked for the player on the right and quiet space on the left for an actual working menu. That way the illustration didn't have to draw any of the buttons.
>
> Then I told Codex the colours looked very ChatGPT. We tried a few palettes. I picked Sol, and that yellow, coral and teal carried through to the score graphics and the club office.

### 6:10–7:10 · Put a friend on the sofa

**Picture** — Capture a real button press if a controller is available. Show [the original two-player options](artifacts/story/01-setup.png), then [Co-op setup](artifacts/coop-friendly.png). Keep [both coloured markers](artifacts/coop-match.png) in shot. Show a pass from one human to the other. Cut to the first Git commit.

> I had a Stadia controller sitting around. That changed my benchmark. I wanted to be able to hand it to somebody and play on the same screen.
>
> First we added head-to-head play. Then I thought, why can't we play a whole Cup together? In Co-op we attack the same end. I can make the run while you decide when to deliver the cross.
>
> This is also where I finally asked Codex to put the game in a private GitHub repository. Which, in hindsight, was later than I should have.

**Honest demo** — The automated tests used simulated controller input. Film the real controller if demonstrating hardware. A split keyboard works too.

### 7:10–8:05 · Give one decision a consequence

**Picture** — Start a [Manager career](artifacts/manager-setup.png) with 35 credits in a fresh profile. Compare a costly forward with two cheaper options. Make a [signing](artifacts/manager-deal.png), switch [formation](artifacts/manager-tactics.png) to **3-4-2-1**, simulate a fixture, reload and reopen Manager. Show the balance and next fixture. Cut to the [transfer market](artifacts/manager-market.png) before match four.

> Once the players had different skills, I wanted to buy them. Now there's a decision before I even kick off. If I spend my budget on the player who can finish the move, who's going to get him the ball?
>
> We added a transfer market, six formations and another window halfway through the season. Here's the test that mattered to me. I'll close the game, open it again, and there's my team. Same signing. Same balance. Next fixture.

**Save the take** — Stay in the same browser profile and reopen the same game file for this scene. The career uses local storage. A saved decision or completed fixture survives a reload. A live match resumes from the fixture checkpoint.

### 8:05–8:50 · End by doing nothing

**Picture** — Leave the title untouched for 15 seconds while narrating. Keep the game focused. Let the first impact play without talking. For a shorter edit use [the two-goal preview](artifacts/highlights/Matchday-Highlights.mp4), which compresses the wait to one second.

> Here's the last thing I asked for. I'm going to put the controller down.
>
> The menu can show five goals staged with our own match engine. And if I score a special one, the next reel starts with mine.
>
> So could I build a football game by working through Codex? Yes. I stayed in the conversation, played each version and made decisions. Codex wrote the game, ran the tools and tested the changes. OpenAI Sound made the audio. ImageGen made the cover. The footballers we kept are built out of code.
>
> If I did it again tomorrow, I'd save a playable copy after the very first prompt. The bit I most want to show you is the bit I almost lost.

**Last shot** — Hit a key. The menu comes back. Hand the controller to a friend.

## The actual prompt sequence

These are my messages in order, with the original spelling. Each quote is a separate turn. The video groups related ideas together, so the colour choice and the replay clarification appear earlier in the edit. The short replies used context from the previous exchange. I kept the project private during development and later [published the game on GitHub Pages](https://ramonlinares.github.io/matchday-xi/).

### 1 · Give Codex the game and the priority

> Create a game of football (soccer). It should implement leagues and 'cup' style tournaments as well as friendly matches. The teams can be invented, same as the name of the players. It should be 3d style as seen from the TV cameras but eventually we should be able to change cameras. The important thing is that you create realistic sound effects using OpenAI Sound generator in Codex.

> add celebrations and cinematic camera to show those celebrations

> add some music to the titles

### 2 · Keep judging the close-up

> aren't there free and better human models to make the celebrations more realistic?

> ok, do that

> they look so bad, man...

> what about this? [https://www.fab.com/listings/49664d36-acb5-4187-b14c-19db96ec4859](https://www.fab.com/listings/49664d36-acb5-4187-b14c-19db96ec4859)

Codex asked about accepting Fab's download terms to evaluate this model. My answer for that download was “Yes, accept and evaluate the free model”. The subsequent change in direction was mine.

> I think they are too realistic for this game, can we go back to a more simplistic player? just make them cute, not creepy

### 3 · Describe what happens when you play

> meanwhile, some bugs and improvements for the game:
>
> - sometimes I see the goalkeeper looking at the wrong direction after stopping a kick
> - when I pass the ball it goes where the colleague is at that moment, not where it is going to be when the ball arrives
> - each player seems to have the same skills, wouldn't it be interesting that each player had different skills like speed, aim, stamina, pass accuracy, fantasy (to try different things like head kick, rabona, volley, scorpion, flying... whatever

> can we add slow motion replays of the goals from different camera angles? especially when they do one of those special kicks
>
> Also, I want to have a special button called 'fantasy' and they player will attempt one of their magic moves / kicks / passes  depending on the situation

> can we add bicycle kicks to the fantasy moves? especially when the player receives a high cross with his back to the goal

### 4 · Use the game to make the artwork

> also, now the background image of the game is a bit misleading, we should use real footage of the game, and ask our image generation to make it the background of an AAA game, and see how it goes

### 5 · Invite a second player and save the work

> I have a stadia controller that I now can use for games, I think it will be great to have it supported (and maybe others that might be more mainstream) also add a two players mode, I think this game could be great for friends playing together. I mean in the same room, not online multiplayer

> create a repository in github and publish it, private for now

> can we also have a mode where two players play on the same team against the computer? I think it would be great to play a league or a cup together

> push it

### 6 · Give the club a future

> can we make a mode, where we are also manager / sport director of a club and we start the season with X amount of credits/money and then we can hired players with that money but obviously better players cost more money so there are trade offs to be mande. Mid season (in league mode) we can sell / hire players. We can also select the team placement in the field like 4-4-2, 3-4-2-1... etc
>
> the progress of the game should be stored in local storage because this tipe of gameplay is more for the long term

### 7 · Give the game its own colours

> the color scheme of the game is very ChatGPT :D can you give me some other options so we can differentiate from other vibe coded games?

> I prefer sol

The palette name came from [this comparison](artifacts/Matchday-Colour-Options.png). In a fresh conversation, describe Sol as lagoon teal `#006b79`, sunshine yellow `#ffda46`, coral `#ff7045` and cream `#fff8df`. Keep club colours distinct.

### 8 · Give the replay a beginning

> the replay should include the pass if it's not too long, right now it's always just the last kick

> too long in time, i mean

> push it

### 9 · Give the title screen a life of its own

> make the main screen more dynamic, maybe after a while if there is no action, we show replays of great goals with some cool visual effects

## How to repeat the experiment in Codex

Start in an empty project with Codex, OpenAI Sound and image generation available. Send the first prompt. Play one match before asking for the next feature. A new run will make different choices. Use the existing builds below for exact footage.

**An extra prompt I'd use next time** — This is new advice, separate from the transcript.

> Use TypeScript, Three.js and Web Audio. Give me a self-contained offline HTML build, a controls guide and a test I can run. At each playable milestone, save a numbered copy of the HTML, a title screenshot and a short recording of the same goal. Keep the prompts, asset sources and credits alongside it. Make a local Git commit at each milestone. Keep the project private. Tell me what you actually tested.

| After this step | What to try before moving on |
| --- | --- |
| First build | Play a Friendly. Change cameras during a pass. Finish a Cup round and reload the League table. |
| Sound | With music down, compare a save, miss and goal. Check that the crowd stops on pause. |
| Players | Film the same club, shirt number and camera twice. Watch once with the sound off. |
| Passing | Send a cross in front of a moving player. Intercept the next one and check the queued shot cancels. |
| Fantasy | Use **Z** for a high cross. For a player attacking right, hold left and press **V** before it drops. Try again facing goal. |
| Local play | On one keyboard, try **WASD** and arrows. In Co-op, P1 can lob with **Z** while P2 queues Fantasy with **I**. |
| Manager | Use a fresh profile. Buy a player, change formation, finish a fixture, reload and compare the squad and credits. |
| Highlights | Wait 15 seconds at the focused home screen. Check that a tap returns to the menu without starting a match. |

### What the generators got

The [generation notes](docs/generation-notes.json) contain both saved image prompts, the two frame paths and the saved descriptions, durations and loop settings for every sound. The sound descriptions are useful recipes. We don't have a verified verbatim transcript of every Sound tool call.

**Sound example, from the saved strike description**

> Single isolated powerful soccer kick sound effect. Close pitch-side microphone, the sharp leathery crack and satisfyingly deep hollow pneumatic THUMP of one football boot hitting a fully inflated leather soccer ball hard, right at the start, then a short airy outdoor decay to silence. One impact only. Pristine dry foley, no other background sounds, no music.

Use 1.5 seconds for that strike. The two crowd beds run 24 and 28 seconds. The goal response runs nine seconds. The instrumental description calls for syncopated guitar, bass, drums, handclaps, strings, synth chords and brass at 120 BPM. Use the ten existing [game audio files](public/audio) to reproduce the actual mix. [Audio code](src/audio.ts) connects them to match events.

**Image example, from the saved cover prompt**

> Use image 1 (volley) as the action and character reference, and image 2 as the supporting reference for the same player's exact face, hair, proportions, jersey and boots.

Attach [volley](artifacts/cover-volley.png) first and [rabona](artifacts/cover-rabona.png) second. Paste the complete `cover.prompt` from the generation notes. The original prompt reserved the left 45% of a 16:9 image for the menu. The buttons and title are rendered by the game. Compare `earlierCover.prompt` to see why the first cover felt so different.

## How to get the old versions on screen

### Fastest route for the edit

Open the local HTML files in a browser with WebGL 2, preferably a fresh Chrome profile. The games work offline and the five files can sit side by side. Keep your regular career in your usual profile. The capture script below uses separate temporary profiles. Click a button once if the browser blocks audio.

| Build | What you can show | What survives |
| --- | --- | --- |
| [00 · Detailed player](artifacts/story/00-player-reconstruction.html) | The earlier cover, simpler match players, detailed close-ups and trophy ceremony | **Reconstruction** using the surviving pre-Git renderer, model and cover on the first Git gameplay code. |
| [01 · Versus](artifacts/story/01-versus.html) | Rounded players, previous blue and lime menu, local head-to-head Friendly | Exact HTML from `d0bd609`, the first commit. |
| [02 · Co-op](artifacts/story/02-coop.html) | Two people on one team in Friendly, League or Cup | Exact HTML from `d3da3a0`. |
| [03 · Sol](artifacts/story/03-sol.html) | Manager, the new colours and the assist in the goal replay | Exact HTML from `dde6688`. These three changes share a commit. |
| [04 · Highlights](artifacts/story/04-current.html) | The title reel, a contact zoom, speed lines and a celebration | A copy of the working build when this guide was made. Running the exporter again updates 04 to whatever is currently built. |

**What 00 can prove** — We recovered the old player mesh, kit, view and celebration code, plus the old cover. The simulation comes from 01, so 00 has later controls, skills and menus. Its replay is disabled because the earlier camera predates multi-angle replay. It uses separate save keys. Label footage made with 00 “Reconstructed early build”. There is no complete first-day prototype from before the model experiments in the available Git history. Use the original recordings below for historical claims.

### Choose the source for each shot

| Footage | Detailed | Rounded |
| --- | --- | --- |
| Original recorded match, goal and restart, 8.17 seconds with sound | [Early goal](artifacts/previous/goal-celebration.mp4) | [Later goal](artifacts/goal-celebration.mp4) |
| Original recorded cup lift, 5.33 seconds with sound | [Early trophy](artifacts/previous/trophy-lift.mp4) | [Later trophy](artifacts/trophy-lift.mp4) |
| Rotate, zoom and inspect the character offline | [Old studio](artifacts/previous/Player-Studio.html) | [New studio](artifacts/Player-Studio.html) |
| Freshly staged Parks celebration, 4.75 seconds, silent | [Reconstruction](artifacts/story/00-staged.mp4) | [Current game](artifacts/story/04-staged.mp4) |

The [finished split screen](artifacts/story/players-before-after.mp4) uses **the four original recordings**. Both goal clips cut to Parks in a red number 8 shirt. Take frames 54–168 inclusive at 24 fps and follow them with all 128 frames of each trophy lift. Use only one soundtrack for each pair. The resulting comparison runs 10.125 seconds at 1920 × 1080. The game footage keeps its original aspect ratio.

For a fresh take with no scripting, open each Player Studio in turn. In the [old viewer](artifacts/story/previous-studio.png), switch **Rest** to **Celebrate** or **Joy**. In the [current viewer](artifacts/story/new-studio.png), pick **Redwood FC → 8 Parks** and **Wave**. Drag to rotate and scroll to match the framing. On macOS, press **Shift–Command–5**, choose a recording area and start the animation. Leave two seconds at either end for the edit. The original MP4s already have game sound if your recorder captures only the picture.

### Export the actual Git builds without changing branches

From the repository root, with Git and Node installed, run the following. Use a checkout with the full history. A ZIP of the files alone doesn't have Git objects. The local production kit already contains the exported builds.

```sh
git log --reverse --oneline -- Matchday-XI.html
node scripts/story-versions.mjs
```

This writes 01–04 to `artifacts/story/` and checks each historical HTML file against its Git blob. The files include their own models, art and sounds. It doesn't switch branches or change your working copy of the game. To extract just one, use a fresh filename.

```sh
mkdir -p artifacts/story
git show d0bd609:Matchday-XI.html > artifacts/story/first-commit.html
```

To inspect or rebuild the historical **source**, create a separate worktree. Choose a new directory for each revision. Substitute `d3da3a0` or `dde6688` for another checkpoint.

```sh
git worktree add --detach ../Matchday-versus d0bd609
cd ../Matchday-versus
npm ci
npm run build
```

Open that directory's `Matchday-XI.html`. Use the direct Git export if byte-for-byte identity matters. Toolchain changes can affect rebuilt bundles.

### Recreate 00 from the local archive

This step requires a checkout with the first commit **and** the local files below. The public repository excludes these retired inputs. The prepared HTML and original recordings in the private production kit can be used without rebuilding anything.

- `artifacts/previous/view.ts`, `kit.ts` and `celebration.ts` in the same folder
- `src/model.ts` and `src/footballer.glb`
- `.assets/title/previous-cover.png`
- [Retired player credits](docs/previous-player-credits.txt)

Run these commands from the original project root. Install dependencies once if needed. The reconstruction script stages the first commit under `.assets/story-reconstruction/`, overlays the archived files there and bundles the result offline. It leaves the current game's source and HTML alone.

On a different machine, copy the local inputs above and [the exporter](scripts/story-versions.mjs) from the kit into the same relative paths in a full checkout. The hidden `.assets` folder contains the original artwork. The prebuilt 00 is the easiest option if you only want to play or record it.

```sh
npm ci
node scripts/story-versions.mjs --reconstruct
```

For the earlier Blender, MakeHuman, kit fitting and motion-retargeting workflow, see [the model build notes](docs/players.md#regenerate-the-player). Rebuilding the mesh alone doesn't recover a missing revision of the entire game.

### Record a matched take automatically

With dependencies installed and Chrome available, these commands use Playwright to open the exported HTML files offline. The `--film` option and comparison edit also need FFmpeg with H.264 support. Run from the project root. Copy any takes you want to keep before repeating the same command, since matching output names are reused.

```sh
node scripts/story-capture.mjs
node scripts/story-capture.mjs 00 04 --film
node scripts/story-comparison.mjs
```

1. **Stills** — The first command captures the title, setup, match, goal and trophy for each exported build. Look in `artifacts/story/` for files such as `00-goal.png` and `04-goal.png`.
2. **Fresh video** — The second command fires the normal goal event for Parks in both versions and advances the game one frame at a time. It exports two silent 1600 × 900 videos at 24 fps. These are staged camera comparisons. It skips the randomness of waiting for the same player to score twice. With only Git builds, try `node scripts/story-capture.mjs 01 03 --film`.
3. **Original footage** — The third command uses the four archived MP4s in the table, independently of the staged video. It produces `players-before-after.mp4` and `comparison.png`. Keep those old MP4s backed up before regenerating any other celebration videos.

For the overhead kick, these project scripts drive the game through a controlled cross, capture the angles and mix the original sound effects back in. Omit `--bicycle` from **both** commands for the scorpion kick.

```sh
node scripts/replay-check.mjs --bicycle --frames
sh scripts/replay-film.sh --bicycle
```

To record the reel in real time, open 04 and press **H**, click **Highlights** or use **View** on a mapped gamepad. Autoplay needs a focused title screen, 15 seconds of inactivity and reduced motion off. For a personal opening, score a special goal, return to the menu and start the reel without reloading. The latest qualifying goal lives only in that session. Career saves stay separate.

### Verify the current game

```sh
npm run build
npm test
```

The current build passed **49 tests**. The browser suite starts and stops a preview on `127.0.0.1:4188`. The [development log](progress.md) records the changes and earlier test counts. The [controls guide](README.md) covers each mode. The game, archived releases and capture scripts run locally.

## Credits for the video description

> Matchday XI was built through OpenAI Codex with TypeScript, Three.js and Web Audio. OpenAI Sound generated the instrumental theme and nine match recordings. OpenAI ImageGen created the cover art using game replay frames. The final footballers are original procedural models.
>
> The earlier player shown in the comparison used the shirt, shorts, boots and texture from [Low Poly Soccer Player by PropShop](https://www.fab.com/listings/49664d36-acb5-4187-b14c-19db96ec4859), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The kit was separated, resized, refitted, rigged and recoloured. PropShop does not endorse this game.
>
> The earlier body and facial assets came from MakeHuman Community and MPFB under CC0. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. Carnegie Mellon University Graphics Lab. MotionBuilder BVH conversion by Bruce Hahne. Clips 09_01, 79_69, 80_43 and 142_09 were trimmed, retargeted and combined with custom animation. [Motion archive](https://github.com/una-dinosauria/cmu-mocap)

Keep the [full credits](docs/previous-player-credits.txt) alongside footage of the retired model. Crop private account details out of screen recordings. The archived footage and retired models linked in this guide are in the private production kit.
