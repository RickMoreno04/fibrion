uniform sampler2D dayMap, nightMap, waterMap, bumpMap; uniform vec3 sunDir; uniform float lights; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
  float d = dot(n, sunDir), dayMix = smoothstep(-.18, .22, d);
  float water = texture2D(waterMap, vUv).r, h = texture2D(bumpMap, vUv).r;
  vec3 dayC = texture2D(dayMap, vUv).rgb * (.72 + h * .35);
  dayC *= mix(1., .62, water);
  dayC = mix(dayC, vec3(dot(dayC, vec3(.3,.59,.11))), .18);
  vec3 nightC = pow(texture2D(nightMap, vUv).rgb, vec3(1.4)) * vec3(1.6, 1.2, .75) * 2.3 * lights + vec3(.006, .009, .02);
  vec3 col = mix(nightC, dayC * (.18 + .8 * max(d, 0.)), dayMix);
  vec3 hv = normalize(sunDir + v);
  col += vec3(1., .9, .78) * pow(max(dot(n, hv), 0.), 120.) * water * dayMix * .35;
  float fres = pow(1. - max(dot(n, v), 0.), 3.);
  float back = pow(max(dot(-v, sunDir), 0.), 3.) * smoothstep(-.25, .2, d);
  float rim = pow(1. - max(dot(n, v), 0.), 7.);
  col += vec3(.3, .6, 1.) * fres * (.02 + .55 * dayMix);
  col += vec3(1., .52, .26) * rim * back * 2.4;
  col += vec3(1., .45, .2) * max(1. - abs(d) * 6., 0.) * .05;
  // Quantize the relief and tint ocean and land with the arcade palette.
  float sunlit = dayMix * (.48 + .52 * max(d,0.));
  float detail = dot(dayC, vec3(.34,.52,.14));
  vec3 terrain = mix(vec3(.02,.21,.29),vec3(.31,.83,.51),smoothstep(.012,.28,detail));
  vec3 sea = mix(vec3(.014,.053,.35),vec3(.015,.42,.74),smoothstep(.015,.19,detail));
  vec3 atlas = mix(terrain,sea,water) * (.07 + sunlit);
  col = mix(col,atlas,.66) + vec3(.008,.012,.05) + nightC*(1.-dayMix)*.58;
  col += vec3(.06,.52,.94) * fres;
  gl_FragColor = vec4(col, 1.);
}
