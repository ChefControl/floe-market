export { BAR, PALMS, SLOT_ROW as ROW, STOOL_X } from './ecs/salonPlan';
import {
    BoxGeometry, Euler, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, Shape,
    ShapeGeometry, Vector3, type Material,
} from 'three';
import { allYear, Person, SUITS } from './characters';
import { dice as luckOf, K, quietly } from './kit';
import { SALON, SHIP, UPPER } from './layout';
import { type Fading, seeThrough } from './modelPaint';
import { copyOf, meshesOf, partOf } from './models';
import { bake, bakePainted, canvasTex, FONT, G, mesh, type Part } from './render';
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
const WHITE                                      = 0xFFFFFF;
const GLOW                                       = 0xFFD98A;
const WALLS_LUCK                                 = 0x3A115;
const ROOF_LUCK                                  = 0x400F;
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
const SIGN_TEX = canvasTex(512, 160, (context, width, height) =>
{
    context.fillStyle = '#5A1420';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = '#E3B23C';
    context.lineWidth = 6;
    context.strokeRect(14, 14, width - 28, height - 28);
    context.font = `800 96px ${FONT}`;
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
// The yacht's own marks: the ball on the jackstaff, and the ends of the mast's crossbar.
const JACK       = { x: 8.15, y: 3.15 };
const MAST       = { x: 1.47, y: 7.18, spread: 0.7 };
const BRIDGE     = { x0: -0.8, x1: 2.9, half: 1.85 };
const SUNDECK    = { x1: -1.2 };
export const TUB = { x: -3.3, z: -0.5, r: 0.8 };
const SIGN       = { x: -2.3, w: 3.04, h: 0.95, y: 1.48, out: SHIP.beam - 0.38 + 0.07 };

const DECK_Y = UPPER + SALON.h + 0.16;
const LIP    = DECK_Y + 0.5;
const WATER  = LIP + 0.03;

const LEGS_OUT  = -1.45;
const LINE_WIDE = 0.15;

// Everything on the roof goes when the player walks in.
export function buildRoof()
{
    const group          = new Group();
    const fading: Fading = { mats: [], base: [] };
    const turning        = quietly(() => addHardtop(group, fading), luckOf(ROOF_LUCK));
    addGlow(group, fading);
    addTub(group, fading);
    const bathers = addBathers(group, fading);
    addLoungers(group, fading);
    const lights = addStrings(group);

    return { g: group, ...fading, ...turning, ...bathers, lights };
}

function own<Item extends Material>(material: Item, { mats, base }: Fading)
{
    material.transparent = true;
    mats.push(material);
    base.push(1);

    return material;
}

const painted = (color: number, fading: Fading) => own(new MeshLambertMaterial({ color }), fading);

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

const tubShape = (out: number, round: number) =>
    oblong({ x0: TUB.x - TUB.r - out, x1: TUB.x + TUB.r + out, half: TUB.r + out, rb: round, rf: round });

function addTub(group: Group, fading: Fading)
{
    const white = painted(WHITE, fading);
    const body  = slab({ shape: tubShape(0.12, 0.4), height: 0.5, y: DECK_Y, material: painted(0x8A5A3B, fading) });
    const ring  = tubShape(0.16, 0.42);
    ring.holes.push(tubShape(-0.06, 0.3));
    const lip  = slab({ shape: ring, height: 0.07, y: LIP, material: white });
    const pool = new Mesh(new ShapeGeometry(tubShape(-0.06, 0.3), 6), own(new MeshBasicMaterial({ color: 0x5ED8E0 }), fading));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = WATER;

    for (const part of [body, lip, pool])
    {
        part.position.z = TUB.z;
        group.add(part);
    }

    group.add(mesh({ geo: new BoxGeometry(0.7, 0.22, 0.32), material: white, x: TUB.x, y: DECK_Y + 0.11, z: TUB.z + TUB.r + 0.28, cast: true }));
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

// Along the quay side of the sundeck, their backs up towards the far side, a red towel on each.
function addLoungers(group: Group, fading: Fading)
{
    const parts: (Part & { c: number })[] = [];
    const z                               = SALON.side - 1.0;

    for (let x = SALON.x0 + 0.6; x < SUNDECK.x1 - 0.3; x += 0.85)
    {
        parts.push({ geo: G.box, at: [x, DECK_Y + 0.1, z + 0.15], scale: [0.56, 0.14, 1.25], c: 0x9A9086 });
        parts.push({ geo: G.box, at: [x, DECK_Y + 0.22, z + 0.25], scale: [0.54, 0.1, 1.05], c: 0xFFFFFF });
        parts.push({ geo: G.box, at: [x, DECK_Y + 0.44, z - 0.6], rot: [0.7, 0, 0], scale: [0.54, 0.08, 0.6], c: 0xFFFFFF });
        parts.push({ geo: G.box, at: [x, DECK_Y + 0.28, z + 0.55], scale: [0.5, 0.03, 0.34], c: 0xB0283A });
    }

    group.add(mesh({ geo: bakePainted(parts), material: own(new MeshLambertMaterial({ vertexColors: true }), fading), cast: true }));
}

// The strings of lights from the bow up to the mast's crossbar.
function addStrings(group: Group)
{
    const bulbs: Part[] = [];

    for (const side of [-1, 1])
    {
        for (let i = 1; i < STRING_LENGTHS; i++)
        {
            const time = i / STRING_LENGTHS;
            const sag  = Math.sin(Math.PI * time) * 0.1;
            bulbs.push({ geo: K.ball, at: [JACK.x + (MAST.x - JACK.x) * time, JACK.y + (MAST.y - JACK.y) * time - sag, side * MAST.spread * time], scale: [0.06, 0.06, 0.06] });
        }
    }

    const lights = mesh({ geo: bake(bulbs), material: bulbsOn });
    group.add(lights);

    return lights;
}

export function buildSigns(group: Group)
{
    const sets: Part[][] = [[], []];
    const frames: Part[] = [];
    const signMat        = new MeshBasicMaterial({ map: SIGN_TEX.tex });

    for (const side of [-1, 1])
    {
        const z = side * SIGN.out;
        frames.push({ geo: G.box, at: [SIGN.x, SIGN.y, z - side * 0.03], scale: [SIGN.w + 0.16, SIGN.h + 0.16, 0.08] });
        const face = new Mesh(new PlaneGeometry(SIGN.w, SIGN.h), signMat);
        face.position.set(SIGN.x, SIGN.y, z + side * 0.015);

        const addSign = () =>
        {
            if (side < 0)
            {
                face.rotation.y = Math.PI;
            }

            group.add(face);
            let i      = 0;
            const bulb = (x: number, y: number) => sets[i++ % 2].push({ geo: K.ball, at: [x, y, z + side * 0.02], scale: [0.04, 0.04, 0.04] });

            for (let x = -SIGN.w / 2; x <= SIGN.w / 2 + 0.01; x += SIGN.w / 14)
            {
                bulb(SIGN.x + x, SIGN.y + SIGN.h / 2 + 0.06);
                bulb(SIGN.x + x, SIGN.y - SIGN.h / 2 - 0.06);
            }

            for (const entry of [-1, 1])
            {
                for (let y = -SIGN.h / 2 + 0.14; y < SIGN.h / 2 - 0.08; y += 0.2)
                {
                    bulb(SIGN.x + entry * (SIGN.w / 2 + 0.06), SIGN.y + y);
                }
            }
        };

        addSign();
    }

    group.add(mesh({ geo: bake(frames), material: 0x5A1420, x: 0, y: 0, z: 0, cast: true }));
    const chase = sets.map(part => mesh({ geo: bake(part), material: bulbsOn }));
    group.add(...chase);

    return chase;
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
