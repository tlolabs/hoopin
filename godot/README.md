# Hoopin’ v2.1

Open `project.godot` with Godot 4.8 Standard, let the assets import and press **F5**. The main scene is `main.tscn`. The game runs with Godot’s Compatibility renderer. All art, audio, fonts, game rules and controls are in this folder. You can play and edit the project without Node.js.

## First shot

Select **Shootaround**. For a first shot, try the top of the key at 0° aim and 52° arc. Hold the court or **Space** and release in green. A quick tap starts the meter, then a second tap shoots. Let the meter come back if you miss the first window.

- **B** switches between a direct shot and a bank off the glass.
- **Standard** starts on for new players. Use **Left / Right** or **A / D** to aim, and **Up / Down** or **W / S** for arc. Tap the controls or drag the numbers on touchscreens. **R** resets the stance. Adjust until the orange hint clears, then hit the target strength.
- **Easy Mode** keeps automatic aim, the slower meter and the original wide release window. Switch on Player Select or in **? → How to play**.
- **Q / E** change practice spots in both modes. Left and right also change spots in Easy. **Esc** cancels a charge or leaves practice.

## Start a match

Choose 2–10 players on one device, customize your lineup and select **Start Game**. Each gender offers six hairstyles for the board and the 3D court.

Roll one die, then tap a lit space, swipe or use the arrow keys. **Q**, **E**, **Z** and **C** move diagonally. **Space** or **Enter** rolls, stops on a blue tile to shoot or ends a turn. Special rolls and card powers follow their own instructions. Sprained Ankle reduces a normal roll by one step, down to a minimum of one.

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
