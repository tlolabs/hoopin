shader_type spatial;
render_mode unshaded;

uniform vec4 paint : source_color = vec4(1.0);
uniform float ink = 0.18;
uniform float polish = 0.10;
uniform bool basketball = false;
varying vec3 local;

void vertex() {
	local = VERTEX;
}

void fragment() {
	vec3 n = normalize(NORMAL);
	vec3 light = normalize(vec3(-0.52, 0.85, 0.62));
	float facing = max(0.0, dot(n, VIEW));
	float key = smoothstep(-0.8, 0.86, dot(n, light));
	vec3 color = mix(paint.rgb * vec3(0.48, 0.42, 0.57), paint.rgb, key);
	float shine = max(0.0, dot(n, normalize(light + VIEW)));
	color += vec3(0.85, 0.90, 1.0) * polish * pow(shine, 16.0);
	if (basketball) {
		vec3 p = normalize(local);
		float seam = min(abs(p.x), abs(p.y));
		seam = min(seam, abs(abs(p.x) - 0.39 - 0.35 * p.y * p.y));
		float feather = clamp(fwidth(seam), 0.005, 0.07);
		color = mix(vec3(0.12, 0.055, 0.12), color, smoothstep(0.038-feather, 0.038+feather, seam));
		color += vec3(0.83, 0.72, 0.45) * pow(shine, 80.0);
	}
	float line = smoothstep(ink-0.045, ink+0.045, facing);
	ALBEDO = mix(vec3(0.025, 0.048, 0.14), color, line);
}
