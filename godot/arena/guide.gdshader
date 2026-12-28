shader_type spatial;
render_mode unshaded;

// The contrasting rim keeps the projected trajectory legible over the
// floodlights, the transparent backboard and the moving crowd.
uniform vec4 tint : source_color = vec4(1.0);

void fragment() {
	float facing = max(0.0, dot(normalize(NORMAL), VIEW));
	float edge = smoothstep(0.40, 0.76, facing);
	ALBEDO = mix(vec3(0.028, 0.047, 0.18), tint.rgb, edge);
}
