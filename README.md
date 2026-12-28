# Hoopin’ v2

[Play offline](dist/index.html) · [Open the Godot project](godot/project.godot) · [Godot source ZIP](Hoopin-v2-Godot.zip) · [DreamHost ZIP](Hoopin-DreamHost.zip)

Hoopin’ is a pass-and-play basketball race for 2–10 players, with a solo shootaround. The game runs in Godot 4.8. The court, players, ball, basket and cheering stands share a 3D arena.

## Take a shot

Choose **Shootaround** on Player Select. Hold the button, the court or **Space** for about a second. Release when the meter and the dotted arc turn green. You can also tap once to start and again to shoot. If you miss the green band, let the meter come back.

![The green release cue at the top of the key](previews/release.png)

The player lines up the shot. **Direct** aims at the rim. **Bank** aims off the glass. Choose a new spot with the arrows in Shootaround. Your practice tally and streak stay separate from the match.

[Two-tap cue on a phone](previews/phone.png) · [Ball in flight](previews/flight.png) · [Direct shot](previews/swish.png) · [Corner bank](previews/bank.png)

**Shot assist** starts on. The first green window runs from about 0.63 to 1.35 seconds, so there's time to react to the cue. Switch it off on Player Select or in **? → How to play** for a faster meter and a narrower green band. The Ice the Shooter challenge temporarily hides the guides. Reduced motion keeps the camera steady during flight.

The dotted arc shows a centered release. Your actual release power, distance and bearing set the ball’s initial velocity. The same 3D simulation drives preview and flight, including gravity, backboard and rim contacts, the net and the bounce. A basket counts when the ball passes down through the rim. Cards can change the credit awarded.

## Play a match

1. Pick a lineup and tap a portrait to change the name, appearance, uniform or team. Leave teams off to race individually, choose one team to play together or compete in 2–5 teams with at least two people on each.
2. Roll the dice and step onto highlighted neighbors. You can turn, move diagonally and backtrack. Occupied spaces block movement. You can end movement early on a blue **3PT** space.
3. On a regular shooting turn you get up to two shots. If you still need threes on your next turn, shoot from there again or choose **Move instead** before your first attempt. Challenge shots only count toward your goals when the card says so.
4. Earn one red and one orange credit, make four threes, clear any extra goals and reach Finish. In team play each member must meet their own goals and two teammates must reach Finish.

![Players on the shared 3D board](previews/board.png)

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
| Arrow keys | Move one step, or change practice spots with left and right |
| Q / E / Z / C | Move diagonally up-left / up-right / down-left / down-right |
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
