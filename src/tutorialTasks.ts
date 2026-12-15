import { buyButtonShown, touchBuy } from './buy';
import { BAR_PAD, BIN_PADS, COUNTER_PAD, machinePad, POT_PAD, type Pad } from './cellarPlan';
import { MODS, mods } from './economy';
import { bossOf, canCook, doneCount, currentFight, forecast, lineRoom, mach, nextBoss, PER_BATCH, toBeat } from './fight';
import { CELLAR_Y, level, stage } from './layout';
import { player } from './player';
import { staging } from './stageView';
import { locked, onOffer, tiles, type Tile } from './upgradeTiles';
import { chips, d2xz, FY, price, type XZ } from './util';
import { wallet } from './wallet';
import type { PrepLine } from './tutorialSteps';

export const tutorialTasksState = {
    get fromDevice()
    {
        return fromDevice;
    },
};
const BOUGHT_BELOW_MOD_STAGE_VALUE         = 3;
export const BELOW_STEP_STAGE_VALUE        = 3;
const LIVE_STEP_STAGE_VALUE                = 3;
export const CELLAR_KNOWN_STEP_STAGE_VALUE = 3;
export const COMPLETE_COUNT                = 3;
export const UPD_TUTORIAL_STEP_STAGE_VALUE = 3;

export type Lesson = 'fish' | 'pick' | 'sell' | 'cash' | 'buy' | 'shop' | 'harpoon' | 'stars'
  | 'arrive' | 'bins' | 'prep' | 'pot' | 'bowls' | 'fed' | 'cook' | 'gong' | 'bench' | 'chips' | 'power' | 'grow'
  | 'scoop' | 'mamaChips';

// ('power' was a tip for later, before the fans card said it: kept, so a save's copy of it isn't dropped)
export const LESSONS: Lesson[] = [
    'fish', 'pick', 'sell', 'cash', 'buy', 'shop', 'harpoon', 'stars',
    'arrive', 'bins', 'prep', 'pot', 'bowls', 'fed', 'cook', 'gong', 'bench', 'chips', 'power', 'grow', 'scoop', 'mamaChips',
];
const KEY = 'floe-market-tutorial';

// Forgets what this device has learnt (the demo build, which keeps nothing, so every visit starts over).
export function forgetLessons()
{
    try
    {
        localStorage.removeItem(KEY);
    }
    catch
    {
        // storage unavailable: there's nothing kept
    }
}

export const READ   = 9;
export const GLANCE = 7;
export const SETTLE = 7;
export const CHEER  = 4;
export interface Spot extends XZ { y: number; r: number }
export interface Goal { icon: string; name: string; need: number; spot: Spot; inChips?: boolean }

export interface Step {
    id: Lesson;

    stage?: 3;

    after?: Lesson;
    // Where to go, or null while there's nothing there yet (no cash to collect, nothing to afford).
    at:     () => Spot | null;

    say: () => [string, string?];

    done?: () => boolean;
    // Learnt by having it in view this long instead.
    read?: number;

    plain?: boolean;
    // (with `read`) Its time counts only once the player's moved from where they were when it came up.
    moved?: boolean;
    // A tip for later, when it comes up: not one of the basics the tutorial is complete without.
    later?: boolean;
    // Stays up while the player stands there (buying needs holding there); the others step aside for the player.
    stay?:  boolean;

    known: () => boolean;

    goal?: () => Goal | null;
}
export const played = () => stage.n > 1 || tiles.some(tile => tile.paid > 0) || MODS.some(mod => mods[mod.id] > 0);
export const at     = (point: XZ, radius: number): Spot => ({ x: point.x, y: FY, z: point.z, r: radius });

export const tileGoal = (tile: Tile | undefined): Goal | null =>
    tile && !tile.done ? { icon: tile.icon, name: tile.name, need: tile.cost - tile.paid, spot: { x: tile.x, y: tile.y ?? FY, z: tile.z, r: tile.half } } : null;
export const cheapest    = () => onOffer().filter(tile => !tile.always && !tile.done && !locked(tile)).sort((tile, second) => tile.cost - second.cost)[0];
export const harpoon     = () => tiles.find(tile => tile.id === 'turret')!;
export const reached     = (goal2: Goal | null) => (goal2 && wallet.money >= goal2.need ? goal2.spot : null);
export const firstLocked = () => onOffer().find(locked) ?? null;

export const hold = () =>
{
    if (touchBuy())
    {
        return 'Stand on it and hold 🛒';
    }

    if (buyButtonShown())
    {
        return 'Stand on it and hold E or 🛒';
    }

    return 'Stand on it and hold E';
};

export const from = { x: 0, z: 0 };
// ---------- stage 3: the cellar ----------
export const down    = (pad: Pad, radius = pad.r): Spot => ({ x: pad.x, y: CELLAR_Y, z: pad.z, r: radius });
const carried        = (kind: string) => player.back.all().filter(mesh2 => mesh2.userData.kind === kind).length;
export const holding = (...kinds: string[]) => kinds.some(key2 => carried(key2) > 0);

export const boughtBelow = () => MODS.some(mod => mod.stage === BOUGHT_BELOW_MOD_STAGE_VALUE && mods[mod.id] > 0) || currentFight().lines.rice.n > 1 || currentFight().lines.fish.n > 1
  || Object.values(currentFight().hires).some(Boolean) || currentFight().tier > 0;

export const served = () => currentFight().beaten > 0 || currentFight().earned.length > 0 || currentFight().pot.length + currentFight().counter.length + currentFight().stall.length > 0
  || currentFight().lines.rice.n > 1 || currentFight().lines.fish.n > 1 || Object.values(currentFight().hires).some(Boolean);
export const PREP = ['rice', 'fish'] as const;
const RAW         = { rice: 'rice', fish: 'fish' };
const READIED     = { rice: 'rrice', fish: 'cfish' };
const LINE        = {
    rice: { put: 'Put the rice on the rack', ready: (scale2: number) => `It dries in ${scale2} seconds`, wait: 'Drying', take: 'Take the dried rice' },
    fish: { put: 'Put the fish in the barrel', ready: (scale2: number) => `Salt cures it in ${scale2} seconds`, wait: 'Salting', take: 'Take the salted fish' },
};
export const readyOf = (factor: PrepLine) => carried(READIED[factor]) + currentFight().pantry[factor];

// A line's machines: how many are in them still going and ready, and seconds until the next is ready.
function inLine(factor: PrepLine)
{
    let going         = 0;
    let ready         = 0;
    let next          = Infinity;
    const machineKind = mach(factor);

    for (const machine2 of currentFight().lines[factor].m)
    {
        const distance = doneCount(factor, machine2);
        ready += distance;
        going += machine2.items.length - distance;

        for (const item of machine2.items)
        {
            if (item < 1)
            {
                next = Math.min(next, (1 - item) * machineKind.time);
            }
        }
    }

    return { going, ready, next };
}

export function prepping(): { at: Spot; say: [string, string?] } | null
{
    const short = PREP.filter(factor => readyOf(factor) < PER_BATCH);

    if (!short.length)
    {
        return null;
    }

    const machine = (factor: PrepLine) => down(machinePad(factor, 0, currentFight().lines[factor].n));

    for (const factor of PREP)
    {
        if (carried(RAW[factor]) && lineRoom(factor) > 0)
        {
            return { at: machine(factor), say: [LINE[factor].put, LINE[factor].ready(mach(factor).time)] };
        }
    }

    const finishInLine = (): { at: Spot; say: [string, string?] } | null =>
    {
        for (const factor2 of short)
        {
            const left = inLine(factor2);

            if (readyOf(factor2) + left.going + left.ready + carried(RAW[factor2]) < PER_BATCH)
            {
                const has = (object: PrepLine) => readyOf(object) + inLine(object).going + inLine(object).ready + carried(RAW[object]) > 0;

                const chooseSay = (): [string, (string | undefined)?] =>
                {
                    if (has(factor2))
                    {
                        return [`Grab more ${factor2}`, `The pot needs ${PER_BATCH}`];
                    }

                    if (has(PREP.find(object => object !== factor2)!))
                    {
                        return [`Now grab ${factor2} too`, 'Soup needs both'];
                    }

                    return [`Grab ${factor2} from this tray`, 'Soup needs rice and fish'];
                };

                const say: [string, string?] = chooseSay();

                return { at: down(BIN_PADS[factor2]), say };
            }
        }

        for (const factor3 of short)
        {
            if (inLine(factor3).ready)
            {
                return { at: machine(factor3), say: [LINE[factor3].take] };
            }
        }

        for (const factor4 of short)
        {
            const left2 = inLine(factor4);

            if (left2.going)
            {
                return { at: machine(factor4), say: [`${LINE[factor4].wait}… ${Math.max(1, Math.ceil(left2.next))} s`, 'Then take it out'] };
            }
        }

        return null;
    };

    return finishInLine();
}

let readyAt = -Infinity;
let ready   = false;

export function gongReady()
{
    const second = nextBoss();

    // (rung already, the boss waiting on a local fight: fight.ts's F.called)
    if (!second || currentFight().rush || currentFight().called)
    {
        return false;
    }

    if (currentFight().t < readyAt || currentFight().t - readyAt >= 1)
    {
        readyAt = currentFight().t;
        const forecast2 = forecast();
        ready = !!forecast2 && forecast2.turned >= toBeat(second);
    }

    return ready;
}

export const cardUp  = () => document.getElementById('fightCard')?.hidden === false;
export const atPot   = () => d2xz(player.g.position, POT_PAD) < POT_PAD.r * POT_PAD.r;
export const cookKey = () => (touchBuy() ? 'Tap Cook' : 'Press E or Cook');

export function bowling(): { at: Spot; say: [string, string?] } | null
{
    if (holding('bowl'))
    {
        return { at: down(BAR_PAD), say: ['Set the bowls out here', 'Walk in through the kitchen door'] };
    }

    if (currentFight().slide)
    {
        return null;
    }

    if (currentFight().counter.length)
    {
        return { at: down(COUNTER_PAD), say: ['Pick up the bowls'] };
    }

    if (currentFight().pot.length)
    {
        return { at: down(COUNTER_PAD), say: ['Bowls come out here'] };
    }

    return null;
}

export const loop = () => bowling() ?? (canCook() ? { at: down(POT_PAD), say: ['Bring it all to the pot', 'Stay here while it cooks'] as [string, string?] } : prepping());

export const target = () =>
{
    const rushNow = currentFight().rush;

    return (rushNow ? toBeat(bossOf(rushNow.boss), rushNow.n) : 0);
};

export const learnt = new Set<Lesson>();
export const lesson = { now: null as Step | null, viewed: 0, goal: null as Goal | null };
let fromDevice      = false;

function store()
{
    try
    {
        localStorage.setItem(KEY, JSON.stringify([...learnt]));
    }
    catch
    {
        // storage unavailable: the save still has it
    }
}

export function learn(ids: readonly unknown[])
{
    if (!fromDevice)
    {
    // read on first use, so a save's lessons (loaded before the first tick) add to the device's rather than replace them
        fromDevice = true;
        let mine: unknown = [];

        try
        {
            mine = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        }
        catch
        {
            // storage unavailable or garbled
        }

        if (Array.isArray(mine))
        {
            for (const id of mine)
            {
                if (typeof id === 'string' && LESSONS.includes(id as Lesson))
                {
                    learnt.add(id as Lesson);
                }
            }
        }
    }

    const size2 = learnt.size;

    for (const id of ids)
    {
        if (LESSONS.includes(id as Lesson))
        {
            learnt.add(id as Lesson);
        }
    }

    if (learnt.size !== size2)
    {
        store();
    }
}

export const due  = (step: Step) => !learnt.has(step.id) && (!step.after || learnt.has(step.after));
export const live = (step: Step) => (step.stage ?? 1) === stage.n && !staging() && (step.stage !== LIVE_STEP_STAGE_VALUE || level.down);
// A price, in the goal's money (rounded up; what's saved so far, `held`, rounded down).
export const cost = ({ goal2, value, held = false }: { goal2: Goal; value: number; held?: boolean }) => (goal2.inChips ? chips({ dollars: value, up: !held }) : price(value));
