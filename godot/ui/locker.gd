extends "res://ui/view.gd"

const GLOW := preload("res://art/spotlight.png")
const STAGE := preload("res://art/stage.png")
var draft: Dictionary
var selected: int
var entry: Dictionary
var name_input: LineEdit
var preview: TextureRect
var lineup_names := []
var top := 0.0
var phase := 0.0


static func new_draft(model: Game, edit: bool, index: int, assist: bool) -> Dictionary:
	var members := []
	if model != null:
		for player in model.g.players:
			members.append({"name": player.name, "team": player.team, "look": player.look.duplicate()})
	else:
		for i in 2:
			members.append({"name": "Player %d" % (i + 1), "team": 0, "look": Game.random_look(members)})
	return {"members": members, "selected": index, "count": members.size(), "editing": edit,
		"teams": model.g.teamCount if model else 0, "assist": assist}


static func roster(state: Dictionary) -> Array:
	var list: Array = state.members.slice(0, state.count).duplicate(true)
	for i in list.size():
		list[i].name = list[i].name.strip_edges()
		if list[i].name.is_empty():
			list[i].name = "Player %d" % (i + 1)
	return list


func change(key: String, value: Variant) -> void:
	match key:
		"count", "teams":
			draft[key] += value
			if draft.count > draft.members.size():
				draft.members.append({"name": "Player %d" % draft.count, "team": 0, "look": Game.random_look(draft.members)})
			draft.selected = mini(draft.selected, draft.count - 1)
			draft.teams = mini(draft.teams, draft.count >> 1)
			for i in draft.members.size():
				draft.members[i].team = 1 + i % draft.teams if draft.teams else 0
		"selected": draft.selected = value
		"team": entry.team = value
		"gender":
			entry.look.gender = value
			entry.look.hair = Game.hairstyle(value, entry.look.hair)
		"hair":
			if value in Book.HAIRSTYLES[entry.look.gender]:
				entry.look.hair = value
		"random":
			var others := draft.members.slice(0, draft.count) as Array
			others.remove_at(selected)
			entry.look = Game.random_look(others)
		"assist": draft.assist = not draft.assist
		_: entry.look[key] = value
	send("refresh")


func selection(parent: Node, rect: Rect2, text: String, field: String, value: Variant, active: bool, px := 20) -> Button:
	var item := button(parent, rect, text, "", null, "selected" if active else "plain", px)
	item.set_meta("action", field)
	item.set_meta("value", value)
	item.pressed.connect(change.bind(field, value))
	return item


func build(state: Dictionary) -> void:
	draft = state
	selected = draft.selected
	entry = draft.members[selected]
	picture(self, Rect2(0, 0, w, h), BACKDROP, WHITE, true)
	if portrait:
		mobile()
	else:
		wide()


func wide() -> void:
	var span := minf(w - 60, 1330)
	var left := (w - span) * 0.5
	var right := left + span * 0.435
	var pane := span * 0.565
	var header := 90.0 if short else 122.0
	var bottom := minf(h - 24, header + 744)
	var foot := 62.0 if short else 76.0
	var kit_end := bottom - foot - 14
	var gap := 9.0 if short else 16.0
	var top_y := header + (h - 24 - bottom) * 0.5
	bottom += top_y - header
	kit_end += top_y - header
	var left_width := right - left - 32
	var logo_width := 212.0 if short else 277.0
	var logo_y := top_y * 0.5 - logo_width * 0.195
	picture(self, Rect2(left - 4, logo_y, logo_width, logo_width * 0.39), Art.LOGO)
	var heading_size := 46 if short else 59
	var width_a := HEAD.get_string_size("PLAYER", LEFT, -1, heading_size).x
	label(self, Rect2(w * 0.5 - width_a - 10, top_y * 0.5 - 37, width_a + 16, 74), "PLAYER", heading_size, WHITE, HEAD, MID, true)
	label(self, Rect2(w * 0.5 + 9, top_y * 0.5 - 37, 182, 74), "SELECT", heading_size, GOLD, HEAD, LEFT, true)
	nav(["sound", "palette", "help"], left, (top_y - 48) * 0.5, 48)
	var strip_h := 51.0 if short else 58.0
	counts(Rect2(right, top_y, pane, strip_h))
	kit(Rect2(right, top_y + strip_h + gap, pane, kit_end - top_y - strip_h - gap))
	var slots_h := 103.0 if short else 126.0
	if draft.count > 5:
		slots_h = 145.0 if short else 186.0
	var lineup_y := kit_end - slots_h
	stage(Rect2(left, top_y - 7, left_width, lineup_y - top_y - 6))
	lineup(Rect2(left, lineup_y, left_width, slots_h))
	practice(Rect2(left + 12, bottom - foot, left_width - 24, foot))
	footer(Rect2(right, bottom - foot, pane, foot))


func mobile() -> void:
	var span := minf(w - 22.0, 675)
	var left := (w - span) * 0.5
	var active_h := minf(h - 10, 1020.0)
	var y := (h - active_h) * 0.5
	var top_h := 75.0
	picture(self, Rect2(left, y, 184, 72), Art.LOGO)
	nav(["sound", "palette", "help"], left, y + 14, 44, 7)
	counts(Rect2(left, y + top_h, span, 48))
	var podium := minf(282, active_h * 0.264)
	var base := y + top_h + 51
	stage(Rect2(left - 4, base + 1, span * 0.493, podium))
	lineup(Rect2(left + span * 0.49, base + 3, span * 0.51, podium - 62))
	practice(Rect2(left + span * 0.49, base + podium - 52, span * 0.51, 48))
	var panel_y := base + podium + 3
	kit(Rect2(left, panel_y, span, y + active_h - panel_y - 72))
	footer(Rect2(left, y + active_h - 65, span, 60))


func counts(r: Rect2) -> void:
	var width := (r.size.x - 10) * 0.5
	for i in 2:
		var field := "teams" if i else "count"
		var key := "TEAMS" if i else "PLAYERS"
		var num: int = draft[field]
		var pane := box(self, Rect2(r.position.x + i * (width + 10), r.position.y, width, r.size.y), shape(Color("#0a1942ee"), 15, BORDER, 2, 2))
		var size_px := r.size.y - 10
		var number_width := 40 if portrait else 54
		var minus := width - 2 * size_px - number_width - 6
		label(pane, Rect2(12, 0, minus - 16, r.size.y), key, 20 if portrait else 25, MUTED, HEAD, LEFT)
		label(pane, Rect2(minus + size_px, 0, number_width, r.size.y), str(num) if num else "OFF", 23 if portrait else 27, GOLD, HEAD)
		for sign in [-1, 1]:
			var x := minus if sign < 0 else width - size_px - 6
			var b := selection(pane, Rect2(x, 5, size_px, size_px), "", field, sign, false)
			b.disabled = num + sign < (0 if i else 2) or num + sign > ((draft.count >> 1) if i else 10)
			var glyph := "minus" if sign < 0 else "plus"
			symbol(b, Rect2(size_px * 0.21, size_px * 0.21, size_px * 0.58, size_px * 0.58), glyph, BORDER if b.disabled else WHITE)
			b.accessibility_name = ("Fewer " if sign < 0 else "More ") + key.to_lower()


func stage(r: Rect2) -> void:
	var dim := minf(r.size.x, r.size.y)
	var center := r.get_center()
	var podium_y := center.y + dim * 0.335
	picture(self, Rect2(center - Vector2.ONE * dim * 0.715, Vector2.ONE * dim * 1.43), GLOW)
	var platform := dim * 0.94
	picture(self, Rect2(center.x - platform * 0.5, podium_y - platform * 0.106, platform, platform * 0.27344), STAGE)
	# Leave room above the high bun through the full idle animation.
	var side := dim * 0.875
	preview = picture(self, Rect2(center.x - side * 0.535, podium_y - side * 0.943, side, side), Art.player(entry.look, selected + 1))
	top = preview.position.y
	for i in 7:
		var angle := i * 2.52
		var offset := Vector2(cos(angle) * 0.435, sin(angle) * 0.375) * dim
		var d := dim * (0.023 + (i % 3) * 0.012)
		symbol(self, Rect2(center + offset - Vector2.ONE * d * 0.5, Vector2.ONE * d), "star", Color("#d3faffcf") if i % 2 else GOLD)


func lineup(r: Rect2) -> void:
	var mobile_layout := portrait and r.size.x < 270
	var pane := box(self, r, shape(Color("#081637e8"), 17, Color("#516fae"), 2, 2))
	var columns := 5
	if mobile_layout and draft.count <= 6:
		columns = 3
	var rows := ceili(float(draft.count) / columns)
	var header := 31.0 if portrait or short else 38.0
	tag(pane, Rect2(0, 1, r.size.x, header), "YOUR LINEUP", GOLD, 18 if portrait else 22)
	var cell_h := (r.size.y - header - 8) / rows
	var cell_w := minf((r.size.x - 16) / mini(draft.count, columns), cell_h * 1.24)
	var gap := 3.0 if mobile_layout else 6.0
	for i in draft.count:
		@warning_ignore("integer_division")
		var line: int = i / columns
		var count := mini(columns, draft.count - line * columns)
		var x: float = (r.size.x - count * cell_w) * 0.5 + (i % columns) * cell_w
		var slot := Rect2(x + gap * 0.5, header + line * cell_h + 1, cell_w - gap, cell_h - 3)
		var data: Dictionary = draft.members[i]
		var color := Art.jersey(data)
		var b := selection(pane, slot, "", "selected", i, i == selected)
		b.add_theme_stylebox_override("normal", shape(NAVY.lerp(color, 0.42 if i == selected else 0.18), 11,
			GOLD if i == selected else color.lerp(NAVY, 0.25), 3 if i == selected else 1))
		var show_name := slot.size.y > 62 and slot.size.x > 54
		var dim := minf(slot.size.x - 6, slot.size.y - (21 if show_name else 5))
		picture(b, Rect2((slot.size.x - dim) * 0.5, (slot.size.y - dim - (17 if show_name else 0)) * 0.5, dim, dim), Art.face(data.look, i + 1))
		var number := "T%d" % data.team if data.team else str(i + 1)
		var badge := box(b, Rect2(slot.size.x - 20, 2, 19, 18), shape(INK, 7, color, 1))
		label(badge, Rect2(0, -1, 19, 19), number, 13, WHITE, HEAD)
		var name_tag: Label
		if show_name:
			name_tag = label(b, Rect2(4, slot.size.y - 22, slot.size.x - 8, 20), data.name, 14, WHITE)
		lineup_names.append(name_tag)
		b.accessibility_name = "Edit " + data.name


func practice(r: Rect2) -> void:
	var b := button(self, r, "", "practice", null, "action")
	b.accessibility_name = "Practice shooting"
	var px := 19 if portrait else 25
	var span := minf(r.size.x - 20, BOLD.get_string_size("SHOOTAROUND", LEFT, -1, px).x + 41)
	var x := (r.size.x - span) * 0.5
	var icon_size := 24 if portrait else 30
	symbol(b, Rect2(x, (r.size.y - icon_size) * 0.5 - 4, icon_size, icon_size), "aim", SKY)
	label(b, Rect2(x + icon_size + 5, -4, span - icon_size - 5, r.size.y), "SHOOTAROUND", px, WHITE, BOLD)


func kit(r: Rect2) -> void:
	var parent := box(self, r, skin("panel"))
	var margin := 13.0 if portrait or short else 22.0
	var width := r.size.x - margin * 2
	var header := 49.0 if portrait or short else 63.0
	var y := margin * 0.72
	var rand_size := header - 5
	var gender_width := minf(196, width * 0.34)
	var name_width := width - gender_width - rand_size - 15
	make_name(parent, Rect2(margin, y + 2, name_width, header - 4))
	for i in 2:
		var key := "girl" if i else "boy"
		selection(parent, Rect2(margin + name_width + 7 + gender_width * 0.5 * i, y + 3, gender_width * 0.5 - 3, header - 6),
			key.to_upper(), "gender", key, entry.look.gender == key, 19 if portrait else 22)
	var randomize := selection(parent, Rect2(r.size.x - margin - rand_size, y + 2, rand_size, rand_size), "", "random", 0, false)
	randomize.tooltip_text = "Randomize appearance"
	randomize.accessibility_name = randomize.tooltip_text
	symbol(randomize, Rect2(Vector2.ONE * rand_size * 0.2, Vector2.ONE * rand_size * 0.6), "shuffle", GOLD)
	y += header + (5.0 if portrait or short else 9.0)
	var items := ["skin", "hair", "hairColor", "uniform", "shoes", "shoeColor"]
	if draft.teams:
		items.push_front("team")
	var space := r.size.y - y - margin - 6
	var unit := space / (items.size() + 0.44)
	for field in items:
		var row_height := unit * (1.22 if field in ["hair", "shoes"] else 1.0)
		options(parent, Rect2(margin, y, width, row_height), field)
		y += row_height


func make_name(parent: Node, r: Rect2) -> void:
	var item := LineEdit.new()
	name_input = item
	item.name = "PlayerName"
	item.max_length = 14
	item.placeholder_text = "Player %d" % (selected + 1)
	item.text = entry.name
	item.accessibility_name = "Player name"
	item.select_all_on_focus = true
	item.add_theme_font_override("font", BODY)
	item.add_theme_font_size_override("font_size", 16 if portrait else 21)
	item.add_theme_color_override("font_color", WHITE)
	item.add_theme_color_override("caret_color", GOLD)
	item.add_theme_color_override("selection_color", Color("#245ac1"))
	var background := shape(NAVY, 12, BORDER, 2)
	background.content_margin_left = 12
	background.content_margin_right = 30
	item.add_theme_stylebox_override("normal", background)
	item.add_theme_stylebox_override("focus", shape(Color.TRANSPARENT, 12, SKY, 2))
	place(parent, item, r)
	symbol(item, Rect2(r.size.x - 29, (r.size.y - 19) * 0.5, 19, 19), "edit", MUTED)
	item.text_changed.connect(func(text: String):
		entry.name = text
		if lineup_names[selected]:
			lineup_names[selected].text = text)
	item.text_submitted.connect(func(_text: String): item.release_focus())


func options(parent: Node, r: Rect2, field: String) -> void:
	var titles := {"team": "TEAM", "skin": "SKIN TONE", "hair": "HAIRSTYLE", "hairColor": "HAIR COLOR",
		"uniform": "UNIFORM", "shoes": "SHOES", "shoeColor": "SHOE COLOR"}
	var data := {"team": range(1, draft.teams + 1), "skin": Book.SKINS, "hair": Book.HAIRSTYLES[entry.look.gender],
		"hairColor": Book.HAIR_COLORS, "uniform": Book.COLORS, "shoes": Book.SHOES, "shoeColor": Book.COLORS}
	var entries: Array = data[field]
	var width := 96.0 if portrait else minf(154, r.size.x * 0.25)
	var start := r.position.x + width
	var cell := (r.size.x - width) / entries.size()
	var center := r.get_center().y
	var style := field in ["hair", "shoes"]
	var side := minf(r.size.y - 6, cell - 2)
	var diameter := minf(44 if not portrait else 36, side)
	var selected_value: Variant = entry.team if field == "team" else entry.look[field]
	box(parent, Rect2(r.position, Vector2(r.size.x, 1)), shape(Color("#7eb7f333"), 0))
	label(parent, Rect2(r.position.x, r.position.y, width - 5, r.size.y), titles[field], 17 if portrait else (19 if short else 22), MUTED, HEAD, LEFT)
	for i in entries.size():
		var value: Variant = entries[i] if style or field == "team" else i
		var active: bool = value == selected_value
		var x := start + cell * (i + 0.5)
		if style:
			var sw := cell - 4
			var bh := r.size.y - 7
			var b := selection(parent, Rect2(x - sw * 0.5, center - bh * 0.5, sw, bh), "", field, value, active)
			if field == "hair":
				b.accessibility_name = value.capitalize()
				b.tooltip_text = b.accessibility_name
				var hair_look: Dictionary = entry.look.duplicate()
				hair_look.hair = value
				picture(b, Rect2(3, 3, sw - 6, bh - 6), Art.face(hair_look, selected + 1))
			else:
				var shoe := Art.layer("shoe/%s/%d" % [value, entry.look.shoeColor])
				var size_px := shoe.get_size()
				var single := Art.crop(shoe, Rect2(size_px.x * 0.5, 0, size_px.x * 0.5, size_px.y))
				picture(b, Rect2(4, 4, sw - 8, bh - 8), single)
			b.tooltip_text = str(value).capitalize()
			b.accessibility_name = b.tooltip_text
		else:
			var color: Color
			var title: String
			if field == "team":
				color = Color(Book.COLORS[i])
				title = "Team %d" % (i + 1)
			elif field in ["skin", "hairColor"]:
				color = Color(entries[i].base)
				title = entries[i].name
			else:
				color = Color(entries[i])
				title = Book.COLOR_NAMES[i]
			var rect := Rect2(x - diameter * 0.5, center - diameter * 0.5, diameter, diameter)
			var b := selection(parent, rect, "", field, value, active)
			b.tooltip_text = title
			b.accessibility_name = titles[field] + " " + title
			var radius := 9 if field in ["uniform", "shoeColor"] else 40
			b.add_theme_stylebox_override("normal", shape(color, radius, WHITE if active else color.lightened(0.39), 3 if active else 1, 2))
			b.add_theme_stylebox_override("hover", shape(color.lightened(0.09), radius, SKY, 3, 2))
			if field == "team":
				label(b, Rect2(0, 0, diameter, diameter), str(i + 1), 20, WHITE, HEAD, MID, true)
			elif active:
				symbol(b, Rect2(Vector2.ONE * diameter * 0.21, Vector2.ONE * diameter * 0.58), "check", INK if color.get_luminance() > 0.47 else WHITE)


func footer(r: Rect2) -> void:
	var width := minf(214, r.size.x * (0.36 if portrait else 0.34))
	var cancel := (49.0 if portrait else 102.0) if draft.editing else 0.0
	var b := selection(self, Rect2(r.position.x, r.position.y, width, r.size.y - 5), "", "assist", 0, draft.assist)
	b.accessibility_name = "Easy mode " + ("on" if draft.assist else "off")
	b.tooltip_text = "Easy · Automatic aim and a wide release window" if draft.assist else "Standard · Set your own aim and arc"
	var px := 17 if portrait else 21
	label(b, Rect2(6, 0, width - 58, r.size.y - 5), "EASY MODE", px, GOLD if draft.assist else MUTED, HEAD)
	var track := box(b, Rect2(width - 49, (r.size.y - 28) * 0.5, 40, 23), shape(GOLD if draft.assist else BORDER, 12))
	box(track, Rect2(20 if draft.assist else 3, 3, 17, 17), shape(INK if draft.assist else WHITE, 9))
	if draft.editing:
		if portrait:
			icon_button(self, Rect2(r.position.x + width + 5, r.position.y + 2, 43, r.size.y - 9), "back", "Cancel", "cancel", null, "plain")
		else:
			button(self, Rect2(r.position.x + width + 7, r.position.y, cancel - 7, r.size.y - 5), "CANCEL", "cancel")
	var valid := C.valid_teams(roster(draft), draft.teams)
	var title := ("NEW GAME" if draft.editing else "START GAME") if valid else "2+ PER TEAM"
	var start := button(self, Rect2(r.position.x + width + cancel + 8, r.position.y, r.size.x - width - cancel - 8, r.size.y), title, "start", null, "primary", 23 if portrait else 31)
	start.disabled = not valid
	if not valid:
		start.get_child(0).add_theme_color_override("font_color", GOLD)
		start.tooltip_text = "Each team needs at least two players."


func _process(delta: float) -> void:
	if is_instance_valid(preview) and not prefs.reduced:
		phase += delta
		preview.position.y = top - 0.009 * preview.size.y * absf(sin(phase * 2.56))
