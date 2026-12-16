uniform sampler2D cloudMap;
uniform float fade;
uniform vec3 sunDir;
varying vec2 vUv;
varying vec3 vN;
void main(){
  float a=texture2D(cloudMap, vUv).a;
  float lit=smoothstep(-.15,.3,dot(normalize(vN),sunDir));
  gl_FragColor=vec4(vec3(.92)*(.018+.8*lit), pow(a,1.4)*.5*(.2+.8*lit)*fade);
}
