// What nobody can walk through, as boxes on the floor, and how a walker is pushed out of one.
import { keepOnFloor, type Area, type Places, type StageN } from './floorPlan';
import { BIN_SPOTS } from './bins';
import { CHOP, type Spot } from './marketPlan';

const ON_TOP_OF_IT = 1e-6;

// A box's middle, and how far it reaches each way: the walker's own width is in it already.
export interface Box {
    x:      number;
    z:      number;
    hx:     number;
    hz:     number;
    // In the way from this stage on.
    stage?: StageN;
}

// The sushi bar: a long counter with round ends.
interface RoundCounter {
    x0:     number;
    x1:     number;
    z:      number;
    radius: number;
}

// Each takes its turn in this order, so where a walker ends up between two of them doesn't change.
const PLACES = [
    'kitchen', 'garden', 'presents', 'beach', 'bins', 'roulette', 'blackjack', 'slots', 'salon', 'restroom', 'harbor', 'statue',
] as const;

export interface Obstacles {
    boxes:    Record<typeof PLACES[number], Box[]>;
    sushiBar: RoundCounter | null;
    // The block the fish are cut on. Nobody's pushed off its back: there's only water.
    chopper:  Box | null;
    // Everything down in the cellar, where walkers are taken to the nearest free spot instead.
    cellar:   Box[];
    // What stood down there when that was worked out.
    cellarAs: string;
}

export const newObstacles = (): Obstacles => ({
    boxes: {
        kitchen: [], garden: [], presents: [], beach: [], bins: binBoxes(), roulette: [], blackjack: [], slots: [], salon: [], restroom: [], harbor: [], statue: [],
    },
    sushiBar: null, chopper: { ...CHOP, hx: 1, hz: 0.8 }, cellar: [], cellarAs: '',
});

function binBoxes()
{
    const boxes: Box[] = [];

    for (const { x, z, stage, down } of BIN_SPOTS)
    {
        if (!down)
        {
            boxes.push({ x, z, hx: 0.6, hz: 0.6, stage });
        }
    }

    return boxes;
}

export function keepClear(point: Spot, obstacles: Obstacles, places: Places)
{
    if (obstacles.sushiBar)
    {
        pushOffRoundCounter(point, obstacles.sushiBar);
    }

    for (const place of PLACES)
    {
        for (const box of obstacles.boxes[place])
        {
            if (places.stage.n >= (box.stage ?? 1))
            {
                pushOutOfBox(point, box);
            }
        }
    }

    if (obstacles.chopper)
    {
        pushOffChopper(point, obstacles.chopper);
    }
}

export function pushOutOfBox(point: Spot, box: Box)
{
    const px = box.hx - Math.abs(point.x - box.x);
    const pz = box.hz - Math.abs(point.z - box.z);

    if (px <= 0 || pz <= 0)
    {
        return;
    }

    if (px < pz)
    {
        point.x = box.x + Math.sign(point.x - box.x || 1) * box.hx;
    }
    else
    {
        point.z = box.z + Math.sign(point.z - box.z || 1) * box.hz;
    }
}

function pushOffRoundCounter(point: Spot, { x0, x1, z, radius }: RoundCounter)
{
    const nearest  = Math.min(x1, Math.max(x0, point.x));
    const dx       = point.x - nearest;
    const dz       = point.z - z;
    const distance = Math.hypot(dx, dz);

    if (distance >= radius)
    {
        return;
    }

    if (distance < ON_TOP_OF_IT)
    {
        point.z = z + radius;

        return;
    }

    point.x = nearest + dx / distance * radius;
    point.z = z + dz / distance * radius;
}

function pushOffChopper(point: Spot, { x, z, hx, hz }: Box)
{
    const inside = point.x > x - hx && point.x < x + hx && point.z < z + hz && point.z > z - hz;

    if (!inside)
    {
        return;
    }

    const side = point.x < x ? x - hx : x + hx;

    if (Math.abs(point.x - side) < Math.abs(point.z - (z + hz)))
    {
        point.x = side;
    }
    else
    {
        point.z = z + hz;
    }
}

// It's tight down there: pushed out of one thing, a walker could land in the next. They go to the nearest clear spot.
export function keepClearBelow(point: Spot, boxes: Box[], floors: Area[])
{
    if (!boxes.some(box => isIn(box, point, ON_TOP_OF_IT)))
    {
        return;
    }

    const free = nearestFree(point, { boxes, floors });

    if (free)
    {
        point.x = free.x;
        point.z = free.z;

        return;
    }

    for (const box of boxes)
    {
        pushOutOfBox(point, box);
    }
}

const isIn = (box: Box, point: Spot, slack = 0) => Math.abs(point.x - box.x) < box.hx - slack && Math.abs(point.z - box.z) < box.hz - slack;

function nearestFree(point: Spot, { boxes, floors }: { boxes: Box[]; floors: Area[] })
{
    let best: Spot | null = null;
    let nearest           = Infinity;

    for (const spot of waysOut(point, boxes.filter(box => isIn(box, point))))
    {
        const distance = (spot.x - point.x) ** 2 + (spot.z - point.z) ** 2;

        if (distance < nearest && !boxes.some(box => isIn(box, spot, ON_TOP_OF_IT)) && isOnFloor(spot, floors))
        {
            best = spot;
            nearest = distance;
        }
    }

    return best;
}

function isOnFloor(spot: Spot, floors: Area[])
{
    const kept = { ...spot };
    keepOnFloor(kept, floors);

    return kept.x === spot.x && kept.z === spot.z;
}

function waysOut({ x, z }: Spot, hits: Box[])
{
    const edges: Spot[]   = [];
    const corners: Spot[] = [];

    for (const box of hits)
    {
        edges.push({ x: box.x - box.hx, z }, { x: box.x + box.hx, z }, { x, z: box.z - box.hz }, { x, z: box.z + box.hz });

        for (const other of hits)
        {
            const left   = box.x - box.hx;
            const right  = box.x + box.hx;
            const top    = other.z - other.hz;
            const bottom = other.z + other.hz;
            corners.push({ x: left, z: top }, { x: left, z: bottom }, { x: right, z: top }, { x: right, z: bottom });
        }
    }

    return edges.concat(corners);
}
