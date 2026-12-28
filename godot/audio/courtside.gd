extends Node

const CROWD := preload("res://audio/arena-cheer.mp3")

var effects := {}
var channels := []
var crowd := AudioStreamPlayer.new()
var cursor := 0
var enabled := true


func _ready() -> void:
	for i in 5:
		var sound := AudioStreamPlayer.new()
		add_child(sound)
		channels.append(sound)
	add_child(crowd)
	crowd.stream = CROWD
	effects = {
		"step": impact(177, 0.110), "floor": impact(115, 0.22), "glass": impact(240, 0.135),
		"rim": impact(475, 0.185, 0.23), "die": impact(574, 0.061, 0.33),
		"click": impact(399, 0.075), "swish": impact(360, 0.315, 0.99),
	}


func impact(frequency: float, length: float, noise := 0.0) -> AudioStreamWAV:
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = 22050
	var bytes := PackedByteArray()
	var n := int(stream.mix_rate * length)
	bytes.resize(n * 2)
	var rand := RandomNumberGenerator.new()
	rand.seed = 32
	var phase := 0.0
	var filtered := 0.0
	for i in n:
		var t := float(i) / n
		var amp := minf(1.0, t * 14.0) * exp(-5.4 * t)
		if noise > 0.9:
			amp = sin(t * PI) ** 2 * 0.48
		phase += TAU * frequency * (1.0 - 0.66 * t) / stream.mix_rate
		filtered = lerpf(filtered, rand.randf_range(-1, 1), 0.63)
		bytes.encode_s16(i * 2, int(amp * lerpf(sin(phase), filtered, noise) * 18800))
	stream.data = bytes
	return stream


func set_sound(on: bool) -> void:
	enabled = on
	if not on:
		crowd.stop()
		for channel in channels:
			channel.stop()


func hit(kind: String, pitch := 1.0) -> void:
	if not enabled:
		return
	var player: AudioStreamPlayer = channels[cursor]
	player.stream = effects[kind]
	player.pitch_scale = pitch
	player.volume_db = -7.0
	player.play()
	cursor = (cursor + 1) % channels.size()


func cheer(volume := 0.6) -> void:
	if enabled:
		crowd.volume_db = linear_to_db(volume)
		crowd.play(0.23)
