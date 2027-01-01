# Matchday XI

**[Play Matchday XI in your browser](https://ramonlinares.github.io/matchday-xi/)**

Your saves stay in the browser you use to play. The online and downloaded versions have separate saves.

Download [Matchday-XI.html](Matchday-XI.html) using GitHub’s **Download raw file** button or open the file from a local checkout. Use a browser with WebGL 2 and audio enabled. The file contains the game, artwork, fonts and sounds. It works offline. On a phone, landscape gives a wider view.

The original 52-second theme loops on the title screen, during team selection and in the competition menus. If the browser blocks autoplay, click **Play music** or interact with the menu. Use **Stop music** to switch it off or adjust **Music** in Settings. **Stadium sound** previews the crowd on its own. At kickoff the theme fades out as the crowd fades in.

Choose **Highlights**, press **H** or use **View** on a mapped gamepad to watch the title reel. It also starts after 15 seconds on the focused, idle title screen unless reduced motion is enabled. Five staged goals show the assist, slow-motion strike and celebration. Your latest special goal from this session plays first when available. Tap, click, press a key or use a controller to return to the menu. A reload clears the personal clip.

See [the making of Matchday XI](story.md) for the original prompts, video shot list and instructions for exporting old versions. The historical recordings and retired player files live in the local production kit.

## Play

- **Friendly** lets you choose both clubs, play against the computer or a friend on the same screen, and replay the matchup.
- **League** has eight clubs playing seven rounds. A win is worth three points, a draw one. Goal difference, then goals scored, then listed club order break ties.
- **Cup** starts in the quarter-finals. A draw goes to a five-kick shootout with sudden death if still level. Choose where to shoot and where to dive. After elimination, the remaining fixtures are simulated.
- **Manager** lets you run a club over multiple league seasons. Choose your club, transfer budget, match length and difficulty, then play solo, play together or simulate each match.

## Manager career

Choose **Manager → Start career**. Start with **35, 60 or 100 credits**, eleven starters and four reserves. Your Manager save is separate from the regular League and Cup. Choose Manager again to resume it.

- **Team** shows the starting XI, reserves and next fixture. Choose 4-3-3, 4-4-2, 3-4-2-1, 4-2-3-1, 3-5-2 or 5-3-2. The formation controls kickoff positioning and off-ball runs. Changing formation picks a new XI. Select any two players to swap them, or use **Auto pick**. An outfield player outside their natural group loses 7 points on each skill in matches. A goalkeeper can only swap with another goalkeeper.
- **Transfers** opens before match 1 and again before match 4. Four more players enter the market at midseason. Filter prospects by position, compare their five skills and review the effect on the lineup and balance before confirming. Overall rating (OVR) weights skills by position. Higher ratings cost more. Sales earn 70% of the fee, rounded down. Keep one goalkeeper and ten outfield players, with a maximum squad of 22.
- **League** shows standings and all seven of your fixtures. Wins earn 3 credits, draws 2 and losses 1. Simulations use the starting XI's effective rating, opposing squad strength, difficulty and chance. A simulated result counts exactly like a played match.
- **Records** keeps season finishes, winners, prize money and transfer history. To replace this career, choose **New career**, set up a club and confirm replacement. A completed season pays 2 to 16 credits based on finishing position. The next season adds another 20 credits, refreshes the market and keeps the club, squad, tactics and remaining balance.

On a controller, use LB / RB to move between the four club screens. Use the D-pad to focus the formation selector, then left or right to adjust.

The browser stores the career in local storage under `mx-Manager` after decisions and completed fixtures. Leaving a live match returns to the previous fixture checkpoint. Use the same browser profile and game address or offline file path. Clearing site data removes the save. If the browser blocks storage or runs out of space, the club screen shows a warning.

## Two players on one screen

Choose **2P Co-op** in Friendly, League, Cup or Manager to play on the same team against the computer. You can also switch between **1 player** and **2P Co-op** on the standings or fixtures screen before a match. League and Cup each remember their own selection and results. Choose **Play together** to continue a shared competition.

Both partners attack right. Player 1 has a lime marker and Player 2 has a cyan one. Each controls a different footballer with a separate energy bar. Let go of the stick or movement keys and press **Pass** or **Lob** to find your partner. Aim to pick another teammate. The passer then takes control of the new receiver, leaving the partner free to continue a run. Use **Switch player** to change footballers without taking your partner's player.

In a Cup shootout, P1 shoots first and P2 makes the first dive. Swap roles for each subsequent pair of kicks. The banner shows whose turn it is and which controls to use.

Choose **Friendly → 2P Versus** to face each other. In Versus, Player 1 attacks right and Player 2 attacks left. Both local modes share the same camera.

- With one controller, Player 1 uses the controller and Player 2 gets the full keyboard.
- With two controllers, press a button on each while the game is in focus. Check the assignments under the team badges.
- With one keyboard, use the split controls below. If a keyboard misses simultaneous presses, try a controller for one side.

Use **Swap controls** before kickoff or in the pause menu to change sides. The match pauses if a controller disconnects. Reconnect it or use the keyboard, check the assignments and choose **Resume**. All modes work offline.

![Two-player Friendly with lime and cyan markers](docs/local-play.png)

## Controls

Connect a Stadia, Xbox, PlayStation or other standard gamepad to your device. Focus the game and press a button to make the controller visible. If your browser blocks sound, click inside the game once.

Use the left stick or D-pad to navigate, the bottom face button to select and the right face button to go back. In setup, press left or right to cycle between solo, Versus (Friendly only) and Co-op. Use the shoulder buttons to change your club, or navigate to either club and press left or right. Press Menu to kick off. The in-game **Controls** panel shows the current assignments.

| Action | Stadia / Xbox | PlayStation | Solo or P1 keys | P2 split keys |
| --- | --- | --- | --- | --- |
| Move and aim | Left stick or D-pad | Left stick or D-pad | WASD | Arrows |
| Sprint | RT or RB | R2 or R1 | Left Shift | L or Right Shift |
| Pass or switch defender | A | × | X | J |
| Shoot or tackle | B | ○ | Space | K |
| Lob or cross | X | □ | Z | U |
| Fantasy | Y | △ | V | I |
| Switch defender | LB | L1 | Q | O |
| Change camera or replay angle | View / Select | Create / Share | C | C |
| Watch or restart a replay | X | □ | R | R |
| Skip celebration and replay | A or B | × or ○ | Space | Enter |
| Pause | Menu | Options | Esc or P | P |

With the full keyboard you can also move with the arrows and tackle with **E**. **M** toggles sound and **F** toggles fullscreen. In a shootout, hold left, centre or right and press the bottom face button. On a shared keyboard, P1 uses A, Space or D and P2 uses the left arrow, K or the right arrow. The full keyboard supports the arrows or A and D, with Space for centre.

Aim passes toward teammates. Press Shoot while receiving a pass to finish first time. Aim shots with up or down to pick a corner, or leave vertical input neutral for assisted aim. Teammates and keepers are computer-controlled. Keepers clear automatically.

On touchscreens use the left stick and right action buttons. The camera button switches between Broadcast, Wide, Pitchside and Tactical. The gear menu has separate volume controls for music, crowd and effects.

An entire match takes one, two or four minutes of live play. There is no half-time break. Restarts are automatic. This is arcade football with simplified contact and no offside, fouls or mid-match substitutions. Browser storage retains a separate league and cup after each fixture. Use the same browser and file path to return to them. Private browsing and some local-file policies can limit persistence.

## Passing and player skills

Open **Squad** beneath a club on the setup screen, from the competition hub or while paused. The 88 original players keep their ratings across modes and seasons. In Manager, the paused squad list shows the current starting XI with any positional penalties applied. The five attributes are scored out of 99.

| Rating | Effect |
| --- | --- |
| Speed | Sets running pace for you, teammates and opponents. |
| Aim | Controls how tightly shots cluster around the chosen target. |
| Stamina | Determines how long you can sprint and how quickly energy returns. The bar under the selected player's name shows current energy. Jog or rest to recover. Fatigue affects pace, passes and shots. |
| Passing | Controls the spread of a pass. Errors carry farther on long diagonals. |
| Fantasy | Increases the chance of an acrobatic finish on a normal shot. More skilful players attempt tricks with better accuracy and use less energy on the ball. |

Aim towards a teammate and use **X** for a pass or **Z** for a lob. On touchscreens tap **Pass** or **Lob**. The passer leads a moving teammate and the receiver follows the run automatically. The receiver can still be beaten to the ball. **Q** or **Switch** cancels the assisted run. A keeper faces upfield after a catch and clears automatically.

Press **Space** or tap **Shoot** before the pass arrives to finish first time. Aim up or down as you press. A short chip can set up a volley or flying header. Longer crosses suit headers. Try a high pass back from the goal line for a scorpion kick or a low square ball for a rabona. The move depends on the ball's height and direction and the player's Fantasy rating. Try Silva on Azure Falcons for pace and flair.

### Fantasy

Press **V** or tap **Fantasy**. The second line of the button shows what your player will try. Aim as you press. A defender can still intercept the ball.

| Situation | What to try |
| --- | --- |
| Space in midfield | Aim at a teammate for a no-look pass. |
| A nearby marker | Steer to either side to spin away with a roulette. |
| On the wing near goal | Send a rabona cross into the box. |
| In a central shooting position | Flick the ball up for a volley. From close range or an angle, try a rabona. |
| A pass is on its way | Queue a heel flick in midfield or a first-time finish near goal. The height and angle of the incoming ball determine the finish. |

For a **bicycle kick**, send a high cross into the box with **Z** or **Lob**. When the receiver has their back to goal, tap **Fantasy** or press **V** while the ball is in the air. To turn the receiver yourself, hold toward your own goal as you press Fantasy. In Co-op both players hold left. In Versus, Player 1 holds left and Player 2 holds right. Aim up or down for a corner. A low delivery can lead to a volley or a rabona instead.

For a **scorpion kick**, go wide past the intended scorer. Tap **Fantasy** to cross back towards them. Tap **Fantasy** again while the receiver faces goal, then watch the high cutback drop behind them.

Use the motion list in [Player Studio](artifacts/Player-Studio.html) to preview each finish with any player.

## Celebrations and replays

After a goal, a pitchside camera follows the scorer and two teammates. Goals cycle through a knee slide, a jumping fist pump and an arms-out run with a hand to the ear.

The replay starts automatically after the celebration. If a teammate played the final pass within three seconds of the shot, **Build-up** follows the pass at 0.8× and shows both players’ names. The cutoff uses seconds of live play, so even a long cross can make the replay. A turnover breaks the sequence.

Special finishes get a **Skill cam** close-up at 0.2×. **Chase cam** follows the shot at half speed and **Goal line** shows the finish at 0.4×. During a shootout, tap **Replay** on the goal banner to watch a successful penalty.

Press **R** or tap **Replay** to jump straight to the first angle or watch again. **C** or the camera name switches to the next angle. Press **Space**, **Enter** or **Skip** to return to play. The clock stays stopped and your chosen match camera returns after the replay.

Shootout winners celebrate the deciding kick. Win the league or play the cup final to see the captain toss and catch the trophy.

The little footballers have the same hair, kit, boots and squad number in every camera. Open [Player Studio](artifacts/Player-Studio.html) to rotate your favourite player, see their celebration or browse all eight clubs. See [player design notes](docs/players.md) for details.

## Development

GitHub Pages serves the standalone game. After a game change, run `npm run build` and commit the updated `Matchday-XI.html`. The [Pages workflow](.github/workflows/pages.yml) publishes it as `index.html` when pushed to `main`.

Use Node.js with npm. Run `npm ci`, then `npm run dev` for the development server on 127.0.0.1 port 5188. The production build command `npm run build` type-checks and creates the static site in `dist/` plus the standalone HTML file in the project root. `npm run preview` serves the production build on 127.0.0.1 port 4188.

Controller input follows the [W3C standard layout](https://www.w3.org/TR/2025/WD-gamepad-20250612/#remapping). The Stadia fallback uses the raw layouts in Chromium’s [macOS](https://chromium.googlesource.com/chromium/src/+/main/device/gamepad/gamepad_standard_mappings_mac.mm), [Windows](https://chromium.googlesource.com/chromium/src/+/main/device/gamepad/gamepad_standard_mappings_win.cc) and [Linux](https://chromium.googlesource.com/chromium/src/+/main/device/gamepad/gamepad_standard_mappings_linux.cc) mappings. The [local multiplayer tests](tests/local.spec.ts) simulate controller input, including hot plugging and reconnecting.

After building, `npm test` runs the match and competition checks and Playwright in installed Google Chrome. The test runner can start the loopback preview automatically. With the preview running, `npm run inspect:canvas` and `npm run inspect:canvas -- --mobile` capture the rendered match. `node scripts/check.mjs file` exercises the offline build. Test-only state and time controls require the qa query parameter.

Run `node scripts/celebration-check.mjs` after building to exercise the camera changes, match clock, pause, skip and cup trophy lift in the offline game.

Run `node scripts/replay-check.mjs` to play a controlled cross into a scorpion kick with the keyboard and check all four replay views. Add `--frames` and then run `sh scripts/replay-film.sh` with FFmpeg to rebuild the video and its soundtrack from the match recordings.

For the bicycle kick clip, run `node scripts/replay-check.mjs --bicycle --frames` followed by `sh scripts/replay-film.sh --bicycle`. This uses the same cross and holds left as the receiver queues Fantasy.

The game uses TypeScript, Three.js and Web Audio. OpenAI Sound generated the instrumental theme and all nine match recordings. Their local MP3 edits in `public/audio` are ready to use. The optional `scripts/sound.py` preparation script requires the original private masters and ffmpeg. Third-party notices ship with the standalone file and in the built site.
