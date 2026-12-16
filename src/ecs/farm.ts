// The rice terraces: growing, harvesting by hand, and the farmer. Who carries it in is in porter.ts.
import type { Entity, World } from '../vendor/koota/index';
import { boostOf, type Mods } from './economy';
import { TERRACE_Z, TERRACES } from './floorPlan';
import { lastIn, moveGoods, removeGoods, roomIn, tossIn, type Toss } from './goods';
import { reach, type Hands } from './hands';
import { FIELD_STACK, PLATES_PER_BAG, SPAWN_EVERY, type Spot } from './marketPlan';
import type { Player } from './player';
import type { Porter } from './porter';
import type { Stores } from './stores';
import { updWalk, type Stride } from './walk';

const GROW = 30;
const CELL = 1.3;
const COLS = 3;
const ROWS = 6;

// How many different heights the clumps on a new terrace start at.
const HEIGHTS = 4;

const PATCH_ROWS = [3, 4, 5];
const PATCH_COLS = [1, 2];

// The starting patch ripens as fast as its rice is eaten at five stars, when two plates go to everyone who comes.
const PATCH_GROW = PATCH_ROWS.length * PATCH_COLS.length * PLATES_PER_BAG / (2 * 1.4 / SPAWN_EVERY);

const ARM_REACH          = 0.9;
const HARVEST_EVERY      = 0.12;
const INTO_ARMS: Toss    = { duration: 0.3, height: 0.8 };
const BACK_TO_PILE: Toss = { duration: 0.6, height: 3 };

const FARMER_WALKS = 2.6;
const CUTTING      = 0.5;
const FASTEST      = 2;
const SWEEP        = 1.5;

// Where the farmer waits when nothing's ripe: the south end of the path.
export const FARM_HOME = { x: FIELD_STACK.x, z: TERRACE_Z.z1 + 0.8 };

export interface Cell extends Spot {
    y:     number;
    // Ripe from 1.
    grow:  number;
    // The farmer is on their way to it.
    taken: boolean;
    // Part of the starting patch, growing at its own fixed pace until the terrace is planted.
    fixed: boolean;
}

export interface Farmer extends Stride, Spot {
    state: 'seek' | 'go' | 'cut';
    t:     number;
    cell:  Cell | null;
}

export interface Farm {
    world:    World;
    stores:   Stores;
    mods:     Mods;
    built:    boolean;
    // The terraces planted so far.
    planted:  number[];
    cells:    Cell[];
    // Seconds until the player can harvest another clump.
    handRest: number;
    farmer:   Farmer | null;
    porter:   Porter | null;
    // What a view is told as it happens.
    watch:    { harvested?: (cell: Cell, rice: Entity, into: Entity) => void };
}

export const newFarm = (around: Pick<Farm, 'world' | 'stores' | 'mods'>): Farm =>
    ({ ...around, built: false, planted: [], cells: [], handRest: 0, farmer: null, porter: null, watch: {} });

function cellAt(terrace: number, row: number, column: number)
{
    const { x0, x1, top } = TERRACES[terrace];

    return { x: (x0 + x1) / 2 + (column - 1) * CELL, z: (TERRACE_Z.z0 + TERRACE_Z.z1) / 2 + (row - (ROWS - 1) / 2) * CELL, y: top };
}

const startingHeight = (i: number) => (i % HEIGHTS) / HEIGHTS;

// Returns the clumps that are new.
export function plantPatch(farm: Farm)
{
    const planted: Cell[] = [];

    for (const row of PATCH_ROWS)
    {
        for (const column of PATCH_COLS)
        {
            planted.push({ ...cellAt(0, row, column), grow: startingHeight(planted.length), taken: false, fixed: true });
        }
    }

    farm.built = true;
    farm.cells.push(...planted);

    return planted;
}

export const middleOfPatch = () => ({ x: (cellAt(0, PATCH_ROWS[0], PATCH_COLS[0]).x + cellAt(0, PATCH_ROWS[0], PATCH_COLS[1]).x) / 2, z: cellAt(0, PATCH_ROWS[1], 0).z });

export function plantTerrace(farm: Farm, terrace: number)
{
    const planted: Cell[] = [];

    for (let i = 0; i < ROWS * COLS; i++)
    {
        const at  = cellAt(terrace, Math.floor(i / COLS), i % COLS);
        const had = farm.cells.find(cell => cell.x === at.x && cell.z === at.z);

        if (had)
        {
            had.fixed = false;
        }
        else
        {
            planted.push({ ...at, grow: startingHeight(i), taken: false, fixed: false });
        }
    }

    farm.built = true;
    farm.planted.push(terrace);
    farm.cells.push(...planted);

    return planted;
}

export const isRipe = (cell: Cell) => cell.grow >= 1;

export function growRice({ cells, mods }: Farm, dt: number)
{
    const fed = boostOf(mods, 'fertilizer');

    for (const cell of cells)
    {
        if (!isRipe(cell))
        {
            cell.grow += dt * (cell.fixed ? 1 / PATCH_GROW : fed / GROW);
        }
    }
}

// ---------- by hand ----------
const distanceTo = (from: Spot, to: Spot) => (from.x - to.x) ** 2 + (from.z - to.z) ** 2;

const isInReach = (at: Spot, cell: Cell) => isRipe(cell) && !cell.taken && distanceTo(at, cell) <= ARM_REACH * ARM_REACH;

const ripeNear = ({ cells }: Farm, at: Spot) => cells.some(cell => isInReach(at, cell));

export function harvestByHand(farm: Farm, hands: Hands, player: Player, dt: number)
{
    if (!farm.built)
    {
        return;
    }

    const near = ripeNear(farm, player);

    if (near)
    {
        makeWayForRice(farm, hands.arms);
    }

    const mayPick = reach(hands, near);
    farm.handRest -= dt;

    for (const cell of farm.cells)
    {
        if (mayPick && farm.handRest <= 0 && roomIn(hands.arms) > 0 && isInReach(player, cell))
        {
            harvest(farm, cell, hands.arms);
            farm.handRest = HARVEST_EVERY;
        }
    }

    farm.handRest = Math.max(0, farm.handRest);
}

// Arms full of fish the kitchen has no room for: one goes back on the pile, or in the sea if that's full too.
function makeWayForRice({ world, stores }: Farm, arms: Entity)
{
    const fish = lastIn(arms, 'fish');

    if (fish === null || roomIn(stores.fishTray) > 0)
    {
        return;
    }

    if (roomIn(stores.pile) > 0)
    {
        moveGoods({ world, goods: fish, to: stores.pile, toss: BACK_TO_PILE });
    }
    else
    {
        removeGoods(fish);
    }
}

function harvest({ world, watch }: Farm, cell: Cell, into: Entity)
{
    cell.grow = 0;
    const rice = tossIn({ world, stock: into, cargo: { kind: 'rice' }, toss: INTO_ARMS });
    watch.harvested?.(cell, rice, into);
}

// ---------- the farmer ----------
export function hireFarmer(farm: Farm)
{
    farm.farmer = { ...FARM_HOME, h: 0, speed: FARMER_WALKS, moving: false, state: 'seek', t: 0, cell: null };

    return farm.farmer;
}

// Farm workers never walk more than twice as fast, however well trained.
export const paceOf = (mods: Mods) => Math.min(FASTEST, boostOf(mods, 'crew'));

export function moveFarmer(farm: Farm, farmer: Farmer, dt: number)
{
    farmer.speed = FARMER_WALKS * paceOf(farm.mods);

    switch (farmer.state)
    {
        case 'seek':
            seekRipe(farm, farmer, dt);
            break;
        case 'go':
            goToCell(farm, farmer, dt);
            break;
        case 'cut':
            cutRice(farm, farmer, dt);
            break;
    }
}

function seekRipe({ cells }: Farm, farmer: Farmer, dt: number)
{
    const cell = nearestRipe(cells, farmer);

    if (cell)
    {
        cell.taken = true;
        farmer.cell = cell;
        farmer.state = 'go';
    }
    else
    {
        updWalk(farmer, farmer, FARM_HOME, dt);
    }
}

function nearestRipe(cells: Cell[], at: Spot)
{
    let nearest: Cell | null = null;
    let distance             = Infinity;

    for (const cell of cells)
    {
        const away = distanceTo(at, cell);

        if (isRipe(cell) && !cell.taken && away < distance)
        {
            nearest = cell;
            distance = away;
        }
    }

    return nearest;
}

function goToCell({ mods }: Farm, farmer: Farmer, dt: number)
{
    const { x, z } = farmer.cell!;

    if (updWalk(farmer, farmer, { x, z: z + 0.55 }, dt))
    {
        farmer.state = 'cut';
        farmer.t = CUTTING / boostOf(mods, 'crew');
        farmer.h = Math.PI;
    }
}

function cutRice(farm: Farm, farmer: Farmer, dt: number)
{
    const { fieldStack } = farm.stores;
    farmer.t -= dt;

    if (farmer.t <= 0 && roomIn(fieldStack) > 0)
    {
        farmer.cell!.taken = false;
        harvest(farm, farmer.cell!, fieldStack);
        sweepAround(farm, farmer);
        farmer.cell = null;
        farmer.state = 'seek';
    }
}

// The sickle takes the ripe clumps round them too, so fertilized terraces don't outgrow the farmer.
function sweepAround(farm: Farm, farmer: Farmer)
{
    const { fieldStack } = farm.stores;

    for (const cell of farm.cells)
    {
        if (roomIn(fieldStack) > 0 && isRipe(cell) && !cell.taken && distanceTo(farmer, cell) <= SWEEP * SWEEP)
        {
            harvest(farm, cell, fieldStack);
        }
    }
}
