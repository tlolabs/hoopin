extends Node3D

const Geo := preload("res://arena/geometry.gd")
const Fan := preload("res://arena/fan.gd")
const CROWD := preload("res://arena/crowd.gdshader")
const CENTER := Vector3(0, 0, 6.25)
const RADII := Vector2(11.7, 12.5)
const VARIANTS := 12
const STEPS := 80
const ROWS := 10

var shades: Array[StandardMaterial3D] = []
var house := ShaderMaterial.new()
var crowd_count := 0
var near_lights := Node3D.new()
var beat := 0.0
var clock := 0.0
var reduced := false
var theme_name := ""
var floor_glow: StandardMaterial3D


func _ready() -> void:
	for i in 6:
		shades.append(Geo.material(Color.WHITE))
	house.shader = CROWD
	floor_glow = Geo.glow(Color("#4282ff66"))
	Geo.floor_panel(self, CENTER - Vector3.UP * 0.36, Vector2(62, 62), shades[1])
	Geo.floor_panel(self, CENTER - Vector3.UP * 0.34, Vector2(25, 28), floor_glow)
	seating()
	rig_lights()
	set_theme("classic")


func set_theme(style: String) -> void:
	if style == theme_name:
		return
	theme_name = style
	var scheme: Array = Geo.THEMES[style]
	for i in shades.size():
		shades[i].albedo_color = Color(scheme[i])
	house.set_shader_parameter("haze", Color(scheme[1]))
	house.set_shader_parameter("light_color", Color(scheme[4]))
	var glow := Color(scheme[3])
	glow.a = 0.6
	floor_glow.albedo_color = glow


func at(angle: float, offset: float, height: float) -> Vector3:
	return CENTER + Vector3(sin(angle) * (RADII.x + offset), height, -cos(angle) * (RADII.y + offset))


func belt(offset: float, low: float, top: float, shade: int, outer := 0.0) -> void:
	var strip := PackedVector3Array()
	for i in range(STEPS + 1):
		var angle := TAU * i / STEPS
		strip.append(at(angle, offset, low))
		strip.append(at(angle, offset + outer, top))
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = strip
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLE_STRIP, arrays)
	shades[shade].cull_mode = BaseMaterial3D.CULL_DISABLED
	Geo.setup(self, mesh, Vector3.ZERO, Vector3.ONE, shades[shade])


func ribbon(offset: float, height: float) -> void:
	belt(offset, height - 0.08, height + 0.82, 0)
	belt(offset - 0.012, height, height + 0.74, 2)
	belt(offset - 0.028, height + 0.05, height + 0.12, 3)
	belt(offset - 0.028, height + 0.61, height + 0.72, 4)
	var count := 40 if offset > 1 else 28
	var strips := Geo.batch(self, BoxMesh.new(), count * 3, shades[4])
	for i in count:
		var angle := TAU * i / count
		var basis := Basis(Vector3.UP, -angle) * Basis(Vector3.BACK, -0.46)
		for k in 3:
			var origin := at(angle + (k - 1) * 0.018, offset - 0.075, height + 0.37)
			strips.multimesh.set_instance_transform(i * 3 + k, Transform3D(basis.scaled_local(Vector3(0.105, 0.32, 0.042)), origin))


func seating() -> void:
	var seats := []
	var random := RandomNumberGenerator.new()
	random.seed = 867
	for style in VARIANTS * 2:
		seats.append([])
	belt(10.2, -0.4, 15, 0)
	ribbon(0.0, -0.2)
	for row in ROWS:
		var offset := 0.5 + row * 0.87
		var upper := row >= 5
		var height := 0.47 + row * 0.62 + (0.72 if upper else 0.0)
		if row == 5:
			ribbon(offset - 0.46, height - 0.83)
		belt(offset - 0.38, height - 0.75, height, 0 if upper else 1)
		belt(offset - 0.38, height, height, 1 if upper else 2, 0.90)
		var count := int(TAU * (RADII.x + offset) / (0.85 if upper else 0.91))
		for i in count:
			var angle := TAU * (i + (row % 2) * 0.4) / count
			# Leave radial aisles clear.
			if absf(sin(angle * 4.0 + 0.25)) < 0.11:
				continue
			var pos := at(angle, offset + random.randf_range(-0.045, 0.045), height)
			var s := random.randf_range(0.88, 1.08)
			var facing := Basis.looking_at(pos - CENTER - Vector3.UP * pos.y)
			var transform := Transform3D(facing.scaled_local(Vector3(s, s, s)), pos)
			var data := Color(random.randf(), row / 9.0, random.randf(), random.randf())
			var section := random.randi_range(0, VARIANTS - 1) + (VARIANTS if upper else 0)
			seats[section].append([transform, data])
			crowd_count += 1
	for style in seats.size():
		var mesh := Fan.new().build(style % VARIANTS, style >= VARIANTS)
		var batch := Geo.batch(self, mesh, seats[style].size(), house, true)
		batch.name = "Section%d" % (style + 1)
		batch.extra_cull_margin = 1
		for i in seats[style].size():
			batch.multimesh.set_instance_transform(i, seats[style][i][0])
			batch.multimesh.set_instance_color(i, Color.WHITE)
			batch.multimesh.set_instance_custom_data(i, seats[style][i][1])
	ribbon(8.9, 7.5)
	belt(9.4, 9.1, 9.25, 3)
	belt(9.4, 9.28, 9.35, 4)


func rig_lights() -> void:
	# The near-side lighting truss sits between the high board camera and
	# the baseline. Group it separately so that camera has a clear view.
	near_lights.name = "NearLighting"
	add_child(near_lights)
	var lamps := [[], []]
	var aura := Geo.glow(Color("#72cfffaa"))
	aura.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	var lamps_mesh := SphereMesh.new()
	lamps_mesh.radius = 0.11
	lamps_mesh.height = 0.22
	lamps_mesh.radial_segments = 8
	lamps_mesh.rings = 4
	for i in 12:
		var angle := TAU * (i + 0.5) / 12.0
		var rack := Node3D.new()
		var front := cos(angle) < -0.4
		(near_lights if front else self).add_child(rack)
		rack.position = at(angle, 1.8, 7.2)
		rack.look_at(CENTER, Vector3.UP, true)
		Geo.box(rack, Vector3.ZERO, Vector3(3.82, 0.83, 0.2), shades[0])
		Geo.box(rack, Vector3(0, 0, 0.11), Vector3(3.68, 0.72, 0.12), shades[3])
		for k in range(-5, 6):
			for direction in [-1, 1]:
				lamps[int(front)].append(rack.transform * Transform3D(Basis.IDENTITY, Vector3(k * 0.325, direction * 0.16, 0.21)))
		Geo.quad(rack, Vector3(0, 0, 0.29), Vector2(6.8, 3.3), aura)
		Geo.quad(rack, Vector3(0, 0, 0.315), Vector2(5.1, 1.6), aura)
	for section in 2:
		var lights := Geo.batch(near_lights if section else self, lamps_mesh, lamps[section].size(), Geo.solid(Color("#f6ffff")))
		for i in lamps[section].size():
			lights.multimesh.set_instance_transform(i, lamps[section][i])
	# Scattered phone flashes punctuate the back rows.
	var flashes := Geo.batch(self, lamps_mesh, 94, shades[4])
	var random := RandomNumberGenerator.new()
	random.seed = 618
	for i in 94:
		var row := random.randi_range(1, 9)
		var pos := at(random.randf_range(0, TAU), row * 0.87, 1.23 + row * 0.62 + (0.72 if row >= 5 else 0.0))
		flashes.multimesh.set_instance_transform(i, Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * random.randf_range(0.2, 0.5)), pos))


func cheer() -> void:
	beat = 1.8


func _process(delta: float) -> void:
	beat = maxf(0, beat - delta)
	if not reduced:
		clock += delta
	house.set_shader_parameter("clock", clock)
	house.set_shader_parameter("cheer", 0.0 if reduced else smoothstep(0.0, 0.62, beat))
