import { Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { touchBuy } from './buy';
import { BAR_PAD, BENCH_PAD, BIN_PADS, CHIP_SPOT, GONG_PAD, machinePad, MAMA_CHIPS, POT_PAD, WATCH } from './ecs/cellarPlan';
import { PILE_REACH } from './ecs/chips';
import { C1 } from './counters';
import { modCost, MODS, mods } from './economy';
import { BONUS_S, BOSSES, canShow, currentFight, growOpen, PER_BATCH } from './fight';
import { filletsInProgress } from './fishing';
import { detail, quietly } from './kit';
import { CELLAR_STAGE, CELLAR_Y, stage } from './layout';
import { player } from './player';
import { guideArrow, softRing } from './propsWorld';
import { bakePainted, G, painted, scene } from './render';
import { unlock } from './sfx';
import { atSquare, modOffered, SHOPS } from './shopState';
import { staging } from './stageView';
import { PAD, pile, PILE } from './stations';
import { banner, confetti, toast } from './ui';
import { tiles } from './upgradeTiles';
import { FY } from './util';
import { wallet } from './wallet';
import { CHEER, COMPLETE_COUNT, GLANCE, LESSONS, PREP, READ, SETTLE, at, atPot, boughtBelow, bowling, cardUp, cheapest, cookKey, cost, down, due, firstLocked, from, gongReady, harpoon, hold, holding, learn, learnt, lesson, live, loop, played, prepping, reached, readyOf, served, target, tileGoal, tutorialTasksState, type Lesson, type Spot, type Step } from './tutorialTasks';
import { total } from './ecs/goods';
import { simulation } from './simulation';

const { counts } = simulation.cellar;

let cash0 = 0;
export type PrepLine = typeof PREP[number];
// The practice fight's been due in this game (so its being over means it was won).
let practised         = false;
const NEWER: Lesson[] = ['arrive', 'fed'];
const wonFight        = () => (currentFight().beaten > 0 || (practised && !currentFight().practice)) && !cardUp();
let inFight           = false;
let lost              = false;
const STEPS: Step[]   = [
    {
        id:    'fish', at:    () => at(PAD, PAD.r), say:   () => ['Stand here to fish', 'They get chopped into slices'],
        done:  () => filletsInProgress() > 0 || pile.totalCount > 0, known: played,
    },
    {
        id:    'pick', after: 'fish', at:    () => at(PILE, 1.45), say:   () => ['Pick up the fish slices'],
        done:  () => player.back.totalCount > 0, known: played,
    },
    {
        id:    'sell', after: 'pick', at:    () => at(C1.dropPos!, 1), say:   () => ['Drop them on the counter', 'Customers buy fish here'],
        done:  () => C1.stock.totalCount > 0 || C1.trading.queue.some(customer => total(customer.hands) > 0), known: played,
    },
    {
        id:    'cash', after: 'sell', at:    () => (C1.cash.totalCount ? at(C1.cashPos, 1.5) : null), say:   () => ['Collect the cash', 'Walk over it'],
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
        done:  () => currentFight().stall.length > 0 || counts.sold > 0, known: served,
    },
    {
    // the first fan fed: what fans and 💪 are (and the 💪 by the cash glows)
        id:    'fed', stage: 3, after: 'bowls', read:  GLANCE, at:    () => (counts.sold > 0 ? down(BAR_PAD, 0) : null),
        say:   () => ['Fans eat, then cheer your wrestler', '💪 up top counts them'], known: served,
    },
    {

        id:    'scoop', stage: 3, after: 'fed', later: true,
        at:    () => (currentFight().piles.bar > 0 && !currentFight().rush && !currentFight().called ? down({ ...CHIP_SPOT, r: PILE_REACH }) : null),
        say:   () => ['Collect your 🐡 chips', 'Walk over the pile'], done:  () => counts.scooped.bar > 0, known: () => false,
    },
    {
        id:    'chips', stage: 3, after: 'scoop', read:  READ, later: true, at:    () => down({ ...CHIP_SPOT, r: 0 }),
        say:   () => ['Fans pay in 🐡 chips', 'Fugu keeps 30%'], known: served,
    },
    {

        id:    'mamaChips', stage: 3, after: 'scoop', later: true,
        at:    () => (currentFight().piles.mama > 0 && !currentFight().rush && !currentFight().called ? down({ ...MAMA_CHIPS, r: PILE_REACH }) : null),
        say:   () => ['Mama pays your cut here', 'Walk over it to collect'], done:  () => counts.scooped.mama > 0, known: () => false,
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
        done: () => counts.shows > 0, known: () => currentFight().bonus.t > 0 || !!currentFight().show,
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
// The buying lesson whose goal it is, to say so when a new one starts.
let saving: Step | null = null;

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
    const below = STEPS.filter(step => step.stage === CELLAR_STAGE);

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

export const learntLessons = () => LESSONS.filter(id => learnt.has(id));
const next                 = () => STEPS.find(step => live(step) && due(step) && step.at()) ?? null;
// The cellar's basics are known: its entry needs only a reminder where to start (stage.ts).
export const cellarKnown = () => STEPS.every(step => step.stage !== CELLAR_STAGE || !!step.later || learnt.has(step.id));
let cheer                = 0;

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

export function updTutorial(dt: number)
{
    advanceNow2();

    // anything bought before its turn counts when its turn comes, in order (and anything done in the cellar, down there)
    advanceGoal();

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

    function advanceNow2()
    {
        if (!tutorialTasksState.fromDevice)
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

    function advanceGoal()
    {
        for (const step of STEPS)
        {
            if ((step.goal || (step.stage === CELLAR_STAGE && live(step))) && step.done && due(step) && step.done())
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
}

// ---------- what it looks like ----------
const GOLD    = 0xFFC34A;
const arrowLo = new Mesh(bakePainted([
    { geo: G.cone, at: [0, 0.25, 0], rot: [Math.PI, 0, 0], scale: [0.42, 0.5, 0.42], c: GOLD },
    { geo: G.cyl, at: [0, 0.75, 0], scale: [0.16, 0.5, 0.16], c: GOLD },
]), painted);
export const ringMat = new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.7, depthWrite: false });
// just outside the spot's edge, a little over the deck's markings
const ringLo       = new Mesh(new RingGeometry(1, 1.14, 40), ringMat);
export const guide = new Group();

export const [arrow, ring, ringHiMat] = quietly(() =>
{
    const group    = new Group();
    const group2   = new Group();
    const material = new MeshBasicMaterial({ color: GOLD, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false });
    const ah       = guideArrow(GOLD).mesh({ cast: false });
    const rh       = new Mesh(softRing(), material);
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
export const TIP    = 1.2;
export const OVER   = 2.1;
export const bubble = document.getElementById('coach')!;
export const head   = bubble.querySelector('b')!;
export const more   = bubble.querySelector('small')!;
export const dir    = bubble.querySelector<HTMLElement>('.dir')!;
export const stars  = document.getElementById('stars')!;
export const power  = document.getElementById('power')!;
