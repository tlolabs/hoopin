extends RefCounted
## Small reusable mesh and material library for the court's metre-scale parts.

const PAINT := preload("res://arena/paint.gdshader")
const INK := Color("#091235")
const THEMES := {
	"classic": ["#070e35", "#0e225c", "#1344be", "#278aff", "#81f4ff", "#fff1ad"],
	"sunset": ["#220f3c", "#3b1d59", "#b32061", "#ff5769", "#ffb38a", "#fff398"],
	"neon": ["#120932", "#280d59", "#5d20bf", "#b13afe", "#55ffff", "#fc96ff"],
}
static var meshes := {}
static var solids := {}
static var paints := {}


static func material(color: Color, texture: Texture2D = null, transparent := false) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = color
	mat.albedo_texture = texture
	if transparent or color.a < 1.0:
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return mat


static func solid(color: Color) -> StandardMaterial3D:
	if not solids.has(color):
		solids[color] = material(color)
	return solids[color]


static func paint(color: Color, outline := 0.20) -> ShaderMaterial:
	var key := str(color) + "/" + str(outline)
	if not paints.has(key):
		var mat := ShaderMaterial.new()
		mat.shader = PAINT
		mat.set_shader_parameter("paint", color)
		mat.set_shader_parameter("ink", outline)
		paints[key] = mat
	return paints[key]


static func setup(parent: Node, what: Mesh, pos: Vector3, size: Vector3, mat: Material) -> MeshInstance3D:
	var item := MeshInstance3D.new()
	item.mesh = what
	item.material_override = mat
	item.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	item.position = pos
	item.scale = size
	parent.add_child(item)
	return item


static func box(parent: Node, pos: Vector3, size: Vector3, mat: Material) -> MeshInstance3D:
	if not meshes.has("box"):
		meshes.box = BoxMesh.new()
	return setup(parent, meshes.box, pos, size, mat)


static func quad(parent: Node, pos: Vector3, size: Vector2, mat: Material) -> MeshInstance3D:
	if not meshes.has("quad"):
		meshes.quad = QuadMesh.new()
	return setup(parent, meshes.quad, pos, Vector3(size.x, size.y, 1), mat)


static func floor_panel(parent: Node, pos: Vector3, size: Vector2, mat: Material) -> MeshInstance3D:
	var item := quad(parent, pos, size, mat)
	item.rotation.x = -PI * 0.5
	return item


static func sphere(parent: Node, pos: Vector3, radii: Vector3, mat: Material) -> MeshInstance3D:
	if not meshes.has("ball"):
		var ball := SphereMesh.new()
		ball.radius = 1.0
		ball.height = 2.0
		ball.radial_segments = 28
		ball.rings = 14
		meshes.ball = ball
	return setup(parent, meshes.ball, pos, radii, mat)


static func cylinder(sides: int) -> CylinderMesh:
	if not meshes.has(sides):
		var shape := CylinderMesh.new()
		shape.top_radius = 1.0
		shape.bottom_radius = 1.0
		shape.height = 1.0
		shape.radial_segments = sides
		shape.rings = 0
		meshes[sides] = shape
	return meshes[sides]


static func post(parent: Node, pos: Vector3, radius: float, height: float, mat: Material, sides := 28) -> MeshInstance3D:
	return setup(parent, cylinder(sides), pos, Vector3(radius, height, radius), mat)


static func segment(from: Vector3, to: Vector3, radius: float) -> Transform3D:
	var axis := to - from
	var basis := Basis(Quaternion(Vector3.UP, axis.normalized()))
	return Transform3D(basis.scaled_local(Vector3(radius, axis.length(), radius)), (from + to) * 0.5)


static func line(parent: Node, from: Vector3, to: Vector3, radius: float, mat: Material, sides := 12) -> MeshInstance3D:
	var part := setup(parent, cylinder(sides), Vector3.ZERO, Vector3.ONE, mat)
	part.transform = segment(from, to, radius)
	return part


static func ring(parent: Node, center: Vector3, radius: float, tube: float, mat: Material) -> MeshInstance3D:
	var torus := TorusMesh.new()
	torus.inner_radius = radius - tube
	torus.outer_radius = radius + tube
	torus.rings = 48
	torus.ring_segments = 10
	return setup(parent, torus, center, Vector3.ONE, mat)


static func batch(parent: Node, mesh: Mesh, count: int, mat: Material, custom := false) -> MultiMeshInstance3D:
	var instance := MultiMeshInstance3D.new()
	var data := MultiMesh.new()
	data.transform_format = MultiMesh.TRANSFORM_3D
	data.use_colors = custom
	data.use_custom_data = custom
	data.mesh = mesh
	data.instance_count = count
	instance.multimesh = data
	instance.material_override = mat
	instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(instance)
	return instance


static func glow(color: Color, hard := false) -> StandardMaterial3D:
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.48, 0.8, 1.0])
	g.colors = PackedColorArray([Color.WHITE, Color(1, 1, 1, 0.94 if hard else 0.42),
		Color(1, 1, 1, 0.56 if hard else 0.09), Color.TRANSPARENT])
	var tex := GradientTexture2D.new()
	tex.width = 96
	tex.height = 96
	tex.gradient = g
	tex.fill = GradientTexture2D.FILL_RADIAL
	tex.fill_from = Vector2(0.5, 0.5)
	tex.fill_to = Vector2(0.5, 1)
	return material(color, tex, true)
