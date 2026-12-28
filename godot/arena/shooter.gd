extends Node3D
## Articulated chibi player, in local court coordinates facing -Z. The
## basketball is separate so the hand-off to its trajectory is continuous.

const Geo := preload("res://arena/geometry.gd")
const Hair := preload("res://arena/hair.gd")
const Art := preload("res://ui/art.gd")
const Shot := preload("res://game/shot.gd")
const Book := Art.Book
const OFFSET := Vector3(0.66, 0, -0.32)
const WHITE := Color("#fff9ec")

var kit: Color
var skin: Color
var hair: Color
var shoe: Color
var body: Node3D
var skull: Node3D
var hands := []
var legs := []
var look: Dictionary
var number: int
var loft := 0.0
var hair_parts := []


func make(appearance: Dictionary, jersey: int) -> void:
	look = appearance
	number = jersey
	kit = Color(Book.COLORS[look.uniform])
	skin = Color(Book.SKINS[look.skin].base)
	hair = Color(Book.HAIR_COLORS[look.hairColor].base)
	shoe = Color(Book.COLORS[look.shoeColor])
	body = Node3D.new()
	add_child(body)
	var cloth := Geo.paint(kit)
	var piping := Geo.paint(WHITE, 0.12)
	for s in [-1, 1]:
		var ankle := Vector3(0.20 * s, 0.15, -0.056 * s)
		var foot := Node3D.new()
		add_child(foot)
		foot.position = ankle
		foot.rotation.y = -0.23 * s
		sneaker(foot)
		legs.append({
			"ankle": ankle, "shoe": foot,
			"calf": Geo.post(body, Vector3.ZERO, 0.07, 1, Geo.paint(skin)),
			"sock": Geo.post(body, Vector3.ZERO, 0.073, 1, piping),
		})
		# Hem, collar piping and jersey number mirror the illustrated tokens.
		var hem := Vector3(0.135 * s, 0.49, 0)
		Geo.post(body, hem, 0.167, 0.235, cloth).rotation.z = s * 0.15
		Geo.post(body, hem - Vector3.UP * 0.079, 0.171, 0.028, piping).rotation.z = s * 0.15
		var shoulder := Vector3(0.204 * s, 0.848, -0.052)
		hands.append({
			"s": s, "shoulder": shoulder,
			"upper": Geo.post(body, Vector3.ZERO, 0.07, 1, Geo.paint(skin)),
			"elbow": Geo.sphere(body, Vector3.ZERO, Vector3.ONE * 0.082, Geo.paint(skin)),
			"fore": Geo.post(body, Vector3.ZERO, 0.069, 1, Geo.paint(skin)),
			"cuff": Geo.post(body, Vector3.ZERO, 0.076, 1, piping),
			"palm": Geo.sphere(body, Vector3.ZERO, Vector3(0.095, 0.109, 0.093), Geo.paint(skin)),
		})
	var torso := Geo.post(body, Vector3(0, 0.733, 0), 0.255, 0.398, cloth)
	torso.scale.z *= 0.74
	for s in [-1, 1]:
		Geo.line(body, Vector3(s * 0.193, 0.564, 0.123), Vector3(s * 0.191, 0.91, 0.123), 0.02, piping)
		Geo.line(body, Vector3(s * 0.155, 0.93, 0.135), Vector3(0, 0.817, 0.181), 0.021, piping)
	var decal := Label3D.new()
	decal.font = Art.BODY
	decal.text = str(number)
	decal.pixel_size = 0.00255
	decal.font_size = 96 if number < 10 else 78
	decal.outline_size = 18
	decal.outline_modulate = Geo.INK
	decal.position = Vector3(0, 0.689, 0.196)
	decal.render_priority = 2
	body.add_child(decal)
	head()


func sneaker(foot: Node3D) -> void:
	var color := Geo.paint(shoe)
	var piping := Geo.paint(WHITE)
	var retro: bool = look.shoes == "retro"
	var speed: bool = look.shoes == "speed"
	var boot: bool = look.shoes == "high"
	var toe := Vector3(0, -0.043, -0.064)
	Geo.sphere(foot, toe - Vector3.UP * 0.055, Vector3(0.121, 0.052, 0.213), Geo.paint(Color("#ffbc77")) if retro else piping)
	Geo.sphere(foot, toe, Vector3(0.116, 0.085, 0.207), piping if retro else color)
	Geo.post(foot, Vector3(0, 0.016, 0.016), 0.111, 0.171 if boot else (0.058 if speed else 0.107), color)
	Geo.post(foot, Vector3(0, 0.079 if boot else 0.039, 0.016), 0.113, 0.021, piping)
	Geo.box(foot, Vector3(0, -0.027, 0.142), Vector3(0.073, 0.039, 0.016), piping)
	for s in [-1, 1]:
		Geo.line(foot, Vector3(s * 0.102, -0.072, -0.15), Vector3(s * 0.115, -0.016, -0.047), 0.017, color if retro else piping)


func tuft(pos: Vector3, size: Vector3, tint: Color) -> MeshInstance3D:
	return Geo.sphere(skull, pos, size, Geo.paint(tint, 0.17))


func head() -> void:
	skull = Node3D.new()
	body.add_child(skull)
	skull.position.y = 1.253
	var darker := Color(Book.HAIR_COLORS[look.hairColor].shadow)
	var lighter := Color(Book.HAIR_COLORS[look.hairColor].shine)
	tuft(Vector3(0, -0.035, -0.018), Vector3(0.467, 0.397, 0.408), skin)
	for s in [-1, 1]:
		tuft(Vector3(0.447 * s, -0.068, -0.02), Vector3(0.105, 0.122, 0.077), skin)
		if look.gender == "girl":
			tuft(Vector3(0.468 * s, -0.158, 0.05), Vector3.ONE * 0.034, Color("#ffdc32"))
		tuft(Vector3(0.184 * s, -0.075, -0.388), Vector3(0.068, 0.096, 0.043), Geo.INK)
		tuft(Vector3(0.184 * s, -0.047, -0.422), Vector3.ONE * 0.022, WHITE)
		Geo.line(skull, Vector3(0, -0.238, -0.365), Vector3(0.11 * s, -0.205, -0.369), 0.016, Geo.solid(Geo.INK))
	var fade: bool = look.hair in ["fade", "mohawk", "flat_top"]
	tuft(Vector3(0, 0.097, 0.067), Vector3(0.488, 0.34 if fade else 0.419, 0.455), hair)
	tuft(Vector3(0, 0.022, 0.125), Vector3(0.463, 0.31, 0.414), darker)
	match look.hair:
		"curls":
			for layer in 2:
				for i in 12:
					var a := TAU * (i + layer * 0.5) / 12
					var r := 0.39 - 0.15 * layer
					var center := Vector3(r * sin(a), 0.252 + layer * 0.135 + 0.024 * cos(a * 3), 0.05 + r * cos(a))
					tuft(center, Vector3.ONE * (0.14 + (i % 3) * 0.009), hair)
		"swoop":
			for i in 4:
				var curl := tuft(Vector3(-0.25 + i * 0.15, 0.334 + i * 0.015, 0.085), Vector3(0.22, 0.222, 0.30), hair)
				curl.rotation.z = -0.64
			Geo.line(skull, Vector3(-0.28, 0.391, 0.345), Vector3(-0.117, 0.434, 0.38), 0.016, Geo.solid(lighter))
		"flat_top":
			Geo.setup(skull, Hair.mesh("flat_top"), Vector3(0, 0, 0.04), Vector3(1.02, 1, 0.985), Geo.paint(hair, 0.025))
			for i in 6:
				var a := -0.72 + i * 0.081
				var pos := Vector3(0.497 * sin(a), 0.415 + 0.023 * (i % 2), 0.04 + 0.48 * cos(a))
				tuft(pos, Vector3.ONE * 0.011, lighter)
		"mohawk":
			for i in range(-3, 4):
				var t := i / 3.0
				var center := Vector3(0, 0.395 - 0.225 * t * t, 0.04 + 0.382 * t)
				var crest := Geo.setup(skull, Hair.mesh("crest"), center, Vector3(1, 1 - absf(t) * 0.3, 0.96), Geo.paint(hair, 0.12))
				crest.rotation.x = t * 1.09
		"twists":
			for i in 13:
				var a := TAU * i / 13
				var out := Vector3(sin(a), 0, cos(a))
				var pivot := Vector3(0, 0.326 + 0.024 * cos(3 * a), 0.043) + 0.353 * out
				for j in 4:
					var p := pivot + out * (j * 0.043) + Vector3(0.026 * (j % 2), 0.126 - 0.021 * j * j, 0)
					tuft(p, Vector3(0.089, 0.094, 0.098), hair if j < 3 else darker)
					if j == 2 and i % 4 == 1:
						Geo.post(skull, p - Vector3.UP * 0.059 + 0.021 * out, 0.105, 0.048, Geo.paint(Color("#ffd629")))
		"braids":
			for i in range(-3, 4):
				var t := i / 3.0
				tuft(Vector3(t * 0.35, 0.193, 0.345 - t * t * 0.15), Vector3(0.082, 0.313, 0.17), hair).rotation.z = 0.28 * t
			for s in [-1, 1]:
				for i in 7:
					tuft(Vector3(s * (0.41 + 0.025 * (i % 2)), 0.14 - i * 0.089, 0.251), Vector3.ONE * 0.104, hair)
				tuft(Vector3(s * 0.409, -0.462, 0.252), Vector3(0.085, 0.048, 0.091), kit)
		"puffs":
			for s in [-1, 1]:
				tuft(Vector3(s * 0.415, 0.327, 0.058), Vector3.ONE * 0.229, hair)
		"ponytail":
			tuft(Vector3(-0.197, 0.234, 0.437), Vector3(0.13, 0.11, 0.132), kit)
			var pony := tuft(Vector3(-0.309, 0.061, 0.543), Vector3(0.175, 0.353, 0.154), hair)
			pony.rotation.z = -0.45
			hair_parts.append(pony)
		"bob", "waves":
			var waves: bool = look.hair == "waves"
			var lock := Hair.mesh("wave" if waves else "bob")
			for i in range(-5, 6):
				var a := i * 0.342
				var side := absf(sin(a))
				var length := 0.814 + 0.27 * side if waves else 0.94
				var center := Vector3(sin(a) * 0.437, 0.435 - length * 0.445, cos(a) * 0.433 + 0.061)
				var piece := Geo.setup(skull, lock, center, Vector3(0.94, length, 0.93), Geo.paint(hair, 0.105))
				piece.rotation.y = a
		"high_bun":
			var tie := Vector3(0.072, 0.435, 0.169)
			tuft(tie + Vector3.UP * 0.143, Vector3(0.231, 0.192, 0.212), hair)
			Geo.post(skull, tie + Vector3.UP * 0.036, 0.213, 0.062, Geo.paint(Color("#ffd629")))
			tuft(tie + Vector3(-0.072, 0.239, 0.161), Vector3(0.075, 0.019, 0.02), lighter).rotation.z = 0.36
	if look.hair not in ["braids", "bob", "waves"]:
		var band := Geo.post(skull, Vector3(0, 0.087, 0.035), 0.515, 0.14, Geo.paint(kit))
		band.rotation.z = -0.06
		var edge := Geo.post(skull, Vector3(0, 0.106, 0.035), 0.519, 0.031, Geo.paint(WHITE))
		edge.rotation.z = -0.06


# Coordinates stay in the player's frame until the final transform. At t=0
# the ball is exactly at the solver's release point, for every court bearing.
func pose(clock: float, windup: float, elapsed: float, reduced: bool) -> Vector3:
	var up := smoothstep(0, 1, windup)
	var follow := sin(PI * clampf(elapsed / 0.76, 0, 1))
	var jump := 0.0
	if not reduced:
		jump = 0.016 * sin(clock * 3.0) if windup <= 0 else 0.204 * sin(PI * (windup * 0.5 + clampf(elapsed / 0.63, 0, 0.5)))
	body.position.y = jump
	skull.rotation.x = 0.46 * loft - 0.12 * up - 0.08 * follow
	for pony in hair_parts:
		pony.rotation.z = -0.45 + jump * 0.79
	var hold := Vector3(OFFSET.x + 0.035, 1.46 + 0.38 * loft, OFFSET.z + 0.17)
	var point := hold.lerp(OFFSET + Vector3.UP * Shot.RELEASE, up)
	if windup <= 0:
		point.y += jump
	for leg in legs:
		var anchor: Vector3 = leg.ankle
		var float_height := maxf(0.0, jump - 0.045)
		leg.shoe.position.y = anchor.y + float_height
		var foot := anchor + Vector3.UP * (float_height - jump)
		var knee := Vector3(anchor.x * 0.74, 0.49, -0.05)
		leg.calf.transform = Geo.segment(foot, knee, 0.072)
		leg.sock.transform = Geo.segment(foot, foot.lerp(knee, 0.36), 0.079)
	for hand in hands:
		var right: bool = hand.s == 1
		var palm := point - body.position + (Vector3(0.018, -0.15, 0.09) if right else Vector3(-0.176, -0.026, -0.079))
		var elbow := Vector3(0.588, 1.102, 0.034) if right else Vector3(-0.29, 1.113, -0.34)
		elbow += Vector3(0.0, 0.159 * up + 0.28 * loft, -0.094 * up)
		if elapsed > 0:
			var drop := smoothstep(0.15, 0.69, elapsed)
			palm += Vector3(-0.14, 0.082, -0.227).rotated(Vector3.RIGHT, loft) * follow
			palm = palm.lerp(Vector3(0.425 * hand.s, 0.52, -0.19), drop)
			elbow = elbow.lerp(Vector3(0.43 * hand.s, 0.744, -0.08), drop)
		hand.upper.transform = Geo.segment(hand.shoulder, elbow, 0.081)
		hand.fore.transform = Geo.segment(elbow, palm, 0.075)
		hand.elbow.position = elbow
		hand.cuff.transform = Geo.segment(elbow.lerp(palm, 0.64), elbow.lerp(palm, 0.786), 0.081)
		hand.palm.position = palm
	return transform * point
