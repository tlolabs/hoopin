extends SceneTree
## Replay clicks, keys, swipes and real button presses against the complete game.
## All saves here are in memory so this suite cannot touch an existing match.

const Main := preload("res://main.gd")
const Scene := preload("res://main.tscn")
const Game := Main.Game
const Store := Main.Store
const Shot := Main.Shot
const C := Game.C

var app: Main
var failures := 0
var checks := 0


func check(condition: bool, reason: String) -> void:
	checks += 1
	if not condition:
		failures += 1
		if failures <= 30:
			printerr("FAIL ", reason)


func mouse(point: Vector2, down: bool, cancel := false) -> void:
	var e := InputEventMouseButton.new()
	e.position = point
	e.global_position = point
	e.button_index = MOUSE_BUTTON_LEFT
	e.button_mask = MOUSE_BUTTON_MASK_LEFT if down else 0
	e.pressed = down
	e.canceled = cancel
	root.push_input(e, true)


func drag(control_view: Control, delta: Vector2) -> void:
	var start := control_view.get_global_rect().get_center()
	mouse(start, true)
	var motion := InputEventMouseMotion.new()
	motion.relative = delta * app.view.scale.x
	motion.position = start + motion.relative
	motion.global_position = motion.position
	motion.button_mask = MOUSE_BUTTON_MASK_LEFT
	root.push_input(motion, true)
	mouse(motion.position, false)


func key(code: Key, down: bool, repeated := false) -> void:
	var e := InputEventKey.new()
	e.keycode = code
	e.pressed = down
	e.echo = repeated
	root.push_input(e, true)


func control(action: String, value: Variant = null) -> Button:
	var current := app.modal if app.modal else app.view
	for item: Button in current.find_children("*", "Button", true, false):
		if item.is_visible_in_tree() and item.get_meta("action", "") == action and (value == null or item.get_meta("value", "") == value):
			return item
	return null


func click(action: String, value: Variant = null) -> void:
	var button := control(action, value)
	check(button != null and not button.disabled, "available button %s %s in %s" % [action, value, app.popup])
	if button and not button.disabled:
		if app.modal:
			app.modal.scroll.ensure_control_visible(button)
			await process_frame
		var center := button.get_global_rect().get_center()
		mouse(center, true)
		mouse(center, false)
	await process_frame


func finish_animation() -> void:
	check(app.charge == "flight" and not app.court.flight.is_empty(), "flight started")
	if app.court.flight.is_empty():
		return
	check(not app.view.find_children("*", "Button", true, false).any(func(item): return item.is_visible_in_tree()), "clear view during flight")
	app.court.advance(4.5)
	await process_frame
	check(app.charge == "idle", "returned from shot")


func load_fixture(game: Game) -> void:
	app.model = game
	app.draft = {}
	app.practice = false
	app.accepted_moves = false
	app.sync()
	await process_frame


func match_fixture() -> Game:
	var model := Game.new()
	model.rng.seed = 1207
	model.start([{"name": "Nia"}, {"name": "Ari"}])
	return model


func arc_fixture() -> Game:
	var model := match_fixture()
	model.g.phase = "shoot"
	model.current().cell = C.SHOTS[2]
	return model


func card_fixture(id: int) -> Game:
	var model := match_fixture()
	model.current().cell = 116
	model.g.phase = "card"
	model.g.spent.append(116)
	model.start_challenge(id)
	return model


func _initialize() -> void:
	call_deferred("run")


func run() -> void:
	root.size = Vector2i(1440, 900)
	await process_frame
	app = Scene.instantiate()
	app.store = Store.new(true)
	app.store.preferences.sound = false
	root.add_child(app)
	await process_frame
	check(app.view is Main.Locker and app.draft.count == 2 and not app.draft.assist, "Standard two-player setup")
	check(app.arena.crowd_count > 500 and app.board.tiles.size() == 143, "3D crowd and tile count")
	await click("count", 1)
	await click("count", 1)
	await click("teams", 1)
	await click("teams", 1)
	check(app.draft.teams == 2 and app.draft.count == 4, "team settings")
	await click("selected", 3)
	await click("team", 1)
	check(control("start").disabled, "one-member teams prevented")
	await click("team", 2)
	await hairstyles()
	await click("skin", 2)
	var name_field: LineEdit = app.view.name_input
	name_field.text = "  Jules  "
	name_field.text_changed.emit(name_field.text)
	name_field.grab_focus()
	root.size = Vector2i(1440, 240)
	await process_frame
	await process_frame
	check(app.view.name_input == name_field and name_field.has_focus(), "keyboard resize keeps editor and focus")
	check(name_field.get_global_rect().end.y <= root.size.y, "editing stays visible")
	name_field.release_focus()
	root.size = Vector2i(1440, 900)
	await process_frame
	await process_frame
	await click("practice")
	check(app.practice and app.shot.player.name == "  Jules  " and app.shot.number == 4, "selected shooter")
	check(app.shot.player.look.gender == "girl" and app.shot.player.look.skin == 2, "player appearance")
	if app.practice:
		await standard()
		await click("assist")
		check(app.draft.assist, "switch to Easy")
		await click("practice")
		await practice()
	await click("start")
	check(app.board.visible and app.model.g.players[3].name == "Jules", "team started with edited player")
	if app.board.visible:
		await play_board()
	await play_shots()
	await play_cards()
	await standard_match()
	await finish_match()
	check(app.store.previous.length() > 500, "wrote a match")
	app.store.conflicted = true
	app.conflict()
	await process_frame
	check(app.popup == "conflict", "conflicting save blocks game")
	await click("reload")
	check(not app.store.conflicted, "reload restores latest match")
	app.queue_free()
	await process_frame
	print("%d full-scene input and turn checks. Failures %d" % [checks, failures])
	quit(1 if failures else 0)


func hairstyles() -> void:
	var choices := {"boy": ["curls", "fade", "swoop", "flat_top", "mohawk", "twists"],
		"girl": ["braids", "puffs", "ponytail", "bob", "high_bun", "waves"]}
	for gender in choices:
		await click("gender", gender)
		var shown := []
		for b: Button in app.view.find_children("*", "Button", true, false):
			if b.get_meta("action", "") == "hair":
				shown.append(b.get_meta("value"))
		check(shown == choices[gender], "six hairstyles for " + gender)
		for style in shown:
			await click("hair", style)
			var look: Dictionary = app.draft.members[3].look
			check(look.gender == gender and look.hair == style, "chosen " + style)
			for color in Game.Book.HAIR_COLORS.size():
				check(Main.View.Art.layers.has("hair/%s/%d" % [style, color]), "art for " + style)
				if style in ["bob", "waves", "braids", "ponytail"]:
					check(Main.View.Art.layers.has("back/%s/%d" % [style, color]), "rear layer for " + style)
			var avatar := Main.ShootingCourt.Shooter.new()
			avatar.make(look.duplicate(), 4)
			var point := avatar.pose(0.0, 1.0, 0.0, false)
			check(point.is_equal_approx(avatar.OFFSET + Vector3.UP * Shot.RELEASE), "3D release with " + style)
			avatar.free()
	await click("gender", "boy")
	check(app.draft.members[3].look.hair == "twists", "slot follows gender")
	await click("gender", "girl")
	check(app.draft.members[3].look.hair == "waves", "slot survives round trip")


func standard() -> void:
	check(not app.shot.assist and app.shot.spot == 2 and app.shot.angle == 0 and app.shot.arc == 52, "initial Standard setup")
	check(app.court.avatar.look.hair == "waves" and control("arc", 1) != null, "3D selection and arc control")
	drag(app.view.angle_text, Vector2(53, 3))
	drag(app.view.arc_text, Vector2(0, -75))
	check(app.shot.angle == 5 and app.shot.arc == 59 and app.charge == "idle", "drag number without starting shot")
	drag(app.view.angle_text, Vector2(-235, 0))
	drag(app.view.arc_text, Vector2(0, 268))
	check(app.shot.angle == -Shot.MAX_AIM and app.shot.arc == Shot.MIN_ARC and app.charge == "idle", "drag limits")
	check(control("aim", -1).disabled and control("arc", -1).disabled, "bounded controls")
	key(KEY_R, true)
	var target := app.court.target_power
	var bar_x: float = app.view.window.position.x
	var start := Shot.sample(app.court.preview, 0.42)
	key(KEY_UP, true)
	await click("arc", 1)
	check(app.shot.arc == 54 and app.court.target_power > target and app.view.window.position.x > bar_x, "arc changes strength indicator")
	check(Shot.sample(app.court.preview, 0.42).y > start.y, "arc lifts 3D guide")
	key(KEY_LEFT, true)
	await click("aim", -1)
	key(KEY_A, true)
	check(app.shot.spot == 2 and app.shot.angle == -3 and app.view.correction == "Aim right", "angle and directional hint")
	key(KEY_SPACE, true)
	app._process(app.court.target_power * Shot.sweep_time(false))
	check(not app.court.aimed and not app.view.indicated, "no green when aimed wide")
	key(KEY_SPACE, false)
	check(not app.court.flight.made and app.court.flight.hint == "Aim right", "power alone cannot rescue aim")
	await finish_animation()
	check(app.shot.angle == -3 and app.shot.arc == 54, "keep adjustments for repeat attempt")
	key(KEY_R, true)
	check(app.shot.angle == 0 and app.shot.arc == 52 and app.view.correction.is_empty(), "reset line")
	key(KEY_SPACE, true)
	app._process(target * Shot.sweep_time(false))
	check(app.court.aimed and app.view.indicated and "%" in app.view.tip.text, "green power percentage")
	key(KEY_SPACE, false)
	check(app.court.flight.made and app.shot.makes == 1, "Standard Space release")
	await finish_animation()
	key(KEY_Q, true)
	check(app.shot.spot == 1 and app.shot.angle == -2, "wing starts between direct and glass")
	key(KEY_B, true)
	check(app.shot.bank and app.view.correction == "Aim left", "bank requires glass angle")
	key(KEY_LEFT, true)
	key(KEY_LEFT, true)
	check(app.view.correction.is_empty(), "glass lined up")
	await click("charge")
	check(app.charge == "tap", "Standard tap starts")
	app._process(app.court.target_power * Shot.sweep_time(false) - app.charge_time)
	await click("charge")
	check(app.court.flight.made and app.court.flight.banked and app.shot.makes == 2, "Standard tap bank")
	await finish_animation()
	key(KEY_E, true)
	check(app.shot.spot == 2 and app.shot.angle == 0, "new spot resets line")
	key(KEY_S, true)
	key(KEY_D, true)
	check(app.shot.arc == 51 and app.shot.angle == 1, "WASD controls")
	await click("return")


func practice() -> void:
	var previous := app.store.previous
	check(app.shot.assist and control("aim") == null and control("arc") == null, "Easy uses original controls")
	var hold := control("charge").get_global_rect().get_center()
	mouse(hold, true)
	check(app.charge == "hold", "hold button down")
	app._process(0.92)
	check(app.view.key_text.text == "RELEASE!", "release cue")
	mouse(hold - Vector2(340, 0), false)
	check(app.shot.makes == 1, "release outside button counts")
	await finish_animation()
	var court := Vector2(root.size) * 0.47
	mouse(court, true)
	mouse(court, false)
	check(app.charge == "tap", "short tap starts the meter")
	app._process(0.88)
	mouse(court, true)
	mouse(court, false)
	check(app.shot.makes == 2, "second tap shoots")
	await finish_animation()
	key(KEY_SPACE, true)
	app._process(0.93)
	key(KEY_SPACE, true, true)
	key(KEY_SPACE, false)
	key(KEY_SPACE, true)
	key(KEY_SPACE, false)
	check(app.shot.attempts == 3 and app.shot.makes == 3, "key repeat and in-flight clicks do not count twice")
	await finish_animation()
	mouse(court, true)
	app._process(0.75)
	mouse(court, false, true)
	check(app.charge == "idle", "canceled pointer cancels shot")
	key(KEY_ENTER, true)
	key(KEY_ESCAPE, true)
	key(KEY_ENTER, false)
	check(app.charge == "idle" and app.shot.attempts == 3, "escape to reset shot")
	mouse(court, true)
	mouse(court, false)
	app.conceal()
	check(app.charge == "idle", "blur during charge")
	app.keyboard_nav = true
	control("charge").grab_focus()
	key(KEY_SPACE, true)
	app._process(0.89)
	key(KEY_SPACE, false)
	check(app.charge == "flight" and app.shot.makes == 4, "keyboard activation on focused shot button")
	if app.charge == "flight":
		await finish_animation()
	app.keyboard_nav = false
	app.cancel_charge()
	key(KEY_SPACE, true)
	app._process(0.27)
	key(KEY_SPACE, false)
	check(app.shot.attempts == 5 and app.shot.makes == 4 and app.shot.streak == 0, "early miss resets streak")
	app.court.advance(app.court.flight.event_time - app.court.elapsed + 0.01)
	check(app.view.result.get_child(1).text == "Release a little later", "miss gives timing advice")
	await finish_animation()
	for i in 7:
		key(KEY_RIGHT, true)
		check(app.shot.spot == (3 + i) % 7, "cycle spots")
		for bank in [true, false]:
			if i % 2 == 0:
				await click("bank", bank)
			else:
				key(KEY_B, true)
			check(app.court.bank == bank, "bank toggle")
			key(KEY_SPACE, true)
			app._process(0.99)
			key(KEY_SPACE, false)
			check(app.court.flight.get("made") and app.court.flight.get("banked") == bank, "direct and bank practice")
			await finish_animation()
	check(app.shot.attempts == 19 and app.shot.makes == 18 and app.shot.streak == 14, "practice scoreboard")
	check(app.store.previous == previous, "practice leaves saves intact")
	await click("return")
	check(not app.practice and app.draft.selected == 3, "return from shootaround")


func play_board() -> void:
	await click("users", 3)
	check(app.draft.editing and app.draft.selected == 3, "scoreboard edits selected player")
	await click("cancel")
	check(app.board.visible, "cancel preserves match")
	await click("camera")
	check(app.prefs.overhead, "high camera")
	await click("palette")
	await click("theme", "neon")
	check(app.prefs.theme == "neon", "changed arena")
	await click("help")
	await click("reduced")
	check(app.prefs.reduced, "reduced motion")
	await click("assist")
	check(not app.prefs.assist, "standard shooting option")
	await click("assist")
	await click("close")
	check(app.view.dice_views.size() == 1, "one die shown before a normal turn")
	# Four steps leave room to exercise a tile tap, swipe and keyboard step.
	app.model.rng.seed = 1
	await click("action")
	app._process(0.55)
	var model := app.model
	check(model.g.phase == "move" and model.g.dice == [4] and app.view.dice_views.size() == 1, "single die roll button")
	var target: int = model.legal_moves()[0]
	var location := app.camera.unproject_position(app.board.to_global(app.board.cell_pos(target)))
	mouse(location, true)
	mouse(location, false)
	check(model.current().cell == target, "tap projected tile")
	var point := Vector2(root.size) * 0.5
	if model.g.phase == "move":
		mouse(point, true)
		mouse(point + Vector2(81, 81), false)
		check(model.current().cell == C.START, "diagonal swipe")
	if model.g.phase == "move":
		key(KEY_UP, true)
		check(model.current().cell == C.START - C.COLS, "keyboard step")
	var single := match_fixture()
	single.current().powers.change = 1
	single.roll()
	await load_fixture(single)
	await click("powers")
	await click("use", "change")
	check(control("die") == null and control("set_face", 6) != null, "skip redundant die selection")
	await click("set_face", 6)
	check(single.g.dice == [6] and single.remaining() == 6, "one-die power")
	var special := match_fixture()
	special.current().lowest = true
	special.current().powers.change = 1
	await load_fixture(special)
	check(app.view.dice_views.size() == 3, "three-dice penalty preview")
	await click("action")
	app._process(0.55)
	await click("powers")
	await click("use", "change")
	await click("die", 2)
	await click("set_face", 1)
	check(special.g.dice.size() == 3 and special.g.dice[2] == 1 and special.remaining() == 1, "choose a die on a special roll")
	var bench := match_fixture()
	bench.current().foul = 3
	await load_fixture(bench)
	check(app.view.dice_views.size() == 2, "two dice for doubles on the bench")
	var handoff := match_fixture()
	handoff.current().opponentTurns = 2
	handoff.roll()
	await load_fixture(handoff)
	check(app.popup == "handoff", "opponent control")
	await click("accept_moves")
	check(not app.popup and app.accepted_moves, "accept handoff")
	var early := match_fixture()
	early.current().cell = 60
	early.g.dice = [5]
	early.begin_move()
	await load_fixture(early)
	key(KEY_UP, true)
	check(app.model.can_shoot(), "early shot available")
	await click("action")
	check(app.court.visible and app.model.g.phase == "shoot", "shoot now")


func play_shots() -> void:
	var game := arc_fixture()
	await load_fixture(game)
	await click("move_instead")
	check(game.g.phase == "roll", "move instead")
	game = arc_fixture()
	game.current().glass = true
	game.current().powers.touch = 1
	game.current().powers.rebound = 1
	await load_fixture(game)
	check(app.shot.bank, "auto bank for penalty")
	await click("powers")
	await click("use", "touch")
	check(game.current().goldenTouch, "Golden Touch")
	key(KEY_SPACE, true)
	app._process(0.98)
	key(KEY_SPACE, false)
	var restored := app.store.load_match()
	check(restored != null and restored.current().makes == 2 and restored.g.shots == [true], "persist result during flight")
	check(not game.current().glass and not game.current().goldenTouch, "credited bank shot")
	await finish_animation()
	key(KEY_SPACE, true)
	app._process(0.98)
	key(KEY_SPACE, false)
	await finish_animation()
	check(game.current().makes == 3 and game.g.phase == "end", "normal second shot")
	await click("powers")
	await click("use", "rebound")
	check(game.g.rebound and app.court.visible, "offensive rebound")
	key(KEY_SPACE, true)
	app._process(0.99)
	key(KEY_SPACE, false)
	await finish_animation()
	check(game.current().makes == 4 and game.g.phase == "end", "fourth three")
	await click("action")
	check(game.g.active == 1 and game.g.phase == "roll", "switch player")
	game = arc_fixture()
	game.current().waved = true
	await load_fixture(game)
	key(KEY_SPACE, true)
	app._process(1.0)
	key(KEY_SPACE, false)
	app.court.advance(app.court.flight.event_time - app.court.elapsed + 0.01)
	check(app.court.flight.made and game.g.shots == [false], "penalty cancels a physical make")
	check(app.view.result.get_child(0).text == "WAVED OFF!", "penalty feedback")
	app.present()
	check(app.view.result.get_child(0).text == "WAVED OFF!", "same feedback after a resize")
	await finish_animation()


func play_cards() -> void:
	var game := card_fixture(38)
	await load_fixture(game)
	await click("answer", 0)
	await click("challenge_shot")
	check(app.court.visible and app.shot.bank and app.shot.spot == 0, "bank challenge setup")
	key(KEY_SPACE, true)
	app._process(1.1)
	key(KEY_SPACE, false)
	await finish_animation()
	check(game.g.challenge.done and game.current().powers.bank == 1 and app.popup == "card", "bank challenge reward")
	await click("next")
	game = card_fixture(13)
	await load_fixture(game)
	check(app.popup == "card" and not control("select_private"), "hidden choices")
	await click("ready")
	check(control("lock").disabled, "cannot lock an unselected pick")
	await click("select_private", 0)
	check(not control("lock").disabled and game.g.challenge.answers.is_empty(), "private pick uncommitted")
	app.conceal()
	await process_frame
	check(control("ready") != null and app.details.is_empty(), "privacy restored on focus loss")
	await click("ready")
	await click("select_private", 1)
	await click("lock")
	check(control("challenge_shot") != null and not control("select_private"), "return to shooter")
	await click("challenge_shot")
	key(KEY_SPACE, true)
	app._process(1.1)
	key(KEY_SPACE, false)
	await finish_animation()
	check(not game.g.challenge.done and game.current().bonus == 0, "wait for public reveal")
	await click("answer", "reveal")
	check(game.g.challenge.done and game.g.players[1].bonus == 2, "correct prediction reward")
	await click("next")
	game = card_fixture(24)
	await load_fixture(game)
	await click("answer", 1)
	for i in 2:
		await click("ready")
		await click("select_private", i)
		await click("lock")
	check(control("answer", "reveal") != null, "ready to reveal")
	await click("answer", "reveal")
	check(game.g.challenge.done and game.g.challenge.privacy.rows.size() == 2, "private card public results")
	await click("next")
	game = match_fixture()
	game.current().cell = 126
	game.g.phase = "card"
	game.g.spent = [126]
	game.g.penalty = "flagrant"
	game.current().heat = 5
	await load_fixture(game)
	await click("heat_shield")
	check(game.g.active == 1 and game.g.players[0].heat == 1 and not game.g.penalty, "Heat shield")


func standard_match() -> void:
	var game := arc_fixture()
	game.current().cell = C.SHOTS[4]
	game.current().powers.touch = 1
	await load_fixture(game)
	await click("help")
	await click("assist")
	await click("close")
	check(not app.prefs.assist and app.court.angle == 3 and app.view.correction == "Aim left", "Standard switch during a match")
	await click("bank", true)
	await click("arc", 1)
	for i in 3:
		key(KEY_RIGHT, true)
	check(app.court.angle == 6 and app.court.arc == 53 and app.view.correction.is_empty(), "corner bank lined up")
	await click("powers")
	await click("use", "touch")
	check(app.shot.bank and app.shot.angle == 6 and app.shot.arc == 53, "power-up keeps manual setup")
	key(KEY_SPACE, true)
	app._process(app.court.target_power * Shot.sweep_time(false))
	key(KEY_SPACE, false)
	check(app.court.flight.banked and game.g.shots == [true] and app.store.load_match().current().makes == 2, "manual bank saved on release")
	await finish_animation()
	check(app.shot.angle == 6 and app.shot.arc == 53 and app.shot.bank, "repeat attempt keeps manual setup")
	key(KEY_SPACE, true)
	app._process(0.22)
	key(KEY_SPACE, false)
	check(game.g.shots == [true, false] and app.court.flight.hint == "Release a little later", "manual shot timing feedback")
	await finish_animation()
	await click("action")
	check(game.g.active == 1 and game.g.dice == [0], "next player returns to one die")
	game = card_fixture(33)
	await load_fixture(game)
	await click("answer", 1)
	await click("answer", 0)
	await click("challenge_shot")
	check(app.shot.blind and not app.shot.bank and app.shot.arc == 52 and app.shot.angle == 0, "fresh Ice the Shooter controls")
	check(not app.court.guides.visible and not app.view.meter.visible and app.view.correction.is_empty(), "no aiming help on ice")
	key(KEY_SPACE, true)
	app._process(app.court.target_power * Shot.sweep_time(false))
	check(not app.view.indicated and not app.court.aimed and "%" not in app.view.tip.text, "no hidden power cue")
	key(KEY_SPACE, false)
	await finish_animation()
	check(game.current().powers.shield == 1, "blind shot rewarded")
	await click("next")


func finish_match() -> void:
	var game := match_fixture()
	var p := game.current()
	p.cell = C.FINISH + C.COLS
	Game.credit_color(p, "red")
	Game.credit_color(p, "orange")
	p.makes = 4
	game.g.dice = [4]
	game.begin_move()
	await load_fixture(game)
	key(KEY_UP, true)
	await process_frame
	check(game.g.phase == "won" and app.popup == "victory" and app.store.load_match() != null, "victory")
	await click("again")
	check(app.view is Main.Locker and app.draft.members[0].name == "Nia", "rematch lineup")
