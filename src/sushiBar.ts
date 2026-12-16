import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshPhongMaterial, Quaternion, Shape, ShapeGeometry, Sprite, Vector3 as V3, type Object3D, type Path, type Vector3 } from 'three';
import { Person, type Walker } from './characters';
import { TAKEOUT } from './counters';
import { decal, drawPad } from './decals';
import { newFish } from './fishModel';
import { FISH_DROP as FISH_AT, RICE_DROP as RICE_AT } from './ecs/marketPlan';
import { boost, PREMIUM, priced, SUSHI_PRICE } from './economy';
import { isHigh } from './graphics';
import { Holder } from './holder';
import { detail, pack, quietly, rbox } from './kit';
import { steamer } from './fx';
import { stage } from './layout';
import { beltSlat, chefBoard, kitchenLine, registerDesk, stool as roundStool, sushiBar } from './propsKitchen';
import { G, mat, mesh, painted, scene, type CanvasTex } from './render';
import { addStock, simulation } from './simulation';
import { d2xz, FY, V, type XZ } from './util';

export const COLLIDE_DISTANCE_THRESHOLD = 1e-6;
const CLOCKWISE                         = true;
export const BAR                        = { x: 0, z: 9.0, L: 4.2, R: 1.25 };
const BAR_IN                            = 0.7;
export const BAR_OUT                    = 1.95;
export const BAR_H                      = 0.85;
const BELT_HALF                         = 0.22;
const SEAT_R                            = 2.45;
const LEDGE_R                           = 1.7;
export const KITCHEN                    = { x: 0, z: 2.6, w: 12, d: 1.0, h: 0.8 };
export const FISH_DROP                  = V(FISH_AT.x, FY, FISH_AT.z);
export const RICE_DROP                  = V(RICE_AT.x, FY, RICE_AT.z);
export const DROP_R                     = 1.0;
export const REGISTER                   = V(5.0, 0, 13.7);
export const DESK                       = { x: 6.5, z: 14.3, w: 1.2, d: 0.6 };
export const STREET                     = V(0.5, 0, 34);
export const GARDEN                     = V(0.4, 0, 18.6);
export const GATE                       = V(0.2, 0, 15.6);
export const ENTRANCE                   = V(0, 0, 14.0);
export const HOME                       = [V(-0.4, 0, 18.6), V(-0.6, 0, 34)];
export const SLOTS                      = 30;
export const STEP                       = 1.0;
const PERIM                             = 4 * BAR.L + 2 * Math.PI * BAR.R;
const SP                                = PERIM / SLOTS;
export const SLICE                      = 0.8;
export const EAT                        = 1.5;
export const SPAWN_EVERY                = 3.5;
export const PLATES_PER_BAG             = 2;
export const PATIENCE                   = 40;
// Rice delivered with the restaurant, so the first plates can be made before there's money for more.
export const STARTER_RICE = 6;

function barPoint(scale2: number)
{
    const { x, z, L, R } = BAR;
    scale2 = ((scale2 % PERIM) + PERIM) % PERIM;

    if (scale2 < 2 * L)
    {
        return V(x - L + scale2, 0, z - R);
    }

    scale2 -= 2 * L;

    if (scale2 < Math.PI * R)
    {
        const angle = -Math.PI / 2 + scale2 / R;

        return V(x + L + R * Math.cos(angle), 0, z + R * Math.sin(angle));
    }

    scale2 -= Math.PI * R;

    if (scale2 < 2 * L)
    {
        return V(x + L - scale2, 0, z + R);
    }

    const first = Math.PI / 2 + (scale2 - 2 * L) / R;

    return V(x - L + R * Math.cos(first), 0, z + R * Math.sin(first));
}

export function slotNear(point: XZ)
{
    let best = 0;
    let bd   = Infinity;

    for (let index = 0; index < SLOTS; index++)
    {
        const distance = d2xz(barPoint(index * SP), point);

        if (distance < bd)
        {
            bd = distance;
            best = index;
        }
    }

    return best;
}

export const axisX = (x: number) => Math.min(BAR.x + BAR.L, Math.max(BAR.x - BAR.L, x));
export const PASS  = { x: 5.2, z: 15.95, w: 1.7, d: 0.5, h: 0.9 };

// ---------- state ----------
export interface Seat {

    pos: Vector3;
    h:   number;

    q: number;

    ledge: Vector3;

    via:     Vector3[];
    diner:   Diner | null;
    // At a garden table: a waiter brings the plates instead of the belt.
    garden?: boolean;
}

export interface Chef {
    g:     Person;
    q:     number;
    board: Vector3;
    state: 'idle' | 'fetch' | 'slice' | 'ready';
    t:     number;

    parts:  Mesh[];
    landed: number;
    plate:  Mesh | null;
}
export interface Cook { g: Person; t: number }

export interface Diner extends Walker {
    g:     Person;
    seat:  Seat;
    state: 'walk' | 'wait' | 'eat' | 'leave';
    want:  number;
    // Prices of the plates eaten so far, paid on the way out.
    bill:  number[];

    wait:  number;
    t:     number;
    path:  Vector3[];
    plate: Mesh | null;

    stack: Mesh[];

    served: Mesh[];
    coming: number;
    bubble: Sprite;
    bt:     CanvasTex;
    drawn:  number;
}

export const sushi = {

    built:   false,
    premium: false,

    slots:  Array<Mesh | null>(SLOTS).fill(null),
    // Slots moved so far (mod SLOTS), and time into the current move.
    offset: 0,
    t:      0,
    seats:  [] as Seat[],
    chefs:  [] as Chef[],
    cooks:  [] as Cook[],
    diners: [] as Diner[],
    spawnT: 3,

    flip:     false,
    passFlip: false,

    portions: 0,
};

export const fishTray = new Holder(i =>
{
    const j = i % 12;

    return V(FISH_DROP.x + ((j % 4) - 1.5) * 0.42, FY + KITCHEN.h + 0.04 + Math.floor(i / 12) * 0.085, KITCHEN.z + (Math.floor(j / 4) - 1) * 0.28);
}, simulation.stores.fishTray);

export const ricePot = new Holder(i =>
{
    const j = i % 8;

    return V(RICE_DROP.x + ((j % 4) - 1.5) * 0.34, FY + KITCHEN.h + 0.04 + Math.floor(i / 8) * 0.085, KITCHEN.z + (Math.floor(j / 4) - 0.5) * 0.3);
}, simulation.stores.ricePot);
export const servingPass = new Holder(i => V(PASS.x + ((i % 5) - 2) * 0.34, 0.02 + PASS.h + 0.035 + Math.floor(i / 5) * 0.05, PASS.z), addStock(15));

export const register = new Holder(i =>
{
    const j = i % 6;

    return V(REGISTER.x + ((j % 2) - 0.5) * 0.44, FY + 0.03 + Math.floor(i / 6) * 0.065, REGISTER.z + (Math.floor(j / 2) - 1) * 0.28);
}, addStock(90));

export const pads = [
    decal(DROP_R * 2, (context, width, height) => drawPad({ context, width, height, icon: '🐟' })), decal(DROP_R * 2, (context, width, height) => drawPad({ context, width, height, icon: '🍚' })),
];
pads.forEach((decal2, i) =>
{
    const at = i ? RICE_DROP : FISH_DROP;
    decal2.mesh.position.set(at.x, FY + 0.01, at.z);
    decal2.mesh.visible = false;
});
export const sushiBoost = () => boost('specials') * (sushi.premium ? PREMIUM : 1);
export const platePrice = () => priced(SUSHI_PRICE.plate, sushiBoost());

export const repriceSushi = () =>
{
    TAKEOUT.price = priced(SUSHI_PRICE.box, sushiBoost());
};

export const slotAt = (other: number) => (((other - sushi.offset) % SLOTS) + SLOTS) % SLOTS;

export function slotPos(j: number)
{
    const vector = barPoint((j + sushi.offset + sushi.t / STEP) * SP);
    vector.y = FY + BAR_H + 0.03;

    return vector;
}

// ---------- furniture ----------
function stadium(point: Path, radius: number)
{
    const { L } = BAR;
    point.moveTo(-L, -radius);
    point.lineTo(L, -radius);
    point.absarc(L, 0, radius, -Math.PI / 2, Math.PI / 2, !CLOCKWISE);
    point.lineTo(-L, radius);
    point.absarc(-L, 0, radius, Math.PI / 2, Math.PI * 1.5, !CLOCKWISE);
}

function ring(r0: number, r1: number)
{
    const shape = new Shape();
    stadium(shape, r1);
    const hole = new Shape();
    stadium(hole, r0);
    shape.holes.push(hole);

    return shape;
}

function group(x: number, z: number)
{
    const group2 = new Group();
    group2.position.set(x, 0, z);
    group2.visible = false;
    scene.add(group2);

    return group2;
}

function beltAt(scale2: number, out: { x: number; z: number; ry: number })
{
    const { L, R } = BAR;
    scale2 = ((scale2 % PERIM) + PERIM) % PERIM;
    let angle: number;
    let cx = L;

    if (scale2 < 2 * L)
    {
        out.x = -L + scale2;
        out.z = -R;
        out.ry = 0;

        return;
    }

    scale2 -= 2 * L;

    return finishOut();

    function finishOut()
    {
        if (scale2 < Math.PI * R)
        {
            angle = -Math.PI / 2 + scale2 / R;
        }
        else
        {
            scale2 -= Math.PI * R;

            if (scale2 < 2 * L)
            {
                out.x = L - scale2;
                out.z = R;
                out.ry = Math.PI;

                return;
            }

            angle = Math.PI / 2 + (scale2 - 2 * L) / R;
            cx = -L;
        }

        out.x = cx + R * Math.cos(angle);
        out.z = R * Math.sin(angle);
        // running clockwise seen from above: along (-sin a, cos a)
        out.ry = -Math.atan2(Math.cos(angle), -Math.sin(angle));
    }
}

const SLATS                     = Math.round(PERIM / 0.2);
let slats: InstancedMesh | null = null;
export const bar                = group(BAR.x, BAR.z);

{
    const counter = new Mesh(
        new ExtrudeGeometry(ring(BAR_IN, BAR_OUT), { depth: BAR_H, bevelEnabled: false, curveSegments: 18 }),
        [mat(0xE9D9C0), mat(0x7A3B2E)],
    );
    counter.rotation.x = -Math.PI / 2;
    counter.position.y = FY;
    counter.castShadow = counter.receiveShadow = true;
    bar.add(counter);
    const belt = new Mesh(new ShapeGeometry(ring(BAR.R - BELT_HALF, BAR.R + BELT_HALF), 18), mat(0x3C4C58));
    belt.rotation.x = -Math.PI / 2;
    belt.position.y = FY + BAR_H + 0.005;
    bar.add(belt);
    quietly(() =>
    {
        const low  = new Group();
        const high = new Group();
        low.add(counter, belt);
        high.add(sushiBar({ loser: BAR.L, rIn: BAR_IN, rOut: BAR_OUT, height: BAR_H, beltR: BAR.R, beltHalf: BELT_HALF, fy: FY }).mesh());
        slats = new InstancedMesh(pack(beltSlat(PERIM / SLATS - 0.03, BELT_HALF * 2).pieces), painted, SLATS);
        slats.position.y = FY + BAR_H + 0.008;
        slats.receiveShadow = true;
        // it moves its slats itself, every frame, so it's never left out for where they were when it was first drawn
        slats.frustumCulled = false;
        // none laid out until the restaurant opens (moveBelt)
        slats.count = 0;
        high.add(slats);
        bar.add(low, high);
        detail(low, high);
    });
}

const slat  = { x: 0, z: 0, ry: 0 };
const slatM = new Matrix4();
const slatQ = new Quaternion();
const slatP = new V3();
const ONE   = new V3(1, 1, 1);
const UP    = new V3(0, 1, 0);

// Moves the belt's slats on with the plates (High only: on Low the belt is flat).
export function moveBelt()
{
    if (!slats || !isHigh())
    {
        return;
    }

    slats.count = SLATS;
    const run = (sushi.offset + sushi.t / STEP) * SP;
    const gap = PERIM / SLATS;

    for (let index = 0; index < SLATS; index++)
    {
        beltAt(run + index * gap, slat);
        slatM.compose(slatP.set(slat.x, 0, slat.z), slatQ.setFromAxisAngle(UP, slat.ry), ONE);
        slats.setMatrixAt(index, slatM);
    }

    slats.instanceMatrix.needsUpdate = true;
}

export const kitchen = group(KITCHEN.x, KITCHEN.z);

{
    const low: Object3D[] = [];
    low.push(mesh({ geo: new BoxGeometry(KITCHEN.w, KITCHEN.h, KITCHEN.d), material: 0xB8C4CC, x: 0, y: FY + KITCHEN.h / 2, z: 0, cast: true }));
    low.push(mesh({ geo: new BoxGeometry(KITCHEN.w + 0.06, 0.05, KITCHEN.d + 0.06), material: 0xE9EEF2, x: 0, y: FY + KITCHEN.h + 0.01, z: 0, cast: true }));
    const glass = new MeshPhongMaterial({ color: 0xCFEFFA, transparent: true, opacity: .35, shininess: 100 });
    low.push(mesh({ geo: new BoxGeometry(2.4, 0.42, 0.7), material: glass, x: 0, y: FY + KITCHEN.h + 0.25, z: 0 }));
    [0xFF8A5C, 0xD8394B, 0xFFD24A, 0xFF8A5C, 0xD8394B, 0xFFD24A].forEach((color2, i) =>
    {
        low.push(mesh({ geo: new BoxGeometry(0.32, 0.06, 0.24), material: color2, x: -0.95 + i * 0.38, y: FY + KITCHEN.h + 0.07, z: 0 }));
    });

    for (const x of [-5.3, -4.4])
    {
        low.push(mesh({ geo: new CylinderGeometry(0.38, 0.34, 0.5, 18), material: 0x9AA9B4, x, y: FY + KITCHEN.h + 0.27, z: 0, cast: true }));
        low.push(mesh({ geo: new CylinderGeometry(0.4, 0.4, 0.06, 18), material: 0x5B6B78, x, y: FY + KITCHEN.h + 0.55, z: 0 }));
    }

    low.push(mesh({ geo: new BoxGeometry(1.5, 0.05, 0.6), material: 0xE9D9C0, x: 4.9, y: FY + KITCHEN.h + 0.05, z: 0, cast: true }));
    // lying on its side on the board
    const tuna = newFish().g;
    tuna.position.set(5.0, FY + KITCHEN.h + 0.2, 0);
    tuna.rotation.x = Math.PI / 2;
    kitchen.add(tuna);
    quietly(() =>
    {
        const lo          = new Group();
        const hi          = new Group();
        const { b, fine } = kitchenLine({ width: KITCHEN.w, depth: KITCHEN.d, height: KITCHEN.h, fy: FY });
        lo.add(...low);
        hi.add(b.mesh(), fine.mesh({ cast: false }), mesh({ geo: rbox({ width: 2.4, height: 0.42, depth: 0.7, radius: 0.03 }), material: glass, x: 0, y: FY + KITCHEN.h + 0.25, z: 0 }));
        kitchen.add(lo, hi);
        detail(lo, hi);
    });

    // steam from the rice cookers' vents (fx.ts, on High), while the restaurant's open
    for (const x of [-5.3, -4.4])
    {
        steamer(V(KITCHEN.x + x + 0.2, FY + KITCHEN.h + 0.66, KITCHEN.z - 0.06), () => stage.n === 2);
    }
}

export const desk = group(DESK.x, DESK.z);

{
    const low = [
        mesh({ geo: new BoxGeometry(DESK.w, 0.8, DESK.d), material: 0x8E2B2B, x: 0, y: FY + 0.4, z: 0, cast: true }),
        mesh({ geo: new BoxGeometry(DESK.w + 0.04, 0.05, DESK.d + 0.04), material: 0xF2C14E, x: 0, y: FY + 0.82, z: 0, cast: true }),
        mesh({ geo: new BoxGeometry(0.4, 0.3, 0.3), material: 0x22303C, x: 0.2, y: FY + 1.0, z: 0, cast: true }),
    ];
    quietly(() =>
    {
        const lo = new Group();
        const hi = registerDesk({ width: DESK.w, distance: DESK.d, fy: FY, tx: 0.2 }).mesh();
        lo.add(...low);
        desk.add(lo, hi);
        detail(lo, hi);
    });
}

export const ROUND = quietly(() => ({ stool: pack(roundStool().pieces), board: pack(chefBoard().pieces) }));

function stool(x: number, z: number)
{
    const group2 = new Group();
    group2.position.set(x, FY, z);
    const leg = mesh({ geo: G.cyl, material: 0x2C3A47, x: 0, y: 0.23, z: 0, cast: true });
    leg.scale.set(0.06, 0.46, 0.06);
    group2.add(leg);
    const top = mesh({ geo: G.cyl, material: 0xC0392B, x: 0, y: 0.49, z: 0, cast: true });
    top.scale.set(0.22, 0.07, 0.22);
    group2.add(top);
    quietly(() =>
    {
        const low  = new Group();
        const high = mesh({ geo: ROUND.stool, material: painted, x: 0, y: 0, z: 0, cast: true });
        low.add(leg, top);
        group2.add(low, high);
        detail(low, high);
    });
    scene.add(group2);

    return group2;
}

const SEAT_X     = [-4.2, -3.15, -2.1, -1.05, 0, 1.05, 2.1, 3.15, 4.2];
const AISLE      = 7.4;
const NORTH_WALK = 5.3;
const SOUTH_WALK = 12.9;
type SeatSpec = [x: number, side: -1 | 1];
const rows               = (xs: number[]): SeatSpec[] => xs.flatMap((x): SeatSpec[] => [[x, 1], [x, -1]]);
export const FIRST_SEATS = rows(SEAT_X.slice(2, 7));
export const MORE_SEATS  = rows([...SEAT_X.slice(0, 2), ...SEAT_X.slice(7)]);

export function addSeat([x, side]: SeatSpec)
{
    const z     = BAR.z + side * SEAT_R;
    const aisle = x < 0 ? -AISLE : AISLE;
    const via   = side > 0 ? [V(x, 0, SOUTH_WALK)] : [V(aisle, 0, SOUTH_WALK), V(aisle, 0, NORTH_WALK), V(x, 0, NORTH_WALK)];
    sushi.seats.push({
        pos:   V(x, FY + 0.25, z), h:     side > 0 ? Math.PI : 0,
        q:     slotNear({ x: axisX(x), z: BAR.z + side * BAR.R }),
        ledge: V(x, FY + BAR_H + 0.02, BAR.z + side * LEDGE_R),
        via, diner: null,
    });

    return stool(x, z);
}

export const CHEF_SPOTS = [{ x: 0, side: -1 }, { x: -2.4, side: 1 }, { x: 2.4, side: 1 }];
