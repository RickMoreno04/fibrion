uniform vec3 sunDir; varying vec3 vN; varying vec3 vNw; varying vec3 vW;
void main(){
  float i = pow(max(0., .62 - dot(vN, vec3(0.,0.,1.))), 2.4);
  float lit = .04 + .96 * smoothstep(-.3, .5, dot(vNw, sunDir));
  vec3 view = normalize(vW - cameraPosition);
  float back = pow(max(dot(view, sunDir), 0.), 6.) * smoothstep(-.05, .35, dot(vNw, sunDir));
  vec3 c = mix(vec3(.32,.62,1.), vec3(1.,.48,.22), clamp(back * 1.4, 0., 1.));
  float fade = smoothstep(0., .27, -dot(normalize(vNw), -view));
  float power = i * (lit * 2. + back * 3.2) * fade;
  float brightness = sqrt(max(0., power));
  gl_FragColor = vec4(c * brightness, min(brightness, 1.));
}
