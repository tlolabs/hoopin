extends Control

const COLORS := [Color("#ffdc37"), Color("#ff4d4a"), Color("#4cd8ff"), Color.WHITE, Color("#27ffb3")]
var elapsed := 0.0
var length := 3.0


func _ready() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


func _process(delta: float) -> void:
	elapsed += delta
	if elapsed > length:
		queue_free()
	else:
		queue_redraw()


func _draw() -> void:
	var t := elapsed / length
	var d := minf(size.x, size.y) / 95.0
	for i in 97:
		var x := fposmod(i * 0.618, 1.0) * size.x + sin(elapsed * 3.0 + i) * d * 3.0
		var y := (t * (1.6 + (i % 13) * 0.08) - fposmod(i * 0.177, 1.0)) * size.y
		draw_set_transform(Vector2(x, y), i + elapsed * 2.7)
		draw_rect(Rect2(0, 0, d * absf(cos(i + elapsed * 6)), d * 1.7), COLORS[i % COLORS.size()])
