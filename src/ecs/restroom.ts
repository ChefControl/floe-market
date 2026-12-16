// The stall on the yacht, where a player who's lost at the games can go and cry it out.
import type { Casino } from './casino';
import { blend, easeInOut, easeOut, within } from './ease';
import { SHIP, UPPER } from './floorPlan';
import type { Spot } from './marketPlan';
import type { Obstacles } from './obstacles';
import { turnBetween, type Player } from './player';
import { CRY_PAD, DOOR_Z, isByTheStall, SIT, STALL } from './yachtPlan';

// Seconds in: through the door, sat down, the door shut, all cried out, up again, out, and the door shut behind them.
export const CRY = { turned: 0.25, inside: 1.5, sat: 1.9, shut: 2.1, sobbed: 8.7, up: 9.1, out: 10.3, done: 10.7 };

const TURN       = 10;
const TURN_ROUND = 12;
const TURN_WALK  = 14;
const TOO_SHORT  = 0.01;

const TO_STALL = Math.PI / 2;
const TO_DOOR  = -Math.PI / 2;

const DOORSTEP = { x: STALL.x0 - 0.3, z: DOOR_Z };
const DOORWAY  = { x: STALL.x0 + 0.3, z: DOOR_Z };
const IN_FRONT = { x: SIT.x - 0.3, z: SIT.z };
const WAY_OUT  = [IN_FRONT, DOORWAY, DOORSTEP, CRY_PAD];

export interface RestroomWatch {
    // Whether the stall's card may be open: the player can shut it, till they step off the pad.
    card?:    (wanted: boolean) => boolean;
    started?: () => void;
}

export interface Restroom {
    isOpen:    boolean;
    isCrying:  boolean;
    isLeaving: boolean;
    t:         number;
    // What they're crying about.
    lost:      number;
    wayIn:     Spot[];
    watch:     RestroomWatch;
}

export const newRestroom = (): Restroom => ({ isOpen: false, isCrying: false, isLeaving: false, t: 0, lost: 0, wayIn: [], watch: {} });

export interface Yacht {
    casino:    Casino;
    obstacles: Obstacles;
}

export function runRestroom({ casino, obstacles }: Yacht, steer: () => Spot | null, dt: number)
{
    const { restroom, player } = casino;
    restroom.isOpen = restroom.isCrying || isCardOpen(casino);

    if (!restroom.isCrying)
    {
        return;
    }

    restroom.t = (restroom.isLeaving ? CRY.sobbed : restroom.t) + dt;
    // moving gets them up and out
    restroom.isLeaving = restroom.t > CRY.shut && restroom.t < CRY.sobbed && !!steer();
    moveCrier(player, restroom, dt);

    if (restroom.t >= CRY.done)
    {
        restroom.isCrying = false;
        player.holds.delete('cry');
        shutStall(obstacles);
    }
}

function isCardOpen({ restroom, champagne, places, player, roulette, blackjack, slots }: Casino)
{
    const isSeated = roulette.seat.taken || blackjack.seat.taken || slots.seat.taken || !!champagne.glass;
    const wanted   = isByTheStall(places, player) && !isSeated;

    return restroom.watch.card?.(wanted) ?? wanted;
}

export function shutStall(obstacles: Obstacles)
{
    const { x0, x1, z0, z1 } = STALL;
    obstacles.boxes.restroom = [{ x: SHIP.x + (x0 + x1) / 2, z: SHIP.z + (z0 + z1) / 2, hx: (x1 - x0) / 2 + 0.3, hz: (z1 - z0) / 2 + 0.3 }];
}

// ---------- in, down on the lid, and out again ----------
function moveCrier(player: Player, { t: time, wayIn }: Restroom, dt: number)
{
    player.moving = false;

    if (time < CRY.turned)
    {
        turn(player, TO_STALL, dt * TURN);
    }
    else if (time < CRY.inside)
    {
        walk(player, { path: wayIn, share: easeInOut(within(time, CRY.turned, CRY.inside)) }, dt);
    }
    else if (time < CRY.sobbed)
    {
        // turned round to face the door, sitting down
        turn(player, TO_DOOR, dt * TURN_ROUND);
        sit(player, within(time, CRY.inside, CRY.sat));
    }
    else if (time < CRY.up)
    {
        getUp(player, within(time, CRY.sobbed, CRY.up));
    }
    else if (time < CRY.out)
    {
        walk(player, { path: WAY_OUT, share: easeInOut(within(time, CRY.up, CRY.out)) }, dt);
    }
    else
    {
        stand(player, CRY_PAD);
    }
}

function turn(player: Player, heading: number, share: number)
{
    player.h += turnBetween(player.h, heading) * Math.min(1, share);
}

function stand(player: Player, { x, z }: Spot)
{
    Object.assign(player, { x: SHIP.x + x, y: UPPER, z: SHIP.z + z });
}

function sit(player: Player, share: number)
{
    stand(player, { x: blend(IN_FRONT.x, SIT.x, easeOut(share)), z: SIT.z });
    player.y = UPPER + SIT.rise * easeInOut(share);
}

function getUp(player: Player, share: number)
{
    stand(player, { x: blend(SIT.x, IN_FRONT.x, easeOut(share)), z: SIT.z });
    player.y = UPPER + SIT.rise * easeInOut(1 - share);
}

function walk(player: Player, { path, share }: { path: Spot[]; share: number }, dt: number)
{
    let left = share * lengthOf(path);
    let i    = 1;

    while (i < path.length - 1 && left > between(path[i - 1], path[i]))
    {
        left -= between(path[i - 1], path[i]);
        i++;
    }

    const from   = path[i - 1];
    const to     = path[i];
    const length = between(from, to);
    const part   = Math.min(1, left / (length || 1));
    stand(player, { x: blend(from.x, to.x, part), z: blend(from.z, to.z, part) });
    player.moving = true;

    if (length > TOO_SHORT)
    {
        turn(player, Math.atan2(to.x - from.x, to.z - from.z), dt * TURN_WALK);
    }
}

const between = (from: Spot, to: Spot) => Math.hypot(to.x - from.x, to.z - from.z);

function lengthOf(path: Spot[])
{
    let length = 0;

    for (let i = 1; i < path.length; i++)
    {
        length += between(path[i - 1], path[i]);
    }

    return length;
}

// ---------- what the player does ----------
export function startCry({ casino, obstacles }: Yacht)
{
    const { restroom, player, account: { losses } } = casino;

    if (restroom.isCrying || !restroom.isOpen || losses.down <= 0)
    {
        return;
    }

    const pad = { x: player.x - SHIP.x, z: player.z - SHIP.z };
    Object.assign(restroom, { isCrying: true, isLeaving: false, t: 0, lost: losses.down, wayIn: [pad, DOORSTEP, DOORWAY, IN_FRONT] });
    losses.down = 0;
    player.holds.add('cry');
    player.moving = false;
    obstacles.boxes.restroom = [];
    restroom.watch.started?.();
}
