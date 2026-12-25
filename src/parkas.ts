// The colours of coats and cars, and which one a newcomer gets.
const PURPLE = 0x7A6FF0;
const VIOLET = 0x9B5DE5;

export const PARKAS  = [0xF2B33D, PURPLE, 0x3FA37C, 0xE85D75, 0x5B8DEF, 0xF08A4B, VIOLET, 0x2EC4B6];
export const PURPLES = [PURPLE, VIOLET];

// Next to 1 for every other colour, so the two together come up half as often as any of those.
const PURPLE_SHARE = 0.25;

// `roll` is from 0 up to 1. The colour in front is left out, and one purple counts as the other.
export function colourBehind(front: number | undefined, roll: number)
{
    const free = PARKAS.filter(colour => !isAlike(colour, front));
    let left   = roll * sharesOf(free);

    for (const colour of free)
    {
        left -= shareOf(colour);

        if (left < 0)
        {
            return colour;
        }
    }

    return free[0];
}

function isAlike(colour: number, front: number | undefined)
{
    return colour === front || (front !== undefined && PURPLES.includes(colour) && PURPLES.includes(front));
}

const shareOf = (colour: number) => (PURPLES.includes(colour) ? PURPLE_SHARE : 1);

const sharesOf = (colours: number[]) => colours.reduce((total, colour) => total + shareOf(colour), 0);
