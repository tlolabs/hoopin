extends RefCounted
## Storage is optional. In a browser, compare the last observed value before
## every write so a suspended tab can never overwrite somebody else's turn.

const Game := preload("res://game/match.gd")
const C := Game.C
const Book := Game.Book
const FILE := "user://hoopin-v2.json"
const DEFAULTS := {"sound": true, "theme": "classic", "overhead": false, "assist": false, "reduced": false}
var storage: JavaScriptObject
var path := FILE
var previous := ""
var conflicted := false
var disabled := false
var preferences := DEFAULTS.duplicate()


func _init(memory_only := false) -> void:
	disabled = memory_only
	if not disabled and OS.has_feature("web"):
		storage = JavaScriptBridge.get_interface("HoopinStorage")


func read_text() -> String:
	if disabled:
		return previous
	if storage:
		return storage.read()
	if FileAccess.file_exists(path):
		return FileAccess.get_file_as_string(path)
	return ""


func load_match() -> Game:
	conflicted = false
	previous = read_text()
	var data := previous
	if storage:
		preferences.reduced = storage.reduced()
		if data.is_empty():
			data = storage.legacy()
	if data.is_empty():
		return null
	var snapshot: Variant = JSON.parse_string(data)
	if not snapshot is Dictionary:
		return null
	if snapshot.get("theme") in ["classic", "sunset", "neon"]:
		preferences.theme = snapshot.theme
	for key in ["sound", "overhead", "assist", "reduced"]:
		if snapshot.get(key) is bool:
			preferences[key] = snapshot[key]
	return restore(snapshot.get("game"))


func changed() -> bool:
	if not conflicted and not disabled:
		conflicted = read_text() != previous
	return conflicted


func save(game: Game) -> bool:
	if changed():
		return false
	var snapshot := preferences.duplicate()
	if game != null:
		snapshot.game = game.g
	var text := JSON.stringify(snapshot, "", true, true)
	if text == previous:
		return true
	if not disabled:
		if storage:
			var state: String = storage.write(previous, text)
			if state == "conflict":
				conflicted = true
				return false
			disabled = state != "ok"
		else:
			var file := FileAccess.open(path + ".tmp", FileAccess.WRITE)
			if file:
				file.store_string(text)
				file.close()
				disabled = DirAccess.rename_absolute(path + ".tmp", path) != OK
			else:
				disabled = true
	previous = text
	return true


# JSON numbers arrive as doubles. Restore integer keys in card answers,
# board coordinates and counters, preserving fractional random draws.
static func numbers(value: Variant) -> Variant:
	if value is float and is_finite(value) and absf(value) < 9.0e15 and value == floor(value):
		return int(value)
	if value is Dictionary:
		for k in value:
			value[k] = numbers(value[k])
	elif value is Array:
		for i in value.size():
			value[i] = numbers(value[i])
	return value


static func count(n: Variant, maximum: int = 100000000) -> bool:
	return n is int and n >= 0 and n <= maximum


static func valid_path(path: Variant) -> bool:
	if not path is Array:
		return false
	var previous_cell := -1
	for cell in path:
		if not count(cell, C.COLS * C.ROWS - 1):
			return false
		if previous_cell >= 0:
			if C.neighbor(previous_cell, cell % C.COLS - previous_cell % C.COLS, C.row(cell) - C.row(previous_cell)) != cell:
				return false
		previous_cell = cell
	return true


static func valid_player(p: Dictionary, i: int) -> bool:
	if not p.get("name") is String or p.name.length() > 14 or not p.get("trail") is Array or not valid_path(p.trail + [p.get("cell")]):
		return false
	if not p.get("doubled") is Array or p.doubled.size() > 3:
		return false
	for key in p.doubled:
		if key not in Game.GOAL_NAMES or p.doubled.count(key) != 1:
			return false
	var limits := {"redCount": Game.goal(p, "red"), "orangeCount": Game.goal(p, "orange"), "makes": Game.goal(p, "makes"),
		"horizontal": 2, "press": 2, "opponentTurns": 2, "sprints": 3, "foul": 3, "heat": 5}
	for key in limits:
		if not count(p.get(key), limits[key]):
			return false
	for field in ["orange", "red", "finished", "skip", "lowest", "waved", "turnover", "technical", "pressure", "loose", "glass", "sprained", "goldenTouch"]:
		if not p.get(field) is bool:
			return false
	if not p.get("bonus") is int or not p.get("powers") is Dictionary:
		return false
	if p.has("playedEarly") and not p.playedEarly is bool:
		return false
	if p.red != (p.redCount > 0) or p.orange != (p.orangeCount > 0):
		return false
	if p.powers.size() != Book.POWERS.size():
		return false
	for key in Book.POWERS:
		if not count(p.powers.get(key)):
			return false
	if p.finished and (p.cell != C.FINISH or not Game.unlocked(p)):
		return false
	p.look = Game.look_for(p.get("look"), i)
	return true


static func valid_result(c: Dictionary, n: int) -> bool:
	if not c.get("result") is String or not c.get("dice") is Array or c.dice.size() > 6 or c.has("shot"):
		return false
	for face in c.dice:
		if not count(face, 6) or face < 1:
			return false
	if c.has("privacy"):
		var info: Variant = c.privacy
		if not info is Dictionary or info.get("stage") != "results" or not info.get("rows") is Array:
			return false
		if not count(info.get("round")) or not info.round:
			return false
		var rows := []
		for entry in info.rows:
			if not entry is Dictionary or not count(entry.get("player"), n - 1) or entry.player in rows:
				return false
			if not entry.get("win") is bool or not entry.get("choice") is String or not entry.get("outcome") is String or not entry.get("reward") is String:
				return false
			rows.append(entry.player)
		return rows.size() >= 2
	return true


static func restore(raw: Variant) -> Game:
	if not raw is Dictionary:
		return null
	var g: Dictionary = numbers(raw.duplicate(true))
	if g.get("version") != Game.SAVE_VERSION or not g.get("players") is Array:
		return null
	# Early v1 lineups could predate the picker or teams.
	if not g.has("teamCount"):
		g.teamCount = 0
	if not g.teamCount is int or not C.valid_teams(g.players, g.teamCount):
		return null
	var n: int = g.players.size()
	if not count(g.get("active"), n - 1) or not count(g.get("round")) or not g.round or g.get("phase") not in ["roll", "move", "card", "shoot", "end", "won"]:
		return null
	var model := Game.new()
	model.g = g
	model.board = C.layout(n)
	var occupied := []
	for i in n:
		var p: Dictionary = g.players[i]
		if not p.has("team"):
			p.team = 0
		if not p.has("finished"):
			p.finished = g.phase == "won" and g.active == i
		if not valid_player(p, i):
			return null
		if not p.finished and p.cell != C.START:
			if p.cell in occupied:
				return null
			occupied.append(p.cell)
		if p.finished and not g.teamCount and g.phase != "won":
			return null
	if not g.get("spent") is Array or not g.get("golden") is Array or g.golden.size() > 3:
		return null
	var seen := {}
	for cell in g.spent + g.golden:
		if not count(cell, model.board.size() - 1) or seen.has(cell) or model.board[cell] not in ["yellow", "red", "orange"]:
			return null
		if cell in g.golden and model.board[cell] != "yellow":
			return null
		seen[cell] = true
	for field in ["aged", "changed", "rerolled", "rebound", "doubles"]:
		if not g.get(field) is bool:
			return null
	for field in ["passTo", "resumeAfter", "loanFrom"]:
		if not g.has(field) or (g[field] != null and not count(g[field], n - 1)):
			return null
	if not g.get("modifier") is int or not valid_path(g.get("path")) or not g.get("reason") is String:
		return null
	if not g.get("dice") is Array or g.dice.size() not in [1, 2, 3] or not g.get("shots") is Array or g.shots.size() > (3 if g.rebound else 2):
		return null
	for face in g.dice:
		if not count(face, 6):
			return null
	# Retire the old unrolled pair without changing a roll already in progress.
	if g.dice == [0, 0]:
		g.dice = [0]
	if g.dice.size() == 3 and (g.dice.has(0) or g.path.is_empty() or model.remaining() < 0):
		return null
	for made in g.shots:
		if not made is bool:
			return null
	if not g.has_all(["penalty", "challenge", "goldenCard"]) or not g.get("followUps") is Array or g.followUps.size() > 1:
		return null
	if g.followUps.size() and (not g.penalty or g.followUps[0] not in Book.RED or g.followUps[0] == g.penalty):
		return null
	var p := model.current()
	if p.finished and g.phase not in ["won", "end"]:
		return null
	if g.has("legacyCard") and (g.legacyCard not in ["yellow", "orange", "red"] or g.phase not in ["card", "shoot"]):
		return null
	if g.penalty != null and (g.penalty not in Book.RED or g.phase != "card" or g.challenge != null):
		return null
	if g.goldenCard != null:
		if g.goldenCard not in Book.GOLD or g.phase != "card" or g.penalty or g.challenge or g.has("legacyCard") or p.cell not in g.spent or model.board[p.cell] != "yellow":
			return null
		if (p.heat != 5 if g.goldenCard == "fire" else not p.powers[g.goldenCard]):
			return null
	if g.challenge != null:
		if not g.challenge is Dictionary or g.phase not in ["card", "shoot"]:
			return null
		var c: Dictionary = g.challenge
		if not count(c.get("id"), 40) or not c.id or not c.get("done") is bool or c.get("privacyVersion", 1) != 1:
			return null
		if c.done:
			if not valid_result(c, n):
				return null
		else:
			if not c.get("answers") is Array or not c.get("draws") is Array or c.has("privacy"):
				return null
			for draw in c.draws:
				if not (draw is float or draw is int) or draw < 0 or draw >= 1:
					return null
			if not model.start_challenge(c.id, c) or g.challenge.done or g.challenge.get("shot") != c.get("shot"):
				return null
			if not c.has("shot") and model.challenge.prompt.choices.is_empty():
				return null
	if g.teamCount and g.phase not in ["won", "card"] and not g.challenge:
		for team in range(1, g.teamCount + 1):
			if model.team_progress(team).won:
				return null
	match g.phase:
		"roll":
			if g.path.size() or g.dice != [0]:
				return null
		"move":
			if g.path.is_empty() or g.path[-1] != p.cell or model.remaining() <= 0 or g.dice.has(0) or g.shots.size() or not model.legal_moves().size():
				return null
			if p.horizontal and g.path.any(func(cell): return C.row(cell) != C.row(p.cell)):
				return null
		"shoot":
			if g.challenge:
				if g.challenge.done or not g.challenge.has("shot"):
					return null
			elif p.cell not in C.SHOTS or g.shots.size() >= (3 if g.rebound else 2) or not Game.needs_shots(p):
				return null
		"card":
			if not (g.challenge or g.penalty or g.goldenCard):
				return null
			if g.penalty and not g.aged and g.get("legacyCard", model.board[p.cell]) != "red":
				return null
		"won":
			if not (model.team_progress(p.team).won if g.teamCount else (p.cell == C.FINISH and Game.unlocked(p))):
				return null
	return model
