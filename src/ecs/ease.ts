const HALF_WAY = 0.5;

export const easeOut   = (factor: number) => 1 - Math.pow(1 - factor, 3);
export const easeInOut = (factor: number) => (factor < HALF_WAY ? 4 * factor * factor * factor : 1 - Math.pow(-2 * factor + 2, 3) / 2);

// How far `value` has got from one number to another: 0 up to the first, 1 from the second on.
export const within = (value: number, from: number, to: number) => Math.max(0, Math.min(1, (value - from) / (to - from)));

export const blend = (from: number, to: number, factor: number) => from + (to - from) * factor;
