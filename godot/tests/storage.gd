extends SceneTree

const Store := preload("res://game/save.gd")
const Game := Store.Game

var failures := 0
var checks := 0


func check(ok: bool, reason: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		printerr("FAIL ", reason)


func _initialize() -> void:
	var game := Game.new()
	game.start([{"name": "Jules"}, {"name": "Lee"}])
	var first := Store.new()
	var other := Store.new()
	first.path = "user://storage-test-%d-%d.json" % [OS.get_process_id(), Time.get_ticks_usec()]
	other.path = first.path
	check(first.load_match() == null and other.load_match() == null, "fresh storage")
	check(not first.preferences.assist, "fresh Standard mode")
	first.preferences.assist = true
	first.preferences.theme = "sunset"
	check(first.save(game) and not first.disabled, "write game")
	check(other.changed() and not other.save(null), "prevent stale overwrite")
	var model := other.load_match()
	check(model != null and model.g == game.g and not other.changed(), "read native match")
	check(other.preferences.theme == "sunset" and other.preferences.assist, "restore Easy preference")
	if model:
		model.roll()
		check(other.save(model) and first.changed(), "detect updated match")
		check(first.load_match().g == model.g, "restore after roll")
	check(not FileAccess.file_exists(first.path + ".tmp"), "completed file rename")
	var file := FileAccess.open(first.path, FileAccess.WRITE)
	if file:
		file.store_string("[]")
		file.close()
	check(other.load_match() == null, "non-dictionary save")
	check(DirAccess.remove_absolute(first.path) == OK, "remove test file")

	var old := game.g.duplicate(true)
	old.dice = [0, 0]
	old.players[0].look.hair = "ponytail"
	old.players[1].look.hair = "fade"
	var migrated := Store.restore(old)
	check(migrated != null and migrated.g.dice == [0] and migrated.die_count() == 1, "convert unrolled pair")
	check(migrated.current().look.hair == "swoop" and migrated.g.players[1].look.hair == "puffs", "mixed hairstyles move to matching slots")
	old.phase = "shoot"
	old.players[0].cell = Game.C.SHOTS[2]
	migrated = Store.restore(old)
	check(migrated != null and migrated.move_instead() and migrated.roll() and migrated.g.dice.size() == 1, "old shooting turn may roll one die")
	old.phase = "move"
	old.dice = [4, 5]
	old.path = [old.players[0].cell]
	migrated = Store.restore(old)
	check(migrated != null and migrated.g.dice == [4, 5] and migrated.remaining() == 9, "keep legacy movement in progress")
	old = game.g.duplicate(true)
	old.erase("teamCount")
	for p in old.players:
		p.erase("look")
		p.erase("team")
		p.erase("finished")
	var imported := Store.restore(old)
	check(imported != null and imported.current().team == 0 and imported.current().look == Game.Book.PRESETS[0], "early player fields")
	for field in ["players", "active", "round", "phase", "path", "shots", "golden", "spent", "dice", "followUps", "penalty"]:
		var invalid := game.g.duplicate(true)
		invalid.erase(field)
		check(Store.restore(invalid) == null, "missing " + field)
	for field in ["cell", "name", "trail", "sprints", "powers", "doubled", "playedEarly"]:
		var invalid := game.g.duplicate(true)
		invalid.players[0][field] = "invalid" if field != "name" else 99
		check(Store.restore(invalid) == null, "invalid " + field)
	var state := game.g.duplicate(true)
	state.players[0].cell = 49
	state.players[1].cell = 49
	check(Store.restore(state) == null, "occupied twice")
	state = game.g.duplicate(true)
	state.spent = [state.golden[0]]
	check(Store.restore(state) == null, "spent star")
	state = game.g.duplicate(true)
	state.phase = "shoot"
	check(Store.restore(state) == null, "invalid shot")
	state.phase = "card"
	state.challenge = {"id": 13, "done": true, "result": "OK", "dice": [],
		"privacy": {"stage": "results", "rows": []}}
	check(Store.restore(state) == null, "invalid reveal")
	state.challenge = {"id": 38, "done": false, "draws": [], "answers": [9]}
	check(Store.restore(state) == null, "invalid replay")
	state.challenge = {"id": 30, "done": false, "draws": [], "answers": []}
	check(Store.restore(state) == null, "missing draws")
	state.challenge = {"id": 38, "done": false, "draws": [], "answers": [2], "shot": {"player": 7, "spot": 6, "blind": false}}
	check(Store.restore(state) == null, "wrong shooter")
	print("%d storage checks. Failures %d" % [checks, failures])
	quit(1 if failures else 0)
