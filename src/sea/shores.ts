// What the sea's shader knows of the shores: how far each point is from the land and the yacht, and the foam along them.
import { Vector4 } from 'three';
import { BAY, QUAY, SHIP } from '../layout';
import { SAIL } from '../ecs/casinoBoat';
import { seaTile } from './tile';
import { snowHue } from '../season';
import type { YachtPlace } from '../casino/yachtWay';

const NOWHERE = 999;
// Her side leans in below the deck: this far, where it meets the water.
const LEANS = 0.45;

export const seaTime = { value: 0 };
// 0 but for the dead of night, 1.
export const moonlight = { value: 0 };

const hull = { value: new Vector4(NOWHERE, NOWHERE, 1, 0) };
const wake = { value: 0 };

export const shoreUniforms = { uTime: seaTime, uHull: hull, uWake: wake, uTile: { value: seaTile }, uSnow: { value: snowHue } };

// Tells the sea where the yacht lies, this many seconds after she set sail.
export function yachtAfloat({ x, z, turn }: YachtPlace, time: number)
{
    hull.value.set(x, z, Math.cos(turn), Math.sin(turn));
    wake.value = Math.max(0, 1 - time / SAIL.in);
}

const real = (value: number) => value.toFixed(3);

// (the corner where the two shores meet is rounded, so nothing that follows them turns sharply)
export const TO_LAND = `
float toLand(vec2 p) {
  vec2 away = vec2(${real(BAY.x1)} - p.x, ${real(BAY.shore)} - p.y);
  float corner = max(0.0, 1.0 - abs(away.x - away.y) / 2.5);
  return min(away.x, away.y) - corner * corner * 0.62;
}`;

export const SHORES = `
uniform float uTime;
uniform vec4 uHull;
uniform float uWake;
uniform sampler2D uTile;
uniform vec3 uSnow;

// (in a winter evening as cool as the snow beside it)
#define FOAM ( vec3(0.93, 0.97, 0.98) * uSnow )

${TO_LAND}

// (x along her, 0 at her middle and forward to her bow, y how far off her side)
vec2 besideHull(vec2 p) {
  vec2 off = p - uHull.xy;
  float along = off.x * uHull.z - off.y * uHull.w;
  float taper = clamp((along - ${real(SHIP.sides)}) / ${real(SHIP.bow - SHIP.sides)}, 0.0, 1.0);
  return vec2(along, abs(off.x * uHull.w + off.y * uHull.z) - ${real(SHIP.beam)} * (1.0 - taper * taper));
}

// (less than nothing under her)
float toHull(vec2 p) {
  vec2 off = besideHull(p);
  float ends = max(off.x - ${real(SHIP.bow - LEANS)}, -${real(SHIP.half - LEANS)} - off.x);
  float side = off.y + ${real(LEANS)};
  return max(ends, side) < 0.0 ? max(ends, side) : length(max(vec2(ends, side), 0.0));
}

// What rises straight out of the water: the dock, the yacht, and the quay from when she comes.
float toWall(vec2 p) {
  float west = uHull.x > ${real(NOWHERE - 1)} ? ${real(QUAY.x1)} : ${real(QUAY.x0)};
  return min(max(west - p.x, ${real(BAY.shore)} - p.y), abs(toHull(p)));
}

// Two arms that spread astern with churned water between them, and the wave at her bow. Nothing once she lies at the quay.
float wakeFoam(vec2 p) {
  if (uWake <= 0.0) return 0.0;
  vec2 off = besideHull(p);
  vec4 broad = texture2D(uTile, p / 6.0);
  vec4 fine = texture2D(uTile, p / 2.3 + uTime * 0.02);
  float ragged = (broad.r - 0.5) * 1.1 + (fine.g - 0.5) * 0.9;
  float astern = -${real(SHIP.half)} - off.x;
  float aside = off.y + ${real(SHIP.beam)};
  float arm = 1.6 + astern * 0.2;
  float arms = 1.0 - smoothstep(0.15, 0.6, abs(aside - arm) + ragged * 0.7);
  float churn = (1.0 - smoothstep(arm - 0.6, arm, aside)) * smoothstep(0.5, 0.75, fine.r * 0.6 + broad.g * 0.5) * 0.6;
  float behind = max(arms, churn) * smoothstep(-0.5, 1.0, astern) * (1.0 - smoothstep(4.0, 16.0, astern + ragged * 3.0));
  float bow = (1.0 - smoothstep(0.1, 0.5, toHull(p) + ragged * 0.35)) * smoothstep(-1.0, ${real(SHIP.bow)}, off.x);
  return max(behind, bow) * uWake;
}`;
