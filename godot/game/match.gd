extends "res://game/effects.gd"
## Authoritative turn state. No scene, browser, or frame timing dependencies.

const Challenges := preload("res://game/challenges.gd")
const WILD := ["shield", "reroll", "stop", "rebound", "bank"]
const SAVE_VERSION := 5
var challenge: Challenges
var notice := ""


func start(lineup: Array, teams: int = 0) -> bool:
	if not C.valid_teams(lineup, teams):
		return false
	var players := []
	for i in lineup.size():
		players.append(player_entry(i, lineup[i]))
	g = {
		"version": SAVE_VERSION, "players": players, "teamCount": teams, "spent": [], "goldenCard": null,
		"active": 0, "round": 1, "phase": "roll", "dice": [0], "path": [], "shots": [], "penalty": null,
		"modifier": 0, "challenge": null, "followUps": [], "passTo": null, "resumeAfter": null, "loanFrom": null,
		"aged": false, "reason": "", "rerolled": false, "changed": false, "rebound": false, "doubles": false,
		"golden": [],
	}
	notice = ""
	challenge = null
	board = C.layout(players.size())
	var available := range(board.size()).filter(func(i): return board[i] == "yellow")
	for i in 3:
		var cell: int = pick(available)
		g.golden.append(cell)
		available.erase(cell)
	return true


func team_progress(team: int) -> Dictionary:
	var ready := 0
	var size := 0
	var finished := 0
	for player in g.players:
		if player.team == team:
			size += 1
			ready += int(unlocked(player))
			finished += int(player.finished)
	return {"size": size, "ready": ready, "finished": finished,
		"won": team > 0 and ready == size and finished >= C.TEAM_SIZE}


func check_victory() -> bool:
	if g.teamCount:
		for i in [g.active] + range(g.players.size()):
			if team_progress(g.players[i].team).won:
				g.active = i
				g.phase = "won"
				return true
	return false


func opponent() -> int:
	var first := -1
	for j in range(1, g.players.size()):
		var i: int = (g.active + j) % g.players.size()
		if g.teamCount > 1 and g.players[i].team == current().team:
			continue
		if first < 0:
			first = i
		if not g.players[i].finished:
			return i
	return first


func move_picker() -> int:
	return opponent() if current().opponentTurns and g.phase in ["roll", "move"] else g.active


func die_count() -> int:
	var p := current()
	if p.foul or p.turnover:
		return 2
	return 3 if p.lowest else 1


func roll_modifier() -> int:
	var p := current()
	return p.bonus - (1 if p.sprained and die_count() == 1 else 0)


func dice_total() -> int:
	if g.dice.size() == 3:
		return g.dice.min()
	var value := 0
	for face in g.dice:
		value += face
	return value


func remaining() -> int:
	return maxi(1, dice_total() + g.modifier) - g.path.size() + 1


func roll_dice(count: int) -> Array:
	var dice := []
	for i in count:
		dice.append(rng.randi_range(1, 6))
	return dice


func roll() -> bool:
	if g.phase != "roll":
		return false
	var p := current()
	g.dice = roll_dice(die_count())
	var modifier := roll_modifier()
	if p.foul:
		p.foul -= 1
		if g.dice[0] != g.dice[1]:
			g.reason = "Foul Trouble · %d attempts left" % p.foul if p.foul else "Third miss. The bench penalty is over."
			g.phase = "end"
			return true
		g.doubles = true
		p.foul = 0
	elif p.turnover:
		p.turnover = false
		var other := opponent()
		if g.players[other].finished:
			g.phase = "end"
			g.reason = "Turnover · No other active player."
			return true
		g.loanFrom = g.active
		g.active = other
	else:
		p.lowest = false
	g.modifier = modifier
	p.bonus = 0
	begin_move()
	return true


func begin_move() -> void:
	g.phase = "move"
	g.path = [current().cell]
	if legal_moves().is_empty():
		g.phase = "end"
		g.reason = "Full-Court Press · No backward step available." if current().press else "No open step available."


func legal_moves() -> Array:
	var moves := []
	if g.phase == "move":
		var p := current()
		for dz in range(-1, 2):
			if (p.horizontal and dz != 0) or (not p.horizontal and p.press and dz != 1):
				continue
			for dx in range(-1, 2):
				var cell := C.neighbor(p.cell, dx, dz)
				if cell >= 0 and occupant(cell, g.active) < 0:
					moves.append(cell)
	return moves


func step(cell: int) -> bool:
	var options := legal_moves()
	if cell not in options:
		return false
	var p := current()
	if p.loose:
		cell = pick(options)
	p.trail.append(p.cell)
	g.path.append(cell)
	p.cell = cell
	if not remaining() or (cell == C.FINISH and unlocked(p)) or not legal_moves().size():
		land()
	return true


func can_shoot() -> bool:
	return g.phase == "move" and g.path.size() > 1 and current().cell in C.SHOTS and needs_shots(current())


func stop_to_shoot() -> bool:
	if not can_shoot():
		return false
	g.phase = "shoot"
	return true


func can_move_instead() -> bool:
	return g.phase == "shoot" and not g.challenge and not g.shots.size() and not g.path.size() and current().cell in C.SHOTS and g.dice == [0]


func move_instead() -> bool:
	if not can_move_instead():
		return false
	g.phase = "roll"
	return true


func collect_yellow(p: Dictionary) -> void:
	if p.cell in g.golden:
		var id: String = pick(Book.GOLD.keys())
		g.goldenCard = id
		if id == "fire":
			p.heat = 5
		else:
			p.powers[id] += 1
		g.golden.erase(p.cell)
		g.phase = "card"
		return
	if p.heat < 5:
		p.heat += 1
		g.reason = "+1 Heat · %d/5" % p.heat
	else:
		g.reason = "Heat Meter full · Spend your flames"
	g.phase = "end"


func land() -> void:
	var p := current()
	var cell: int = p.cell
	var color: String = board[cell]
	if cell % C.COLS == 0:
		p.sprints &= ~1
	if cell % C.COLS == C.COLS - 1:
		p.sprints &= ~2
	if cell == C.FINISH and unlocked(p):
		p.finished = true
		g.phase = "won" if not g.teamCount or team_progress(p.team).won else "end"
	elif stop_to_shoot():
		return
	elif cell in g.spent:
		var exhausted := color != "yellow"
		for i in board.size():
			if board[i] == color and i not in g.spent:
				exhausted = false
				break
		g.reason = "All %s spaces used · Goal credit only" % color if exhausted and credit_color(p, color) else "Space already used"
		g.phase = "end"
	elif color in ["yellow", "red", "orange"]:
		g.spent.append(cell)
		if color == "yellow":
			collect_yellow(p)
		else:
			credit_color(p, color)
			g.phase = "card"
			if color == "red":
				g.penalty = pick(Book.RED.keys())
			else:
				start_challenge(rng.randi_range(1, 40))
	else:
		g.phase = "end"
		if cell == C.FINISH:
			g.reason = "Complete your goals to unlock Finish"
	if g.phase == "end":
		check_victory()


func start_challenge(id: int, replay: Dictionary = {}) -> bool:
	challenge = Challenges.new()
	challenge.g = g
	challenge.board = board
	challenge.rng = rng
	return challenge.start(id, replay)


func shooter() -> int:
	return g.challenge.shot.player if g.challenge else g.active


func spot() -> int:
	return g.challenge.shot.spot if g.challenge else C.SHOTS.find(current().cell)


func begin_challenge_shot() -> bool:
	if g.phase != "card" or not g.challenge or g.challenge.done or not g.challenge.has("shot"):
		return false
	g.phase = "shoot"
	return true


func shoot(result: Dictionary) -> bool:
	if g.phase != "shoot" or not result.get("made") is bool:
		return false
	if g.challenge:
		var shot := {"made": result.made, "banked": result.get("banked", false), "swish": result.get("swish", false)}
		if not challenge.answer(shot):
			return false
		g.phase = "card"
		return true
	var p := current()
	g.shots.append(result.made)
	record_shot(p, result, g.shots)
	if g.teamCount and team_progress(p.team).won:
		g.phase = "won"
	elif g.shots.size() >= (3 if g.rebound else 2) or not needs_shots(p):
		g.phase = "end"
	return true


func spend_heat(id: String) -> bool:
	var p := current()
	if id not in Book.HEAT or p.heat < Book.HEAT[id].cost or g.challenge or g.phase == "won" or p.finished:
		return false
	if g.phase == "card" and not (g.penalty and id == "shield"):
		return false
	if id == "moves":
		if g.phase == "move":
			g.modifier = maxi(g.modifier, 1 - dice_total()) + 2
		else:
			p.bonus += 2
	else:
		p.powers[id] += 1
	p.heat -= Book.HEAT[id].cost
	if g.phase == "end" and board[p.cell] == "yellow" and p.cell in g.spent:
		g.reason = "%s · %d/5 Heat" % ["+2 moves next roll" if id == "moves" else Book.HEAT[id].name + " saved", p.heat]
	return true


func ticket_options() -> Array:
	var p := current()
	return ["red", "orange"].filter(func(color): return p[color + "Count"] < goal(p, color))


func can_use(id: String) -> bool:
	var p := current()
	if not p.powers.get(id, 0) or p.finished:
		return false
	match id:
		"touch":
			return g.phase == "shoot" and not g.challenge and not p.goldenTouch and p.makes < goal(p, "makes")
		"perfect", "pass":
			return g.phase == "roll" and not p.foul and not p.turnover and (id == "perfect" or needs_shots(p))
		"ticket", "clean":
			return g.phase in ["roll", "move", "shoot", "end"] and not g.challenge and (ticket_options().size() if id == "ticket" else active_penalties(p).size()) > 0
		"shield":
			return g.phase == "card" and g.penalty != null
		"mvp":
			return g.phase != "won" and not g.challenge
		"rebound":
			return g.phase == "end" and g.shots.size() == 2 and needs_shots(p)
		"stop", "bank":
			return g.phase == "move" and g.path.size() > 1
		"reroll", "change":
			return g.phase == "move" and g.path.size() == 1 and not g.rerolled and not g.changed and not g.doubles
	return false


func activate(id: String, value: Variant = null) -> bool:
	if not can_use(id):
		return false
	var p := current()
	match id:
		"touch":
			p.goldenTouch = true
		"perfect":
			if not value is int or value < 1 or value > 12:
				return false
			g.dice = [value] if value <= 6 else [6, value - 6]
			g.changed = true
			begin_move()
		"ticket":
			if value not in ticket_options() or not credit_color(p, value, false):
				return false
			check_victory()
		"pass":
			if value not in C.SHOTS or p.cell == value:
				return false
			var other := occupant(value)
			if other >= 0:
				swap(g.active, other)
			else:
				relocate(g.active, value)
			g.path = [value]
			g.phase = "shoot"
		"clean":
			for key in active_penalties(p):
				clear_penalty(p, key)
			if g.phase == "shoot" and not needs_shots(p):
				g.phase = "end"
			check_victory()
		"mvp":
			if value not in WILD:
				return false
			p.powers[value] += 1
		"change":
			if not value is Dictionary or value.get("index") not in range(g.dice.size()) or value.get("face") not in range(1, 7):
				return false
			g.dice[value.index] = value.face
			g.changed = true
		"reroll":
			g.dice = roll_dice(g.dice.size())
			g.rerolled = true
		"stop", "bank":
			if id == "bank":
				p.bonus += remaining()
			land()
		"rebound":
			g.rebound = true
			g.phase = "shoot"
		"shield":
			return next_turn(true)
	p.powers[id] -= 1
	return true


func age() -> void:
	if g.aged:
		return
	g.aged = true
	if g.loanFrom != null:
		return
	var p := current()
	if p.horizontal:
		p.horizontal -= 1
	elif p.press and g.path.size():
		p.press -= 1
	if p.opponentTurns:
		p.opponentTurns -= 1
	if g.path.size():
		p.loose = false


func resolve_red(block: bool) -> void:
	if block:
		current().powers.shield -= 1
		g.reason = "Penalty blocked. Red credit kept."
	elif g.penalty == "flagrant":
		var options := Book.RED.keys()
		options.erase("flagrant")
		var first: String = pick(options)
		options.erase(first)
		g.followUps = [first, pick(options)]
		g.reason = "Two separate penalties"
	else:
		g.reason = apply_red(g.penalty)
	notice = g.reason
	g.lastRed = g.reason
	g.penalty = g.followUps.pop_front()


func advance() -> void:
	var cursor: int = g.active
	if g.resumeAfter != null:
		cursor = g.resumeAfter
	elif g.loanFrom != null:
		cursor = g.loanFrom
	var early: Variant = g.passTo
	g.passTo = null
	g.resumeAfter = null
	g.loanFrom = null
	if early != null and not g.players[early].finished and not g.players[early].get("playedEarly", false) and not g.players[early].skip:
		g.resumeAfter = cursor
		g.active = early
		current().playedEarly = true
		return
	g.active = cursor
	for _i in range(3 * g.players.size()):
		g.active = (g.active + 1) % g.players.size()
		if g.active == 0:
			g.round += 1
		var p := current()
		if p.finished:
			continue
		if p.get("playedEarly", false):
			p.erase("playedEarly")
			continue
		if not p.skip:
			return
		p.skip = false
		if p.horizontal:
			p.horizontal -= 1
		notice = "%s skips a turn" % p.name


func next_turn(block := false) -> bool:
	if g.phase not in ["card", "end"] or (g.challenge and not g.challenge.done):
		return false
	if block and not can_use("shield"):
		return false
	notice = ""
	age()
	if g.penalty:
		resolve_red(block)
		if g.penalty:
			return true
	g.challenge = null
	challenge = null
	g.goldenCard = null
	g.erase("legacyCard")
	if check_victory():
		return true
	advance()
	var p := current()
	g.phase = "shoot" if p.cell in C.SHOTS and needs_shots(p) else "roll"
	g.merge({
		"path": [], "dice": [0], "shots": [], "modifier": 0, "aged": false, "reason": "",
		"changed": false, "rerolled": false, "doubles": false, "rebound": false,
	}, true)
	return true
