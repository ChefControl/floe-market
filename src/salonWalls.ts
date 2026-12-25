export { BAR, PALMS, SLOT_ROW as ROW, STOOL_X } from './ecs/salonPlan';
import {
    CatmullRomCurve3, Euler, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, MathUtils, TubeGeometry, Shape,
    ShapeGeometry, Vector3, type Material,
} from 'three';
import { bulbsAt } from './bulbString';
import { allYear, Person, SUITS } from './characters';
import { dice as luckOf, K, quietly } from './kit';
import { SALON, SHIP, UPPER } from './layout';
import { type Fading, seeThrough } from './models/paint';
import { inFrontOf, placed, type Spot, still } from './models/places';
import { copyOf, isMissing, joined, meshesOf, partOf } from './models';
import { bake, canvasTex, FONT, G, mesh, type Part } from './render';
import { crowd, DRESSES, rng } from './wardrobe';

const STRING_LENGTHS                             = 18;
export const FADE_FACTOR_THRESHOLD               = 0.95;
export const UPD_SALON_SCALE2_ROOF_K_THRESHOLD   = 0.995;
export const UPD_SALON_SCALE2_ROOF_K_THRESHOLD_2 = 0.02;
export const UPD_SALON_SCALE2_ROOF_K_THRESHOLD_4 = 0.5;
export const WIN_DICE_THRESHOLD                  = 0.18;
export const UPD_CROWD_DICE_THRESHOLD            = 0.25;
export const UPD_CROWD_GM_T_THRESHOLD            = 0.4;
export const GOLD                                = 0xE3B23C;
const WIRE                                       = 0x2A2420;
const GLOW                                       = 0xFFD98A;
const WALLS_LUCK                                 = 0x3A115;
const DECK_LUCK                                  = 0xDEC4;
const ROOF_LUCK                                  = 0x400F;
const SIGN_LUCK                                  = 0x51617;
// Draws a guest's or the bartender's dice: their own sequence, so the game's luck is left alone.
export const dice = rng(0xCA5170);

export interface Fader extends Fading { meshes: Mesh[] }

// The two walls between the camera and the room.
export function buildWalls(group: Group)
{
    return quietly(() => [nearWall('wallQuay', group), nearWall('wallBow', group)], luckOf(WALLS_LUCK));
}

function nearWall(name: string, group: Group): Fader
{
    const fading: Fading = { mats: [], base: [] };
    const wall           = seeThrough(partOf(copyOf('yachtHull'), name), fading);
    const meshes         = meshesOf(wall).filter(part => part.castShadow);
    group.add(wall);

    return { ...fading, meshes };
}

// ---------- shapes ----------
const UP_AXIS = new Vector3(0, 1, 0);
const tmpQ    = new Quaternion();
const tmpE    = new Euler();

export function strut(vector: Vector3, second: Vector3, radius: number): Part
{
    const vector2 = second.clone().sub(vector);
    const len     = vector2.length();
    tmpE.setFromQuaternion(tmpQ.setFromUnitVectors(UP_AXIS, vector2.normalize()));

    return { geo: G.cyl, at: [(vector.x + second.x) / 2, (vector.y + second.y) / 2, (vector.z + second.z) / 2], rot: [tmpE.x, tmpE.y, tmpE.z], scale: [radius, len, radius] };
}

export function oblong({ x0, x1, half, rb, rf }: { x0: number; x1: number; half: number; rb: number; rf: number })
{
    const shape2 = new Shape();
    shape2.moveTo(x0 + rb, -half);
    shape2.lineTo(x1 - rf, -half);
    shape2.quadraticCurveTo(x1, -half, x1, -half + rf);
    shape2.lineTo(x1, half - rf);
    shape2.quadraticCurveTo(x1, half, x1 - rf, half);
    shape2.lineTo(x0 + rb, half);
    shape2.quadraticCurveTo(x0, half, x0, half - rb);
    shape2.lineTo(x0, -half + rb);
    shape2.quadraticCurveTo(x0, -half, x0 + rb, -half);

    return shape2;
}

export function slab({ shape, height, y, material: model }: { shape: Shape; height: number; y: number; material: number | Material })
{
    const mesh2 = mesh({ geo: new ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 8 }), material: model, x: 0, y, z: 0, cast: true });
    mesh2.rotation.x = -Math.PI / 2;

    return mesh2;
}

// ---------- roof ----------
const SIGN_WORD = canvasTex(512, 130, (context, width, height) =>
{
    context.font = `800 116px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.lineWidth = 14;
    context.strokeStyle = '#2A0F16';
    context.strokeText('CASINO', width / 2, height / 2 + 6);
    context.fillStyle = '#FFD24A';
    context.fillText('CASINO', width / 2, height / 2 + 6);
});
export const bulbsOn  = new MeshBasicMaterial({ color: 0xFFE08A });
export const bulbsOff = new MeshBasicMaterial({ color: 0xB07A2A });
// Where the strings of lights would hang when there's no yacht model.
const JACK        = new Vector3(8.15, 3.15, 0);
const NO_YACHT    = [{ jack: JACK, mast: new Vector3(1.47, 7.18, -0.7) }, { jack: JACK, mast: new Vector3(1.47, 7.18, 0.7) }];
const BRIDGE      = { x0: -0.8, x1: 2.9, half: 1.85 };
const PROP        = { at: 14, y: 6.38 };
export const TUB  = { x: -3.3, z: -0.5, r: 0.8 };
export const SIGN = { x: -2.3, w: 3.04, h: 0.95, y: 1.48, out: SHIP.beam - 0.38 + 0.07 };
const WORD        = { w: 2.76, h: 0.7 };
const BULB        = { r: 0.04, out: 0.02, past: 0.06, across: 14, up: 0.2 };

const DECK_Y = UPPER + SALON.h + 0.16;
const WATER  = DECK_Y + 0.53;

const SUNDECK = { x1: -1.2, y: DECK_Y + 0.005, beds: 2.08 };

const LEGS_OUT  = -1.45;
const LINE_WIDE = 0.15;

// Everything on the roof goes when the player walks in.
export function buildRoof()
{
    const group          = new Group();
    const fading: Fading = { mats: [], base: [] };
    const turning        = quietly(() => addHardtop(group, fading), luckOf(ROOF_LUCK));
    addGlow(group, fading);
    quietly(() => addDeckThings(group, fading), luckOf(DECK_LUCK));
    addWater(group, fading);
    const bathers = addBathers(group, fading);
    const lights  = addStrings(group);

    return { g: group, ...fading, ...turning, ...bathers, lights };
}

function own<Item extends Material>(material: Item, { mats, base }: Fading)
{
    material.transparent = true;
    mats.push(material);
    base.push(1);

    return material;
}

function addHardtop(group: Group, fading: Fading)
{
    const yacht = copyOf('yachtHull');
    const radar = partOf(yacht, 'radar');
    const flag  = partOf(yacht, 'flag');
    const top   = new Group().add(partOf(yacht, 'roof'), radar, flag);
    group.add(seeThrough(top, fading));

    return { radar, flag };
}

// Lines of light under the edges of the hardtop and of the bridge's roof. Only rims, or they'd tint the roof as it fades.
function addGlow(group: Group, fading: Fading)
{
    const { x0, x1, side } = SALON;
    const glow             = own(new MeshBasicMaterial({ color: GLOW }), fading);
    const hardtop          = rim({ x0: x0 - 0.26, x1: x1 + 0.86, half: side + 0.12, rb: 0.28, rf: 1.06 });
    const bridge           = rim({ x0: BRIDGE.x0 - 0.16, x1: BRIDGE.x1 + 0.16, half: BRIDGE.half + 0.08, rb: 0.48, rf: 1.71 });
    group.add(slab({ shape: hardtop, height: 0.03, y: UPPER + SALON.h - 0.025, material: glow }));
    group.add(slab({ shape: bridge, height: 0.03, y: DECK_Y + 0.8, material: glow }));
}

function rim(edge: Parameters<typeof oblong>[0])
{
    const { x0, x1, half, rb, rf } = edge;
    const shape                    = oblong(edge);
    shape.holes.push(oblong({ x0: x0 + LINE_WIDE, x1: x1 - LINE_WIDE, half: half - LINE_WIDE, rb: rb - LINE_WIDE, rf: rf - LINE_WIDE }));

    return shape;
}

// The hot tub, and the sunbeds along the quay side with their backs up towards it.
function addDeckThings(group: Group, fading: Fading)
{
    const things = new Group().add(placed(copyOf('hotTub'), { x: TUB.x, y: DECK_Y, z: TUB.z }));

    for (let x = SALON.x0 + 0.6; x < SUNDECK.x1 - 0.3; x += 0.85)
    {
        things.add(placed(copyOf('sunLounger'), { x, y: SUNDECK.y, z: SUNDECK.beds }));
    }

    group.add(seeThrough(joined(things), fading));
}

function addWater(group: Group, fading: Fading)
{
    const half  = TUB.r - 0.06;
    const sheet = oblong({ x0: TUB.x - half, x1: TUB.x + half, half, rb: 0.3, rf: 0.3 });
    const pool  = new Mesh(new ShapeGeometry(sheet, 6), own(new MeshBasicMaterial({ color: 0x5ED8E0 }), fading));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, WATER, TUB.z);
    group.add(pool);
}

function addBathers(group: Group, fading: Fading)
{
    const soakers = new Group();
    group.add(soakers);
    soakers.add(soaker({ index: 2, side: -1, dz: 0.15 }), soaker({ index: 3, side: 1, dz: -0.15 }));

    return { soakers, foam: foamAt(soakers, fading), steam: steamAt(soakers) };
}

// Sitting on the bench, legs out under the water: hips well down, so the shoulders just clear it.
function soaker({ index, side, dz }: { index: number; side: number; dz: number })
{
    const person = guest({ index, hatless: true });
    person.position.set(TUB.x + side * (TUB.r - 0.36), WATER - 0.77, TUB.z + dz);
    person.rotation.y = -side * Math.PI / 2;

    for (const leg of person.legs)
    {
        leg.rotation.x = LEGS_OUT;
    }

    return person;
}

// Foam bubbling up at the jets.
function foamAt(soakers: Group, fading: Fading)
{
    return Array.from({ length: 8 }, (_, i) =>
    {
        const angle  = i / 8 * Math.PI * 2;
        const bubble = mesh({
            geo:      G.sphere, material: own(new MeshBasicMaterial({ color: 0xF2FCFF }), fading),
            x:        TUB.x + Math.cos(angle) * (TUB.r - 0.2), y:        WATER, z:        TUB.z + Math.sin(angle) * (TUB.r - 0.2),
        });
        soakers.add(bubble);

        return { f: bubble, t: i * 0.37 };
    });
}

// Steam rising off it, each wisp swelling and fading as it goes.
function steamAt(soakers: Group)
{
    return Array.from({ length: 6 }, (_, i) =>
    {
        const cloud = new MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0, depthWrite: false });
        const wisp  = mesh({ geo: G.sphere, material: cloud, x: TUB.x, y: WATER, z: TUB.z });
        soakers.add(wisp);

        return { w: wisp, m: cloud, a: i / 6 * Math.PI * 2, t: i / 6, y: WATER };
    });
}

interface StringEnds { jack: Vector3; mast: Vector3 }

// The yacht's own marks: the ball on the jackstaff, and the two ends of the mast's crossbar.
function stringEnds(): StringEnds[]
{
    if (isMissing('yachtHull'))
    {
        return NO_YACHT;
    }

    const yacht = copyOf('yachtHull');
    const jack  = partOf(yacht, 'jack').position;

    return ['mastSea', 'mastQuay'].map(name => ({ jack, mast: partOf(yacht, name).position }));
}

// The strings of lights from the bow up to the mast's crossbar, held up by the edge of the bridge's roof on the way.
function addStrings(group: Group)
{
    const lights = new Group();

    for (const ends of quietly(stringEnds, luckOf(ROOF_LUCK)))
    {
        const { jack, mast } = ends;
        const points         = alongString(ends);
        const turn           = Math.atan2(-mast.z, mast.x - jack.x);
        const spots          = points.slice(1, -1).map(({ x, y, z }) => ({ x, y, z, turn }));
        const line           = new TubeGeometry(new CatmullRomCurve3(points), STRING_LENGTHS * 2, 0.01, 4);
        lights.add(mesh({ geo: line, material: WIRE }), bulbsAt(spots, bulbsOn));
    }

    group.add(lights);

    return lights;
}

// Where every bulb of the two strings hangs.
export const stringBulbs = () => quietly(() => stringEnds().flatMap(ends => alongString(ends).slice(1, -1)), luckOf(ROOF_LUCK));

function alongString(ends: StringEnds)
{
    const { jack, mast } = ends;

    return Array.from({ length: STRING_LENGTHS + 1 }, (_, i) =>
    {
        const time = i / STRING_LENGTHS;

        return new Vector3(jack.x + (mast.x - jack.x) * time, stringHeight(i, ends), mast.z * time);
    });
}

function stringHeight(i: number, { jack, mast }: StringEnds)
{
    if (i > PROP.at)
    {
        return MathUtils.lerp(PROP.y, mast.y, (i - PROP.at) / (STRING_LENGTHS - PROP.at));
    }

    const time = i / PROP.at;

    return MathUtils.lerp(jack.y, PROP.y, time) - Math.sin(Math.PI * time) * 0.1;
}

// CASINO on both sides of the hull. Gives back its two sets of bulbs, which take turns.
export function buildSigns(group: Group)
{
    return quietly(() =>
    {
        const sides = [{ x: SIGN.x, y: SIGN.y, z: SIGN.out }, { x: SIGN.x, y: SIGN.y, z: -SIGN.out, turn: Math.PI }];
        const word  = new MeshBasicMaterial({ map: SIGN_WORD.tex, transparent: true, depthWrite: false });
        group.add(still(sides.map(side => placed(copyOf('casinoSign'), side))));
        group.add(...sides.map(side => placed(wordOn(word), side)));
        const chase = [0, 1].map(set => bulbsRound(sides, set));
        group.add(...chase);

        return chase;
    }, luckOf(SIGN_LUCK));
}

function wordOn(word: Material)
{
    const panel = partOf(copyOf('casinoSign'), 'panel');

    return new Group().add(inFrontOf(panel, new Mesh(new PlaneGeometry(WORD.w, WORD.h), word)));
}

// Every other bulb, so the top row and the bottom one blink in turn.
function bulbsRound(sides: Spot[], set: number)
{
    const bulbs: Part[] = [];

    for (const { x, y, z } of sides)
    {
        const lit = bulbPlaces().filter((_, i) => i % 2 === set);
        const out = z + Math.sign(z) * BULB.out;
        bulbs.push(...lit.map(place => ({ geo: K.ball, at: [x + place.x, y + place.y, out], scale: [BULB.r, BULB.r, BULB.r] } satisfies Part)));
    }

    return mesh({ geo: bake(bulbs), material: bulbsOn });
}

// Round one sign from its middle: over and under it by turns, then up its two ends. The model has a socket at each.
function bulbPlaces()
{
    const places  = [];
    const halfway = { x: SIGN.w / 2 + BULB.past, y: SIGN.h / 2 + BULB.past };

    for (let i = 0; i <= BULB.across; i++)
    {
        const x = SIGN.w * (i / BULB.across - 0.5);
        places.push({ x, y: halfway.y }, { x, y: -halfway.y });
    }

    for (const x of [-halfway.x, halfway.x])
    {
        for (let y = -SIGN.h / 2 + 0.14; y < SIGN.h / 2 - 0.08; y += BULB.up)
        {
            places.push({ x, y });
        }
    }

    return places;
}

export function guest({ index: i, hatless = false }: { index: number; hatless?: boolean })
{
    const who = crowd();

    if (hatless)
    {
        who.hat = 'bare';
    }

    // (they all stay where they're put: the gamblers at the machines, the drinkers on their stools, the fan by the tables)
    return allYear(new Person(who.woman ? DRESSES[i % DRESSES.length] : SUITS[i % SUITS.length], 'fancy', who)).standStill();
}
