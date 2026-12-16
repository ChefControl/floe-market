// The game's luck: a number from 0 up to 1, from wherever the game was given it.
export type Luck = () => number;

export const between = (luck: Luck, least: number, most: number) => least + luck() * (most - least);

export const wholeBetween = (luck: Luck, least: number, most: number) => Math.floor(between(luck, least, most + 1));

// The same seed gives the same luck every time.
export function seededLuck(seed: number): Luck
{
    return () =>
    {
        seed = seed + 0x6D2B79F5 | 0;
        let mixed = Math.imul(seed ^ seed >>> 15, 1 | seed);
        mixed = mixed + Math.imul(mixed ^ mixed >>> 7, 61 | mixed) ^ mixed;

        return ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
    };
}
