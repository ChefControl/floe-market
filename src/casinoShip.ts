import {
    BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial,
    MeshPhongMaterial, PlaneGeometry, Shape, ShapeGeometry, SphereGeometry, Vector2, type Material, type Vector3,
} from 'three';
import { BOLLARDS_X } from './casinoQuay';
import { buildRestroom } from './casinoRestroom';
import { buildSalon, carpet, JACK, oblong, slab, strut } from './casinoSalon';
import { piece, put } from './harborPiece';
import { DECKS, hullHalf, QUAY, SHIP, UPPER } from './layout';
import { bake, canvasTex, FONT, G, mat, mesh, scene, type Part } from './render';
import { FY, V } from './util';
import { buildShame } from './wallOfShame';
import { planks } from './world';

const RIM_POINTS_STEP_COUNT   = 10;
const RIM_POINTS_STEP_COUNT_2 = 24;
const BUILD_SHIP_X_THRESHOLD  = 1.6;

const GOLD = 0xE3B23C;

const UP = UPPER - FY;

const half2 = SHIP.half;
const beam2 = SHIP.beam;
const BOW   = SHIP.bow;
const NAVY  = 0x1F3D66;
const TEAK  = 0xA8693F;

const DECK_Y = FY + 0.135;
const sheer  = (x: number) => FY + 0.85 + 0.5 * Math.max(0, (x - SHIP.sides) / (BOW - SHIP.sides)) ** 2;

const GAP = { x0: DECKS.gangway - 0.5, x1: DECKS.gangway + 0.5 };

const CORNER = 0.6;
const WALL   = 0.07;

interface Rim { x: number; z: number; top: number; nx: number; nz: number }

function rimPoints(): Rim[]
{
    const xs = [GAP.x0, GAP.x1];

    for (let i = 0; i <= RIM_POINTS_STEP_COUNT; i++)
    {
        xs.push(-half2 + CORNER + (SHIP.sides + half2 - CORNER) * i / 10);
    }

    for (let i = 1; i < RIM_POINTS_STEP_COUNT_2; i++)
    {
        xs.push(SHIP.sides + (BOW - SHIP.sides) * i / 24);
    }

    xs.sort((first, second) => first - second);
    const near: [number, number, number][] = [];
    const far: [number, number, number][]  = [];

    for (const x of xs)
    {
        const height = hullHalf(x);
        const top    = sheer(x);

        if (x === GAP.x0)
        {
            near.push([x, height, top], [x, height, DECK_Y]);
        }
        else if (x === GAP.x1)
        {
            near.push([x, height, DECK_Y], [x, height, top]);
        }
        else
        {
            near.push([x, height, x > GAP.x0 && x < GAP.x1 ? DECK_Y : top]);
        }

        far.push([x, -height, top]);
    }

    // round the transom's corners: each a quarter circle from `a0`, turning `dir`
    const corner = (cz: number, a0: number, dir: number) => Array.from({ length: 5 }, (_, i) =>
    {
        const angle = a0 + dir * (i + 1) / 6 * Math.PI / 2;

        return [-half2 + CORNER + CORNER * Math.cos(angle), cz + CORNER * Math.sin(angle), sheer(-half2)] as [number, number, number];
    });
    const loop = [...near, [BOW, 0, sheer(BOW)] as [number, number, number], ...far.reverse(),
        ...corner(-beam2 + CORNER, -Math.PI / 2, -1), [-half2, -beam2 + CORNER, sheer(-half2)] as [number, number, number],
        [-half2, beam2 - CORNER, sheer(-half2)] as [number, number, number], ...corner(beam2 - CORNER, Math.PI, -1)];

    // which way is out at each point: square to the edge, away from the middle (the outline's convex)
    return loop.map(([x, z, top], i) =>
    {
        const [px, pz] = loop[(i + loop.length - 1) % loop.length];
        const [qx, qz] = loop[(i + 1) % loop.length];
        let nx         = qz - pz;
        let nz         = px - qx;
        const distance = Math.hypot(nx, nz) || 1;
        nx /= distance;
        nz /= distance;

        if (nx * x + nz * z < 0)
        {
            nx = -nx;
            nz = -nz;
        }

        return { x, z, top, nx, nz };
    });
}

function band({ rings, material, flip = false }: { rings: Vector3[][]; material: Material; flip?: boolean })
{
    const count         = rings[0].length;
    const pos: number[] = [];
    const idx: number[] = [];

    for (const ring of rings)
    {
        for (const vector of ring)
        {
            pos.push(vector.x, vector.y, vector.z);
        }
    }

    for (let row = 0; row < rings.length - 1; row++)
    {
        for (let i = 0; i < count; i++)
        {
            const first    = row * count + i;
            const second   = row * count + (i + 1) % count;
            const color2   = first + count;
            const distance = second + count;
            idx.push(...(flip ? [first, color2, second, second, color2, distance] : [first, second, color2, second, distance, color2]));
        }
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();

    return mesh({ geo, material, x: 0, y: 0, z: 0, cast: true });
}

const NAME = canvasTex(512, 96, (context, width, height) =>
{
    context.font = `italic 800 64px Georgia, ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#E3B23C';
    context.fillText('LADY LUCK', width / 2, height / 2 + 4);
});
const glassMat = new MeshPhongMaterial({ color: 0x1C2B38, specular: 0x9FB4C4, shininess: 70 });
const ledMat   = new MeshBasicMaterial({ color: 0xFFD98A });

export function buildShip()
{
    const group = new Group();
    group.position.set(SHIP.x, 0, SHIP.z);
    scene.add(group);

    addInner();

    // a teak swim platform across the transom
    addFloor();

    return { g: group };

    function addInner()
    {
        const rim      = rimPoints();
        const at       = (y: number, out = 0) => rim.map(rim2 => V(rim2.x + rim2.nx * out, y, rim2.z + rim2.nz * out));
        const keel     = rim.map(rim2 => V(rim2.x > SHIP.sides ? SHIP.sides + (rim2.x - SHIP.sides) * 0.86 : rim2.x * 0.98, -0.55, rim2.z * 0.84));
        const deckRing = at(DECK_Y);
        const tops     = rim.map(rim2 => V(rim2.x, rim2.top, rim2.z));
        group.add(band({ rings: [keel, deckRing, tops], material: mat(NAVY) }));
        const inner = (y: (rim2: Rim) => number) => rim.map(rim2 => V(rim2.x - rim2.nx * WALL, y(rim2), rim2.z - rim2.nz * WALL));
        group.add(band({ rings: [inner(() => DECK_Y), inner(rim2 => rim2.top)], material: mat(0xF4EFE6), flip: true }));
        group.add(band({ rings: [rim.map(rim2 => V(rim2.x + rim2.nx * 0.015, rim2.top + 0.03, rim2.z + rim2.nz * 0.015)), inner(rim2 => rim2.top + 0.03)], material: mat(TEAK) }));
        const along = (y: number, out: number) => keel.map((vector, i) => vector.clone().lerp(deckRing[i], (y + 0.55) / (DECK_Y + 0.55))
            .add(V(rim[i].nx * out, 0, rim[i].nz * out)));
        group.add(band({ rings: [along(0.03, 0.012), along(0.1, 0.012)], material: mat(0xF4EFE6) }));
        group.add(band({ rings: [at(DECK_Y - 0.06, 0.012), at(DECK_Y - 0.01, 0.012)], material: mat(GOLD) }));
        // the main deck, teak, inside the bulwarks
        const deckShape = new Shape(inner(() => 0).map(vector => new Vector2(vector.x, -vector.z)));
        const deck      = new Mesh(new ShapeGeometry(deckShape), new MeshLambertMaterial({ map: planks({ first: '#B07A52', second: '#BC8660', rx: 0.35, ry: 0.35 }) }));
        addPanes();

        function addPanes()
        {
            deck.rotation.x = -Math.PI / 2;
            deck.position.y = DECK_Y;
            deck.receiveShadow = true;
            group.add(deck);
            // long hull windows in gold frames along both sides, and the yacht's name in gold on the bow
            const panes: Part[]  = [];
            const frames: Part[] = [];

            for (let x = -7.6; x < BUILD_SHIP_X_THRESHOLD; x += 1.4)
            {
                for (const scale2 of [-1, 1])
                {
                    panes.push({ geo: G.box, at: [x, FY + 0.42, scale2 * (beam2 + 0.012)], scale: [1.0, 0.16, 0.02] });
                    frames.push({ geo: G.box, at: [x, FY + 0.42, scale2 * (beam2 + 0.006)], scale: [1.08, 0.24, 0.02] });
                }
            }

            group.add(mesh({ geo: bake(frames), material: GOLD }), mesh({ geo: bake(panes), material: glassMat }));
            const nameMat = new MeshBasicMaterial({ map: NAME.tex, transparent: true, depthWrite: false });

            for (const scale3 of [-1, 1])
            {
                const x     = 5.0;
                const time  = (x - SHIP.sides) / (BOW - SHIP.sides);
                const slope = -2 * beam2 * time / (BOW - SHIP.sides);
                const name  = new Mesh(new PlaneGeometry(1.3, 0.24), nameMat);
                name.position.set(x, FY + 0.62, scale3 * (hullHalf(x) + 0.03));
                name.rotation.y = Math.atan2(-slope, scale3);
                group.add(name);
            }
        }
    }

    function addFloor()
    {
        group.add(mesh({ geo: new BoxGeometry(0.6, 0.08, beam2 * 2 - 1.0), material: TEAK, x: -half2 - 0.28, y: 0.1, z: 0, cast: true }));

        const c0 = DECKS.stern + 0.15;
        const c1 = DECKS.front - 0.1;
        const cw = beam2 - 0.38;
        group.add(slab({ shape: oblong({ x0: c0, x1: c1, half: cw, rb: 0.4, rf: 0.9 }), height: FY + 0.95 - DECK_Y, y: DECK_Y, material: 0xFFFFFF }));
        group.add(slab({ shape: oblong({ x0: c0 + 0.04, x1: c1 - 0.04, half: cw - 0.04, rb: 0.38, rf: 0.86 }), height: 0.78, y: FY + 0.95, material: glassMat }));
        group.add(slab({ shape: oblong({ x0: c0, x1: c1, half: cw, rb: 0.4, rf: 0.9 }), height: UPPER - 0.16 - FY - 1.73, y: FY + 1.73, material: 0xFFFFFF }));
        const len   = DECKS.front - DECKS.stern;
        const mid   = (DECKS.front + DECKS.stern) / 2;
        const white = mat(0xFFFFFF);
        const floor = new Mesh(new BoxGeometry(len, 0.16, beam2 * 2 - 0.1), [white, white, carpet(len, beam2 * 2), white, white, white]);
        floor.position.set(mid, UPPER - 0.08, 0);
        floor.castShadow = floor.receiveShadow = true;
        group.add(floor);
        group.add(mesh({ geo: new BoxGeometry(len - 0.08, 0.04, beam2 * 2 - 0.18), material: ledMat, x: mid, y: UPPER - 0.18, z: 0 }));
        // the staircase from the foredeck up to the salon's door, with white sides and gold handrails
        const { x0: tx, x1: bx, half: hw } = DECKS.stairs;
        const steps: Part[]                = [];
        const count                        = 10;

        addHand();

        function addHand()
        {
            for (let i = 0; i < count; i++)
            {
                const x = bx - (bx - tx) * (i + 0.5) / count;
                steps.push({ geo: G.box, at: [x, FY + UP * (i + 1) / count - 0.05, 0], scale: [(bx - tx) / count + 0.02, 0.1, hw * 2] });
            }

            group.add(mesh({ geo: bake(steps), material: TEAK, x: 0, y: 0, z: 0, cast: true }));
            const sides: Part[] = [];
            const hand: Part[]  = [];

            for (const scale4 of [-1, 1])
            {
                sides.push(strut(V(bx, FY + 0.05, scale4 * (hw + 0.04)), V(tx, UPPER - 0.05, scale4 * (hw + 0.04)), 0.05));
                hand.push(strut(V(bx, FY + 0.85, scale4 * (hw + 0.06)), V(tx, UPPER + 0.75, scale4 * (hw + 0.06)), 0.03));
                hand.push({ geo: G.cyl, at: [bx, FY + 0.45, scale4 * (hw + 0.06)], scale: [0.035, 0.85, 0.035] });
            }

            group.add(mesh({ geo: bake(sides), material: 0xFFFFFF, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: bake(hand), material: GOLD, x: 0, y: 0, z: 0, cast: true }));
            // a sunpad on the bow, and the jackstaff at the stem that the strings of lights run down to from the mast
            group.add(slab({ shape: oblong({ x0: 6.75, x1: 7.6, half: 0.7, rb: 0.2, rf: 0.5 }), height: 0.22, y: DECK_Y, material: 0xFFFFFF }));
            group.add(slab({ shape: oblong({ x0: 6.8, x1: 7.55, half: 0.65, rb: 0.18, rf: 0.45 }), height: 0.08, y: DECK_Y + 0.22, material: NAVY }));
            group.add(mesh({ geo: new CylinderGeometry(0.03, 0.045, JACK.y - FY - 0.5, 8), material: 0xFFFFFF, x: JACK.x, y: (JACK.y + FY + 0.5) / 2, z: 0, cast: true }));
            group.add(mesh({ geo: new SphereGeometry(0.06, 10, 8), material: GOLD, x: JACK.x, y: JACK.y, z: 0 }));
            buildSalon(group);
            buildRestroom(group);
            buildShame(group);
        }
    }
}

export function buildGangway()
{
    const x     = SHIP.x + DECKS.gangway;
    const z0    = SHIP.z + hullHalf(DECKS.gangway) - 0.2;
    const z1    = QUAY.z0 + 0.4;
    const cz    = (z0 + z1) / 2;
    const group = piece(x, cz);
    const plank = put({ group, object: new Group(), x, y: 0, z: z0 });
    plank.add(mesh({ geo: new BoxGeometry(0.9, 0.08, z1 - z0), material: TEAK, x: 0, y: FY + 0.12, z: (z1 - z0) / 2, cast: true }));
    const rails: Part[] = [];

    for (const scale2 of [-1, 1])
    {
        rails.push(strut(V(scale2 * 0.45, FY + 0.75, 0), V(scale2 * 0.45, FY + 0.75, z1 - z0), 0.025));

        for (const z of [z0, z1])
        {
            rails.push({ geo: G.cyl, at: [scale2 * 0.45, FY + 0.45, z - z0], scale: [0.03, 0.66, 0.03] });
        }
    }

    plank.add(mesh({ geo: bake(rails), material: GOLD, x: 0, y: 0, z: 0, cast: true }));
    const ropes: Part[] = [];

    addShip();

    const tied = mesh({ geo: bake(ropes), material: 0xE3C26B });
    group.add(tied);

    return { g: group, plank, ropes: tied };

    function addShip()
    {
        for (const dx of [-half2 + 1.3, SHIP.sides - 0.2])
        {
            // each rope runs from its fairlead on the bulwark out to the bollard nearest a little way past it
            const want    = SHIP.x + dx + Math.sign(dx) * 0.9;
            const bx      = BOLLARDS_X.reduce((total, second) => Math.abs(second - want) < Math.abs(total - want) ? second : total);
            const bollard = V(bx - x, FY + 0.42, QUAY.z0 + 0.17 - cz);
            const lead    = V(SHIP.x + dx - x, sheer(dx) - 0.05, SHIP.z + hullHalf(dx) - cz);
            ropes.push(strut(bollard, lead, 0.025));
        }
    }
}
