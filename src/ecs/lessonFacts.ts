// What the lessons go by: what's been done, what's in the player's arms, and where the next thing to do is.
import { canCook, machineKind, nextBoss } from './cellar';
import { countCarried, READY } from './cellarHands';
import { countDone, lineRoom } from './cellarKitchen';
import { PER_BATCH } from './cellarNumbers';
import { BAR_PAD, BIN_PADS, COUNTER_PAD, machinePad, POT_PAD } from './cellarPlan';
import { MODS, nextCost } from './economy';
import type { Fight } from './fightRecord';
import { CELLAR_STAGE, CELLAR_Y, FY } from './floorPlan';
import { forecastNight } from './forecast';
import { MARKET_SQUARE, type Spot } from './marketPlan';
import type { Parts } from './parts';
import { toBeat } from './rush';
import { SHOP_HALF } from './shopPlan';
import { isLocked, isModOffered, type Upgrade } from './upgrades';

// A place to point at: how high its floor is, and how big a ring to draw.
export interface Target extends Spot { y: number; r: number }

// Something to save up for.
export interface Goal { icon: string; name: string; need: number; spot: Target }

export const up   = ({ x, z }: Spot, radius: number): Target => ({ x, y: FY, z, r: radius });
export const down = ({ x, z, r: own = 0 }: Spot & { r?: number }, radius = own): Target => ({ x, y: CELLAR_Y, z, r: radius });

// ---------- the market ----------
export const hasPlayed = ({ places, upgrades, mods }: Parts) => places.stage.n > 1 || upgrades.all.some(({ paid }) => paid > 0) || hasLevel({ mods });
export const hasLevel  = ({ mods }: Pick<Parts, 'mods'>) => MODS.some(({ id }) => mods[id] > 0);
export const upgradeBy = ({ upgrades }: Parts, id: string) => upgrades.all.find(upgrade => upgrade.id === id)!;
export const lockedNow = ({ upgrades }: Parts) => [...upgrades.known ?? []].find(isLocked) ?? null;

export function cheapest({ upgrades }: Parts)
{
    let best: Upgrade | null = null;

    for (const upgrade of upgrades.known ?? [])
    {
        if (!upgrade.always && !upgrade.done && !isLocked(upgrade) && (!best || upgrade.cost < best.cost))
        {
            best = upgrade;
        }
    }

    return best;
}

export const goalFor = (upgrade: Upgrade | null): Goal | null =>
    (upgrade && !upgrade.done ? { icon: upgrade.icon, name: upgrade.name, need: upgrade.cost - upgrade.paid, spot: { x: upgrade.x, y: upgrade.y ?? FY, z: upgrade.z, r: upgrade.half } } : null);

export function levelGoal({ upgrades, mods }: Parts): Goal
{
    let need = Infinity;

    for (const { id, stage } of MODS)
    {
        if (stage === 1 && isModOffered(upgrades, id))
        {
            need = Math.min(need, nextCost(mods, id) ?? Infinity);
        }
    }

    return { icon: '📈', name: 'Market upgrade', need, spot: up(MARKET_SQUARE, SHOP_HALF) };
}

// Where to go for it, once there's the money.
export const reached = ({ wallet }: Parts, goal: Goal | null) => (goal && wallet.money >= goal.need ? goal.spot : null);

// ---------- the cellar ----------
export const PREPPED = ['rice', 'fish'] as const;

export type Prepped = typeof PREPPED[number];

// Getting a batch ready: what to do with which of the two, and the seconds it takes or has left.
export interface PrepStep { at: Target; task: 'put' | 'more' | 'other' | 'first' | 'take' | 'wait'; ing: Prepped; seconds: number }

const hasBuilt = ({ lines, hires }: Fight) => lines.rice.n > 1 || lines.fish.n > 1 || Object.values(hires).some(Boolean);

export const bowlsOut       = ({ pot, counter, stall }: Fight) => pot.length + counter.length + stall.length;
export const hasBoughtBelow = ({ cellar: { fight }, mods }: Parts) => MODS.some(({ id, stage }) => stage === CELLAR_STAGE && mods[id] > 0) || hasBuilt(fight) || fight.tier > 0;
export const hasServed      = ({ cellar: { fight } }: Parts) => fight.beaten > 0 || fight.earned.length > 0 || bowlsOut(fight) > 0 || hasBuilt(fight);

const carried = ({ hands }: Parts, kind: Parameters<typeof countCarried>[1]) => countCarried(hands.arms, kind);

export const carriesRaw = (parts: Parts) => PREPPED.some(ing => carried(parts, ing) > 0);
export const readyOf    = (parts: Parts, ing: Prepped) => carried(parts, READY[ing]) + parts.cellar.fight.pantry[ing];

// What's in a line's machines: how many are still going and how many are ready, and seconds until the next is.
function inLine({ cellar: { fight } }: Parts, ing: Prepped)
{
    const { time } = machineKind(fight, ing);
    const found    = { going: 0, ready: 0, next: Infinity };

    for (const machine of fight.lines[ing].m)
    {
        const done = countDone(ing, machine);
        found.ready += done;
        found.going += machine.items.length - done;

        for (const item of machine.items)
        {
            if (item < 1)
            {
                found.next = Math.min(found.next, (1 - item) * time);
            }
        }
    }

    return found;
}

// How many of it they have so far, at every stage.
function soFar(parts: Parts, ing: Prepped)
{
    const { going, ready } = inLine(parts, ing);

    return readyOf(parts, ing) + going + ready + carried(parts, ing);
}

export function prepStep(parts: Parts): PrepStep | null
{
    const short = PREPPED.filter(ing => readyOf(parts, ing) < PER_BATCH);

    return short.length ? putIn(parts) ?? fetchMore(parts, short) ?? takeOut(parts, short) ?? waitFor(parts, short) : null;
}

const machineOf = ({ cellar: { fight } }: Parts, ing: Prepped) => down(machinePad(ing, 0, fight.lines[ing].n));

function putIn(parts: Parts): PrepStep | null
{
    const { fight } = parts.cellar;
    const ing       = PREPPED.find(name => carried(parts, name) > 0 && lineRoom(fight, name) > 0);

    return ing ? { at: machineOf(parts, ing), task: 'put', ing, seconds: machineKind(fight, ing).time } : null;
}

function fetchMore(parts: Parts, short: Prepped[]): PrepStep | null
{
    const ing = short.find(name => soFar(parts, name) < PER_BATCH);

    if (!ing)
    {
        return null;
    }

    const at = down(BIN_PADS[ing]);

    if (soFar(parts, ing) > 0)
    {
        return { at, task: 'more', ing, seconds: 0 };
    }

    return { at, task: soFar(parts, ing === 'rice' ? 'fish' : 'rice') > 0 ? 'other' : 'first', ing, seconds: 0 };
}

function takeOut(parts: Parts, short: Prepped[]): PrepStep | null
{
    const ing = short.find(name => inLine(parts, name).ready > 0);

    return ing ? { at: machineOf(parts, ing), task: 'take', ing, seconds: 0 } : null;
}

function waitFor(parts: Parts, short: Prepped[]): PrepStep | null
{
    const ing = short.find(name => inLine(parts, name).going > 0);

    return ing ? { at: machineOf(parts, ing), task: 'wait', ing, seconds: inLine(parts, ing).next } : null;
}

// What to do with the bowls: out of the pot, off the counter and out on the stall.
export interface BowlStep { at: Target; task: 'setOut' | 'pickUp' | 'await' }

export function bowlStep(parts: Parts): BowlStep | null
{
    const { fight } = parts.cellar;

    if (carried(parts, 'bowl') > 0)
    {
        return { at: down(BAR_PAD), task: 'setOut' };
    }

    // (the slide takes them out by itself)
    if (fight.slide || fight.counter.length + fight.pot.length === 0)
    {
        return null;
    }

    return { at: down(COUNTER_PAD), task: fight.counter.length ? 'pickUp' : 'await' };
}

// The kitchen's round, wherever they are in it.
export type KitchenStep = BowlStep | PrepStep | { at: Target; task: 'cook' };

export function kitchenStep(parts: Parts): KitchenStep | null
{
    return bowlStep(parts) ?? (canCook(parts.cellar.fight) ? { at: down(POT_PAD), task: 'cook' } : prepStep(parts));
}

// ---------- the fight ----------
export const hasWon = ({ cellar: { fight } }: Parts, hasPractised: boolean) => fight.beaten > 0 || (hasPractised && !fight.practice);

// Seconds between two looks at how the next fight would go: it's played out on a copy each time.
const LOOK_AGAIN = 1;

export interface Outlook { t: number; isGood: boolean }

// Looks ahead to whether the next fight would be won as things stand.
export function lookAhead({ cellar, lessons: { outlook } }: Parts)
{
    const { fight } = cellar;
    const boss      = nextBoss(fight);

    if (!boss || fight.rush || fight.called)
    {
        return false;
    }

    if (fight.t < outlook.t || fight.t - outlook.t >= LOOK_AGAIN)
    {
        const forecast = forecastNight(cellar, {});
        outlook.t = fight.t;
        outlook.isGood = !!forecast && forecast.turned >= toBeat(boss);
    }

    return outlook.isGood;
}
