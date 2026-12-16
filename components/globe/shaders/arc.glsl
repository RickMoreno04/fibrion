uniform float opacity; uniform float head, tail, base, glow, time, pulse, cool; uniform vec3 color; varying vec2 vUv;
  void main(){ float x = vUv.x; if (x > head) discard;
    float a = max(base, smoothstep(head - tail, head, x));
    float hot = smoothstep(head - .04, head, x) * glow;
    float ph = fract(x * 1.5 - time * .35); float p = smoothstep(0., .02, ph) * (1. - smoothstep(.02, .1, ph)) * pulse;
    vec3 c = mix(vec3(1.5), color * 1.8, cool);
    gl_FragColor = vec4(c * (1. + 2.5 * hot + 1.3 * p), min(1., a + p * .6) * opacity); }
