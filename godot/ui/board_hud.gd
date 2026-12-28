extends "res://ui/view.gd"

const Board := preload("res://arena/board.gd")
var room: Rect2
var game: Game
var g: Dictionary
var p: Dictionary
var dice_views := []
var action_button: Button
var rolling := false


func build(model: Game, tossing := false) -> void:
	game = model
	g = model.g
	p = game.current()
	rolling = tossing
	# On a phone the blue corner spots and sidelines occupy the entire
	# width. Keep the dark side fades behind the desktop rails only.
	picture(self, Rect2(0, 0, w, h), SHOT_SHADE if portrait else BACKDROP, Color(1, 1, 1, 0.78), true)
	if portrait:
		var edge := 11
		var left := maxf(edge, (w - 660) * 0.5)
		var width := w - left * 2
		picture(self, Rect2(left, 9, minf(183, width - 266), 62), Art.LOGO)
		nav(["trophy", "users", "sound", "camera", "palette", "help"], left, 19, 40, 5)
		goals(Rect2(left, 78, width, 49))
		room = Rect2(6, 130, w - 12, h - 356)
		phone_turn(Rect2(left, h - 218, width, 204))
	else:
		var edge := clampf(w * 0.021, 21, 42)
		var rail := clampf(w * 0.196, 224, 270)
		var logo_h := minf(rail * 0.40, h * 0.135)
		picture(self, Rect2(edge, 14, rail, logo_h), Art.LOGO)
		nav(["sound", "camera", "palette", "help"], edge, 27, 48)
		var goals_h := 184.0 if short else 234.0
		var last := h - goals_h - 24
		var start := logo_h + 36
		room = Rect2(edge + rail + 12, h * 0.025, w - 2 * (edge + rail + 12), h * 0.94)
		score(Rect2(edge, start, rail, last - start - 18))
		goals(Rect2(edge + 4, last, rail - 8, goals_h))
		wide_turn(Rect2(w - edge - rail, h - (442 if short else 516), rail, 415 if short else 486))
	room = Rect2(room.position * scale, room.size * scale)


func score(r: Rect2) -> void:
	var header := 52.0
	var bottom := 44.0
	var team_h := 31.0 if g.teamCount else 0.0
	var row_h := 48.0 if short else 58.0
	var height := minf(r.size.y, header + bottom + team_h + g.players.size() * row_h + 18)
	var pane := box(self, Rect2(r.position, Vector2(r.size.x, height)), skin("panel"))
	var title := button(pane, Rect2(5, 4, r.size.x - 10, header), "", "trophy", null, "flat")
	title.accessibility_name = "Scoreboard and full standings"
	symbol(title, Rect2(9, 10, 32, 32), "trophy", GOLD)
	label(title, Rect2(49, 0, r.size.x - 91, header), "SCOREBOARD", 26, WHITE, HEAD, LEFT)
	symbol(title, Rect2(r.size.x - 44, 14, 23, 23), "next", MUTED)
	if g.teamCount:
		var t := game.team_progress(p.team)
		label(pane, Rect2(9, header + 3, r.size.x - 18, team_h), "T%d  ·  %d/%d ready  ·  %d finished" % [p.team, t.ready, t.size, t.finished], 14, MUTED)
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.follow_focus = true
	var area := Rect2(9, header + team_h + 6, r.size.x - 18, height - header - bottom - team_h - 17)
	place(pane, scroll, area)
	var width := area.size.x - (14 if g.players.size() * row_h > area.size.y else 0)
	var rows := group(scroll, Rect2(0, 0, width, row_h * g.players.size()))
	rows.custom_minimum_size = rows.size
	for i in g.players.size():
		var player: Dictionary = g.players[i]
		var active: bool = i == g.active
		var rect := Rect2(0, i * row_h, width, row_h - 4)
		var row := button(rows, rect, "", "users", i, "flat")
		var color := Art.jersey(player)
		row.accessibility_name = "Player Select · " + player.name
		row.tooltip_text = "Edit " + player.name
		if active:
			row.add_theme_stylebox_override("normal", shape(NAVY.lerp(color, 0.46), 11, color.lightened(0.32), 2, 1))
		var dim := rect.size.y - 7
		picture(row, Rect2(4, 3, dim, dim), Art.face(player.look, i + 1))
		var badge := box(row, Rect2(dim - 9, dim - 11, 21, 18), shape(INK, 8, color, 1))
		label(badge, Rect2(0, -1, 21, 18), "T%d" % player.team if player.team else str(i + 1), 13, WHITE, HEAD)
		label(row, Rect2(dim + 14, 0, width - dim - 81, rect.size.y), player.name, 17, WHITE if active else MUTED, BODY, LEFT)
		if player.finished:
			symbol(row, Rect2(width - 43, (rect.size.y - 23) * 0.5, 23, 23), "flag", MINT)
		else:
			picture(row, Rect2(width - 61, (rect.size.y - 20) * 0.5, 20, 20), Art.BALL)
			label(row, Rect2(width - 39, 0, 34, rect.size.y), "%d/%d" % [player.makes, Game.goal(player, "makes")], 21, WHITE, HEAD)
	scroll.set_deferred("scroll_vertical", maxi(0, int((g.active + 1) * row_h - area.size.y)))
	var players := button(pane, Rect2(10, height - bottom - 10, r.size.x - 20, bottom - 2), "", "users", 0, "flat")
	players.accessibility_name = "Player Select"
	symbol(players, Rect2(9, 9, 23, 23), "users", MUTED)
	label(players, Rect2(36, 0, r.size.x - 96, bottom), "%d PLAYERS" % g.players.size(), 19, MUTED, HEAD)
	symbol(players, Rect2(r.size.x - 49, 12, 18, 18), "edit", SKY)


func goals(r: Rect2) -> void:
	var top := r.position.y
	if not portrait:
		tag(self, Rect2(r.position.x, top, r.size.x, 34), "GAME GOALS", GOLD, 23)
		top += 37
	var ids := ["orange", "red", "makes", "finish"]
	var captions := ["Land on orange", "Land on red", "Make %d threes" % Game.goal(p, "makes"), "Reach Finish"]
	if g.teamCount and game.team_progress(p.team).finished >= 2 and not p.finished:
		captions[-1] = "Finish optional"
	for i in 4:
		var id: String = ids[i]
		var target := 1 if i == 3 else Game.goal(p, id)
		var value: int = int(p.finished) if i == 3 else (p.makes if i == 2 else p[id + "Count"])
		var done := value >= target
		var tile: Texture2D = Board.TILE["shot" if i == 2 else id]
		if portrait:
			var width := r.size.x / 4
			var b := button(self, Rect2(r.position.x + width * i + 2, top, width - 4, r.size.y), "", "trophy", null, "plain")
			b.accessibility_name = captions[i] + " %d/%d" % [value, target]
			picture(b, Rect2(7, 9, 31, 31), tile)
			if done:
				symbol(b, Rect2(width - 40, 12, 26, 26), "check", MINT)
			elif i == 3:
				symbol(b, Rect2(width - 41, 12, 25, 25), "flag" if Game.unlocked(p) else "lock", MUTED)
			else:
				label(b, Rect2(40, 0, width - 50, r.size.y), "%d/%d" % [value, target], 23, WHITE, HEAD)
		else:
			var unit := (r.size.y - 37) * 0.25
			var y := top + unit * (i + 0.5)
			var dim := minf(32, unit - 6)
			var picture_tile := picture(self, Rect2(r.position.x, y - dim * 0.5, dim, dim), tile)
			picture_tile.pivot_offset = picture_tile.size * 0.5
			picture_tile.rotation = -0.10
			label(self, Rect2(r.position.x + 44, y - 16, r.size.x - 89, 32), captions[i], 17, WHITE, BODY, LEFT, true)
			if done or target == 1:
				var circle := box(self, Rect2(r.end.x - 29, y - 13, 26, 26), shape(MINT if done else NAVY, 14, Color("#9ab3f6"), 2))
				if done:
					symbol(circle, Rect2(3, 3, 20, 20), "check", INK)
			else:
				label(self, Rect2(r.end.x - 45, y - 16, 45, 32), "%d/%d" % [value, target], 21, GOLD, HEAD)


func round_title() -> String:
	return ("TEAM %d   ·   " % p.team if p.team else "") + "ROUND %d" % g.round


func phone_turn(r: Rect2) -> void:
	var pane := box(self, r, skin("panel"))
	var width := r.size.x
	var first := width * 0.44
	tag(pane, Rect2(12, 8, first - 22, 25), round_title(), GOLD, 17)
	label(pane, Rect2(10, 31, first - 15, 40), p.name + "’s turn", 30, WHITE, HEAD)
	tools(pane, Rect2(first, 13, width - first - 12, 50))
	dice_views = dice(pane, Rect2(12, 78, first - 23, 70), faces(), counted())
	make_action(pane, Rect2(first, 80, width - first - 14, 68))
	text_block(pane, Rect2(14, 150, width - 28, 38), hint(), 14, MUTED)


func wide_turn(r: Rect2) -> void:
	var x := r.position.x
	var y := r.position.y
	var width := r.size.x
	tag(self, Rect2(x, y, width, 31), round_title(), GOLD, 21)
	label(self, Rect2(x - 4, y + 29, width + 8, 56), p.name + "’s turn", 40, WHITE, HEAD, MID, true)
	tools(self, Rect2(x, y + 97, width, 53))
	var action_y := y + (265 if short else 302)
	dice_views = dice(self, Rect2(x + 7, y + 160, width - 14, action_y - y - 182), faces(), counted())
	make_action(self, Rect2(x, action_y, width, 74))
	text_block(self, Rect2(x, action_y + 84, width, 60 if short else 83), hint(), 16 if short else 17, WHITE)


func faces() -> Array:
	if g.dice[0]:
		return g.dice
	return [5, 3, 4].slice(0, game.die_count())


func counted() -> int:
	return g.dice.find(g.dice.min()) if g.dice.size() == 3 and not rolling else -1


func tools(parent: Node, r: Rect2) -> void:
	var width := (r.size.x - 6) * 0.5
	var heat := button(parent, Rect2(r.position, Vector2(width, r.size.y)), "", "heat")
	heat.accessibility_name = "Heat Meter · %d of 5" % p.heat
	heat.tooltip_text = "Heat Meter · Trade flames for rewards"
	heat.disabled = p.finished
	var step := (width - 10) / 5
	for i in 5:
		var icon := symbol(heat, Rect2(5 + i * step, 4, step, r.size.y - 8), "flame")
		if i >= p.heat:
			icon.modulate = Color("#7998d285")
	var count := 0
	var usable := false
	for id in Book.POWERS:
		count += p.powers[id]
		usable = usable or game.can_use(id)
	var powers := button(parent, Rect2(r.position.x + width + 6, r.position.y, width, r.size.y), "", "powers", null, "selected" if usable else "plain")
	powers.accessibility_name = "Power-ups and penalties"
	powers.tooltip_text = powers.accessibility_name
	symbol(powers, Rect2(6, (r.size.y - 21) * 0.5, 20, 21), "bolt", GOLD)
	label(powers, Rect2(26, 0, width - 30, r.size.y), "POWERS %d" % count, 17 if portrait else 19, GOLD if usable else WHITE, HEAD)
	if Game.active_penalties(p).size():
		picture(powers, Rect2(width - 12, -5, 19, 19), Board.TILE.red)


func make_action(parent: Node, r: Rect2) -> void:
	var title := "ROLL 1 DIE"
	var style := "primary"
	if rolling:
		title = "ROLLING…"
	elif g.phase == "roll":
		if game.die_count() > 1:
			title = "ROLL %d DICE" % game.die_count()
	elif g.phase == "move":
		if game.can_shoot():
			title = "SHOOT NOW"
		else:
			style = "action"
			title = "%d MOVE%s LEFT" % [game.remaining(), "" if game.remaining() == 1 else "S"]
	elif g.phase == "end":
		title = "END TURN"
	elif g.phase == "won":
		title = "RESULTS"
	else:
		title = "SHOW CARD"
	action_button = button(parent, r, title, "action", null, style, 23 if portrait else 28)
	if style == "action" or rolling:
		action_button.mouse_default_cursor_shape = CURSOR_ARROW
		action_button.focus_mode = FOCUS_NONE


func hint() -> String:
	if rolling:
		return ""
	if g.phase == "end":
		if g.reason:
			return g.reason
		if game.can_use("rebound") or (g.shots.size() == 2 and Game.needs_shots(p) and p.powers.mvp):
			return "Use a power-up for a third shot"
		if g.shots.size() == 2 and Game.needs_shots(p) and p.heat >= 3:
			return "Spend 3 Heat for a third shot"
		if p.finished:
			return "Finished! Sit out the rest of the game."
		if g.shots.size():
			return "Shoot here or move next turn." if Game.needs_shots(p) else "Shooting complete! Move next turn."
		return "Pass the device to the next player"
	if g.phase not in ["move", "roll"]:
		return ""
	var info := []
	if game.move_picker() != g.active:
		info.append(g.players[game.move_picker()].name + " picks moves")
	if p.horizontal:
		info.append("Left or right only")
	elif p.press:
		info.append("Move toward Start")
	if p.loose:
		info.append("Random steps")
	if g.phase == "roll":
		if p.foul:
			info.append("Roll doubles to move")
		elif p.turnover:
			info.append("Turnover · " + g.players[game.opponent()].name + " moves")
		elif p.lowest:
			info.append("Lowest die counts")
		elif p.sprained:
			info.append("Sprained Ankle · %+d this roll" % game.roll_modifier())
		elif p.bonus:
			info.append("%+d moves this roll" % p.bonus)
		if Game.unlocked(p):
			info.append("Finish unlocked!")
		elif p.glass:
			info.append("Bank a three")
		elif p.pressure:
			info.append("Make two in a row")
		elif p.sprints:
			info.append("Stop on " + ["", "left sideline", "right sideline", "both sidelines"][p.sprints])
		if not info:
			info.append("Land on blue to shoot a three")
	elif game.can_shoot():
		info.push_front("Or keep moving · %d left" % game.remaining())
	elif g.loanFrom != null:
		info.append("Bonus move from " + g.players[g.loanFrom].name)
	elif g.dice.size() == 3:
		info.append("Lowest die counts")
	elif not info:
		info.append("Tap a highlighted tile or swipe one step")
	return " · ".join(info.slice(0, 2))


func toss(t: float) -> void:
	for i in dice_views.size():
		var item: TextureRect = dice_views[i]
		item.texture = DICE[(int(t * 12) * (1 + i) + i * 3) % 6]
		item.rotation = (-1 if i % 2 else 1) * TAU * t
		item.scale = Vector2.ONE * (1.0 + sin(t * PI) * 0.19)
