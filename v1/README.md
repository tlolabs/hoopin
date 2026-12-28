# Hoopin’

Open [dist/index.html](dist/index.html) in a modern browser. This file includes the whole game, the crowd recording, the three font files and their licenses. It works offline. Opening either the top-level [index.html](index.html) or `src/index.html` directly takes you to the same built game. For offline play on another device, copy just `dist/index.html`.

All cards and rewards are built in. If your device blocks audio, you can keep playing without sound.

## Hosting and sharing

Run `npm run package:dreamhost` with the `zip` command installed. Extract [Hoopin-DreamHost.zip](Hoopin-DreamHost.zip) into the web root for [hoopin.tlolabs.com](https://hoopin.tlolabs.com/). Keep `index.html`, `hoopin-share.jpg` and `apple-touch-icon.png` together at the root. Share the site URL in Messages to show the game card.

The 1200 × 630 preview and 180 × 180 icon use the game's own artwork. To refresh them after changing the artwork, run `node scripts/share-art.js` before packaging. The build copies the images from `src/` into `dist/`.

## Play on one device

A fresh game opens Player Select with a randomized appearance for each player. Choose **2–10 players**. Leave **Teams** off for an individual race, pick **1** to play together, or choose **2–5** teams to compete. Each team needs at least two players, so five teams require ten players.

Tap a portrait under **Your lineup** to edit that player's name and appearance. Pick a boy or girl, skin tone, hairstyle, hair color, uniform color, shoe style and shoe color. Teams start evenly distributed in turn order. To move a player to a different team, select their portrait and tap the team number. You can swap two players by moving each one in turn. Select **Start game** when everyone is ready.

Matches and appearances resume automatically when your browser allows local storage. If another tab updates the saved game, this tab pauses. Choose **Reload game** to continue from the latest save.

To return to Player Select, click the player count below the scoreboard or the people icon on a phone. You can also click any player's portrait or name on the scoreboard to open that player's setup. **Cancel** keeps your current match intact. **Play again** brings your lineup back to Player Select before a rematch.

1. Roll and tap one highlighted space at a time. On a touchscreen you can also swipe anywhere on the court to move one step in any of eight directions. You can turn or backtrack. Other players block their spaces, including the five shooting spots. Waiting players stay off court at Start. Finishers leave the court. If there is no legal step, movement stops.
2. Stop early on any blue **3PT** space with **Shoot now**, or use the entire roll. An unlocked Finish stops you automatically.
3. Only your final space counts. Resolve red penalties and orange challenges on screen. Yellow gives you **1 Heat** automatically. A yellow square with a small twinkle gives you a **Golden Square** card instead.
4. To win an individual race, earn both red and orange credits, make four threes, satisfy any extra goals from penalties and cross Finish.

**Everyone shares the court.** After a player lands on yellow, orange or red, the square turns gray for the rest of the match. Anyone can still walk through it or stop there, but it gives no more cards or Heat. The five shooting spots always stay active.

The court starts with **one red and two orange squares per player**. For example, four players get four reds and eight oranges, even in teams. The layout stays fixed as players finish. Once every square of a color is spent, landing on that color can still earn a missing credit without drawing another card.

## Shooting

The left corner, left wing, top of the key, right wing and right corner each have their own view. The outer lanes let players move around the three-point arc. Challenges can also send you to the free-throw line or half court. Challenge shots leave your piece in place and only count toward your goal when the card says so.

Adjust **Arc**, then pull down from the ball for power. Pull sideways to aim in the opposite direction. Release to shoot or drag back to the ball to cancel. A bank shot hits the backboard, while a swish clears both the backboard and rim.

You get two regular attempts per turn. If you start your next turn on a 3PT spot with shooting goals left, shoot there again or tap **Move instead** before your first attempt to roll and find a better angle. You can stop and shoot at another 3PT spot along the way.

## Heat Meter and Golden Squares

Each player can hold up to **five flames**. Tap the **Heat Meter** beside Power-ups and pick a reward. The extra moves apply immediately if you're moving, or on your next roll otherwise. The other rewards go into **Power-ups**.

| Heat | Reward |
| --- | --- |
| 1 | +2 moves |
| 2 | Saved Reroll |
| 3 | Offensive Rebound |
| 4 | Red Penalty Shield. You can also spend 4 Heat directly on a red card to block it. |
| 5 | MVP Wild Card |

Each match starts with **three Golden Squares** shared by all players. These twinkling yellow spaces stay in the same positions across rounds. The first player to land on each one draws a random golden card, then the square stays gray. No new Golden Squares appear until the next game.

**On Fire** takes effect immediately. The other five cards stay in **Power-ups** until you use them.

| Golden card | What it does |
| --- | --- |
| Golden Touch | Activate before a regular shot. Your next made three counts as two baskets toward your goal. The power stays active through misses. Pressure Cooker still requires two makes in a row. |
| Courtside Pass | Instead of rolling, choose another 3PT spot and shoot. If someone is there, swap places with them. |
| Clean Slate | Clear all your active red penalties, including doubled goals. Lost credits and baskets stay lost. |
| On Fire | Fill your Heat Meter to five flames. |
| Perfect Play | Instead of rolling, choose how many steps to take, from 1 to 12. Any pending movement bonus waits for your next roll. |
| Golden Ticket | Choose one missing red or orange credit without drawing a card. It also counts toward a doubled goal. |

Courtside Pass and Perfect Play are unavailable during Foul Trouble or Turnover.

## Cards and power-ups

Open **? → How to play** for the complete card guide. The game saves each player's Heat and powers, the spent squares and Golden Square locations, your card draw, challenge choices, shots and bonuses with the match.

When you resume a game from the version that moved Golden Squares, the game keeps the remaining twinkles in their saved locations. It counts held golden cards, active Golden Touch and a pending On Fire draw toward the three-card limit. Older saves have no record of powers already used, so only a new game guarantees exactly three Golden Squares from the start.

- **21 red penalties** can change movement, shots or goals. Ankle Breaker passes movement decisions to the next opponent, or a teammate in one-team play. Turnover gives them a bonus move. Flagrant Foul draws two different penalties. Incompatible restrictions run in sequence.
- **40 orange challenges** include dice games, shooting drills, private choices and group competitions. Follow the named player's prompts and pass the device when asked. When only one player remains, a challenge requiring a partner awards a saved reroll instead.
- **Knockout** ends with a random draw among the remaining players after three straight rounds without an elimination. Each elimination resets the count. The winner earns a shield and four extra moves.
- **Retracing** follows your actual steps across turns. It stops before another player's space or when your trail runs out. Forced moves never trigger another draw. Returning to Start by penalty, teleporting and swapping positions start a fresh trail. A swap exchanges the two positions simultaneously.
- **Movement bonuses and losses** apply to your next movement roll, with a minimum of one step. Shot-only turns preserve them.

Open the lightning button next to your turn to inspect your powers and active penalties.

| Power | When to use it |
| --- | --- |
| Red Penalty Shield | After seeing a red card, block its effect and keep the landing credit. |
| Saved Reroll | Before moving, roll again and accept the new dice. |
| Change a Die | Before moving, choose a die and set its face. |
| Early Stop | After at least one step, finish the move and resolve that space. |
| Move Bank | Stop early and carry unused steps into your next movement roll. |
| Offensive Rebound | After two regular attempts, take a third shot if you still have shooting goals. |
| MVP Wild Card | Exchange it for a shield, reroll, Early Stop, Offensive Rebound or Move Bank. |

## Pass-and-play Privacy Mode

Privacy Mode starts automatically on four orange challenges. Choose a partner or opponent in public when the card asks for one. The full-screen handoff shows the next player's name, avatar, jersey number and team.

1. Pass the device to that player. Everyone else looks away. Tap **I’m Ready** when only you can see the screen.
2. Tap a choice to highlight it. You can change it until you tap **Lock In**. The choice disappears immediately and the next player gets a fresh handoff.
3. At **Ready to Reveal**, gather around and tap **Reveal Results**. Check each player’s choice and reward or penalty, then tap **Continue** to start the next round or finish the turn.

| Card | When to reveal |
| --- | --- |
| #13 Silence the Crowd | Every other unfinished player predicts Make or Miss. Pass back to the shooter for a public three. Reveal predictions after the shot. |
| #21 Lockdown Defense | The attacker picks a drive, then the defender picks a lane. Reveal each round and play to two points. |
| #24 Hero Ball | Both players choose Pass or Shoot before either choice is shown. |
| #37 No-Look Pass | Both players choose Left, Center or Right without talking. After a miss, reveal the lanes and make fresh picks for the second attempt. |

Switching apps, leaving the tab or reloading during a pick returns you to the handoff and clears the unlocked pick. Locked choices and revealed results resume with the match when local storage is available. This protects against accidental viewing during a handoff. Anyone who inspects the browser’s saved data can read the match, including locked choices.

Normal play stays public, including positions, goals, powers, penalties, dice, movement and shooting. The usual game shortcuts pause during handoffs, private picks and reveals. Use **Tab** and **Enter** or **Space** to operate the buttons.

## Winning as a team

**Everyone on the team** must meet their own color, shooting and additional goals. Players can cross Finish as soon as they meet their own goals. Once they cross, they sit out and the game skips their turns.

**Two teammates** must reach Finish. If two have already crossed, the team wins as soon as the last teammate completes their goals. A final card still needs to be resolved. If the same card qualifies two teams, the team taking the turn wins. Tap the trophy on the scoreboard for each player's colors, made shots and finish status. Team badges match the bases under the players on the court, so everyone can choose their own uniform.

## Controls

**Easy mode** starts off. Switch it on in Player Select or under **? → How to play** during a match to show the full trajectory and turn the guide green for a shot that will go in. The setting applies to all players and is saved with the match. Ice the Shooter temporarily disables all aiming guides.

Use the camera button for a higher view or the palette to change the arena. The question mark opens the rules.

| Keyboard | Action |
| --- | --- |
| Space | Roll, stop at 3PT, start aiming, release a shot or end a completed turn |
| Arrow keys | Move one tile |
| Q / E / Z / C | Move diagonally up-left / up-right / down-left / down-right |
| Left / right while aiming | Decrease / increase power |
| Up / down while aiming | Raise / lower launch angle |
| A / D while aiming | Steer left / right |
| Escape | Cancel a shot before release |

## Development

Use Node.js 22.22.2 or a compatible newer release. Run `npm ci` after checkout. Use `npm run dev` for the local development server, which serves `src/index.html`. Run `npm run build` to generate the standalone file before using the shortcut. Run `npm test` to rebuild and run the rules, physics, projection, native canvas and in-memory DOM checks.

The 11 × 13 layout lives in `src/board.js`. The far baseline is row zero. Movement and turn order live in `src/game.js`, with exclusive positions and trail rewinds in `src/occupancy.js`. See `src/effects.js` for red cards and goals, `src/orange.js` for challenges and `src/rewards.js` for Heat rewards and Golden Squares. The shot preview and release share the same simulation in `src/shot.js`. Older matches migrate to the wider court through `src/saves.js`. If a saved game had stacked pieces, the active player keeps their position and others move to nearby open spaces.

For new private challenges, use the `secret` and `reveal` generators in `src/orange.js`. The response log holds locked picks and explicit reveal and continue actions. Only the final reveal applies effects. The handoff and editable selection live in `src/privacy.js` and `src/privacy.css`. Tests cover rule outcomes and saved prompts in `test/privacy.test.js` and exercise the built game in memory in `test/offline.test.js`.
