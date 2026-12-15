import { BoxGeometry, Euler, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, PlaneGeometry, Quaternion, Shape, ShapeGeometry, Vector3, RepeatWrapping, type Material } from 'three';
import { allYear, Person, SUITS } from './characters';
import { K } from './kit';
import { DECKS, SALON, SHIP, UPPER } from './layout';
import { bake, bakePainted, canvasTex, FONT, G, mesh, type Part } from './render';
import { FY, V } from './util';
import { crowd, DRESSES, rng } from './wardrobe';
import { planks } from './world';

const MINUS_THRESHOLD                            = 0.01;
const WALL_THRESHOLD                             = 0.3;
const BUILD_ROOF_STRINGS_COUNT                   = 18;
export const BUILD_BAR_PALMS_COUNT               = 7;
export const HOLD_GLASS_TIP_THRESHOLD            = 0.5;
export const UPD_POUR_POUR2_T_THRESHOLD          = 0.05;
export const FADE_FACTOR_THRESHOLD               = 0.95;
export const FADE_STEP_COUNT                     = 3;
export const UPD_SALON_SCALE2_ROOF_K_THRESHOLD   = 0.995;
export const UPD_SALON_SCALE2_ROOF_K_THRESHOLD_2 = 0.02;
export const UPD_SALON_SCALE2_ROOF_K_THRESHOLD_3 = 0.95;
export const UPD_SALON_SCALE2_ROOF_K_THRESHOLD_4 = 0.5;
export const UPD_SALON_WALL_K_THRESHOLD          = 0.95;
export const WIN_DICE_THRESHOLD                  = 0.18;
export const UPD_CROWD_DICE_THRESHOLD            = 0.25;
export const UPD_CROWD_GM_T_THRESHOLD            = 0.4;
export const GOLD                                = 0xE3B23C;
const WHITE                                      = 0xFFFFFF;
const PAPER                                      = 0x6E1A26;
const WIN                                        = { pitch: 1.3, w: 1.2, sill: 0.45, head: 2.0 };
export const DOOR                                = DECKS.stairs.half + 0.2;
export const BAR                                 = { x: SALON.x0 + 1.1, z0: -2.75, z1: 2.55, stools: [-2.1, -1.05, 0, 1.05, 2.1] };
export const STOOL_X                             = BAR.x + 0.55;
export const ROW                                 = { x: SALON.x1 - 0.42, zs: [-2.55, -1.7] };
export const PALMS                               = [[SALON.x1 - 0.26, SALON.side - 0.24]];
// Draws a guest's or the bartender's dice: their own sequence, so the game's luck is left alone.
export const dice = rng(0xCA5170);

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
    const off          = (second - first - count * WIN.pitch) / 2;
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
        const model  = (s0 + s1) / 2;
        const width  = s1 - s0;
        const color3 = at + shift * out;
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

export interface Fader { meshes: Mesh[]; mats: Material[]; near: boolean; base: number[] }

export function buildWalls(group: Group)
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
export const JACK     = { x: SHIP.bow - 0.55, y: FY + 3.0 };
const BRIDGE          = { x0: -0.8, x1: 2.9, half: 1.85 };
const MAST            = { x: 1.4, spread: 0.7 };
const SUNDECK         = { x1: -1.2 };
export const TUB      = { x: -3.3, z: -0.5, r: 0.8 };
const SIGN            = { x: -2.3, w: 3.04, h: 0.95, y: FY + 1.4, out: SHIP.beam - 0.38 + 0.07 };

export function buildRoof()
{
    const group               = new Group();
    const { x0, x1, side, h } = SALON;
    const top                 = UPPER + h;
    const deckY               = top + 0.16;
    const mats: Material[]    = [];
    const base: number[]      = [];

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
    const gold  = lam(GOLD);
    const glass = own(new MeshPhongMaterial({ color: 0x1C2B38, specular: 0x9FB4C4, shininess: 70 }));
    const glow  = own(new MeshBasicMaterial({ color: 0xFFD98A }));
    // the hardtop, sweeping forward over the top of the stairs, an LED line glowing under its edge; a teak sundeck aft
    group.add(slab({ shape: oblong({ x0: x0 - 0.3, x1: x1 + 0.9, half: side + 0.16, rb: 0.3, rf: 1.1 }), height: 0.16, y: top, material: white }));
    group.add(slab({ shape: oblong({ x0: x0 - 0.26, x1: x1 + 0.86, half: side + 0.12, rb: 0.28, rf: 1.06 }), height: 0.03, y: top - 0.025, material: glow }));
    const teak = own(new MeshLambertMaterial({ map: planks({ first: '#B07A52', second: '#BC8660', rx: 0.35, ry: 0.35 }) }));
    addDeck();

    const { x0: b0, x1: b1, half: bh } = BRIDGE;

    return finishMast();

    function addDeck()
    {
        const deck = new Mesh(new ShapeGeometry(oblong({ x0: x0 - 0.15, x1: SUNDECK.x1, half: side - 0.02, rb: 0.2, rf: 0.05 }), 8), teak);
        deck.rotation.x = -Math.PI / 2;
        deck.position.y = deckY + 0.005;
        deck.receiveShadow = true;
        group.add(deck);
        // a glass windbreak round the sides and the stern, a gold rail along its top
        const panes: Part[] = [];
        const rail: Part[]  = [];

        const run = ({ ax, az, bx, bz }: { ax: number; az: number; bx: number; bz: number }) =>
        {
            const count = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.2));

            for (let i = 0; i < count; i++)
            {
                const cx       = ax + (bx - ax) * (i + 0.5) / count;
                const cz       = az + (bz - az) * (i + 0.5) / count;
                const distance = Math.hypot(bx - ax, bz - az) / count - 0.06;
                panes.push({ geo: G.box, at: [cx, deckY + 0.3, cz], scale: ax === bx ? [0.02, 0.5, distance] : [distance, 0.5, 0.02] });
            }

            rail.push({ geo: G.box, at: [(ax + bx) / 2, deckY + 0.57, (az + bz) / 2], scale: ax === bx ? [0.05, 0.05, Math.abs(bz - az) + 0.05] : [Math.abs(bx - ax) + 0.05, 0.05, 0.05] });
        };

        const rx0 = x0 - 0.1;
        const rx1 = x1 + 0.2;
        const rz  = side + 0.02;
        run({ ax: rx0, az: -rz, bx: rx1, bz: -rz });
        run({ ax: rx0, az: rz, bx: rx1, bz: rz });
        run({ ax: rx0, az: -rz, bx: rx0, bz: rz });
        group.add(mesh({ geo: bake(panes), material: own(new MeshLambertMaterial({ color: 0xCDEBF5, depthWrite: false }), 0.3) }), mesh({ geo: bake(rail), material: gold }));
    }

    function finishMast()
    {
        group.add(slab({ shape: oblong({ x0: b0, x1: b1, half: bh, rb: 0.4, rf: 1.6 }), height: 0.2, y: deckY, material: white }));
        group.add(slab({ shape: oblong({ x0: b0 + 0.05, x1: b1 - 0.05, half: bh - 0.05, rb: 0.36, rf: 1.55 }), height: 0.62, y: deckY + 0.2, material: glass }));
        group.add(slab({ shape: oblong({ x0: b0 - 0.2, x1: b1 + 0.2, half: bh + 0.12, rb: 0.5, rf: 1.75 }), height: 0.1, y: deckY + 0.82, material: white }));
        group.add(slab({ shape: oblong({ x0: b0 - 0.16, x1: b1 + 0.16, half: bh + 0.08, rb: 0.48, rf: 1.71 }), height: 0.03, y: deckY + 0.8, material: glow }));
        const bridgeTop    = deckY + 0.92;
        const mastTop      = bridgeTop + 1.9;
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
            const right = TUB.r;
            const lip   = deckY + 0.5;
            const water = lip + 0.03;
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
                const angle = i / 8 * Math.PI * 2;
                const mesh2 = mesh({ geo: G.sphere, material: own(new MeshBasicMaterial({ color: 0xF2FCFF })), x: TUB.x + Math.cos(angle) * (right - 0.2), y: water, z: TUB.z + Math.sin(angle) * (right - 0.2) });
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
                        const tx   = MAST.x + 0.07;
                        const ty   = mastTop - 0.4;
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
