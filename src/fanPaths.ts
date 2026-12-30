import { currentFight } from './fight';
import { Color } from 'three';
import { cellarBoxes } from './cellar';
import { BAR, FLOOR, fromBar, GONG_PAD } from './ecs/cellarPlan';
import { pushOutOfBox } from './ecs/obstacles';
import { ARENA } from './layout';
import type { XZ } from './util';

const SIZE_COUNT                          = 60;
const SIZE_COUNT_2                        = 150;
export const STEP_STEP_COUNT              = 40;
export const ROUTE_FAN2_Y_THRESHOLD       = 0.05;
export const ROUTE_STEP_COUNT             = 40;
export const CHARGE_BOUT2_T_THRESHOLD     = 1.6;
export const UPD_SWARM_DISTANCE_THRESHOLD = 1e-6;
export const UPD_SWARM_LOOK_THRESHOLD     = 0.6;
export const UPD_SWARM_FAN2_PH_THRESHOLD  = 3.14;
export const ARMS_THRESHOLD               = 0.3;
export const UPD_SWARM_FANS_SIZE_LIMIT    = 150;
export const LINE_FOR_RND_THRESHOLD       = 0.4;
export const TALK_FANS_SIZE_LIMIT         = 60;
export const TALK_MOVES_LIMIT             = 8;
export const SWARM_FAN2_Y_THRESHOLD       = 0.05;
export const MAX_FANS                     = 520;
export const BOSS_COLOR                   = new Color(0x7A4FB0);
export const OURS                         = new Color(0xFF6B4A);
export const CROWD                        = { r0: 0.85, r1: 1.45 };
const STAND_GAP                           = 0.55;
export const SEAT_GAP                     = 0.6;
const spotCache                           = new Map<string, { x: number; z: number }[]>();

export function spots(count2: number)
{
    const chooseSize = () =>
    {
        if (count2 <= SIZE_COUNT)
        {
            return 60;
        }

        if (count2 <= SIZE_COUNT_2)
        {
            return 150;
        }

        return MAX_FANS;
    };

    const size        = chooseSize();
    const key         = `${size}|${+currentFight().slide}`;
    const cachedSpots = spotCache.get(key);
    let out: XZ[]     = [];

    if (cachedSpots)
    {
        return cachedSpots;
    }

    // (none in the square, or anything else's footprint, or on the gong's pad: the player rings it from there)
    const { boxes } = navMap();
    const z0        = Math.min(FLOOR.z0, BAR.z0 - CROWD.r1);
    const width2    = FLOOR.x1 - FLOOR.x0;
    const height2   = FLOOR.z1 - z0;

    const fits = (point: XZ) =>
    {
        const distance = fromBar(point);

        return !inBox(point, boxes, 0.15) && distance > CROWD.r0 && (point.z >= FLOOR.z0 || distance < CROWD.r1)
      && Math.hypot(point.x - GONG_PAD.x, point.z - GONG_PAD.z) > GONG_PAD.r + 0.2;
    };

    // (packed a little closer each time until they all fit: the square takes a bite out of the floor)
    addFloor();

    out.sort((first2, second) => fromBar(first2) - fromBar(second));
    spotCache.set(key, out);

    return out;

    function addFloor()
    {
        for (let gap = Math.max(STAND_GAP, Math.min(0.9, Math.sqrt(width2 * height2 / size / 0.87) * 0.95)); ; gap *= 0.97)
        {
            let seed  = 7;
            const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
            out = [];

            { let row = 0;

                for (let  z = z0 + gap / 2; z <= FLOOR.z1; row++, z += gap * 0.87)
                {
                    for (let x = FLOOR.x0 + gap / 2 + (row % 2 ? gap / 2 : 0); x <= FLOOR.x1; x += gap)
                    {
                        const other = { x: x + (rnd() - 0.5) * gap * 0.3, z: z + (rnd() - 0.5) * gap * 0.3 };

                        if (fits(other))
                        {
                            out.push(other);
                        }
                    }
                }
            }

            if (out.length >= size || gap * 0.97 < STAND_GAP)
            {
                break;
            }
        }
    }
}

type Box = [number, number, number, number];
const OUT                                                                     = 0.4;
export const CLEAR                                                            = 0.3;
const NEAR                                                                    = 0.05;
let nav: { key: string; boxes: Box[]; nodes: XZ[]; sees: boolean[][] } | null = null;
export const venueKey                                                         = () => `${currentFight().tier}|${+currentFight().slide}`;
export const inArena                                                          = (point: XZ) => point.x > ARENA.x0 + 0.2 && point.x < ARENA.x1 - 0.2 && point.z > ARENA.z0 + 0.2 && point.z < ARENA.z1 - 0.2;

export function inBox(point: XZ, boxes: Box[], model: number)
{
    return boxes.some(([cx, cz, hx, hz]) => Math.abs(point.x - cx) < hx + model && Math.abs(point.z - cz) < hz + model);
}

function clear({ point, point2, boxes, model = CLEAR }: { point: XZ; point2: XZ; boxes: Box[]; model?: number })
{
    return !boxes.some(([cx, cz, hx, hz]) =>
    {
        const x0 = cx - hx - model;
        const x1 = cx + hx + model;
        const z0 = cz - hz - model;
        const z1 = cz + hz + model;
        let t0   = 0;
        let t1   = 1;
        const dx = point2.x - point.x;
        const dz = point2.z - point.z;

        return finishClear();

        function finishClear()
        {
            for (const [pp, qq] of [[-dx, point.x - x0], [dx, x1 - point.x], [-dz, point.z - z0], [dz, z1 - point.z]])
            {
                if (pp === 0)
                {
                    if (qq <= 0)
                    {
                        return false;
                    }

                    continue;
                }

                const radius = qq / pp;

                if (pp < 0)
                {
                    if (radius > t1)
                    {
                        return false;
                    }

                    if (radius > t0)
                    {
                        t0 = radius;
                    }
                }
                else
                {
                    if (radius < t0)
                    {
                        return false;
                    }

                    if (radius < t1)
                    {
                        t1 = radius;
                    }
                }
            }

            return t0 < t1;
        }
    });
}

export function navMap()
{
    const key = venueKey();

    if (nav?.key === key)
    {
        return nav;
    }

    const boxes       = cellarBoxes().filter(([cx, cz, hx, hz]) => cx + hx > ARENA.x0 && cx - hx < ARENA.x1 && cz + hz > ARENA.z0 && cz - hz < ARENA.z1) as Box[];
    const nodes: XZ[] = [];

    for (const [cx, cz, hx, hz] of boxes)
    {
        for (const sx of [-1, 1])
        {
            for (const sz of [-1, 1])
            {
                const other = { x: cx + sx * (hx + OUT), z: cz + sz * (hz + OUT) };

                if (inArena(other) && !inBox(other, boxes, CLEAR))
                {
                    nodes.push(other);
                }
            }
        }
    }

    const sees = nodes.map(point => nodes.map(second => point !== second && clear({ point, point2: second, boxes })));
    nav = { key, boxes, nodes, sees };

    return nav;
}

export function wayAround({ point, second, first = true }: { point: XZ; second: XZ; first?: boolean }): XZ[]
{
    const { boxes, nodes, sees } = navMap();

    // (caught in something's footprint: out of it first, the shortest way)
    if (first && inBox(point, boxes, NEAR))
    {
        const out = { ...point };

        for (const [cx, cz, hx, hz] of boxes)
        {
            pushOutOfBox(out, { x: cx, z: cz, hx: hx + NEAR * 2, hz: hz + NEAR * 2 });
        }

        return [out, ...wayAround({ point: out, second, first: false })];
    }

    if (clear({ point, point2: second, boxes }))
    {
        return [second];
    }

    const count2 = nodes.length;
    const dist   = new Array<number>(count2).fill(Infinity);
    const prev   = new Array<number>(count2).fill(-1);
    const done   = new Array<boolean>(count2).fill(false);

    // (the first and last legs can run closer to things: a fan may be standing nearer one than the map's corners are)
    return tracePath();

    function tracePath()
    {
        for (let i = 0; i < count2; i++)
        {
            if (clear({ point, point2: nodes[i], boxes, model: NEAR }))
            {
                dist[i] = Math.hypot(nodes[i].x - point.x, nodes[i].z - point.z);
            }
        }

        let best  = -1;
        let bestD = Infinity;

        applyHypot();

        if (best < 0)
        {
            return [second];
        }

        const way: XZ[] = [second];

        for (let index3 = best; index3 >= 0; index3 = prev[index3])
        {
            way.unshift(nodes[index3]);
        }

        return way;

        function applyHypot()
        {
            for (;;)
            {
                let progress = -1;

                for (let i = 0; i < count2; i++)
                {
                    if (!done[i] && dist[i] < Infinity && (progress < 0 || dist[i] < dist[progress]))
                    {
                        progress = i;
                    }
                }

                if (progress < 0 || dist[progress] >= bestD)
                {
                    break;
                }

                done[progress] = true;

                if (clear({ point: nodes[progress], point2: second, boxes, model: NEAR }))
                {
                    const distance = dist[progress] + Math.hypot(second.x - nodes[progress].x, second.z - nodes[progress].z);

                    if (distance < bestD)
                    {
                        bestD = distance;
                        best = progress;
                    }
                }

                for (let index2 = 0; index2 < count2; index2++)
                {
                    if (done[index2] || !sees[progress][index2])
                    {
                        continue;
                    }

                    const distance2 = dist[progress] + Math.hypot(nodes[index2].x - nodes[progress].x, nodes[index2].z - nodes[progress].z);

                    if (distance2 < dist[index2])
                    {
                        dist[index2] = distance2;
                        prev[index2] = progress;
                    }
                }
            }
        }
    }
}
