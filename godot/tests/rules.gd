extends SceneTree
## Complete matches with reproducible dice, legal neighbors and card choices.

const Store := preload("res://game/save.gd")
const Shot := preload("res://game/shot.gd")
const Game := Store.Game
const C := Game.C
const Book := Game.Book

var checks := 0
var failures := 0
var matches := 0
var turns := 0
var saves := 0
var bot := RandomNumberGenerator.new()


func check(ok: bool, reason: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		if failures <= 12:
			printerr("FAIL ", reason)


func start(count := 2, teams := 0, initial_seed := 2777) -> Game:
	var game := Game.new()
	game.rng.seed = initial_seed
	var players := []
	for i in count:
		players.append({"team": i % teams + 1 if teams else 0})
	check(game.start(players, teams), "legal lineup")
	return game


func pick(items: Array) -> Variant:
	return items[bot.randi_range(0, items.size() - 1)]


func _initialize() -> void:
	bot.seed = 94073
	movement()
	appearances()
	edge_cases()
	for count in range(2, 11):
		for teams in range((count >> 1) + 1):
			play(start(count, teams, bot.randi()))
	print("%d complete games, %d turns, %d state restorations, %d checks. Failures %d" % [matches, turns, saves, checks, failures])
	quit(1 if failures else 0)


func movement() -> void:
	var game := start()
	check(game.g.dice == [0] and game.die_count() == 1, "one unrolled die")
	game.current().powers.reroll = 1
	game.current().bonus = 3
	check(game.roll() and game.g.dice.size() == 1 and game.remaining() == game.g.dice[0] + 3, "bonus adds steps")
	check(game.activate("reroll") and game.g.dice.size() == 1 and game.remaining() == game.g.dice[0] + 3, "reroll keeps one die and bonus")
	game.current().heat = 1
	check(game.spend_heat("moves") and game.remaining() == game.g.dice[0] + 5, "Heat extends a single roll")
	game = start()
	game.current().sprained = true
	game.current().powers.change = 1
	check(game.roll() and game.g.modifier == -1, "sprain deducts a step")
	check(game.activate("change", {"index": 0, "face": 1}) and game.remaining() == 1, "sprain never eliminates movement")
	game = start()
	game.current().sprained = true
	game.current().bonus = 2
	game.current().powers.change = 1
	check(game.roll() and game.activate("change", {"index": 0, "face": 6}) and game.remaining() == 7, "bonus combines with sprain")
	for flag in ["lowest", "turnover", "foul"]:
		game = start()
		game.current().sprained = true
		game.current()[flag] = 3 if flag == "foul" else true
		var count := 3 if flag == "lowest" else 2
		check(game.die_count() == count and game.roll() and game.g.dice.size() == count, "special dice for " + flag)
		check(game.g.modifier == 0, "special roll ignores sprain")
		match flag:
			"lowest": check(game.remaining() == game.g.dice.min() and not game.current().lowest, "lowest only")
			"turnover": check(game.g.active == 1 and game.g.loanFrom == 0, "opponent moves")
			"foul": check(game.g.doubles == (game.g.dice[0] == game.g.dice[1]), "doubles rule")


func appearances() -> void:
	for preset in Book.PRESETS:
		check(preset.hair in Book.HAIRSTYLES[preset.gender], "valid preset")
	for i in 24:
		var lineup := []
		for player in 10:
			var look := Game.random_look(lineup)
			check(look.hair in Book.HAIRSTYLES[look.gender], "random hair matches gender")
			check(Game.look_for(look, player) == look, "random look survives save")
			lineup.append({"look": look})


func edge_cases() -> void:
	var game := start()
	check(not game.start([{}]) and not game.start([{"team": 1}, {"team": 2}], 2), "illegal lineups")
	check(game.g.golden.size() == 3, "three stars")
	for cell in game.g.golden.duplicate():
		game.relocate(0, cell)
		game.land()
		check(game.g.goldenCard in Book.GOLD and game.g.phase == "card", "draw gold")
		check(Store.restore(game.g) != null, "gold restored")
		game.next_turn()
		game.g.active = 0
		game.land()
		check(game.g.phase == "end" and not game.g.goldenCard, "one use per square")
	check(not game.g.golden.size(), "gold exhausted")
	game = start()
	game.g.spent = [126, 58]
	game.relocate(0, 126)
	game.land()
	check(game.current().redCount == 1 and game.g.penalty == null, "exhausted red still awards missing credit")
	game = start()
	game.current().cell = 115
	game.current().trail = [137, 126]
	game.g.players[1].cell = 126
	check(game.rewind(0, 2) == 0, "occupied trail")
	game.g.players[1].cell = 49
	game.current().powers.pass = 1
	check(game.activate("pass", 49) and game.current().cell == 49 and game.g.players[1].cell == 115, "occupied pass swaps")
	check(not game.can_move_instead(), "no second move after pass")
	game.current().pressure = true
	game.current().waved = true
	game.current().goldenTouch = true
	game.current().glass = true
	var bank := Shot.simulate(2, 0.60, true, true)
	check(game.shoot(bank) and game.current().makes == 0 and game.current().goldenTouch, "waved off")
	check(game.shoot(bank) and game.current().makes == 2 and game.current().pressure and not game.current().glass, "bank and touch")
	game.current().heat = 3
	check(game.spend_heat("rebound") and game.activate("rebound") and game.shoot(bank), "heat rebound")
	check(not game.current().pressure and not game.shoot(bank), "consecutive baskets, no fourth attempt")
	game = start()
	game.current().powers.perfect = 1
	game.current().powers.bank = 1
	game.current().bonus = 4
	check(game.activate("perfect", 12) and game.remaining() == 12, "Perfect Play")
	check(game.step(125) and game.activate("bank") and game.current().bonus == 15, "Move Bank")
	game = start()
	game.current().powers.change = 1
	game.current().powers.reroll = 1
	check(game.roll() and game.activate("change", {"index": 0, "face": 6}), "Change a Die")
	check(not game.activate("reroll"), "no reroll after changing die")
	game = start()
	game.current().heat = 5
	check(game.spend_heat("mvp") and game.activate("mvp", "stop"), "MVP trade")
	check(game.roll() and game.step(127) and game.activate("stop"), "Early Stop")
	for id in Book.RED:
		var trial := start()
		trial.current().cell = 126
		trial.g.spent = [126]
		trial.g.phase = "card"
		trial.g.penalty = id
		Game.credit_color(trial.current(), "red")
		check(trial.next_turn() and Store.restore(trial.g) != null, "penalty " + id)
		if id == "flagrant":
			check(trial.g.followUps.size() == 1 and trial.g.penalty != trial.g.followUps[0], "different penalties")
			check(trial.next_turn() and trial.next_turn() and trial.g.active == 1, "serve both")
	game = start()
	game.current().powers.clean = 1
	game.current().powers.ticket = 1
	game.current().doubled = ["makes", "orange", "red"]
	game.current().makes = 6
	game.current().sprints = 3
	check(game.activate("ticket", "red") and game.current().redCount == 1, "ticket")
	check(game.activate("clean") and game.current().makes == 4 and not game.current().sprints and not game.current().doubled, "clean slate")


func play(game: Game) -> void:
	var g := game.g
	var label := "%dp %dt" % [g.players.size(), g.teamCount]
	check(game.board.count("red") == g.players.size() and game.board.count("orange") == 2 * g.players.size(), label + " tile counts")
	for i in 3500:
		if i % 5 == 0 or g.phase != "move":
			var snapshot: Dictionary = Store.numbers(JSON.parse_string(JSON.stringify(g, "", true, true)))
			var restored := Store.restore(snapshot)
			saves += 1
			if not restored:
				check(false, label + " invalid save at step %d %s %s " % [i, g.phase, g.get("penalty")] + str(g.get("challenge")))
				return
			# Decimal JSON conversion can shift a random float by a bit. Verify
			# the entire saved state and the actual dice and choices it yields.
			check(restored.g == snapshot, label + " save changed state " + g.phase)
			if g.challenge and not g.challenge.done:
				check(restored.challenge.prompt == game.challenge.prompt, label + " draw changed on reload")
		match g.phase:
			"roll":
				var p := game.current()
				var expected := 2 if p.foul or p.turnover else (3 if p.lowest else 1)
				check(g.dice == [0] and game.die_count() == expected, label + " unrolled die count")
				check(game.roll(), label + " roll")
				check(g.dice.size() == expected, label + " actual die count")
			"move":
				if game.can_shoot():
					check(game.stop_to_shoot(), label + " stop at 3PT")
				else:
					var moves := game.legal_moves()
					if not moves:
						check(false, label + " stuck on board")
						return
					check(game.step(best_step(game, moves)), label + " legal step")
			"card":
				if not g.challenge or g.challenge.done:
					check(game.next_turn(), label + " card end")
					turns += 1
				elif g.challenge.has("shot"):
					check(game.begin_challenge_shot(), label + " start card shot")
				else:
					var options: Array = game.challenge.prompt.choices.keys()
					if not options:
						check(false, label + " no options on card " + str(g.challenge.id))
						return
					check(game.challenge.answer(pick(options)), label + " card choice")
			"shoot":
				var bank: bool = game.current().glass or (g.challenge and g.challenge.id == 38)
				var spot := game.spot()
				check(spot in range(7) and game.shooter() in range(g.players.size()), label + " shooter")
				var result := Shot.simulate(spot, 0.60 if bot.randf() < 0.79 else 0.15, true, bank)
				check(game.shoot(result), label + " shoot")
			"end":
				check(game.next_turn(), label + " advance")
				turns += 1
			"won":
				var winner := game.current()
				check(game.team_progress(winner.team).won if g.teamCount else winner.finished and Game.unlocked(winner), label + " victory")
				matches += 1
				return
	check(false, label + " did not finish")


func best_step(game: Game, moves: Array) -> int:
	var p := game.current()
	var targets := []
	var color := ""
	for kind in ["red", "orange"]:
		if p[kind + "Count"] < Game.goal(p, kind):
			color = kind
			break
	if color:
		for cell in game.board.size():
			if game.board[cell] == color:
				targets.append(cell)
		var unspent := targets.filter(func(cell): return cell not in game.g.spent)
		if unspent:
			targets = unspent
	elif Game.needs_shots(p):
		targets = C.SHOTS
	elif p.sprints:
		targets = [C.COLS * 5 if p.sprints & 1 else C.COLS * 6 - 1]
	else:
		targets = [C.FINISH]
	var best := INF
	var choice := -1
	for cell in moves:
		for t in targets:
			var cost := float(maxi(absi(cell % C.COLS - t % C.COLS), absi(C.row(cell) - C.row(t)))) + bot.randf() * 0.75
			if game.occupant(t, game.g.active) >= 0:
				cost += 30
			if game.remaining() == 2 and cell == t and t not in C.SHOTS and t != C.FINISH:
				cost += 2
			if cost < best:
				choice = cell
				best = cost
	return choice
