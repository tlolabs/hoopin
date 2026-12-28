extends RefCounted
## Match data uses the same plain JSON fields as v1. Effects are shared by
## regular turns and challenges so credits and movement have one definition.

const C := preload("res://game/court.gd")
const Book := preload("res://game/catalog.gd")
const PENDING := {
	"skip": "skip", "horizontal": "horizontal", "opponent": "opponentTurns", "lowest": "lowest",
	"waved": "waved", "turnover": "turnover", "foul": "foul", "press": "press", "technical": "technical",
	"pressure": "pressure", "loose": "loose", "glass": "glass", "sprints": "sprints", "ankle": "sprained",
}
const GOAL_NAMES := {"orange": "Orange", "red": "Red", "makes": "Three-pointers"}
var g: Dictionary
var board: Array
var rng := RandomNumberGenerator.new()


static func hairstyle(gender: String, style: Variant) -> String:
	# Match slots across the two palettes, including legacy mixed selections.
	var choices: Array = Book.HAIRSTYLES[gender]
	for styles in Book.HAIRSTYLES.values():
		var slot: int = styles.find(style)
		if slot >= 0:
			return choices[slot]
	return choices[0]


static func look_for(raw: Variant, index: int) -> Dictionary:
	var look: Dictionary = Book.PRESETS[index].duplicate()
	if raw is Dictionary:
		var styles := {"shoes": Book.SHOES, "gender": Book.HAIRSTYLES.keys()}
		for field in styles:
			if raw.get(field) in styles[field]:
				look[field] = raw[field]
		look.hair = hairstyle(look.gender, raw.get("hair", look.hair))
		var palettes := {"skin": Book.SKINS, "hairColor": Book.HAIR_COLORS, "uniform": Book.COLORS, "shoeColor": Book.COLORS}
		for field in palettes:
			if raw.get(field) is int and raw[field] >= 0 and raw[field] < palettes[field].size():
				look[field] = raw[field]
	return look


static func random_look(others: Array) -> Dictionary:
	var colors := range(Book.COLORS.size())
	for other in others:
		colors.erase(other.look.uniform)
	if colors.is_empty():
		colors = range(Book.COLORS.size())
	var uniform: int = colors.pick_random()
	var gender: String = Book.HAIRSTYLES.keys().pick_random()
	var styles: Array = Book.HAIRSTYLES[gender].duplicate()
	for other in others:
		if other.look.uniform == uniform:
			styles.erase(other.look.hair)
	if styles.is_empty():
		styles = Book.HAIRSTYLES[gender]
	return {
		"gender": gender, "skin": randi() % Book.SKINS.size(),
		"hair": styles.pick_random(), "hairColor": randi() % Book.HAIR_COLORS.size(),
		"uniform": uniform, "shoes": Book.SHOES.pick_random(), "shoeColor": randi() % Book.COLORS.size(),
	}


static func player_entry(i: int, entry: Dictionary = {}) -> Dictionary:
	var powers := {}
	for key in Book.POWERS:
		powers[key] = 0
	return {
		"name": entry.get("name", "Player %d" % (i + 1)), "team": entry.get("team", 0),
		"look": look_for(entry.get("look"), i), "cell": C.START, "makes": 0, "finished": false,
		"red": false, "orange": false, "redCount": 0, "orangeCount": 0, "trail": [], "doubled": [],
		"skip": false, "horizontal": 0, "opponentTurns": 0, "lowest": false, "waved": false,
		"turnover": false, "foul": 0, "press": 0, "technical": false, "pressure": false,
		"loose": false, "glass": false, "sprints": 0, "sprained": false, "bonus": 0, "heat": 0,
		"goldenTouch": false, "powers": powers,
	}


func current() -> Dictionary:
	return g.players[g.active]


func pick(options: Array) -> Variant:
	return options[rng.randi_range(0, options.size() - 1)]


func occupant(cell: int, except: int = -1) -> int:
	if cell != C.START:
		for i in g.players.size():
			var p: Dictionary = g.players[i]
			if i != except and not p.finished and p.cell == cell:
				return i
	return -1


func relocate(i: int, cell: int) -> bool:
	if cell < 0 or cell >= board.size() or occupant(cell, i) >= 0:
		return false
	g.players[i].cell = cell
	g.players[i].trail = []
	return true


func swap(i: int, j: int) -> bool:
	if i == j or g.players[i].finished or g.players[j].finished:
		return false
	var old: int = g.players[i].cell
	g.players[i].cell = g.players[j].cell
	g.players[j].cell = old
	g.players[i].trail = []
	g.players[j].trail = []
	return true


func rewind(i: int, steps: int, preview := false) -> int:
	var p: Dictionary = g.players[i]
	var count := 0
	while count < mini(steps, p.trail.size()) and occupant(p.trail[-1 - count], i) < 0:
		count += 1
	if not preview and count:
		p.cell = p.trail[-count]
		p.trail.resize(p.trail.size() - count)
	return count


static func goal(p: Dictionary, field: String) -> int:
	return (C.TARGET if field == "makes" else 1) * (2 if field in p.doubled else 1)


static func needs_shots(p: Dictionary) -> bool:
	return p.makes < goal(p, "makes") or p.glass or p.pressure


static func unlocked(p: Dictionary) -> bool:
	return not p.sprints and not needs_shots(p) and p.redCount >= goal(p, "red") and p.orangeCount >= goal(p, "orange")


static func set_color(p: Dictionary, color: String, n: int) -> void:
	p[color + "Count"] = n
	p[color] = n > 0


static func credit_color(p: Dictionary, color: String, landing := true) -> bool:
	if color not in ["red", "orange"]:
		return false
	if landing and color == "orange" and p.technical:
		p.technical = false
		return false
	var count: int = p[color + "Count"]
	if count >= goal(p, color):
		return false
	set_color(p, color, count + 1)
	return true


static func credit_basket(p: Dictionary) -> bool:
	if p.waved:
		p.waved = false
		return false
	if p.makes >= goal(p, "makes"):
		return false
	p.makes += 1
	return true


static func record_shot(p: Dictionary, result: Dictionary, shots: Array) -> void:
	if not result.made:
		return
	var waved: bool = p.waved
	credit_basket(p)
	if waved:
		shots[-1] = false
		return
	if p.goldenTouch:
		credit_basket(p)
		p.goldenTouch = false
	if result.get("banked", false):
		p.glass = false
	if shots.size() > 1 and shots[-2]:
		p.pressure = false


static func active_penalties(p: Dictionary) -> Dictionary:
	var list := {}
	for id in PENDING:
		if p[PENDING[id]]:
			list[id] = Book.RED[id].name
	for key in p.doubled:
		list["overtime:" + key] = "Double Overtime · " + GOAL_NAMES[key]
	return list


static func clear_penalty(p: Dictionary, id: String) -> void:
	if id in PENDING:
		var field: String = PENDING[id]
		p[field] = false if p[field] is bool else 0
	elif id.begins_with("overtime:"):
		var key := id.trim_prefix("overtime:")
		if key in p.doubled:
			p.doubled.erase(key)
			if key == "makes":
				p.makes = mini(p.makes, C.TARGET)
			else:
				set_color(p, key, mini(p[key + "Count"], 1))


func apply_red(id: String) -> String:
	var p := current()
	match id:
		"back":
			var count := rewind(g.active, 3)
			return "Retraced %d step%s." % [count, "" if count == 1 else "s"] if count else "No steps available to retrace."
		"start":
			relocate(g.active, C.START)
			return "Returned to Start with all goals intact."
		"skip":
			p.skip = true
			return "You’ll miss your next turn."
		"horizontal":
			p.horizontal = 2
			return "Left or right only for two rounds."
		"opponent":
			p.opponentTurns = 2
			return "Another player picks your moves for two turns."
		"lowest":
			p.lowest = true
			return "Only the lowest of three dice counts next roll."
		"teleport":
			if C.row(p.cell) < C.ROWS - 3:
				var open := []
				for cell in range((C.ROWS - 3) * C.COLS, board.size()):
					if cell != C.START and occupant(cell) < 0:
						open.append(cell)
				if open.size() and relocate(g.active, pick(open)):
					return "Teleported to the backcourt."
			relocate(g.active, C.START)
			return "Returned to Start."
		"waved":
			if p.makes:
				p.makes -= 1
				return "One three-pointer removed."
			p.waved = true
			return "Your next made three won’t count."
		"turnover":
			p.turnover = true
			return "Roll two dice for an opponent next turn."
		"foul":
			p.foul = 3
			return "Roll doubles to get off the bench."
		"press":
			p.press = 2
			return "Move toward Start for two turns."
		"technical":
			if p.orangeCount >= goal(p, "orange"):
				set_color(p, "orange", 0)
				return "Your orange goal has been reset."
			p.technical = true
			return "Your next orange landing won’t count toward your goal."
		"overturned":
			set_color(p, "red", 0)
			return "Your red goal has been reset."
		"pressure":
			p.pressure = true
			return "Make two threes in a row in one turn to qualify."
		"loose":
			p.loose = true
			return "Your steps will be random next turn."
		"glass":
			p.glass = true
			return "Make a bank shot to qualify."
		"sprints":
			p.sprints = 3
			return "Stop on both sidelines to qualify."
		"ankle":
			p.sprained = true
			return "Lose 1 step on normal rolls, down to a minimum of 1."
		"ejected":
			relocate(g.active, C.START)
			set_color(p, "red", 0)
			set_color(p, "orange", 0)
			p.makes = 0
			return "Back at Start with no colors or baskets."
		"overtime":
			var options := GOAL_NAMES.keys().filter(func(k): return k not in p.doubled)
			if not options.size():
				return "All three goals are already doubled."
			var key: String = pick(options)
			p.doubled.append(key)
			return "%s doubled. Your new target is %d." % [GOAL_NAMES[key], goal(p, key)]
	return ""
