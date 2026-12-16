// The cellar's kitchen: the machines, the ledge, the pot, and the bowls on their way to the stall.
import { boostOf } from './economy';
import { COUNTER_CAP, FAST_SLIDE, HIRE_LOAD, HIRE_LOAD_UP, HIRES, ING, LADLE, LEDGE_CAP, MACH, PER_BATCH, PICKER_BASKET, SLIDE, STALL_CAP, WALK } from './cellarNumbers';
import { MAX_MACHINES, type Ing } from './cellarPlan';
import { batchBowls, bowlPrice, canCook, growOpen, inPot, machineKind, openDoors, potFull, restoShare, restoWants, type Cellar } from './cellar';
import { takeIn } from './chips';
import { syncMachines, type Fight, type Line, type Machine, type Worker } from './fightRecord';

const TRY_AGAIN = 0.5;

// ---------- the machines ----------
export const countDone = (ing: Ing, { ready, items }: Machine) => (ing === 'mush' ? ready : items.filter(item => item >= 1).length);
export const countFree = (fight: Fight, ing: Ing, { items }: Machine) => (ing === 'mush' ? 0 : machineKind(fight, ing).cap - items.length);

// How many raw ones all of a line's machines still have room for.
export function lineRoom(fight: Fight, ing: Ing)
{
    if (ing === 'mush')
    {
        return 0;
    }

    const { n: owned, m: machines } = fight.lines[ing];
    const { cap }                   = machineKind(fight, ing);
    let room                        = 0;

    for (let i = 0; i < owned; i++)
    {
        room += cap - (machines[i].items.length - countDone(ing, machines[i])) - machines[i].coming;
    }

    return Math.max(0, room);
}

export function runMachines(fight: Fight, dt: number)
{
    for (const ing of ING)
    {
        const { cap, time } = machineKind(fight, ing);

        for (const machine of fight.lines[ing].m)
        {
            if (ing === 'mush')
            {
                growMushrooms(machine, cap, dt / time);
            }
            else
            {
                cure(machine, dt / time);
            }
        }
    }
}

function growMushrooms(machine: Machine, cap: number, progress: number)
{
    if (machine.ready >= cap)
    {
        return;
    }

    machine.p += progress;

    if (machine.p >= 1)
    {
        machine.p = 0;
        machine.ready++;
    }
}

function cure({ items }: Machine, progress: number)
{
    for (let i = 0; i < items.length; i++)
    {
        items[i] = Math.min(1, items[i] + progress);
    }
}

export function fillMachine(fight: Fight, ing: Ing, i: number)
{
    const machine = fight.lines[ing].m[i];

    if (!machine || ing === 'mush' || countFree(fight, ing, machine) - machine.coming <= 0)
    {
        return false;
    }

    machine.items.push(0);

    return true;
}

export function takeReady({ lines }: Fight, ing: Ing, i: number)
{
    const machine = lines[ing].m[i];

    if (!machine || countDone(ing, machine) <= 0)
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

export function addMachine(fight: Fight, ing: Ing)
{
    const line = fight.lines[ing];

    if (line.n < MAX_MACHINES)
    {
        line.n++;
        syncMachines(fight);
    }
}

// Every machine of the line is swapped for the better one.
export function upgradeLine({ lines }: Fight, ing: Ing)
{
    const line: Line = lines[ing];
    line.up = 1;

    for (const machine of line.m)
    {
        if (ing !== 'mush')
        {
            machine.items = machine.items.slice(0, MACH[ing][1].cap);
        }
    }
}

export function putOnLedge({ pantry }: Fight, ing: Ing)
{
    if (pantry[ing] >= LEDGE_CAP)
    {
        return false;
    }

    pantry[ing]++;

    return true;
}

// ---------- the pot ----------
function useBatch(fight: Fight)
{
    for (const ing of inPot(fight))
    {
        fight.pantry[ing] -= PER_BATCH;
    }
}

function cookBatch(cellar: Cellar, bowls: number)
{
    const { fight, watch } = cellar;
    useBatch(fight);
    const mushrooms = growOpen(fight);

    for (let i = 0; i < bowls; i++)
    {
        fight.pot.push(mushrooms);
    }

    fight.cooked.push(fight.t);
    watch.cooked?.();
}

// A batch the stall has no room for goes to Mama Moray's.
function sendToResto(cellar: Cellar, bowls: number)
{
    const { fight, watch } = cellar;
    useBatch(fight);
    const got = bowlPrice(cellar, growOpen(fight)) * restoShare(fight) * bowls;
    fight.resto += bowls;
    fight.cooked.push(fight.t);
    fight.earned.push([fight.t, got]);
    cellar.made += got;
    watch.cooked?.();
    watch.resto?.(bowls, got);
    takeIn(cellar, got, 'resto');
}

// The ingredients are in, and there's room in the pot or somebody at Mama Moray's who wants them.
export const mayCook = (fight: Fight) => canCook(fight) && (!potFull(fight) || restoWants(fight));

// Somebody's at the pot. True while there's still something to stay for.
export function tendPot(cellar: Cellar, timer: { cookT: number }, dt: number)
{
    const { fight } = cellar;
    const bowls     = batchBowls(fight);
    timer.cookT -= dt;

    if (timer.cookT > 0)
    {
        return true;
    }

    timer.cookT = TRY_AGAIN;

    if (!mayCook(fight))
    {
        return false;
    }

    if (!potFull(fight))
    {
        cookBatch(cellar, bowls);

        return true;
    }

    sendToResto(cellar, bowls);

    return true;
}

// The pot ladles its bowls out onto the counter, one at a time, while the counter has room.
export function ladle({ fight, counts }: Cellar, dt: number)
{
    fight.potT -= dt;

    while (fight.potT <= 0 && fight.pot.length && fight.counter.length < COUNTER_CAP)
    {
        fight.counter.push(fight.pot.shift()!);
        fight.potT += fight.hires.cook ? LADLE / 2 : LADLE;
        counts.poured++;
    }

    if (fight.potT < 0)
    {
        fight.potT = 0;
    }
}

export function slideBowls(cellar: Cellar, dt: number)
{
    const { fight, counts } = cellar;

    if (!fight.slide)
    {
        return;
    }

    fight.slideAcc = Math.min(fight.slideAcc + dt * (fight.fast ? FAST_SLIDE : SLIDE), 2);

    while (fight.slideAcc >= 1 && fight.counter.length && fight.stall.length < STALL_CAP)
    {
        fight.stall.push(fight.counter.shift()!);
        fight.slideAcc -= 1;
        openDoors(cellar);
        counts.slid++;
    }

    if (!fight.counter.length || fight.stall.length >= STALL_CAP)
    {
        fight.slideAcc = Math.min(fight.slideAcc, 1);
    }
}

// ---------- the stall ----------
export function serveBowl(cellar: Cellar, mushrooms: boolean)
{
    const { fight } = cellar;

    if (fight.stall.length >= STALL_CAP)
    {
        return false;
    }

    fight.stall.push(mushrooms);
    openDoors(cellar);

    return true;
}

export function sellBowls(cellar: Cellar, count: number)
{
    const { fight, counts } = cellar;
    let got                 = 0;

    for (let i = 0; i < count && fight.stall.length; i++)
    {
        got += bowlPrice(cellar, fight.stall.shift()!);
        fight.fed.push(fight.t);
        counts.sold++;
    }

    fight.earned.push([fight.t, got]);
    cellar.made += got;

    if (got)
    {
        takeIn(cellar, got, 'bowls');
    }
}

// ---------- what the crew can do ----------
const lineOf = ({ role }: Worker) => (role === 'you' ? undefined : HIRES[role].line);

export function carryCap({ lines }: Fight, worker: Worker)
{
    const line = lineOf(worker);

    return worker.cap ?? (HIRE_LOAD + HIRE_LOAD_UP * (line ? lines[line].up : 1)) * (worker.role === 'picker' ? PICKER_BASKET : 1);
}

export const crewSpeed = ({ mods }: Cellar, { speed }: Worker) => speed ?? WALK * boostOf(mods, 'cellarcrew');
