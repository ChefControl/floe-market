// How the presents at her door pile up: against the wall first, highest in the middle. The same pile every time.
import { FY, HOUSE_PATH_Z } from './floorPlan';
import { HER_WALL } from './home';
import type { Box } from './obstacles';

const CELL = 0.3;
const COLS = [0, 1, 2, 3, 4].map(i => HER_WALL - 0.2 - i * CELL);
const ROWS = [0, 1, 2, 3, 4, 5].map(i => HOUSE_PATH_Z + 0.85 + i * CELL);

// Where the pile's highest, and how tall it may get.
const MIDDLE = { col: 1.6, row: 2 };
const STEEP  = 0.16;
const TOP    = 2.1;

const ROOM = 0.25;

// `n` is which present it was, counted from 1.
export interface Gift { n: number; x: number; y: number; z: number; w: number; h: number; d: number; yaw: number }

export interface GiftPile {
    gifts:   Gift[];
    heights: number[][];
    // Presents looked at so far, the ones there was no room for too.
    seen:    number;
    covers:  { x0: number; z0: number; z1: number };
}

export const newPile = (): GiftPile => ({ gifts: [], heights: COLS.map(() => ROWS.map(() => 0)), seen: 0, covers: { x0: HER_WALL, z0: Infinity, z1: -Infinity } });

// Up to the eaves there's no room for another, and the rest only count.
export function pileUp(pile: GiftPile, given: number)
{
    while (pile.seen < given)
    {
        pile.seen++;
        const place = bestPlace(pile);

        if (!place)
        {
            pile.seen = given;

            return;
        }

        putDown(pile, place);
    }
}

function bestPlace({ heights }: GiftPile)
{
    let best: { col: number; row: number } | null = null;
    let lowest                                    = Infinity;

    for (const [col, column] of heights.entries())
    {
        for (const [row, height] of column.entries())
        {
            const score = height + Math.hypot(col - MIDDLE.col, row - MIDDLE.row) * STEEP;

            if (height <= TOP && score < lowest)
            {
                lowest = score;
                best = { col, row };
            }
        }
    }

    return best;
}

// Sizes and turns from low-discrepancy sequences.
function putDown({ gifts, heights, seen, covers }: GiftPile, { col, row }: { col: number; row: number })
{
    const part   = (factor: number) => (seen * factor) % 1;
    const height = 0.15 + part(0.569840) * 0.15;
    gifts.push({
        n:   seen, x:   COLS[col] + (part(0.414214) - 0.5) * 0.06, y:   FY + heights[col][row], z:   ROWS[row] + (part(0.302776) - 0.5) * 0.06,
        w:   0.22 + part(0.618034) * 0.12, h:   height, d:   0.22 + part(0.754878) * 0.12, yaw: (part(0.7236068) - 0.5) * 0.9,
    });
    heights[col][row] += height;
    covers.x0 = Math.min(covers.x0, COLS[col] - CELL / 2);
    covers.z0 = Math.min(covers.z0, ROWS[row] - CELL / 2);
    covers.z1 = Math.max(covers.z1, ROWS[row] + CELL / 2);
}

export function pileBoxes({ gifts, covers: { x0, z0, z1 } }: GiftPile): Box[]
{
    return gifts.length ? [{ x: (x0 + HER_WALL) / 2, z: (z0 + z1) / 2, hx: (HER_WALL - x0) / 2 + ROOM, hz: (z1 - z0) / 2 + ROOM }] : [];
}
