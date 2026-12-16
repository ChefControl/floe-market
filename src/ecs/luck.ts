// The game's luck: a number from 0 up to 1, from wherever the game was given it.
export type Luck = () => number;

export const between = (luck: Luck, least: number, most: number) => least + luck() * (most - least);

export const wholeBetween = (luck: Luck, least: number, most: number) => Math.floor(between(luck, least, most + 1));
