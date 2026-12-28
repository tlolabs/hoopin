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
				for percent in 101:
					var power := percent / 100.0
					var f := Shot.simulate(spot, power, assisted, bank)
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
						var p := Shot.sample(f, f.event_time)
						check(p.y <= Shot.RIM.y + 0.001 and p.distance_to(Shot.RIM) < Shot.RING, "crossing " + tag)
						check(Shot.sample(f, f.event_time - Shot.DT).y > Shot.RIM.y - 0.001, "descending " + tag)
					if Shot.green(power, assisted):
						greens += 1
						check(f.made and f.banked == bank and (bank or f.swish), "green " + tag)
						if bank:
							check(f.glass_time > 0 and f.glass_time < f.event_time, "glass " + tag)
					if percent == 0 or percent == 100:
						check(not f.made, "miss " + tag)
	check(rim_out > 0 and rattle > 0 and clean > 0, "varied contacts")
	for elapsed in [0.64, 0.88, 1.1, 1.32, 2.2, 2.6]:
		check(Shot.green(Shot.level(elapsed, true), true), "assist timing %s" % elapsed)
	for assisted in [true, false]:
		var sweep := Shot.sweep_time(assisted)
		for t in [0.1, 1.04, 2.3]:
			check(Shot.timing_hint(t * sweep, assisted).ends_with("later"), "early on either sweep")
		for t in [0.97, 1.88, 2.96]:
			check(Shot.timing_hint(t * sweep, assisted).ends_with("sooner"), "late on either sweep")
	print("%d trajectories, %d green releases, %d swishes, %d rim-outs, %d rattle-ins. Failures %d" % [total, greens, clean, rim_out, rattle, failures])
	quit(1 if failures else 0)
