# Hoopin’ v2

Open `project.godot` with Godot 4.8 Standard, let the assets import and press **F5**. The main scene is `main.tscn`. The game runs with Godot’s Compatibility renderer. All art, audio, fonts, game rules and controls are in this folder. You can play and edit the project without Node.js.

## First shot

Select **Shootaround**, hold the court or **Space** for about a second and release when the cue turns green. A quick tap starts the meter, then a second tap shoots. Let the meter come back if you miss the first window.

- **B** switches between a direct shot and a bank off the glass.
- **Left** and **Right** change practice spots. **Esc** cancels a charge or leaves practice.
- **Shot assist** starts on. The question mark opens the rules, card guide and reduced motion option.

## Start a match

Choose 2–10 players on one device, customize your lineup and select **Start Game**. Roll, then tap a lit space, swipe or use the arrow keys. **Q**, **E**, **Z** and **C** move diagonally. **Space** or **Enter** rolls, stops on a blue tile to shoot or ends a turn.

Earn a red and an orange credit, make four threes, complete any extra goals and cross Finish. For team play, everyone on the team needs to complete their own goals and two teammates need to finish. A one-team match is cooperative. Native matches save in `user://hoopin-v2.json` when storage is available.

## Project guide

- `main.gd` coordinates scenes, input, saves and turn transitions.
- `game/` contains turn logic, cards, shot simulation and save validation. `shot.gd` resolves the 3D flight and contacts at 240 steps per second.
- `arena/` builds the court, players, basket, stands, animated crowd and cameras.
- `ui/`, `art/`, `fonts/` and `audio/` contain the interface and its assets.

From this directory, substitute your Godot executable for `godot` if needed.

```sh
godot --headless --path . --import
godot --headless --path . --script tests/shots.gd
godot --headless --path . --script tests/rules.gd
godot --headless --path . --script tests/storage.gd
godot --headless --path . --script tests/framing.gd
godot --headless --path . --script tests/integration.gd
```

The Web preset uses the matching single-threaded release template. Choose an output path when exporting from this folder on its own. The full Hoopin’ workspace supplies the custom offline HTML, browser save bridge, version 1 comparison fixtures and hosted package.
