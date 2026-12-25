type Kind = 'narrow' | 'middle' | 'wide';

// A row of the floor: where its first joint falls, how wide it is, and how long its boards are, over and over.
export interface Row { start: number; wide: number; wood: Kind; longs: number[] }
export interface Wood { long: number[]; short: number[] }

// How far the line between two rows wanders to either side.
export const LEAN = 0.045;

export const BOARDS: Record<Kind, Wood> = {
    narrow: { long: [0, 1, 2, 3, 4], short: [1, 3, 0, 4, 2] },
    middle: { long: [5, 6, 7, 8, 9, 10], short: [8, 7, 9, 10, 5, 6] },
    wide:   { long: [11, 12, 13, 14, 15], short: [13, 15, 12, 11, 14] },
};

export const ROWS: Row[] = [
    { start: 2.4, wide: 0.62, wood: 'middle', longs: [3.4, 2.2, 3.9, 1.8] },
    { start: 1.1, wide: 0.80, wood: 'wide', longs: [3.6, 3.0, 1.9, 4.2] },
    { start: 3.0, wide: 0.44, wood: 'narrow', longs: [2.1, 3.7, 2.8, 1.6] },
    { start: 1.9, wide: 0.66, wood: 'middle', longs: [4.0, 1.9, 3.2, 2.6] },
    { start: 3.5, wide: 0.76, wood: 'wide', longs: [2.7, 3.8, 2.0, 3.3] },
    { start: 0.9, wide: 0.58, wood: 'middle', longs: [3.1, 1.8, 4.1, 2.4] },
    { start: 2.7, wide: 0.42, wood: 'narrow', longs: [3.5, 2.5, 1.7, 3.9] },
    { start: 1.5, wide: 0.82, wood: 'wide', longs: [2.9, 4.0, 3.4, 1.9] },
    { start: 3.3, wide: 0.60, wood: 'middle', longs: [1.9, 3.6, 2.3, 3.0] },
];
