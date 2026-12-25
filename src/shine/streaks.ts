// The yacht's lights on the water beside her bow: broken gold streaks, lying on top of the sea and running towards the camera.
import { BufferGeometry, CustomBlending, Float32BufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import { OFF } from '../render';
import { evening, onlyInTheEvening, SHINE_COLOURS } from '../shine';

// Just clear of the highest swell.
const HEIGHT = 0.13;

// Where each starts, from the middle of the yacht, and how long and wide it is.
const STREAKS = [
    { x: 7.0, z: 1.75, long: 1.7, wide: 0.36, power: 1.2 },
    { x: 7.75, z: 1.05, long: 2.4, wide: 0.46, power: 1.4 },
    { x: 8.5, z: 0.35, long: 2.9, wide: 0.52, power: 1.5 },
    { x: 9.25, z: -0.75, long: 3.3, wide: 0.5, power: 1.3 },
    { x: 9.9, z: -2.1, long: 3.4, wide: 0.44, power: 1 },
    { x: 8.9, z: -3.1, long: 2.4, wide: 0.4, power: 0.9 },
    { x: 10.8, z: -3.3, long: 2.8, wide: 0.36, power: 0.65 },
];

const CORNERS = [[-1, 0], [-1, 1], [1, 1], [-1, 0], [1, 1], [1, 0]];
const ROOM    = 4;

const time   = { value: 0 };
const toward = `vec2(${(OFF.x / Math.hypot(OFF.x, OFF.z)).toFixed(4)}, ${(OFF.z / Math.hypot(OFF.x, OFF.z)).toFixed(4)})`;

export function flowStreaks(dt: number)
{
    time.value += dt;
}

export function streaks()
{
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(everyCorner(({ x, z }) => [x, HEIGHT, z]), 3));
    geometry.setAttribute('size', new Float32BufferAttribute(everyCorner(({ wide, long, power }) => [wide, long, power]), 3));
    geometry.setAttribute('corner', new Float32BufferAttribute(STREAKS.flatMap(() => CORNERS.flat()), 2));
    geometry.computeBoundingSphere();
    geometry.boundingSphere!.radius += ROOM;

    return onlyInTheEvening(new Mesh(geometry, streakMaterial()));
}

const everyCorner = (values: (streak: typeof STREAKS[number]) => number[]) => STREAKS.flatMap(streak => CORNERS.flatMap(() => values(streak)));

function streakMaterial()
{
    return new ShaderMaterial({
        uniforms:     { time, evening, ...SHINE_COLOURS },
        vertexShader: `
      attribute vec2 corner; attribute vec3 size;
      varying vec2 vCorner; varying vec3 vSize; varying float vOwn;
      void main() {
        vec2 toward = ${toward};
        vec4 place = modelMatrix * vec4(position, 1.0);
        place.xz += toward * corner.y * size.y + vec2(toward.y, -toward.x) * corner.x * size.x * 1.6;
        vCorner = corner; vSize = size; vOwn = position.x * 7.0;
        gl_Position = projectionMatrix * viewMatrix * place;
      }`,
        fragmentShader: `
      uniform float time; uniform float evening; uniform vec3 gold; uniform vec3 deep;
      varying vec2 vCorner; varying vec3 vSize; varying float vOwn;
      float dice(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      // One soft lens of light in every row of water, each a little to its own side.
      float glint(float across, float rows, float own) {
        float row = floor(rows);
        float aside = (dice(row + own) - 0.5) * 0.9;
        float wide = 0.35 + 0.5 * dice(row * 1.7 + own);
        vec2 off = vec2((across - aside) / wide, (fract(rows) - 0.5) / 0.42);
        float near = max(0.0, 1.0 - dot(off, off));
        return near * near * (0.5 + 0.5 * dice(row * 2.3 + own));
      }
      void main() {
        float along = vCorner.y * vSize.y;
        float across = vCorner.x * 1.6 + 0.3 * sin(along * 2.3 - time * 0.9 + vOwn) * vCorner.y;
        float glints = max(glint(across, along * 2.1 - time * 0.22, vOwn), 0.8 * glint(across, along * 3.3 - time * 0.35, vOwn + 5.0));
        float core = max(0.0, 1.0 - abs(across) * 1.7) * (1.0 - vCorner.y);
        float ends = smoothstep(0.0, 0.12, vCorner.y) * (1.0 - vCorner.y * vCorner.y);
        float light = min(1.0, (glints + core * 0.55) * ends * vSize.z * evening);
        gl_FragColor = vec4(mix(deep, gold, light) * light, light * 0.85);
      }`,
        transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    });
}
