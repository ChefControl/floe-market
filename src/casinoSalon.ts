import {
    BoxGeometry, CanvasTexture, CylinderGeometry, Euler, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial,
    MeshLambertMaterial, MeshPhongMaterial, PlaneGeometry, Quaternion, Shape, ShapeGeometry, Vector3,
    RepeatWrapping, type Material,
} from 'three';
import { atTable, CHIPS, easeInOut, leaveSeat, onCheer, speaker, takeSeat, tipsy } from './casinoKit';
import { clink } from './sfx';
import { allYear, animPerson, Person, SUITS } from './characters';
import { byTheStall, STALL } from './casinoRestroom';
import { atTheWall } from './wallOfShame';
import { K } from './kit';
import { DECKS, inSalon, pushOutOfBox, SALON, SHIP, stage, UPPER } from './layout';
import { player } from './player';
import { bake, bakePainted, canvasTex, FONT, G, mesh, scene, type Part } from './render';
import { drawReels, REELS_PX, slotRow } from './slotMachine';
import { panel as kitPanel, state } from './uiKit';
import { FY, money, V, type XZ } from './util';
import { wallet } from './wallet';
import { crowd, DRESSES, rng } from './wardrobe';
import { planks } from './world';

const MINUS_THRESHOLD                     = 0.01;
const WALL_THRESHOLD                      = 0.3;
const BUILD_ROOF_STRINGS_COUNT            = 18;
const BUILD_BAR_PALMS_COUNT               = 7;
const HOLD_GLASS_TIP_THRESHOLD            = 0.5;
const UPD_POUR_POUR2_T_THRESHOLD          = 0.05;
const FADE_FACTOR_THRESHOLD               = 0.95;
const FADE_STEP_COUNT                     = 3;
const UPD_SALON_SCALE2_ROOF_K_THRESHOLD   = 0.995;
const UPD_SALON_SCALE2_ROOF_K_THRESHOLD_2 = 0.02;
const UPD_SALON_SCALE2_ROOF_K_THRESHOLD_3 = 0.95;
const UPD_SALON_SCALE2_ROOF_K_THRESHOLD_4 = 0.5;
const UPD_SALON_WALL_K_THRESHOLD          = 0.95;
const WIN_DICE_THRESHOLD                  = 0.18;
const UPD_CROWD_DICE_THRESHOLD            = 0.25;
const UPD_CROWD_GM_T_THRESHOLD            = 0.4;

const GOLD   = 0xE3B23C;
const  WHITE = 0xFFFFFF;
const  PAPER = 0x6E1A26;

const WIN = { pitch: 1.3, w: 1.2, sill: 0.45, head: 2.0 };

const DOOR = DECKS.stairs.half + 0.2;

export const BAR = { x: SALON.x0 + 1.1, z0: -2.75, z1: 2.55, stools: [-2.1, -1.05, 0, 1.05, 2.1] };
const STOOL_X    = BAR.x + 0.55;
export const ROW = { x: SALON.x1 - 0.42, zs: [-2.55, -1.7] };

const PALMS = [[SALON.x1 - 0.26, SALON.side - 0.24]];

// Draws a guest's or the bartender's dice: their own sequence, so the game's luck is left alone.
const dice = rng(0xCA5170);

function wallMats(fades: boolean)
{
    const makeMesh = (color2: number) => new MeshLambertMaterial({ color: color2, transparent: fades });

    return { out: makeMesh(WHITE), in: makeMesh(PAPER), trim: makeMesh(GOLD), glass: new MeshLambertMaterial({ color: 0x8FB4C6, transparent: true, opacity: 0.32, depthWrite: false }) };
}

const carpetTex = canvasTex(128, 128, (context, width) =>
{
    context.fillStyle = '#8E1F2F';
    context.fillRect(0, 0, width, width);
    context.strokeStyle = '#C9A24A';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(width / 2, 6);
    context.lineTo(width - 6, width / 2);
    context.lineTo(width / 2, width - 6);
    context.lineTo(6, width / 2);
    context.closePath();
    context.stroke();
    context.fillStyle = '#C9A24A';
    context.beginPath();
    context.arc(width / 2, width / 2, 7, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#6E1A26';

    for (const [x, y] of [[0, 0], [width, 0], [0, width], [width, width]])
    {
        context.beginPath();
        context.arc(x, y, 14, 0, Math.PI * 2);
        context.fill();
    }
});

export function carpet(len: number, wide: number)
{
    const canvasTexture = carpetTex.tex.clone();
    canvasTexture.wrapS = canvasTexture.wrapT = RepeatWrapping;
    canvasTexture.repeat.set(len / 0.9, wide / 0.9);
    canvasTexture.needsUpdate = true;

    return new MeshLambertMaterial({ map: canvasTexture });
}

// ---------- walls ----------
type Span = [number, number];

function minus([first, second]: Span, holes: Span[]): Span[]
{
    let out: Span[] = [[first, second]];

    for (const [h0, h1] of holes)
    {
        out = out.flatMap(([s0, s1]) => h1 <= s0 || h0 >= s1 ? [[s0, s1] as Span] : [[s0, h0] as Span, [h1, s1] as Span].filter(([x, y]) => y - x > MINUS_THRESHOLD));
    }

    return out;
}

function wall({ along, first, second, at, out, doors, point }: { along: 'x' | 'z'; first: number; second: number; at: number; out: number; doors: Span[]; point: { out: Part[]; in: Part[]; trim: Part[]; glass: Part[] } })
{
    const count        = Math.floor((second - first) / WIN.pitch);
    const  off         = (second - first - count * WIN.pitch) / 2;
    const wins: Span[] = [];

    for (let i = 0; i < count; i++)
    {
        const color2 = first + off + WIN.pitch * (i + 0.5);

        if (!doors.some(([d0, d1]) => color2 + WIN.w / 2 > d0 - 0.15 && color2 - WIN.w / 2 < d1 + 0.15))
        {
            wins.push([color2 - WIN.w / 2, color2 + WIN.w / 2]);
        }
    }

    const box = ({ into, s0, s1, y0, y1, depth, shift }: { into: Part[]; s0: number; s1: number; y0: number; y1: number; depth: number; shift: number }) =>
    {
        const model   = (s0 + s1) / 2;
        const  width  = s1 - s0;
        const  color3 = at + shift * out;
        into.push(along === 'x'
            ? { geo: G.box, at: [model, UPPER + (y0 + y1) / 2, color3], scale: [width, y1 - y0, depth] }
            : { geo: G.box, at: [color3, UPPER + (y0 + y1) / 2, model], scale: [depth, y1 - y0, width] });
    };

    const solid = (span: Span, y0: number, y1: number) =>
    {
        box({ into: point.out, s0: span[0], s1: span[1], y0, y1, depth: 0.1, shift: 0.02 });
        box({ into: point.in, s0: span[0], s1: span[1], y0, y1, depth: 0.02, shift: -0.05 });
    };

    const doorTop = WIN.head;
    minus([first, second], doors).forEach(span => solid(span, 0, WIN.sill));
    // slim gold mullions between the windows, so the glass reads as one band
    minus([first, second], [...doors, ...wins]).forEach(span =>
    {
        if (span[1] - span[0] < WALL_THRESHOLD)
        {
            box({ into: point.trim, s0: span[0], s1: span[1], y0: WIN.sill, y1: WIN.head, depth: 0.1, shift: 0.02 });
            box({ into: point.in, s0: span[0], s1: span[1], y0: WIN.sill, y1: WIN.head, depth: 0.02, shift: -0.05 });
        }
        else
        {
            solid(span, WIN.sill, WIN.head);
        }
    });
    solid([first, second], doorTop, SALON.h);

    for (const win2 of wins)
    {
        box({ into: point.glass, s0: win2[0], s1: win2[1], y0: WIN.sill, y1: WIN.head, depth: 0.02, shift: 0 });
    }

    // gold bands along the outside at the sills and the heads, and round the top
    for (const y of [WIN.sill, WIN.head])
    {
        minus([first, second], y === WIN.sill ? doors : []).forEach(span => box({ into: point.trim, s0: span[0], s1: span[1], y0: y - 0.03, y1: y + 0.03, depth: 0.04, shift: 0.09 }));
    }

    box({ into: point.trim, s0: first, s1: second, y0: SALON.h - 0.08, y1: SALON.h, depth: 0.05, shift: 0.09 });
}

interface Fader { meshes: Mesh[]; mats: Material[]; near: boolean; base: number[] }

function buildWalls(group: Group)
{
    const faders: Fader[] = [];

    const add = ({ fades, build }: { fades: boolean; build: (point: { out: Part[]; in: Part[]; trim: Part[]; glass: Part[] }) => void }) =>
    {
        const point = { out: [] as Part[], in: [] as Part[], trim: [] as Part[], glass: [] as Part[] };
        build(point);
        const model  = wallMats(fades);
        const meshes = [mesh({ geo: bake(point.out), material: model.out, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: bake(point.in), material: model.in }), mesh({ geo: bake(point.trim), material: model.trim }), mesh({ geo: bake(point.glass), material: model.glass })];
        meshes[3].castShadow = false;
        group.add(...meshes);

        if (fades)
        {
            faders.push({ meshes, mats: [model.out, model.in, model.trim, model.glass], near: false, base: [1, 1, 1, model.glass.opacity] });
        }
    };

    const { x0, x1, side } = SALON;
    add({ fades: false, build: point =>
    {
        wall({ along: 'x', first: x0, second: x1, at: -side, out: -1, doors: [], point });
        wall({ along: 'z', first: -side, second: side, at: x0, out: -1, doors: [], point });
    } });
    add({ fades: true, build: point => wall({ along: 'x', first: x0, second: x1, at: side, out: 1, doors: [], point }) });
    add({ fades: true, build: point => wall({ along: 'z', first: -side, second: side, at: x1, out: 1, doors: [[-DOOR, DOOR]], point }) });

    return faders;
}

// ---------- shapes ----------
const UP_AXIS = new Vector3(0, 1, 0);
const  tmpQ   = new Quaternion();
const  tmpE   = new Euler();

export function strut(vector: Vector3, second: Vector3, radius: number): Part
{
    const vector2 = second.clone().sub(vector);
    const  len    = vector2.length();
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

const bulbsOn   = new MeshBasicMaterial({ color: 0xFFE08A });
const  bulbsOff = new MeshBasicMaterial({ color: 0xB07A2A });

export const JACK = { x: SHIP.bow - 0.55, y: FY + 3.0 };

const BRIDGE  = { x0: -0.8, x1: 2.9, half: 1.85 };
const MAST    = { x: 1.4, spread: 0.7 };
const SUNDECK = { x1: -1.2 };
const TUB     = { x: -3.3, z: -0.5, r: 0.8 };

const SIGN = { x: -2.3, w: 3.04, h: 0.95, y: FY + 1.4, out: SHIP.beam - 0.38 + 0.07 };

function buildRoof()
{
    const group               = new Group();
    const { x0, x1, side, h } = SALON;
    const  top                = UPPER + h;
    const  deckY              = top + 0.16;
    const mats: Material[]    = [];
    const  base: number[]     = [];

    const own = <Item extends Material>(model: Item, opacity = 1) =>
    {
        model.transparent = true;
        model.opacity = opacity;
        mats.push(model);
        base.push(opacity);

        return model;
    };

    const lam   = (color2: number) => own(new MeshLambertMaterial({ color: color2 }));
    const white = lam(WHITE);
    const  gold = lam(GOLD);
    const glass = own(new MeshPhongMaterial({ color: 0x1C2B38, specular: 0x9FB4C4, shininess: 70 }));
    const glow  = own(new MeshBasicMaterial({ color: 0xFFD98A }));
    // the hardtop, sweeping forward over the top of the stairs, an LED line glowing under its edge; a teak sundeck aft
    group.add(slab({ shape: oblong({ x0: x0 - 0.3, x1: x1 + 0.9, half: side + 0.16, rb: 0.3, rf: 1.1 }), height: 0.16, y: top, material: white }));
    group.add(slab({ shape: oblong({ x0: x0 - 0.26, x1: x1 + 0.86, half: side + 0.12, rb: 0.28, rf: 1.06 }), height: 0.03, y: top - 0.025, material: glow }));
    const teak = own(new MeshLambertMaterial({ map: planks({ first: '#B07A52', second: '#BC8660', rx: 0.35, ry: 0.35 }) }));
    addDeck();

function addDeck()
{
const deck = new Mesh(new ShapeGeometry(oblong({ x0: x0 - 0.15, x1: SUNDECK.x1, half: side - 0.02, rb: 0.2, rf: 0.05 }), 8), teak);
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = deckY + 0.005;
    deck.receiveShadow = true;
    group.add(deck);
    // a glass windbreak round the sides and the stern, a gold rail along its top
    const panes: Part[] = [];
    const  rail: Part[] = [];

    const run = ({ ax, az, bx, bz }: { ax: number; az: number; bx: number; bz: number }) =>
    {
        const count = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.2));

        for (let i = 0; i < count; i++)
        {
            const cx        = ax + (bx - ax) * (i + 0.5) / count;
            const  cz       = az + (bz - az) * (i + 0.5) / count;
            const  distance = Math.hypot(bx - ax, bz - az) / count - 0.06;
            panes.push({ geo: G.box, at: [cx, deckY + 0.3, cz], scale: ax === bx ? [0.02, 0.5, distance] : [distance, 0.5, 0.02] });
        }

        rail.push({ geo: G.box, at: [(ax + bx) / 2, deckY + 0.57, (az + bz) / 2], scale: ax === bx ? [0.05, 0.05, Math.abs(bz - az) + 0.05] : [Math.abs(bx - ax) + 0.05, 0.05, 0.05] });
    };

    const rx0  = x0 - 0.1;
    const  rx1 = x1 + 0.2;
    const  rz  = side + 0.02;
    run({ ax: rx0, az: -rz, bx: rx1, bz: -rz });
    run({ ax: rx0, az: rz, bx: rx1, bz: rz });
    run({ ax: rx0, az: -rz, bx: rx0, bz: rz });
    group.add(mesh({ geo: bake(panes), material: own(new MeshLambertMaterial({ color: 0xCDEBF5, depthWrite: false }), 0.3) }), mesh({ geo: bake(rail), material: gold }));
}

    const { x0: b0, x1: b1, half: bh } = BRIDGE;
    return finishMast();

function finishMast()
{
group.add(slab({ shape: oblong({ x0: b0, x1: b1, half: bh, rb: 0.4, rf: 1.6 }), height: 0.2, y: deckY, material: white }));
    group.add(slab({ shape: oblong({ x0: b0 + 0.05, x1: b1 - 0.05, half: bh - 0.05, rb: 0.36, rf: 1.55 }), height: 0.62, y: deckY + 0.2, material: glass }));
    group.add(slab({ shape: oblong({ x0: b0 - 0.2, x1: b1 + 0.2, half: bh + 0.12, rb: 0.5, rf: 1.75 }), height: 0.1, y: deckY + 0.82, material: white }));
    group.add(slab({ shape: oblong({ x0: b0 - 0.16, x1: b1 + 0.16, half: bh + 0.08, rb: 0.48, rf: 1.71 }), height: 0.03, y: deckY + 0.8, material: glow }));
    const bridgeTop    = deckY + 0.92;
    const  mastTop     = bridgeTop + 1.9;
    const mast: Part[] = [
        strut(V(MAST.x + 0.35, bridgeTop, 0), V(MAST.x, mastTop, 0), 0.07),
        { geo: G.box, at: [MAST.x + 0.07, mastTop - 0.4, 0], scale: [0.08, 0.06, MAST.spread * 2] },
        { geo: G.cyl, at: [-0.2, bridgeTop + 0.1, 0], scale: [0.08, 0.2, 0.08] },
    ];
    group.add(mesh({ geo: bake(mast), material: white }));
    const tips: Part[] = [-1, 1].map(scale2 => ({ geo: G.sphere, at: [MAST.x + 0.07, mastTop - 0.4, scale2 * MAST.spread], scale: [0.05, 0.05, 0.05] }));
    group.add(mesh({ geo: bake(tips), material: gold }));
    const radar = new Group();
    radar.position.set(-0.2, bridgeTop + 0.24, 0);
    group.add(radar);
    radar.add(mesh({ geo: new BoxGeometry(0.1, 0.07, 0.9), material: white }));
    const flag = new Group();
    flag.position.set(MAST.x, mastTop - 0.05, 0);
    group.add(flag);
    flag.add(mesh({ geo: new BoxGeometry(0.6, 0.36, 0.02), material: lam(0xB0283A), x: -0.32, y: -0.15, z: 0 }));

    return finishTub();

function finishTub()
{
const right  = TUB.r;
    const  lip   = deckY + 0.5;
    const  water = lip + 0.03;
    group.add(slab({ shape: oblong({ x0: TUB.x - right - 0.12, x1: TUB.x + right + 0.12, half: right + 0.12, rb: 0.4, rf: 0.4 }), height: 0.5, y: deckY, material: own(new MeshLambertMaterial({ color: 0x8A5A3B })) }));
    const ring = oblong({ x0: TUB.x - right - 0.16, x1: TUB.x + right + 0.16, half: right + 0.16, rb: 0.42, rf: 0.42 });
    ring.holes.push(oblong({ x0: TUB.x - right + 0.06, x1: TUB.x + right - 0.06, half: right - 0.06, rb: 0.3, rf: 0.3 }));
    group.add(slab({ shape: ring, height: 0.07, y: lip, material: white }));
    const pool = new Mesh(new ShapeGeometry(oblong({ x0: TUB.x - right + 0.06, x1: TUB.x + right - 0.06, half: right - 0.06, rb: 0.3, rf: 0.3 }), 6), own(new MeshBasicMaterial({ color: 0x5ED8E0 })));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = water;
    group.add(pool);
    group.add(mesh({ geo: new BoxGeometry(0.7, 0.22, 0.32), material: white, x: TUB.x, y: deckY + 0.11, z: TUB.z + right + 0.28, cast: true }));
    const soakers = new Group();
    group.add(soakers);
    [[-1, 0.15], [1, -0.15]].forEach(([side, dz], i) =>
    {
        const person = guest({ index: i + 2, hatless: true });
        // sitting on the bench, legs out under the water: hips well down, so the shoulders just clear it
        person.position.set(TUB.x + side * (right - 0.36), water - 0.77, TUB.z + dz);
        person.rotation.y = -side * Math.PI / 2;

        for (const leg of person.legs)
        {
            leg.rotation.x = -1.45;
        }

        soakers.add(person);
    });
    // foam bubbling up at the jets
    const foam = Array.from({ length: 8 }, (_, i) =>
    {
        const angle  = i / 8 * Math.PI * 2;
        const  mesh2 = mesh({ geo: G.sphere, material: own(new MeshBasicMaterial({ color: 0xF2FCFF })), x: TUB.x + Math.cos(angle) * (right - 0.2), y: water, z: TUB.z + Math.sin(angle) * (right - 0.2) });
        soakers.add(mesh2);

        return { f: mesh2, t: i * 0.37 };
    });
    // steam rising off it, each wisp swelling and fading as it goes
    const steam = Array.from({ length: 6 }, (_, i) =>
    {
        const material2 = new MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0, depthWrite: false });
        const mesh2     = mesh({ geo: G.sphere, material: material2, x: TUB.x, y: water, z: TUB.z });
        soakers.add(mesh2);

        return { w: mesh2, m: material2, a: i / 6 * Math.PI * 2, t: i / 6, y: water };
    });
    // sun loungers along the quay side of the sundeck, their backs up towards the far side, a red towel on each
    const lounge: (Part & { c: number })[] = [];

    return finishStrings();

function finishStrings()
{
for (let x = x0 + 0.6; x < SUNDECK.x1 - 0.3; x += 0.85)
    {
        const z = side - 1.0;
        lounge.push({ geo: G.box, at: [x, deckY + 0.1, z + 0.15], scale: [0.56, 0.14, 1.25], c: 0x9A9086 });
        lounge.push({ geo: G.box, at: [x, deckY + 0.22, z + 0.25], scale: [0.54, 0.1, 1.05], c: 0xFFFFFF });
        lounge.push({ geo: G.box, at: [x, deckY + 0.44, z - 0.6], rot: [0.7, 0, 0], scale: [0.54, 0.08, 0.6], c: 0xFFFFFF });
        lounge.push({ geo: G.box, at: [x, deckY + 0.28, z + 0.55], scale: [0.5, 0.03, 0.34], c: 0xB0283A });
    }

    const lounger = new MeshLambertMaterial({ vertexColors: true });
    group.add(mesh({ geo: bakePainted(lounge), material: own(lounger), x: 0, y: 0, z: 0, cast: true }));
    // the strings of lights from the bow up to the mast's spreader
    const strings: Part[] = [];

    for (const scale2 of [-1, 1])
    {
        for (let index = 1; index < BUILD_ROOF_STRINGS_COUNT; index++)
        {
            const time = index / 18;
            const  tx  = MAST.x + 0.07;
            const  ty  = mastTop - 0.4;
            strings.push({ geo: K.ball, at: [JACK.x + (tx - JACK.x) * time, JACK.y + (ty - JACK.y) * time - Math.sin(Math.PI * time) * 0.1, scale2 * MAST.spread * time], scale: [0.06, 0.06, 0.06] });
        }
    }

    const lights = mesh({ geo: bake(strings), material: bulbsOn });
    group.add(lights);

    return { g: group, mats, base, lights, soakers, steam, foam, radar, flag };
}
}
}
}

function buildSigns(group: Group)
{
    const sets: Part[][]  = [[], []];
    const  frames: Part[] = [];
    const signMat         = new MeshBasicMaterial({ map: SIGN_TEX.tex });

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

// ---------- the bar ----------
function buildBar(group: Group)
{
    const { x, z0, z1 } = BAR;
    const  wood         = 0x5A2E1F;
    const  len          = z1 - z0;
    const  mid          = (z0 + z1) / 2;
    group.add(mesh({ geo: new BoxGeometry(0.5, 1.05, len), material: wood, x, y: UPPER + 0.525, z: mid, cast: true }));
    group.add(mesh({ geo: new BoxGeometry(0.62, 0.06, len + 0.1), material: 0x2A1410, x, y: UPPER + 1.08, z: mid, cast: true }));
    const brass: Part[] = [
        { geo: G.box, at: [x + 0.27, UPPER + 0.3, mid], scale: [0.04, 0.06, len] },
        { geo: G.cyl, at: [x + 0.4, UPPER + 0.18, mid], rot: [Math.PI / 2, 0, 0], scale: [0.025, len, 0.025] },
    ];
    group.add(mesh({ geo: bake(brass), material: GOLD }));
    // the back bar against the stern wall: shelves of bottles under a long mirror, lit from above
    const bx    = SALON.x0 + 0.22;
    const  wide = len - 0.2;
    group.add(mesh({ geo: new BoxGeometry(0.3, 0.9, wide), material: wood, x: bx, y: UPPER + 0.45, z: mid, cast: true }));
    group.add(mesh({ geo: new BoxGeometry(0.02, 0.9, wide - 0.6), material: 0xBFD4DC, x: bx - 0.05, y: UPPER + 1.6, z: mid }));
    group.add(mesh({ geo: new BoxGeometry(0.05, 0.04, wide - 0.4), material: new MeshBasicMaterial({ color: 0xFFD98A }), x: bx + 0.05, y: UPPER + 2.12, z: mid }));
    const shelf: Part[]      = [];
    const  bottles: Part[][] = [[], [], []];

    for (const y of [1.25, 1.75])
    {
        shelf.push({ geo: G.box, at: [bx + 0.02, UPPER + y, mid], scale: [0.26, 0.04, wide] });
    }

    let count = 0;

    addStools();

function addStools()
{
for (const y of [0.9, 1.27, 1.77])
    {
        for (let z = z0 + 0.2; z <= z1 - 0.2; z += 0.22)
        {
            bottles[count++ % 3].push({ geo: G.cyl, at: [bx + 0.02, UPPER + y + 0.13, z], scale: [0.045, 0.24, 0.045] });
        }
    }

    group.add(mesh({ geo: bake(shelf), material: wood }));
    [0x2E7D4F, 0x8E1F2F, 0xC9A24A].forEach((color2, i) => group.add(mesh({ geo: bake(bottles[i]), material: color2 })));
    // stools in front of the bar
    const stools: Part[] = [];

    for (const z of BAR.stools)
    {
        stools.push({ geo: G.cyl, at: [STOOL_X, UPPER + 0.35, z], scale: [0.05, 0.7, 0.05] });
        stools.push({ geo: G.cyl, at: [STOOL_X, UPPER + 0.72, z], scale: [0.2, 0.07, 0.2] });
    }

    group.add(mesh({ geo: bake(stools), material: GOLD, x: 0, y: 0, z: 0, cast: true }));
    // and a potted palm by the door
    const palms: (Part & { c: number })[] = [];

    for (const [px, pz] of PALMS)
    {
        palms.push({ geo: G.cyl, at: [px, UPPER + 0.1, pz], scale: [0.11, 0.2, 0.11], c: GOLD });
        palms.push({ geo: G.cyl, at: [px, UPPER + 0.32, pz], scale: [0.025, 0.44, 0.025], c: 0x7A5634 });

        for (let i = 0; i < BUILD_BAR_PALMS_COUNT; i++)
        {
            const angle = i / 7 * Math.PI * 2;
            palms.push({ geo: G.box, at: [px + Math.cos(angle) * 0.13, UPPER + 0.52, pz + Math.sin(angle) * 0.13], rot: [0, -angle, 0.5], scale: [0.26, 0.02, 0.07], c: 0x2F7D3E });
        }
    }

    group.add(mesh({ geo: bakePainted(palms), material: new MeshLambertMaterial({ vertexColors: true }), x: 0, y: 0, z: 0, cast: true }));
}
}

function guest({ index: i, hatless = false }: { index: number; hatless?: boolean })
{
    const who = crowd();

    if (hatless)
    {
        who.hat = 'bare';
    }

    // (they all stay where they're put: the gamblers at the machines, the drinkers on their stools, the fan by the tables)
    return allYear(new Person(who.woman ? DRESSES[i % DRESSES.length] : SUITS[i % SUITS.length], 'fancy', who)).standStill();
}

interface Machine { i: number; lever: Group; ctx: CanvasRenderingContext2D; tex: CanvasTexture; from: number[]; to: number[]; spin: number; len: number; next: number }

export const SPINS = [{ at: 0.35, len: 3.8 }, { at: 5.35, len: 3.55 }, { at: 9.75, len: 3.7 }];
const STOPS        = [0.56, 0.78, 1];

export const onGuestPull: ((machine: number, spin: number) => void)[] = [];

interface Gambler { p: Person; m: Machine; wait: number; t: number; joy: number; say: ReturnType<typeof speaker> }

function buildCrowd(group: Group)
{
    // the slot machines against the bow wall, facing aft (the row's turned a quarter round: along it is across)
    const screens = ROW.zs.map((_, i) =>
    {
        const { ctx, tex } = canvasTex(REELS_PX.w, REELS_PX.h, () =>
        {});
        const pos = [i * 3, i * 7 + 2, i * 5 + 4];
        drawReels(ctx, pos);

        return { ctx, tex, pos };
    });
    const row = slotRow(ROW.zs, screens.map(screen => new MeshBasicMaterial({ map: screen.tex })));
    row.g.position.set(ROW.x, UPPER, 0);
    row.g.rotation.y = -Math.PI / 2;
    group.add(row.g);
    const machines: Machine[] = screens.map((screen, i) => ({ i, lever: row.levers[i], ctx: screen.ctx, tex: screen.tex, from: screen.pos, to: screen.pos, spin: 0, len: SPINS[0].len, next: i % SPINS.length }));
    const gamblers: Gambler[] = [0, 1].map((model, i) =>
    {
        const person = guest({ index: i });
        person.position.set(ROW.x - 0.75, UPPER, ROW.zs[model]);
        person.rotation.y = Math.PI / 2;
        group.add(person);

        return { p: person, m: machines[model], wait: 1 + i * 1.7, t: 0, joy: 0, say: speaker(person, 2.1) };
    });
    // the bar: two bartenders behind it, one polishing a glass and one shaking a cocktail, and guests on three stools
    const bartenders = [-1.1, 1.3].map(z =>
    {
        const person = allYear(new Person(0x1F1F1F, 'waiter')).standStill();
        person.position.set(BAR.x - 0.5, UPPER, z);
        person.rotation.y = Math.PI / 2;
        group.add(person);

        return person;
    });
    const drinkers = [0, 2, 3].map((factor, i) =>
    {
        const person = guest({ index: i + 4 });
        const  z     = BAR.stools[factor];
        person.position.set(STOOL_X, UPPER + 0.42, z);
        person.rotation.y = -Math.PI / 2;
        group.add(person);

        return { p: person, t: 2 + i * 2.5 };
    });
    // a waiter carrying a tray of champagne up and down along the windows, who stops to serve the player a glass
    const waiter = allYear(new Person(0x24476B, 'waiter'));
    return finishTray();

function finishTray()
{
waiter.position.set(WAITER.x0, UPPER, WAITER.z);
    // the tray sits flat on the palm of the hand held out in front (the arm's turned to level, so the tray's turned back)
    const tray = new Group();
    tray.position.set(0, -0.33, 0.07);
    tray.rotation.x = TRAY_ARM;
    waiter.arms[0].add(tray);
    tray.add(mesh({ geo: new CylinderGeometry(0.18, 0.18, 0.03, 16), material: 0xC0C6CC }));
    const trayGlasses = [[-0.07, 0], [0.07, 0.04], [0, -0.08]].map(([dx, dz]) =>
    {
        const item = flute();
        item.g.position.set(dx, 0.015, dz);
        item.g.scale.setScalar(0.8);
        tray.add(item.g);

        return item.g;
    });
    group.add(waiter);
    // the player's glass and the waiter's own, for a toast
    const glass = flute();
    const  his  = flute();

    return finishFan();

function finishFan()
{
for (const item of [glass, his])
    {
        item.g.visible = false;
        item.g.scale.setScalar(0.8 * 1.4);
        scene.add(item.g);
    }

    // a guest at the end of the roulette table, watching the wheel, who cheers when the player wins
    const fan = guest({ index: 7 });
    fan.position.set(FAN.x, UPPER, FAN.z);
    fan.rotation.y = Math.PI / 2;
    group.add(fan);
    const fanSay     = speaker(fan, 2.1);
    const crowdState = {
        machines, gamblers, bartenders, drinkers, waiter, tray, trayGlasses, glass, his, fan, fanSay, clap:      0,
        walk:      { dir: 1, pause: 0 }, waiterSay: speaker(waiter, 1.75), hic:       speaker(player.g, 1.75), hicT:      0,
        pour:      null as Pour | null, buzz:      0,
    };
    onCheer(() =>
    {
        crowdState.clap = 1.4;
        fanSay.say(['Nice!', 'Wow!', 'Lucky!'][Math.floor(dice() * 3)]);
    });

    return crowdState;
}
}
}

const WAITER = { x0: SALON.x0 + 2.4, x1: STALL.x0 - 1.1, z: SALON.side - 0.9 };
const FAN    = { x: -5.85, z: -1.55 };

const TRAY_ARM = 1.6;

// ---------- champagne ----------
const glassMat = new MeshLambertMaterial({ color: 0xE8F4F8, transparent: true, opacity: 0.45, depthWrite: false });

function flute()
{
    const group = new Group();
    const wine  = mesh({ geo: new CylinderGeometry(0.03, 0.013, 0.1, 10).translate(0, 0.05, 0), material: 0xF2D27A });
    wine.position.y = 0.08;
    group.add(
        mesh({ geo: new CylinderGeometry(0.036, 0.015, 0.13, 10), material: glassMat, x: 0, y: 0.145, z: 0 }), wine,
        mesh({ geo: new CylinderGeometry(0.006, 0.006, 0.08, 6), material: glassMat, x: 0, y: 0.04, z: 0 }),
        mesh({ geo: new CylinderGeometry(0.028, 0.028, 0.008, 10), material: glassMat, x: 0, y: 0.004, z: 0 }),
    );
    group.scale.setScalar(1.4);

    return { g: group, wine };
}

const price = () => CHIPS[stage.n][1];

const NEAR  = 1.2;
const  AWAY = 2.4;

type Spot = 'tray' | 'held' | 'toast' | 'lips';
const PLAYER_KEYS: [number, Spot][] = [
    [0, 'tray'], [0.6, 'held'], [0.85, 'held'], [1.2, 'toast'], [1.4, 'toast'], [1.7, 'held'], [2.0, 'lips'], [2.9, 'lips'],
    [3.2, 'held'], [3.45, 'lips'], [4.35, 'lips'], [4.65, 'held'], [5.1, 'tray'],
];
const WAITER_KEYS: [number, Spot][] = [
    [0, 'tray'], [0.6, 'held'], [0.85, 'held'], [1.2, 'toast'], [1.4, 'toast'], [1.7, 'held'], [2.0, 'lips'], [2.9, 'lips'],
    [3.2, 'held'], [4.65, 'held'], [5.1, 'tray'],
];
// When the glasses clink, when each sip is at the lips (and how much of the glass it drinks), and when it's over.
const DRINK = { clink: 1.3, sips: [[2.0, 2.9, 0.5], [3.45, 4.35, 0.47]], done: 5.1 };

const TOO_MANY    = 3;
const  SOBER_RATE = 1 / 60;
const  TIPSY_SECS = 5;

interface Pour { t: number; at: Vector3; clinked: boolean }
const bubbly     = document.getElementById('bubbly')!;
const  bubblyMsg = document.getElementById('bubblyMsg')!;
const sipBtn     = document.getElementById('sip') as HTMLButtonElement;
const tmpA       = new Vector3();
const  tmpB      = new Vector3();
const  tmpC      = new Vector3();
const  UP        = new Vector3(0, 1, 0);

const waiterAt = (color2: ReturnType<typeof buildCrowd>) => tmpB.set(SHIP.x + color2.waiter.position.x, UPPER, SHIP.z + color2.waiter.position.z);

// Buys the player a glass from the waiter, if they're by him and can pay: the camera comes in close while they drink.
function buyChampagne()
{
    const crowd2 = salon?.crowd;

    if (!crowd2 || crowd2.pour || bubbly.hidden || wallet.money < price())
    {
        return;
    }

    wallet.money -= price();
    const pp      = player.g.position;
    const  vector = waiterAt(crowd2);
    crowd2.pour = { t: 0, at: V((pp.x + vector.x) / 2, UPPER + 1.05, (pp.z + vector.z) / 2), clinked: false };
    // the camera looks in from the side (the windows' side) and a little in front of the player, to see them drink
    const vector2 = V(vector.x - pp.x, 0, vector.z - pp.z).normalize();
    const  side   = V(-vector2.z, 0, vector2.x);

    if (side.z < 0)
    {
        side.negate();
    }

    takeSeat({ at: crowd2.pour.at, from: side.addScaledVector(vector2, 0.75).add(V(0, 0.6, 0)).normalize(), wide: 1.9, tall: 1.8 }, bubbly);
    refreshBubbly();
}

sipBtn.addEventListener('click', buyChampagne);
// (E pours one too: it's the panel's main button. Esc turns the waiter down till the player steps away.)
const card = kitPanel(bubbly, { place: 'card', skin: 'casino', busy: () => !!salon?.crowd.pour });

let shown = '';

// The panel's message and button, set only when they change.
function refreshBubbly()
{
    const crowd2 = salon!.crowd;
    const  text  = crowd2.pour ? 'Cheers! 🥂' : `Champagne · ${money(price())}`;

    const chooseSay = () =>
    {
        if (crowd2.pour)
        {
            return 'Bottoms up!';
        }

        if (wallet.money < price())
        {
            return `A glass is ${money(price())}`;
        }

        if (crowd2.buzz >= TOO_MANY - 1.5)
        {
            return 'Steady now… 🥂';
        }

        return 'Champagne? 🥂';
    };

    const say = chooseSay();

    const chooseState = () =>
    {
        if (crowd2.pour)
        {
            return 'busy';
        }

        if (wallet.money < price())
        {
            return 'broke';
        }

        return 'ok';
    };

    state(sipBtn, chooseState());

    if (shown === text + say)
    {
        return;
    }

    shown = text + say;
    sipBtn.textContent = text;
    bubblyMsg.textContent = say;
}

function spot({ color: color2, who, arm, spot2, other, level }: { color: ReturnType<typeof buildCrowd>; who: Person; arm: Group; spot2: Spot; other: Person; level: number })
{
    const vector = who.getWorldDirection(tmpA).setY(0).normalize();

    if (spot2 === 'tray')
    {
        return { foot: color2.tray.getWorldPosition(V(0, 0, 0)).add(V(0, 0.03, 0)), tip: 0 };
    }

    if (spot2 === 'held')
    {
        return { foot: who.body.localToWorld(V(arm.position.x * 0.6, 0.66, 0.3)), tip: 0 };
    }

    if (spot2 === 'toast')
    {
    // the two glasses touch over the middle, raised to head height, leaning in to each other
        const mine     = who.getWorldPosition(V(0, 0, 0));
        const  theirs  = other.getWorldPosition(V(0, 0, 0));
        const mid      = mine.clone().lerp(theirs, 0.5);
        const  vector2 = theirs.sub(mine).setY(0).normalize();

        return { foot: mid.addScaledVector(vector2, -0.05).setY(UPPER + 1.0), tip: -0.3 };
    }

    // at the lips: the rim at the mouth, tipped further the emptier it is
    const tip     = 0.95 + 0.6 * (1 - level);
    const  mouth  = who.body.localToWorld(V(0, 0.98, 0.05)).addScaledVector(vector, 0.17);
    const vector3 = UP.clone().applyAxisAngle(tmpC.crossVectors(vector, UP).normalize(), tip);

    return { foot: mouth.addScaledVector(vector3, -0.27), tip };
}

function holdGlass({ who, arm, glass, foot, tip }: { who: Person; arm: Group; glass: Group; foot: Vector3; tip: number })
{
    const vector = who.getWorldDirection(tmpA).setY(0).normalize();
    const  axis  = tmpC.crossVectors(vector, UP).normalize();
    glass.position.copy(foot);
    glass.quaternion.setFromAxisAngle(axis, tip);
    const stem    = UP.clone().applyQuaternion(glass.quaternion).multiplyScalar(0.06).add(foot);
    const vector2 = arm.parent!.worldToLocal(stem).sub(arm.position).normalize();
    arm.rotation.set(Math.atan2(-vector2.z, -vector2.y), 0, Math.asin(Math.max(-1, Math.min(1, vector2.x))));

    if (tip > HOLD_GLASS_TIP_THRESHOLD)
    {
        who.body.rotation.x = -0.1 * Math.min(1, tip - 0.5);
    }
}

function along({ color: color2, keys, time, who, arm, other, level }: { color: ReturnType<typeof buildCrowd>; keys: [number, Spot][]; time: number; who: Person; arm: Group; other: Person; level: number })
{
    let i = 0;

    while (i < keys.length - 2 && time >= keys[i + 1][0])
    {
        i++;
    }

    const [t0, first]   = keys[i];
    const  [t1, second] = keys[i + 1];
    const  factor       = easeInOut(Math.max(0, Math.min(1, (time - t0) / (t1 - t0))));
    const start         = spot({ color: color2, who, arm, spot2: first, other, level });
    const  end          = spot({ color: color2, who, arm, spot2: second, other, level });

    return { foot: start.foot.lerp(end.foot, factor), tip: start.tip + (end.tip - start.tip) * factor };
}

const left = (time: number, sips: number) =>
    1 - DRINK.sips.slice(0, sips).reduce((total, [first, second, much]) => total + much * Math.max(0, Math.min(1, (time - first) / (second - first))), 0);

function updPour(color2: ReturnType<typeof buildCrowd>, dt: number)
{
    const pour2   = color2.pour!;
    const  vector = waiterAt(color2);
    const  pp     = player.g.position;
    const  me     = player.g;
    pour2.t += dt;

    // walking off leaves the glasses with the waiter
    if (pour2.t > DRINK.done || Math.hypot(pp.x - vector.x, pp.z - vector.z) > AWAY)
    {
        const placeGlass = () =>
{
for (const group of [color2.glass, color2.his])
        {
            group.g.visible = false;
            group.wine.scale.y = 1;
        }

        color2.trayGlasses.forEach(group2 =>
        {
            group2.visible = true;
        });
        color2.pour = null;
        leaveSeat(bubbly);

        if (pour2.t > DRINK.done)
        {
            drank(color2);
        }
};
placeGlass();

        return;
    }

    // face each other
    placeHis();

function placeHis()
{
if (!player.moving)
    {
        let dh = Math.atan2(vector.x - pp.x, vector.z - pp.z) - player.h;
        dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        player.h += dh * Math.min(1, dt * 8);
        player.g.rotation.y = player.h;
    }

    color2.trayGlasses[0].visible = color2.trayGlasses[1].visible = pour2.t < UPD_POUR_POUR2_T_THRESHOLD;
    color2.glass.g.visible = color2.his.g.visible = true;
    me.updateMatrixWorld(true);
    color2.waiter.updateMatrixWorld(true);
    const mine = left(pour2.t, 2);
    const  his = left(pour2.t, 1);
    color2.glass.wine.scale.y = Math.max(0.05, mine);
    color2.his.wine.scale.y = Math.max(0.05, his);
    const first   = along({ color: color2, keys: PLAYER_KEYS, time: pour2.t, who: me, arm: me.arms[0], other: color2.waiter, level: mine });
    const  second = along({ color: color2, keys: WAITER_KEYS, time: pour2.t, who: color2.waiter, arm: color2.waiter.arms[1], other: me, level: his });
    holdGlass({ who: me, arm: me.arms[0], glass: color2.glass.g, foot: first.foot, tip: first.tip });
    holdGlass({ who: color2.waiter, arm: color2.waiter.arms[1], glass: color2.his.g, foot: second.foot, tip: second.tip });
}

    if (!pour2.clinked && pour2.t >= DRINK.clink)
    {
        pour2.clinked = true;
        clink(color2.glass.g.position);
        color2.waiterSay.say('To Lady Luck!');
        color2.hic.say('Cheers!');
    }
}

function drank(color2: ReturnType<typeof buildCrowd>)
{
    color2.buzz += 1;

    if (color2.buzz >= TOO_MANY - 0.5)
    {
        color2.buzz = 1;
        tipsy.t = TIPSY_SECS;
        color2.hic.say('Hic!');
        color2.hicT = 2.2;
    }
    else
    {
        color2.hicT = 1.2;
    }
}

// ---------- the salon ----------
let salon: {
    roof: ReturnType<typeof buildRoof>; faders: Fader[]; crowd: ReturnType<typeof buildCrowd>; clock: number;
    roofK: number; chase: Mesh[];
} | null = null;

export function buildSalon(group: Group)
{
    const faders = buildWalls(group);
    const roof   = buildRoof();
    group.add(roof.g);
    buildBar(group);
    salon = { roof, faders, crowd: buildCrowd(group), clock: 0, roofK: 1, chase: buildSigns(group) };
}

function fade(mats: Material[], base: number[], factor: number)
{
    mats.forEach((material2, i) =>
    {
        material2.opacity = base[i] * factor;
        material2.depthWrite = factor > FADE_FACTOR_THRESHOLD && i < FADE_STEP_COUNT;
    });
}

export function updSalon(dt: number, point: XZ & { y: number }, all: boolean)
{
    if (!salon)
    {
        return;
    }

    const scale2  = salon;
    const  inside = !all && inSalon(point);
    scale2.clock += dt;
    scale2.roofK += ((inside ? 0 : 1) - scale2.roofK) * Math.min(1, dt * 8);

    placePoint2();

function placePoint2()
{
if (!inside && scale2.roofK > UPD_SALON_SCALE2_ROOF_K_THRESHOLD)
    {
        scale2.roofK = 1;
    }

    scale2.roof.g.visible = scale2.roofK > UPD_SALON_SCALE2_ROOF_K_THRESHOLD_2;
    scale2.roof.mats.forEach((material2, i) =>
    {
        material2.opacity = scale2.roof.base[i] * scale2.roofK;
        material2.depthWrite = scale2.roofK > UPD_SALON_SCALE2_ROOF_K_THRESHOLD_3 && scale2.roof.base[i] === 1;
    });
    scale2.roof.lights.visible = scale2.roof.soakers.visible = scale2.roofK > UPD_SALON_SCALE2_ROOF_K_THRESHOLD_4;
    scale2.roof.radar.rotation.y += dt * 1.6;

    for (const point2 of scale2.roof.steam)
    {
        point2.t = (point2.t + dt / 2.6) % 1;
        const radius = 0.25 + point2.t * 0.2;
        const  angle = point2.a + point2.t * 1.2;
        point2.w.position.set(TUB.x + Math.cos(angle) * radius, point2.y + 0.05 + point2.t * 0.7, TUB.z + Math.sin(angle) * radius);
        point2.w.scale.setScalar(0.08 + point2.t * 0.16);
        point2.m.opacity = 0.35 * Math.sin(Math.PI * point2.t) * scale2.roofK;
    }
}

    for (const second of scale2.roof.foam)
    {
        second.t += dt;
        const factor = 0.5 + 0.5 * Math.sin(second.t * 7) * Math.sin(second.t * 2.3);
        second.f.scale.set(0.07 + 0.05 * factor, 0.02, 0.07 + 0.05 * factor);
    }

    scale2.roof.flag.rotation.y = Math.sin(scale2.clock * 2.2) * 0.15;
    const wallK = 0.12 + 0.88 * scale2.roofK;

    for (const fader of scale2.faders)
    {
        fade(fader.mats, fader.base, wallK);
        fader.meshes[0].castShadow = wallK > UPD_SALON_WALL_K_THRESHOLD;
    }

    // the bulbs chase round the signs
    const on = Math.floor(scale2.clock * 3) % 2;
    scale2.chase.forEach((mesh2, i) =>
    {
        mesh2.material = i === on ? bulbsOn : bulbsOff;
    });
    updCrowd(scale2.crowd, dt, scale2.clock);
}

function updCrowd(color2: ReturnType<typeof buildCrowd>, dt: number, clock: number)
{
    placeMachine22();

function placeMachine22()
{
for (const gm of color2.gamblers)
    {
        const person    = gm.p;
        const  machine2 = gm.m;
        animPerson({ person, moving: false, dt, carrying: false });
        gm.say.upd(dt);
        gm.wait -= dt;

        if (gm.wait <= 0 && machine2.spin <= 0)
        {
            gm.wait = 3 + dice() * 5;
            // the machine plays its next spin from the recording, and the reels go round for as long as it sounds
            const next2 = machine2.next;
            machine2.next = (next2 + 1) % SPINS.length;
            machine2.spin = machine2.len = SPINS[next2].len;
            gm.t = 0;
            onGuestPull.forEach(callback => callback(machine2.i, next2));
            // where the reels will stop: now and then three of a kind, a win
            const win   = dice() < WIN_DICE_THRESHOLD;
            const  same = Math.floor(dice() * 20);
            machine2.from = machine2.to.map(Math.round);
            machine2.to = machine2.from.map((item, i) => item + 20 * (2 + i) + (((win ? same : Math.floor(dice() * 20)) - item) % 20 + 20) % 20);
            gm.joy = win ? -1 : 0;
        }

        const placeMachine2 = () =>
{
if (machine2.spin > 0)
        {
            gm.t += dt;
            machine2.spin -= dt;
            machine2.lever.rotation.x = Math.sin(Math.min(1, gm.t / 0.4) * Math.PI) * 1.1;
            // each reel slows to a stop, left to right
            const shown = machine2.from.map((item, i) => item + (machine2.to[i] - item) * (1 - Math.pow(1 - Math.min(1, gm.t / (STOPS[i] * machine2.len)), 3)));

            if (Math.floor(clock * 20) % 2 === 0 || machine2.spin <= 0)
            {
                drawReels(machine2.ctx, shown);
                machine2.tex.needsUpdate = true;
            }

            if (machine2.spin <= 0 && gm.joy < 0)
            {
                gm.joy = 1.4;
                gm.say.say(dice() < UPD_CROWD_DICE_THRESHOLD ? 'Jackpot!' : 'Yes!');
            }
        }

        // pulling with the right arm; both arms up for a win
        person.arms[1].rotation.x = gm.t < UPD_CROWD_GM_T_THRESHOLD && machine2.spin > 0 ? -1.4 : -0.5;

        if (gm.joy > 0)
        {
            gm.joy -= dt;
            person.arms[0].rotation.x = person.arms[1].rotation.x = -2.8;
        }
        else
        {
            person.arms[0].rotation.x = -0.4;
        }
};
placeMachine2();
    }
}

    // one bartender polishes a glass, the other shakes cocktails now and then; the guests at the bar sip now and then
    const [polish, shake] = color2.bartenders;
    animPerson({ person: polish, moving: false, dt, carrying: false });
    animPerson({ person: shake, moving: false, dt, carrying: false });
    polish.arms[0].rotation.x = -1.2 + Math.sin(clock * 5) * 0.25;
    polish.arms[0].rotation.z = Math.cos(clock * 5) * 0.25;
    polish.arms[1].rotation.x = -1.1;
    shake.arms[0].rotation.x = shake.arms[1].rotation.x = -2.0 + Math.sin(clock * 16) * 0.25 * (Math.sin(clock * 0.9) > 0 ? 1 : 0);

    placeDrinker();

function placeDrinker()
{
for (const drinker of color2.drinkers)
    {
        animPerson({ person: drinker.p, moving: false, dt, carrying: false });

        for (const leg of drinker.p.legs)
        {
            leg.rotation.x = -1.45;
        }

        drinker.t -= dt;

        if (drinker.t < -1.2)
        {
            drinker.t = 4 + dice() * 4;
        }

        drinker.p.arms[0].rotation.x = drinker.t < 0 ? -2.0 : -0.7;
        drinker.p.arms[1].rotation.x = -0.7;
    }
}

    // the waiter walks up and down with the tray, pausing at each end, and stops for the player to offer a glass
    placeWAt();

function placeWAt()
{
const waiter2 = color2.waiter;
    const  walk   = color2.walk;
    const  pp     = player.g.position;
    const  wAt    = waiterAt(color2);
    const near    = !!color2.pour || card.near(inSalon(pp) && !atTable() && !byTheStall() && !atTheWall() && Math.hypot(pp.x - wAt.x, pp.z - wAt.z) < NEAR);

    if (near !== !bubbly.hidden)
    {
        bubbly.hidden = !near;

        if (near)
        {
            shown = '';
        }
    }

    if (near)
    {
        refreshBubbly();
    }

    color2.waiterSay.upd(dt);
    color2.hic.upd(dt);

    placeWaiter2();

function placeWaiter2()
{
if (color2.hicT > 0 && (color2.hicT -= dt) <= 0)
    {
        color2.hic.say('Hic!');
    }

    color2.buzz = Math.max(0, color2.buzz - dt * SOBER_RATE);
    let face = walk.dir > 0 ? Math.PI / 2 : -Math.PI / 2;

    if (near)
    {
        animPerson({ person: waiter2, moving: false, dt, carrying: true });
        face = Math.atan2(pp.x - wAt.x, pp.z - wAt.z);
    }
    else if (walk.pause > 0)
    {
        walk.pause -= dt;
        animPerson({ person: waiter2, moving: false, dt, carrying: true });
    }
    else
    {
        waiter2.position.x += walk.dir * 1.1 * dt;

        if (waiter2.position.x > WAITER.x1 || waiter2.position.x < WAITER.x0)
        {
            waiter2.position.x = Math.max(WAITER.x0, Math.min(WAITER.x1, waiter2.position.x));
            walk.dir *= -1;
            walk.pause = 2.5;
        }

        animPerson({ person: waiter2, moving: true, dt, carrying: true });
    }

    const turn = ((face - waiter2.rotation.y) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    waiter2.rotation.y += turn * Math.min(1, dt * 6);
    waiter2.arms[0].rotation.x = -TRAY_ARM;
    waiter2.arms[0].rotation.z = 0;
}
    waiter2.arms[1].rotation.x = -0.4;

    if (color2.pour)
    {
        updPour(color2, dt);
    }

    // the fan by the tables claps along with a win
    animPerson({ person: color2.fan, moving: false, dt, carrying: false });
    color2.fanSay.upd(dt);
}

    if (color2.clap > 0)
    {
        color2.clap -= dt;
        const factor = Math.abs(Math.sin(color2.clap * 14)) * 0.35;
        color2.fan.arms[0].rotation.x = color2.fan.arms[1].rotation.x = -1.3;
        color2.fan.arms[0].rotation.z = -0.3 - factor;
        color2.fan.arms[1].rotation.z = 0.3 + factor;
    }
}

export function collideSalon(point: XZ)
{
    if (!salon)
    {
        return;
    }

    const x     = (value: number) => SHIP.x + value;
    const  z    = (value: number) => SHIP.z + value;
    const bar1  = STOOL_X + 0.25;
    const  row0 = ROW.x - 1.0;
    const  rowZ = [ROW.zs[0] - 0.37, ROW.zs[ROW.zs.length - 1] + 0.37];
    pushOutOfBox({ point, cx: x((SALON.x0 + bar1) / 2), cz: z((BAR.z0 + BAR.z1) / 2), hx: (bar1 - SALON.x0) / 2 + 0.3, hz: (BAR.z1 - BAR.z0) / 2 + 0.3 });
    pushOutOfBox({ point, cx: x((row0 + SALON.x1) / 2), cz: z((rowZ[0] + rowZ[1]) / 2), hx: (SALON.x1 - row0) / 2 + 0.3, hz: (rowZ[1] - rowZ[0]) / 2 + 0.3 });

    for (const [px, pz] of PALMS)
    {
        pushOutOfBox({ point, cx: x(px), cz: z(pz), hx: 0.15 + 0.3, hz: 0.15 + 0.3 });
    }

    pushOutOfBox({ point, cx: x(FAN.x), cz: z(FAN.z), hx: 0.25 + 0.3, hz: 0.25 + 0.3 });

    // the east wall either side of the door
    for (const scale2 of [-1, 1])
    {
        pushOutOfBox({ point, cx: x(SALON.x1), cz: z(scale2 * (DOOR + SALON.side) / 2), hx: 0.08 + 0.3, hz: (SALON.side - DOOR) / 2 });
    }
}

export const pourTo = (time: number) =>
{
    if (salon?.crowd.pour)
    {
        salon.crowd.pour.t = time;
    }
};

export const salonView = () => ({
    roof:     salon?.roofK ?? 1, fan:      salon?.crowd.fanSay.text ?? '', guests:   salon ? 2 + 3 + 2 + 1 + 1 + 2 : 0,
    waiter:   salon?.crowd.waiterSay.text ?? '', drinking: !!salon?.crowd.pour, says:     salon?.crowd.hic.text ?? '',
    radar:    salon?.roof.radar.rotation.y ?? 0,
    staff:    salon ? [salon.crowd.fan.position, salon.crowd.waiter.position] : [],
});
