// The cellar's crew: what each of them does next, how they get there, and doing it.
import { ATTENDANT_BOWLS, BATCH, DWELL, HAND_STEP, HIRES, ING, LEDGE_CAP, PER_BATCH, SET_OFF, STALL_CAP, type Role, type WorkerRole } from './cellarNumbers';
import { BAR_PAD, BIN_PADS, cellarWay, COOK_AT, COUNTER_PAD, homeOf, LEDGE, machinePad, POT_PAD, type Ing } from './cellarPlan';
import { canCook, growOpen, inPot, openDoors, potFull, type Cellar } from './cellar';
import { carryCap, countDone, countFree, crewSpeed, tendPot } from './cellarKitchen';
import type { Fight, Step, Worker } from './fightRecord';
import type { Spot } from './marketPlan';

const AT_THE_POT     = 3.5;
const STALL_IS_LOW   = 6;
const GO_HOME_AFTER  = 2.5;
const NEAR_HOME      = 0.3;
const WORTH_THE_TRIP = { rice: 3, fish: 3, mush: 2 };
const WHO_WORKS      = { rice: 'washer', fish: 'salter', mush: 'picker' } as const;
const FIRST_OF_ALL   = { rice: 0.2, fish: 0.1, mush: 0 };

export function newWorker(fight: Fight, role: WorkerRole): Worker
{
    const at = role === 'you' ? { x: 0, z: 0 } : homeOf(role, fight.slide);

    return { role, x: at.x, z: at.z, h: 0, moving: false, path: [], steps: [], carry: null, dwell: 0, cooking: 0, cookT: 0, idle: 0 };
}

export function hire(fight: Fight, role: Role)
{
    if (!fight.hires[role])
    {
        fight.hires[role] = true;
        fight.crew.push(newWorker(fight, role));
    }
}

// Whether the crew needs no help from the player, so they can stay at the pot.
export const handsFree = (fight: Fight) => !!(fight.hires.washer && fight.hires.salter && (!!fight.hires.attendant || fight.slide) && (!growOpen(fight) || fight.hires.picker));

// ---------- what to do next ----------
export const ledgeSpot = (ing: Ing): Spot => ({ x: LEDGE[ing].x, z: POT_PAD.z - 0.3 });

const bowlRun = (): Step[] => [{ to: COUNTER_PAD, act: 'take' }, { to: BAR_PAD, act: 'stall' }];

const needsCarrying = ({ slide, counter, stall }: Fight) => !slide && counter.length > 0 && stall.length < STALL_CAP;

function think(fight: Fight, worker: Worker): Step[] | null
{
    const { carry, role } = worker;

    // ready ones still in their arms go to the ledge first, when there's room for them
    if (carry && carry.k !== 'bowl' && carry.ready)
    {
        return fight.pantry[carry.k] < LEDGE_CAP ? [{ to: ledgeSpot(carry.k), act: 'ledge', k: carry.k }] : null;
    }

    if (role === 'you')
    {
        return helpOut(fight, worker);
    }

    const { line } = HIRES[role];

    if (line)
    {
        return workLine(fight, worker, line);
    }

    if (role === 'cook')
    {
        return [{ to: COOK_AT, act: 'cook' }];
    }

    // (the attendant carries bowls till the bowl line's in, then works its motor)
    return needsCarrying(fight) ? bowlRun() : null;
}

// What the player would do: whatever nobody's been hired for, the most pressing first.
function helpOut(fight: Fight, worker: Worker): Step[] | null
{
    const { hires, pantry, counter, stall, rush }               = fight;
    const jobs: { weight: number; plan: () => Step[] | null }[] = [];

    if (!hires.attendant && needsCarrying(fight))
    {
        jobs.push({ weight: 3 + (stall.length < STALL_IS_LOW ? 4 : 0) + (rush && !rush.done ? 4 : 0) + counter.length * 0.2, plan: bowlRun });
    }

    if (!hires.cook && canCook(fight) && !potFull(fight))
    {
        jobs.push({ weight: 3 + (counter.length < BATCH ? 3 : 0), plan: () => [{ to: POT_PAD, act: 'cook' }] });
    }

    for (const ing of inPot(fight))
    {
        if (!hires[WHO_WORKS[ing]])
        {
            jobs.push({ weight: 2 + (pantry[ing] < 2 ? 3 : 0) + FIRST_OF_ALL[ing], plan: () => workLine(fight, worker, ing) });
        }
    }

    jobs.sort((first, second) => second.weight - first.weight);

    for (const { plan } of jobs)
    {
        const steps = plan();

        if (steps)
        {
            return steps;
        }
    }

    return null;
}

function workLine(fight: Fight, worker: Worker, ing: Ing)
{
    if (!fight.lines[ing].m.length || (ing === 'mush' && !growOpen(fight)))
    {
        return null;
    }

    return collectReady(fight, worker, ing) ?? (ing === 'mush' ? null : refill(fight, worker, ing));
}

interface Pile { i: number; count: number }

// The fullest machines first.
function fullest(piles: Pile[])
{
    return piles.filter(({ count }) => count > 0).sort((first, second) => second.count - first.count);
}

function collectReady(fight: Fight, worker: Worker, ing: Ing): Step[] | null
{
    const { m: machines } = fight.lines[ing];

    if (fight.pantry[ing] >= LEDGE_CAP * SET_OFF)
    {
        return null;
    }

    const ready = fullest(machines.map((machine, i) => ({ i, count: countDone(ing, machine) })));
    const total = ready.reduce((sum, { count }) => sum + count, 0);
    const cap   = carryCap(fight, worker);

    if (!total || (total < Math.min(cap, WORTH_THE_TRIP[ing]) && fight.pantry[ing] >= PER_BATCH))
    {
        return null;
    }

    const steps: Step[] = [];
    let room            = cap;

    for (const { i, count } of ready)
    {
        if (room <= 0)
        {
            break;
        }

        steps.push({ to: machinePad(ing, i, machines.length), act: 'pick', k: ing, i });
        room -= count;
    }

    steps.push({ to: ledgeSpot(ing), act: 'ledge', k: ing });

    return steps;
}

// Fetches raw ones from the bin, and fills as many machines as one armful covers. The machines are promised theirs.
function refill(fight: Fight, worker: Worker, ing: 'rice' | 'fish'): Step[] | null
{
    const { m: machines } = fight.lines[ing];
    const empty           = fullest(machines.map((machine, i) => ({ i, count: countFree(fight, ing, machine) - machine.coming })));
    const fills: Step[]   = [];
    let count             = 0;
    let room              = carryCap(fight, worker);

    for (const { i, count: free } of empty)
    {
        if (room > 0)
        {
            const part = Math.min(room, free);
            machines[i].coming += part;
            fills.push({ to: machinePad(ing, i, machines.length), act: 'fill', k: ing, i, n: part });
            room -= part;
            count += part;
        }
    }

    if (!fills.length)
    {
        return null;
    }

    const last = fills[fills.length - 1].to;

    return [{ to: BIN_PADS[ing], act: 'bin', k: ing, n: count }, ...fills, { to: last, act: 'drop' }];
}

// ---------- doing it ----------
export function moveWorker(cellar: Cellar, worker: Worker, dt: number)
{
    worker.moving = false;

    if (worker.cooking > 0)
    {
        cook(cellar, worker, dt);
    }
    else if (worker.dwell > 0)
    {
        worker.dwell -= dt;
    }
    else if (worker.path.length)
    {
        walk(worker, crewSpeed(cellar, worker) * dt);
    }
    else if (worker.steps.length)
    {
        takeStep(cellar, worker);
    }
    else
    {
        planNext(cellar.fight, worker, dt);
    }
}

function cook(cellar: Cellar, worker: Worker, dt: number)
{
    worker.cooking -= dt;
    const busy = tendPot(cellar, worker, dt);

    if (!busy && worker.role !== 'cook' && !worker.stay)
    {
        worker.cooking = 0;
    }
}

function walk(worker: Worker, length: number)
{
    const [point]  = worker.path;
    const dx       = point.x - worker.x;
    const dz       = point.z - worker.z;
    const distance = Math.hypot(dx, dz);
    worker.moving = true;

    if (distance <= length)
    {
        worker.x = point.x;
        worker.z = point.z;
        worker.path.shift();
    }
    else
    {
        worker.x += dx / distance * length;
        worker.z += dz / distance * length;
        worker.h = Math.atan2(dx, dz);
    }
}

// First the way there, then the job.
function takeStep(cellar: Cellar, worker: Worker)
{
    const { fight } = cellar;
    const [step]    = worker.steps;

    if (!step.done)
    {
        step.done = true;
        worker.path = cellarWay(worker, step.to);

        return;
    }

    worker.steps.shift();
    const before = handled(fight, worker);

    if (!doStep(cellar, worker, step))
    {
        callOff(fight, worker);
    }

    // (the player picks things up and puts them down one at a time, as cellarHands.ts has them do)
    const moved = worker.role === 'you' ? mostMoved(before, handled(fight, worker)) : 0;
    worker.dwell = DWELL + moved * HAND_STEP;
}

// A job called off still sends back what was promised to the machines.
function callOff({ lines }: Fight, worker: Worker)
{
    for (const { act, k: ing, i, n: count } of worker.steps)
    {
        if (act === 'fill')
        {
            const machine = lines[ing!].m[i!];
            machine.coming = Math.max(0, machine.coming - count!);
        }
    }

    worker.steps = [];
}

function carried({ carry }: Worker)
{
    if (!carry)
    {
        return 0;
    }

    return carry.k === 'bowl' ? carry.bowls.length : carry.n;
}

// What's in their arms, on the ledge and in the machines.
function handled({ pantry, lines }: Fight, worker: Worker)
{
    const onLedge    = ING.reduce((sum, ing) => sum + pantry[ing], 0);
    const inMachines = [...lines.rice.m, ...lines.fish.m].reduce((sum, { items }) => sum + items.length, 0);

    return [carried(worker), onLedge, inMachines];
}

const mostMoved = (before: number[], after: number[]) => Math.max(...before.map((count, i) => Math.abs(after[i] - count)));

function planNext(fight: Fight, worker: Worker, dt: number)
{
    const steps = think(fight, worker);

    if (steps)
    {
        worker.steps = steps;
        worker.idle = 0;

        return;
    }

    worker.idle += dt;

    if (worker.idle > GO_HOME_AFTER && worker.role !== 'you')
    {
        worker.idle = 0;
        const home = homeOf(worker.role, fight.slide);

        if (Math.hypot(worker.x - home.x, worker.z - home.z) > NEAR_HOME)
        {
            worker.path = cellarWay(worker, home);
        }
    }
}

// False when there was nothing to do it with, and the rest of the plan is off.
function doStep(cellar: Cellar, worker: Worker, step: Step)
{
    switch (step.act)
    {
        case 'pick':
            pickReady(cellar.fight, worker, step);
            break;
        case 'ledge':
            stockLedge(cellar.fight, worker, step.k!);
            break;
        case 'bin':
            worker.carry = { k: step.k!, ready: false, n: step.n! };
            break;
        case 'fill':
            fillUp(cellar.fight, worker, step);
            break;
        case 'drop':
            worker.carry = null;
            break;
        case 'cook':
            worker.cooking = worker.role === 'cook' || worker.stay ? Infinity : AT_THE_POT;
            break;
        case 'take':
            return takeBowls(cellar.fight, worker);
        case 'stall':
            stockStall(cellar, worker);
            break;
    }

    return true;
}

function pickReady(fight: Fight, worker: Worker, { k, i }: Step)
{
    const ing     = k!;
    const machine = fight.lines[ing].m[i!];
    const have    = worker.carry && worker.carry.k !== 'bowl' ? worker.carry.n : 0;
    const count   = Math.min(carryCap(fight, worker) - have, countDone(ing, machine));

    if (count <= 0)
    {
        return;
    }

    if (ing === 'mush')
    {
        machine.ready -= count;
    }
    else
    {
        let left = count;
        machine.items = machine.items.filter(item => !(item >= 1 && left-- > 0));
    }

    worker.carry = { k: ing, ready: true, n: have + count };
}

// What doesn't fit on the ledge stays in their arms, for when there's room.
function stockLedge({ pantry }: Fight, worker: Worker, ing: Ing)
{
    const { carry } = worker;

    if (carry && carry.k !== 'bowl')
    {
        const part = Math.min(carry.n, LEDGE_CAP - pantry[ing]);
        pantry[ing] += part;
        carry.n -= part;
        emptyHands(worker);
    }
}

function fillUp(fight: Fight, worker: Worker, { k, i, n: promised }: Step)
{
    const machine   = fight.lines[k!].m[i!];
    const { carry } = worker;
    machine.coming = Math.max(0, machine.coming - promised!);

    if (carry && carry.k !== 'bowl')
    {
        const part = Math.min(countFree(fight, k!, machine), promised!, carry.n);

        for (let j = 0; j < part; j++)
        {
            machine.items.push(0);
        }

        carry.n -= part;
        emptyHands(worker);
    }
}

function emptyHands(worker: Worker)
{
    if (carried(worker) <= 0)
    {
        worker.carry = null;
    }
}

function takeBowls({ counter, stall }: Fight, worker: Worker)
{
    const count = Math.min(worker.cap ?? ATTENDANT_BOWLS, counter.length, STALL_CAP - stall.length);

    if (!count)
    {
        return false;
    }

    worker.carry = { k: 'bowl', bowls: counter.splice(0, count) };

    return true;
}

// What the stall has no room for goes back on the counter.
function stockStall(cellar: Cellar, worker: Worker)
{
    const { stall, counter } = cellar.fight;
    const { carry }          = worker;

    if (carry?.k === 'bowl')
    {
        const room = STALL_CAP - stall.length;
        stall.push(...carry.bowls.slice(0, room));
        counter.unshift(...carry.bowls.slice(room));

        if (room > 0 && carry.bowls.length)
        {
            openDoors(cellar);
        }
    }

    worker.carry = null;
}
