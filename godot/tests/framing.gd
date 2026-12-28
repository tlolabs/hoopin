extends SceneTree
## Verify the real camera's projection and inverse picking without a display.

const Main := preload("res://main.gd")
const Board := Main.Board
const Game := Main.Game
const C := Game.C
const Shot := Main.Shot
const SCREENS := [
	Vector2i(1440, 900), Vector2i(1920, 1080), Vector2i(2560, 1080),
	Vector2i(1024, 768), Vector2i(820, 1180), Vector2i(740, 740),
	Vector2i(390, 844), Vector2i(844, 390), Vector2i(320, 568),
]
var failures := 0
var picks := 0
var samples := 0
var controls := 0
var floor_checks := 0
var seen := {}
var camera := Camera3D.new()
var board := Board.new()
var court := Main.ShootingCourt.new()
var game := Game.new()
var screen: Vector2


func check(ok: bool, label: String) -> void:
	if ok:
		return
	failures += 1
	if seen.size() < 25 and not seen.has(label):
		seen[label] = true
		printerr("FAIL ", screen, " ", label)


func _initialize() -> void:
	call_deferred("run")


func run() -> void:
	root.add_child(camera)
	root.add_child(board)
	root.add_child(court)
	court.set_process(false)
	var players := []
	for i in 10:
		players.append({"name": "Player %d" % (i + 1), "team": i % 5 + 1})
	game.start(players, 5)
	game.g.active = 9
	for size in SCREENS:
		root.size = size
		screen = Vector2(size)
		await process_frame
		var draft := Main.Locker.new_draft(game, true, 9, true)
		var locker := Main.Locker.new()
		root.add_child(locker)
		locker.layout(screen, Main.Store.DEFAULTS)
		locker.build(draft)
		await process_frame
		verify_buttons(locker)
		locker.queue_free()
		var rail := Main.BoardHud.new()
		root.add_child(rail)
		rail.layout(screen, Main.Store.DEFAULTS)
		rail.build(game)
		await process_frame
		verify_buttons(rail)
		for overhead in [false, true]:
			board.fit(camera, screen, rail.room, overhead)
			board.refresh(game)
			for cell in C.COLS * C.ROWS:
				var point := camera.unproject_position(board.to_global(board.cell_pos(cell)))
				picks += 1
				check(rail.room.has_point(point), "cell outside board region %d" % cell)
				check(board.cell_at(point) == cell, "tap missed %d" % cell)
			for flag in board.flags:
				var where := camera.unproject_position(flag.global_position)
				check(rail.room.has_point(where), "start/finish banner")
		rail.queue_free()
		await shooting(true)
		await shooting(false)
	await process_frame
	print("%d aspect ratios, %d inverse tile picks, %d camera samples, %d floor checks, %d controls. Failures %d" % [SCREENS.size(), picks, samples, floor_checks, controls, failures])
	quit(1 if failures else 0)


func shooting(easy: bool) -> void:
	var hud := Main.ShotHud.new()
	root.add_child(hud)
	hud.layout(screen, Main.Store.DEFAULTS)
	hud.build({"practice": true, "player": game.current(), "spot": 2, "number": 10, "bank": false,
		"assist": easy, "blind": false, "attempts": 30, "makes": 15, "streak": 2}, game)
	await process_frame
	verify_buttons(hud)
	for spot in Shot.SPOTS.size():
		for bank in [false, true]:
			var aim := Shot.target_angle(spot, bank)
			var angles := [[0, Shot.DEFAULT_ARC]] if easy else [[aim, Shot.DEFAULT_ARC],
				[-Shot.MAX_AIM, Shot.MIN_ARC], [Shot.MAX_AIM, Shot.MAX_ARC], [aim, Shot.MAX_ARC]]
			for line in angles:
				court.open(camera, spot, game.g.players[spot].look, spot + 1, "classic", easy, bank, false, line[0], line[1])
				court.frame(screen)
				hud.indicators(line[0], line[1], court.target_power, court.hint)
				var held := camera.unproject_position(court.ball.global_position)
				check(not hud.panel.get_global_rect().has_point(held), "meter covered the ball")
				check(not hud.shot_type.get_global_rect().has_point(held), "toggle covered the ball")
				if not easy:
					for index in court.DOTS:
						var dot := Shot.sample(court.preview, court.preview.event_time * (index + 0.52) / court.DOTS)
						var pixel := camera.unproject_position(dot) / screen
						check(pixel.y >= 0.145 and pixel.x > 0.0 and pixel.x < 1.0, "guide behind heading or off screen")
				var powers := [0.0, 0.25, 0.38, 0.60, 0.82, 0.92, 1.0] if easy else [0.0, court.target_power, 1.0]
				for reduced in [false, true]:
					court.reduced = reduced
					for power in powers:
						track(spot, bank, power)
	hud.queue_free()


func track(spot: int, bank: bool, power: float) -> void:
	var shot := court.release(power)
	court.advance(0.0 if court.reduced else court.WINDUP)
	check(court.ball.global_position.distance_to(Shot.release_at(spot)) < 0.0001, "release mismatch")
	for frame in 61:
		court.elapsed = shot.event_time * frame / 60.0
		court.place_camera()
		if frame % 5 == 0:
			verify_floor()
		var point := Shot.sample(shot, court.elapsed)
		var pos := camera.unproject_position(point) / screen
		samples += 1
		var in_view := not camera.is_position_behind(point) and Rect2(0.01, 0.02, 0.98, 0.96).has_point(pos)
		if not in_view:
			check(false, "lost ball %d bank %s reduced %s power %.2f aim %d arc %d" % [spot, bank, court.reduced, power, court.angle, court.arc])
		if shot.made:
			var goal := camera.unproject_position(Shot.RIM) / screen
			check(Rect2(0.08, 0.12, 0.84, 0.8).has_point(goal), "lost basket %d" % spot)
	court.flight = {}
	court.place_camera()


func verify_floor() -> void:
	var polygon := PackedVector2Array()
	for point in court.floor_outline:
		var projected := camera.unproject_position(point) / screen
		check(Rect2(-0.0001, -0.0001, 1.0002, 1.0002).has_point(projected), "unclipped floor")
		polygon.append(Vector2(point.x, point.z))
	# Compare the visible mesh with rays cast at the actual 18 × 20 m court.
	for x in [0.002, 0.5, 0.998]:
		for y in [0.72, 0.92, 0.998]:
			var pixel := screen * Vector2(x, y)
			var hit: Variant = Plane(Vector3.UP, 0.0).intersects_ray(camera.project_ray_origin(pixel), camera.project_ray_normal(pixel))
			if hit != null and Rect2(-9, -3.4, 18, 20).grow(-0.001).has_point(Vector2(hit.x, hit.z)):
				floor_checks += 1
				# The clipped rectangle stays convex and keeps its winding.
				# Test its half-planes to avoid ray-casting through a vertex.
				var inside := polygon.size() >= 3
				for i in polygon.size():
					var edge := polygon[i] - polygon[i - 1]
					inside = inside and edge.cross(Vector2(hit.x, hit.z) - polygon[i - 1]) >= 0.0
				check(inside, "gap in hardwood")


func verify_buttons(view: Control) -> void:
	var bounds := Rect2(Vector2.ZERO, screen).grow(2.0)
	var others := []
	for button: Button in view.find_children("*", "Button", true, false):
		if not button.is_visible_in_tree():
			continue
		var parent := button.get_parent()
		while parent and not parent is ScrollContainer:
			parent = parent.get_parent()
		if parent:
			continue
		var tag: String = button.get_meta("action", "button")
		var rect := button.get_global_rect()
		check(bounds.encloses(rect), "offscreen " + tag)
		check(rect.size.x > 10 and rect.size.y > 10, "zero size " + tag)
		for previous: Button in others:
			check(not previous.get_global_rect().grow(-1).intersects(rect.grow(-1)), "overlap %s with %s" % [tag, previous.get_meta("action", "button")])
		others.append(button)
		controls += 1
