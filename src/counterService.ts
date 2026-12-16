import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Sprite, SpriteMaterial, Vector3 } from 'three';
import { drawBubble, moodMat, newMoodSprite, patienceStep, type OrderIcon } from './bubble';
import { makeSled, PARKAS, Person } from './characters';
import { decal, drawPad } from './decals';
import { cargoOf } from './cargo';
import { COUNTER_DROP, SLED_DROP } from './ecs/marketPlan';
import { drawIcon } from './icons';
import { boost, FISH_PRICE, priced, SUSHI_PRICE, type ModId } from './economy';
import { KIOSK } from './hall';
import { glint } from './fx';
import { carrySlot, Holder, type Slot } from './holder';
import { addBillValue, newBill } from './items';
import { detail, quietly } from './kit';
import { groundY } from './layout';
import { stall } from './props';
import { frontReview, toTill } from './front';
import { review, till } from './sfx';
import { addStock, simulation } from './simulation';
import { canvasTex, FONT, mesh, rr, scene, type CanvasTex } from './render';
import { popStars, popText } from './ui';
import { FY, money, pick, rand, randi, V, type XZ } from './util';
import { crowd } from './wardrobe';
import { gapLogs, ROAD1_X, ROAD2_X, ROAD_HALF } from './world';
import type { Out } from './counters';
import type { Entity } from './vendor/koota/index';

const SLOT_STEP_COUNT                              = 5;
const AHEAD_ALONG_THRESHOLD                        = 0.3;
export const GOING_THRESHOLD                       = 0.06;
export const DRIVE_WAS_THRESHOLD                   = 0.6;
export const DRIVE_CUSTOMER_HELD_THRESHOLD         = 0.6;
export const BLASTS_TIME_THRESHOLD                 = 2.5;
export const DRIVE_CUSTOMER_HELD_THRESHOLD_2       = 1.2;
export const DRIVE_CUSTOMER_HELD_THRESHOLD_3       = 2.5;
export const GET_OUT_OUT2_T_THRESHOLD              = 0.3;
export const GET_OUT_THRESHOLD                     = 0.2;
export const GET_OUT_OUT2_T_THRESHOLD_2            = 0.55;
export const UPD_COUNTER_LEFT_THRESHOLD            = 0.5;
export const UPD_COUNTER_LEFT_THRESHOLD_2          = 0.25;
export const UPD_COUNTER_CUSTOMER2_PAY_T_THRESHOLD = 0.2;

export interface Customer {
    g:       Group;
    want:    number;
    got:     number;
    h:       number;
    speed:   number;
    isSled:  boolean;
    moving:  boolean;
    arrived: boolean;
    // Has reached the queue; patience runs from then until served.
    queued:  boolean;

    wait:   number;
    payT:   number;
    bubble: Sprite;
    bt:     CanvasTex;

    drawn: number;

    mood: Sprite;

    path:  Vector3[];
    hands: Holder;

    held:    number;
    stopped: boolean;

    out: Out | null;
}
interface CounterSpec {

    price: number;

    dropPos?: Vector3;

    crowd:      ModId;
    qPer:       number;
    maxQ:       number;
    spawnEvery: number;

    patience: number;
    want:     [min: number, max: number];
    enabled:  boolean;
    isSled:   boolean;
    icon:     OrderIcon;
    cashPos:  Vector3;

    faceH:     number;
    stockSlot: Slot;

    slot:  Slot;
    spawn: () => Vector3;
    exit:  () => Vector3[];

    oncoming?: [from: Vector3, to: Vector3];
}

export interface Counter extends CounterSpec {
    queue:  Customer[];
    spawnT: number;

    passT:  number;
    serveT: number;

    meshes: Object3D[];
    stock:  Holder;
    cash:   Holder;
}

function makeCounter(counterSpec: CounterSpec, stock: Entity): Counter
{
    return {
        ...counterSpec, queue:  [], spawnT: 1, passT:  5, serveT: 0, meshes: [],
        stock:  new Holder(counterSpec.stockSlot, stock),
        cash:   new Holder(i =>
        {
            const j = i % 6;

            return V(counterSpec.cashPos.x + ((j % 2) - 0.5) * 0.44, FY + 0.03 + Math.floor(i / 6) * 0.065, counterSpec.cashPos.z + (Math.floor(j / 2) - 1) * 0.28);
        }, addStock(90)),
    };
}

function place(counter: Counter, ...ms: Object3D[])
{
    for (const object of ms)
    {
        if (!object.parent)
        {
            scene.add(object);
        }

        object.visible = counter.enabled;
        counter.meshes.push(object);
    }
}

function counterModel({ len, depth, top, x, z, ry }: { len: number; depth: number; top: number; x: number; z: number; ry: number })
{
    const body               = mesh({ geo: new BoxGeometry(len, 0.9, depth), material: 0xE8F1F6, x: 0, y: 0.45, z: 0, cast: true });
    const lid                = mesh({ geo: new BoxGeometry(len + 0.1, 0.08, depth + 0.1), material: top, x: 0, y: 0.9, z: 0, cast: true });
    const [group, low, high] = quietly(() => [new Group(), new Group(), stall(len, depth, top).mesh()]);
    group.position.set(x, FY, z);
    group.rotation.y = ry;
    low.add(body, lid);
    group.add(low, high);
    detail(low, high);

    return group;
}

function dropPad(at: Vector3, icon: string)
{
    const decal2 = decal(1.9, (context, width2, height2) => drawPad({ context, width: width2, height: height2, icon }));
    decal2.mesh.position.set(at.x, FY + 0.01, at.z);

    return decal2.mesh;
}

export const C1 = makeCounter({
    price:      FISH_PRICE.walk, maxQ:       6, spawnEvery: 2.4, patience:   40, want:       [1, 3], enabled:    true, isSled:     false, icon:       'fish',
    crowd:      'marketing', qPer:       1,
    dropPos:    V(COUNTER_DROP.x, FY, COUNTER_DROP.z), cashPos:    V(5.3, 0, 6.55), faceH:      Math.PI,
    stockSlot:  i =>
    {
        const j = i % 6;

        return V(3 + ((j % 3) - 1) * 0.45, FY + 0.94 + Math.floor(i / 6) * 0.085, 7.95 + (Math.floor(j / 3) - 0.5) * 0.42);
    },
    // along the fence, then round the corner and down the path, so a long queue stays clear of the road
    slot:  i => (i <= SLOT_STEP_COUNT ? V(3 + i * 0.95, 0, 9.3) : V(7.75, 0, 9.3 + (i - 5) * 0.95)),
    spawn: () => V(6.5, 0, 18),
    exit:  () => [V(2.2, 0, 10.8), V(-3, 0, 19)],
}, simulation.stores.counter);
place(C1, counterModel({ len: 2.2, depth: 0.9, top: 0x5FA8C8, x: 3, z: 7.95, ry: 0 }), dropPad(C1.dropPos!, '🐟'));
const lane = (roadX: number, side: -1 | 1) => roadX + side * ROAD_HALF / 2;
const WIN1 = { x: 7.95, z: -1 };

export const SLED = makeCounter({
    price:      FISH_PRICE.sled, maxQ:       3, spawnEvery: 7, patience:   55, want:       [4, 8], enabled:    false, isSled:     true, icon:       'fish',
    crowd:      'marketing', qPer:       0.5,
    dropPos:    V(SLED_DROP.x, FY, SLED_DROP.z), cashPos:    V(6.55, 0, 1.25), faceH:      Math.PI,
    stockSlot:  i =>
    {
        const j = i % 6;

        return V(WIN1.x + ((j % 2) - 0.5) * 0.4, FY + 0.94 + Math.floor(i / 6) * 0.085, WIN1.z + (Math.floor(j / 2) - 1) * 0.42);
    },
    slot:     i => V(lane(ROAD1_X, -1), 0, -0.6 + i * 2.5),
    spawn:    () => V(lane(ROAD1_X, -1), 0, 32),
    exit:     () => [V(lane(ROAD1_X, -1), 0, -40)],
    oncoming: [V(lane(ROAD1_X, 1), 0, -40), V(lane(ROAD1_X, 1), 0, 32)],
}, simulation.stores.sled);
place(SLED, counterModel({ len: 2.2, depth: 0.9, top: 0xF2B33D, x: WIN1.x, z: WIN1.z, ry: Math.PI / 2 }), dropPad(SLED.dropPos!, '🚗'));

export const TAKEOUT = makeCounter({
    price:      SUSHI_PRICE.box, maxQ:       3, spawnEvery: 7, patience:   55, want:       [3, 6], enabled:    false, isSled:     true, icon:       'box',
    crowd:      'promo', qPer:       0.5,
    cashPos:    V(8.9, 0, KIOSK.z), faceH:      0,
    stockSlot:  i =>
    {
        const j = i % 6;

        return V(KIOSK.x + ((j % 2) - 0.5) * 0.4, FY + 0.94 + Math.floor(i / 6) * 0.105, KIOSK.z + (Math.floor(j / 2) - 1) * 0.42);
    },
    slot:     i => V(lane(ROAD2_X, -1), 0, KIOSK.z - 0.4 - i * 2.5),
    spawn:    () => V(lane(ROAD2_X, -1), 0, -48),
    exit:     () => [V(lane(ROAD2_X, -1), 0, 48)],
    oncoming: [V(lane(ROAD2_X, 1), 0, 48), V(lane(ROAD2_X, 1), 0, -48)],
}, addStock(24));
place(TAKEOUT, counterModel({ len: KIOSK.len, depth: 0.8, top: 0xF2B33D, x: KIOSK.x, z: KIOSK.z, ry: Math.PI / 2 }));
export const COUNTERS = [C1, SLED, TAKEOUT];

function open(counter: Counter)
{
    counter.enabled = true;
    counter.meshes.forEach(object =>
    {
        object.visible = true;
    });

    return counter.meshes;
}

export function repriceFish()
{
    C1.price = priced(FISH_PRICE.walk, boost('fillets'));
    SLED.price = priced(FISH_PRICE.sled, boost('fillets'));
}

export function openSled()
{
    gapLogs.forEach(object =>
    {
        object.visible = false;
    });

    return open(SLED);
}

export function openTakeout()
{
    if (shut)
    {
        shut.visible = false;
        shut = null;
    }

    return open(TAKEOUT);
}

// The old sled window, stood shut in stage 2 till the takeout kiosk opens (null once it's down, or if never built).
let shut: Object3D | null = null;

export function shutSledWindow()
{
    const stall = SLED.meshes[0];

    if (!stall.visible || shut)
    {
        return null;
    }

    const { tex } = canvasTex(320, 150, (context, width2, height2) =>
    {
        context.fillStyle = '#C0392B';
        rr({ context, x: 4, y: 4, width: width2 - 8, height: height2 - 8, radius: 18 });
        context.fill();
        context.strokeStyle = '#F2C14E';
        context.lineWidth = 6;
        rr({ context, x: 12, y: 12, width: width2 - 24, height: height2 - 24, radius: 12 });
        context.stroke();
        context.fillStyle = '#FFF4E6';
        context.beginPath();
        context.arc(62, height2 / 2, 38, 0, Math.PI * 2);
        context.fill();
        drawIcon({ context, icon: '🥡', x: 62, y: height2 / 2, size: 54 });

        // the two lines, each shrunk to fit beside the badge
        const line = ({ text, y, size, colour }: { text: string; y: number; size: number; colour: string }) =>
        {
            context.font = `800 ${size}px ${FONT}`;
            const factor = Math.min(1, 186 / context.measureText(text).width);
            context.save();
            context.translate(206, y);
            context.scale(factor, factor);
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.fillStyle = colour;
            context.fillText(text, 0, 0);
            context.restore();
        };

        line({ text: 'Sushi takeout', y: 58, size: 40, colour: '#FFF4E6' });
        line({ text: 'Coming soon', y: 102, size: 36, colour: '#F2C14E' });
    });
    // a board on two legs, stood on the counter and turned to the camera (the window's turned a quarter, to the road)
    const sign = new Group();
    sign.position.y = 0.94;
    sign.rotation.y = SIGN_TURN - stall.rotation.y;
    // (lit by itself, as the restaurant's signs are, so it reads in the restaurant's shade)
    const board = new Mesh(new PlaneGeometry(1.6, 0.75), new MeshBasicMaterial({ map: tex }));
    board.position.y = 0.6;
    const back = mesh({ geo: new BoxGeometry(1.66, 0.81, 0.04), material: 0x7A1F17, x: 0, y: 0.6, z: -0.025, cast: true });
    sign.add(board, back);

    for (const x of [-0.5, 0.5])
    {
        sign.add(mesh({ geo: new BoxGeometry(0.05, 0.25, 0.05), material: 0x5A3A22, x, y: 0.12, z: -0.03, cast: true }));
    }

    stall.add(sign);
    shut = stall;

    return sign;
}

const SIGN_TURN                  = Math.atan2(5, 12);
export const leaving: Customer[] = [];

function newCustomer(counter: Counter, at: Vector3, want: number)
{
    const isSled = counter.isSled;
    const group  = isSled ? makeSled(pick(PARKAS), pick(PARKAS), crowd()) : new Person(pick(PARKAS), 'parka', crowd());
    group.position.copy(at);
    scene.add(group);
    const bt = canvasTex(128, 128, (context, width2, height2) => drawBubble({ context, width: width2, height: height2, count: want, left: 1, icon: counter.icon }));
    const sp = new Sprite(new SpriteMaterial({ map: bt.tex, depthTest: false }));
    sp.scale.set(0.8, 0.8, 1);
    sp.position.set(0, isSled ? 2.0 : 1.75, 0);
    sp.renderOrder = 5;
    sp.visible = false;
    group.add(sp);
    const mood = newMoodSprite(isSled ? 1.75 : 1.55);
    group.add(mood);
    const customer: Customer = {
        g:       group, want, got:     0, h:       isSled ? counter.faceH : -Math.PI / 2, speed:   isSled ? 5 : 2.4, isSled,
        moving:  false, arrived: false, queued:  false, wait:    0, payT:    0, bubble:  sp, bt, drawn:   -1, mood, path:    [], held:    0, stopped: false,
        out:     null,
        hands:   new Holder(isSled
        // on the seat behind the driver, whichever way the sled is facing
            ? i =>
            {
                const point = group.position;
                const j     = i % 2;

                return V(point.x + (j - 0.5) * 0.36, 0.66 + Math.floor(i / 2) * 0.105, point.z - Math.cos(customer.h) * 0.52);
            }
            : i => carrySlot(customer.g, customer.h, i), addStock(12)),
    };

    return customer;
}

export function spawnCustomer(counter: Counter)
{
    counter.queue.push(newCustomer(counter, counter.spawn(), randi(counter.want[0], counter.want[1])));
}

// Now and then, a driver on the far lane going the other way: they drive on by without stopping at the counter.
export function passBy(counter: Counter, dt: number)
{
    if (!counter.oncoming || (counter.passT -= dt) > 0)
    {
        return;
    }

    counter.passT = rand(6, 16);
    const [from, to] = counter.oncoming;
    const customer   = newCustomer(counter, from, 0);
    customer.h = Math.atan2(to.x - from.x, to.z - from.z);
    customer.path = [to.clone()];
    leaving.push(customer);
}

// Redraws the order bubble when the count or the patience ring has changed.
export function showOrder(counter: Counter, customer: Customer, left: number)
{
    const key = (customer.want - customer.got) * 100 + patienceStep(left);

    if (key === customer.drawn)
    {
        return;
    }

    customer.drawn = key;
    drawBubble({ context: customer.bt.ctx, width: 128, height: 128, count: customer.want - customer.got, left, icon: counter.icon });
    customer.bt.tex.needsUpdate = true;
}

export function pay(counter: Counter, customer: Customer)
{
    const from = customer.g.position.clone();
    from.y = 1;
    // (in stage 3, the kiosk's takings are Mr. Fugu's rent, all or most of them)
    const values = toTill(customer.hands.all().map(mesh2 => cargoOf(mesh2).value ?? counter.price));
    values.forEach((value2, i) =>
    {
        const second = newBill(value2);
        second.position.copy(from);

        if (counter.cash.hasRoom())
        {
            counter.cash.receive({ mesh: second, dur: 0.35 + i * 0.04, arc: 1.0 });
        }
        else
        {
            // Cash stack is full: fold the value into the top bill instead.
            const top = counter.cash.items[counter.cash.items.length - 1];

            if (top)
            {
                addBillValue(top, value2);
            }
            else
            {
                counter.cash.receive({ mesh: second, dur: 0.35, arc: 1.0 });
            }
        }
    });

    if (values.length)
    {
        popText('+' + money(values.reduce((total, value2) => total + value2, 0)), counter.cashPos);
        till(counter.cashPos);
        glint(V(counter.cashPos.x, FY + 0.5, counter.cashPos.z));
    }
}

export function depart(counter: Counter, customer: Customer, stars?: number)
{
    if (stars !== undefined)
    {
        frontReview(stars);
        popStars(stars, customer.g.position);
        review(stars, customer.g.position);
    }

    customer.bubble.visible = false;
    customer.mood.visible = false;
    customer.path = counter.exit();
    leaving.push(customer);
}

export const AHEAD = 4.2;
const LANE         = 0.85;

export function ahead({ customer, tgt, point, reach }: { customer: Customer; tgt: XZ; point: XZ; reach: number })
{
    const position2 = customer.g.position;
    const dx        = tgt.x - position2.x;
    const dz        = tgt.z - position2.z;
    const distance  = Math.hypot(dx, dz);
    const ox        = point.x - position2.x;
    const oz        = point.z - position2.z;
    const along     = (ox * dx + oz * dz) / distance;

    return along > AHEAD_ALONG_THRESHOLD && along < reach && Math.abs(ox * dz - oz * dx) / distance < LANE;
}

export const drivers = () => leaving.concat(...COUNTERS.map(counter => counter.queue)).filter(customer => customer.isSled);
export const BOOP_AT = 8;

export function onSled(customer: Customer, x: number, z: number)
{
    const point = customer.g.position;
    const cs    = Math.cos(customer.h);
    const sn    = Math.sin(customer.h);

    return V(point.x + x * cs + z * sn, 0, point.z - x * sn + z * cs);
}

export const SEAT_Y = 0.28;
export const SEAT_Z = 0.1;

export function standAt(customer: Customer, out2: Out, y = groundY({ point: out2.w.g.position }) - customer.g.position.y)
{
    const point = customer.g.position;
    const at    = out2.w.g.position;
    const dx    = at.x - point.x;
    const dz    = at.z - point.z;
    const cs    = Math.cos(customer.h);
    const sn    = Math.sin(customer.h);
    out2.d.position.set(dx * cs - dz * sn, y, dx * sn + dz * cs);
    out2.d.rotation.y = out2.w.h - customer.h;
    customer.mood.position.set(out2.d.position.x, out2.d.position.y + 1.55 * out2.d.style.height, out2.d.position.z);
    customer.mood.visible = true;
    customer.mood.material = moodMat('angry');
}

export function hopOut(customer: Customer, out2: Out, factor: number)
{
    out2.w.g.position.lerpVectors(onSled(customer, 0, SEAT_Z), out2.door, factor);
    out2.d.scale.setScalar((0.85 + 0.15 * factor) * out2.d.style.height);
    const ground = groundY({ point: out2.door }) - customer.g.position.y;
    standAt(customer, out2, SEAT_Y + (ground - SEAT_Y) * factor + Math.sin(Math.PI * factor) * 0.25);
}
