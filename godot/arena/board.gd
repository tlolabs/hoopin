extends Node3D

const Game := preload("res://game/match.gd")
const C := Game.C
const Art := preload("res://ui/art.gd")
const Geo := preload("res://arena/geometry.gd")
const Goal := preload("res://arena/goal.gd")
const SIZE := Vector2(1.15, 1.57)
const WIDTH := C.COLS * SIZE.x
const LENGTH := C.ROWS * SIZE.y
const CENTER := Vector3(0, 0, 6.25)
const MARKINGS := preload("res://art/markings.png")
const FINISH := preload("res://art/finish_flag.png")
const START := preload("res://art/start_flag.png")
const TILE := {
	"yellow": preload("res://art/yellow.png"), "shot": preload("res://art/shot.png"),
	"red": preload("res://art/red.png"), "orange": preload("res://art/orange.png"),
	"start": preload("res://art/start.png"), "finish": preload("res://art/finish.png"),
	"spent": preload("res://art/spent.png"),
}

var frame := Geo.material(Color.WHITE)
var side := Geo.material(Color.WHITE)
var goal := Goal.new()
var rim_light := Geo.material(Color.WHITE)
var focus := Geo.material(Color.WHITE)
var faces := {}
var dimmed := {}
var tiles := []
var borders := []
var stars := []
var pieces := []
var flags := []
var marker: Sprite3D
var model: Game
var camera: Camera3D
var clock := 0.0
var reduced := false
var options := []
var hover := -1
var floor_lines: MeshInstance3D
var move_tween: Tween


static func cell_pos(cell: int) -> Vector3:
	return CENTER + Vector3((cell % C.COLS - 5) * SIZE.x, 0, (C.row(cell) - 6) * SIZE.y)


func cell_at(point: Vector2) -> int:
	var hit: Variant = Plane(Vector3.UP, 0).intersects_ray(camera.project_ray_origin(point), camera.project_ray_normal(point))
	if hit == null:
		return -1
	var col := floori((hit.x - CENTER.x + WIDTH * 0.5) / SIZE.x)
	var row := floori((hit.z - CENTER.z + LENGTH * 0.5) / SIZE.y)
	return row * C.COLS + col if col >= 0 and col < C.COLS and row >= 0 and row < C.ROWS else -1


func sprite(parent: Node, texture: Texture2D, width: float) -> Sprite3D:
	var child := Sprite3D.new()
	child.texture = texture
	child.pixel_size = width / texture.get_width()
	child.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	child.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(child)
	return child


func _ready() -> void:
	# Solid underlay, perimeter LEDs and individual raised tile faces.
	Geo.box(self, CENTER - Vector3.UP * 0.234, Vector3(WIDTH + 1.24, 0.2, LENGTH + 1.45), Geo.solid(Geo.INK))
	Geo.box(self, CENTER - Vector3.UP * 0.145, Vector3(WIDTH + 1.14, 0.14, LENGTH + 1.35), side)
	Geo.box(self, CENTER - Vector3.UP * 0.122, Vector3(WIDTH + 1.03, 0.12, LENGTH + 1.24), frame)
	Geo.box(self, CENTER - Vector3.UP * 0.098, Vector3(WIDTH + 0.10, 0.09, LENGTH + 0.10), Geo.solid(Color("#fff3be")))
	Geo.box(self, CENTER - Vector3.UP * 0.084, Vector3(WIDTH, 0.08, LENGTH), Geo.solid(Color("#73351b")))
	for s in [-1, 1]:
		for i in range(-10, 11):
			var mark := sprite(self, Art.icon("star" if absi(i) < 3 else "prev"), 0.27)
			mark.position = CENTER + Vector3(s * (WIDTH * 0.5 + 0.29), -0.05, i * 0.8)
			mark.rotation.x = -PI * 0.5
			if absi(i) >= 3:
				mark.rotate_object_local(Vector3.BACK, -PI * 0.5)
				mark.modulate = Color("#b1d2ffbb")
	for kind in TILE:
		faces[kind] = Geo.material(Color.WHITE, TILE[kind])
		faces[kind].transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
		dimmed[kind] = Geo.material(Color("#aaa4bc"), TILE[kind])
		dimmed[kind].transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	for cell in C.COLS * C.ROWS:
		var pos := cell_pos(cell)
		var border := Geo.box(self, pos - Vector3.UP * 0.024, Vector3(SIZE.x, 0.042, SIZE.y), focus)
		border.visible = false
		borders.append(border)
		tiles.append(Geo.floor_panel(self, pos, SIZE * 0.982, faces.yellow))
	floor_lines = Geo.floor_panel(self, CENTER + Vector3.UP * 0.008, Vector2(WIDTH, LENGTH), Geo.material(Color.WHITE, MARKINGS, true))
	for i in 3:
		var star := sprite(self, Art.icon("star"), 0.55)
		star.modulate = Color("#ffffff")
		star.rotation.x = -PI * 0.5
		stars.append(star)
	add_child(goal)
	goal.position = cell_pos(C.FINISH) - Vector3.BACK * 0.73
	goal.scale = Vector3.ONE * 0.72
	flags = [sprite(self, START, 2.43), sprite(self, FINISH, 2.30)]
	marker = sprite(self, Art.icon("prev"), 0.5)
	marker.visible = false


func set_theme(style: String) -> void:
	var colors: Array = Geo.THEMES[style]
	frame.albedo_color = Color(colors[2])
	side.albedo_color = Color(colors[4])
	goal.set_theme(style)


# Solve a perspective camera fit against the exact 3D bounds, including
# the high backboard and near baseline. Keep both HUD rails unobstructed.
func fit(view: Camera3D, screen: Vector2, room: Rect2, high: bool) -> void:
	camera = view
	var tilt := deg_to_rad(67 if high else (62 if screen.y > screen.x else 50))
	var distance := 38.0 if high else 28.0
	var back := Vector3(0, sin(tilt), cos(tilt))
	var up := Vector3(0, cos(tilt), -sin(tilt))
	var bounds := [
		Vector3(WIDTH * 0.5 + 0.68, -0.34, LENGTH * 0.5 + 0.82),
		Vector3(WIDTH * 0.5 + 0.68, 0, -LENGTH * 0.5 - 0.65),
		Vector3(0, 3.47, -LENGTH * 0.5 - 0.62),
		Vector3(0, 0, LENGTH * 0.5 + 1.52),
	]
	var lower := 0.0
	var upper := 20.0 * screen.y
	var shift := 0.0
	for _iteration in 24:
		var f := (upper + lower) * 0.5
		var lo := -INF
		var hi := INF
		var fits := true
		for corner: Vector3 in bounds:
			var depth := distance - corner.dot(back)
			if corner.x * 2.0 * f > room.size.x * depth:
				fits = false
			lo = maxf(lo, corner.dot(up) + (room.position.y - screen.y * 0.5) * depth / f)
			hi = minf(hi, corner.dot(up) + (room.end.y - screen.y * 0.5) * depth / f)
		if fits and hi >= lo:
			lower = f
			shift = (hi + lo) * 0.5
		else:
			upper = f
	camera.transform = Transform3D(Basis(Vector3.RIGHT, -tilt), CENTER + back * distance + up * shift)
	camera.fov = rad_to_deg(2.0 * atan(screen.y * 0.5 / lower))
	for i in 2:
		flags[i].basis = camera.basis
		flags[i].position = cell_pos(C.START if i == 0 else C.FINISH) + Vector3(0, 0.22 if not i else 0.33, 1.24 if not i else -0.16)
	flags[1].position += camera.basis.z * 0.42
	marker.basis = camera.basis * Basis(Vector3.BACK, PI * 0.5)


func refresh(game: Game) -> void:
	model = game
	var g := model.g
	options = game.legal_moves()
	hover = -1
	var moving: bool = g.phase == "move"
	floor_lines.material_override.albedo_color = Color(1, 1, 1, 0.48 if moving else 0.90)
	for cell in tiles.size():
		var kind: String = "spent" if cell in g.spent else model.board[cell]
		var allowed: bool = cell in options
		var special := not moving and (cell in C.SHOTS or (cell == C.FINISH and Game.unlocked(model.current())))
		tiles[cell].material_override = dimmed[kind] if moving and not allowed else faces[kind]
		tiles[cell].scale = Vector3(SIZE.x, SIZE.y, 1.0) * (0.887 if allowed else (0.94 if special else 0.982))
		borders[cell].visible = allowed or special
		borders[cell].material_override = focus if allowed else rim_light
	for i in stars.size():
		stars[i].visible = i < g.golden.size()
		if stars[i].visible:
			stars[i].position = cell_pos(g.golden[i]) + Vector3.UP * 0.032
	place_pieces()


func place_pieces() -> void:
	if move_tween and move_tween.is_running():
		move_tween.kill()
	for piece in pieces:
		if piece != null:
			piece.visible = false
			piece.queue_free()
	pieces.clear()
	var g := model.g
	var moving: bool = g.phase == "move"
	marker.visible = false
	for i in g.players.size():
		var p: Dictionary = g.players[i]
		var active: bool = i == g.active
		if (p.finished and not (active and g.phase == "won")) or (p.cell == C.START and not active):
			pieces.append(null)
			continue
		var base := Node3D.new()
		pieces.append(base)
		add_child(base)
		base.position = cell_pos(p.cell) + Vector3(0, 0.045, 0.14)
		var size := 1.01 if moving else (1.65 if active else 1.27)
		var r := size * 0.36
		Geo.post(base, Vector3.ZERO, r * 1.08, 0.076, Geo.solid(Geo.INK))
		Geo.post(base, Vector3.UP * 0.06, r, 0.073, Geo.solid(Art.jersey(p)))
		Geo.ring(base, Vector3.UP * 0.10, r * 0.87, 0.024, Geo.solid(Color.WHITE if active else Color("#acc5ee")))
		var avatar := sprite(base, Art.player(p.look, i + 1), size)
		avatar.basis = camera.basis
		avatar.position = Vector3.UP * 0.12 + camera.basis.y * size * 0.43
		if active and not moving and p.cell != C.FINISH:
			marker.visible = true
			marker.position = base.position + camera.basis.y * size * 1.15


func hop(from_cell: int) -> void:
	var active: Variant = pieces[model.g.active]
	if not active or reduced:
		return
	var from := cell_pos(from_cell) + Vector3(0, 0.045, 0.14)
	var to: Vector3 = active.position
	move_tween = create_tween()
	move_tween.tween_method(func(t: float):
		active.position = from.lerp(to, t) + Vector3.UP * sin(t * PI) * 0.33, 0.0, 1.0, 0.145)


func hover_cell(point: Vector2) -> void:
	var cell := cell_at(point)
	if cell == hover:
		return
	if hover in options:
		borders[hover].material_override = focus
	hover = cell
	if cell in options:
		borders[cell].material_override = Geo.solid(Color("#52ffb2"))


func _process(delta: float) -> void:
	if not visible:
		return
	clock += 0 if reduced else delta
	var pulse := 0.5 + sin(clock * 4.8) * 0.5
	rim_light.albedo_color = Color("#5acfff").lerp(Color.WHITE, pulse)
	focus.albedo_color = Color("#9fffee").lerp(Color.WHITE, pulse)
	for i in stars.size():
		stars[i].scale = Vector3.ONE * (0.79 + 0.21 * sin(clock * 3.0 + i * 2.0))
