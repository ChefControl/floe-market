import { MeshLambertMaterial, Vector2 } from 'three';
import { glsl } from '../sea/low';
import { shoreUniforms } from '../sea/shores';
import { amount, onBlend, SNOWY } from '../season';

export type Kind = 'field' | 'ditch' | 'pool';

const FIELD = { shallow: '#52a4ae', deep: '#2f8a9e', mud: '#75603f' };
const DITCH = { shallow: '#55a7ae', deep: '#30899c', mud: '#706a58' };

// Where water falls in from above: rings run out from here.
const NOWHERE = 9999;
const POURS   = 6;
const pours   = { value: Array.from({ length: POURS }, () => new Vector2(NOWHERE, NOWHERE)) };
const frost   = { value: 0 };
let poured    = 0;

const freeze = () =>
{
    frost.value = amount(SNOWY);
};

freeze();
onBlend(freeze);

export function pourAt(x: number, z: number)
{
    pours.value[poured].set(x, z);
    poured++;
}

const VERTEX = `
attribute float edge;
attribute vec3 flow;
varying vec3 vSpot;
varying vec3 vFlow;
varying float vEdge;`;

const PLACED = `#include <begin_vertex>
  vSpot = (modelMatrix * vec4(position, 1.0)).xyz;
  vFlow = flow;
  vEdge = edge;`;

const FRAGMENT = `
uniform float uTime;
uniform float uFrost;
uniform vec3 uSnow;
uniform vec2 uPours[${POURS}];
uniform sampler2D uTile;
varying vec3 vSpot;
varying vec3 vFlow;
varying float vEdge;

const vec3 GLINT = vec3(0.62, 0.88, 0.92);
#define FOAM ( vec3(0.93, 0.97, 0.98) * uSnow )

// The sea's long soft swells, smaller and slower.
float swells(vec2 p, vec2 drift) {
  return texture2D(uTile, p / vec2(8.0, 3.2) + drift).r * 0.6 + texture2D(uTile, p / vec2(-5.5, 2.3) + drift * 1.4).g * 0.4;
}

float glints(vec2 p, vec2 drift, float roll) {
  return (1.0 - smoothstep(0.18, 0.26, texture2D(uTile, p / vec2(4.4, 1.9) + drift * 2.0).a)) * smoothstep(0.52, 0.64, roll);
}

// The muddy bottom, seen through the water in soft patches that stay where they are.
float bed(vec2 p) {
  float broad = texture2D(uTile, p / 6.5).g;
  float lumps = texture2D(uTile, p / 2.1).r;
  return smoothstep(0.34, 0.72, broad * 0.6 + lumps * 0.4);
}

// Churned white where water falls in, and rings that run out from it.
float splash(vec2 p, float ragged) {
  float white = 0.0;
  for (int i = 0; i < ${POURS}; i++) {
    float away = distance(p, uPours[i]) + ragged * 0.16;
    if (away > 1.4) continue;
    float run = fract(uTime * 0.45);
    float next = fract(uTime * 0.45 + 0.5);
    white = max(white, 1.0 - smoothstep(0.10, 0.19, away));
    white = max(white, (1.0 - smoothstep(0.015, 0.045, abs(away - 0.15 - run * 0.75))) * (1.0 - run) * 0.8);
    white = max(white, (1.0 - smoothstep(0.015, 0.045, abs(away - 0.15 - next * 0.75))) * (1.0 - next) * 0.8);
  }
  return white;
}

// A broken white line that breathes a little way off the bank.
float lapping(float bank, float broken) {
  float breath = 0.02 * sin(uTime * 0.8 + broken * 12.0);
  return (1.0 - smoothstep(0.012, 0.035, abs(bank - 0.10 - breath))) * smoothstep(0.42, 0.55, broken);
}

// 0 where warm water comes in, 1 far from it.
float coldness(vec2 p) {
  float away = 1000.0;
  for (int i = 0; i < ${POURS}; i++) away = min(away, distance(p, uPours[i]));
  return smoothstep(3.2, 5.2, away);
}

// In winter a rim of ice grows in from the banks, where the spring's warm water has cooled.
vec3 iced(vec3 paint, float bank, vec4 fine) {
  float reach = 0.5 * uFrost * coldness(vSpot.xz);
  float ice = (1.0 - smoothstep(reach - 0.03, reach, bank)) * step(0.02, reach);
  float lip = 1.0 - smoothstep(0.0, 0.05, abs(bank - reach));
  vec3 cold = mix(vec3(0.66, 0.84, 0.92), vec3(0.88, 0.95, 0.99), smoothstep(0.35, 0.65, fine.g)) * uSnow;
  return mix(paint, mix(cold, FOAM, lip), ice * 0.92);
}`;

const STILL_WATER = (paint: typeof FIELD) => `
  vec2 p = vSpot.xz;
  vec4 slow = texture2D(uTile, p / 9.0 + uTime * vec2(0.004, 0.003));
  vec4 fine = texture2D(uTile, p / 2.4 + uTime * vec2(-0.006, 0.005));
  vec2 bent = p + (slow.gr - 0.5) * 2.0;
  vec2 drift = uTime * vec2(0.003, -0.014);
  float roll = swells(bent, drift);
  float bank = vEdge + (fine.r - 0.5) * 0.16;
  vec3 paint = mix(${glsl(paint.shallow)}, ${glsl(paint.deep)}, smoothstep(0.1, 1.5, vEdge + (slow.r - 0.5) * 1.6));
  paint = mix(paint, ${glsl(paint.mud)}, bed(p) * 0.26);
  paint *= mix(0.92, 1.09, smoothstep(0.38, 0.66, roll));
  paint = mix(paint, GLINT, glints(bent, drift, roll) * 0.32);
  paint = mix(${glsl(paint.mud)}, paint, smoothstep(-0.02, 0.36, bank));
  paint = mix(paint, FOAM, max(lapping(bank, slow.g) * 0.6, splash(p, fine.g - 0.5)));
  diffuseColor.rgb = iced(paint, bank, fine);`;

// It runs along its bed, and turns white where it falls.
const RUNNING_WATER = (paint: typeof FIELD) => `
  float along = vFlow.y - uTime * 0.55;
  vec4 slow = texture2D(uTile, vec2(vFlow.x / 2.0, along / 5.0));
  vec4 fine = texture2D(uTile, vec2(vFlow.x / 1.1 + slow.g * 0.2, along / 3.2));
  float bank = vEdge + (fine.r - 0.5) * 0.10;
  vec3 paint = mix(${glsl(paint.shallow)}, ${glsl(paint.deep)}, smoothstep(0.02, 0.26, bank));
  paint = mix(paint, ${glsl(paint.mud)}, bed(vSpot.xz * 1.6) * 0.28);
  paint *= mix(0.9, 1.14, smoothstep(0.36, 0.66, slow.r));
  paint = mix(paint, GLINT, smoothstep(0.60, 0.70, fine.g) * 0.55);
  float lace = (1.0 - smoothstep(0.02, 0.05, bank - 0.02)) * smoothstep(0.35, 0.5, slow.g);
  float falling = smoothstep(0.1, 0.9, vFlow.z);
  float streaks = smoothstep(0.38, 0.56, texture2D(uTile, vec2(vFlow.x / 1.6, along / 9.0)).r);
  paint = mix(paint, FOAM, max(max(lace * 0.75, falling * mix(0.25, 0.95, streaks)), splash(vSpot.xz, fine.g - 0.5) * (1.0 - falling)));
  diffuseColor.rgb = mix(paint, iced(paint, bank + 0.28, fine), 1.0 - falling);`;

// The hot spring keeps its own colours, and never freezes.
const WARM_WATER = `
  vec2 p = vSpot.xz;
  vec4 slow = texture2D(uTile, p / 9.0 + uTime * vec2(0.004, 0.003));
  vec2 bent = p + (slow.gr - 0.5) * 2.0;
  vec2 drift = uTime * vec2(0.004, -0.012);
  float roll = swells(bent, drift);
  vec3 paint = diffuseColor.rgb * mix(0.88, 1.14, smoothstep(0.38, 0.66, roll));
  diffuseColor.rgb = mix(paint, GLINT, glints(bent, drift, roll) * 0.4);`;

const PAINTS: Record<Kind, string> = { field: STILL_WATER(FIELD), ditch: RUNNING_WATER(DITCH), pool: WARM_WATER };

// Lit like the ground and the sea, so it goes dark with them at night. Without `moves` it stands still, for Low.
export function waterPaint(kind: Kind, { moves }: { moves: boolean })
{
    const material = new MeshLambertMaterial({ vertexColors: kind === 'pool' });
    const time     = moves ? shoreUniforms.uTime : { value: 0 };

    material.onBeforeCompile = shader =>
    {
        Object.assign(shader.uniforms, { uTime: time, uTile: shoreUniforms.uTile, uSnow: shoreUniforms.uSnow, uFrost: frost, uPours: pours });
        shader.vertexShader = `${VERTEX}\n` + shader.vertexShader.replace('#include <begin_vertex>', PLACED);
        shader.fragmentShader = `${FRAGMENT}\n` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${PAINTS[kind]}`);
    };

    material.customProgramCacheKey = () => `farm water ${kind}`;

    return material;
}
