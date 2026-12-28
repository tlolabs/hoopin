extends Control
## Native Godot controls, shared type, iconography and scaling. Layout uses
## logical pixels. The world and pointer rays always use viewport pixels.

signal command(action: String, value: Variant)

const Art := preload("res://ui/art.gd")
const Game := preload("res://game/match.gd")
const C := Game.C
const Book := Game.Book
const Shot := preload("res://game/shot.gd")
const INK := Color("#080f32")
const GOLD := Color("#ffdb37")
const SKY := Color("#88e8ff")
const MINT := Color("#65ffbc")
const MUTED := Color("#c3d8ff")
const BLUE := Color("#1a3472")
const NAVY := Color("#09183f")
const BORDER := Color("#4864a3")
const WHITE := Color.WHITE
const LEFT := HORIZONTAL_ALIGNMENT_LEFT
const MID := HORIZONTAL_ALIGNMENT_CENTER
const RIGHT := HORIZONTAL_ALIGNMENT_RIGHT
const HEAD := Art.DISPLAY
const BOLD := Art.BOLD
const BODY := Art.BODY
const DICE := [
	preload("res://art/die1.png"), preload("res://art/die2.png"), preload("res://art/die3.png"),
	preload("res://art/die4.png"), preload("res://art/die5.png"), preload("res://art/die6.png"),
]
const SKINS := {
	"panel": preload("res://art/panel.png"), "primary": preload("res://art/primary.png"),
	"action": preload("res://art/action.png"),
}
const BACKDROP := preload("res://art/vignette.png")
const SHOT_SHADE := preload("res://art/gradient.png")
static var skins := {}
var portrait := false
var short := false
var w := 0.0
var h := 0.0
var prefs: Dictionary


static func ui_scale(viewport: Vector2) -> float:
	var aspect := viewport.x / viewport.y
	if aspect < 1.12:
		# Preserve room for touch targets and the on-screen name keyboard.
		return minf(viewport.x / 430.0, viewport.y / 826.0)
	if aspect >= 2:
		return viewport.y / 617.0
	return minf(viewport.x / 1140.0, viewport.y / 806.0)


func layout(viewport: Vector2, settings: Dictionary) -> void:
	prefs = settings
	var zoom := ui_scale(viewport)
	scale = Vector2.ONE * zoom
	size = viewport / zoom
	w = size.x
	h = size.y
	portrait = w < h * 1.12
	short = h < 680
	mouse_filter = MOUSE_FILTER_IGNORE


func send(action: String, value: Variant = null) -> void:
	command.emit(action, value)


func bind_button(button: Button, action: String, value: Variant = null) -> void:
	button.set_meta("action", action)
	button.set_meta("value", value)
	if not action.is_empty():
		button.pressed.connect(send.bind(action, value))


static func shape(color: Color, radius := 12, edge := Color.TRANSPARENT, width := 0, shadow := 0) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = color
	style.set_corner_radius_all(radius)
	style.set_border_width_all(width)
	style.border_color = edge
	style.content_margin_left = 0
	style.content_margin_top = 0
	style.content_margin_right = 0
	style.content_margin_bottom = 0
	if shadow:
		style.shadow_color = Color("#020923c4")
		style.shadow_size = shadow
		style.shadow_offset.y = shadow
	return style


static func skin(id: String) -> StyleBoxTexture:
	if not skins.has(id):
		var style := StyleBoxTexture.new()
		style.texture = SKINS[id]
		var margin := 22 if id == "panel" else 16
		for side in [SIDE_LEFT, SIDE_RIGHT, SIDE_TOP, SIDE_BOTTOM]:
			style.set_texture_margin(side, margin)
			style.set_content_margin(side, 0)
		style.texture_margin_bottom = margin + 8
		skins[id] = style
	return skins[id]


static func place(parent: Node, control: Control, r: Rect2) -> void:
	parent.add_child(control)
	control.position = r.position.round()
	control.size = r.size.round()


static func group(parent: Node, r: Rect2) -> Control:
	var holder := Control.new()
	holder.mouse_filter = MOUSE_FILTER_IGNORE
	place(parent, holder, r)
	return holder


static func box(parent: Node, r: Rect2, style: StyleBox) -> Panel:
	var panel := Panel.new()
	panel.mouse_filter = MOUSE_FILTER_IGNORE
	panel.add_theme_stylebox_override("panel", style)
	place(parent, panel, r)
	return panel


static func picture(parent: Node, r: Rect2, texture: Texture2D, tint := Color.WHITE, stretch := false) -> TextureRect:
	var item := TextureRect.new()
	item.texture = texture
	item.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	item.stretch_mode = TextureRect.STRETCH_SCALE if stretch else TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	item.mouse_filter = MOUSE_FILTER_IGNORE
	item.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	item.modulate = tint
	place(parent, item, r)
	return item


static func symbol(parent: Node, r: Rect2, key: String, tint := Color.WHITE) -> TextureRect:
	return picture(parent, r, Art.icon(key), tint)


static func fit_font(font: Font, text: String, px: int, width: float) -> int:
	if text.is_empty():
		return px
	var span := font.get_string_size(text, LEFT, -1, px).x + 3
	if span < width:
		return px
	return maxi(12, floori(px * width / span))


static func label(parent: Node, r: Rect2, text: String, px := 20, color := Color.WHITE, font := BODY, align := MID, shadow := false) -> Label:
	var item := Label.new()
	item.text = text
	item.horizontal_alignment = align
	item.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	item.mouse_filter = MOUSE_FILTER_IGNORE
	item.add_theme_font_override("font", font)
	item.add_theme_font_size_override("font_size", fit_font(font, text, px, r.size.x))
	item.add_theme_color_override("font_color", color)
	item.clip_text = true
	item.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	if shadow:
		item.add_theme_color_override("font_shadow_color", Color("#020627f2"))
		item.add_theme_constant_override("shadow_offset_y", 3)
		item.add_theme_constant_override("shadow_offset_x", 0)
		item.add_theme_constant_override("shadow_outline_size", 4)
	place(parent, item, r)
	return item


static func text_block(parent: Node, r: Rect2, text: String, px := 18, color := MUTED, align := MID) -> Label:
	var item := label(parent, r, text, px, color, BODY, align)
	item.add_theme_font_size_override("font_size", px)
	item.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	item.text_overrun_behavior = TextServer.OVERRUN_NO_TRIMMING
	item.clip_text = false
	return item


func button(parent: Node, r: Rect2, text: String, action: String, value: Variant = null, style := "plain", px := 22) -> Button:
	var item := Button.new()
	var active := style == "selected"
	var is_primary := style == "primary"
	var is_big := is_primary or style == "action"
	var radius := 40 if style == "round" else 12
	var normal: StyleBox
	if is_big:
		normal = skin(style)
	elif style == "flat":
		normal = StyleBoxEmpty.new()
	elif active:
		normal = shape(Color("#2050a8"), radius, SKY, 2, 1)
	else:
		normal = shape(Color("#112758eb") if style != "round" else Color("#0c1d49ec"), radius, BORDER, 2, 1)
	item.add_theme_stylebox_override("normal", normal)
	var hover: StyleBox = shape(Color("#214995"), radius, SKY, 2, 1)
	if is_big:
		hover = normal.duplicate()
		hover.modulate_color = Color(1.12, 1.12, 1.12)
	item.add_theme_stylebox_override("hover", hover)
	item.add_theme_stylebox_override("pressed", shape(Color("#ffc93d") if is_primary else Color("#163474"), radius, GOLD if is_primary else SKY, 2))
	item.add_theme_stylebox_override("disabled", shape(Color("#0e204bdb"), radius, Color("#364c80"), 1))
	item.add_theme_stylebox_override("focus", shape(Color.TRANSPARENT, radius, MINT, 3))
	item.add_theme_color_override("font_color", INK if is_primary else WHITE)
	item.add_theme_color_override("font_hover_color", INK if is_primary else WHITE)
	item.add_theme_color_override("font_pressed_color", INK if is_primary else WHITE)
	item.add_theme_color_override("font_focus_color", INK if is_primary else WHITE)
	item.add_theme_color_override("font_disabled_color", Color("#a5b8e0"))
	item.add_theme_font_override("font", BOLD if is_big else HEAD)
	item.add_theme_font_size_override("font_size", fit_font(BOLD if is_big else HEAD, text, px, r.size.x - 12))
	item.clip_text = true
	item.text = text
	item.mouse_default_cursor_shape = CURSOR_POINTING_HAND
	if is_big:
		item.text = ""
		label(item, Rect2(5, -4, r.size.x - 10, r.size.y), text, px, INK if is_primary else WHITE, BOLD)
		item.accessibility_name = text
	bind_button(item, action, value)
	place(parent, item, r)
	return item


func icon_button(parent: Node, r: Rect2, key: String, title: String, action: String, value: Variant = null, style := "round", tint := WHITE) -> Button:
	var b := button(parent, r, "", action, value, style)
	var s := minf(r.size.x, r.size.y) * 0.52
	symbol(b, Rect2((r.size - Vector2.ONE * s) * 0.5, Vector2.ONE * s), key, tint)
	b.tooltip_text = title
	b.accessibility_name = title
	return b


func nav(keys: Array, edge: float, y: float, diameter: float, gap := 9.0) -> void:
	var x := w - edge - diameter
	for i in range(keys.size() - 1, -1, -1):
		var key: String = keys[i]
		var names := {"sound": "Mute" if prefs.sound else "Enable sound", "camera": "Change camera", "palette": "Arena style", "help": "How to play", "users": "Player select", "trophy": "Scoreboard"}
		var glyph := "mute" if key == "sound" and not prefs.sound else key
		var tint := GOLD if key == "trophy" else (SKY if key == "camera" and prefs.overhead else WHITE)
		icon_button(self, Rect2(x, y, diameter, diameter), glyph, names[key], key, null, "round", tint)
		x -= diameter + gap


static func dice(parent: Node, r: Rect2, faces: Array, counted := -1) -> Array:
	var result := []
	var width := minf(r.size.y, r.size.x / (faces.size() * 1.05))
	var start := r.position.x + (r.size.x - width * (1.05 * faces.size() - 0.05)) * 0.5
	for i in faces.size():
		var item := picture(parent, Rect2(start + width * 1.05 * i, r.get_center().y - width * 0.5, width, width), DICE[faces[i] - 1])
		item.pivot_offset = item.size * 0.5
		item.rotation = (-0.15 if i == 0 else 0.14) if faces.size() < 3 else 0.0
		if i == counted:
			item.modulate = Color("#ffdd5a")
		result.append(item)
	return result


static func tag(parent: Node, r: Rect2, text: String, color := GOLD, px := 20) -> void:
	var span := minf(HEAD.get_string_size(text, LEFT, -1, px).x, r.size.x - 10)
	var center := r.get_center()
	label(parent, r, text, px, color, HEAD, MID, true)
	if span + 78 < r.size.x:
		for s in [-1, 1]:
			for i in 3:
				var pos := center + Vector2((span * 0.5 + i * 8 + 14) * s - 2, -3)
				var mark := box(parent, Rect2(pos, Vector2(4, 7)), shape(color, 0))
				mark.rotation = 0.31
