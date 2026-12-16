import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Vector3 } from 'three';
import type { Counter as Trading } from './ecs/customers';
import { type OrderIcon } from './bubble';
import { decal, drawPad } from './decals';
import { COUNTER_DROP, SLED_DROP } from './ecs/marketPlan';
import { drawIcon } from './icons';
import { boost, priced } from './economy';
import { KIOSK } from './hall';
import { Holder, type Slot } from './holder';
import { detail, quietly } from './kit';
import { stall } from './props';
import { simulation } from './simulation';
import { canvasTex, FONT, mesh, rr, scene } from './render';
import { FY, V } from './util';
import { gapLogs } from './world';

interface CounterSpec {
    dropPos?:  Vector3;
    icon:      OrderIcon;
    stockSlot: Slot;
}

export interface Counter extends CounterSpec {
    // Who's queuing, and what decides who comes: src/ecs/customers.ts.
    trading: Trading;
    meshes:  Object3D[];
    stock:   Holder;
    cash:    Holder;

    cashPos:          Vector3;
    readonly enabled: boolean;
    price:            number;
}

const { counters } = simulation.trade;

function makeCounter(counterSpec: CounterSpec, trading: Trading): Counter
{
    const { stock, till } = trading;
    const { at }          = till;

    return {
        ...counterSpec, trading, meshes: [],
        stock:  new Holder(counterSpec.stockSlot, stock),
        cash:   new Holder(i =>
        {
            const j = i % 6;

            return V(at.x + ((j % 2) - 0.5) * 0.44, FY + 0.03 + Math.floor(i / 6) * 0.065, at.z + (Math.floor(j / 2) - 1) * 0.28);
        }, till.cash),
        cashPos: V(at.x, 0, at.z),

        get enabled()
        {
            return till.open;
        },

        get price()
        {
            return trading.price;
        },

        set price(price: number)
        {
            trading.price = price;
        },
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
    icon:      'fish',
    dropPos:   V(COUNTER_DROP.x, FY, COUNTER_DROP.z),
    stockSlot: i =>
    {
        const j = i % 6;

        return V(3 + ((j % 3) - 1) * 0.45, FY + 0.94 + Math.floor(i / 6) * 0.085, 7.95 + (Math.floor(j / 3) - 0.5) * 0.42);
    },
}, counters.counter);
place(C1, counterModel({ len: 2.2, depth: 0.9, top: 0x5FA8C8, x: 3, z: 7.95, ry: 0 }), dropPad(C1.dropPos!, '🐟'));
const WIN1 = { x: 7.95, z: -1 };

export const SLED = makeCounter({
    icon:      'fish',
    dropPos:   V(SLED_DROP.x, FY, SLED_DROP.z),
    stockSlot: i =>
    {
        const j = i % 6;

        return V(WIN1.x + ((j % 2) - 0.5) * 0.4, FY + 0.94 + Math.floor(i / 6) * 0.085, WIN1.z + (Math.floor(j / 2) - 1) * 0.42);
    },
}, counters.sled);
place(SLED, counterModel({ len: 2.2, depth: 0.9, top: 0xF2B33D, x: WIN1.x, z: WIN1.z, ry: Math.PI / 2 }), dropPad(SLED.dropPos!, '🚗'));

export const TAKEOUT = makeCounter({
    icon:      'box',
    stockSlot: i =>
    {
        const j = i % 6;

        return V(KIOSK.x + ((j % 2) - 0.5) * 0.4, FY + 0.94 + Math.floor(i / 6) * 0.105, KIOSK.z + (Math.floor(j / 2) - 1) * 0.42);
    },
}, counters.takeout);
place(TAKEOUT, counterModel({ len: KIOSK.len, depth: 0.8, top: 0xF2B33D, x: KIOSK.x, z: KIOSK.z, ry: Math.PI / 2 }));
export const COUNTERS = [C1, SLED, TAKEOUT];

function open(counter: Counter)
{
    counter.trading.till.open = true;
    counter.meshes.forEach(object =>
    {
        object.visible = true;
    });

    return counter.meshes;
}

export function repriceFish()
{
    C1.price = priced(C1.trading.plan.price, boost('fillets'));
    SLED.price = priced(SLED.trading.plan.price, boost('fillets'));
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

const SIGN_TURN = Math.atan2(5, 12);
