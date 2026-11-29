/** Small GLSL helpers shared by the scene materials and the composite pass. */
export const NOISE = /* glsl */ `
float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise3(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y);
  float b = mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y);
  return mix(a, b, f.z);
}
float fbm3(vec3 p) { return 0.55 * vnoise3(p) + 0.3 * vnoise3(p * 2.03) + 0.15 * vnoise3(p * 4.11); }
float vnoise2(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1,0)), f.x), mix(hash12(i + vec2(0,1)), hash12(i + vec2(1,1)), f.x), f.y);
}
float fbm2(vec2 p) { return 0.5 * vnoise2(p) + 0.27 * vnoise2(p * 2.07) + 0.15 * vnoise2(p * 4.13) + 0.08 * vnoise2(p * 8.3); }
// 4x4 Bayer threshold (0,8,2,10 / 12,4,14,6 / 3,11,1,9 / 15,7,13,5), closed form:
// bit-interleave of (x xor y) and y, so no table lookup or loop per pixel.
float bayer4(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  float x0 = mod(q.x, 2.0), x1 = floor(q.x * 0.5), y0 = mod(q.y, 2.0), y1 = floor(q.y * 0.5);
  float a0 = mod(x0 + y0, 2.0), a1 = mod(x1 + y1, 2.0);
  return (a0 * 8.0 + y0 * 4.0 + a1 * 2.0 + y1 + 0.5) / 16.0;
}
`;
