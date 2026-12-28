extends RefCounted
## The ball, goal, preview, camera and collisions all share one world in metres.
## Simulate once on release. Every renderer samples the same fixed-tick path,
## so even a reload or a low frame rate cannot change a card's outcome.

const SPOTS := ["Left corner", "Left wing", "Top of the key", "Right wing", "Right corner", "Free throw", "Half court"]
const DISTANCE := [6.70, 7.24, 7.24, 7.24, 6.70, 4.18, 12.65]
const BEARING := [-66, -40, 0, 40, 66, 0, 0]
const RIM := Vector3(0, 3.05, 0)
const RING := 0.375
const TUBE := 0.028
const BALL := 0.17
const BOARD_Z := -0.52
const GLASS_MIN := Vector3(-1.18, 2.76, BOARD_Z - 0.075)
const GLASS_MAX := Vector3(1.18, 4.48, BOARD_Z)
const RESTITUTION := 0.72
const TANGENT := 0.84
const RELEASE := 1.97
const G := 9.81
const DT := 1.0 / 240.0
const MAX_FLIGHT := 7.0
const CENTER := 0.60
const TAP_TIME := 0.18
const ASSIST_SPAN := 0.22
const STANDARD_SPAN := 0.065
const DEFAULT_ARC := 52
const MIN_ARC := 44
const MAX_ARC := 63
const MAX_AIM := 10
const SPEED_MIN := 1.7
const SPEED_SCALE := 12.5


static func sweep_time(assisted: bool) -> float:
	return 1.65 if assisted else 1.3


static func level(seconds: float, assisted: bool) -> float:
	return pingpong(maxf(0, seconds) / sweep_time(assisted), 1.0)


static func timing_hint(seconds: float, assisted: bool, target := CENTER) -> String:
	# On the return sweep a low meter value means the player released late.
	var rising := floori(seconds / sweep_time(assisted)) % 2 == 0
	var early := (level(seconds, assisted) < target) == rising
	return "Release a little later" if early else "Release a little sooner"


static func span(assisted: bool) -> float:
	return ASSIST_SPAN if assisted else STANDARD_SPAN


static func green(power: float, assisted: bool, target := CENTER) -> bool:
	return absf(power - target) <= span(assisted) + 0.000001


static func outwards(spot: int) -> Vector3:
	return Vector3.BACK.rotated(Vector3.UP, deg_to_rad(BEARING[spot]))


static func release_at(spot: int) -> Vector3:
	return outwards(spot) * DISTANCE[spot] + Vector3.UP * RELEASE


# Unfold the bounce in the glass. These are the horizontal metres a ball
# would travel at its incoming speed, accounting for both components of drag.
static func bank_vector(spot: int) -> Vector3:
	var origin := release_at(spot)
	var face := BOARD_Z + BALL
	var before := origin.z - face
	var after := -face / RESTITUTION
	var total := before + after
	return Vector3(-origin.x * total / (before + TANGENT * after), 0, -total)


static func target_angle(spot: int, bank: bool) -> int:
	if not bank:
		return 0
	# Positive angles always point to the shooter's right.
	return roundi(-rad_to_deg((-outwards(spot)).signed_angle_to(bank_vector(spot), Vector3.UP)))


static func starting_angle(spot: int) -> int:
	# From the sides, square up between the rim and the glass. Either line
	# takes just a few nudges. Straight-on shots already face both targets.
	return roundi(0.5 * target_angle(spot, true))


static func target_power(spot: int, assisted: bool, bank: bool, arc := DEFAULT_ARC) -> float:
	if assisted:
		return CENTER
	# Solve y = x tan(theta) - g x² / (2 v² cos²(theta)) at rim height.
	var distance: float = bank_vector(spot).length() if bank else DISTANCE[spot]
	var theta := deg_to_rad(clampi(arc, MIN_ARC, MAX_ARC))
	var rise := distance * tan(theta) - (RIM.y - RELEASE)
	var speed := distance * sqrt(G / (2.0 * rise)) / cos(theta)
	return (speed - SPEED_MIN) / SPEED_SCALE


static func alignment_hint(spot: int, bank: bool, angle: int, arc: int, preview: Dictionary) -> String:
	var desired := target_angle(spot, bank)
	if angle != desired:
		return "Aim right" if angle < desired else "Aim left"
	# A flat free throw can graze the rim. A steep bank can clear the
	# board. Check both edges before recommending this release window.
	var target := target_power(spot, false, bank, arc)
	for offset in [0.0, -STANDARD_SPAN, STANDARD_SPAN]:
		var shot := preview if offset == 0.0 else simulate(spot, target + offset, false, bank, angle, arc)
		if not shot.made or shot.banked != bank:
			return "Raise the arc" if arc < DEFAULT_ARC else "Lower the arc"
	return ""


static func launch(spot: int, power: float, assisted: bool, bank: bool, angle := 0, arc := DEFAULT_ARC) -> Vector3:
	if assisted:
		return easy_launch(spot, power, bank)
	var theta := deg_to_rad(clampi(arc, MIN_ARC, MAX_ARC))
	var bearing := deg_to_rad(clampi(angle, -MAX_AIM, MAX_AIM))
	var forward := (-outwards(spot)).rotated(Vector3.UP, -bearing)
	var target := target_power(spot, false, bank, arc)
	# Fine speed control around the sweet spot, stronger impulses outside.
	# The player's two angles are independent of strength throughout.
	var offset := clampf(power, 0.0, 1.0) - target
	var fine := clampf(offset, -STANDARD_SPAN, STANDARD_SPAN)
	var speed := SPEED_MIN + SPEED_SCALE * target
	speed += 0.015 * fine / STANDARD_SPAN + 1.85 * tanh((offset - fine) * 5.5)
	return (forward * cos(theta) + Vector3.UP * sin(theta)) * speed


# Easy retains the original timing, aim assistance and flight durations.
static func range_error(power: float) -> float:
	var offset := clampf(power, 0, 1) - CENTER
	var band := ASSIST_SPAN
	var error := absf(offset)
	if error <= band:
		return 0.046 * offset / band
	# Even a badly mistimed release should be a believable attempt. Soften
	# the extremes while retaining the fine control near the wire.
	var extra := (error - band) * (6.0 if offset < 0 else 9.5)
	return signf(offset) * (0.046 + 1.45 * tanh(extra / 1.45))


static func easy_launch(spot: int, power: float, bank: bool) -> Vector3:
	var start := release_at(spot)
	var distance: float = DISTANCE[spot]
	var duration := 0.98 + distance * 0.052 + (0.055 if bank else 0.0)
	var error := range_error(power)
	var outward := outwards(spot)
	# Once the release is well outside the window, the wrist also turns
	# off line. A maximum-power throw shouldn't be another perfect bank.
	var drift := signf(error) * maxf(0, absf(error) - 0.33) * 0.68
	var target_error := clampf(error, -0.046, 0.046) if bank else error
	var target := RIM - outward * target_error + Vector3.UP.cross(outward) * drift
	var velocity := (target - start) / duration
	velocity.y += 0.5 * G * duration
	if bank:
		# Solve the two legs to the glass and back. Their times add up to
		# duration. The contact normal reverses Z and the glass damps X.
		var face := BOARD_Z + BALL
		var to_glass := start.z - face
		var from_glass := maxf(0.03, target.z - face) / RESTITUTION
		var before := duration * to_glass / (to_glass + from_glass)
		velocity.z = -to_glass / before
		velocity.x = (target.x - start.x) / (before + (duration - before) * TANGENT)
		# Outside the window the player applies too little or too much
		# impulse to that same bank. A weak shot may never reach the glass.
		velocity += (Vector3.UP * 0.44 - outward * 0.86) * (error - target_error) / duration
	return velocity


static func simulate(spot: int, power := CENTER, assisted := true, bank := false, angle := 0, arc := DEFAULT_ARC) -> Dictionary:
	var point := release_at(spot)
	var velocity := launch(spot, power, assisted, bank, angle, arc)
	var samples := PackedVector3Array([point])
	var glass_time := -1.0
	var rim_time := -1.0
	var floor_time := -1.0
	var score_time := -1.0
	var last_contact := -1.0
	var below_rim := -1.0
	var next := Vector3.ZERO
	var first_bounce := -1
	for tick in range(1, roundi(MAX_FLIGHT / DT) + 1):
		var t := tick * DT
		next = point + velocity * DT - Vector3.UP * (0.5 * G * DT * DT)
		velocity.y -= G * DT
		if score_time < 0 and floor_time < 0:
			# Closest point on a finite box includes its top and side edges.
			var separation := next - next.clamp(GLASS_MIN, GLASS_MAX)
			if separation.length_squared() < BALL * BALL:
				var normal := separation.normalized()
				var incoming := velocity.dot(normal)
				if incoming < 0:
					last_contact = t
					next += normal * (BALL - separation.length())
					velocity -= (1.0 + RESTITUTION) * incoming * normal
					velocity.x *= TANGENT
					if glass_time < 0:
						glass_time = t
			# Sphere vs torus. Find the nearest point on the circular wire
			# and resolve the real 3D contact normal, including rim-outs.
			if absf(next.y - RIM.y) <= BALL + TUBE:
				var radial := Vector3(next.x, 0, next.z)
				var from_wire := next - (RIM + radial.normalized() * RING)
				var overlap := BALL + TUBE - from_wire.length()
				if overlap > 0 and radial.length_squared() > 0.000001:
					var normal := from_wire.normalized()
					next += normal * (overlap + 0.0001)
					if velocity.dot(normal) < 0:
						last_contact = t
						velocity = velocity.bounce(normal) * 0.62
						if rim_time < 0:
							rim_time = t
				if point.y > RIM.y and next.y <= RIM.y and velocity.y < 0:
					var crossing := point.lerp(next, (point.y - RIM.y) / (point.y - next.y))
					if crossing.distance_to(RIM) <= RING - TUBE - BALL + 0.002:
						score_time = t
						# Net drag starts only after crossing the rim from above.
						velocity *= Vector3(0.12, 0.70, 0.12)
			if velocity.y < 0 and next.y < RIM.y - TUBE - BALL and below_rim < 0.0:
				below_rim = t
		if score_time > 0 and next.y > RIM.y - 0.62:
			velocity.x -= (next.x * 72.0 + velocity.x * 13.0) * DT
			velocity.z -= (next.z * 72.0 + velocity.z * 13.0) * DT
		if next.y < BALL:
			next.y = BALL
			velocity *= Vector3(0.72, -0.50, 0.72)
			if floor_time < 0:
				floor_time = t
				first_bounce = tick
		point = next
		samples.push_back(point)
		if first_bounce >= 0 and tick - first_bounce >= 100:
			break
	var made := score_time > 0
	var banked := glass_time > 0
	var rimmed := rim_time > 0
	var swish := made and not banked and not rimmed
	var label := "Short" if power < target_power(spot, assisted, bank, arc) else "Long"
	if made:
		label = "Off the glass!" if banked else ("Swish!" if swish else "It’s in!")
	elif rimmed:
		label = "Rim out"
	elif banked:
		label = "Off the board"
	elif not assisted and angle != target_angle(spot, bank):
		label = "Wide left" if angle < target_angle(spot, bank) else "Wide right"
	# Announce a miss after the last chance to drop in. A long carom can
	# leave the picture on a fixed camera before it reaches the floor.
	var event := score_time if made else below_rim
	if not made and last_contact > 0.0:
		event = minf(event, last_contact + 0.23)
	return {
		"samples": samples, "made": made, "banked": banked, "rimmed": rimmed, "swish": swish,
		"glass_time": glass_time, "rim_time": rim_time, "floor_time": floor_time,
		"event_time": event if event > 0 else (samples.size() - 1) * DT,
		"duration": (samples.size() - 1) * DT, "label": label,
	}


static func sample(flight: Dictionary, elapsed: float) -> Vector3:
	var points: PackedVector3Array = flight.samples
	var frame := clampf(elapsed / DT, 0.0, points.size() - 1)
	var index := int(frame)
	return points[index].lerp(points[mini(index + 1, points.size() - 1)], frame - index)
