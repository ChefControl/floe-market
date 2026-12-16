import { between, wholeBetween } from './ecs/luck';
import { Vector3 } from 'three';
import { FY } from './ecs/floorPlan';
import type { Spot } from './ecs/marketPlan';

export { FY };

const SHORT_FORMAT_THRESHOLD = 10_000;
const UNITS_PER_MAGNITUDE    = 1000;
const WHOLE_UNIT_THRESHOLD   = 100;

export type XZ = Spot;

export const rand  = (first: number, second: number) => between(Math.random, first, second);
export const randi = (first: number, second: number) => wholeBetween(Math.random, first, second);
export const pick  = <Item>(items: readonly Item[]): Item => items[Math.floor(Math.random() * items.length)];
const vector       = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const UP    = vector(0, 1, 0);

export const fwd = (heading: number) => vector(Math.sin(heading), 0, Math.cos(heading));
const UNITS      = [[1e3, 'k'], [1e6, 'M'], [1e9, 'B']] as const;

export function amount({ value, up = false }: { value: number; up?: boolean })
{
    if (value < SHORT_FORMAT_THRESHOLD)
    {
        return value.toLocaleString('en-US');
    }

    for (let i = 0; i < UNITS.length; i++)
    {
        const [unit, sym] = UNITS[i];
        const step        = value < WHOLE_UNIT_THRESHOLD * unit ? unit / 10 : unit;
        const x           = (up ? Math.ceil(value / step) : Math.floor(value / step)) * step / unit;

        // rounding up can carry into the next unit: 999,950 is $1M, not $1,000k
        if (x >= UNITS_PER_MAGNITUDE && i < UNITS.length - 1)
        {
            continue;
        }

        return (x < WHOLE_UNIT_THRESHOLD ? x.toFixed(1).replace(/\.0$/, '') : x.toLocaleString('en-US')) + sym;
    }

    return '';
}

export const money = (value: number) => '$' + amount({ value });

export const price = (value: number) => '$' + amount({ value, up: true });

export const chips = ({ dollars, up = false }: { dollars: number; up?: boolean }) => '🐡 ' + amount({ value: (up ? Math.ceil : Math.floor)(dollars / 1000 - 1e-9 * (up ? 1 : -1)), up });

export const d2xz = (point: XZ, second: XZ) =>
{
    const dx = point.x - second.x;
    const dz = point.z - second.z;

    return dx * dx + dz * dz;
};

export { vector as V };
