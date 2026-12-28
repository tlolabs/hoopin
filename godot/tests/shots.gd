extends SceneTree

const Shot = preload("res://game/shot.gd")
var failures := 0


func check(ok: bool, message: String) -> void:
	if not ok:
		failures += 1
		if failures <= 12:
			printerr("FAIL ", message)


func _initialize() -> void:
	var total := 0
	var greens := 0
	var clean := 0
	var rim_out := 0
	var rattle := 0
	for spot in 7:
		for assisted in [true, false]:
			for bank in [true, false]:
				var target := Shot.target_power(spot, assisted, bank)
				var aim := 0 if assisted else Shot.target_angle(spot, bank)
				var makes := 0
				for percent in 101:
					var power := percent / 100.0
					var f := Shot.simulate(spot, power, assisted, bank, aim)
					total += 1
					var tag := str([spot, power, assisted, bank, f.label])
					check(f.event_time > 0 and f.event_time <= f.duration, "event " + tag)
					check(f.floor_time > 0 and f.duration <= Shot.MAX_FLIGHT, "floor " + tag)
					check(Shot.sample(f, -1) == Shot.release_at(spot), "release " + tag)
					check(Shot.sample(f, 99).is_finite(), "sample " + tag)
					if f.swish: clean += 1
					if f.rimmed:
						if f.made: rattle += 1
						else: rim_out += 1
					if f.made:
						makes += 1
						var p := Shot.sample(f, f.event_time)
						check(p.y <= Shot.RIM.y + 0.001 and p.distance_to(Shot.RIM) < Shot.RING, "crossing " + tag)
						check(Shot.sample(f, f.event_time - Shot.DT).y > Shot.RIM.y - 0.001, "descending " + tag)
					if Shot.green(power, assisted, target):
						greens += 1
						check(f.made and f.banked == bank and (bank or f.swish), "green " + tag)
						if bank:
							check(f.glass_time > 0 and f.glass_time < f.event_time, "glass " + tag)
					if percent == 0 or percent == 100:
						check(not f.made, "miss " + tag)
				check(makes >= 45 if assisted else makes < 28, "wide scoring window reserved for Easy %s" % str([spot, bank, assisted, makes]))
		for bank in [false, true]:
			var aim := Shot.target_angle(spot, bank)
			check(aim == 0 if not bank else aim == [-6, -4, 0, 4, 6, 0, 0][spot], "glass angle %d" % spot)
			var before := 0.0
			for arc in range(Shot.MIN_ARC, Shot.MAX_ARC + 1):
				var target := Shot.target_power(spot, false, bank, arc)
				var center := Shot.simulate(spot, target, false, bank, aim, arc)
				var hint := Shot.alignment_hint(spot, bank, aim, arc, center)
				var v := Shot.launch(spot, target, false, bank, aim, arc)
				var tag := str([spot, bank, aim, arc])
				check(target >= Shot.STANDARD_SPAN and target + Shot.STANDARD_SPAN < 1.0, "reachable strength " + tag)
				check(absf(rad_to_deg(asin(v.normalized().y)) - arc) < 0.001, "actual elevation " + tag)
				check(v.y > before, "arc increases height " + tag)
				before = v.y
				check(Shot.launch(spot, target - 0.1, false, bank, aim, arc).length() < v.length() and Shot.launch(spot, target + 0.1, false, bank, aim, arc).length() > v.length(), "launch strength " + tag)
				if arc == Shot.DEFAULT_ARC:
					check(hint.is_empty(), "default arc usable " + tag)
				for i in range(-8, 9):
					var power := target + Shot.STANDARD_SPAN * i / 8.0
					var result := Shot.simulate(spot, power, false, bank, aim, arc)
					total += 1
					if hint.is_empty():
						greens += 1
						check(result.made and result.banked == bank, "honest green cue " + str([tag, i, result.label]))
			for turn in [-1, 1]:
				var angle: int = turn * Shot.MAX_AIM
				var target := Shot.target_power(spot, false, bank)
				var off := Shot.simulate(spot, target, false, bank, angle)
				var right := Vector3.UP.cross(Shot.outwards(spot))
				check(signf((Shot.sample(off, 0.35) - Shot.release_at(spot)).dot(right)) == turn and not off.made, "aim changes flight at %d" % spot)
				check(Shot.alignment_hint(spot, bank, angle, 52, off) == ("Aim right" if turn < 0 else "Aim left"), "aim correction")
				check(Shot.launch(spot, 0.6, true, bank, angle, 62) == Shot.launch(spot, 0.6, true, bank), "Easy ignores manual aim")
	check(is_equal_approx(Shot.span(true), 0.22) and is_equal_approx(Shot.sweep_time(true), 1.65), "original Easy timing")
	check(Shot.span(false) * 3 < Shot.span(true), "narrow Standard cue")
	check(Shot.target_power(5, false, false) < Shot.target_power(2, false, false) and Shot.target_power(2, false, false) < Shot.target_power(6, false, false), "shot distance changes power")
	check(rim_out > 0 and rattle > 0 and clean > 0, "varied contacts")
	for elapsed in [0.64, 0.88, 1.1, 1.32, 2.2, 2.6]:
		check(Shot.green(Shot.level(elapsed, true), true), "assist timing %s" % elapsed)
	for assisted in [true, false]:
		var sweep := Shot.sweep_time(assisted)
		for t in [0.1, 1.04, 2.3]:
			check(Shot.timing_hint(t * sweep, assisted).ends_with("later"), "early on either sweep")
		for t in [0.97, 1.88, 2.96]:
			check(Shot.timing_hint(t * sweep, assisted).ends_with("sooner"), "late on either sweep")
	print("%d sampled trajectories, %d green releases. Default arcs included %d swishes, %d rim-outs, %d rattle-ins. Failures %d" % [total, greens, clean, rim_out, rattle, failures])
	quit(1 if failures else 0)
