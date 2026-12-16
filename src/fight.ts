import { machineCost as costOfNext } from './ecs/cellarNumbers';

export type { Ing } from './ecs/cellarPlan';
import { BAR_PAD, type Ing, MAX_MACHINES, POT_PAD } from './ecs/cellarPlan';
import { BONUS_S, BONUS_TIERS, BOSSES, COUNTER_CAP, FINISHES, FORECAST_THRESHOLD, HIRES, ING, LEDGE_CAP, MACH, POT_CAP, REHEARSE_STEP_COUNT, REHEARSE_STEP_COUNT_2, STALL_CAP, TIERS, blank, doneCount, fc, fightState, freeCount, freshBout, nextBoss, syncMachines, type Boss, type Fight, type Line, type Machine, type Role, type ShowRun, type Worker } from './fightState';

export { ING, ICON, WANT, NAME, CHIP, type MachineKind, MACH, type Boss, BOSSES, PRACTICE, bossOf, TIERS, WALK_IN, PER_BATCH, BATCH, POT_CAP, COUNTER_CAP, STALL_CAP, LEDGE_CAP, LADLE, SLIDE, SLIDE_COST, SLIDE_BEAT, FAST_SLIDE, FAST_COST, FAST_BEAT, RESTO_SHARE, HALL_SHARE, HALL_COST, MAMA_COST, MAMA_BEAT, BONUS_S, BONUS_TIERS, PRICE, CUT, type Role, type WorkerRole, HIRES, UPS, MACH_COST, MACH_STEP, TIER_COST, TIER_BEAT, BUYOUT, BOUT, LANDS, HURRY, FINISHER_PAY, EPIC_PAY, epic, payLen, SLAM, FINISH, type Fin, REACH, type Machine, type Line, type Carry, type Worker, type Rush, type Phase, type Bout, type Finish, FINISHES, type Fight, type Den, type ShowRun, type Loan, type Pile, blank, currentFight, on, type Built, resetFight, mach, growOpen, inPot, nextBoss, owedPractice, practiceDue, canCook, batchBowls, canShow, showsDone, showResult, potFull, poured, sold, kitchenRate, strength, seats, crowdNow, listPrice, bowlPrice, perMinute, lineCap, potWaits, doneCount, freeCount, lineRoom, sides } from './fightState';
import { ledgeSpot, openDoors } from './fightPlans';

export { RESTO_OPENS, restoShare, restoOpen, restoLevel, restoWants, canCookNow, slid, TIGHT, finishOf, grand, toBeat, carryCap } from './fightPlans';
import { clamp, startRush } from './fightActions';

export { FIX, keptHome, fixOn, finishers, ringRate } from './fightActions';
import { handsFree, seeOut, step, tendPot, type Forecast, type You, worker, worstShort, you } from './fightRound';

export { fixFee, setFix, canRing, ringGong, finish, push, slamOn, slamLanded, slamDown, worstShort, needRate, type Forecast, type You, you, idleRate, step } from './fightRound';

export function forecast(kept = 0, { bonus = 0, need }: { bonus?: number; need?: number } = {}): Forecast | null
{
    const boss = nextBoss();

    if (!boss || fightState.current.rush || fightState.current.called)
    {
        return null;
    }

    const key  = `${kept}|${bonus}|${need ?? ''}`;
    const was0 = fc.get(key);

    if (was0 && stillValid())
    {
        return was0.v;
    }

    const me   = you.now();
    const runs = [rehearse({ boss, kept, bonus, me, atPot: false })];

    if (me && handsFree() && !(need !== undefined && runs[0].turned < need))
    {
        runs.push(rehearse({ boss, kept, bonus, me, atPot: true }));
    }

    const forecast2 = runs.reduce((first, second) => (second.turned < first.turned ? second : first));
    fc.set(key, { t: fightState.current.t, i: fightState.current.beaten, v: forecast2 });

    return forecast2;

    function stillValid()
    {
        return was0 && was0.i === fightState.current.beaten && was0.v.boss === boss && fightState.current.t - was0.t < FORECAST_THRESHOLD && fightState.current.t >= was0.t;
    }
}

function rehearse({ boss, kept, bonus, me, atPot }: { boss: Boss; kept: number; bonus: number; me: You | null; atPot: boolean }): Forecast
{
    const was = fightState.current;
    fightState.current = structuredClone(was);
    fightState.real = false;

    try
    {
        const addWorker2 = () =>
        {
            if (bonus)
            {
                fightState.current.bonus = { pct: bonus, t: BONUS_S };
            }

            if (me)
            {
            // (a little slower than they walk: nobody plays a rush perfectly, and "Ready" has to be a promise the gong keeps)
                const worker2: Worker = { ...worker('washer'), role: 'you', x: me.x, z: me.z, speed: me.speed, cap: me.cap, carry: me.carry ? structuredClone(me.carry) : null, stay: atPot };
                // first, whatever's in their arms where it goes
                const carry2 = worker2.carry;

                if (carry2?.k === 'bowl')
                {
                    worker2.steps = [{ to: BAR_PAD, act: 'stall' }];
                }
                else if (carry2?.ready)
                {
                    worker2.steps = [{ to: ledgeSpot(carry2.k), act: 'ledge', k: carry2.k }];
                }
                else
                {
                    worker2.carry = null;
                }

                if (atPot)
                {
                    worker2.steps.push({ to: POT_PAD, act: 'cook' });
                }

                fightState.current.crew.push(worker2);
            }
        };

        addWorker2();

        if (seeOut())
        {
            fightState.current.den.eddie = { boss: -1, cut: 0, caught: false };

            for (let index = 0; index < REHEARSE_STEP_COUNT && fightState.current.called; index++)
            {
                step(0.05);
            }

            fightState.current.rush!.n -= kept;
            fightState.current.rush!.kept = kept;
        }
        else
        {
            startRush(kept);
        }

        for (let index2 = 0; index2 < REHEARSE_STEP_COUNT_2 && !fightState.current.rush!.done; index2++)
        {
            step(0.05);
        }

        const right = fightState.current.rush!;

        return { boss, turned: right.turned, worst: worstShort(right), at: right.t };
    }
    finally
    {
        fightState.current = was;
        fightState.real = true;
    }
}

export function hire(role: Role)
{
    if (fightState.current.hires[role])
    {
        return;
    }

    fightState.current.hires[role] = true;
    fightState.current.crew.push(worker(role));
}

export function fillMachine(ing: Ing, i: number)
{
    const machine = fightState.current.lines[ing].m[i];

    if (!machine || ing === 'mush' || freeCount(ing, machine) - machine.coming <= 0)
    {
        return false;
    }

    machine.items.push(0);

    return true;
}

export function takeReady(ing: Ing, i: number)
{
    const machine = fightState.current.lines[ing].m[i];

    if (!machine || doneCount(ing, machine) <= 0)
    {
        return false;
    }

    if (ing === 'mush')
    {
        machine.ready--;
    }
    else
    {
        machine.items.splice(machine.items.findIndex(item => item >= 1), 1);
    }

    return true;
}

export function toLedge(ing: Ing)
{
    if (fightState.current.pantry[ing] >= LEDGE_CAP)
    {
        return false;
    }

    fightState.current.pantry[ing]++;

    return true;
}

export function playerAtPot(dt: number)
{
    tendPot(fightState.current, dt);
}

export const takeBowl = (): boolean | undefined => fightState.current.counter.shift();

export function toStall(enabled: boolean)
{
    if (fightState.current.stall.length >= STALL_CAP)
    {
        return false;
    }

    fightState.current.stall.push(enabled);
    openDoors();

    return true;
}

export const machineCost = (ing: Ing) => costOfNext(ing, fightState.current.lines[ing].n);

export function addMachine(ing: Ing)
{
    const line2 = fightState.current.lines[ing];

    if (line2.n >= MAX_MACHINES)
    {
        return;
    }

    line2.n++;
    syncMachines();
}

export function upgradeLine(ing: Ing)
{
    const line2 = fightState.current.lines[ing];
    line2.up = 1;

    for (const machine of line2.m)
    {
        if (ing !== 'mush')
        {
            machine.items = machine.items.slice(0, MACH[ing][1].cap);
        }
    }
}

export function setTier(time2: number)
{
    fightState.current.tier = Math.max(fightState.current.tier, time2);
}

export function buyOut()
{
    fightState.current.boughtOut = true;
}

export function buySlide()
{
    fightState.current.slide = true;
}

export function buyFastSlide()
{
    fightState.current.fast = true;
}

export function buyMama()
{
    fightState.current.mama = true;
}

export function buyHall()
{
    fightState.current.hall = true;
}

export function saveFight(): Fight
{
    const fight3 = structuredClone(fightState.current);

    // (and a fix that held on it holds again next time: the player's paid for it)
    if (fight3.rush?.fix && !fight3.rush.fix.caught)
    {
        fight3.den.eddie = { boss: fight3.rush.boss, cut: fight3.rush.fix.cut, caught: false };
    }

    if (fight3.rush)
    {
        fight3.rush = null;
        fight3.queue = [];
        fight3.bout = freshBout(fight3.bout.n);
    }

    fight3.called = false;

    return fight3;
}

const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function showFrom(value: unknown): ShowRun | null
{
    const partial = value as Partial<ShowRun> | null;

    if (!partial || typeof partial !== 'object' || !isNum(partial.step) || !Array.isArray(partial.got) || !Array.isArray(partial.lines))
    {
        return null;
    }

    const nums = ({ first, count, lo, hi }: { first: unknown; count: number; lo: number; hi: number }) => (Array.isArray(first) ? first.filter(isNum).slice(0, count).map(x => clamp(x, lo, hi)) : []);

    return {
        step:  clamp(Math.floor(partial.step), 0, 4),
        got:   [0, 1, 2, 3].map(j => nums({ first: partial.got![j], count: 16, lo: -1, hi: 60 })),
        lines: nums({ first: partial.lines, count: 3, lo: 0, hi: 1 }),
    };
}

export function fightFrom(raw: unknown): Fight
{
    const second = blank();

    if (!raw || typeof raw !== 'object')
    {
        return second;
    }

    try
    {
        const partial = structuredClone(raw) as Partial<Fight>;
        const num     = (value: unknown, distance = 0) => (isNum(value) ? value : distance);
        const list    = <Item>(value: unknown, ok: (x: unknown) => boolean): Item[] => (Array.isArray(value) ? value.filter(ok) as Item[] : []);

        const collectMap = (): Iterable<readonly [PropertyKey, true]> =>
        {
            const result = [];

            for (const role2 of (Object.keys(HIRES) as Role[]).filter(role2 => partial.hires?.[role2]))
            {
                result.push([role2, true] as const);
            }

            return result;
        };

        function savedBonus()
        {
            return BONUS_TIERS.some(x => x.pct && x.pct === partial.bonus?.pct) && num(partial.bonus?.t) > 0 ? { pct: partial.bonus!.pct, t: clamp(num(partial.bonus?.t), 0, BONUS_S) } : second.bonus;
        }

        function savedDen(): Fight['den']
        {
            return {
                // (a game saved before the doorman's door: the way's open already, if the second boss was beaten)
                book:  typeof partial.den?.book === 'boolean' ? partial.den.book : num(partial.beaten) >= 2,
                way:   typeof partial.den?.way === 'boolean' ? partial.den.way : num(partial.beaten) >= 2,
                door:  partial.den?.door === true, monte: { bout: Math.floor(num(partial.den?.monte?.bout, -1)), played: clamp(Math.floor(num(partial.den?.monte?.played)), 0, 99) },
                eddie: savedEddie(),
                ...denRecords(),
            };
        }

        function savedEddie()
        {
            return num(partial.den?.eddie?.cut) >= 1
                ? { boss: clamp(Math.floor(num(partial.den?.eddie?.boss, -1)), -1, BOSSES.length - 1), cut: clamp(Math.round(num(partial.den?.eddie?.cut)), 1, 5), caught: partial.den?.eddie?.caught === true }
                : second.den.eddie;
        }

        function denRecords()
        {
            return {
                scandal: { cut: clamp(Math.round(num(partial.den?.scandal?.cut)), 0, 5), bouts: clamp(Math.floor(num(partial.den?.scandal?.bouts)), 0, 3) },
                loan:    { owed: Math.max(0, num(partial.den?.loan?.owed)), total: Math.max(0, num(partial.den?.loan?.total), num(partial.den?.loan?.owed)) },

                met: acquaintances(),
            };
        }

        function acquaintances()
        {
            return partial.den?.met && typeof partial.den.met === 'object'
                ? { eddie: partial.den.met.eddie === true, harry: partial.den.met.harry === true, tommy: partial.den.met.tommy === true }
                : {
                    eddie: num(partial.den?.eddie?.cut) >= 1 || num(partial.den?.scandal?.bouts) > 0,
                    harry: num(partial.den?.loan?.owed) > 0,
                    tommy: num(partial.den?.monte?.bout, -1) >= 0,
                };

        }

        const fight3: Fight = {
            ...second,
            t:         Math.max(0, num(partial.t)),
            beaten:    clamp(Math.floor(num(partial.beaten)), 0, BOSSES.length), tier:      clamp(Math.floor(num(partial.tier)), 0, TIERS.length - 1),
            boughtOut: !!partial.boughtOut, practice:  partial.practice === true, sparred:   partial.sparred === true, quiet:     partial.quiet === true,
            hires:     Object.fromEntries(collectMap()),
            pantry:    Object.fromEntries(ING.map(ing => [ing, clamp(Math.floor(num(partial.pantry?.[ing])), 0, LEDGE_CAP)])) as Record<Ing, number>,
            pot:       list<boolean>(partial.pot, x => typeof x === 'boolean').slice(0, POT_CAP),
            counter:   list<boolean>(partial.counter, x => typeof x === 'boolean').slice(0, COUNTER_CAP),
            stall:     list<boolean>(partial.stall, x => typeof x === 'boolean').slice(0, STALL_CAP),
            queue:     list<number>(partial.queue, isNum),
            fed:       list<number>(partial.fed, isNum), cooked:    list<number>(partial.cooked, isNum), full:      list<number>(partial.full, isNum),
            fullAcc:   num(partial.fullAcc), earned:    list<[number, number]>(partial.earned, x => Array.isArray(x) && x.every(isNum)),
            seed:      clamp(Math.floor(num(partial.seed, 3)), 1, 2147483646), cookT:     0,
            bonus:     savedBonus(),
            show:      showFrom(partial.show),
            slide:     partial.slide === true, slideAcc:  0, fast:      partial.slide === true && partial.fast === true, // (a game saved before she was bought had her open with the slide)
            mama:      partial.slide === true && (typeof partial.mama === 'boolean' ? partial.mama : true), hall:      partial.hall === true, resto:     Math.max(0, Math.floor(num(partial.resto))),
            piles:     { bar: Math.max(0, num(partial.piles?.bar)), mama: Math.max(0, num(partial.piles?.mama)) },
            den:       savedDen(),

        };

        const addBout2 = () =>
        {
            for (const ing of ING)
            {
                const partial2 = (partial.lines?.[ing] ?? {}) as Partial<Line>;
                fight3.lines[ing] = {
                    n:  clamp(Math.floor(num(partial2.n, second.lines[ing].n)), 0, MAX_MACHINES), up: partial2.up ? 1 : 0,
                    m:  list<Partial<Machine>>(partial2.m, x => !!x && typeof x === 'object').map(partial3 => ({
                        items: list<number>(partial3.items, isNum).map(point => clamp(point, 0, 1)), coming: 0, ready: Math.max(0, Math.floor(num(partial3.ready))), p: clamp(num(partial3.p), 0, 1),
                    })),
                };
            }

            // a bout carries on where it was; a rush cut short by closing the page is called off (no win, no loss)
            if (partial.bout && ['prep', 'sit', 'fight', 'pay'].includes(partial.bout.phase))
            {
                const bout2 = partial.bout;
                fight3.bout = { ...second.bout, phase:  bout2.phase, t:      num(bout2.t), win:    !!bout2.win, tug:    clamp(num(bout2.tug), -1, 1), noise:  num(bout2.noise), n:      num(bout2.n),
                    crowd:  Math.floor(num(bout2.crowd, -1)), came:   Math.floor(num(bout2.came)), fed:    Math.floor(num(bout2.fed)), finish: FINISHES.includes(bout2.finish) ? bout2.finish : 'push' };
            }

            // the crew start their jobs over, from where they stand
            for (const role of Object.keys(fight3.hires) as Role[])
            {
                const partial3 = list<Partial<Worker>>(partial.crew, x => !!x && typeof x === 'object').find(x => x.role === role);
                const at       = worker(role);
                fight3.crew.push(partial3 && isNum(partial3.x) && isNum(partial3.z) ? { ...at, x: partial3.x, z: partial3.z } : at);
            }
        };

        addBout2();

        return fight3;
    }
    catch
    {
        return second;
    }
}
