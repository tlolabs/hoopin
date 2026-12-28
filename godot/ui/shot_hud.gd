extends "res://ui/view.gd"

var meter: Panel
var fill: Panel
var pointer: Panel
var window: Panel
var angle_text: Label
var arc_text: Label
var target_power := Shot.CENTER
var correction := ""
var adjust_buttons := {}
var dragging := ""
var drag_from := 0.0
var key_text: Label
var tip: Label
var hold: Button
var panel: Panel
var shot_type: Control
var heading: Control
var result: Control
var assists := true
var blind := false
var training := false
var bank := false
var hold_styles := {}
var ready_style := shape(MINT, 13, Color("#c0ffdc"), 3, 3)
var indicated := false


func build(state: Dictionary, model: Game) -> void:
	training = state.practice
	assists = state.assist
	bank = state.bank
	blind = state.blind
	picture(self, Rect2(0, 0, w, h), SHOT_SHADE, WHITE, true)
	var d := 43.0 if portrait else 49.0
	var edge := 14.0 if portrait else 28.0
	var y := 15.0 if portrait else 24.0
	nav(["sound", "help"], edge, y, d, 6)
	if training:
		icon_button(self, Rect2(edge, y, d, d), "back", "Leave shootaround", "return")
	elif model.can_move_instead():
		button(self, Rect2(edge, y, 104 if portrait else 166, d), "MOVE INSTEAD", "move_instead", null, "plain", 18 if portrait else 22)
	if not training and not model.g.challenge and (model.can_use("touch") or model.can_use("ticket") or model.can_use("clean")):
		icon_button(self, Rect2(edge, y + d + 9 if model.can_move_instead() else y, d, d), "bolt", "Power-ups", "powers", null, "round", GOLD)
	build_heading(state, model)
	build_controls()
	status("idle", 0.0)


func build_heading(state: Dictionary, model: Game) -> void:
	heading = group(self, Rect2(0, 0, w, h * 0.24))
	var width := w - 225 if portrait else minf(630, w - 410)
	var x := (w - width) * 0.5
	var y := 7.0 if short else 12.0
	var tag_h := 23.0 if portrait or short else 28.0
	var title_h := 43.0 if portrait else (51.0 if short else 60.0)
	var title: String = "SHOOTAROUND" if training else state.player.name.to_upper()
	tag(heading, Rect2(x, y, width, tag_h), title, GOLD, 18 if portrait else 22)
	var spot: String = Shot.SPOTS[state.spot].to_upper()
	label(heading, Rect2(x + 3, y + tag_h - 2, width - 6, title_h), spot, 35 if portrait else 49, WHITE, HEAD, MID, true)
	var attempt := ""
	if training:
		attempt = "%d / %d made    ·    Streak %d" % [state.makes, state.attempts, state.streak]
	elif model.g.challenge:
		attempt = Book.ORANGE[model.g.challenge.id].name + ("  ·  Guides off" if blind else "")
	else:
		var p: Dictionary = state.player
		attempt = "Shot %d of %d    ·    %d/%d made" % [model.g.shots.size() + 1, 3 if model.g.rebound else 2, p.makes, Game.goal(p, "makes")]
		if p.goldenTouch:
			attempt += "  ·  Golden Touch ×2"
		if p.pressure:
			attempt += "  ·  Two in a row"
		if p.glass:
			attempt += "  ·  Bank required"
	var status_w := w - 90 if portrait else width
	label(heading, Rect2((w - status_w) * 0.5, y + tag_h + title_h - 3, status_w, 27), attempt, 16 if portrait else 19, WHITE, BODY, MID, true)
	if training:
		var arrow := 42.0 if portrait else 50.0
		var sep := minf(194, width * 0.5 + 8)
		var ay := y + tag_h + (title_h - arrow) * 0.5 if not portrait else y + tag_h + title_h + 10
		if portrait:
			sep = w * 0.5 - arrow - 17
		icon_button(self, Rect2(w * 0.5 - sep - arrow, ay, arrow, arrow), "prev", "Previous spot", "spot", -1)
		icon_button(self, Rect2(w * 0.5 + sep, ay, arrow, arrow), "next", "Next spot", "spot", 1)


func adjuster(rect: Rect2, action: String) -> Label:
	var aim := action == "aim"
	var pane := box(shot_type, rect, shape(Color("#0c204ef5"), 13, BORDER, 2, 2))
	var width := rect.size.x
	var height := rect.size.y
	var side := 43.0 if portrait else 47.0
	var mid := width - side * 2
	var title := "AIM" if aim else "ARC"
	pane.mouse_filter = MOUSE_FILTER_STOP
	pane.mouse_default_cursor_shape = CURSOR_HSIZE if aim else CURSOR_VSIZE
	pane.tooltip_text = "Drag left or right to aim" if aim else "Drag up or down for arc"
	pane.gui_input.connect(drag_setting.bind(action))
	label(pane, Rect2(side, 2, mid, 20), title, 16, SKY, HEAD)
	for direction in [-1, 1]:
		var icon := ("prev" if direction < 0 else "next") if aim else ("minus" if direction < 0 else "plus")
		var text := ("Aim left (A)" if direction < 0 else "Aim right (D)") if aim else ("Lower arc (S)" if direction < 0 else "Raise arc (W)")
		var left := 3.0 if direction < 0 else width - side
		var b := icon_button(pane, Rect2(left, 4, side - 3, height - 8), icon, text, action, direction, "flat")
		adjust_buttons[action + str(direction)] = b
	return label(pane, Rect2(side - 3, 18, mid + 6, height - 21), "", 26 if portrait else 28, WHITE, HEAD)


func drag_setting(event: InputEvent, action: String) -> void:
	# Godot captures the pointer on press. Dragging the number past the
	# edge of this control cannot accidentally start a shot on the court.
	if not event is InputEventMouse:
		return
	var coordinate: float = event.position.x if action == "aim" else -event.position.y
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		dragging = action if event.pressed and not event.canceled else ""
		drag_from = coordinate
	elif event is InputEventMouseMotion and dragging == action and event.button_mask & MOUSE_BUTTON_MASK_LEFT:
		var delta := int((coordinate - drag_from) / 10.0)
		if delta:
			drag_from += delta * 10.0
			send(action, delta)


func indicators(angle: int, arc: int, target: float, hint: String) -> void:
	if assists:
		return
	angle_text.text = "0°" if angle == 0 else "%+d°" % angle
	arc_text.text = "%d°" % arc
	adjust_buttons["aim-1"].disabled = angle <= -Shot.MAX_AIM
	adjust_buttons["aim1"].disabled = angle >= Shot.MAX_AIM
	adjust_buttons["arc-1"].disabled = arc <= Shot.MIN_ARC
	adjust_buttons["arc1"].disabled = arc >= Shot.MAX_ARC
	for item: Button in adjust_buttons.values():
		item.modulate.a = 0.38 if item.disabled else 1.0
	target_power = target
	correction = hint
	window.position.x = 6.0 + (target_power - Shot.span(false)) * (meter.size.x - 12.0)
	window.add_theme_stylebox_override("panel", sweet_style() if hint.is_empty() else shape(Color("#ff8a34"), 5, GOLD, 2))
	status("idle", 0)


func sweet_style() -> StyleBoxFlat:
	return shape(Color("#36e995"), 5, Color("#8affc9"), 2)


func build_controls() -> void:
	var panel_w := minf(432.0, w - 22.0) if portrait else clampf(w * 0.316, 353, 452)
	var panel_h := 133.0 if portrait else 186.0
	var x := (w - panel_w) * 0.5 if portrait else w - panel_w - 34
	var y := h - panel_h - (9 if portrait else 40)
	panel = box(self, Rect2(x, y, panel_w, panel_h), skin("panel"))
	var margin := 14 if portrait else 22
	var mw := panel_w - 2 * margin
	var bar_top := 15 if portrait else 24
	var bar_h := 26 if portrait else 33
	meter = box(panel, Rect2(margin, bar_top, mw, bar_h), shape(INK, 10, Color("#7198d8"), 2))
	var span := Shot.span(assists)
	var area := mw - 12
	fill = box(meter, Rect2(6, 6, 1, bar_h - 12), shape(Color("#ffb825"), 4))
	var sweet := Rect2(6.0 + (Shot.CENTER - span) * area, 4, span * 2 * area, bar_h - 8)
	window = box(meter, sweet, sweet_style())
	if assists:
		for direction in [-1, 1]:
			symbol(meter, Rect2(6 + (Shot.CENTER + direction * span * 0.76) * area - 7, bar_h * 0.5 - 7, 14, 14), "next" if direction < 0 else "prev", Color("#08535b"))
	else:
		box(window, Rect2(sweet.size.x * 0.5 - 1.5, 3, 3, sweet.size.y - 6), shape(Color("#08404c"), 1))
	pointer = box(meter, Rect2(0, -5, 11, bar_h + 10), shape(WHITE, 5, INK, 2, 1))
	meter.visible = not blind
	var button_h := 59 if portrait else 75
	var button_y := panel_h - button_h - (13 if portrait else 20)
	hold = button(panel, Rect2(margin, button_y, mw, button_h), "HOLD TO SHOOT", "", null, "primary", 24 if portrait else 31)
	hold.set_meta("action", "charge")
	hold.button_down.connect(send.bind("charge", "pointer"))
	for key in ["normal", "hover", "pressed"]:
		hold_styles[key] = hold.get_theme_stylebox(key)
	key_text = hold.get_child(0)
	var tip_y := 12 if blind else bar_top + bar_h + 1
	tip = label(panel, Rect2(margin, tip_y, mw, button_y - tip_y), "", 15 if portrait else 18, WHITE)
	var width := (122.0 if assists else 148.0) if portrait else panel_w
	var height := 101.0 if portrait else 54.0
	var total := height if assists else height + (125.0 if portrait else 70.0)
	var left := w - width - 14 if portrait else x
	var top := (h * 0.54 if assists else minf(h * 0.515, y - total - 10)) if portrait else y - total - 12
	shot_type = group(self, Rect2(left, top, width, total))
	for i in 2:
		var r := Rect2(0, i * 52, width, 45) if portrait else Rect2(i * (width * 0.5 + 4), 0, width * 0.5 - 4, height)
		var active := bank == (i == 1)
		var toggled := button(shot_type, r, "BANK" if i else "DIRECT", "bank", i == 1, "selected" if active else "plain", 21 if portrait else 24)
		toggled.tooltip_text = "Use the backboard (B)" if i else "Shoot at the rim (B)"
		if active:
			toggled.add_theme_color_override("font_color", MINT)
			toggled.add_theme_stylebox_override("normal", shape(Color("#133768"), 12, MINT, 2, 2))
			symbol(toggled, Rect2(9, r.size.y * 0.5 - 9, 18, 18), "check", MINT)
	if not assists:
		var row := Rect2(0, 105, width, 57) if portrait else Rect2(0, 65, width * 0.5 - 4, 59)
		angle_text = adjuster(row, "aim")
		row.position += Vector2(0, 64) if portrait else Vector2(width * 0.5 + 4, 0)
		arc_text = adjuster(row, "arc")


func status(state: String, value: float) -> void:
	var flying := state == "flight"
	panel.visible = not flying
	shot_type.visible = not flying
	heading.visible = not flying
	if flying:
		# The shooting view is rebuilt for the next attempt.
		for child in get_children():
			if child is Button:
				child.hide()
		return
	var idle := state == "idle"
	var tap := state == "tap"
	var ready := Shot.green(value, assists, target_power) and correction.is_empty() and not blind and not idle
	var length := (meter.size.x - 12.0) * value
	pointer.position.x = length + 0.5
	fill.size.x = maxf(1, length)
	pointer.visible = not idle
	fill.visible = not idle
	if idle:
		key_text.text = "HOLD TO SHOOT"
		tip.text = "Release by feel · Guides off" if blind else "Release in green  ·  Or tap to start"
	else:
		key_text.text = ("TAP NOW!" if tap else "RELEASE!") if ready else ("TAP TO SHOOT" if tap else "KEEP HOLDING")
		tip.text = "Right on target!" if ready else ("Tap again in green" if tap else "Wait for green")
		if blind:
			key_text.text = "TAP TO SHOOT" if tap else "RELEASE TO SHOOT"
			tip.text = "Ice the Shooter  ·  Guides off"
	if not assists and not blind:
		var percent := roundi(value * 100)
		var goal := roundi(target_power * 100)
		if correction:
			tip.text = "%s   ·   Target %d%%" % [correction, goal] if idle else "%s   ·   Power %d%%" % [correction, percent]
			if not idle:
				key_text.text = "TAP TO SHOOT" if tap else "RELEASE TO SHOOT"
		elif idle:
			tip.text = ("Target %d%%   ·   Hold or tap twice" if portrait else "Target %d%%   ·   Hold Space or tap") % goal
		else:
			tip.text = "Power %d%%   ·   Target %d%%" % [percent, goal]
		tip.add_theme_color_override("font_color", GOLD if correction else (MINT if ready else WHITE))
	hold.accessibility_name = key_text.text
	if indicated != ready:
		indicated = ready
		if assists:
			tip.add_theme_color_override("font_color", MINT if ready else WHITE)
		for key in hold_styles:
			hold.add_theme_stylebox_override(key, ready_style if ready else hold_styles[key])


func feedback(flight: Dictionary) -> void:
	if result:
		result.queue_free()
	var made: bool = flight.made and not flight.get("waved", false)
	var text: String = flight.label if not flight.get("waved", false) else "Waved off!"
	var hint: String = flight.get("hint", "")
	var width := minf(w - 34, 386 if portrait else 510)
	var heading_h := 76 if portrait else 102
	var height := heading_h + (0 if hint.is_empty() else 28)
	result = box(self, Rect2((w - width) * 0.5, h * 0.105, width, height), shape(Color("#09153bed"), 22, MINT if made else GOLD, 3, 4))
	result.pivot_offset = result.size * 0.5
	result.rotation = -0.036
	label(result, Rect2(12, -1, width - 24, heading_h), text.to_upper(), 54 if portrait else 69, MINT if made else GOLD, HEAD)
	if not hint.is_empty():
		label(result, Rect2(12, heading_h - 9, width - 24, 28), hint, 19 if portrait else 22, WHITE, BOLD)
	if not prefs.reduced:
		result.scale = Vector2.ONE * 0.83
		create_tween().tween_property(result, "scale", Vector2.ONE, 0.21).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
