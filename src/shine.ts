// Painted lamplight: soft gold laid over what the lamps would light. No real lamps, and only the stall's lanterns shine by day too.
import { BufferGeometry, Color, CustomBlending, Float32BufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Triangle, Vector3 } from 'three';
import { dice, quietly } from './kit';
import type { Solid } from './models';
import { fog } from './render';

const SHINE_LUCK = 0x5419D;

// How strong it is on an ordinary evening. The dead of night gets all of it.
const EVENING = 0.85;

// How much of what's under it the shine hides. With none, snow would turn white in it and the sea green.
const COVER = 0.6;

// How far towards the camera a halo stands, so that the lamp itself doesn't cut it in half.
const HALO_NEARER = 0.4;

// Gold at the lamp, deeper towards the edge of its light.
export const SHINE_COLOURS = { gold: { value: new Color(0xFFD98A) }, deep: { value: new Color(0xEE8420) } };

const DRAWN_LAST = 3;
// The outermost light is too faint to see: nothing is drawn for a shape that gets no more than that.
const FAINT   = 0.93;
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];

// What each piece of the shine goes on and off with, besides the evening. `always` is for what shines by day too.
const SHINES_WITH = { evening: 0, snow: 1, topBulbs: 2, bottomBulbs: 3, roof: 4, walls: 5, gangway: 6, always: 7 };

type ShinesWith = keyof typeof SHINES_WITH;

const levels = { value: Object.values(SHINES_WITH).map(() => 1) };
// (a uniform, for other shaders too)
export const evening  = { value: 0 };
const shining: Mesh[] = [];

export interface Shine { places: number[]; falls: number[]; spreads: number[]; powers: number[]; covers: number[]; follows: number[] }

interface Glow { at: Vector3; power: number; cover?: number; follows?: ShinesWith }

interface Halo extends Glow { reach: number }

interface Card extends Glow { across: Vector3; up: Vector3 }

// How far its light reaches along x, y and z.
export interface Lamp extends Glow { reach: Vector3 }

export const noShine = (): Shine => ({ places: [], falls: [], spreads: [], powers: [], covers: [], follows: [] });

export function setShine(mood: number, night: number)
{
    evening.value = mood * EVENING * (1 - night) + night;

    for (const mesh of shining)
    {
        mesh.visible = evening.value > 0;
    }
}

export function shineLevel(follows: ShinesWith, level: number)
{
    levels.value[SHINES_WITH[follows]] = level;
}

const material = quietly(() => new ShaderMaterial({
    uniforms: {
        levels, evening, ...SHINE_COLOURS, fogFrom: { value: fog.near }, fogTo: { value: fog.far },
    },
    vertexShader: `
      attribute vec3 fall; attribute vec2 spread; attribute float power; attribute float cover; attribute float follows;
      uniform float levels[${levels.value.length}]; uniform float evening; uniform float fogFrom; uniform float fogTo;
      varying vec3 vFall; varying float vPower; varying float vCover;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        float isHalo = step(0.0001, dot(spread, spread));
        seen.xyz *= 1.0 - isHalo * ${HALO_NEARER.toFixed(2)} / length(seen.xyz);
        seen.xy += spread;
        vFall = fall;
        vCover = cover;
        float hour = follows > ${(SHINES_WITH.always - 0.5).toFixed(1)} ? 1.0 : evening;
        vPower = power * hour * levels[int(follows + 0.5)] * (1.0 - smoothstep(fogFrom, fogTo, -seen.z));
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      uniform vec3 gold; uniform vec3 deep;
      varying vec3 vFall; varying float vPower; varying float vCover;
      void main() {
        float near = max(0.0, 1.0 - dot(vFall, vFall));
        float light = min(1.0, near * near * vPower);
        gl_FragColor = vec4(mix(deep, gold, near * near) * light, light * vCover);
      }`,
    transparent:         true, depthWrite:          false, blending:            CustomBlending, blendSrc:            OneFactor, blendDst:            OneMinusSrcAlphaFactor,
    polygonOffset:       true, polygonOffsetFactor: -1, polygonOffsetUnits:  -4,
}), dice(SHINE_LUCK));

export const shineMesh = (shine: Shine) => onlyInTheEvening(shineByDayToo(shine));

export function shineByDayToo({ places, falls, spreads, powers, covers, follows }: Shine)
{
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
    geometry.setAttribute('fall', new Float32BufferAttribute(falls, 3));
    geometry.setAttribute('spread', new Float32BufferAttribute(spreads, 2));
    geometry.setAttribute('power', new Float32BufferAttribute(powers, 1));
    geometry.setAttribute('cover', new Float32BufferAttribute(covers, 1));
    geometry.setAttribute('follows', new Float32BufferAttribute(follows, 1));

    return drawnLast(new Mesh(geometry, material));
}

function drawnLast(mesh: Mesh)
{
    mesh.name = 'shine';
    mesh.renderOrder = DRAWN_LAST;

    return mesh;
}

export function onlyInTheEvening(mesh: Mesh)
{
    drawnLast(mesh);
    mesh.visible = evening.value > 0;
    shining.push(mesh);

    return mesh;
}

// A soft ball of light round a lamp, always facing the camera.
export function halo(shine: Shine, { at, reach, power, cover = COVER, follows = 'evening' }: Halo)
{
    for (const [x, y] of CORNERS)
    {
        shine.places.push(at.x, at.y, at.z);
        shine.falls.push(x, y, 0);
        shine.spreads.push(x * reach, y * reach);
        shine.powers.push(power);
        shine.covers.push(cover);
        shine.follows.push(SHINES_WITH[follows]);
    }
}

// A flat, soft oval. `across` and `up` run from its middle to its edges.
export function card(shine: Shine, { at, across, up, power, cover = COVER, follows = 'evening' }: Card)
{
    for (const [x, y] of CORNERS)
    {
        corner.copy(at).addScaledVector(across, x).addScaledVector(up, y);
        shine.places.push(corner.x, corner.y, corner.z);
        shine.falls.push(x, y, 0);
        shine.spreads.push(0, 0);
        shine.powers.push(power);
        shine.covers.push(cover);
        shine.follows.push(SHINES_WITH[follows]);
    }
}

const corner = new Vector3();
const from   = new Vector3();
const spots  = three();
const facing = three();
// Where each corner is in the lamp's light: 0 at the lamp, 1 where it ends.
const falls = three();

// Lamplight on whatever faces the lamp: the same shapes again in soft gold, so it follows every step and drift of snow.
export function lightOn(shine: Shine, things: Solid[], lamp: Lamp)
{
    eachNear(things, lamp, () =>
    {
        const powers = spots.map((spot, i) => Math.max(0, from.subVectors(lamp.at, spot).normalize().dot(facing[i])) * lamp.power);

        if (Math.max(...powers) > 0)
        {
            addTriangle(shine, lamp, powers);
        }
    });
}

// The same behind glass, which shines whichever way it faces.
export function lightBehind(shine: Shine, glass: Solid[], lamp: Lamp)
{
    const powers = spots.map(() => lamp.power);
    eachNear(glass, lamp, () => addTriangle(shine, lamp, powers));
}

function addTriangle(shine: Shine, { cover = COVER, follows = 'evening' }: Lamp, powers: number[])
{
    spots.forEach((spot, i) =>
    {
        shine.places.push(...spot);
        shine.falls.push(...falls[i]);
        shine.spreads.push(0, 0);
        shine.powers.push(powers[i]);
        shine.covers.push(cover);
        shine.follows.push(SHINES_WITH[follows]);
    });
}

const AT_THE_LAMP = new Vector3();
const triangle    = new Triangle(...falls);

// Puts each triangle that the lamp reaches into `spots`, `facing` and `falls`, and does this for it.
function eachNear(things: Solid[], { at, reach }: Lamp, then: () => void)
{
    for (const { geometry, matrixWorld } of things)
    {
        const { position, normal } = geometry.attributes;
        const index                = geometry.index!;

        for (let i = 0; i < index.count; i += spots.length)
        {
            spots.forEach((spot, j) =>
            {
                spot.fromBufferAttribute(position, index.getX(i + j)).applyMatrix4(matrixWorld);
                falls[j].subVectors(spot, at).divide(reach);
            });

            if (triangle.closestPointToPoint(AT_THE_LAMP, from).length() < FAINT)
            {
                facing.forEach((side, j) => side.fromBufferAttribute(normal, index.getX(i + j)).transformDirection(matrixWorld));
                then();
            }
        }
    }
}

function three()
{
    return [new Vector3(), new Vector3(), new Vector3()] as const;
}
