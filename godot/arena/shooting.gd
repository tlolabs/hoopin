extends Node3D
## Physical shooting court. The camera, guided path, animated shooter and
## replay all live in the same world as the basket and the surrounding bowl.

signal contact(kind: String)
signal outcome(flight: Dictionary)
signal completed

const Geo := preload("res://arena/geometry.gd")
const Shot := preload("res://game/shot.gd")
const Goal := preload("res://arena/goal.gd")
const Shooter := preload("res://arena/shooter.gd")
const FLOORS := {
	"classic": preload("res://art/classic.png"),
	"neon": preload("res://art/neon.png"),
	"sunset": preload("res://art/sunset.png"),
}
const WINDUP := 0.17
const DOTS := 19
const GUIDE := Color("#fff5c5")
const ADJUST := Color("#ffad42")
const READY := Color("#50ffad")
const DECK := [
	Vector3(-9, 0, -3.4), Vector3(9, 0, -3.4), Vector3(9, 0, 16.6), Vector3(-9, 0, 16.6),
]

var goal := Goal.new()
var avatar: Shooter
var camera: Camera3D
var wood := Geo.material(Color.WHITE)
var hardwood := ImmediateMesh.new()
var floor_outline := PackedVector3Array()
var ball: MeshInstance3D
var ball_shadow: MeshInstance3D
var player_shadow: MeshInstance3D
var highlight: MeshInstance3D
var guides: MultiMeshInstance3D
var trace: MultiMeshInstance3D
var preview_material := ShaderMaterial.new()
var aimed := false
var spot := 2
var bank := false
var angle := 0
var arc := Shot.DEFAULT_ARC
var target_power := Shot.CENTER
var hint := ""
var blind := false
var assisted := true
var reduced := false
var flight := {}
var elapsed := 0.0
var clock := 0.0
var viewport := Vector2(1280, 800)
var launch_camera := Transform3D.IDENTITY
var close_camera := Transform3D.IDENTITY
var launch_fov := 60.0
var preview := {}


func _ready() -> void:
	Geo.setup(self, hardwood, Vector3.ZERO, Vector3.ONE, wood).name = "Hardwood"
	for side in [-1, 1]:
		Geo.box(self, Vector3(side * 9, -0.14, 6.6), Vector3(0.06, 0.27, 20), Geo.solid(Geo.INK))
		Geo.box(self, Vector3(0, -0.14, 6.6 + side * 10), Vector3(18.06, 0.27, 0.06), Geo.solid(Geo.INK))
	add_child(goal)
	goal.name = "Basket"
	var leather := Geo.paint(Color("#ff8422")).duplicate()
	leather.set_shader_parameter("basketball", true)
	leather.set_shader_parameter("polish", 0.27)
	ball = Geo.sphere(self, Vector3.ZERO, Vector3.ONE * Shot.BALL, leather)
	ball.name = "Basketball"
	ball_shadow = Geo.floor_panel(self, Vector3.ZERO, Vector2(0.57, 0.57), Geo.glow(Color("#350d235c"), true))
	player_shadow = Geo.floor_panel(self, Vector3.ZERO, Vector2(1.72, 0.99), Geo.glow(Color("#3a173d95"), true))
	highlight = Geo.ring(self, Vector3.ZERO, 0.811, 0.019, Geo.solid(Color("#fff4a9")))
	var dot := SphereMesh.new()
	dot.radial_segments = 10
	dot.rings = 6
	dot.radius = 1.0
	dot.height = 2.0
	preview_material.shader = preload("res://arena/guide.gdshader")
	guides = Geo.batch(self, dot, DOTS, preview_material)
	guides.name = "Guide"
	trace = Geo.batch(self, dot, 6, Geo.material(Color("#ffae3371")))
	trace.name = "Trail"
	trace.visible = false


func open(view: Camera3D, at: int, look: Dictionary, number: int, style: String, assist: bool, glass: bool, hidden_aim: bool, direction := 0, loft := Shot.DEFAULT_ARC) -> void:
	camera = view
	spot = at
	blind = hidden_aim
	assisted = assist
	flight = {}
	trace.visible = false
	elapsed = 0
	goal.highlight(false)
	goal.pulse(0)
	goal.set_theme(style)
	wood.albedo_texture = FLOORS[style]
	if not avatar or avatar.look != look or avatar.number != number:
		if avatar:
			avatar.hide()
			avatar.queue_free()
		avatar = Shooter.new()
		add_child(avatar)
		avatar.name = "Shooter"
		avatar.make(look, number)
	avatar.show()
	bank = glass
	set_line(direction, loft)


func set_line(direction: int, loft: int) -> void:
	angle = 0 if assisted else direction
	arc = Shot.DEFAULT_ARC if assisted else loft
	# Turn around the shooting hand, keeping the physical release point
	# fixed at the spot used by the guide and the simulation.
	avatar.rotation.y = deg_to_rad(Shot.BEARING[spot] - angle)
	avatar.loft = deg_to_rad(arc - Shot.DEFAULT_ARC)
	avatar.position = Shot.release_at(spot) - Vector3.UP * Shot.RELEASE - avatar.basis * Shooter.OFFSET
	player_shadow.position = avatar.position + Vector3.UP * 0.018
	highlight.position = avatar.position + Vector3.UP * 0.023
	ball.position = avatar.pose(clock, 0, 0, reduced)
	ball.rotation = Vector3(0.24, avatar.rotation.y - 0.24, -0.49)
	move_shadow()
	target_power = Shot.target_power(spot, assisted, bank, arc)
	preview = Shot.simulate(spot, target_power, assisted, bank, angle, arc)
	hint = "" if assisted or blind else Shot.alignment_hint(spot, bank, angle, arc, preview)
	guides.visible = not blind
	aimed = false
	goal.highlight(false)
	preview_material.set_shader_parameter("tint", GUIDE if hint.is_empty() else ADJUST)
	for i in DOTS:
		var t: float = preview.event_time * (i + 0.52) / DOTS
		var p := Shot.sample(preview, t)
		var radius := (0.050 if i % 3 == 0 else 0.036) * (1.0 + i * 0.035)
		guides.multimesh.set_instance_transform(i, Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * radius), p))


func aim(power: float) -> void:
	var ready := hint.is_empty() and Shot.green(power, assisted, target_power) and not blind
	if ready == aimed:
		return
	aimed = ready
	goal.highlight(ready)
	preview_material.set_shader_parameter("tint", READY if ready else GUIDE)


func frame(screen: Vector2) -> void:
	viewport = screen
	var ratio := screen.x / screen.y
	var n := Shot.outwards(spot)
	var right := Vector3.UP.cross(n)
	var distance: float = Shot.DISTANCE[spot]
	var back := 4.65 if ratio >= 0.65 else 5.18
	var offset := clampf(ratio * 1.27 - 0.31, 0.15, 1.54)
	var eye := n * (distance + back) + right * offset + Vector3.UP * 2.56
	var target := Shot.RIM - right * clampf(ratio * 0.64, 0.14, 0.81)
	launch_fov = 61.0 if ratio > 0.65 else 64.5
	if ratio > 2.0:
		launch_fov = 65.0
	launch_camera = Transform3D(Basis.IDENTITY, eye).looking_at(target)
	launch_camera = launch_camera.rotated_local(Vector3.RIGHT, -0.116)
	if not assisted:
		frame_arc()
	# Follow the shot over the shoulder, easing towards a higher three-
	# quarter view of the rim. On reduced motion the camera stays planted.
	var side := -1.0 if spot >= 3 and spot <= 4 else 1.0
	var finish := n * (5.35 if ratio > 0.72 else 6.35) + Vector3.UP * 3.71 + right * side * minf(1.22, ratio)
	close_camera = Transform3D(Basis.IDENTITY, finish).looking_at(Shot.RIM - Vector3.UP * 0.32)
	place_camera(true)


func frame_arc() -> void:
	# Fit the selected arc below the heading and leave headroom for a
	# full-strength miss. Reduced motion uses this same view for the flight.
	var local := launch_camera.inverse()
	var origin := Shot.release_at(spot)
	var extent := tan(deg_to_rad(launch_fov * 0.5))
	var extra := 0.0
	for power in [target_power, 1.0]:
		var v := Shot.launch(spot, power, false, bank, angle, arc)
		var limit := atan(extent * (0.64 if power == target_power else 0.90))
		# The highest apparent point is on the way up, before the apex.
		for step in range(2, 13):
			var t := v.y / Shot.G * step / 12.0
			var point := local * (origin + v * t - Vector3.UP * (0.5 * Shot.G * t * t))
			extra = maxf(extra, atan2(point.y, -point.z) - limit)
	var lift := extra * 0.54
	launch_camera = launch_camera.rotated_local(Vector3.RIGHT, lift)
	launch_fov += rad_to_deg(lift) * 2.6


func place_camera(reframe := false) -> void:
	var t := 0.0
	if not flight.is_empty() and not reduced:
		var alpha := clampf(elapsed / preview.event_time, 0, 1)
		t = smoothstep(0.12, 1.0, alpha)
	var fov := lerpf(launch_fov, 51.0, t)
	reframe = reframe or not is_equal_approx(camera.fov, fov)
	camera.fov = fov
	var pose := launch_camera.interpolate_with(close_camera, t)
	if t > 0.0:
		# A high half-court arc can pass over the advancing camera. Keep a
		# cushion behind short attempts and tilt only as the ball approaches
		# the edges of the picture. Hold focus on the rim after a make.
		var point := Shot.sample(flight, minf(elapsed, flight.event_time))
		var outward := Shot.outwards(spot)
		var distance := (pose.origin - point).dot(outward)
		var cushion := 4.65 if assisted else maxf(4.65, (point.y - Shot.RIM.y) * 1.68)
		var close := maxf(0, cushion - distance)
		pose.origin += outward * close * close / (close + 0.19)
		var extent := tan(deg_to_rad(camera.fov * 0.5))
		var relative := pose.inverse() * point
		var pan := correction(atan2(relative.x, -relative.z), atan(0.47 * extent * viewport.aspect()))
		pose = pose.rotated_local(Vector3.UP, -pan)
		relative = pose.inverse() * point
		var tilt := correction(atan2(relative.y, -relative.z), atan(0.54 * extent))
		pose = pose.rotated_local(Vector3.RIGHT, tilt)
	reframe = reframe or camera.transform != pose
	camera.transform = pose
	if reframe:
		frame_floor()
	avatar.visible = t < 0.69


func frame_floor() -> void:
	# Clip the court in world space first. Software GL can drop entire
	# triangles that extend beyond the sides of a moving camera. Keep the
	# vertices just inside the view and map the markings to fixed metres.
	floor_outline = PackedVector3Array(DECK)
	for plane: Plane in camera.get_frustum():
		plane.d -= 0.00005
		floor_outline = Geometry3D.clip_polygon(floor_outline, plane)
	hardwood.clear_surfaces()
	if floor_outline.size() < 3:
		return
	hardwood.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
	hardwood.surface_set_normal(Vector3.UP)
	for i in range(1, floor_outline.size() - 1):
		for index in [0, i, i + 1]:
			var p := floor_outline[index]
			hardwood.surface_set_uv(Vector2((p.x + 9) / 18, (p.z + 3.4) / 20))
			hardwood.surface_add_vertex(p)
	hardwood.surface_end()


static func correction(angle: float, limit: float) -> float:
	var extra := maxf(0, absf(angle) - limit)
	return signf(angle) * extra * extra / (extra + 0.075)


func release(power: float) -> Dictionary:
	flight = Shot.simulate(spot, power, assisted, bank, angle, arc)
	elapsed = -WINDUP if not reduced else 0.0
	goal.highlight(false)
	guides.visible = false
	return flight


func move_shadow() -> void:
	ball_shadow.position = Vector3(ball.position.x, 0.012, ball.position.z)
	var s := 0.45 + ball.position.y * 0.057
	ball_shadow.scale = Vector3(s, s, 1)
	ball_shadow.visible = absf(ball.position.x) < 9 and ball.position.z >= -3.4 and ball.position.z <= 16.6


func _process(delta: float) -> void:
	if not visible or not avatar:
		return
	if not reduced:
		clock += delta
	if flight.is_empty():
		ball.position = avatar.pose(clock, 0, 0, reduced)
		move_shadow()
		return
	advance(delta)


func advance(delta: float) -> void:
	var before := elapsed
	elapsed += delta
	var point := avatar.pose(clock, clampf(1.0 + elapsed / WINDUP, 0, 1), maxf(0, elapsed), reduced)
	ball.position = point if elapsed < 0 else Shot.sample(flight, elapsed)
	if elapsed >= 0:
		ball.rotation.x = 0.24 + elapsed * 8.6
	move_shadow()
	place_camera()
	if not reduced and elapsed > 0.04 and elapsed < flight.event_time:
		trace.visible = true
		for i in 6:
			var trail_pos := Shot.sample(flight, elapsed - 0.016 * (i + 1))
			var radius := Shot.BALL * (0.8 - 0.114 * i)
			trace.multimesh.set_instance_transform(i, Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * radius), trail_pos))
	else:
		trace.visible = false
	for key in ["glass_time", "rim_time", "floor_time"]:
		var when: float = flight[key]
		if when > 0 and before < when and elapsed >= when:
			contact.emit(key.trim_suffix("_time"))
	if before < flight.event_time and elapsed >= flight.event_time:
		outcome.emit(flight)
	if flight.made and not reduced:
		goal.pulse(sin(PI * clampf((elapsed - flight.event_time) / 0.43, 0, 1)))
	if elapsed >= maxf(flight.duration, flight.event_time + 0.69):
		flight = {}
		completed.emit()
