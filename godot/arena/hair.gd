extends RefCounted
## Local cross sections, ordered from tip to crown. XYZ is the centre,
## W is the radius. Reuse the same curved mesh for each lock and colour.

const PROFILES := {
	"flat_top": [
		Vector4(0, 0.12, 0, 0), Vector4(0, 0.13, 0, 0.419), Vector4(0, 0.20, 0, 0.464),
		Vector4(0, 0.46, 0, 0.488), Vector4(0, 0.535, 0, 0.481), Vector4(0, 0.575, 0, 0.453),
		Vector4(0, 0.591, 0, 0.391), Vector4(0, 0.598, 0, 0),
	],
	"crest": [
		Vector4(0, -0.16, 0, 0), Vector4(0, -0.10, 0, 0.11), Vector4(0, 0.02, 0, 0.139),
		Vector4(0.007, 0.098, 0.015, 0.122), Vector4(0.032, 0.17, 0.048, 0.089),
		Vector4(0.075, 0.239, 0.076, 0.039), Vector4(0.122, 0.274, 0.106, 0),
	],
	"bob": [
		Vector4(0, -0.395, -0.035, 0), Vector4(0, -0.376, -0.021, 0.092),
		Vector4(0, -0.318, 0.004, 0.139), Vector4(0, -0.13, 0.037, 0.155),
		Vector4(0, 0.06, 0.023, 0.169), Vector4(0, 0.222, -0.006, 0.159),
		Vector4(0, 0.346, -0.072, 0.133), Vector4(0, 0.441, -0.196, 0.091),
		Vector4(0, 0.506, -0.322, 0),
	],
	"wave": [
		Vector4(-0.091, -0.506, 0.064, 0), Vector4(-0.023, -0.472, 0.027, 0.070),
		Vector4(0.030, -0.409, -0.006, 0.114), Vector4(0.055, -0.336, 0, 0.142),
		Vector4(0.027, -0.258, 0.036, 0.158), Vector4(-0.045, -0.155, 0.027, 0.158),
		Vector4(-0.069, -0.067, 0.012, 0.154), Vector4(-0.052, 0.027, 0.022, 0.164),
		Vector4(0.030, 0.147, 0.028, 0.168), Vector4(0.058, 0.235, -0.002, 0.163),
		Vector4(0.027, 0.325, -0.068, 0.155), Vector4(-0.043, 0.423, -0.175, 0.112),
		Vector4(-0.053, 0.51, -0.28, 0),
	],
}
static var cache := {}


static func mesh(style: String) -> ArrayMesh:
	if cache.has(style):
		return cache[style]
	var anchors: Array = PROFILES[style]
	var rings := [anchors[0]]
	for i in range(1, anchors.size()):
		var a: Vector4 = anchors[i - 1]
		var b: Vector4 = anchors[i]
		if style == "wave" or style == "bob":
			rings.append(a.cubic_interpolate(b, anchors[maxi(0, i - 2)], anchors[mini(i + 1, anchors.size() - 1)], 0.5))
		rings.append(b)
	var sides := 40 if style == "flat_top" else 14
	var points := PackedVector3Array()
	var normals := PackedVector3Array()
	var indices := PackedInt32Array()
	for j in rings.size():
		var section: Vector4 = rings[j]
		var up: Vector4 = rings[mini(j + 1, rings.size() - 1)] - rings[maxi(j - 1, 0)]
		for i in sides:
			var a := TAU * i / sides
			var radial := Vector3(cos(a), 0, sin(a))
			var tangent := Vector3(up.x, up.y, up.z) + up.w * radial
			points.append(Vector3(section.x, section.y, section.z) + section.w * radial)
			normals.append(tangent.cross(Vector3(-radial.z, 0, radial.x)).normalized())
			if j > 0:
				var q := (j - 1) * sides + i
				var r := (j - 1) * sides + (i + 1) % sides
				if j > 1:
					indices.append_array(PackedInt32Array([q, r, q + sides]))
				if j < rings.size() - 1:
					indices.append_array(PackedInt32Array([r, r + sides, q + sides]))
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = points
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_INDEX] = indices
	var result := ArrayMesh.new()
	result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	cache[style] = result
	return result
