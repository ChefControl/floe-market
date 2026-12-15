import { ATTENDANT_BOWLS, BOSSES, BOUT, FINISH, HURRY, LANDS, LEDGE_CAP, PER_BATCH, PRACTICE, SLAM, STALL_CAP, WALK_IN, bossOf, doneCount, fc, fightState, freeCount, freshBout, mach, nextBoss, on, payLen, practiceDue, sides, syncMachines, type Boss, type Fin, type Finish, type Rush, type Step, type Worker } from './fightState';
import { carryCap, openDoors, toSeats } from './fightPlans';

export const FIX      = { caught: [0.05, 0.15, 0.3, 0.5, 0.7], scandal: [1, 1, 2, 2, 3] };
export const keptHome = (boss: Boss, cut: number) => Math.round(boss.crowd * cut / 10);

export const fixOn = () =>
{
    const eddie2 = fightState.current.den.eddie;

    return nextBoss() && !practiceDue() && eddie2.boss === fightState.current.beaten && eddie2.cut > 0 ? eddie2 : null;
};

export function startRush(kept = 0, fix: Rush['fix'] = null)
{
    // (his crowd comes in, doors shut or not)
    fightState.current.quiet = false;
    fightState.current.rush = {
        boss:     practiceDue() ? -1 : fightState.current.beaten, n:        nextBoss()!.crowd - kept, turned:   0, walk:     WALK_IN, t:        0, lastTurn: 0, short:    { rice: 0, fish: 0, mush: 0 },
        dryT:     0, done:     false, win:      false, fix, kept, slam:     -1, fin:      null,
    };
    // his crowd takes the floor (a local bout's called off)
    fightState.current.queue = [];
    fightState.current.bout = { ...freshBout(fightState.current.bout.n), crowd: 0 };

    if (fightState.real)
    {
        on.rush(fightState.current.rush);
    }
}

export function callIn()
{
    const boss = nextBoss()!;

    const entry = fixOn();
    const fix   = entry ? { cut: entry.cut, caught: entry.caught } : null;
    fightState.current.den.eddie = { boss: -1, cut: 0, caught: false };

    if (fix?.caught)
    {
        fightState.current.den.scandal = { cut: fix.cut, bouts: FIX.scandal[fix.cut - 1] };
    }

    startRush(fix && !fix.caught ? keptHome(boss, fix.cut) : 0, fix);
    fc.clear();
}

function bossResult(right: Rush)
{
    if (!fightState.real)
    {
        return;
    }

    if (right.win && right.boss < 0)
    {
    // practice: his prize, and the first boss is next
        fightState.current.practice = false;
        fightState.current.sparred = true;
        on.earn(PRACTICE.prize * (1 + SLAM.bonus[Math.max(0, right.slam)]), 'prize');
    }
    else if (right.win)
    {
        const boss = BOSSES[right.boss];
        fightState.current.beaten++;
        on.earn(boss.prize * (1 + SLAM.bonus[Math.max(0, right.slam)]), 'prize');

        if (fightState.current.beaten === 1)
        {
            revealGrowRoom();
        }

        if (fightState.current.beaten === 2)
        {
            on.den();
        }
    }

    on.rushEnd(right);
}

export const finishers = { hitsOf: (_R: Rush, _f: Finish) => LANDS };

export function toMove(fin2: Fin)
{
    fin2.step = 'move';

    const choosePushed = (): number =>
    {
        if (fin2.n >= FINISH.need)
        {
            return 2;
        }

        if (fin2.n >= FINISH.half)
        {
            return 1;
        }

        return 0;
    };

    fin2.pushed = choosePushed();

    if (fin2.pushed > 0)
    {
        fightState.current.bout.finish = 'grand';
    }

    fightState.current.bout.t = BOUT.fight;
    fightOver();
    fin2.holdAt = Math.max(FINISH.slowFor + 0.3, finishers.hitsOf(fightState.current.rush!, fightState.current.bout.finish) - FINISH.before);
}

export function slamWith(fin2: Fin, other: number)
{
    fin2.step = 'slammed';
    fin2.slam = other;
    const right = fightState.current.rush!;

    const chooseSlam = (): number =>
    {
        if (fin2.pushed === 2 && other === 2)
        {
            return 2;
        }

        if (fin2.pushed >= 1 && other >= 1)
        {
            return 1;
        }

        return 0;
    };

    right.slam = chooseSlam();

    if (fightState.real && right.slam > 0)
    {
        on.earn(bossOf(right.boss).prize * SLAM.bonus[right.slam], 'prize');
    }
}

export function ringRate()
{
    const fin2  = fightState.current.rush?.fin;
    const bout2 = fightState.current.bout;

    if (!fin2)
    {
        return 1;
    }

    if (bout2.phase === 'fight')
    {
        return 0;
    }

    if (bout2.phase !== 'pay' || fin2.holdAt < 0)
    {
        return 1;
    }

    if (fin2.step === 'move')
    {
        if (bout2.t >= fin2.holdAt)
        {
            return 0;
        }

        if (bout2.t >= fin2.holdAt - FINISH.slowFor)
        {
            return FINISH.slow;
        }

        return 1;
    }

    return fin2.step === 'slammed' && bout2.t < fin2.holdAt + FINISH.before ? FINISH.fast : 1;
}

function updFinish(dt: number)
{
    const right = fightState.current.rush;
    const bout2 = fightState.current.bout;

    if (!right)
    {
        return;
    }

    if (bout2.phase === 'fight' && !right.fin && right.win && bout2.t >= FINISH.at)
    {
        right.fin = { t: 0, step: 'push', n: 0, pushed: 0, holdAt: -1, held: -1, slam: -1 };
    }

    const fin2 = right.fin;

    if (!fin2)
    {
        return;
    }

    fin2.t += dt;

    const finisher = fin2;
    advanceFin2();

    function advanceFin2()
    {
        if (finisher.step === 'push' && bout2.phase === 'fight' && finisher.t > FINISH.settle)
        {
            finisher.n = Math.max(0, finisher.n - FINISH.back * Math.min(dt, finisher.t - FINISH.settle));

            if (finisher.t >= FINISH.settle + FINISH.push)
            {
                toMove(finisher);
            }
        }
        else if (finisher.step === 'move' && bout2.phase === 'pay' && finisher.holdAt >= 0 && bout2.t >= finisher.holdAt)
        {
            finisher.held = Math.max(0, finisher.held) + dt;

            if (finisher.held > FINISH.holdFor)
            {
                slamWith(finisher, 0);
            }
        }
    }
}

function revealGrowRoom()
{
    fightState.current.lines.mush.n = Math.max(fightState.current.lines.mush.n, 1);
    syncMachines();

    for (const machine of fightState.current.lines.mush.m)
    {
        machine.ready = mach('mush').cap;
    }

    fightState.current.pantry.mush = Math.max(fightState.current.pantry.mush, PER_BATCH);
    on.grow();
}

export function doAct(worker2: Worker, st: Step): boolean
{
    const ing = st.k!;
    const ms  = st.k ? fightState.current.lines[ing].m : [];

    function takeBowls()
    {
        const count2 = Math.min(worker2.cap ?? ATTENDANT_BOWLS, fightState.current.counter.length, STALL_CAP - fightState.current.stall.length);

        if (!count2)
        {
            return false;
        }

        worker2.carry = { k: 'bowl', bowls: fightState.current.counter.splice(0, count2) };

        return true;
    }

    function pickIngredients()
    {
        const makeMachine2 = () =>
        {
            const makeMachine = () =>
            {
                const machine = ms[st.i!];

                const makeHave = () =>
                {
                    const have = worker2.carry && worker2.carry.k !== 'bowl' ? worker2.carry.n : 0;

                    return have;
                };

                const have = makeHave();

                return { machine, have };
            };

            const { machine, have } = makeMachine();
            const count             = Math.min(carryCap(worker2) - have, doneCount(ing, machine));

            return { machine, have, count };
        };

        const { machine, have, count } = makeMachine2();

        if (count <= 0)
        {
            return true;
        }

        const applyMush = () =>
        {
            if (ing === 'mush')
            {
                machine.ready -= count;
            }
            else
            {
                let left = count;
                machine.items = machine.items.filter(item => !(item >= 1 && left-- > 0));
            }

            worker2.carry = { k: ing, ready: true, n: have + count };
        };

        applyMush();

        return true;
    }

    function stockLedge()
    {
        // (what doesn't fit on the ledge stays in their arms, for when there's room)
        if (!worker2.carry || worker2.carry.k === 'bowl')
        {
            return true;
        }

        const carried = worker2.carry;

        const applyPut = () =>
        {
            const put = Math.min(carried.n, LEDGE_CAP - fightState.current.pantry[ing]);
            fightState.current.pantry[ing] += put;
            carried.n -= put;

            if (carried.n <= 0)
            {
                worker2.carry = null;
            }
        };

        applyPut();

        return true;
    }

    function fillMachine()
    {
        const machine2 = ms[st.i!];
        machine2.coming = Math.max(0, machine2.coming - st.n!);

        if (!worker2.carry || worker2.carry.k === 'bowl')
        {
            return true;
        }

        const carried = worker2.carry;

        const addPut = () =>
        {
            const put = Math.min(freeCount(ing, machine2), st.n!, carried.n);

            for (let j = 0; j < put; j++)
            {
                machine2.items.push(0);
            }

            carried.n -= put;

            if (carried.n <= 0)
            {
                worker2.carry = null;
            }
        };

        addPut();

        return true;
    }

    switch (st.act)
    {
        case 'pick':
            return pickIngredients();

        case 'ledge':
            return stockLedge();

        case 'bin':
            worker2.carry = { k: ing, ready: false, n: st.n! };

            return true;
        case 'fill':
            return fillMachine();

        case 'drop':
            worker2.carry = null;

            return true;

        case 'cook':
            worker2.cooking = worker2.role === 'cook' || worker2.stay ? Infinity : 3.5;

            return true;
        case 'take':
            return takeBowls();

        case 'stall':
            if (worker2.carry?.k === 'bowl')
            {
                const carried = worker2.carry;

                const addRoom = () =>
                {
                    const room = STALL_CAP - fightState.current.stall.length;
                    fightState.current.stall.push(...carried.bowls.slice(0, room));
                    fightState.current.counter.unshift(...carried.bowls.slice(room));

                    if (room > 0 && carried.bowls.length)
                    {
                        openDoors();
                    }
                };

                addRoom();
            }

            worker2.carry = null;

            return true;
    }
}

export const load = (worker2: Worker) =>
{
    const chooseLoad = () =>
    {
        if (!worker2.carry)
        {
            return 0;
        }

        if (worker2.carry.k === 'bowl')
        {
            return worker2.carry.bowls.length;
        }

        return worker2.carry.n;
    };

    return (chooseLoad());
};

// ---------- the bouts: locals as the free show between boss nights ----------
const rnd          = () => (fightState.current.seed = (fightState.current.seed * 16807) % 2147483647) / 2147483647;
const ease         = (factor: number) => factor * factor * (3 - 2 * factor);
export const clamp = (value: number, first: number, second: number) => Math.max(first, Math.min(second, value));

export function updBout(dt: number)
{
    const bout2 = fightState.current.bout;
    const right = fightState.current.rush;

    // (the doors still shut: no local fight yet, its preparation waiting at its start)
    if (fightState.current.quiet && !right)
    {
        bout2.t = 0;

        return;
    }

    // (a win's finish holds and slows the ring's clock while its scene plays)
    bout2.t += dt * ringRate();
    updFinish(dt);

    // (a boss called in by the gong waits on this local's result: after the fall it hurries)
    if (fightState.current.called && bout2.phase === 'pay' && bout2.t > LANDS)
    {
        bout2.t += dt * (HURRY - 1);
    }

    // (a boss's preparation lasts until his bell: updRush)
    advanceBout22();

    function advanceBout22()
    {
        if (bout2.phase === 'prep' && !right && bout2.t >= BOUT.prep)
        {
            // the stall shuts: the hungry go home, and the champion wins the free show
            fightState.current.queue = [];
            toSeats(true);
        }
        else if (bout2.phase === 'sit' && bout2.t >= BOUT.sit)
        {
            bout2.phase = 'fight';
            bout2.t = 0;
            bout2.noise = rnd() * 6;

            if (fightState.real)
            {
                on.bout('fight');
            }
        }
        else if (bout2.phase === 'fight' && !right?.fin)
        {

            const advanceBout2 = () =>
            {
                const { yours, theirs } = sides();
                const all               = Math.max(1, yours + theirs);
                const line              = all * (right ? bossOf(right.boss).share ?? 0.5 : 0.5);
                const lean              = (yours - line) / all * 0.7;
                // (a tight one goes the other way first: the winner's driven back to his own straw, and turns it there at the end)
                const factor = bout2.t / BOUT.fight;
                const target = (bout2.win ? 1 : -1) * (bout2.finish === 'tight' ? -0.85 : 1);
                const wobble = Math.sin(bout2.t * 1.7 + bout2.noise) * 0.4 * (1 - factor);
                bout2.tug = clamp(lean + wobble + (target - lean) * ease(clamp((factor - 0.35) / 0.6, 0, 1)), -1, 1);

                if (bout2.t >= BOUT.fight)
                {
                    fightOver();
                }
            };

            advanceBout2();
        }
        else if (bout2.phase === 'pay' && bout2.t >= payLen())
        {
            // the fans go home, and the next ones come in (or the boss the gong called, his crowd)
            const advanceFight22 = () =>
            {
                fightState.current.rush = null;
                fightState.current.queue = [];
                fightState.current.bout = freshBout(bout2.n);

                if (fightState.current.called)
                {
                    fightState.current.called = false;
                    callIn();
                }
                else if (fightState.real)
                {
                    on.bout('prep');
                }
            };

            advanceFight22();
        }
    }
}

export function fightOver()
{
    const bout2 = fightState.current.bout;
    const right = fightState.current.rush;
    bout2.phase = 'pay';
    bout2.t = 0;
    bout2.n++;

    if (right)
    {
        bossResult(right);
    }
    // (a local bout over: one fewer for a scandal to last)
    else if (fightState.current.den.scandal.bouts > 0)
    {
        fightState.current.den.scandal.bouts--;
    }

    if (fightState.real)
    {
        on.bout('pay');
    }
}
