extends "res://game/effects.gd"
## One coroutine per live card. Each decision suspends at ask() or shoot().
## Saved answers and dice rebuild that point without serializing callbacks.
## Apply rewards only after the final decision, including a public reveal.

signal replied(value)

const Shot := preload("res://game/shot.gd")
const ARC := [0, 1, 2, 3, 4]
const PARTNER_CARDS := [3, 6, 7, 10, 21, 24, 26, 28, 33, 37, 39]
var prompt := {}
var order := []
var others := []
var rivals := []
var dice := []
var a: int
var id: int
var replay_draws := []
var replaying := false
var valid := true
var saved_shots := 0


func start(number: int, replay: Dictionary = {}) -> bool:
	if number < 1 or number > 40:
		return false
	id = number
	a = g.active
	for n in g.players.size():
		var i: int = (n + a) % g.players.size()
		if not g.players[i].finished:
			order.append(i)
			if i != a:
				others.append(i)
				if not current().team or current().team != g.players[i].team:
					rivals.append(i)
	if rivals.is_empty():
		rivals = others
	var answers: Array = replay.get("answers", [])
	replay_draws = replay.get("draws", [])
	replaying = not replay.is_empty()
	saved_shots = answers.size()
	g.challenge = {"id": id, "done": false, "played": false, "answers": [], "draws": []}
	play()
	for response in answers:
		if not valid or not answer(response):
			return false
	replaying = false
	return valid and (replay.is_empty() or replay_draws.size() == g.challenge.get("draws", []).size())


func answer(value: Variant) -> bool:
	if not g.challenge or g.challenge.done:
		return false
	if g.challenge.has("shot"):
		if not value is Dictionary:
			return false
		for field in ["made", "swish", "banked"]:
			if not value.get(field) is bool:
				return false
	elif not prompt.choices.has(value):
		return false
	g.challenge.answers.append(value)
	g.challenge.played = true
	g.challenge.erase("shot")
	dice = []
	replied.emit(value)
	return true


func ask(text: String, choices: Dictionary, privacy := {}) -> Variant:
	if not privacy.is_empty():
		g.challenge.privacyVersion = 1
	prompt = {"text": text, "choices": choices, "dice": dice, "privacy": privacy}
	return await replied


func secret(i: int, text: String, choices: Array, round_no := 1) -> int:
	return await ask(text, options(choices), {"stage": "pick", "player": i, "round": round_no})


func shoot(spot := 2, player := -1, text := "", blind := false, handoff := false) -> Dictionary:
	if player < 0:
		player = a
	g.challenge.shot = {"spot": spot, "player": player, "blind": blind}
	var title := "%s  ·  %s" % [who(player), Shot.SPOTS[spot]]
	var privacy := {"stage": "shot", "player": player} if handoff else {}
	prompt = {"text": title if text.is_empty() else text + "\n" + title, "choices": {}, "dice": dice, "privacy": privacy}
	return await replied


func who(i: int) -> String:
	return g.players[i].name


func next_index(length: int) -> int:
	var index: int = g.challenge.draws.size()
	var draw: float
	if replaying:
		if index >= replay_draws.size():
			valid = false
			return 0
		draw = replay_draws[index]
	else:
		draw = minf(rng.randf(), 0.9999999)
	g.challenge.draws.append(draw)
	return mini(length - 1, int(draw * length))


func throw_dice(n: int) -> Array:
	dice = []
	for i in n:
		dice.append(1 + next_index(6))
	return dice


func roll(n: int, text: String) -> Array:
	await ask(text, {0: "Roll 1 die" if n == 1 else "Roll %d dice" % n})
	return throw_dice(n)


static func options(labels: Array) -> Dictionary:
	var result := {}
	for i in labels.size():
		result[i] = labels[i]
	return result


static func positions(spots: Array) -> Dictionary:
	var result := {}
	for i in spots:
		result[i] = Shot.SPOTS[i]
	return result


func players_list(indices: Array) -> Dictionary:
	var result := {}
	for i in indices:
		result[i] = who(i)
	return result


func partner(rival := false) -> int:
	return await ask("Choose your opponent." if rival else "Pick a partner.", players_list(rivals if rival else others))


static func plural(n: int, word: String) -> String:
	return "%d %s%s" % [n, word, "" if n == 1 else "s"]


func bonus(n: int, i := -1, compact := false) -> String:
	if i < 0:
		i = a
	g.players[i].bonus += n
	var amount := plural(absi(n), "move") + " next roll"
	if compact:
		return ("+" if n > 0 else "−") + amount
	return who(i) + (" gains " if n > 0 else " loses ") + amount + "."


func back(n: int, i := -1, compact := false) -> String:
	if i < 0:
		i = a
	var moved := rewind(i, n)
	if compact:
		return "Back " + plural(moved, "step") if moved else "Stayed put"
	return who(i) + (" retraced " + plural(moved, "step") + "." if moved else " stays put.")


func power(key: String, i := -1, compact := false) -> String:
	if i < 0:
		i = a
	g.players[i].powers[key] += 1
	return Book.POWERS[key] if compact else who(i) + " earned " + Book.POWERS[key] + "."


func basket(fallback: Variant, i := -1, count := 1) -> String:
	if i < 0:
		i = a
	var p: Dictionary = g.players[i]
	var target := goal(p, "makes")
	if p.makes >= target:
		return bonus(fallback, i) if fallback is int else power(fallback, i)
	var added := 0
	for n in count:
		if p.makes < target and credit_basket(p):
			added += 1
	if added:
		return "%s earned %s (%d/%d)." % [who(i), plural(added, "basket"), p.makes, target]
	return who(i) + " had a basket waved off."


func finish(text: String, effects: Array = [], privacy: Dictionary = {}) -> void:
	var lines := [text] + effects
	g.challenge = {"id": id, "played": true, "done": true, "dice": dice, "result": "\n".join(lines)}
	if not privacy.is_empty():
		g.challenge.privacy = privacy
	prompt = {}


func row(i: int, choice: String, win: bool, outcome: String, effect := "", arg: Variant = 0) -> Dictionary:
	return {"player": i, "choice": choice, "win": win, "outcome": outcome, "effect": effect, "arg": arg}


func reveal(n: int, text: String, rows: Array, again := false) -> void:
	await ask("Ready to reveal", {"reveal": "Reveal results"}, {"stage": "ready", "round": n})
	var privacy := {"stage": "results", "round": n, "rows": rows}
	if again:
		await ask(text, {"continue": "Continue"}, privacy)
		return
	for entry in rows:
		match entry.effect:
			"bonus": entry.reward = bonus(entry.arg, entry.player, true)
			"power": entry.reward = power(entry.arg, entry.player, true)
			"back": entry.reward = back(entry.arg, entry.player, true)
			_: entry.reward = "No change"
		entry.erase("effect")
		entry.erase("arg")
	finish(text, [], privacy)


func play() -> void:
	if others.is_empty() and id in PARTNER_CARDS:
		finish("No other player is still on court. Take a saved reroll instead.", [power("reroll")])
		return
	match id:
		1:
			var shot := await shoot()
			finish("Beat the buzzer!" if shot.made else "Time’s up!", [bonus(3 if shot.made else -3)])
		2:
			var first := await shoot(2, a, "Shot 1 of 2")
			var second := await shoot(2, a, ("Made" if first.made else "Missed") + " the first. Shot 2 of 2")
			if first.made and second.made:
				finish("Two for two!", [basket(4)])
			elif first.made or second.made:
				finish("One for two. No change.")
			else:
				finish("Both missed.", [back(2)])
		3, 26:
			await duel()
		4:
			var pair := await roll(2, "Aim for a total of 7.")
			if pair[0] + pair[1] != 7:
				var i: int = await ask("Total %d. Reroll one die?" % (pair[0] + pair[1]),
					{0: "First die · %d" % pair[0], 1: "Second die · %d" % pair[1], -1: "Keep both"})
				if i >= 0:
					pair[i] = throw_dice(1)[0]
				dice = pair
			if pair[0] + pair[1] == 7:
				finish("Lucky seven!", [power("reroll")])
			else:
				finish("Total %d." % (pair[0] + pair[1]), [back(1)])
		5:
			if not await ask("Play it safe or go for more?", options(["Take 2 moves", "Shoot for 6"])):
				finish("Played it safe.", [bonus(2)])
			elif (await shoot()).made:
				finish("Big finish!", [bonus(6)])
			else:
				finish("Missed.", [back(2)])
		6:
			var eligible := others.filter(func(i): return not g.players[i].skip and not g.players[i].get("playedEarly", false) and i != g.loanFrom)
			if eligible.is_empty():
				finish("No eligible turns to move forward. Regular order continues.")
			else:
				var j: int = await ask("Who goes next?", players_list(eligible))
				g.passTo = j
				finish(who(j) + " takes the next turn early.")
		7:
			var j := await partner()
			var n: int = (await roll(1, "Roll to set the size of your shared bonus."))[0]
			if (await shoot(2, j, "Shoot for " + plural(n, "extra move") + " each.")).made:
				finish("Alley-oop!", [bonus(n), bonus(n, j)])
			else:
				finish("Missed the lob.", [back(2), back(2, j)])
		8:
			var prediction: int = await ask("Call the total before rolling.", options(["Even", "Odd"]))
			var pair := throw_dice(2)
			var sum: int = pair[0] + pair[1]
			finish("Total %d." % sum, [power("shield") if sum % 2 == prediction else back(2)])
		9:
			for n in 3:
				if not n:
					await ask("Start your break.", {0: "Roll 1 die"})
				elif await ask("You have %d moves. Keep going?" % (n * 2), options(["Roll again", "Bank %d moves" % (n * 2)])):
					finish("Bonus secured.", [bonus(n * 2)])
					return
				if throw_dice(1)[0] == 1:
					finish("Turnover! Bonus lost.", [back(2)])
					return
			finish("Three clean rolls!", [bonus(6)])
		10:
			var j := await partner(true)
			var scores := [0, 0]
			for side in 2:
				for n in 3:
					var text := ("%s made %d/3. " % [who(a), scores[0]] if side else "") + "Shot %d of 3 · %d made" % [n + 1, scores[side]]
					if (await shoot(2, j if side else a, text)).made:
						scores[side] += 1
			var score := "%s %d – %d %s." % [who(a), scores[0], scores[1], who(j)]
			if scores[0] == scores[1]:
				finish(score + " Tie. No change.")
			else:
				var won: bool = scores[0] > scores[1]
				finish(score, [basket(4, a if won else j), back(3, j if won else a)])
		11:
			var faces := await roll(3, "Look for a pair or triple.")
			if faces.count(faces[0]) == 3:
				finish("Three of a kind!", [power("shield")])
			elif faces[0] == faces[1] or faces[1] == faces[2] or faces[0] == faces[2]:
				finish("Pair!", [power("change")])
			else:
				finish("No match.", [back(2)])
		12:
			var active := active_penalties(current())
			if not (await shoot()).made:
				finish("Call stands.", [back(2)])
			elif active.is_empty():
				finish("No penalties to clear.", [bonus(4)])
			else:
				var key: String = await ask("Which penalty do you want removed?", active)
				clear_penalty(current(), key)
				finish("Call overturned!", [active[key] + " removed."])
		13:
			await silence()
		14:
			var first: int = (await roll(1, "Roll your first die."))[0]
			var higher: int = await ask("First die is %d. Call the next roll." % first, options(["Lower", "Higher"]))
			var second: int = throw_dice(1)[0]
			while second == first:
				second = (await roll(1, "Tied at %d. Keep your %s call and reroll." % [first, "higher" if higher else "lower"]))[0]
			dice = [first, second]
			if (second > first) == bool(higher):
				finish("Correct call!", [power("stop")])
			else:
				finish("Wrong call.", [back(2)])
		15:
			var sum := 0
			while sum < 21:
				if sum < 17:
					await ask("Total %d. Roll to reach at least 17." % sum, {0: "Roll 1 die"})
				elif await ask("Total %d. Stop or risk another roll?" % sum, options(["Roll again", "Bank 3 moves"])):
					finish("Stopped at %d." % sum, [bonus(3)])
					return
				sum += throw_dice(1)[0]
			if sum == 21:
				finish("Twenty-one!", [basket(6)])
			else:
				finish("Bust at %d." % sum, [back(3)])
		16:
			await pickpocket()
		17:
			for spot in ARC:
				var progress := "Spot %d of 5 · %d made" % [spot + 1, spot]
				if (await shoot(spot, a, progress)).made:
					continue
				var retry: int = await ask("Missed. Keep " + plural(spot, "move") + " or try this spot again?", options(["Bank bonus", "Second chance"]))
				if not retry:
					finish("Bonus secured." if spot else "No bonus this time.", [bonus(spot)] if spot else [])
					return
				if not (await shoot(spot, a, "Second chance · " + progress)).made:
					finish("Second miss. Bonus lost.", [back(2)])
					return
			finish("All five spots!", [bonus(5), power("shield")])
		18:
			var clock := 24
			var turn := 0
			while clock > 0:
				var i: int = order[turn % order.size()]
				var n: int = await ask("Clock %d · %s, choose how many dice to roll." % [clock, who(i)], {1: "One die", 2: "Two dice"})
				for die in throw_dice(n):
					clock -= die
				if clock <= 0:
					finish("Right on the buzzer!" if clock == 0 else "Clock violation!", [bonus(5 if clock == 0 else -3, i)])
				turn += 1
		19:
			if (await shoot(6)).made:
				finish("From downtown!", [basket("shield", a, 2)])
			else:
				finish("Missed.", [bonus(-2)])
		20, 34:
			await hold_dice()
		21:
			await lockdown()
		22:
			if not (await shoot()).made:
				finish("Missed the three.", [back(2)])
			elif (await shoot(5, a, "Three made! Shoot for a saved reroll.")).made:
				finish("And one!", [basket(3), power("reroll")])
			else:
				finish("Missed the free throw. The three stands.", [basket(3)])
		23:
			for n in 3:
				var pair := await roll(2, "Try for doubles · Roll %d of 3" % (n + 1))
				if pair[0] == pair[1]:
					finish("Doubles! Save a third shot for a regular shooting turn.", [power("rebound")])
					return
			finish("No doubles.", [bonus(-1)])
		24:
			await hero_ball()
		25:
			var shot := await shoot(next_index(5))
			if not shot.made:
				finish("Missed.", [back(2)])
			elif shot.swish:
				finish("Swish!", [basket(4), power("reroll")])
			else:
				finish("It’s in!", [bonus(2)])
		27:
			var sixes := (await roll(6, "Count the sixes.")).count(6)
			if sixes >= 3:
				finish("%d sixes!" % sixes, [power("shield"), power("reroll")])
			elif sixes == 2:
				finish("Two sixes!", [power("shield")])
			elif sixes == 1:
				finish("One six!", [bonus(3)])
			else:
				finish("No sixes.", [back(2)])
		28:
			await draft_night()
		29:
			if not (await shoot(5)).made:
				finish("Missed the first.", [back(2)])
			elif (await shoot(5, a, "2 extra moves secured. Shoot for Early Stop.")).made:
				finish("Two for two!", [bonus(2), power("stop")])
			else:
				finish("One for two.", [bonus(2)])
		30:
			var pool := ARC.duplicate()
			var spots := []
			for n in 3:
				spots.append(pool.pop_at(next_index(pool.size())))
			var money: int = await ask("Which spot is worth 5 moves?", positions(spots))
			var bank := 0
			var hit := false
			for i in 3:
				var text := "Shot %d of 3 · %s" % [i + 1, "Money Ball!" if spots[i] == money else "Regular shot"]
				if (await shoot(spots[i], a, text)).made:
					if spots[i] == money:
						hit = true
					else:
						bank += 1
			finish("Money Ball made!" if hit else "Missed the Money Ball. No bonus.", [bonus(5 + bank)] if hit else [])
		31:
			var prices := {"reroll": 2, "stop": 3, "shield": 5}
			var trades := {}
			for key in prices:
				if rewind(a, prices[key], true) == prices[key]:
					trades[key] = "%s · %d steps" % [Book.POWERS[key], prices[key]]
			var text := "Choose a trade." if trades.size() else "No trade is available along your path."
			trades["pass"] = "Keep position"
			var key: String = await ask(text, trades)
			if key == "pass":
				finish("No trade.")
			else:
				finish("Deal!", [back(prices[key]), power(key)])
		32:
			var made := 0
			for n in order.size():
				if (await shoot(5, order[n], "Player %d of %d · %d made" % [n + 1, order.size(), made])).made:
					made += 1
			var effects := []
			for i in order:
				effects.append(power("reroll", i) if made == order.size() else bonus(2 if made * 2 >= order.size() else -2, i))
			finish("%d of %d made." % [made, order.size()], effects)
		33:
			var j := await partner(true)
			var spot: int = await ask("%s, choose where %s must shoot." % [who(j), who(a)], positions(ARC))
			if (await shoot(spot, a, "All aiming guides are off.", true)).made:
				finish("Cool under pressure!", [power("shield")])
			else:
				finish("Missed.", [bonus(3, j)])
		35:
			var reward: int = await ask("Choose your shot.", {2: "Free throw · +2 / −1", 4: "Three-pointer · +4 / −2", 8: "Half court · +8 / −4"})
			var spot := 5 if reward == 2 else 6
			if reward == 4:
				spot = await ask("Pick a three-point spot.", positions(ARC))
			if (await shoot(spot)).made:
				finish("Made!", [bonus(reward)])
			else:
				finish("Missed.", [back(reward >> 1)])
		36:
			await knockout()
		37:
			await no_look()
		38:
			var spot: int = await ask("Choose your spot.", positions(ARC))
			var shot := await shoot(spot)
			if not shot.made:
				finish("Missed.", [back(2)])
			elif shot.banked:
				finish("Off the glass!", [power("bank")])
			else:
				finish("Made without glass.", [bonus(2)])
		39:
			var j := await partner()
			var target: int = await ask("Call a number.", {1: "1", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6"})
			var count: int = await ask("%s, try for a %d. Choose your odds." % [who(j), target],
				{1: "1 die · Shield", 2: "2 dice · Reroll", 3: "3 dice · 3 moves"})
			if target not in throw_dice(count):
				finish("No %d rolled." % target, [back(2), back(2, j)])
			else:
				var key := "shield" if count == 1 else "reroll"
				finish("Matched %d!" % target, [bonus(3), bonus(3, j)] if count == 3 else [power(key), power(key, j)])
		40:
			var made := 0
			var spots := [5, next_index(5), 6]
			for i in spots.size():
				if (await shoot(spots[i], a, "Shot %d of 3 · %d made" % [i + 1, made])).made:
					made += 1
			match made:
				3: finish("MVP! Redeem your Wild Card for a saved power.", [power("mvp")])
				2: finish("Two of three!", [power("reroll")])
				1: finish("One of three.", [bonus(2)])
				_: finish("Scoreless.", [back(3)])


func duel() -> void:
	var j := await partner(true)
	var tie := ""
	while true:
		var x: int = (await roll(1, tie + who(a) + " rolls first."))[0]
		var y: int = (await roll(1, "%s rolled %d. %s rolls next." % [who(a), x, who(j)]))[0]
		dice = [x, y]
		if x == y:
			tie = "Tied at %d. Roll again. " % x
			continue
		var winner := a if x > y else j
		var result := "%s wins %d to %d." % [who(winner), maxi(x, y), mini(x, y)]
		if id == 3:
			finish(result, [bonus(3, winner), bonus(-3, j if x > y else a)])
		elif await ask(result + " " + who(winner) + ", choose your reward.", options(["Take 3 moves", "Swap positions"])):
			swap(a, j)
			finish("Crossover!", ["%s and %s switched positions." % [who(a), who(j)]])
		else:
			finish("Positions unchanged.", [bonus(3, winner)])
		return


func pickpocket() -> void:
	var targets := others.filter(func(i): return g.players[i].powers.values().max() > 0)
	var j := -1
	if targets.size():
		j = await ask("Pick someone with a saved power-up.", players_list(targets))
	elif others.size():
		j = await ask("No saved powers. Choose who gains 3 moves on a miss.", players_list(others))
	var result := await shoot(2, a, "Steal from " + who(j) + "." if targets.size() else "Shoot for a saved reroll.")
	if not result.made:
		finish("Missed the steal." if j >= 0 else "Missed. No reward.", [bonus(3, j)] if j >= 0 else [])
	elif not targets.size():
		finish("Made!", [power("reroll")])
	else:
		var powers := {}
		for key in Book.POWERS:
			if g.players[j].powers[key] > 0:
				powers[key] = Book.POWERS[key]
		var key: String = await ask("Which power will you take from " + who(j) + "?", powers)
		g.players[j].powers[key] -= 1
		finish("Steal!", [power(key)])


func hold_dice() -> void:
	var lineup := id == 20
	var count := 5 if lineup else 6
	var held := []
	for n in 3:
		if not n:
			await ask("Collect five different numbers." if lineup else "Collect three pairs.", {0: "Roll %d dice" % count})
		else:
			var text := plural(held.size(), "unique number") if lineup else plural(held.size() >> 1, "pair")
			var old := dice
			if await ask(text + " held · " + plural(3 - n, "reroll") + " left.", options(["Reroll duplicates" if lineup else "Reroll singles", "Keep dice"])):
				dice = old
				break
		dice = held + throw_dice(count - held.size())
		dice.sort()
		held = []
		for face in range(1, 7):
			var size := dice.count(face)
			if lineup and size:
				held.append(face)
			elif not lineup:
				for _i in (size - size % 2):
					held.append(face)
		if held.size() == count:
			break
	if lineup:
		match held.size():
			5: finish("Five unique numbers!", [power("shield")])
			4: finish("Four unique numbers!", [bonus(3)])
			3: finish("Three unique numbers. No change.")
			_: finish("Short lineup.", [bonus(-3)])
	else:
		match held.size():
			6: finish("Triple-double!", [power("shield"), bonus(3)])
			4: finish("Two pairs!", [power("reroll")])
			2: finish("One pair. No change.")
			_: finish("No pairs.", [back(2)])


func draft_night() -> void:
	var j := await partner(true)
	var pool := await roll(5, "Draft from five dice. Get as close to 7 as possible.")
	var scores := [0, 0]
	for side in [0, 1, 0, 1]:
		var score := "%s %d – %d %s." % [who(a), scores[0], scores[1], who(j)]
		var labels := pool.map(func(v): return "Take %d" % v)
		var chosen: int = await ask(score + " " + who(j if side else a) + ", pick a die.", options(labels))
		scores[side] += pool.pop_at(chosen)
		dice = pool
	var score := "%s %d – %d %s." % [who(a), scores[0], scores[1], who(j)]
	var x := absi(scores[0] - 7)
	var y := absi(scores[1] - 7)
	dice = []
	if x == y:
		finish(score + " Tie!", [bonus(1), bonus(1, j)])
	else:
		finish(score, [bonus(4, a if x < y else j), back(2, j if x < y else a)])


func knockout() -> void:
	var live := order
	var previous := ""
	var ties := 0
	var shots := 0
	var round_no := 1
	while true:
		var survivors := []
		for i in live:
			var text := previous + "Round %d · %d shooting · %d through" % [round_no, live.size(), survivors.size()]
			if (await shoot(5, i, text)).made:
				survivors.append(i)
			shots += 1
		ties = ties + 1 if not survivors.size() or survivors.size() == live.size() else 0
		if survivors.size() == 1 or (ties >= 3 and shots > saved_shots):
			var draw := survivors.size() != 1
			var winner: int = live[next_index(live.size())] if draw else survivors[0]
			finish(("Tiebreak draw · " if draw else "") + who(winner) + " wins!", [power("shield", winner), bonus(4, winner)])
			return
		previous = "Another tie triggers a draw. " if ties >= 2 else ("All missed. Replay! " if not survivors.size() else "")
		if survivors.size():
			live = survivors
		round_no += 1


func silence() -> void:
	var votes := []
	var labels := ["Miss", "Make"]
	for j in others:
		votes.append(await secret(j, "Will " + who(a) + " score?", labels))
	var made: bool = (await shoot(2, a, "", false, others.size() > 0)).made
	if not others.size():
		finish("Made!" if made else "Missed.", [bonus(4 if made else -2)])
		return
	var rows := [row(a, "Shooter", made, "Made" if made else "Missed", "bonus", 4 if made else -2)]
	var correct := 0
	for i in others.size():
		var win: bool = votes[i] == int(made)
		correct += int(win)
		rows.append(row(others[i], labels[votes[i]], win, "Correct" if win else "Incorrect", "bonus" if win else "", 2))
	await reveal(1, ("Made! " if made else "Missed! ") + "%d of %d correct" % [correct, others.size()], rows)


func lockdown() -> void:
	var j := await partner(true)
	var lanes := ["Left", "Right"]
	var stops := 0
	var drives := 0
	for n in range(1, 4):
		var score := "%s %d – %d %s" % [who(a), stops, drives, who(j)]
		var drive := await secret(j, score + ". Pick a drive.", lanes, n)
		var guard := await secret(a, score + ". Defend a lane.", lanes, n)
		var stop := drive == guard
		if stop:
			stops += 1
		else:
			drives += 1
		var again := stops < 2 and drives < 2
		var result := who(a if stop else j) + ((" gets the stop!" if stop else " scores!") if again else " wins!")
		result += " %s %d – %d %s" % [who(a), stops, drives, who(j)]
		var rows := [
			row(j, "Drive " + lanes[drive], not stop, "Stopped" if stop else "Scored"),
			row(a, "Guard " + lanes[guard], stop, "Stop" if stop else "Beaten"),
		]
		for entry in rows:
			entry.effect = "power" if entry.win else "bonus"
			entry.arg = "reroll" if entry.win else -2
		await reveal(n, result, rows, again)
		if not again:
			return


func hero_ball() -> void:
	var j := await partner()
	var labels := ["Pass", "Shoot"]
	var first := await secret(a, "Pass or shoot?", labels)
	var second := await secret(j, "Pass or shoot?", labels)
	var same := first == second
	var text := ("Both shot!" if first else "Both passed!") if same else who(a if first else j) + " takes the shot!"
	var rows := []
	for i in [a, j]:
		var choice := first if i == a else second
		var moves := (-3 if choice else 3) if same else (5 if choice else 0)
		var outcome := "Win" if moves > 0 else ("Loss" if moves else "No bonus")
		rows.append(row(i, labels[choice], moves > 0, outcome, "bonus" if moves else "", moves))
	await reveal(1, text, rows)


func no_look() -> void:
	var j := await partner()
	var lanes := ["Left", "Center", "Right"]
	for n in [1, 2]:
		var first := await secret(a, "Pick a lane without talking.", lanes, n)
		var second := await secret(j, "Pick a lane without talking.", lanes, n)
		var win := first == second
		var again: bool = not win and n == 1
		var rows := []
		for i in [a, j]:
			var effect := "back" if not win else ("power" if n == 1 else "bonus")
			var arg: Variant = 2 if not win else ("stop" if n == 1 else 3)
			rows.append(row(i, lanes[first if i == a else second], win, "Match" if win else "Miss", effect, arg))
		await reveal(n, "Pass complete!" if win else ("Missed pass. Try once more!" if again else "Two missed passes."), rows, again)
		if not again:
			return
