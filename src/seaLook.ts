// Today's turquoise bay, rolling. Soft long swells, rounded glints, and foam that breathes along every edge.
import { glsl, type SeaPaint } from './seaLow';

export const PAINT: SeaPaint = { shallow: '#389eb2', middle: '#167aa1', deep: '#0d5c90', mark: '#6fc3d4', shade: '#0f6790' };

export const WATER = `
const vec3 SHALLOW = ${glsl(PAINT.shallow)};
const vec3 MIDDLE = ${glsl(PAINT.middle)};
const vec3 DEEP = ${glsl(PAINT.deep)};

vec3 water(vec3 spot, float land, float near) {
  vec2 p = spot.xz;
  vec4 slow = texture2D(uTile, p / 21.0 + uTime * vec2(0.003, 0.004));
  float deep = land + (slow.r - 0.5) * 7.0;
  vec3 paint = mix(SHALLOW, MIDDLE, smoothstep(-0.5, 4.5, deep));
  paint = mix(paint, DEEP, smoothstep(4.0, 15.0, deep));
  vec2 bent = p + (slow.gr - 0.5) * 3.0;
  float roll = texture2D(uTile, bent / vec2(19.0, 7.5) + uTime * vec2(0.004, -0.030)).r * 0.6
    + texture2D(uTile, bent / vec2(-13.0, 5.2) + uTime * vec2(0.006, -0.034)).g * 0.4;
  float lit = smoothstep(0.38, 0.66, roll);
  paint *= mix(1.0, mix(0.86, 1.14, lit), near);
  // (rounded: the middles of the cells, only where a swell is high)
  float glint = texture2D(uTile, bent / vec2(9.0, 3.6) + uTime * vec2(0.006, -0.050)).a;
  float shine = (1.0 - smoothstep(0.20, 0.27, glint)) * smoothstep(0.56, 0.68, roll);
  return mix(paint, vec3(0.62, 0.88, 0.92), shine * 0.6 * near);
}

float foam(vec2 p, float wall, float away) {
  vec4 fine = texture2D(uTile, p / 2.7 + uTime * vec2(0.010, 0.006));
  float turn = texture2D(uTile, p / 13.0).g * 2.0;
  float breath = 0.5 + 0.5 * sin(uTime * 0.8 + turn * 6.28);
  float edge = away + (fine.r - 0.5) * 0.22;
  float hug = 1.0 - smoothstep(0.08 + 0.10 * breath, 0.13 + 0.12 * breath, wall + (fine.r - 0.5) * 0.18);
  float life = fract(uTime / 7.0 + turn);
  float line = 1.0 - smoothstep(0.03, 0.07, abs(edge - 0.20 - life * 0.75) + life * 0.045);
  return max(hug * 0.95, line * smoothstep(0.0, 0.18, life) * (1.0 - life) * 0.95);
}`;
