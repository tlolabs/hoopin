extends RefCounted
## The locker, scoreboard, private handoffs and Sprite3D pieces use the same
## layered character. Only the selected look gets recomposited after a change.

const Book := preload("res://game/catalog.gd")
const DISPLAY := preload("res://fonts/Display.ttf")
const BOLD := preload("res://fonts/Barlow.ttf")
const BODY := preload("res://fonts/Nunito.ttf")
const LOGO := preload("res://art/wordmark.png")
const BALL := preload("res://art/ball.png")
const ATLAS := preload("res://art/players.png")
const SYMBOLS := preload("res://art/symbols.png")
static var layers: Dictionary
static var sheet: Image
static var portraits := {}
static var icons := {}


static func icon(key: String) -> AtlasTexture:
	if icons.is_empty():
		var names: Array = JSON.parse_string(FileAccess.get_file_as_string("res://art/symbols.json"))
		for i in names.size():
			var piece := AtlasTexture.new()
			piece.atlas = SYMBOLS
			piece.region = Rect2((i % 8) * 96, (i >> 3) * 96, 96, 96)
			piece.filter_clip = true
			icons[names[i]] = piece
	return icons[key]


static func jersey(entry: Dictionary) -> Color:
	return Color(Book.COLORS[entry.team - 1 if entry.team else entry.look.uniform])


static func player(look: Dictionary, number: int) -> Texture2D:
	var key := str([look.gender, look.skin, look.hair, look.hairColor, look.uniform, look.shoes, look.shoeColor, number])
	if portraits.has(key):
		return portraits[key]
	if sheet == null:
		sheet = ATLAS.get_image()
		sheet.convert(Image.FORMAT_RGBA8)
		layers = JSON.parse_string(FileAccess.get_file_as_string("res://art/players.json"))
	var body := "%d/%s" % [look.skin, look.gender]
	var hair := "%s/%d" % [look.hair, look.hairColor]
	var image := Image.create(448, 448, false, Image.FORMAT_RGBA8)
	for part in ["back/" + hair, "body/" + body, "shoe/%s/%d" % [look.shoes, look.shoeColor],
			"kit/%d" % look.uniform, "number/%d" % number, "face/" + body, "hair/" + hair,
			"band/%d" % look.uniform, "ball"]:
		if not layers.has(part):
			continue
		var r: Array = layers[part]
		image.blend_rect(sheet, Rect2i(r[0], r[1], r[2], r[3]), Vector2i(r[4], r[5]))
	image.fix_alpha_edges()
	image.generate_mipmaps()
	var texture := ImageTexture.create_from_image(image)
	if portraits.size() >= 28:
		portraits.erase(portraits.keys()[0])
	portraits[key] = texture
	return texture


static func crop(texture: Texture2D, region: Rect2) -> AtlasTexture:
	var piece := AtlasTexture.new()
	piece.atlas = texture
	piece.region = region
	piece.filter_clip = true
	return piece


static func face(look: Dictionary, number: int) -> AtlasTexture:
	return crop(player(look, number), Rect2(65, 12, 310, 290))


static func layer(key: String) -> AtlasTexture:
	if layers.is_empty():
		layers = JSON.parse_string(FileAccess.get_file_as_string("res://art/players.json"))
	var r: Array = layers[key]
	return crop(ATLAS, Rect2(r[0], r[1], r[2], r[3]))
