shader_type spatial;
render_mode unshaded, cull_disabled;

uniform float clock = 0.0;
uniform float cheer : hint_range(0.0,1.0) = 0.0;
uniform vec4 haze : source_color;
uniform vec4 light_color : source_color;
varying float depth_tint;

void vertex() {
	float phase = INSTANCE_CUSTOM.r * 6.28318;
	float row = INSTANCE_CUSTOM.g;
	float excitement = INSTANCE_CUSTOM.b;
	float wave = sin(clock * 2.4 + phase + row * 2.0);
	float jump = (0.5 + 0.5 * sin(clock * 12.5 + phase)) * cheer;
	float hand = max(0.0, excitement - 0.75) * 3.8;
	float lift = mix(hand, 0.76 + 0.24 * wave, cheer);
	VERTEX.x += UV.x * UV.y * 0.055 * lift;
	VERTEX.y += UV.y * lift * 0.55;
	VERTEX.y += wave * 0.024 + jump * (0.17 + 0.19 * excitement);
	VERTEX.x += VERTEX.y * wave * 0.039;
	depth_tint = 0.38 + row * 0.41 + INSTANCE_CUSTOM.a * 0.08;
}

void fragment() {
	float key = clamp(dot(normalize(NORMAL), vec3(-0.36, 0.75, 0.54)), 0.0, 1.0);
	vec3 base = COLOR.rgb * (0.68 + 0.32 * key);
	vec3 lit = mix(base, haze.rgb, depth_tint);
	ALBEDO = lit + light_color.rgb * (0.035 + cheer * 0.065) * key;
}
