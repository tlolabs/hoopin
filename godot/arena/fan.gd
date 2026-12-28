extends RefCounted
## Each crowd variant is a single little 3D mesh. UVs mark how far each
## arm vertex should lift. The tiers instance the meshes in a few draw calls.

const SKIN := ["#ffb779", "#bc6748", "#fc9962", "#ffdfa5", "#954a39", "#ca7650"]
const SHIRT := ["#f64f63", "#4c71ff", "#ffb534", "#34d9ce", "#bc81ff", "#f1f6ff", "#ff7727", "#2562de"]
const HAIR := ["#211836", "#371939", "#fa953e", "#51213b", "#ae5135", "#251c4a"]

var vertices := PackedVector3Array()
var normals := PackedVector3Array()
var colors := PackedColorArray()
var motions := PackedVector2Array()
var indices := PackedInt32Array()
var distant := false


func part(center: Vector3, radii: Vector3, tint: Color, sides := 7, levels := 4, arm := 0.0) -> void:
	if distant:
		sides = maxi(4, sides - 2)
		levels -= 1
	var start := vertices.size()
	for j in range(levels + 1):
		var lat := PI * (float(j) / levels - 0.5)
		for i in sides:
			var angle := TAU * i / sides
			var normal := Vector3(cos(angle) * cos(lat), sin(lat), sin(angle) * cos(lat))
			var pos := center + radii * normal
			vertices.append(pos)
			normals.append(normal)
			colors.append(tint)
			motions.append(Vector2(arm, clampf((pos.y - 0.35) / 0.28, 0, 1) if arm else 0.0))
			if j > 0:
				var q := start + (j - 1) * sides + i
				var r := start + (j - 1) * sides + (i + 1) % sides
				if j > 1:
					indices.append_array(PackedInt32Array([q, r, q + sides]))
				if j < levels:
					indices.append_array(PackedInt32Array([r, r + sides, q + sides]))


func build(style: int, upper := false) -> ArrayMesh:
	distant = upper
	var skin := Color(SKIN[(style * 5) % SKIN.size()])
	var kit := Color(SHIRT[style % SHIRT.size()])
	var hair := Color(HAIR[(style * 7 + 3) % HAIR.size()])
	part(Vector3(0, 0.25, 0), Vector3(0.35, 0.34, 0.23), kit)
	part(Vector3(0, 0.72, -0.035), Vector3(0.297, 0.303, 0.268), hair)
	part(Vector3(0, 0.675, 0.054), Vector3(0.266, 0.25, 0.227), skin, 9)
	if style % 3 == 0:
		part(Vector3(0, 0.94, 0), Vector3(0.315, 0.17, 0.284), kit)
		part(Vector3(0, 0.882, 0.14), Vector3(0.34, 0.052, 0.27), kit.lightened(0.16))
	elif style % 3 == 1:
		part(Vector3(-0.13, 0.91, 0.128), Vector3(0.184, 0.15, 0.16), hair)
		part(Vector3(0.105, 0.92, 0.124), Vector3(0.2, 0.124, 0.14), hair)
	else:
		part(Vector3(0, 0.86, 0.064), Vector3(0.31, 0.077, 0.28), Color("#e9eaff"), 8, 3)
	for side in [-1, 1]:
		part(Vector3(side * 0.098, 0.70, 0.266), Vector3(0.027, 0.046, 0.025), Color("#181135"), 5, 3)
		part(Vector3(side * 0.332, 0.445, 0.015), Vector3(0.08, 0.19, 0.078), skin, 5, 3, side)
		part(Vector3(side * 0.344, 0.63, 0.018), Vector3(0.09, 0.096, 0.086), skin, 5, 3, side)
	part(Vector3(0, 0.57, 0.245), Vector3(0.066, 0.034 if style % 2 else 0.06, 0.042), Color("#6e2441"), 5, 3)
	var data := []
	data.resize(Mesh.ARRAY_MAX)
	data[Mesh.ARRAY_VERTEX] = vertices
	data[Mesh.ARRAY_NORMAL] = normals
	data[Mesh.ARRAY_COLOR] = colors
	data[Mesh.ARRAY_TEX_UV] = motions
	data[Mesh.ARRAY_INDEX] = indices
	var result := ArrayMesh.new()
	result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, data)
	return result
