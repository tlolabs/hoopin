extends Node3D

const Arena := preload("res://arena/bowl.gd")
const Board := preload("res://arena/board.gd")
const ShootingCourt := preload("res://arena/shooting.gd")
const Sound := preload("res://audio/courtside.gd")
const Game := preload("res://game/match.gd")
const Store := preload("res://game/save.gd")
const Shot := preload("res://game/shot.gd")
const View := preload("res://ui/view.gd")
const Locker := preload("res://ui/locker.gd")
const BoardHud := preload("res://ui/board_hud.gd")
const ShotHud := preload("res://ui/shot_hud.gd")
const Modal := preload("res://ui/modal.gd")
const Confetti := preload("res://ui/confetti.gd")
const DIRECTIONS := {
	KEY_LEFT: Vector2i.LEFT, KEY_UP: Vector2i.UP, KEY_DOWN: Vector2i.DOWN, KEY_RIGHT: Vector2i.RIGHT,
	KEY_Q: Vector2i(-1, -1), KEY_E: Vector2i(1, -1), KEY_Z: Vector2i(-1, 1), KEY_C: Vector2i(1, 1),
}
const AIM_KEYS := {KEY_LEFT: -1, KEY_RIGHT: 1, KEY_A: -1, KEY_D: 1}
const ARC_KEYS := {KEY_DOWN: -1, KEY_UP: 1, KEY_S: -1, KEY_W: 1}

@onready var arena: Arena = $Arena
@onready var board: Board = $Board
@onready var court: ShootingCourt = $ShootingCourt
@onready var camera: Camera3D = $Camera
@onready var sound: Sound = $Sound
@onready var hud: CanvasLayer = $Interface
@onready var effects: CanvasLayer = $Effects

var store: Store
var model: Game
var prefs: Dictionary
var draft := {}
var view: View
var modal: Modal
var popup := ""
var details := {}
var shot := {}
var practice := false
var charge := "idle"
var charge_time := 0.0
var press_source := ""
var swipe := Vector2.INF
var roll_timer := -1.0
var die_sound := -1
var accepted_moves := false
var sync_timer := 0.0
var keyboard_nav := false
var resizing := false
var toast: Control
var toast_left := 0.0
var celebrated := false


func _ready() -> void:
	if not store:
		store = Store.new()
	get_viewport().size_changed.connect(resize)
	court.outcome.connect(shot_feedback)
	court.contact.connect(func(kind: String): sound.hit(kind))
	court.completed.connect(shot_complete)
	load_progress()


func load_progress() -> void:
	model = store.load_match()
	prefs = store.preferences
	celebrated = model != null and model.g.phase == "won"
	draft = {} if model else Locker.new_draft(null, false, 0, prefs.assist)
	shot = {}
	practice = false
	accepted_moves = false
	roll_timer = -1.0
	charge = "idle"
	court.flight = {}
	sync(false)


func save() -> bool:
	if not store.save(model):
		conflict()
		return false
	return true


func conflict() -> void:
	if popup == "conflict":
		return
	roll_timer = -1.0
	court.flight = {}
	sound.set_sound(false)
	open_popup("conflict")


func sync(write := true) -> void:
	if write and not save():
		return
	close_popup()
	swipe = Vector2.INF
	charge = "idle"
	if not practice:
		var previous := shot
		shot = {}
		if draft.is_empty() and model.g.phase == "shoot":
			var player := model.shooter()
			var trial: Variant = model.g.challenge
			var glass: bool = trial.id == 38 if trial else model.current().glass
			shot = {
				"practice": false, "player": model.g.players[player], "number": player + 1, "spot": model.spot(),
				"assist": prefs.assist, "bank": glass, "blind": bool(trial and trial.shot.blind),
			}
			reset_line()
			# Preserve the line across powers and repeat attempts. Leaving
			# this shooting turn clears shot, even for the same player.
			var same_basket: bool = is_same(previous.get("player"), shot.player) and previous.get("spot") == shot.spot
			if same_basket and not trial and not shot.assist and not previous.practice:
				shot.angle = previous.angle
				shot.arc = previous.arc
				shot.bank = previous.bank
	present()
	if practice or not draft.is_empty():
		return
	match model.g.phase:
		"card":
			open_popup("card")
		"won":
			open_popup("victory")
			if not celebrated:
				celebrated = true
				celebrate(0.88, 3.2)
		"move":
			if not accepted_moves and (model.g.loanFrom != null or model.move_picker() != model.g.active):
				open_popup("handoff")


func remove_view(old: Control) -> void:
	if is_instance_valid(old):
		old.hide()
		old.queue_free()


func present() -> void:
	var viewport := get_viewport().get_visible_rect().size
	if viewport.x < 1 or viewport.y < 1:
		return
	# Limit the multisampled 3D buffer on dense phone and desktop displays.
	# The native UI continues to use every pixel of the full viewport.
	get_viewport().scaling_3d_scale = clampf(sqrt(2400000.0 / viewport.x / viewport.y), 0.5, 1.0)
	remove_view(view)
	remove_view(toast)
	toast = null
	sound.set_sound(prefs.sound and not store.conflicted)
	arena.set_theme(prefs.theme)
	arena.reduced = prefs.reduced
	board.reduced = prefs.reduced
	court.reduced = prefs.reduced
	board.visible = shot.is_empty() and draft.is_empty()
	arena.near_lights.visible = not board.visible
	court.visible = not shot.is_empty()
	if board.visible:
		var board_view := BoardHud.new()
		attach(board_view, viewport)
		board_view.build(model, roll_timer >= 0)
		board.set_theme(prefs.theme)
		board.fit(camera, viewport, board_view.room, prefs.overhead)
		board.refresh(model)
	elif court.visible:
		var shot_view := ShotHud.new()
		attach(shot_view, viewport)
		shot_view.build(shot, model)
		if charge != "flight":
			court.open(camera, shot.spot, shot.player.look, shot.number, prefs.theme, shot.assist, shot.bank, shot.blind, shot.angle, shot.arc)
			shot_view.indicators(shot.angle, shot.arc, court.target_power, court.hint)
		else:
			shot_view.status("flight", 0)
			if court.elapsed >= court.flight.event_time:
				shot_view.feedback(court.flight)
		court.frame(viewport)
	else:
		var picker := Locker.new()
		attach(picker, viewport)
		picker.build(draft)
		camera.fov = 47.0
		camera.transform = Transform3D(Basis.IDENTITY, Vector3(0, 2.55, 7.9)).looking_at(Vector3(0, 1.28, -3))
	if not popup.is_empty():
		open_popup(popup, details)


func attach(item: View, viewport: Vector2) -> void:
	view = item
	hud.add_child(view)
	view.layout(viewport, prefs)
	view.command.connect(handle)


func resize() -> void:
	if resizing or not is_node_ready():
		return
	resizing = true
	call_deferred("reflow")


func reflow() -> void:
	resizing = false
	swipe = Vector2.INF
	cancel_charge()
	# A virtual keyboard can resize the viewport while the player types.
	# Keep that exact editor alive (including its IME and selection), then
	# reflow once the keyboard closes.
	if view is Locker and view.name_input.has_focus():
		var field: LineEdit = view.name_input
		if not field.focus_exited.is_connected(resize):
			field.focus_exited.connect(resize, CONNECT_ONE_SHOT)
		var end := field.get_global_rect().end - view.position
		var room := get_viewport().get_visible_rect().size - end - Vector2.ONE * 12
		view.position = room.min(Vector2.ZERO)
		return
	present()


func open_popup(kind: String, info: Dictionary = {}) -> void:
	cancel_charge()
	swipe = Vector2.INF
	remove_view(modal)
	if view:
		view.focus_behavior_recursive = Control.FOCUS_BEHAVIOR_DISABLED
	popup = kind
	details = info
	modal = Modal.new()
	hud.add_child(modal)
	modal.layout(get_viewport().get_visible_rect().size, prefs)
	modal.command.connect(handle)
	modal.build(kind, model, details)
	if keyboard_nav:
		for item in modal.find_children("*", "Button", true, false):
			if not item.disabled and item.get_meta("action", "") != "close":
				item.grab_focus()
				break


func close_popup() -> void:
	remove_view(modal)
	modal = null
	popup = ""
	details = {}
	if view:
		view.focus_behavior_recursive = Control.FOCUS_BEHAVIOR_INHERITED


func show_help() -> void:
	open_popup("help", {"assist": current_assist(), "can_practice": not practice and shot.is_empty()})


func current_assist() -> bool:
	return draft.assist if not draft.is_empty() else prefs.assist


func reset_line() -> void:
	shot.angle = Shot.starting_angle(shot.spot) if not shot.assist and not shot.blind else 0
	shot.arc = Shot.DEFAULT_ARC


func adjust_line(action: String, amount: int) -> void:
	if shot.is_empty() or shot.assist or popup or charge == "flight":
		return
	var old_angle: int = shot.angle
	var old_arc: int = shot.arc
	if action == "aim":
		shot.angle = clampi(shot.angle + amount, -Shot.MAX_AIM, Shot.MAX_AIM)
	elif action == "arc":
		shot.arc = clampi(shot.arc + amount, Shot.MIN_ARC, Shot.MAX_ARC)
	else:
		reset_line()
	if shot.angle == old_angle and shot.arc == old_arc:
		return
	court.set_line(shot.angle, shot.arc)
	court.frame(get_viewport().get_visible_rect().size)
	var hud_view := view as ShotHud
	hud_view.indicators(shot.angle, shot.arc, court.target_power, court.hint)
	if charge != "idle":
		var power := Shot.level(charge_time, shot.assist)
		court.aim(power)
		hud_view.status(charge, power)


func start_practice() -> void:
	var player: Dictionary = draft.members[draft.selected] if draft.size() else model.current()
	var number: int = draft.selected + 1 if draft.size() else model.g.active + 1
	practice = true
	shot = {
		"practice": true, "player": player, "number": number, "spot": 2, "assist": current_assist(),
		"bank": false, "blind": false, "attempts": 0, "makes": 0, "streak": 0,
	}
	reset_line()
	sync(false)


func handle(action: String, value: Variant = null) -> void:
	if store.conflicted:
		if action == "reload":
			load_progress()
		return
	if charge == "flight" or roll_timer >= 0:
		return
	if store.changed():
		conflict()
		return
	match action:
		"refresh":
			present()
		"start":
			var next := Game.new()
			if next.start(Locker.roster(draft), draft.teams):
				model = next
				prefs.assist = draft.assist
				draft = {}
				celebrated = false
				sound.hit("click")
				sync()
		"cancel":
			if not draft.is_empty() and draft.editing:
				draft = {}
				sync(false)
		"again", "users":
			draft = Locker.new_draft(model, action == "users", int(value) if value != null else 0, prefs.assist)
			sync(false)
		"close":
			if modal and not modal.locked:
				close_popup()
		"palette", "trophy", "heat", "powers":
			open_popup(action)
		"help":
			show_help()
		"guide":
			open_popup("guide", {"id": value})
		"theme", "camera", "sound", "assist", "reduced":
			change_setting(action, value)
		"practice":
			start_practice()
		"return":
			if practice:
				practice = false
				sync(false)
		"spot":
			if practice:
				shot.spot = posmod(shot.spot + int(value), Shot.SPOTS.size())
				reset_line()
				sync(false)
		"aim", "arc":
			adjust_line(action, int(value))
		"bank":
			cancel_charge()
			shot.bank = value
			present()
		"charge":
			press(value)
		"action":
			main_action()
		"move_instead":
			if model.move_instead():
				sync()
		"accept_moves":
			accepted_moves = true
			close_popup()
		"challenge_shot":
			if model.begin_challenge_shot():
				sync()
		"answer":
			answer(value)
		"ready":
			open_popup("card", {"ready": true})
		"select_private":
			open_popup("card", {"ready": true, "selection": value})
		"lock":
			if details.has("selection"):
				answer(details.selection)
		"next":
			end_turn()
		"spend":
			if model.spend_heat(value):
				sync()
				if value != "moves":
					open_popup("powers")
		"heat_shield":
			if model.spend_heat("shield"):
				end_turn(true)
		"mvp_shield":
			if model.activate("mvp", "shield"):
				end_turn(true)
		"use":
			if value in ["perfect", "change", "pass", "ticket", "mvp"]:
				open_popup("power_choice", {"id": value})
			elif value == "shield":
				end_turn(true)
			elif model.activate(value):
				sync()
		"activate":
			if model.activate(details.id, value):
				if details.id == "perfect":
					accepted_moves = false
				sync()
		"die":
			open_popup("power_choice", {"id": "change", "die": value})
		"set_face":
			if model.activate("change", {"index": details.get("die", 0), "face": value}):
				sync()


func change_setting(action: String, value: Variant) -> void:
	cancel_charge()
	match action:
		"theme":
			prefs.theme = value
			close_popup()
		"camera":
			prefs.overhead = not prefs.overhead
		"sound":
			prefs.sound = not prefs.sound
			sound.set_sound(prefs.sound)
			sound.hit("click")
		"assist":
			if draft.size():
				draft.assist = not draft.assist
			else:
				prefs.assist = not prefs.assist
			if shot.size():
				shot.assist = current_assist()
				reset_line()
			details.assist = current_assist()
		"reduced":
			prefs.reduced = not prefs.reduced
	if save():
		present()


func answer(value: Variant) -> void:
	if model.challenge and model.g.phase == "card" and model.challenge.answer(value):
		sound.hit("click")
		sync()


func end_turn(block := false) -> void:
	if model.next_turn(block):
		accepted_moves = false
		sync()
		if popup.is_empty() and model.notice:
			message(model.notice, 2.45)


func main_action() -> void:
	if model.g.phase == "roll":
		accepted_moves = false
		if model.roll() and save():
			roll_timer = 0.0
			die_sound = -1
			present()
	elif model.g.phase == "end":
		end_turn()
	elif model.stop_to_shoot():
		sync()
	elif model.g.phase in ["won", "card"]:
		sync(false)


func walk(cell: int) -> void:
	if model.g.phase != "move" or popup or roll_timer >= 0:
		return
	var from: int = model.current().cell
	if cell == from and model.can_shoot():
		main_action()
		return
	if not model.step(cell):
		if cell >= 0:
			message("Space occupied" if model.occupant(cell, model.g.active) >= 0 else "Choose a highlighted tile", 0.87)
		return
	sound.hit("step")
	if model.g.goldenCard or model.current().finished:
		celebrate(0.42)
	sync()
	if board.visible:
		board.hop(from)


func press(source: String) -> void:
	if not court.visible or popup or charge == "flight":
		return
	if charge == "tap":
		release()
	elif charge == "idle":
		charge_time = 0.0
		charge = "hold"
		press_source = source
		(view as ShotHud).status(charge, 0)


func lift(source: String) -> void:
	if charge != "hold" or source != press_source:
		return
	if charge_time < Shot.TAP_TIME:
		charge = "tap"
		(view as ShotHud).status(charge, Shot.level(charge_time, shot.assist))
	else:
		release()


func cancel_charge() -> void:
	if charge in ["tap", "hold"]:
		charge = "idle"
		court.aim(0.0)
		if view is ShotHud:
			(view as ShotHud).status(charge, 0)


func release() -> void:
	if charge not in ["hold", "tap"]:
		return
	if store.changed():
		conflict()
		return
	# Resolve and persist exactly once, before animation starts. No view
	# callback or frame delta can award a second shot or repeat a card.
	var result := court.release(Shot.level(charge_time, shot.assist))
	if not result.made and not shot.blind:
		result.hint = court.hint if court.hint else Shot.timing_hint(charge_time, shot.assist, court.target_power)
	charge = "flight"
	(view as ShotHud).status("flight", 0)
	if practice:
		shot.attempts += 1
		shot.makes += int(result.made)
		shot.streak = shot.streak + 1 if result.made else 0
	else:
		var regular: bool = not model.g.challenge
		if model.shoot(result):
			# A physical make can still be disallowed by a red card.
			result.waved = regular and result.made and not model.g.shots[-1]
			save()


func shot_feedback(flight: Dictionary) -> void:
	if flight.made:
		sound.hit("swish")
		if not flight.get("waved", false):
			celebrate(0.54)
	if view is ShotHud:
		(view as ShotHud).feedback(flight)


func shot_complete() -> void:
	charge = "idle"
	sync(false)


func celebrate(volume: float, confetti := 0.0) -> void:
	arena.cheer()
	sound.cheer(volume)
	if confetti > 0 and not prefs.reduced:
		var rain := Confetti.new()
		rain.length = confetti
		effects.add_child(rain)


func message(text: String, length := 1.3) -> void:
	remove_view(toast)
	toast_left = length
	var dim := minf(view.w - 30, maxf(238, View.HEAD.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, 23).x + 54))
	toast = View.box(view, Rect2((view.w - dim) * 0.5, view.h * 0.139, dim, 52), View.shape(View.NAVY, 14, View.SKY, 2, 3))
	View.label(toast, Rect2(10, 0, dim - 20, 52), text, 23, View.WHITE, View.HEAD)


func _process(delta: float) -> void:
	if store.conflicted:
		return
	sync_timer += delta
	if sync_timer >= 0.45:
		sync_timer = 0
		if store.storage and store.storage.wasHidden():
			conceal()
		if store.storage and store.changed():
			conflict()
			return
	if is_instance_valid(toast):
		toast_left -= delta
		if toast_left <= 0:
			remove_view(toast)
			toast = null
	if roll_timer >= 0:
		roll_timer += delta
		var index := mini(4, int(roll_timer / 0.092))
		if die_sound != index:
			die_sound = index
			sound.hit("die", 0.9 + 0.09 * index)
		if roll_timer >= 0.52 or prefs.reduced:
			roll_timer = -1
			sync(false)
		elif view is BoardHud:
			(view as BoardHud).toss(roll_timer / 0.52)
	if charge in ["tap", "hold"]:
		charge_time += delta
		var value := Shot.level(charge_time, shot.assist)
		court.aim(value)
		(view as ShotHud).status(charge, value)


func conceal() -> void:
	cancel_charge()
	swipe = Vector2.INF
	if popup == "card" and details.get("ready"):
		open_popup("card")


func _notification(what: int) -> void:
	if what in [NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_WM_WINDOW_FOCUS_OUT] and is_node_ready():
		conceal()


func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.keycode == KEY_TAB:
		keyboard_nav = true
	if event is InputEventMouseButton and event.pressed:
		keyboard_nav = false
	if charge == "flight" or roll_timer >= 0 or store.conflicted:
		return
	if event is InputEventKey and event.keycode == KEY_ESCAPE and event.pressed and not event.echo:
		if modal and not modal.locked:
			close_popup()
		elif not popup:
			if charge != "idle":
				cancel_charge()
			elif practice:
				handle("return")
			elif draft.size() and draft.editing:
				handle("cancel")
		get_viewport().set_input_as_handled()
		return
	if popup or (draft.size() and not practice):
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and not event.pressed:
		if event.canceled or (store.storage and store.storage.takeTouchCancel()):
			swipe = Vector2.INF
			cancel_charge()
			return
		if court.visible:
			lift("pointer")
		elif swipe != Vector2.INF:
			var diff: Vector2 = event.position - swipe
			swipe = Vector2.INF
			if diff.length() >= 24 * view.scale.x:
				var angle := roundf(diff.angle() / (PI / 4)) * PI / 4
				walk(Game.C.neighbor(model.current().cell, roundi(cos(angle)), roundi(sin(angle))))
			else:
				walk(board.cell_at(event.position))
			get_viewport().set_input_as_handled()
	if not event is InputEventKey or event.ctrl_pressed or event.meta_pressed or event.alt_pressed:
		return
	# Space/Enter on the focused shot control must use the same key-up path
	# as a shortcut. A normal Button would only emit a pointer-style down.
	var focus := get_viewport().gui_get_focus_owner()
	if keyboard_nav and focus is Button and focus.get_meta("action", "") != "charge" and charge != "hold":
		return
	if event.keycode in [KEY_SPACE, KEY_ENTER]:
		get_viewport().set_input_as_handled()
		if not event.echo:
			if court.visible:
				if event.pressed:
					press("key")
				else:
					lift("key")
			elif event.pressed:
				main_action()
	elif event.pressed and court.visible and not shot.assist and (event.keycode in AIM_KEYS or event.keycode in ARC_KEYS):
		if event.keycode in AIM_KEYS:
			adjust_line("aim", AIM_KEYS[event.keycode])
		else:
			adjust_line("arc", ARC_KEYS[event.keycode])
		get_viewport().set_input_as_handled()
	elif event.pressed and not event.echo:
		if court.visible and event.keycode == KEY_B and charge == "idle":
			handle("bank", not shot.bank)
		elif court.visible and event.keycode == KEY_R and not shot.assist:
			adjust_line("reset_line", 0)
		elif practice and charge == "idle" and (event.keycode in [KEY_Q, KEY_E] or (shot.assist and event.keycode in [KEY_LEFT, KEY_RIGHT])):
			handle("spot", 1 if event.keycode in [KEY_RIGHT, KEY_E] else -1)
		elif board.visible and event.keycode in DIRECTIONS:
			var d: Vector2i = DIRECTIONS[event.keycode]
			walk(Game.C.neighbor(model.current().cell, d.x, d.y))
		else:
			return
		get_viewport().set_input_as_handled()


func _unhandled_input(event: InputEvent) -> void:
	if popup or store.conflicted or roll_timer >= 0 or charge == "flight":
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
		if court.visible:
			press("pointer")
		elif board.visible and model.g.phase == "move":
			swipe = event.position
	elif event is InputEventMouseMotion and board.visible and model.g.phase == "move":
		board.hover_cell(event.position)
