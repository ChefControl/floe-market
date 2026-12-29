// How big a man of this weight is, across and from front to back.
export const itemOf = (kg: number) => 0.9 + (kg - 110) / 140;

// How far out his shoulders are.
export const shoulderOf = (item: number) => 0.32 + 0.12 * item;
