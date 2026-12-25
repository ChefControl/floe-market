import { BoxGeometry, Group, Object3D, Vector3 } from 'three';
import type { Counter as Trading } from './ecs/customers';
import { type OrderIcon } from './bubble';
import { decal, drawPad } from './decals';
import { standing } from './models/places';
import { marketStall, roadStall } from './dock/pieces';
import { COUNTER_DROP, FRONT_STALL, SLED_DROP } from './ecs/marketPlan';
import { KIOSK } from './hall';
import { Holder, type Slot } from './holder';
import { detail, quietly } from './kit';
import { stall } from './props';
import { simulation } from './simulation';
import { mesh, scene } from './render';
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
    readonly price:   number;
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

function stallAt({ stall, x, z, turn }: { stall: Object3D; x: number; z: number; turn: number })
{
    const group = quietly(() => new Group());
    group.position.set(x, FY, z);
    group.rotation.y = turn;
    group.add(stall);

    return group;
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
place(C1, stallAt({ stall: marketStall(), ...FRONT_STALL, turn: 0 }), dropPad(C1.dropPos!, '🐟'));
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
place(SLED, stallAt({ stall: roadStall(), x: WIN1.x, z: WIN1.z, turn: Math.PI / 2 }), dropPad(SLED.dropPos!, '🚗'));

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

function show({ meshes }: Counter)
{
    for (const object of meshes)
    {
        object.visible = true;
    }

    return meshes;
}

export function showSled()
{
    gapLogs.forEach(object =>
    {
        object.visible = false;
    });

    return show(SLED);
}

export function showTakeout()
{
    if (shut)
    {
        shut.visible = false;
        shut = null;
    }

    return show(TAKEOUT);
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

    // a board on two legs, stood on the counter and turned to the camera (the window's turned a quarter, to the road)
    const sign = new Group();
    sign.position.y = 0.94;
    sign.rotation.y = SIGN_TURN - stall.rotation.y;
    sign.add(standing('shutWindowBoard'));
    stall.add(sign);
    shut = stall;

    return sign;
}

const SIGN_TURN = Math.atan2(5, 12);
