extends RefCounted

const COLS := 11
const ROWS := 13
const START := 137
const FINISH := 5
const SHOTS := [12, 35, 49, 41, 20]
const TARGET := 4
const TEAM_SIZE := 2
const ADDITIONS := [
	[126, 116, 45], [58, 93, 19], [29, 136, 83], [112, 89, 25], [74, 107, 68],
	[23, 51, 123], [95, 129, 86], [38, 66, 102], [118, 48, 16], [81, 76, 31],
]


static func layout(count: int) -> Array:
	var tiles := []
	tiles.resize(COLS * ROWS)
	tiles.fill("yellow")
	for spot in SHOTS:
		tiles[spot] = "shot"
	tiles[START] = "start"
	tiles[FINISH] = "finish"
	for i in count:
		var cells: Array = ADDITIONS[i]
		tiles[cells[0]] = "red"
		tiles[cells[1]] = "orange"
		tiles[cells[2]] = "orange"
	return tiles


static func row(cell: int) -> int:
	@warning_ignore("integer_division")
	return cell / COLS


static func neighbor(cell: int, dx: int, dz: int) -> int:
	var x := cell % COLS + dx
	var z := row(cell) + dz
	if maxi(absi(dx), absi(dz)) != 1 or x < 0 or x >= COLS or z < 0 or z >= ROWS:
		return -1
	return z * COLS + x


static func valid_teams(players: Array, count: int) -> bool:
	if players.size() < 2 or players.size() > 10 or count < 0 or count * TEAM_SIZE > players.size():
		return false
	var teams := []
	teams.resize(count + 1)
	teams.fill(0)
	for player in players:
		if not player is Dictionary or not player.get("team", 0) is int:
			return false
		var id: int = player.get("team", 0)
		if id < (1 if count else 0) or id > count:
			return false
		teams[id] += 1
	for id in range(1, count + 1):
		if teams[id] < TEAM_SIZE:
			return false
	return true
