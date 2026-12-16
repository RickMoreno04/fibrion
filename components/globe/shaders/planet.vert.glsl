varying vec2 vUv;
varying vec3 vN;
varying vec3 vW;
void main(){
  vUv = vec2(uv.x,1.-uv.y);
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position,1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
