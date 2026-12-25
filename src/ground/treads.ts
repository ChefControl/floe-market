import { dice } from '../kit';

// How many prints there's room for, how many of those are old ones that stay, and how far apart two can be.
export const MOST = 900;
const OLD         = 260;
const APART       = 0.27;
const ALWAYS      = 1e9;

const FOOT_ASIDE = 0.09;
const STRIDE     = 0.5;
const STRAY      = 0.07;
const COLUMNS    = 4096;

interface Print { x: number; y: number; z: number; heading: number; born: number }

// Every print's place, and which way it points and when it was made.
export const places  = new Float32Array(MOST * 3);
export const makings = new Float32Array(MOST * 2);

const cells = new Map<number, number>();
const keys  = new Float64Array(MOST).fill(NaN);
let next    = OLD;

type Way = [x: number, z: number][];

// Where people crossed the fields before the game began, clear of what gets built later.
const OLD_WAYS: Way[] = [
    [[11.6, 1.2], [14, -1], [17.5, -2.4], [21, -6.5], [27, -11], [31, -18]],
    [[11.6, 12], [14.5, 13.6], [18.5, 12.8], [23, 15.5], [28, 20], [32, 28]],
    [[-10.8, 25], [-12.5, 19.5], [-15, 16], [-14.6, 12.6], [-18.5, 10.6], [-24, 13], [-31, 12]],
];

const cellOf = (x: number, z: number) => Math.floor(x / APART) + COLUMNS * Math.floor(z / APART);

function put(index: number, { x, y, z, heading, born }: Print)
{
    places.set([x, y, z], index * 3);
    makings.set([heading, born], index * 2);
}

// A foot set down on the snow. In a print that's there already, it only makes that one fresh again.
export function leavePrint({ x, z, y, heading, born }: Print, side: number)
{
    const footX = x + Math.cos(heading) * FOOT_ASIDE * side;
    const footZ = z - Math.sin(heading) * FOOT_ASIDE * side;
    const key   = cellOf(footX, footZ);
    const there = cells.get(key);

    if (there !== undefined)
    {
        makings[there * 2 + 1] = born;

        return;
    }

    cells.delete(keys[next]);
    cells.set(key, next);
    keys[next] = key;
    put(next, { x: footX, y, z: footZ, heading, born });
    next = next + 1 < MOST ? next + 1 : OLD;
}

// How many there are now, without the old ones.
export const countPrints = () => cells.size;

// The old tracks, in the first places.
export function layOldWays(y: number)
{
    const roll = dice(0xF007);
    let index  = 0;

    for (const way of OLD_WAYS)
    {
        for (let i = 0; i + 1 < way.length; i++)
        {
            const [fromX, fromZ] = way[i];
            const [toX, toZ]     = way[i + 1];
            const steps          = Math.round(Math.hypot(toX - fromX, toZ - fromZ) / STRIDE);
            const heading        = Math.atan2(toX - fromX, toZ - fromZ);

            for (let step = 0; step < steps && index < OLD; step++, index++)
            {
                const side = step % 2 ? 1 : -1;
                const x    = fromX + (toX - fromX) * step / steps + Math.cos(heading) * FOOT_ASIDE * side + (roll() - 0.5) * STRAY;
                const z    = fromZ + (toZ - fromZ) * step / steps - Math.sin(heading) * FOOT_ASIDE * side + (roll() - 0.5) * STRAY;
                put(index, { x, y, z, heading: heading + (roll() - 0.5) * 0.4, born: ALWAYS });
            }
        }
    }
}
