// Bend one shared tube along the great circle between this pair of cities.
// angle and basis vectors describe spherical interpolation in the route plane.
uniform vec3 startDir, forwardDir;
uniform float angle, lift, radius;
varying vec2 vUv;
void main() {
  vUv = uv;
  float a = angle * uv.x;
  float phase = 3.14159265 * uv.x;
  vec3 radial = cos(a) * startDir + sin(a) * forwardDir;
  vec3 ahead = -sin(a) * startDir + cos(a) * forwardDir;
  float height = 1.004 + lift * sin(phase);
  vec3 axis = cross(startDir, forwardDir);
  vec3 tangent = normalize(height * max(0.0001, angle) * ahead + 3.14159265 * lift * cos(phase) * radial);
  vec3 perpendicular = cross(tangent, axis);
  float phi = uv.y * 6.28318531;
  vec3 p = radial * (radius * height) + 0.0028 * radius * (perpendicular * cos(phi) + axis * sin(phi));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
