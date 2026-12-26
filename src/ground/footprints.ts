import { CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, SrcColorFactor, ZeroFactor } from 'three';
import { isThawed } from './warmPlaces';
import { ROAD1_X, ROAD_HALF } from '../ecs/marketPlan';
import { isHigh, onQuality } from '../graphics';
import { apart, dice } from '../kit';
import { CELLAR_Y, groundY, HOUSE_PATH_Z, stage, YARD } from '../layout';
import type { Person } from '../person';
import { scene, sunOff } from '../render';
import { amount, onBlend, SNOWY } from '../season';
import { simulation } from '../simulation';
import { FY, type XZ } from '../util';
import { layOldWays, leavePrint, makings, MOST, places } from './treads';

const ON_GROUND = -0.015;
const PATH_HALF = 0.62;
const STRAY     = 0.26;
const TURNED    = 0.5;
const LONG      = 0.46;
const WIDE      = 0.28;
// The quad is this many times the foot, for the trodden snow round it.
const ROOM = 2.6;

const VERTEX = `
    attribute vec3 place;
    attribute vec2 making;
    uniform float now;
    uniform vec3 sunFrom;
    varying vec2 at;
    varying vec2 sunward;
    varying float fresh;

    void main()
    {
        float sine   = sin(making.x);
        float cosine = cos(making.x);
        vec2 sun     = normalize(sunFrom).xz;
        at      = position.xy * 2.0 * ROOM;
        sunward = vec2(sun.x * cosine - sun.y * sine, sun.x * sine + sun.y * cosine) * 1.9;
        fresh   = 1.0 - smoothstep(60.0, 150.0, now - making.y);
        vec2 foot   = position.xy * vec2(WIDE, LONG) * ROOM;
        vec3 world  = place + vec3(foot.x * cosine + foot.y * sine, 0.0, foot.y * cosine - foot.x * sine);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    }`;

const FRAGMENT = `
    uniform float snowed;
    varying vec2 at;
    varying vec2 sunward;
    varying float fresh;

    // A pressed oval: flat and deep inside, its near wall in shade, and a small rim thrown up round it.
    float pressed(vec2 middle, vec2 size)
    {
        vec2 outward   = (at - middle) / size;
        float away  = length(outward);
        vec2 side   = normalize(outward / size + 0.0001);
        float sole = 1.0 - smoothstep(0.72, 0.95, away);
        float wall  = smoothstep(0.45, 0.8, away) * (1.0 - smoothstep(0.82, 1.0, away));
        float rim   = smoothstep(0.9, 1.05, away) * (1.0 - smoothstep(1.08, 1.35, away));
        float lean  = dot(side, sunward);

        return sole * 0.62 + wall * clamp(lean, -0.4, 1.0) * 0.6 + rim * clamp(-lean, 0.0, 1.0) * 0.3;
    }

    void main()
    {
        float shade = max(pressed(vec2(0.0, 0.26), vec2(0.62, 0.46)), pressed(vec2(0.0, -0.5), vec2(0.46, 0.27)));
        float worn  = 1.0 - smoothstep(0.2, 1.0, length(at) / ROOM);
        vec3 tint   = mix(vec3(1.0), vec3(0.64, 0.8, 0.97), clamp(shade * DEEP + worn * WORN, 0.0, 1.0) * fresh * snowed);
        gl_FragColor = vec4(tint, 1.0);
    }`;

const now    = { value: 0 };
const snowed = { value: 0 };
const shape  = apart(() => new InstancedBufferGeometry(), dice(0xF0075));
const place  = new InstancedBufferAttribute(places, 3);
const making = new InstancedBufferAttribute(makings, 2);

layOldWays(ON_GROUND);
scene.add(apart(prints, dice(0xF0076)));

function prints()
{
    const flat = new PlaneGeometry(1, 1);
    shape.index = flat.index;
    shape.setAttribute('position', flat.attributes.position);
    shape.setAttribute('place', place);
    shape.setAttribute('making', making);
    shape.instanceCount = MOST;

    const material = new ShaderMaterial({
        uniforms:            { now, snowed, sunFrom: { value: sunOff } }, vertexShader:        VERTEX, fragmentShader:      FRAGMENT,
        defines:             { LONG: LONG.toFixed(2), WIDE: WIDE.toFixed(2), DEEP: '0.9', WORN: '0.09', ROOM: ROOM.toFixed(1) },
        transparent:         true, depthWrite:          false, side:                2, polygonOffset:       true, polygonOffsetFactor: -1, polygonOffsetUnits:  -1,
        blending:            CustomBlending, blendSrc:            ZeroFactor, blendDst:            SrcColorFactor,
    });
    const mesh = new Mesh(shape, material);
    mesh.frustumCulled = false;
    mesh.userData.noBatch = true;

    const show = () =>
    {
        snowed.value = amount(SNOWY);
        mesh.visible = isHigh() && snowed.value > 0;
    };

    show();
    onBlend(show);
    onQuality(show);

    return mesh;
}

interface Gait { steps: number; offset: number }

const gaits = new WeakMap<Person, Gait>();
const roll  = dice(0xF0077);

function gaitOf(person: Person)
{
    const gait = gaits.get(person) ?? { steps: 0, offset: roll() };
    gaits.set(person, gait);

    return gait;
}

// Leaves a print each time a foot comes down on snow.
export function leaveSteps(person: Person)
{
    now.value = simulation.clock.time;

    // (nobody down in the cellar leaves them on the snow above)
    if (person.parent !== scene || snowed.value < 1 || person.position.y < CELLAR_Y / 2)
    {
        return;
    }

    const gait  = gaitOf(person);
    const steps = Math.floor(person.phase / Math.PI + gait.offset);
    const y     = snowAt(person.position);

    if (steps === gait.steps || y === null)
    {
        return;
    }

    gait.steps = steps;
    const x = person.position.x + (roll() - 0.5) * STRAY;
    const z = person.position.z + (roll() - 0.5) * STRAY;
    leavePrint({ x, y, z, heading: person.rotation.y + (roll() - 0.5) * TURNED, born: now.value }, steps % 2 ? 1 : -1);
    place.needsUpdate = true;
    making.needsUpdate = true;
}

const inYard = ({ x, z }: XZ) => x > YARD.x0 - 0.5 && x < YARD.x1 + 0.6 && z > YARD.z0 - 0.4 && z < YARD.z1 + 0.4;
const onPath = ({ x, z }: XZ) => x > ROAD1_X - ROAD_HALF && Math.abs(z - HOUSE_PATH_Z) < PATH_HALF && x < YARD.x0 - 0.5;

// How high the snow lies there, or nothing where there's none to step in.
function snowAt(at: XZ)
{
    if (inYard(at))
    {
        return FY + 0.003;
    }

    if (isThawed(at.x, at.z))
    {
        return null;
    }

    const onRoad = stage.n === 1 && Math.abs(at.x - ROAD1_X) < ROAD_HALF;

    return onRoad || onPath(at) || groundY({ point: at }) !== 0 ? null : ON_GROUND;
}
