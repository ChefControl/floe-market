import { lerp } from './numbers';

// The puffer's trunk is a ball. Its `wide` and `deep` are times his `item` (rikishi.ts).
const REST   = { up: 0.38, out: 0.03, wide: 0.465, tall: 0.52, deep: 0.425 };
const PUFFED = { up: 0.6, out: 0.06, wide: 0.6, tall: 0.74, deep: 0.56 };

export type Side = keyof typeof REST;

export const ballAt = (side: Side, puff: number) => lerp(REST[side], PUFFED[side], puff);

export const ballGrown = (side: Side, puff: number) => ballAt(side, puff) / REST[side];
