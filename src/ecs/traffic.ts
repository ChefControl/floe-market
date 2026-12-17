// Drivers on the road: they stop behind the player or another driver, honk, and in the end get out and shove.
import type { Customer, Trade } from './customers';
import { ROAD1_X, ROAD2_X, ROAD_HALF, type Spot } from './marketPlan';
import { hopTo, type Player } from './player';
import { updWalk, type Stride } from './walk';

const CLOSE_ENOUGH = 0.06;

// How far ahead they look for the player, and for the driver in front.
const SEES_PLAYER = 4.2;
const SEES_DRIVER = 2.8;
const BESIDE      = 0.3;
const HALF_LANE   = 0.85;

const FIRST_HONK  = 0.6;
const FIRST_BLAST = 2.5;
const BLAST_EVERY = 2.2;
const GETS_OUT    = 8;

const DRIVER_WALKS = 3;
const HOP_SECONDS  = 0.3;
const SHOVE_ENDS   = 0.55;
const ARMS_LENGTH  = 0.55;

// When the arms that went back come out, and the player goes flying.
export const SHOVE_AT = 0.2;

// Where the driver sits, and where they step out to, from the middle of the sled.
export const SEAT_Z = 0.1;
const DOOR_X        = 0.85;

// A driver out of their sled, on their way to shove the player off the road, or back.
export interface GettingOut extends Stride, Spot {
    step:  'out' | 'walk' | 'shove' | 'back' | 'in';
    // Seconds into this step.
    t:     number;
    door:  Spot;
    roadX: number;
}

// Takes a customer towards `to`, on foot or by sled. True once they're there.
export function updDrive(trade: Trade, customer: Customer, to: Spot, dt: number)
{
    if (customer.out)
    {
        updShove(trade, customer, customer.out, dt);
        customer.stopped = true;
        customer.moving = false;

        return false;
    }

    const { player, places } = trade;
    const going              = customer.drives && Math.hypot(to.x - customer.x, to.z - customer.z) > CLOSE_ENOUGH;
    // (not the player down in the cellar, under the road)
    const byPlayer = going && !places.level.down && isAhead({ customer, to, point: player, reach: SEES_PLAYER });
    customer.stopped = byPlayer || (going && isBehindStopped(trade, customer, to));

    if (byPlayer)
    {
        loseTemper(trade, customer, dt);
    }
    else
    {
        customer.held = 0;
    }

    if (customer.stopped)
    {
        customer.moving = false;

        return false;
    }

    return updWalk(customer, customer, to, dt);
}

function isAhead({ customer, to, point, reach }: { customer: Customer; to: Spot; point: Spot; reach: number })
{
    const dx       = to.x - customer.x;
    const dz       = to.z - customer.z;
    const distance = Math.hypot(dx, dz);
    const ox       = point.x - customer.x;
    const oz       = point.z - customer.z;
    const along    = (ox * dx + oz * dz) / distance;

    return along > BESIDE && along < reach && Math.abs(ox * dz - oz * dx) / distance < HALF_LANE;
}

function isBehindStopped({ leaving, counters }: Trade, customer: Customer, to: Spot)
{
    const inTheWay = (other: Customer) => other !== customer && other.drives && other.stopped && isAhead({ customer, to, point: other, reach: SEES_DRIVER });

    return leaving.some(inTheWay) || Object.values(counters).some(({ queue }) => queue.some(inTheWay));
}

// A honk, then long angry blasts, then out of the sled.
function loseTemper(trade: Trade, customer: Customer, dt: number)
{
    const was = customer.held;
    customer.held += dt;

    if (was < FIRST_HONK && customer.held >= FIRST_HONK)
    {
        trade.watch.honked?.(customer);
    }

    if (blastsBy(customer.held) > blastsBy(was))
    {
        trade.watch.blasted?.(customer);
    }

    if (customer.held >= GETS_OUT && !trade.shoving)
    {
        trade.shoving = customer;
        customer.out = outOfSled(customer, trade.player);
    }
}

const blastsBy = (seconds: number) => (seconds < FIRST_BLAST ? 0 : 1 + Math.floor((seconds - FIRST_BLAST) / BLAST_EVERY));

// Out on the side the player is on.
function outOfSled(customer: Customer, player: Spot): GettingOut
{
    const across = (player.x - customer.x) * Math.cos(customer.h) - (player.z - customer.z) * Math.sin(customer.h);
    const side   = across < 0 ? -1 : 1;
    const roadX  = Math.abs(customer.x - ROAD1_X) < Math.abs(customer.x - ROAD2_X) ? ROAD1_X : ROAD2_X;

    return { ...onSled(customer, 0, SEAT_Z), h: customer.h, speed: DRIVER_WALKS, moving: false, step: 'out', t: 0, door: onSled(customer, side * DOOR_X, SEAT_Z), roadX };
}

// A point on their sled, whichever way it faces.
export function onSled(customer: Customer, x: number, z: number): Spot
{
    const cosine = Math.cos(customer.h);
    const sine   = Math.sin(customer.h);

    return { x: customer.x + x * cosine + z * sine, z: customer.z - x * sine + z * cosine };
}

function updShove(trade: Trade, customer: Customer, out: GettingOut, dt: number)
{
    out.t += dt;

    switch (out.step)
    {
        case 'out':
            stepOut(customer, out);
            goOnAfter(HOP_SECONDS, out, 'walk');
            break;
        case 'walk':
            walkUpTo(trade.player, out, dt);
            break;
        case 'shove':
            shove(trade, out, dt);
            goOnAfter(SHOVE_ENDS, out, 'back');
            break;
        case 'back':
            walkBack(out, dt);
            break;
        case 'in':
            stepOut(customer, out);
            sitDown(trade, customer, out);
            break;
    }
}

function goOnAfter(seconds: number, out: GettingOut, step: GettingOut['step'])
{
    if (out.t >= seconds)
    {
        startStep(out, step);
    }
}

function startStep(out: GettingOut, step: GettingOut['step'])
{
    out.step = step;
    out.t = 0;
}

function walkBack(out: GettingOut, dt: number)
{
    if (updWalk(out, out, out.door, dt))
    {
        startStep(out, 'in');
    }
}

// How far they are between their seat and the road: 0 in the seat, 1 out.
export const howFarOut = ({ step, t }: GettingOut) =>
{
    if (step === 'out')
    {
        return Math.min(1, t / HOP_SECONDS);
    }

    return step === 'in' ? Math.max(0, 1 - t / HOP_SECONDS) : 1;
};

function stepOut(customer: Customer, out: GettingOut)
{
    const far  = howFarOut(out);
    const seat = onSled(customer, 0, SEAT_Z);
    out.x = seat.x + (out.door.x - seat.x) * far;
    out.z = seat.z + (out.door.z - seat.z) * far;
}

function walkUpTo(player: Player, out: GettingOut, dt: number)
{
    // off the road already, or on their way off it
    if (Math.abs(player.x - out.roadX) > ROAD_HALF + 0.2 || player.hop)
    {
        out.step = 'back';

        return;
    }

    const distance = Math.max(0.01, Math.hypot(player.x - out.x, player.z - out.z));
    const reach    = ARMS_LENGTH / distance;
    const near     = updWalk(out, out, { x: player.x + (out.x - player.x) * reach, z: player.z + (out.z - player.z) * reach }, dt);

    if (near)
    {
        out.h = Math.atan2(player.x - out.x, player.z - out.z);
        startStep(out, 'shove');
    }
}

function shove({ player, watch }: Trade, out: GettingOut, dt: number)
{
    if (out.t < SHOVE_AT || out.t - dt >= SHOVE_AT)
    {
        return;
    }

    const side = Math.sign(player.x - out.roadX) || Math.sign(player.x - out.x) || -1;
    player.h = Math.atan2(out.x - player.x, out.z - player.z);
    hopTo(player, { x: out.roadX + side * (ROAD_HALF + 0.5), z: player.z });
    watch.shoved?.(player);
}

function sitDown(trade: Trade, customer: Customer, out: GettingOut)
{
    if (out.t >= HOP_SECONDS)
    {
        customer.out = null;
        customer.held = 0;
        trade.shoving = null;
    }
}
