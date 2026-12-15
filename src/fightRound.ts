import { boost } from './economy';
import { cellarWay, homeOf, type Ing } from './cellarPlan';
import { ARRIVE, BATCH, BOUT, DWELL, FINISH, HAND_STEP, ING, PER_BATCH, REACH, STALL_CAP, UPD_WORKER_THRESHOLD, UPD_WORKER_WORKER2_IDLE_THRESHOLD, WALK, WORST_SHORT_RIGHT_SHORT_THRESHOLD, batchBowls, bossOf, bowlPrice, canCook, crowdNow, fightState, growOpen, inPot, nextBoss, on, potFull, practiceDue, sold, syncMachines, type Boss, type Carry, type Rush, type Worker, type WorkerRole, updMachines } from './fightState';
import { IDLE_S, cookBatch, finishOf, ladle, restoShare, restoWants, slideBowls, think, toBeat, toSeats } from './fightPlans';
import { callIn, clamp, doAct, fightOver, fixOn, load, slamWith, toMove, updBout } from './fightActions';

function toResto(bowls: number)
{
    for (const ing of inPot())
    {
        fightState.current.pantry[ing] -= PER_BATCH;
    }

    const got = bowlPrice(growOpen()) * restoShare() * bowls;
    fightState.current.resto += bowls;
    fightState.current.cooked.push(fightState.current.t);
    fightState.current.earned.push([fightState.current.t, got]);
    made += got;

    if (fightState.real)
    {
        on.cooked();
        on.resto(bowls, got);
        on.earn(got, 'resto');
    }
}

export function tendPot(timer: { cookT: number }, dt: number, bowls = batchBowls())
{
    timer.cookT -= dt;

    if (timer.cookT > 0)
    {
        return true;
    }

    timer.cookT = 0.5;

    if (canCook() && !potFull())
    {
        cookBatch(bowls);

        return true;
    }

    if (canCook() && restoWants())
    {
        toResto(bowls);

        return true;
    }

    return false;
}

// ---------- the fans ----------
function sell(count: number)
{
    let got = 0;

    for (let i = 0; i < count && fightState.current.stall.length; i++)
    {
        got += bowlPrice(fightState.current.stall.shift()!);
        fightState.current.fed.push(fightState.current.t);

        if (fightState.real)
        {
            sold.n++;
        }
    }

    fightState.current.earned.push([fightState.current.t, got]);
    made += got;

    if (fightState.real && got)
    {
        on.earn(got, 'bowls');
    }

    return got;
}

function updFans()
{
    const bout2 = fightState.current.bout;

    if (fightState.current.rush || fightState.current.quiet || bout2.phase !== 'prep')
    {
        return;
    }

    if (bout2.crowd < 0)
    {
        bout2.crowd = crowdNow();
    }

    const due = Math.min(bout2.crowd, Math.floor(bout2.crowd * Math.min(1, bout2.t / (BOUT.prep * ARRIVE)) + 1e-9));

    while (bout2.came < due)
    {
        bout2.came++;
        fightState.current.queue.push(fightState.current.t);
    }

    let count = 0;

    while (count < fightState.current.queue.length && count < fightState.current.stall.length && fightState.current.t - fightState.current.queue[count] >= REACH - 1e-9)
    {
        count++;
    }

    if (count)
    {
        fightState.current.queue.splice(0, count);
        sell(count);
        bout2.fed += count;
    }
}

export const fixFee = (boss: Boss, cut: number) => boss.stake * cut;

export function setFix({ cut, caught }: { cut: number; caught: boolean })
{
    if (!nextBoss() || practiceDue() || fightState.current.rush || fightState.current.called || fixOn())
    {
        return false;
    }

    fightState.current.den.eddie = { boss: fightState.current.beaten, cut: clamp(Math.round(cut), 1, 5), caught };

    return true;
}

export const canRing = () => !!nextBoss() && !fightState.current.rush && !fightState.current.called;

export function ringGong()
{
    if (!canRing())
    {
        return false;
    }

    if (fightState.real)
    {
        on.gong();
    }

    if (!seeOut())
    {
        callIn();
    }

    return true;
}

export function seeOut()
{
    const bout2 = fightState.current.bout;

    if (fightState.current.quiet || (bout2.phase !== 'fight' && bout2.phase !== 'pay'))
    {
        return false;
    }

    fightState.current.called = true;

    if (bout2.phase === 'fight')
    {
        bout2.tug = 1;
        fightOver();
    }

    return true;
}

function updRush(dt: number)
{
    const right = fightState.current.rush;

    if (!right || right.done)
    {
        return;
    }

    if (right.walk > 0)
    {
        right.walk = Math.max(0, right.walk - dt);

        return;
    }

    right.t += dt;
    const count = Math.min(fightState.current.stall.length, right.n - right.turned);

    const rushNow = right;
    advanceFight2();

    function advanceFight2()
    {
        if (count)
        {
            sell(count);
            rushNow.turned += count;
            rushNow.lastTurn = rushNow.t;
        }

        if (!fightState.current.stall.length)
        {
            rushNow.dryT += dt;

            if (!canCook())
            {
                for (const ing of inPot())
                {
                    if (fightState.current.pantry[ing] < PER_BATCH)
                    {
                        rushNow.short[ing] += dt;
                    }
                }
            }
        }
    }

    if (right.turned >= right.n || right.t >= bossOf(right.boss).bell)
    {
    // the stall shuts and his crowd sits down: as many turned as his strength (💪), and the champion wins
        right.done = true;
        right.win = right.turned >= toBeat(bossOf(right.boss), right.n);
        toSeats(right.win, finishOf(right));
    }
}

export function finish()
{
    const right = fightState.current.rush;
    const bout2 = fightState.current.bout;

    if (!right?.fin)
    {
        return null;
    }

    if (bout2.phase === 'fight')
    {
        return right.fin;
    }

    return bout2.phase === 'pay' && (right.fin.step !== 'slammed' || bout2.t < right.fin.holdAt + FINISH.before + 0.6) ? right.fin : null;
}

export function push()
{
    const fin2 = finish();

    if (!fin2 || fin2.step !== 'push')
    {
        return null;
    }

    fin2.n = Math.min(FINISH.need, fin2.n + 1);

    if (fin2.n >= FINISH.need)
    {
        toMove(fin2);
    }

    return fin2.n;
}

export const slamOn     = (fin2 = finish()) => !!fin2 && fin2.step === 'move' && fightState.current.bout.phase === 'pay' && fin2.holdAt >= 0 && fightState.current.bout.t >= fin2.holdAt - FINISH.slowFor;
export const slamLanded = (fin2 = finish()) => !!fin2 && fin2.step === 'slammed' && fin2.slam > 0 && fightState.current.bout.t >= fin2.holdAt + FINISH.before;

export function slamDown()
{
    const fin2 = finish();

    if (!fin2 || !slamOn(fin2))
    {
        return null;
    }

    // (seconds of the player's from the moment it holds: before it, by the slow motion still to run)
    const distance = fin2.held >= 0 ? fin2.held : (fin2.holdAt - fightState.current.bout.t) / FINISH.slow;
    slamWith(fin2, distance <= FINISH.perfect ? 2 : 1);

    return fin2.slam;
}

export const worstShort = (right: Rush) => ING.filter(ing => right.short[ing] > WORST_SHORT_RIGHT_SHORT_THRESHOLD).sort((ing, second) => right.short[second] - right.short[ing])[0] ?? null;
export const needRate   = (boss: Boss, crowd2 = boss.crowd) => Math.ceil(Math.max(0, toBeat(boss, crowd2) - STALL_CAP) * 60 / boss.bell / BATCH);
// ---------- the forecast ----------
export interface Forecast { boss: Boss; turned: number; worst: Ing | null; at: number }
export interface You { x: number; z: number; speed: number; cap: number; carry: Carry | null }
// Where the player is now, for the forecast (the game sets it; without it, the forecast is the crew alone).
export const you = { now: (): You | null => null };
let made         = 0;

export function idleRate()
{
    if (fightState.current.rush || fightState.current.called)
    {
        return 0;
    }

    const was   = fightState.current;
    const made0 = made;
    fightState.current = structuredClone(was);
    fightState.real = false;

    try
    {
        for (let time2 = 0; time2 < IDLE_S; time2 += 0.05)
        {
            step(0.05);
        }

        return (made - made0) / IDLE_S;
    }
    finally
    {
        fightState.current = was;
        fightState.real = true;
        made = made0;
    }
}

export const handsFree = () => !!(fightState.current.hires.washer && fightState.current.hires.salter && (!!fightState.current.hires.attendant || fightState.current.slide) && (!growOpen() || fightState.current.hires.picker));

export function worker(role: WorkerRole): Worker
{
    const at = role === 'you' ? { x: 0, z: 0 } : homeOf(role, fightState.current.slide);

    return { role, x: at.x, z: at.z, h: 0, moving: false, path: [], steps: [], carry: null, dwell: 0, cooking: 0, cookT: 0, idle: 0 };
}

function updWorker(worker2: Worker, dt: number)
{
    worker2.moving = false;

    if (worker2.cooking > 0)
    {
        worker2.cooking -= dt;

        if (worker2.role === 'cook' || worker2.stay)
        {
            tendPot(worker2, dt);
        }
        else if (!tendPot(worker2, dt))
        {
            worker2.cooking = 0;
        }

        return;
    }

    if (worker2.dwell > 0)
    {
        worker2.dwell -= dt;

        return;
    }

    return finishAdvanceWorker22();

    function finishAdvanceWorker22()
    {
        if (!worker2.path.length)
        {
            if (worker2.steps.length)
            {
                const step2 = worker2.steps.shift()!;

                if (step2.done)
                {
                // (a job called off still sends back what was promised to the machines)
                    const advanceBefore = () =>
                    {
                        const before   = load(worker2);
                        const ledge    = ING.reduce((total2, ing) => total2 + fightState.current.pantry[ing], 0);
                        const machines = fightState.current.lines.rice.m.concat(fightState.current.lines.fish.m).reduce((total2, machine) => total2 + machine.items.length, 0);

                        if (!doAct(worker2, step2))
                        {
                            for (const step3 of worker2.steps)
                            {
                                if (step3.act === 'fill')
                                {
                                    fightState.current.lines[step3.k!].m[step3.i!].coming = Math.max(0, fightState.current.lines[step3.k!].m[step3.i!].coming - step3.n!);
                                }
                            }

                            worker2.steps = [];
                        }

                        // (the player picks things up and puts them down one at a time, as cellarHands.ts has them do)
                        const moved = worker2.role !== 'you' ? 0 : Math.max(Math.abs(load(worker2) - before), Math.abs(ING.reduce((total2, ing) => total2 + fightState.current.pantry[ing], 0) - ledge),
                            Math.abs(fightState.current.lines.rice.m.concat(fightState.current.lines.fish.m).reduce((total2, machine) => total2 + machine.items.length, 0) - machines));
                        worker2.dwell = DWELL + moved * HAND_STEP;
                    };

                    advanceBefore();

                    return;
                }

                step2.done = true;
                worker2.steps.unshift(step2);
                worker2.path = cellarWay(worker2, step2.to);

                return;
            }

            const advanceWorker2 = () =>
            {
                const plan = think(worker2);

                if (plan)
                {
                    worker2.steps = plan;
                    worker2.idle = 0;
                }
                else
                {
                    worker2.idle += dt;

                    if (worker2.idle > UPD_WORKER_WORKER2_IDLE_THRESHOLD && worker2.role !== 'you')
                    {
                        worker2.idle = 0;
                        const home = homeOf(worker2.role, fightState.current.slide);

                        if (Math.hypot(worker2.x - home.x, worker2.z - home.z) > UPD_WORKER_THRESHOLD)
                        {
                            worker2.path = cellarWay(worker2, home);
                        }
                    }
                }
            };

            advanceWorker2();

            return;
        }

        advanceWorker22();

        function advanceWorker22()
        {
            const point    = worker2.path[0];
            const dx       = point.x - worker2.x;
            const dz       = point.z - worker2.z;
            const distance = Math.hypot(dx, dz);
            const value    = (worker2.speed ?? WALK * boost('cellarcrew')) * dt;
            worker2.moving = true;

            if (distance <= value)
            {
                worker2.x = point.x;
                worker2.z = point.z;
                worker2.path.shift();
            }
            else
            {
                worker2.x += dx / distance * value;
                worker2.z += dz / distance * value;
                worker2.h = Math.atan2(dx, dz);
            }
        }
    }
}

export function step(dt: number)
{
    fightState.current.t += dt;

    if (fightState.current.bonus.t > 0 && (fightState.current.bonus.t -= dt) <= 0)
    {
        fightState.current.bonus = { pct: 0, t: 0 };
    }

    syncMachines();
    updMachines(dt);
    ladle(dt);
    slideBowls(dt);

    for (const worker2 of fightState.current.crew)
    {
        updWorker(worker2, dt);
    }

    updFans();
    updRush(dt);
    // once a second, note whether the pot sat idle with nowhere to put its bowls
    fightState.current.fullAcc += dt;

    addFight2();

    function addFight2()
    {
        if (fightState.current.fullAcc >= 1)
        {
            fightState.current.fullAcc -= 1;

            if (potFull() && canCook())
            {
                fightState.current.full.push(fightState.current.t);
            }
        }

        const old = fightState.current.t - 60;

        for (const first of [fightState.current.fed, fightState.current.cooked, fightState.current.full])
        {
            while (first.length && first[0] < old)
            {
                first.shift();
            }
        }

        while (fightState.current.earned.length && fightState.current.earned[0][0] < old)
        {
            fightState.current.earned.shift();
        }
    }

    updBout(dt);
}
