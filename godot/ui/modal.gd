extends "res://ui/view.gd"

const POWER_INFO := {
	"shield": "Block a red penalty and keep the landing credit.",
	"reroll": "Roll again before taking a step. You keep the new roll.",
	"change": "Set one die before taking a step.",
	"stop": "After at least one step, finish the move on your current tile.",
	"bank": "Stop early and add the unused steps to your next roll.",
	"rebound": "After two attempts, take a third shot if you still need threes.",
	"mvp": "Exchange for a shield, reroll, Early Stop, Offensive Rebound or Move Bank.",
}
var panel: Panel
var scroll: ScrollContainer
var body: Control
var width := 0.0
var y := 0.0
var locked := false
var game: Game
var g: Dictionary
var p: Dictionary
var state: Dictionary
var kind: String
var primary: Button


func build(mode: String, model: Game, info: Dictionary) -> void:
	game = model
	if game:
		g = game.g
		p = game.current()
	kind = mode
	state = info
	locked = mode in ["card", "victory", "conflict", "handoff"]
	var private_turn := mode == "card" and privacy().size() > 0
	mouse_filter = MOUSE_FILTER_STOP
	box(self, Rect2(0, 0, w, h), shape(Color("#061135fb") if private_turn else Color("#010421c7"), 0))
	var wide := mode in ["trophy", "help", "guide", "powers", "victory"]
	var outer := minf(620 if wide else 520, w - 29)
	panel = box(self, Rect2(0, 0, outer, 100), skin("panel"))
	var pad := 18 if portrait else 24
	width = outer - 2 * pad - 14
	scroll = ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.follow_focus = true
	place(panel, scroll, Rect2(pad, 17, width + 14, 100))
	body = group(scroll, Rect2(0, 0, width, 1))
	if not locked:
		icon_button(panel, Rect2(outer - 57, 12, 42, 42), "close", "Close", "close")
	match mode:
		"card": card()
		"handoff":
			var loan: bool = g.loanFrom != null
			headline("Pass to " + g.players[game.move_picker()].name, "Turnover · Bonus move" if loan else "Ankle Breaker")
			avatar(game.move_picker())
			paragraph("Move %s’s piece. Regular turns still follow." % p.name if loan else "Choose each step for %s. Hand back the device for shots." % p.name)
			choice("Choose moves", "accept_moves", null, true)
		"victory": standings(true)
		"trophy": standings(false)
		"powers": inventory()
		"power_choice": power_choice()
		"heat": heat()
		"help": help()
		"palette": palette()
		"guide": guide()
		"conflict":
			headline("Game updated", "ANOTHER TAB SAVED THIS MATCH")
			paragraph("Reload the latest turn to keep playing on this device.")
			choice("Reload game", "reload", null, true)
	var total := ceili(y + 6)
	var visible_height := minf(total, h - 86)
	body.size = Vector2(width, total)
	body.custom_minimum_size = body.size
	scroll.size = Vector2(width + 14, visible_height)
	panel.size.y = visible_height + 44
	panel.position = ((size - panel.size) * 0.5).round()
	if total <= visible_height:
		scroll.position.x += 7
	if not prefs.reduced:
		panel.pivot_offset = panel.size * 0.5
		panel.scale = Vector2.ONE * 0.966
		create_tween().tween_property(panel, "scale", Vector2.ONE, 0.12).set_trans(Tween.TRANS_SINE)


func headline(title: String, eyebrow: String, color := GOLD) -> void:
	var pad := 0 if locked else 38
	tag(body, Rect2(pad, y, width - 2 * pad, 30), eyebrow.to_upper(), color, 19)
	y += 28
	label(body, Rect2(0, y, width, 61), title.to_upper(), 45 if not portrait else 39, WHITE, HEAD, MID, true)
	y += 67


func subhead(text: String, color := GOLD) -> void:
	y += 6
	label(body, Rect2(1, y, width - 2, 33), text.to_upper(), 23, color, HEAD, LEFT)
	y += 35


func paragraph(text: String, tint := MUTED, align := MID, px := 17) -> void:
	if text.is_empty():
		return
	var lines := BODY.get_multiline_string_size(text, align, width - 6, px, -1, TextServer.BREAK_MANDATORY | TextServer.BREAK_WORD_BOUND | TextServer.BREAK_ADAPTIVE)
	var height := ceilf(lines.y * 1.14) + 3
	var item := text_block(body, Rect2(2, y, width - 4, height), text, px, tint, align)
	item.vertical_alignment = VERTICAL_ALIGNMENT_TOP
	y += height + 7


func choice(text: String, action: String, value: Variant = null, main := false, selected := false) -> Button:
	var height := 65.0 if main else 53.0
	var item := button(body, Rect2(1, y + 3, width - 2, height), text.to_upper() if main else text, action, value,
		"primary" if main else ("selected" if selected else "plain"), 24 if main else 22)
	if main:
		primary = item
	y += height + 11
	return item


func privacy() -> Dictionary:
	if not g.get("challenge"):
		return {}
	if g.challenge.done:
		return g.challenge.get("privacy", {})
	return game.challenge.prompt.privacy


func avatar(i: int) -> void:
	var who: Dictionary = g.players[i]
	var dim := 123 if short else 156
	var x := (width - dim) * 0.5
	box(body, Rect2(x, y, dim, dim), shape(NAVY.lerp(Art.jersey(who), 0.4), 86, Art.jersey(who).lightened(0.32), 3))
	picture(body, Rect2(x + 6, y + 4, dim - 12, dim - 12), Art.face(who.look, i + 1))
	y += dim - 8
	var text := "#%d" % (i + 1)
	if who.team:
		text += "   ·   TEAM %d" % who.team
	tag(body, Rect2(0, y, width, 33), text, GOLD, 22)
	y += 40


func private_card(info: Dictionary, c: Dictionary, card_info: Dictionary) -> void:
	var stage: String = info.stage
	var title: String = card_info.name
	if stage in ["pick", "shot"]:
		var i: int = info.player
		var person: Dictionary = g.players[i]
		if stage == "shot" or not state.get("ready", false):
			headline(person.name, "PASS TO" if stage == "pick" else "RETURN TO THE SHOOTER")
			avatar(i)
			paragraph(title, SKY)
			if stage == "shot":
				paragraph("Predictions are locked. Everyone can watch this shot.")
				choice("Take the shot", "challenge_shot", null, true)
			else:
				paragraph("Everyone else, look away. Tap when only you can see the screen.")
				choice("I’m ready", "ready", null, true)
		else:
			headline(title, "%s   ·   ROUND %d" % [person.name, info.round])
			paragraph(game.challenge.prompt.text, WHITE)
			var options: Dictionary = game.challenge.prompt.choices
			for key in options:
				var active: bool = state.get("selection") == key
				var b := choice(options[key], "select_private", key, false, active)
				if active:
					symbol(b, Rect2(width - 44, 13, 25, 25), "check", MINT)
			var button_lock := choice("Lock in", "lock", null, true)
			button_lock.disabled = not options.has(state.get("selection"))
			if button_lock.disabled:
				button_lock.get_child(0).add_theme_color_override("font_color", MUTED)
	elif stage == "ready":
		headline("Ready to reveal", title)
		paragraph("Gather everyone around the screen to see the results.")
		choice("Reveal results", "answer", "reveal", true)
	else:
		headline(title, "ROUND %d   ·   RESULTS" % info.round)
		paragraph(c.result if c.done else game.challenge.prompt.text, WHITE)
		for entry in info.rows:
			var person: Dictionary = g.players[entry.player]
			var line := box(body, Rect2(1, y, width - 2, 68), shape(NAVY, 12, BORDER, 1))
			picture(line, Rect2(8, 8, 52, 52), Art.face(person.look, entry.player + 1))
			label(line, Rect2(70, 5, width - 180, 27), person.name, 18, WHITE, BODY, LEFT)
			label(line, Rect2(width - 114, 5, 102, 27), entry.outcome, 17, MINT if entry.win else GOLD, BODY, RIGHT)
			var result: String = entry.choice
			if entry.get("reward"):
				result += "   ·   " + entry.reward
			label(line, Rect2(70, 32, width - 82, 28), result, 16, MUTED, BODY, LEFT)
			y += 75
		choice("Continue", "next" if c.done else "answer", "continue", true)


func card() -> void:
	if g.penalty:
		var data: Dictionary = Book.RED[g.penalty]
		headline(data.name, "RED PENALTY   ·   " + p.name, Color("#ff8383"))
		paragraph(data.description, WHITE)
		if g.aged:
			paragraph(g.reason + " · Flagrant Foul %d/2" % (2 - g.followUps.size()), GOLD)
		if game.can_use("shield"):
			choice("Use Red Penalty Shield", "use", "shield")
		elif p.heat >= 4:
			choice("Spend 4 Heat to block", "heat_shield")
		if p.powers.mvp:
			choice("Trade MVP Wild Card for a shield", "mvp_shield")
		choice("Draw two penalties" if g.penalty == "flagrant" else "Accept penalty", "next", null, true)
	elif g.goldenCard:
		var data: Dictionary = Book.GOLD[g.goldenCard]
		headline(data.name, "GOLDEN SQUARE   ·   " + p.name)
		paragraph(data.description, WHITE)
		paragraph("Heat Meter filled!" if g.goldenCard == "fire" else "Saved to Power-ups", MINT)
		choice("Continue", "next", null, true)
	elif g.challenge:
		var c: Dictionary = g.challenge
		var data: Dictionary = Book.ORANGE[c.id]
		var info := privacy()
		if info.size():
			private_card(info, c, data)
			return
		headline(data.name, "CHALLENGE %d   ·   %s" % [c.id, p.name], Color("#ffad57"))
		if not c.done and not c.played:
			paragraph(data.description)
		var prompt: Dictionary = c if c.done else game.challenge.prompt
		if prompt.dice.size():
			dice(body, Rect2(0, y, width, 64), prompt.dice)
			y += 75
		if c.done:
			paragraph(c.result, WHITE)
			choice("Continue", "next", null, true)
		else:
			paragraph(prompt.text, WHITE, MID, 18)
			if c.has("shot"):
				choice("Take the shot", "challenge_shot", null, true)
			else:
				for key in prompt.choices:
					choice(prompt.choices[key], "answer", key, prompt.choices.size() == 1)


func inventory() -> void:
	headline("Power-ups", p.name)
	if p.goldenTouch:
		paragraph("Golden Touch is active. The next three counts twice.", GOLD)
	if p.bonus:
		paragraph("%+d moves on your next roll" % p.bonus, SKY)
	var shown := false
	for id in Book.POWERS:
		var n: int = p.powers[id]
		if n:
			shown = true
			var can := game.can_use(id)
			var title := "%s  ×%d" % [Book.POWERS[id], n]
			var b := choice(("Use   ·   " if can else "") + title, "use", id, false, can)
			b.disabled = not can
			paragraph(Book.GOLD[id].description if id in Book.GOLD else POWER_INFO[id], MUTED, LEFT, 15)
	if not shown:
		paragraph("Win challenges, find Golden Squares or spend Heat to collect power-ups.")
	subhead("Active penalties", Color("#ff8c96"))
	var effects := Game.active_penalties(p)
	if not effects:
		paragraph("None this turn.", MUTED, LEFT)
	for id in effects:
		subhead(effects[id], WHITE)
		var key: String = id.split(":")[0]
		paragraph(Book.RED[key].description, MUTED, LEFT, 16)
	choice("Back to game", "close", null, true)


func power_choice() -> void:
	var id: String = state.id
	headline(Book.POWERS[id], p.name)
	var options := {}
	match id:
		"ticket":
			for key in game.ticket_options():
				options[key] = key.capitalize() + " credit"
		"perfect":
			grid(range(1, 13), "activate", 4)
		"pass":
			for i in C.SHOTS.size():
				var cell: int = C.SHOTS[i]
				if cell != p.cell:
					var other := game.occupant(cell)
					options[cell] = Shot.SPOTS[i] + ("  ·  Swap with " + g.players[other].name if other >= 0 else "")
		"change":
			if g.dice.size() == 1 or state.has("die"):
				paragraph("Set your die to…" if g.dice.size() == 1 else "Set die %d to…" % (state.die + 1))
				grid(range(1, 7), "set_face", 3)
			else:
				for i in g.dice.size():
					choice("Die %d  ·  Showing %d" % [i + 1, g.dice[i]], "die", i)
		"mvp":
			for key in Game.WILD:
				options[key] = Book.POWERS[key]
	for key in options:
		choice(options[key], "activate", key)
	choice("Back to power-ups", "powers")


func grid(options: Array, action: String, cols: int) -> void:
	var cell := width / cols
	for i in options.size():
		button(body, Rect2((i % cols) * cell + 3, y, cell - 6, 53), str(options[i]), action, options[i])
		if (i + 1) % cols == 0:
			y += 61


func heat() -> void:
	headline("Heat Meter", "%s   ·   %d / 5" % [p.name, p.heat])
	for i in 5:
		var pic := symbol(body, Rect2(width * 0.5 - 122 + i * 49, y, 46, 46), "flame")
		if i >= p.heat:
			pic.modulate = Color("#6281b97a")
	y += 54
	paragraph("Land on fresh yellow tiles to collect Heat.")
	for id in Book.HEAT:
		var reward: Dictionary = Book.HEAT[id]
		var b := choice("%d Heat    ·    %s" % [reward.cost, reward.name], "spend", id)
		b.disabled = reward.cost > p.heat or p.finished
	choice("Back to game", "close", null, true)


func standings(won: bool) -> void:
	if won:
		var title: String = "Team %d" % p.team if p.team else p.name
		headline(title + " wins!", "CHAMPIONS   ·   ROUND %d" % g.round)
		symbol(body, Rect2(width * 0.5 - 41, y, 82, 82), "trophy", GOLD)
		y += 90
	else:
		headline("Scoreboard", "ROUND %d" % g.round)
	for team in (range(1, g.teamCount + 1) if g.teamCount else [0]):
		if team:
			var stats := game.team_progress(team)
			subhead("Team %d    ·    %d/%d ready    ·    %d finished" % [team, stats.ready, stats.size, stats.finished], Color(Book.COLORS[team - 1]).lightened(0.45))
		board_row(["PLAYER", "ORANGE", "RED", "3PT", "FINISH"], MUTED, true)
		for i in g.players.size():
			var member: Dictionary = g.players[i]
			if member.team != team:
				continue
			var line := [member.name]
			for field in ["orange", "red", "makes"]:
				line.append("%d/%d" % [member["makes" if field == "makes" else field + "Count"], Game.goal(member, field)])
			line.append("Done" if member.finished else ("Ready" if Game.unlocked(member) else "–"))
			board_row(line, GOLD if i == g.active else WHITE)
	if won:
		choice("Play again", "again", null, true)
	else:
		choice("Player select", "users", 0)
		choice("Back to game", "close", null, true)


func board_row(values: Array, tint: Color, header := false) -> void:
	var key_w := width * 0.34
	var step := (width - key_w) * 0.25
	box(body, Rect2(0, y, width, 1), shape(BORDER, 0))
	for i in 5:
		var x := key_w + (i - 1) * step if i else 0.0
		label(body, Rect2(x, y, step - 3 if i else key_w - 5, 37), values[i], 16, tint, HEAD if header else BODY, MID if i else LEFT)
	y += 38


func palette() -> void:
	headline("Arena style", "COURTSIDE")
	for id in ["classic", "neon", "sunset"]:
		var b := choice(id.capitalize(), "theme", id, false, id == prefs.theme)
		var colors: Array = preload("res://arena/geometry.gd").THEMES[id]
		for i in 3:
			box(b, Rect2(19 + i * 18, 11, 16, 31), shape(Color(colors[i + 2]), 4))
		if id == prefs.theme:
			symbol(b, Rect2(width - 45, 13, 25, 25), "check", MINT)


func help() -> void:
	headline("How to play", "HOOPIN’   ·   V2")
	var assist := bool(state.assist)
	choice("Shooting   ·   " + ("Easy" if assist else "Standard"), "assist", null, false, assist)
	choice("Reduced motion   ·   " + ("On" if prefs.reduced else "Off"), "reduced", null, false, prefs.reduced)
	subhead("Shoot")
	paragraph("Choose Direct for the rim or Bank for the glass. B switches shots. In Standard, adjust Aim with left and right, and Arc with up and down. Follow the orange hint until the target turns green.", WHITE, LEFT)
	paragraph("Hold Space, the court or the shoot button. Release in green. You can also tap to start the meter and tap again to shoot. The meter comes back. Escape cancels.", WHITE, LEFT)
	paragraph("Easy lines up the shot and gives you a wider, slower window. Switch modes above. Ice the Shooter hides the guides. Q and E change spots in shootaround. R resets your aim and arc.", MUTED, LEFT)
	if state.get("can_practice"):
		choice("Try shootaround", "practice")
	subhead("Race to Finish")
	paragraph("Roll one die each turn. Cards and powers can change the roll. Tap a lit tile or swipe one step. Use the arrows or Q, E, Z and C for diagonals. Space rolls, stops to shoot or ends your turn.", WHITE, LEFT)
	paragraph("Get one orange and one red credit, make four threes and clear extra goals. You may backtrack but cannot share a space. Finish stops you when you qualify.", MUTED, LEFT)
	paragraph("Stop early on any blue tile to shoot twice. Start your next turn there to shoot again or move instead. Challenge shots count only when a card says so.", MUTED, LEFT)
	subhead("Heat and cards")
	paragraph("Only your last tile counts. Yellow grants Heat. Each of the three stars awards a Golden Square card. Red brings a penalty, orange a challenge. Spent tiles turn gray for everyone. Once a color runs out, it can still grant a missing credit.", MUTED, LEFT)
	paragraph("For private choices, pass the device to the player shown. Tap a choice, lock it in, then reveal together. Leaving this screen clears an unlocked pick.", MUTED, LEFT)
	for key in ["red", "orange", "gold", "powers"]:
		choice({"red": "21 penalties", "orange": "40 challenges", "gold": "Golden Squares", "powers": "Power-ups"}[key], "guide", key)
	subhead("Teams")
	paragraph("Everyone on your team must meet their own goals. Two teammates must cross Finish. Finished players leave the court. Choose one team to win together.", MUTED, LEFT)
	choice("Got it", "close", null, true)


func guide() -> void:
	var key: String = state.id
	headline({"red": "Penalties", "orange": "Challenges", "gold": "Golden Squares", "powers": "Power-ups"}[key], "CARD GUIDE")
	var cards: Array = []
	match key:
		"orange": cards = Book.ORANGE.slice(1)
		"red": cards = Book.RED.values()
		"gold": cards = Book.GOLD.values()
		"powers":
			for id in POWER_INFO:
				cards.append({"name": Book.POWERS[id], "description": POWER_INFO[id]})
	for i in cards.size():
		subhead("%d   %s" % [i + 1, cards[i].name])
		paragraph(cards[i].description, MUTED, LEFT)
	choice("Back to rules", "help", null, true)
