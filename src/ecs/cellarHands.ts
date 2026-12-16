// What the player does with their hands down in the cellar, wherever they stand.
import { COUNTER_CAP, ING, LEDGE_CAP } from './cellarNumbers';
import { BAR_PAD, BIN_PADS, COUNTER_PAD, machineAt, machinePad, POT_PAD, type Ing, type Pad } from './cellarPlan';
import { inPot, type Cellar, type Place } from './cellar';
import { countDone, fillMachine, lineRoom, putOnLedge, serveBowl, takeReady, tendPot } from './cellarKitchen';
import { Cargo, lastIn, removeGoods, roomIn, stockOf, tossIn, totalOf, type CargoData, type Kind, type Toss } from './goods';
import { reach, restHands } from './hands';
import type { Spot } from './marketPlan';
import type { Entity } from '../vendor/koota/index';

const HANDLING      = 0.07;
const IN_REACH      = 1.6;
const PICK_UP: Toss = { duration: 0.22, height: 0.7 };

export const READY: Record<Ing, Kind> = { rice: 'rrice', fish: 'cfish', mush: 'mush' };
const DUMBWAITERS                     = ['rice', 'fish'] as const;

const gap    = (from: Spot, to: Spot) => (from.x - to.x) ** 2 + (from.z - to.z) ** 2;
const isOn   = (point: Spot, pad: Pad) => gap(point, pad) < pad.r * pad.r;
const isFull = ({ hands }: Cellar) => roomIn(hands.arms) <= 0;

export function workBelow(cellar: Cellar, dt: number)
{
    const { hands, player } = cellar;
    hands.wait.pick -= dt;
    hands.wait.drop -= dt;
    fetchRaw(cellar);
    const here    = machineHere(cellar, player);
    const mayPick = reach(hands, here !== null);

    if (here && mayPick)
    {
        emptyMachines(cellar, here);
    }

    if (here)
    {
        fillMachines(cellar, here);
    }

    if (isOn(player, POT_PAD))
    {
        stockLedge(cellar);
        tendPot(cellar, cellar.fight, dt);
    }

    takeBowls(cellar);
    serveBowls(cellar);
    restHands(hands, 'pick');
    restHands(hands, 'drop');
}

function pick({ hands, watch }: Cellar, cargo: CargoData, from: Place)
{
    const { world, arms, wait } = hands;
    wait.pick += HANDLING;
    const goods = tossIn({ world, stock: arms, cargo, toss: PICK_UP });
    watch.picked?.(goods, from);
}

function handIn({ hands, watch }: Cellar, kind: Kind, to: Place)
{
    const goods = lastIn(hands.arms, kind)!;
    watch.handedIn?.(goods, to);
    removeGoods(goods);
}

// ---------- the machines ----------

// The dumbwaiters' plates: rice or fish, only as much as the racks or the barrels have room for.
function fetchRaw(cellar: Cellar)
{
    const { fight, player, hands } = cellar;

    for (const ing of DUMBWAITERS)
    {
        if (reach(hands, isOn(player, BIN_PADS[ing])))
        {
            while (hands.wait.pick <= 0 && !isFull(cellar) && countCarried(hands.arms, ing) < lineRoom(fight, ing))
            {
                pick(cellar, { kind: ing }, { at: 'bin', ing });
            }
        }
    }
}

// With what's still flying into their arms.
export function countCarried(arms: Entity, kind: Kind)
{
    const { landed, inbound } = stockOf(arms);
    let count                 = 0;

    for (const goods of [...landed, ...inbound])
    {
        count += goods.get(Cargo)!.kind === kind ? 1 : 0;
    }

    return count;
}

interface Here { ing: Ing; i: number }

export function machineHere({ fight }: Cellar, point: Spot)
{
    let nearest: Here | null = null;
    let nearestGap           = Infinity;

    for (const ing of inPot(fight))
    {
        const { n: owned } = fight.lines[ing];

        for (let i = 0; i < owned; i++)
        {
            const pad = machinePad(ing, i, owned);

            if (isOn(point, pad) && gap(point, pad) < nearestGap)
            {
                nearestGap = gap(point, pad);
                nearest = { ing, i };
            }
        }
    }

    return nearest;
}

// A line's machines stand in a row, all within reach of its one pad. The mushroom beds each have their own.
function machinesNear({ fight, player }: Cellar, { ing }: Here)
{
    const { n: owned }   = fight.lines[ing];
    const near: number[] = [];

    for (let i = 0; i < owned; i++)
    {
        if (ing !== 'mush' || gap(player, machinePad(ing, i, owned)) < IN_REACH * IN_REACH)
        {
            near.push(i);
        }
    }

    return near.sort((first, second) => gap(player, machineAt(ing, first)) - gap(player, machineAt(ing, second)));
}

// With full arms, a ready one is swapped for a raw one.
function emptyMachines(cellar: Cellar, here: Here)
{
    const { fight, hands } = cellar;
    const { ing }          = here;

    for (const i of machinesNear(cellar, here))
    {
        const machine = fight.lines[ing].m[i];

        while (hands.wait.pick <= 0 && machine && countDone(ing, machine) > 0)
        {
            const swap = isFull(cellar);

            if (swap && (ing === 'mush' || !totalOf(hands.arms, ing)))
            {
                break;
            }

            takeReady(fight, ing, i);

            if (swap && fillMachine(fight, ing, i))
            {
                handIn(cellar, ing, { at: 'machine', ing, i });
            }

            pick(cellar, { kind: READY[ing] }, { at: 'machine', ing, i });
        }
    }
}

function fillMachines(cellar: Cellar, here: Here)
{
    const { fight, hands: { arms, wait } } = cellar;
    const { ing }                          = here;

    if (ing === 'mush')
    {
        return;
    }

    for (const i of machinesNear(cellar, here))
    {
        while (wait.drop <= 0 && totalOf(arms, ing) && fillMachine(fight, ing, i))
        {
            wait.drop += HANDLING;
            handIn(cellar, ing, { at: 'machine', ing, i });
        }
    }
}

function stockLedge(cellar: Cellar)
{
    const { fight, hands: { arms, wait } } = cellar;

    for (const ing of inPot(fight))
    {
        while (wait.drop <= 0 && totalOf(arms, READY[ing]) && putOnLedge(fight, ing))
        {
            wait.drop += HANDLING;
            handIn(cellar, READY[ing], { at: 'ledge', ing });
        }
    }
}

// ---------- the bowls ----------
function takeBowls(cellar: Cellar)
{
    const { fight, player, hands } = cellar;

    if (fight.slide || !reach(hands, isOn(player, COUNTER_PAD)))
    {
        return;
    }

    while (hands.wait.pick <= 0 && fight.counter.length && (!isFull(cellar) || throwSpare(cellar)))
    {
        pick(cellar, { kind: 'bowl', mush: fight.counter.shift()! }, { at: 'counter' });
    }
}

// Makes room for a bowl: a ready one the ledge has no place for goes in the bin.
function throwSpare({ fight, hands, watch }: Cellar)
{
    const spare = ING.find(ing => fight.pantry[ing] >= LEDGE_CAP && totalOf(hands.arms, READY[ing]) > 0);

    if (!spare)
    {
        return false;
    }

    const goods = lastIn(hands.arms, READY[spare])!;
    watch.thrownOut?.(goods);
    removeGoods(goods);

    return true;
}

// With both kinds in their arms, the first one's soup is served and the last bowl leaves their arms.
function serveBowls(cellar: Cellar)
{
    const { fight, player, hands: { arms, wait } } = cellar;

    if (!isOn(player, BAR_PAD))
    {
        return;
    }

    while (wait.drop <= 0)
    {
        const first = firstBowl(arms);

        if (!first || !serveBowl(cellar, !!first.mush))
        {
            break;
        }

        wait.drop += HANDLING;
        handIn(cellar, 'bowl', { at: 'bar', i: fight.stall.length - 1 });
    }
}

function firstBowl(arms: Entity)
{
    const bowl = stockOf(arms).landed.find(goods => goods.get(Cargo)!.kind === 'bowl');

    return bowl && bowl.get(Cargo)!;
}

// ---------- going up ----------

// What's in their arms stays in the cellar: bowls on the counter, ready ones on the ledge, and the rest is gone.
export function stowCarried({ fight, hands }: Cellar)
{
    for (const goods of stockOf(hands.arms).landed.slice())
    {
        const { kind, mush } = goods.get(Cargo)!;
        const ing            = ING.find(each => READY[each] === kind);

        if (kind === 'bowl' && fight.counter.length < COUNTER_CAP)
        {
            fight.counter.unshift(!!mush);
        }

        if (ing)
        {
            putOnLedge(fight, ing);
        }

        removeGoods(goods);
    }
}
