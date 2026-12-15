import { mods } from './economy';
import { BAR_PAD, BIN_PADS, COOK_AT, COUNTER_PAD, type Ing, LEDGE, machinePad, POT_PAD } from './cellarPlan';
import type { XZ } from './util';
import { BATCH, COUNTER_CAP, FAST_SLIDE, HALL_SHARE, HIRES, HIRE_LOAD, HIRE_LOAD_UP, LADLE, LEDGE_CAP, PER_BATCH, PICKER_BASKET, RESTO_SHARE, SET_OFF, SLIDE, STALL_CAP, STALL_LOW_STALL_LENGTH, bossOf, canCook, doneCount, fightState, freeCount, freshBout, growOpen, inPot, on, potFull, poured, type Boss, type Finish, type Rush, type Step, type Worker } from './fightState';

// ---------- the pot ----------
export function cookBatch(bowls: number)
{
    for (const ing of inPot())
    {
        fightState.current.pantry[ing] -= PER_BATCH;
    }

    const enabled = growOpen();

    for (let i = 0; i < bowls; i++)
    {
        fightState.current.pot.push(enabled);
    }

    fightState.current.cooked.push(fightState.current.t);

    if (fightState.real)
    {
        on.cooked();
    }
}

export const RESTO_OPENS = 5;
export const restoShare  = () => (fightState.current.hall ? HALL_SHARE : RESTO_SHARE);
export const restoOpen   = () => fightState.current.mama;
export const restoLevel  = () => (restoOpen() ? Math.max(mods.street, RESTO_OPENS) : Math.min(mods.street, RESTO_OPENS - 1));
export const restoWants  = () => restoOpen() && fightState.current.slide && !fightState.current.rush && !fightState.current.called && !fightState.current.quiet && potFull() && inPot().every(ing => fightState.current.pantry[ing] >= LEDGE_CAP - PER_BATCH);
export const canCookNow  = () => canCook() && (!potFull() || restoWants());

// The pot ladles its bowls out onto the counter, one at a time, while the counter has room.
export function ladle(dt: number)
{
    fightState.current.potT -= dt;

    while (fightState.current.potT <= 0 && fightState.current.pot.length && fightState.current.counter.length < COUNTER_CAP)
    {
        fightState.current.counter.push(fightState.current.pot.shift()!);
        fightState.current.potT += fightState.current.hires.cook ? LADLE / 2 : LADLE;

        if (fightState.real)
        {
            poured.n++;
        }
    }

    if (fightState.current.potT < 0)
    {
        fightState.current.potT = 0;
    }
}

export function slideBowls(dt: number)
{
    if (!fightState.current.slide)
    {
        return;
    }

    fightState.current.slideAcc = Math.min(fightState.current.slideAcc + dt * (fightState.current.fast ? FAST_SLIDE : SLIDE), 2);

    while (fightState.current.slideAcc >= 1 && fightState.current.counter.length && fightState.current.stall.length < STALL_CAP)
    {
        fightState.current.stall.push(fightState.current.counter.shift()!);
        fightState.current.slideAcc -= 1;
        openDoors();

        if (fightState.real)
        {
            slid.n++;
        }
    }

    if (!fightState.current.counter.length || fightState.current.stall.length >= STALL_CAP)
    {
        fightState.current.slideAcc = Math.min(fightState.current.slideAcc, 1);
    }
}

// Bowls sent down the slide so far (in the real cellar), for drawing them going down it.
export const slid = { n: 0 };

export function toSeats(win: boolean, finish: Finish = 'push')
{
    const bout2 = fightState.current.bout;
    bout2.phase = 'sit';
    bout2.t = 0;
    bout2.win = win;
    bout2.tug = 0;
    bout2.finish = finish;

    if (fightState.real)
    {
        on.bout('sit');
    }
}

export const TIGHT = 0.1;

export function finishOf(right: Rush): Finish
{
    const need = toBeat(bossOf(right.boss), right.n);

    if (right.win)
    {
        if (grand(right))
        {
            return 'grand';
        }

        if (right.turned >= need + Math.ceil((right.n - need + 1) / 3))
        {
            return 'push';
        }

        return 'tight';
    }

    if (right.turned * 2 < need)
    {
        return 'heavy';
    }

    if (need - right.turned <= Math.round(need * TIGHT))
    {
        return 'tight';
    }

    return 'push';
}

export const grand = (right: Rush) =>
{
    const need = toBeat(bossOf(right.boss), right.n);

    return right.win && right.turned >= right.n - Math.floor((right.n - need + 1) / 3);
};

export const toBeat   = (boss: Boss, crowd2 = boss.crowd) => Math.min(crowd2, Math.floor(crowd2 * (boss.share ?? 0.5)) + 1);
export const IDLE_S   = 300;
const lineOf          = (worker2: Worker) => (worker2.role === 'you' ? undefined : HIRES[worker2.role].line);
export const carryCap = (worker2: Worker) => worker2.cap ?? (HIRE_LOAD + HIRE_LOAD_UP * (lineOf(worker2) ? fightState.current.lines[lineOf(worker2)!].up : 1)) * (worker2.role === 'picker' ? PICKER_BASKET : 1);

export function ledgeSpot(ing: Ing): XZ
{
    return { x: LEDGE[ing].x, z: POT_PAD.z - 0.3 };
}

function planLine(worker2: Worker, ing: Ing): Step[] | null
{
    const ms  = fightState.current.lines[ing].m;
    const cap = carryCap(worker2);

    if (!ms.length || (ing === 'mush' && !growOpen()))
    {
        return null;
    }

    return finishOrder();

    function finishOrder()
    {
        if (fightState.current.pantry[ing] < LEDGE_CAP * SET_OFF)
        {
            const makeOrder = () =>
            {
                const collectFilter = () =>
                {
                    const result = [];

                    for (const candidate of ms.map((machine, i) => [i, doneCount(ing, machine)]))
                    {
                        const [, distance] = candidate;

                        if (distance > 0)
                        {
                            result.push(candidate);
                        }
                    }

                    return result;
                };

                const order = collectFilter().sort((first, second) => second[1] - first[1]);
                const total = order.reduce((total2, [, distance]) => total2 + distance, 0);

                return { order, total };
            };

            const { order, total } = makeOrder();

            if (total && (total >= Math.min(cap, ing === 'mush' ? 2 : 3) || fightState.current.pantry[ing] < PER_BATCH))
            {
                const makeSteps = () =>
                {
                    const steps: Step[] = [];

                    const addAddPick = () =>
                    {
                        let want = cap;

                        const addPick = () =>
                        {
                            for (const [i] of order)
                            {
                                if (want <= 0)
                                {
                                    break;
                                }

                                steps.push({ to: machinePad(ing, i, ms.length), act: 'pick', k: ing, i });
                                want -= doneCount(ing, ms[i]);
                            }

                            steps.push({ to: ledgeSpot(ing), act: 'ledge', k: ing });
                        };

                        addPick();
                    };

                    addAddPick();

                    return steps;
                };

                const steps = makeSteps();

                return steps;
            }
        }

        if (ing === 'mush')
        {
            return null;
        }

        // fetch raw ones from the bin, and fill as many machines as one armful covers
        const collectFilter2 = () =>
        {
            const result = [];

            for (const candidate of ms.map((machine, i) => [i, freeCount(ing, machine) - machine.coming]))
            {
                const [, item] = candidate;

                if (item > 0)
                {
                    result.push(candidate);
                }
            }

            return result;
        };

        const order = collectFilter2().sort((first, second) => second[1] - first[1]);

        if (!order.length)
        {
            return null;
        }

        const plan: [number, number][] = [];
        let left                       = cap;

        addPlan();

        function addPlan()
        {
            for (const [i, item] of order)
            {
                if (left <= 0)
                {
                    break;
                }

                const count = Math.min(left, item);
                plan.push([i, count]);
                ms[i].coming += count;
                left -= count;
            }
        }

        const steps: Step[] = [{ to: BIN_PADS[ing], act: 'bin', k: ing, n: cap - left }];

        return finishFill();

        function finishFill()
        {
            for (const [i, count2] of plan)
            {
                steps.push({ to: machinePad(ing, i, ms.length), act: 'fill', k: ing, i, n: count2 });
            }

            steps.push({ to: machinePad(ing, plan[plan.length - 1][0], ms.length), act: 'drop' });

            return steps;
        }
    }
}

const planBowls = (): Step[] => [{ to: COUNTER_PAD, act: 'take' }, { to: BAR_PAD, act: 'stall' }];

function thinkYou(worker2: Worker): Step[] | null
{
    const opts: [number, () => Step[] | null][] = [];
    const stallLow                              = fightState.current.stall.length < STALL_LOW_STALL_LENGTH;
    const rush                                  = !!fightState.current.rush && !fightState.current.rush.done;

    addFight22();

    function addFight22()
    {
        if (!fightState.current.hires.attendant && !fightState.current.slide && fightState.current.counter.length && fightState.current.stall.length < STALL_CAP)
        {
            opts.push([3 + (stallLow ? 4 : 0) + (rush ? 4 : 0) + fightState.current.counter.length * 0.2, planBowls]);
        }

        if (!fightState.current.hires.cook && canCook() && !potFull())
        {
            opts.push([3 + (fightState.current.counter.length < BATCH ? 3 : 0), () => [{ to: POT_PAD, act: 'cook' }]]);
        }

        for (const ing of inPot())
        {
            const chooseThinkYou = () =>
            {
                if (ing === 'rice')
                {
                    return 'washer';
                }

                if (ing === 'fish')
                {
                    return 'salter';
                }

                return 'picker';
            };

            if (fightState.current.hires[chooseThinkYou()])
            {
                continue;
            }

            const choosePush = () =>
            {
                if (ing === 'rice')
                {
                    return 0.2;
                }

                if (ing === 'fish')
                {
                    return 0.1;
                }

                return 0;
            };

            opts.push([2 + (fightState.current.pantry[ing] < 2 ? 3 : 0) + (choosePush()), () => planLine(worker2, ing)]);
        }
    }

    opts.sort((first, second) => second[0] - first[0]);

    for (const [, callback] of opts)
    {
        const point = callback();

        if (point)
        {
            return point;
        }
    }

    return null;
}

export function think(worker2: Worker): Step[] | null
{
    // ready ones still in their arms go to the ledge first, when there's room for them
    const carry2 = worker2.carry;

    if (carry2 && carry2.k !== 'bowl' && carry2.ready)
    {
        return fightState.current.pantry[carry2.k] < LEDGE_CAP ? [{ to: ledgeSpot(carry2.k), act: 'ledge', k: carry2.k }] : null;
    }

    if (worker2.role === 'you')
    {
        return thinkYou(worker2);
    }

    const ing = lineOf(worker2);

    if (ing)
    {
        return planLine(worker2, ing);
    }

    if (worker2.role === 'cook')
    {
        return [{ to: COOK_AT, act: 'cook' }];
    }

    // (the attendant carries bowls till the bowl line's in, then works its motor)
    return !fightState.current.slide && fightState.current.counter.length && fightState.current.stall.length < STALL_CAP ? planBowls() : null;
}

export function openDoors()
{
    if (!fightState.current.quiet)
    {
        return;
    }

    fightState.current.quiet = false;

    if (fightState.current.rush)
    {
        return;
    }

    fightState.current.bout = freshBout(fightState.current.bout.n);

    if (fightState.real)
    {
        on.bout('prep');
    }
}
