extends SceneTree

const Save := preload("res://game/save.gd")
var failures := 0
var cases := 0
var prompts := 0


func check(ok: bool, info: String) -> void:
	if not ok:
		failures += 1
		if failures <= 18:
			printerr("FAIL ", info)


func _initialize() -> void:
	var data := FileAccess.open("res://../build/cards.jsonl", FileAccess.READ)
	if not data:
		printerr("Run node test/oracle.js before this suite.")
		quit(1)
		return
	while not data.eof_reached():
		var line := data.get_line()
		if line.is_empty():
			continue
		var item: Dictionary = Save.numbers(JSON.parse_string(line))
		play(item)
	print("%d challenge paths and %d prompts compared with v1. Failures %d" % [cases, prompts, failures])
	quit(1 if failures else 0)


func play(test: Dictionary) -> void:
	cases += 1
	var label := "card %s case %s " % [test.id, test.run]
	var model := Save.Game.new()
	model.g = test.initial
	model.board = Save.C.layout(model.g.players.size())
	var g := model.g
	# Draws already used when creating a card precede its first action.
	var count := 3 if test.id == 30 else (1 if test.id in [25, 40] else 0)
	check(model.start_challenge(test.id, {"draws": test.draws.slice(0, count)}), label + "start")
	var deck := model.challenge
	deck.replay_draws = test.draws
	deck.replaying = true
	for step in test.steps:
		prompts += 1
		if g.challenge.done:
			check(false, label + "settled too early")
			return
		var loaded := Save.restore(JSON.parse_string(JSON.stringify(g, "", true, true)))
		if loaded == null:
			check(false, label + "restore at " + str(g.challenge))
			return
		check(loaded.challenge.prompt == deck.prompt, label + "replay")
		var legacy := g.duplicate(true)
		legacy.challenge = step.legacy
		if step.has("shot"):
			legacy.phase = "shoot"
		var imported := Save.restore(legacy)
		check(imported != null and imported.challenge.prompt == deck.prompt, label + "v1 resume")
		check(g.challenge.get("shot") == step.get("shot"), label + "shooter or spot")
		check(deck.prompt.privacy.get("stage") == step.get("stage"), label + "handoff")
		check(deck.prompt.choices.keys() == step.choices, label + "choices")
		check(deck.prompt.dice == step.dice, label + "dice")
		if step.has("shot"):
			check(model.begin_challenge_shot() and model.shoot(step.response), label + "shot")
		else:
			check(deck.answer(step.response), label + "answer")
	check(g.challenge.done and deck.valid, label + "complete")
	check(g.players == test.players, label + "rewards")
	check(g.passTo == test.passTo and g.challenge.get("dice") == test.dice, label + "pass or dice")
	if test.has("reveal") and g.challenge.has("privacy"):
		for i in test.reveal.size():
			var actual: Dictionary = g.challenge.privacy.rows[i].duplicate()
			actual.erase("reward")
			check(actual == test.reveal[i], label + "reveal")
	check(Save.restore(g) != null, label + "final save")
	g.challenge = test.final
	check(Save.restore(g) != null, label + "final v1 save")
