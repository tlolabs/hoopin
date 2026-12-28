extends Node3D

const Geo := preload("res://arena/geometry.gd")
const Shot := preload("res://game/shot.gd")
const KNOTS := 12
const ROWS := 4
const FRAME := Color("#b1efff")
const GREEN := Color("#69ffc0")

var frame := Geo.material(FRAME)
var pad := Geo.material(Color("#114abe"))
var trim := Geo.material(Color("#58cfff"))
var rim: MeshInstance3D
var net: MultiMeshInstance3D
var glint: MeshInstance3D
var glowing := false


func _ready() -> void:
	var z := Shot.BOARD_Z
	var center := (Shot.GLASS_MIN + Shot.GLASS_MAX) * 0.5
	var size := Shot.GLASS_MAX - Shot.GLASS_MIN
	var navy := Geo.solid(Geo.INK)
	var white := Geo.solid(Color("#f6feff"))
	var steel := Geo.paint(Color("#6597d6"))
	var red := Geo.paint(Color("#ff501a"))
	# Stanchion, braced top arm and wraparound padding.
	Geo.box(self, Vector3(0, 0.11, -2.13), Vector3(1.18, 0.22, 1.04), navy)
	Geo.box(self, Vector3(0, 1.82, -2.08), Vector3(0.31, 3.58, 0.34), navy)
	Geo.box(self, Vector3(0, 1.84, -2.065), Vector3(0.27, 3.52, 0.37), steel)
	Geo.box(self, Vector3(0, 1.08, -2.08), Vector3(0.56, 1.91, 0.58), navy)
	Geo.box(self, Vector3(0, 1.08, -2.06), Vector3(0.57, 1.82, 0.6), pad)
	Geo.box(self, Vector3(-0.14, 1.08, -1.75), Vector3(0.062, 1.82, 0.012), trim)
	for side in [-1, 1]:
		Geo.line(self, Vector3(0, 3.54, -2.08), Vector3(side * 0.58, 3.54, z - 0.11), 0.081, steel)
		Geo.line(self, Vector3(0, 2.46, -2.08), Vector3(side * 0.58, 3.54, z - 0.11), 0.06, steel)
	Geo.floor_panel(self, Vector3(0, 0.009, -2.04), Vector2(2.3, 1.7), Geo.glow(Color("#08123683"), true))

	# The coloured frame and transparent pane use the collider's exact bounds.
	Geo.box(self, center, size, Geo.material(Color("#73c1f9bb")))
	rectangle(center, Vector2(size.x, size.y), 0.12, 0.144, navy)
	rectangle(center + Vector3(0, 0, 0.047), Vector2(size.x - 0.036, size.y - 0.036), 0.056, 0.091, frame)
	rectangle(Vector3(0, 3.40, z + 0.01), Vector2(0.85, 0.69), 0.09, 0.012, navy)
	rectangle(Vector3(0, 3.40, z + 0.024), Vector2(0.85, 0.69), 0.052, 0.018, white)
	for i in [0.0, 0.205]:
		var slash := Geo.quad(self, Vector3(-0.85 + i, 4.00, z + 0.015), Vector2(0.125 if not i else 0.042, 0.77), Geo.material(Color("#e7ffff80")))
		slash.rotation.z = -0.66
	Geo.box(self, Vector3(0, Shot.RIM.y, z + 0.063), Vector3(0.3, 0.146, 0.14), navy)
	Geo.box(self, Vector3(0, Shot.RIM.y, (z - Shot.RING) * 0.5), Vector3(0.224, 0.098, -z - Shot.RING + 0.08), red)

	rim = Geo.ring(self, Shot.RIM, Shot.RING, Shot.TUBE, Geo.paint(Color("#ff5c16"), 0.31))
	rim.name = "Rim"
	Geo.ring(self, Shot.RIM + Vector3.UP * 0.021, Shot.RING, 0.008, Geo.solid(Color("#ffc053")))
	glint = Geo.ring(self, Shot.RIM, Shot.RING + 0.04, 0.009, Geo.solid(GREEN))
	glint.visible = false
	build_net(white)


func rectangle(center: Vector3, size: Vector2, width: float, depth: float, mat: Material) -> void:
	for s in [-1, 1]:
		Geo.box(self, center + Vector3(s * size.x * 0.5, 0, 0), Vector3(width, size.y, depth), mat)
		Geo.box(self, center + Vector3(0, s * size.y * 0.5, 0), Vector3(size.x + width, width, depth), mat)


func knot(i: int, row: int) -> Vector3:
	var t := float(row) / ROWS
	var angle := TAU * (i + (row % 2) * 0.5) / KNOTS
	var radius := lerpf(Shot.RING - 0.015, 0.20, 1.0 - (1.0 - t) * (1.0 - t))
	return Vector3(radius * cos(angle), -0.012 - 0.565 * t, radius * sin(angle))


func build_net(mat: Material) -> void:
	net = Geo.batch(self, Geo.cylinder(5), KNOTS * (ROWS * 2 + 1), mat)
	net.name = "Net"
	net.position = Shot.RIM
	var index := 0
	for i in KNOTS:
		for row in ROWS:
			var start := knot(i, row)
			for offset in [0, 2 * (row % 2) - 1]:
				var to := knot(i + offset, row + 1)
				net.multimesh.set_instance_transform(index, Geo.segment(start, to, 0.0092))
				index += 1
		net.multimesh.set_instance_transform(index, Geo.segment(knot(i, ROWS), knot(i + 1, ROWS), 0.011))
		index += 1


func pulse(value: float) -> void:
	net.scale = Vector3(1 + value * 0.055, 1 + value * 0.42, 1 + value * 0.055)
	net.rotation.x = value * 0.09


func highlight(on: bool) -> void:
	if on == glowing:
		return
	glowing = on
	frame.albedo_color = GREEN if on else FRAME
	glint.visible = on


func set_theme(theme: String) -> void:
	pad.albedo_color = Color(Geo.THEMES[theme][2])
	trim.albedo_color = Color(Geo.THEMES[theme][4])
