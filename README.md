# Hoopin’ v2.1

[Play offline](dist/index.html) · [Open the Godot project](godot/project.godot) · [Godot source ZIP](Hoopin-v2-Godot.zip) · [DreamHost ZIP](Hoopin-DreamHost.zip)

Hoopin’ is a pass-and-play basketball race for 2–10 players, with a solo shootaround. The game runs in Godot 4.8. The court, players, ball, basket and cheering stands share a 3D arena.

## Take a shot

Choose **Shootaround** on Player Select. At the top of the key, try a direct shot with **Aim 0°** and **Arc 52°**. Hold **Space**, the shoot button or the court. Release when the marker reaches the green band. You can also tap once to start and again to shoot. If you miss the window, let the meter come back.

![Adjustable aim and arc with the strength meter in Standard](previews/standard.png)

**Standard** is the default for new players. Choose **Direct** to shoot at the rim or **Bank** to use the backboard. Adjust **Aim** left or right and **Arc** up or down. Tap the controls, drag their numbers or use the arrow keys. On the wings and corners, you start facing between the two targets. Try the left wing at 0° for Direct, then aim 4° left for Bank.

The dots show the path at target strength. Orange means to adjust your aim or arc first. The target percentage changes with distance, arc and the selected shot. When lined up, the green band covers 13% of the bar, about 0.17 seconds per pass. A second attempt from the same spot keeps your adjustments. Use **Q** and **E** or the buttons beside the spot name to move around in practice.

**Easy** keeps v2’s automatic aim and arc. Its slower meter has a green band from 38% to 82%, about 0.63 to 1.35 seconds on the first pass. Toggle **Easy Mode** on Player Select or change **Shooting** in **? → How to play**. Existing shot-assist preferences carry over.

[Phone controls](previews/aim.png) · [Easy release](previews/release.png) · [Easy two-tap cue](previews/phone.png) · [Ball in flight](previews/flight.png) · [Direct shot](previews/swish.png) · [Corner bank](previews/bank.png)

Ice the Shooter hides the guides. Reduced motion keeps the camera steady during flight. The same 3D simulation drives the preview and the actual throw, including gravity, glass, rim, net and floor contacts. Baskets count on the downward crossing. Cards can change the credit awarded.

## Choose your player

Each selection has six hairstyles. [**Boy**](previews/locker-boy.png) offers curls, fade, swoop, flat top, mohawk and twists. **Girl** offers braids, puffs, ponytail, bob, high bun and waves. Switching keeps the selected slot and hair color. The same styles appear on the board and on the 3D shooter. Older saves with a hairstyle outside the chosen set switch to the matching slot.

![Player Select with the six hairstyle choices for the selected player](previews/locker.png)

## Play a match

1. Pick a lineup and tap a portrait to change the name, appearance, uniform or team. Leave teams off to race individually, choose one team to play together or compete in 2–5 teams with at least two people on each.
2. Roll **one die** for 1–6 steps. Tap highlighted neighbors, turn, move diagonally or backtrack. Occupied spaces block movement. You can end movement early on a blue **3PT** space.
3. On a regular shooting turn you get up to two shots. If you still need threes on your next turn, shoot from there again or choose **Move instead** before your first attempt. Challenge shots only count toward your goals when the card says so.
4. Earn one red and one orange credit, make four threes, clear any extra goals and reach Finish. In team play each member must meet their own goals and two teammates must reach Finish.

![Players on the shared 3D board](previews/board.png)

Bonuses add steps. Foul Trouble uses two dice for doubles. On a Turnover, roll two dice for another player. Three-Second Violation uses the lowest of three dice. Perfect Play still lets you choose 1–12 steps. Sprained Ankle takes one step off each normal roll, with a minimum of one step. A roll already in progress in an older save keeps its original value.

Only the last space of a move awards a card or Heat. Used red, orange and yellow tiles turn gray for everyone. If a color runs out, its spent spaces can still award a missing credit. The five shooting spots stay active.

| Space | Effect |
| --- | --- |
| Yellow | Collect one Heat, up to five. Spend 1 for two moves, 2 for a reroll, 3 for a rebound, 4 for a shield or 5 for an MVP Wild Card. |
| Yellow with a star | Draw one of six Golden Square rewards. Each game has three shared stars. |
| Red | Draw one of 21 penalties. A shield can block the penalty while keeping the landing credit. |
| Orange | Follow one of 40 challenges. Some use the free-throw line or half court. |

Open **?** to browse every card, the lightning button for powers and penalties, and the trophy for progress. Use the camera and palette controls to change the board view or switch between Classic, Neon and Sunset.

For a private choice, hand the device to the named player. That player taps **I’m ready**, selects a choice and locks it in. Reveal the results together. Switching away clears an unlocked pick. Locked choices are stored in the local save and can be read by someone inspecting that data.

## Controls

| Input | Action |
| --- | --- |
| Tap a lit tile or swipe | Move one step |
| Left / Right or A / D | Adjust aim in Standard |
| Down / Up or S / W | Lower or raise the arc in Standard |
| R | Reset the spot’s starting aim and arc |
| Q / E | Change practice spots in either mode. Left and right also work in Easy |
| Arrow keys on the board | Move one step |
| Q / E / Z / C on the board | Move diagonally up-left / up-right / down-left / down-right |
| Space or Enter | Roll, stop to shoot, charge and release, or end a completed turn |
| B | Switch between Direct and Bank |
| Esc | Cancel a charge, leave practice or dismiss an optional panel |
| Tab, then Enter or Space | Activate a focused control |

## Files and saves

- **Offline** — Open [dist/index.html](dist/index.html) in a modern browser with JavaScript, WebGL 2, WebAssembly and gzip support through `DecompressionStream`. Copy just that file for offline play. The [top-level shortcut](index.html) and [src shortcut](src/index.html) lead to the same release.
- **Web hosting** — Extract [Hoopin-DreamHost.zip](Hoopin-DreamHost.zip) at the site root. Keep all files together, including the two compressed game files. The single-threaded export needs no cross-origin isolation headers. [Sharing metadata](web/head.html) targets `https://hoopin.tlolabs.com/`. Update it before packaging for a different domain. No deployment is part of the build.
- **Saves** — When local storage is available, the web release resumes `hoopin-match-v2`. With no v2 save it can read a compatible version 5 game from `hoopin-match-v1` on the same origin. It leaves that key untouched. If another tab advances the game, reload the latest turn when prompted. Local files and hosted pages may have separate storage. The native project uses `user://hoopin-v2.json`.
- **Godot** — Import [godot/project.godot](godot/project.godot) and press **F5**. The [standalone source archive](Hoopin-v2-Godot.zip) contains the project and its assets. See [the project guide](godot/README.md) for Godot-only checks.
- **Original** — [v1](v1/) preserves the previous implementation, rules, assets and packaged game.

## Build and verify

Use Node.js 22 or newer, Godot 4.8 Standard with the matching Web release template, and the `zip` and `unzip` commands. Set `GODOT` to the editor executable or put `godot` on the path. The scripts also recognize the local tools folder and the standard macOS application path.

| Command | Result |
| --- | --- |
| `npm ci` | Install the locked art and test dependencies |
| `npm run art` | Optionally regenerate the game textures, fonts, wordmark, icons and sharing card |
| `npm run build` | Import the Godot project and write the offline and hosted releases |
| `npm start` | Serve the built site on `127.0.0.1` at port 5173, or the port set in `PORT` |
| `npm run dev` | Build and serve locally |
| `npm run package` or `npm run package:dreamhost` | Rebuild both releases and both ZIPs |
| `npm test` | Repackage and run the headless game, rules, physics, saves, framing, input, WebAssembly and archive checks |

The game itself lives in [godot/](godot/). The [web adapter](web/bridge.js) handles local storage and compressed assets. [Build scripts](scripts/) assemble the two distributions and bake the original character style into the game. The [comparison suite](test/oracle.js) exercises v1 challenge decisions against the Godot implementation. The standalone project needs neither the old game nor Node.js to run.

The [favicon](assets/favicon.svg) and [1200 × 630 share card](web/hoopin-share.jpg) use the v2 artwork. The [illustration prompt](assets/fast-break.txt) records the original share-card reference. The [engine and font notices](dist/licences.txt) ship with both releases.
