// The runners: fish from the pile to the counters or the kitchen line, and rice from the field stack to the pot.
import { trait, type Entity, type World } from '../vendor/koota/index';
import { addStock, landedIn, lastIn, moveGoods, removeGoods, roomIn, stockOf, total, type Toss } from './goods';
import { CAPACITY, COUNTER_DROP, FISH_DROP, PILE_STAND, SLED_DROP, STACK_TO_POT, stackStand, type Spot } from './marketPlan';
import type { Stores } from './stores';
import { updWalk, type Stride } from './walk';

const SPEED           = 3.3;
const FASTEST         = 2;
const SECONDS_A_PIECE = 0.08;

// They stand side by side: the first in the middle.
const SIDE = [0, -0.7, 0.7];

const PICK_UP  = { duration: 0.25, height: 0.7 };
const PUT_DOWN = { duration: 0.25, height: 0.8 };

const NOTHING_MORE_COMING = 1.2;
const TRAY_STAYS_FULL     = 2;
const POT_STAYS_FULL      = 3;

const SMALLEST_FISH_LOAD = 4;
const SMALLEST_RICE_LOAD = 4;

export type RunnerState = 'toPile' | 'load' | 'toTarget' | 'unload' | 'toStack' | 'loadRice' | 'toRice' | 'unloadRice';

type Destination = 'counter' | 'sled' | 'fishTray';

export interface RunnerJob {
    state:  RunnerState;
    // Their place in the hiring order.
    place:  number;
    pack:   Entity;
    target: Destination | null;
    path:   Spot[];
    // Bags of rice they're fetching. Below zero, they're taking a load back because there was no room for it.
    bags:   number;
    // Seconds until they can move the next piece.
    t:      number;
    // Seconds since they last moved one.
    wait:   number;
}

export interface MarketFacts {
    restaurantOpen: boolean;
    counterOpen:    boolean;
    sledOpen:       boolean;
    fieldBuilt:     boolean;
    farmerHired:    boolean;
    trainingBoost:  number;
    crewBoost:      number;
}

export type Pose = Spot & Stride;

export interface Runner {
    entity: Entity;
    pose:   Pose;
    job:    RunnerJob;
}

export interface Crew {
    world:   World;
    stores:  Stores;
    // In hiring order, which is also whose turn comes first.
    runners: Runner[];
    // What the crew needs to know about the parts of the game that haven't moved here yet.
    facts:   MarketFacts;
}

// Given in full to each worker when they're hired.
export const PoseOf = trait(() => ({}) as Pose);
export const JobOf  = trait(() => ({}) as RunnerJob);

export function hireRunner(crew: Crew)
{
    const place = crew.runners.length;

    if (place >= SIDE.length)
    {
        throw new Error('All the runners are hired');
    }

    const pose: Pose     = { ...besideRow(PILE_STAND, place), h: 0, speed: SPEED, moving: false };
    const job: RunnerJob = { state: 'toPile', place, pack: addStock(crew.world, CAPACITY.runner), target: null, path: [], bags: 0, t: 0, wait: 0 };
    const runner         = { entity: crew.world.spawn(PoseOf(pose), JobOf(job)), pose, job };
    crew.runners.push(runner);

    return runner;
}

// One at a time, so each sees what the one before them took.
export function moveRunners(crew: Crew, dt: number)
{
    for (const runner of crew.runners)
    {
        runner.pose.speed = SPEED * paceOf(crew.facts);
        goToKitchenInstead(crew.facts, runner.job);
        moveRunner(crew, runner, dt);
    }
}

function moveRunner(crew: Crew, runner: Runner, dt: number)
{
    switch (runner.job.state)
    {
        case 'toPile':
            walkToSpot(runner, besideRow(PILE_STAND, runner.job.place), dt);
            break;
        case 'toTarget':
            walkToSpot(runner, standAt(runner.job.target!, runner.job.place), dt);
            break;
        case 'toStack':
        case 'toRice':
            walkPath(runner, dt);
            break;
        case 'load':
            workAtPile(crew, runner, dt);
            break;
        case 'unload':
            unloadFish(crew, runner, dt);
            break;
        case 'loadRice':
            workAtStack(crew, runner, dt);
            break;
        case 'unloadRice':
            unloadRice(crew, runner, dt);
            break;
    }
}

const paceOf = (facts: MarketFacts) => Math.min(FASTEST, facts.restaurantOpen ? facts.crewBoost : facts.trainingBoost);

const besideRow = (at: Spot, place: number): Spot => ({ x: at.x + SIDE[place], z: at.z });

function standAt(target: Destination, place: number): Spot
{
    if (target === 'sled')
    {
        return { x: SLED_DROP.x, z: SLED_DROP.z + SIDE[place] };
    }

    if (target === 'counter')
    {
        return besideRow(COUNTER_DROP, place);
    }

    return { x: FISH_DROP.x + SIDE[place], z: FISH_DROP.z - 0.1 };
}

// The market's counters close when the restaurant opens, with runners still on their way to them.
function goToKitchenInstead(facts: MarketFacts, job: RunnerJob)
{
    if (!facts.restaurantOpen || job.target === null || job.target === 'fishTray')
    {
        return;
    }

    job.target = 'fishTray';

    if (job.state === 'unload')
    {
        job.state = 'toTarget';
    }
}

const NEXT = { toPile: 'load', toTarget: 'unload', toStack: 'loadRice', toRice: 'unloadRice' } as const;

function arrive(job: RunnerJob)
{
    job.state = NEXT[job.state as keyof typeof NEXT];
    job.wait = 0;
}

function walkToSpot({ pose, job }: Runner, to: Spot, dt: number)
{
    if (updWalk(pose, pose, to, dt))
    {
        arrive(job);
    }
}

function walkPath({ pose, job }: Runner, dt: number)
{
    if (updWalk(pose, pose, job.path[0], dt))
    {
        job.path.shift();
    }

    if (!job.path.length)
    {
        arrive(job);
    }
}

function goToStack(job: RunnerJob)
{
    job.state = 'toStack';
    job.path = STACK_TO_POT.slice(0, -1).reverse().concat(stackStand(1 + job.place));
}

function goToPot(job: RunnerJob)
{
    job.state = 'toRice';
    job.path = STACK_TO_POT.map(spot => ({ x: spot.x + SIDE[job.place] * 0.5, z: spot.z }));
}

function goToPile(job: RunnerJob)
{
    job.bags = 0;
    job.state = 'toPile';
}

function workAtPile(crew: Crew, runner: Runner, dt: number)
{
    const { pose, job } = runner;

    if (job.bags < 0)
    {
        pose.h = Math.PI;
        job.t -= dt;
        returnFish(crew, job);
    }
    else if (!total(job.pack) && riceIsNeeded(crew, job))
    {
        job.bags = Math.min(CAPACITY.runner, riceRoom(crew));
        goToStack(job);
    }
    else
    {
        pose.h = Math.PI;
        passTime(job, dt);
        loadFish(crew, job);
    }
}

function passTime(job: RunnerJob, dt: number)
{
    job.t -= dt;
    job.wait += dt;
}

function loadFish(crew: Crew, job: RunnerJob)
{
    const { pile } = crew.stores;
    const { pack } = job;
    const wanted   = moreFishIsWanted(crew, job);

    if (job.t <= 0 && roomIn(pack) > 0 && landedIn(pile) && wanted)
    {
        movePiece(crew, job, { from: pile, to: pack, toss: PICK_UP });
        job.wait = 0;
    }

    const gaveUp = job.wait > NOTHING_MORE_COMING && (!landedIn(pile) || !wanted);

    if (roomIn(pack) <= 0 || (total(pack) > 0 && gaveUp))
    {
        job.target = pickTarget(crew);
        job.state = 'toTarget';
    }
}

function moreFishIsWanted(crew: Crew, job: RunnerJob)
{
    if (!crew.facts.restaurantOpen)
    {
        return true;
    }

    const room    = fishRoom(crew, job);
    const carried = total(job.pack);

    return room > carried && (carried > 0 || room >= SMALLEST_FISH_LOAD);
}

// The kitchen line once the restaurant is open. Until then, the open counter with the least fish.
function pickTarget({ facts, stores }: Crew): Destination
{
    if (facts.restaurantOpen)
    {
        return 'fishTray';
    }

    const sledIsEmptier = !facts.counterOpen || total(stores.sled) < total(stores.counter);

    return facts.sledOpen && sledIsEmptier ? 'sled' : 'counter';
}

function unloadFish(crew: Crew, { pose, job }: Runner, dt: number)
{
    const store = crew.stores[job.target!];
    pose.h = job.target === 'sled' ? Math.PI / 2 : 0;
    passTime(job, dt);
    putDown(crew, job, store);

    if (!total(job.pack))
    {
        job.state = 'toPile';
    }
    // With rice waiting and no room on the tray, the rest of the fish goes back on the pile.
    else if (crew.facts.restaurantOpen && job.wait > TRAY_STAYS_FULL && roomIn(store) <= 0 && riceIsNeeded(crew, job))
    {
        job.bags = -1;
        job.state = 'toPile';
    }
}

function returnFish(crew: Crew, job: RunnerJob)
{
    putBack(crew, job, crew.stores.pile);

    if (!total(job.pack))
    {
        job.bags = 0;
    }
}

function workAtStack(crew: Crew, { pose, job }: Runner, dt: number)
{
    pose.h = 0;
    passTime(job, dt);

    if (job.bags < 0)
    {
        returnRice(crew, job);
    }
    else
    {
        loadRice(crew, job);
    }
}

function returnRice(crew: Crew, job: RunnerJob)
{
    putBack(crew, job, crew.stores.fieldStack);

    if (!total(job.pack))
    {
        goToPile(job);
    }
}

function loadRice(crew: Crew, job: RunnerJob)
{
    const { fieldStack } = crew.stores;

    if (job.t <= 0 && job.bags > total(job.pack) && landedIn(fieldStack))
    {
        movePiece(crew, job, { from: fieldStack, to: job.pack, toss: PICK_UP });
        job.wait = 0;
    }

    const carried = total(job.pack);
    const gaveUp  = job.wait > NOTHING_MORE_COMING && !landedIn(fieldStack);

    if (carried < job.bags && !gaveUp)
    {
        return;
    }

    if (carried)
    {
        goToPot(job);
    }
    else
    {
        goToPile(job);
    }
}

function unloadRice(crew: Crew, { pose, job }: Runner, dt: number)
{
    pose.h = 0;
    passTime(job, dt);
    putDown(crew, job, crew.stores.ricePot);

    if (!total(job.pack))
    {
        goToPile(job);
    }
    // Someone else filled the pot: the rest goes back on the stack, so the fish isn't held up.
    else if (job.wait > POT_STAYS_FULL)
    {
        job.bags = -1;
        goToStack(job);
    }
}

function putDown(crew: Crew, job: RunnerJob, store: Entity)
{
    if (job.t <= 0 && landedIn(job.pack) && roomIn(store) > 0)
    {
        movePiece(crew, job, { from: job.pack, to: store, toss: PUT_DOWN });
        job.wait = 0;
    }
}

// Back where it came from, or in the bin if that has filled up meanwhile.
function putBack(crew: Crew, job: RunnerJob, store: Entity)
{
    if (job.t > 0 || !landedIn(job.pack))
    {
        return;
    }

    if (roomIn(store) > 0)
    {
        movePiece(crew, job, { from: job.pack, to: store, toss: PICK_UP });
    }
    else
    {
        job.t = SECONDS_A_PIECE / paceOf(crew.facts);
        removeGoods(lastIn(job.pack)!);
    }
}

function movePiece(crew: Crew, job: RunnerJob, { from, to, toss }: { from: Entity; to: Entity; toss: Toss })
{
    job.t = SECONDS_A_PIECE / paceOf(crew.facts);
    moveGoods({ world: crew.world, goods: lastIn(from)!, to, toss });
}

// Room on the tray once the others' loads are on it.
function fishRoom({ runners, stores }: Crew, me: RunnerJob)
{
    let room = roomIn(stores.fishTray);

    for (const { job } of runners)
    {
        if (job !== me && (job.state === 'toTarget' || job.state === 'unload'))
        {
            room -= total(job.pack);
        }
    }

    return room;
}

// Room in the pot once every bag a runner has gone for is in it.
function riceRoom({ runners, stores }: Crew)
{
    let room = roomIn(stores.ricePot);

    for (const { job } of runners)
    {
        if (job.bags > 0)
        {
            const pickedUp = job.state === 'toRice' || job.state === 'unloadRice';
            room -= pickedUp ? total(job.pack) : job.bags;
        }
    }

    return room;
}

function riceIsNeeded(crew: Crew, job: RunnerJob)
{
    const { facts, stores } = crew;

    if (!facts.restaurantOpen || !facts.farmerHired || landedIn(stores.fieldStack) < SMALLEST_RICE_LOAD)
    {
        return false;
    }

    const rice = riceRoom(crew);

    if (rice < SMALLEST_RICE_LOAD)
    {
        return false;
    }

    const fish         = fishRoom(crew, job);
    const potIsEmptier = rice / stockOf(stores.ricePot).cap > fish / stockOf(stores.fishTray).cap;

    return fish < CAPACITY.runner || potIsEmptier;
}
