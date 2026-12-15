import { Vector3 } from 'three';

/** Anything with a ground-plane position. */
export interface XZ {
  x: number;
  z: number;
}

export const rand = (first: number, second: number) => first + Math.random() * (second - first);
export const randi = (first: number, second: number) => Math.floor(rand(first, second + 1));
export const pick = <Item>(items: readonly Item[]): Item => items[Math.floor(Math.random() * items.length)];
const vector = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const UP = vector(0, 1, 0);
/** Deck surface heading. */
export const FY = 0.15;
/** Unit forward vector for a heading (radians, 0 = +z). */
export const fwd = (heading: number) => vector(Math.sin(heading), 0, Math.cos(heading));
const UNITS = [[1e3, 'k'], [1e6, 'M'], [1e9, 'B']] as const;
/**
 * An amount of money, short once it's big: 9,999 in full, then 12.3k, 450k, 1.5M, 2.3B. Money you have rounds down,
 * so it never shows more than there is (19,990 is 19.9k, not 20k); a price rounds `up`, so it never looks
 * affordable when it isn't (12,350 is 12.4k, beside 12.3k in hand).
 */
export function amount({ value, up = false }: { value: number; up?: boolean }) {
  if (value < 10_000) return value.toLocaleString('en-US');
  for (let i = 0; i < UNITS.length; i++) {
    const [unit, sym] = UNITS[i], step = value < 100 * unit ? unit / 10 : unit;
    const x = (up ? Math.ceil(value / step) : Math.floor(value / step)) * step / unit;
    // rounding up can carry into the next unit: 999,950 is $1M, not $1,000k
    if (x >= 1000 && i < UNITS.length - 1) continue;
    return (x < 100 ? x.toFixed(1).replace(/\.0$/, '') : x.toLocaleString('en-US')) + sym;
  }
  return '';
}
/** A dollar amount you have, short once it's big: $9,999, $12.3k, $1.5M (rounded down). */
export const money = (value: number) => '$' + amount({ value });
/** A price, short once it's big, rounded up: $12,350 is $12.4k. */
export const price = (value: number) => '$' + amount({ value, up: true });
/** Dollars as Fugu Chips 🐡, the cellar's money (stage 3): $1,000 a chip, short once it's big. A price rounds `up`. */
export const chips = ({ dollars, up = false }: { dollars: number; up?: boolean }) => '🐡 ' + amount({ value: (up ? Math.ceil : Math.floor)(dollars / 1000 - 1e-9 * (up ? 1 : -1)), up });
/** Squared distance on the ground plane. */
export const d2xz = (point: XZ, second: XZ) => {
  const dx = point.x - second.x, dz = point.z - second.z;
  return dx * dx + dz * dz;
};

export { vector as V };
