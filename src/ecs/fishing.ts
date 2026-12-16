// The fish in the sea, catching them, and the block where each is cut into three fillets.
import type { Entity, World } from '../vendor/koota/index';
import { boostOf, type Mods } from './economy';
import { roomIn, tossIn, type Toss } from './goods';
import { between, type Luck } from './luck';
import { HARPOON, NET, PAD, type Spot } from './marketPlan';
import type { Player } from './player';

const FISH = 16;

const WATERS     = { x0: -15, x1: 6, z0: -16, z1: -7.6 };
const FAR_WATERS = { ...WATERS, z1: -12 };

// How far a line reaches for a fish.
const CAST_REACH = 11;

// Seconds for a line to get to the fish, and for the fish to fly to the block.
export const REACH  = 0.22;
export const FLIGHT = 0.6;

// Where along the fish the cleaver comes down. Each cut makes a fillet.
export const CUTS = [-0.32, 0.02, 0.36];

const FILLETS  = CUTS.length;
const CHOPPING = 0.42;

// How much of each cut goes by before the blade is through.
const THROUGH = 0.5;

const OFF_BLOCK: Toss = { duration: 0.32, height: 1.1 };

const ROD_REST = 0.7;

export type CatchSource = 'player' | 'turret' | 'net';

export interface Fish extends Spot {
    state: 'swim' | 'hooked' | 'gone';
    h:     number;
    speed: number;
    // Seconds until another one swims up, while it's gone.
    back:  number;
}

// A fish on its way to the block.
export interface Catch {
    fish: Fish;
    by:   CatchSource;
    t:    number;
}

interface Block {
    queue:   Fish[];
    fish:    Fish | null;
    t:       number;
    cuts:    number;
    // The cut the cleaver's making, and how far through it is, from 0 to 1.
    cutting: number;
    through: number;
}

export interface Harpoon {
    // Seconds until it fires.
    t:    number;
    // The one it'll go for, if there's room for it.
    next: Fish | null;
}

// What a view is told as it happens, because sounds and splashes come from the same luck.
export interface FishingWatch {
    caught?:   (hooked: Catch) => void;
    fired?:    (fish: Fish, next: number) => void;
    chopping?: (fish: Fish) => void;
    cut?:      (cut: number, fillet: Entity) => void;
    chopped?:  (fish: Fish) => void;
}

export interface Fishing {
    world:   World;
    luck:    Luck;
    mods:    Mods;
    pile:    Entity;
    time:    number;
    fish:    Fish[];
    hooks:   Catch[];
    block:   Block;
    // Seconds until the player can cast again.
    rodRest: number;
    harpoon: Harpoon | null;
    net:     { t: number } | null;
    watch:   FishingWatch;
}

export function startFishing(around: Pick<Fishing, 'world' | 'luck' | 'mods' | 'pile'>): Fishing
{
    return {
        ...around, time:    0, fish:    Array.from({ length: FISH }, () => newFish(around.luck)), hooks:   [],
        block:   { queue: [], fish: null, t: 0, cuts: 0, cutting: 0, through: 0 }, rodRest: 0, harpoon: null, net:     null, watch:   {},
    };
}

function newFish(luck: Luck): Fish
{
    const fish: Fish = { x: 0, z: 0, state: 'swim', h: 0, speed: between(luck, 0.7, 1.3), back: 0 };
    swimUp(fish, WATERS, luck);

    return fish;
}

function swimUp(fish: Fish, { x0, x1, z0, z1 }: typeof WATERS, luck: Luck)
{
    fish.x = between(luck, x0, x1);
    fish.z = between(luck, z0, z1);
    fish.h = between(luck, 0, Math.PI * 2);
    fish.state = 'swim';
}

export function setUpHarpoon(fishing: Fishing)
{
    fishing.harpoon = { t: 1, next: null };
}

export function setUpNet(fishing: Fishing)
{
    fishing.net = { t: 0.5 };
}

export const filletsComing = ({ hooks, block }: Fishing) => (hooks.length + block.queue.length + (block.fish ? 1 : 0)) * FILLETS;

export const pileTakesAFish = (fishing: Fishing) => roomIn(fishing.pile) >= filletsComing(fishing) + FILLETS;

// ---------- swimming ----------
export function moveFish(fishing: Fishing, dt: number)
{
    for (const fish of fishing.fish)
    {
        if (fish.state === 'swim')
        {
            swim(fish, fishing.time, dt);
        }
        else if (fish.state === 'gone')
        {
            fish.back -= dt;

            if (fish.back <= 0)
            {
                swimUp(fish, FAR_WATERS, fishing.luck);
            }
        }
    }
}

function swim(fish: Fish, time: number, dt: number)
{
    fish.h += Math.sin(time * 0.7 + fish.speed * 10) * dt * 0.9;

    if (!isInWaters(fish))
    {
        const middle = Math.atan2((WATERS.z0 + WATERS.z1) / 2 - fish.z, (WATERS.x0 + WATERS.x1) / 2 - fish.x);
        fish.h += Math.sin(middle - fish.h) * dt * 3;
    }

    fish.x += Math.cos(fish.h) * fish.speed * dt;
    fish.z += Math.sin(fish.h) * fish.speed * dt;
}

const isInWaters = ({ x, z }: Spot) => x >= WATERS.x0 && x <= WATERS.x1 && z >= WATERS.z0 && z <= WATERS.z1;

// ---------- catching ----------
export function nearestFish({ fish }: Fishing, from: Spot)
{
    let nearest: Fish | null = null;
    let distance             = Infinity;

    for (const each of fish)
    {
        const away = (each.x - from.x) ** 2 + (each.z - from.z) ** 2;

        if (each.state === 'swim' && away < distance)
        {
            nearest = each;
            distance = away;
        }
    }

    return distance <= CAST_REACH ** 2 ? nearest : null;
}

export const fishWithinReach = (fishing: Fishing, from: Spot) => (pileTakesAFish(fishing) ? nearestFish(fishing, from) : null);

export function castLine(fishing: Fishing, from: Spot, by: CatchSource)
{
    const fish = fishWithinReach(fishing, from);

    if (fish)
    {
        const hooked: Catch = { fish, by, t: 0 };
        fish.state = 'hooked';
        fishing.hooks.push(hooked);
        fishing.watch.caught?.(hooked);
    }

    return fish;
}

export function fishFromPad(fishing: Fishing, player: Player, dt: number)
{
    fishing.rodRest -= dt;

    if (fishing.rodRest > 0 || !isOnPad(player))
    {
        return;
    }

    const fish = castLine(fishing, player, 'player');

    if (fish)
    {
        fishing.rodRest = ROD_REST / boostOf(fishing.mods, 'training');
        player.h = Math.atan2(fish.x - player.x, fish.z - player.z);
    }
}

export const isOnPad = ({ x, z }: Spot) => (x - PAD.x) ** 2 + (z - PAD.z) ** 2 < PAD.r * PAD.r;

// The last one hooked first, so two that land together keep their order on the block.
export function reelIn({ hooks, block }: Fishing, dt: number)
{
    for (let i = hooks.length - 1; i >= 0; i--)
    {
        const hooked = hooks[i];
        hooked.t += dt;

        if (flownBy(hooked) >= 1)
        {
            hooks.splice(i, 1);
            block.queue.push(hooked.fish);
        }
    }
}

// How far it has flown to the block: under 0 while the line's still on its way out.
export const flownBy = ({ by, t: seconds }: Catch) => (seconds - (by === 'net' ? 0 : REACH)) / FLIGHT;

// ---------- the harpoon and the net ----------
export function workMachines(fishing: Fishing, dt: number)
{
    const { harpoon, net } = fishing;

    if (harpoon)
    {
        workHarpoon(fishing, harpoon, dt);
    }

    if (net)
    {
        workNet(fishing, net, dt);
    }
}

function workHarpoon(fishing: Fishing, harpoon: Harpoon, dt: number)
{
    harpoon.t -= dt;

    if (harpoon.t <= 0)
    {
        const fish = castLine(fishing, HARPOON, 'turret');
        harpoon.t = (fish ? 2 : 0.5) / boostOf(fishing.mods, 'training');

        if (fish)
        {
            fishing.watch.fired?.(fish, harpoon.t);
        }
    }

    harpoon.next = fishWithinReach(fishing, HARPOON);
}

function workNet(fishing: Fishing, net: { t: number }, dt: number)
{
    net.t -= dt;

    if (net.t <= 0)
    {
        const fish = castLine(fishing, NET, 'net');
        net.t = (fish ? 0.75 : 0.4) / boostOf(fishing.mods, 'training');
    }
}

// ---------- the chopping block ----------
export function chopFish(fishing: Fishing, dt: number)
{
    const { block, mods } = fishing;
    putNextOnBlock(fishing);

    if (!block.fish)
    {
        return;
    }

    const each = CHOPPING / boostOf(mods, 'training') / FILLETS;
    block.t += dt;
    block.cutting = Math.min(FILLETS - 1, Math.floor(block.t / each));
    block.through = Math.min(1, (block.t - block.cutting * each) / each);

    if (block.cuts <= block.cutting && block.through >= THROUGH)
    {
        cutFillet(fishing);
    }

    if (block.cuts === FILLETS && block.t >= each * FILLETS)
    {
        clearBlock(fishing, block.fish);
    }
}

function putNextOnBlock({ block, watch }: Fishing)
{
    const next = block.fish ? undefined : block.queue.shift();

    if (next)
    {
        block.fish = next;
        block.t = 0;
        block.cuts = 0;
        watch.chopping?.(next);
    }
}

function cutFillet({ world, pile, block, watch }: Fishing)
{
    const fillet = tossIn({ world, stock: pile, cargo: { kind: 'fish' }, toss: OFF_BLOCK });
    block.cuts++;
    watch.cut?.(block.cutting, fillet);
}

function clearBlock({ block, luck, watch }: Fishing, fish: Fish)
{
    fish.state = 'gone';
    fish.back = between(luck, 1, 3);
    block.fish = null;
    watch.chopped?.(fish);
}
