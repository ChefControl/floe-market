import { Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { buyButtonShown, touchBuy } from './buy';
import { BAR_PAD, BENCH_PAD, BIN_PADS, CHIP_SPOT, COUNTER_PAD, GONG_PAD, machinePad, MAMA_CHIPS, POT_PAD, type Pad, WATCH } from './cellarPlan';
import { PILE_REACH, scooped } from './chipPiles';
import { C1 } from './counters';
import { modCost, MODS, mods } from './economy';
import {
    BONUS_S, bossOf, BOSSES, canCook, canShow, doneCount, currentFight, forecast, growOpen, lineRoom, mach, nextBoss, PER_BATCH, showsDone, sold, toBeat,
} from './fight';
import { filletsInProgress } from './fishing';
import { detail, quietly } from './kit';
import { CELLAR_Y, level, stage } from './layout';
import { player } from './player';
import { onScreen } from './pointers';
import { guideArrow, softRing } from './propsWorld';
import { bakePainted, G, painted, scene } from './render';
import { unlock } from './sfx';
import { atSquare, modOffered, SHOPS } from './shopState';
import { staging } from './stageView';
import { PAD, pile, PILE } from './stations';
import { banner, confetti, toast } from './ui';
import { locked, onOffer, tiles, type Tile } from './upgradeTiles';
import { chips, d2xz, FY, price, type XZ } from './util';
import { viewSize } from './viewSize';
import { wallet } from './wallet';

const BOUGHT_BELOW_MOD_STAGE_VALUE  = 3;
const BELOW_STEP_STAGE_VALUE        = 3;
const LIVE_STEP_STAGE_VALUE         = 3;
const CELLAR_KNOWN_STEP_STAGE_VALUE = 3;
const COMPLETE_COUNT                = 3;
const UPD_TUTORIAL_STEP_STAGE_VALUE = 3;

export type Lesson = 'fish' | 'pick' | 'sell' | 'cash' | 'buy' | 'shop' | 'harpoon' | 'stars'
  | 'arrive' | 'bins' | 'prep' | 'pot' | 'bowls' | 'fed' | 'cook' | 'gong' | 'bench' | 'chips' | 'power' | 'grow'
  | 'scoop' | 'mamaChips';
// ('power' was a tip for later, before the fans card said it: kept, so a save's copy of it isn't dropped)
const LESSONS: Lesson[] = [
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

const READ = 9;

const GLANCE  = 7;
const  SETTLE = 7;

const CHEER = 4;

interface Spot extends XZ { y: number; r: number }

export interface Goal { icon: string; name: string; need: number; spot: Spot; inChips?: boolean }
interface Step {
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

const played = () => stage.n > 1 || tiles.some(tile => tile.paid > 0) || MODS.some(mod => mods[mod.id] > 0);
const at     = (point: XZ, radius: number): Spot => ({ x: point.x, y: FY, z: point.z, r: radius });

const tileGoal = (tile: Tile | undefined): Goal | null =>
    tile && !tile.done ? { icon: tile.icon, name: tile.name, need: tile.cost - tile.paid, spot: { x: tile.x, y: tile.y ?? FY, z: tile.z, r: tile.half } } : null;

const cheapest = () => onOffer().filter(tile => !tile.always && !tile.done && !locked(tile)).sort((tile, second) => tile.cost - second.cost)[0];
const harpoon  = () => tiles.find(tile => tile.id === 'turret')!;

const reached     = (goal2: Goal | null) => (goal2 && wallet.money >= goal2.need ? goal2.spot : null);
const firstLocked = () => onOffer().find(locked) ?? null;

const hold = () =>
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

let cash0  = 0;
const from = { x: 0, z: 0 };

// ---------- stage 3: the cellar ----------
const down = (pad: Pad, radius = pad.r): Spot => ({ x: pad.x, y: CELLAR_Y, z: pad.z, r: radius });

const carried = (kind: string) => player.back.all().filter(mesh2 => mesh2.userData.kind === kind).length;
const holding = (...kinds: string[]) => kinds.some(key2 => carried(key2) > 0);

const boughtBelow = () => MODS.some(mod => mod.stage === BOUGHT_BELOW_MOD_STAGE_VALUE && mods[mod.id] > 0) || currentFight().lines.rice.n > 1 || currentFight().lines.fish.n > 1
  || Object.values(currentFight().hires).some(Boolean) || currentFight().tier > 0;

const served = () => currentFight().beaten > 0 || currentFight().earned.length > 0 || currentFight().pot.length + currentFight().counter.length + currentFight().stall.length > 0
  || currentFight().lines.rice.n > 1 || currentFight().lines.fish.n > 1 || Object.values(currentFight().hires).some(Boolean);

const PREP = ['rice', 'fish'] as const;
type PrepLine = typeof PREP[number];
const RAW      = { rice: 'rice', fish: 'fish' };
const  READIED = { rice: 'rrice', fish: 'cfish' };
const LINE     = {
    rice: { put: 'Put the rice on the rack', ready: (scale2: number) => `It dries in ${scale2} seconds`, wait: 'Drying', take: 'Take the dried rice' },
    fish: { put: 'Put the fish in the barrel', ready: (scale2: number) => `Salt cures it in ${scale2} seconds`, wait: 'Salting', take: 'Take the salted fish' },
};

const readyOf = (factor: PrepLine) => carried(READIED[factor]) + currentFight().pantry[factor];

// A line's machines: how many are in them still going and ready, and seconds until the next is ready.
function inLine(factor: PrepLine)
{
    let going         = 0;
    let  ready        = 0;
    let  next         = Infinity;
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

function prepping(): { at: Spot; say: [string, string?] } | null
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

// The practice fight's been due in this game (so its being over means it was won).
let practised = false;

let readyAt = -Infinity;
let  ready  = false;

function gongReady()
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

const cardUp = () => document.getElementById('fightCard')?.hidden === false;

const NEWER: Lesson[] = ['arrive', 'fed'];

const atPot = () => d2xz(player.g.position, POT_PAD) < POT_PAD.r * POT_PAD.r;

const cookKey = () => (touchBuy() ? 'Tap Cook' : 'Press E or Cook');

function bowling(): { at: Spot; say: [string, string?] } | null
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

const loop = () => bowling() ?? (canCook() ? { at: down(POT_PAD), say: ['Bring it all to the pot', 'Stay here while it cooks'] as [string, string?] } : prepping());

const wonFight = () => (currentFight().beaten > 0 || (practised && !currentFight().practice)) && !cardUp();

let inFight = false;
let  lost   = false;

const target = () =>
{
    const rushNow = currentFight().rush;

    return (rushNow ? toBeat(bossOf(rushNow.boss), rushNow.n) : 0);
};

const STEPS: Step[] = [
    {
        id:    'fish', at:    () => at(PAD, PAD.r), say:   () => ['Stand here to fish', 'They get chopped into slices'],
        done:  () => filletsInProgress() > 0 || pile.count2 > 0, known: played,
    },
    {
        id:    'pick', after: 'fish', at:    () => at(PILE, 1.45), say:   () => ['Pick up the fish slices'],
        done:  () => player.back.count2 > 0, known: played,
    },
    {
        id:    'sell', after: 'pick', at:    () => at(C1.dropPos!, 1), say:   () => ['Drop them on the counter', 'Customers buy fish here'],
        done:  () => C1.stock.count2 > 0 || C1.queue.some(customer => customer.hands.count2 > 0), known: played,
    },
    {
        id:    'cash', after: 'sell', at:    () => (C1.cash.count2 ? at(C1.cashPos, 1.5) : null), say:   () => ['Collect the cash', 'Walk over it'],
        done:  () => wallet.money + wallet.inFlight > cash0, known: played,
    },
    {
    // the first upgrade: Bigger arms, the cheapest
        id:    'buy', after: 'cash', stay:  true, goal:  () => tileGoal(cheapest()), at:    () => reached(tileGoal(cheapest())),
        say:   () => [`Buy ${cheapest()?.name ?? 'an upgrade'} here`, hold()],
        done:  () => tiles.some(tile => tile.paid > 0), known: played,
    },
    {
    // a level at the square: learnt by buying it, not just by looking; on the square, the bubble says how
        id:    'shop', after: 'buy', stay:  true,
        goal:  () =>
        {
            const collectMap = () =>
            {
                const result = [];

                for (const mod of MODS.filter(mod => mod.stage === 1 && modOffered(mod.id)))
                {
                    result.push(modCost(mod.id) ?? Infinity);
                }

                return result;
            };

            const need = Math.min(...collectMap());

            return { icon: '📈', name: 'Market upgrade', need, spot: at(SHOPS[0], 0.95) };
        },
        at:  () => reached(STEPS.find(step => step.id === 'shop')!.goal!()),
        say: () => atSquare()
            ? ['Pick an upgrade', touchBuy() ? 'Tap one in the list to buy it' : 'Click one in the list to buy it']
            : ['Upgrade square', 'Better fish, more customers, a faster crew'],
        done: () => MODS.some(mod => mods[mod.id] > 0), known: () => stage.n > 1 || MODS.some(mod => mods[mod.id] > 0),
    },
    {
    // a machine that works for the player: the last of the basics
        id:    'harpoon', after: 'shop', stay:  true, goal:  () => tileGoal(harpoon()), at:    () => reached(tileGoal(harpoon())),
        say:   () => ['Buy the auto harpoon here', hold()],
        done:  () => harpoon().done, known: () => played() || harpoon().done,
    },
    {
        id:    'stars', after: 'buy', read:  READ, later: true,
        at:    () =>
        {
            const tile = firstLocked();

            return tile ? { x: tile.x, y: tile.y ?? FY, z: tile.z, r: 0 } : null;
        },
        say:   () => [`Opens at ★${firstLocked()?.stars?.toFixed(1) ?? ''}`, 'Serve customers quickly for better reviews'],
        known: () => stage.n > 1 || tiles.some(tile => !!tile.stars && (tile.open || tile.done)),
    },
    // stage 3: what's new down in the cellar, in order, done first and explained as it happens
    {

        id:    'arrive', stage: 3, read:  SETTLE, moved: true, plain: true, stay:  true,
        at:    () => ({ x: player.g.position.x, y: CELLAR_Y, z: player.g.position.z, r: 0 }),
        say:   () => ['Cook soup, feed fans, win fights', 'Follow the gold arrow'], known: served,
    },
    {
        id:    'bins', stage: 3, after: 'arrive', at:    () => down(BIN_PADS.rice), say:   () => ['Grab rice from this tray', 'Soup needs rice and fish'],
        done:  () => holding('rice', 'fish'), known: served,
    },
    {
    // both lines, until there's a batch's worth of each ready: the pot takes rice and fish
        id:    'prep', stage: 3, after: 'bins', stay:  true, at:    () => prepping()?.at ?? null, say:   () => prepping()?.say ?? [''],
        done:  () => PREP.every(factor => readyOf(factor) >= PER_BATCH) || currentFight().cooked.length > 0, known: served,
    },
    {
        id:    'pot', stage: 3, after: 'prep', stay:  true, at:    () => down(POT_PAD),
        say:   () => ['Bring it all to the pot', 'Stay here while it cooks'],
        done:  () => currentFight().cooked.length > 0 || currentFight().pot.length + currentFight().counter.length + currentFight().stall.length > 0, known: served,
    },
    {
    // the bowls out of the pot, off the counter, out on the stall (whose first bowl opens the doors)
        id:    'bowls', stage: 3, after: 'pot', at:    () => bowling()?.at ?? null, say:   () => bowling()?.say ?? [''],
        done:  () => currentFight().stall.length > 0 || sold.n > 0, known: served,
    },
    {
    // the first fan fed: what fans and 💪 are (and the 💪 by the cash glows)
        id:    'fed', stage: 3, after: 'bowls', read:  GLANCE, at:    () => (sold.n > 0 ? down(BAR_PAD, 0) : null),
        say:   () => ['Fans eat, then cheer your wrestler', '💪 up top counts them'], known: served,
    },
    {

        id:    'scoop', stage: 3, after: 'fed', later: true,
        at:    () => (currentFight().piles.bar > 0 && !currentFight().rush && !currentFight().called ? down({ ...CHIP_SPOT, r: PILE_REACH }) : null),
        say:   () => ['Collect your 🐡 chips', 'Walk over the pile'], done:  () => scooped.bar > 0, known: () => false,
    },
    {
        id:    'chips', stage: 3, after: 'scoop', read:  READ, later: true, at:    () => down({ ...CHIP_SPOT, r: 0 }),
        say:   () => ['Fans pay in 🐡 chips', 'Fugu keeps 30%'], known: served,
    },
    {

        id:    'mamaChips', stage: 3, after: 'scoop', later: true,
        at:    () => (currentFight().piles.mama > 0 && !currentFight().rush && !currentFight().called ? down({ ...MAMA_CHIPS, r: PILE_REACH }) : null),
        say:   () => ['Mama pays your cut here', 'Walk over it to collect'], done:  () => scooped.mama > 0, known: () => false,
    },
    {

        id:    'cook', stage: 3, after: 'fed', stay:  true, later: true,
        at:    () => (canShow() && !currentFight().rush && (gongReady() || !!currentFight().show) ? down(POT_PAD) : null),
        say:   () =>
        {
            const chooseSay2 = (): [string, (string | undefined)?] =>
            {
                if (!atPot())
                {
                    return ['Cook a bonus pot first', `Bigger pots for ${BONUS_S} seconds`];
                }

                if (currentFight().show)
                {
                    return ['Carry on your cooking game', cookKey()];
                }

                return [touchBuy() ? 'Tap Cook to start' : 'Press E to start', 'Good cooking makes bigger pots'];
            };

            return (chooseSay2());
        },
        done: () => showsDone.n > 0, known: () => currentFight().bonus.t > 0 || !!currentFight().show,
    },
    {

        id:    'gong', stage: 3, after: 'fed',
        at:    () =>
        {
            const rushNow = currentFight().rush;

            const chooseAt = (): Spot | null =>
            {
                if (rushNow?.done)
                {
                    return down(WATCH);
                }

                if (!rushNow && gongReady())
                {
                    return down(GONG_PAD);
                }

                return loop()?.at ?? (rushNow ? down(BAR_PAD) : null);
            };

            return (chooseAt());
        },
        say: () =>
        {
            const rushNow = currentFight().rush;

            if (rushNow?.done)
            {
                return ['Go watch the fight', 'Stand on the 👁️ spot'];
            }

            if (rushNow)
            {
                return ['Feed his fans to win them', `Win ${target()} before the 🔔 rings`];
            }

            // (rung during a local fight: he walks in once it's over)
            if (currentFight().called)
            {
                return ['He walks in after this fight', loop()?.say[0] ?? 'Keep the stall full'];
            }

            if (gongReady())
            {
                return ['Ring the gong for a fight', 'A rival brings his own fans'];
            }

            return [lost ? 'Fill the stall, then try again' : 'Fill the stall for a fight', loop()?.say[0]];
        },
        done: wonFight, known: () => currentFight().beaten > 0,
    },
    {
    // its prize spent at the shop counter (the hands its card says to hire): the last of the basics
        id:    'bench', stage: 3, after: 'gong', stay:  true, at:    () => down({ ...BENCH_PAD, r: 0.95 }),
        say:   () =>
        {
            if (!atSquare())
            {
                return ['Spend your prize here', currentFight().hires.washer || currentFight().hires.salter ? 'At the shop counter' : 'Hire a washer and salter'];
            }

            // (on a touch screen the shop's tree opens folded, as its Shop button, and folds there with its ✕ on a computer too)
            if (document.getElementById('craft')?.hidden === false)
            {
                return [touchBuy() ? 'Tap Shop' : 'Click Shop', 'Then pick an upgrade'];
            }

            return ['Pick an upgrade', touchBuy() ? 'Tap one, then Buy' : 'Click a lit one to buy it'];
        },
        done: boughtBelow, known: boughtBelow,
    },
    {
        id:    'grow', stage: 3, after: 'gong', read:  READ, later: true,
        at:    () => (growOpen() && currentFight().lines.mush.n > 0 ? down(machinePad('mush', 0, currentFight().lines.mush.n), 0) : null),
        say:   () => ['Mushrooms grow here', 'The pot wants 🍄 too'], known: () => currentFight().beaten > 1 || !!currentFight().hires.picker,
    },
];

const learnt = new Set<Lesson>();

export const lesson = { now: null as Step | null, viewed: 0, goal: null as Goal | null };
// The buying lesson whose goal it is, to say so when a new one starts.
let saving: Step | null = null;

let fromDevice = false;

export function olderGame()
{
    const collectMap2 = () =>
    {
        const result = [];

        for (const step of STEPS.filter(step => step.known()))
        {
            result.push(step.id);
        }

        return result;
    };

    learn(collectMap2());
}

export function loadLessons(ids: readonly unknown[] | null)
{
    if (!ids)
    {
        olderGame();

        return;
    }

    learn(ids);
    const below = STEPS.filter(step => step.stage === BELOW_STEP_STAGE_VALUE);

    const collectMap4 = () =>
    {
        const result = [];

        for (const step of STEPS.filter(step => NEWER.includes(step.id) && step.known()))
        {
            result.push(step.id);
        }

        return result;
    };

    const collectMap3 = () =>
    {
        const result = [];

        for (const step of below.filter(step => step.known()))
        {
            result.push(step.id);
        }

        return result;
    };

    if (!below.some(step => ids.includes(step.id)))
    {
        learn(collectMap3());
    }
    // (and one from before the arriving and fans cards, which came later, skips them if it's served soup)
    else if (!NEWER.some(id => ids.includes(id)))
    {
        learn(collectMap4());
    }
}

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

export const learntLessons = () => LESSONS.filter(id => learnt.has(id));

const due = (step: Step) => !learnt.has(step.id) && (!step.after || learnt.has(step.after));

const live = (step: Step) => (step.stage ?? 1) === stage.n && !staging() && (step.stage !== LIVE_STEP_STAGE_VALUE || level.down);

const next = () => STEPS.find(step => live(step) && due(step) && step.at()) ?? null;
// The cellar's basics are known: its entry needs only a reminder where to start (stage.ts).
export const cellarKnown = () => STEPS.every(step => step.stage !== CELLAR_KNOWN_STEP_STAGE_VALUE || !!step.later || learnt.has(step.id));

let cheer = 0;

// The banner for the last of the basics learnt: only ever by playing, never for a game that knew them already.
function complete(count: number)
{
    if (count === COMPLETE_COUNT && currentFight().beaten === 0)
    {
        banner('Well done', 'Tutorial complete', `Now take on ${BOSSES[0].name} ${BOSSES[0].face}`);
    }
    else if (count === COMPLETE_COUNT)
    {
        banner('Well done', 'Tutorial complete', 'Four more bosses to go');
    }
    else
    {
        banner('Well done', 'Tutorial complete', 'The rest is up to you. Go make it big!');
    }

    confetti();
    unlock();
    cheer = CHEER;
}

function finish(step: Step)
{
    learn([step.id]);
    const count = step.stage ?? 1;

    if (!step.later && STEPS.every(step2 => (step2.stage ?? 1) !== count || !!step2.later || learnt.has(step2.id)))
    {
        complete(count);
    }
}

// A price, in the goal's money (rounded up; what's saved so far, `held`, rounded down).
const cost = ({ goal2, value, held = false }: { goal2: Goal; value: number; held?: boolean }) => (goal2.inChips ? chips({ dollars: value, up: !held }) : price(value));

export function updTutorial(dt: number)
{
    advanceNow2();

function advanceNow2()
{
if (!fromDevice)
    {
        learn([]);
    } // reads in what the device knows

    if (currentFight().practice)
    {
        practised = true;
    }

    // (the tutorial's fight ending, still to win: lost)
    if (currentFight().rush)
    {
        inFight = true;
    }
    else if (inFight)
    {
        inFight = false;
        lost = !(currentFight().beaten > 0 || (practised && !currentFight().practice));
    }

    // (the stage-up has the banner to itself)
    if (cheer > 0 && (cheer -= dt) <= 0 && !staging())
    {
        banner(null);
    }

    const now2 = lesson.now;

    if (now2 && (now2.done?.() || (now2.read && lesson.viewed >= now2.read)))
    {
        finish(now2);
    }
}

    // anything bought before its turn counts when its turn comes, in order (and anything done in the cellar, down there)
    advanceGoal();

function advanceGoal()
{
for (const step of STEPS)
    {
        if ((step.goal || (step.stage === UPD_TUTORIAL_STEP_STAGE_VALUE && live(step))) && step.done && due(step) && step.done())
        {
            finish(step);
        }
    }

    // what's to save up for next: said once as it starts, and shown by the cash
    const step2 = STEPS.find(step3 => step3.goal && due(step3) && live(step3)) ?? null;
    lesson.goal = step2?.goal!() ?? null;

    if (step2 !== saving)
    {
        saving = step2;

        if (step2 && lesson.goal && wallet.money < lesson.goal.need)
        {
            toast(`Next goal: ${lesson.goal.name}, ${cost({ goal2: lesson.goal, value: lesson.goal.need })}`, 'goal', 3000);
        }
    }
}

    const step3 = next();

    if (step3 !== lesson.now)
    {
        lesson.now = step3;
        lesson.viewed = 0;
        from.x = player.g.position.x;
        from.z = player.g.position.z;

        if (step3?.id === 'cash')
        {
            cash0 = wallet.money + wallet.inFlight;
        }
    }
}

// ---------- what it looks like ----------
const GOLD = 0xFFC34A;

const arrowLo = new Mesh(bakePainted([
    { geo: G.cone, at: [0, 0.25, 0], rot: [Math.PI, 0, 0], scale: [0.42, 0.5, 0.42], c: GOLD },
    { geo: G.cyl, at: [0, 0.75, 0], scale: [0.16, 0.5, 0.16], c: GOLD },
]), painted);
const ringMat = new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.7, depthWrite: false });
// just outside the spot's edge, a little over the deck's markings
const ringLo = new Mesh(new RingGeometry(1, 1.14, 40), ringMat);

export const guide = new Group();

const [arrow, ring, ringHiMat] = quietly(() =>
{
    const group     = new Group();
    const  group2   = new Group();
    const  material = new MeshBasicMaterial({ color: GOLD, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false });
    const ah        = guideArrow(GOLD).mesh({ cast: false });
    const  rh       = new Mesh(softRing(), material);
    group.add(arrowLo, ah);
    group2.add(ringLo, rh);
    detail(arrowLo, ah);
    detail(ringLo, rh);

    return [group, group2, material] as const;
});
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.03;
guide.add(arrow, ring);
guide.visible = false;
scene.add(guide);

const TIP   = 1.2;
const  OVER = 2.1;

const bubble = document.getElementById('coach')!;
const  head  = bubble.querySelector('b')!;
const  more  = bubble.querySelector('small')!;
const dir    = bubble.querySelector<HTMLElement>('.dir')!;
const  stars = document.getElementById('stars')!;
const  power = document.getElementById('power')!;

let factor              = 0;
let  time2              = 0;
let  drawn: Step | null = null;
let  said               = '';
const still             = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const goalEl   = document.getElementById('goal')!;
const  goalIc  = document.getElementById('goalIc')!;
const goalName = document.getElementById('goalName')!;
const  goalN   = document.getElementById('goalN')!;
const goalBar  = document.getElementById('goalBar')!;
let goalShown  = '';

// The goal by the cash: what's being saved up for, how much so far, and a bar filling up; gold once it's there.
function drawGoal()
{
    const goal2 = lesson.goal;
    const  have = Math.max(0, Math.floor(wallet.money));
    const key   = goal2 ? `${goal2.icon}${goal2.name}${goal2.need}|${Math.min(have, goal2.need)}` : '';

    if (key === goalShown)
    {
        return;
    }

    goalShown = key;
    goalEl.hidden = !goal2;

    if (!goal2)
    {
        return;
    }

    const ready = have >= goal2.need;
    goalIc.textContent = goal2.icon;
    goalName.textContent = goal2.name;
    goalN.textContent = ready ? `${cost({ goal2, value: goal2.need })} ✓` : `${cost({ goal2, value: have, held: true })} / ${cost({ goal2, value: goal2.need })}`;
    goalBar.style.width = Math.round(Math.min(1, have / Math.max(1, goal2.need)) * 100) + '%';
    goalEl.classList.toggle('ready', ready);
    goalEl.setAttribute('aria-label', ready ? `${goal2.name}: you can buy it now` : `Saving up for ${goal2.name}: ${cost({ goal2, value: have, held: true })} of ${cost({ goal2, value: goal2.need })}`);
}

const PANELS  = ['gong', 'eddie', 'monte', 'loans', 'coin', 'fightCard', 'show', 'way', 'meet'].map(id => document.getElementById(id));
const panelUp = () => PANELS.some(element => element && !element.hidden);

export function drawTutorial(dt: number)
{
    drawGoal();
    const now2  = lesson.now;
    const  spot = now2?.at();

    if (now2 !== drawn)
    {
        drawn = now2;
        factor = 0;
    }

    // standing there doing it, the arrow and the bubble step aside, unless what to do there needs saying
    const there = !!now2 && !!spot && !now2.stay && d2xz(player.g.position, spot) < spot.r * spot.r;
    const on    = !!now2 && !!spot && !there && !panelUp();
    factor = on ? Math.min(1, factor + dt * 4) : 0;
    time2 += dt;
    guide.visible = on && !now2.plain;
    bubble.hidden = !on;
    stars.classList.toggle('teach', on && now2.id === 'stars');
    power.classList.toggle('teach', on && now2.id === 'fed');

    if (!on)
    {
        return;
    }

    const lessonNow = now2;
const destination = spot;
const { pop, object } = makePop();

function makePop()
{
const calm = still();
    const  bob = calm ? 0 : Math.sin(time2 * 4) * 0.12;
    // easing out with a little overshoot, like the pop-in (pop.ts)
    const pop = 1 + 2.7 * (factor - 1) ** 3 + 1.7 * (factor - 1) ** 2;
    guide.position.set(destination.x, destination.y, destination.z);
    const tip = lessonNow.stay ? OVER : TIP;
    arrow.position.y = tip + bob;
    arrow.rotation.y = calm ? 0 : time2 * 1.5;
    arrow.scale.setScalar(Math.max(0.01, pop));
    ring.visible = destination.r > 0;
    ring.scale.setScalar(destination.r * (calm ? 1 : 1 + Math.sin(time2 * 4) * 0.06));
    ringMat.opacity = ringHiMat.opacity = calm ? 0.7 : 0.55 + Math.sin(time2 * 4) * 0.2;

    const [title, line = ''] = lessonNow.say();

    applyTextContent();

function applyTextContent()
{
if (title + line !== said)
    {
        said = title + line;
        head.textContent = title;
        more.textContent = line;
        more.hidden = !line;
    }
}

    const object = onScreen({ x: destination.x, y: destination.y + tip + 1.1, z: destination.z });

    if (object.inView && (!lessonNow.moved || d2xz(player.g.position, from) > 0.3 * 0.3))
    {
        lesson.viewed += dt;
    }
return { pop, object };
}

    applyBubble();

function applyBubble()
{
bubble.classList.toggle('edge', !object.inView);
    // the whole bubble stays on the screen (at the edge, with room for its badge)
    const bw     = bubble.offsetWidth / 2;
    const  bh    = bubble.offsetHeight / 2;
    const  model = object.inView ? 8 : 22;
    const x      = Math.min(Math.max(object.x, bw + model), viewSize.w - bw - model);
    let y        = object.y;

    if (object.inView)
    {
        y = Math.max(y, bh * 2 + model);
    } // over the arrow, it sits above the point
    else
    {
        y = Math.min(Math.max(y, bh + model), viewSize.h - bh - model);
        // the badge goes where the way out of the bubble meets its rim
        const cosine = Math.cos(object.angle);
        const  sn    = Math.sin(object.angle);
        const radius = Math.min(bw / Math.max(Math.abs(cosine), 1e-6), bh / Math.max(Math.abs(sn), 1e-6));
        dir.style.transform = `translate(${Math.round(cosine * radius)}px, ${Math.round(sn * radius)}px) rotate(${object.angle}rad)`;
    }

    bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, ${object.inView ? '-100%' : '-50%'}) scale(${pop.toFixed(3)})`;
}
}
