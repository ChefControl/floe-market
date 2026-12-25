// Now and then a sea creature in a scarf queues for fish like anybody else. Nobody mentions it.
import { seededLuck } from './ecs/luck';
import type { Style } from './wardrobe';

// One in every round of customers on foot, somewhere in its second half: so never early in a game, and never two in one queue.
const ROUND = 60;
const HALF  = ROUND / 2;

const SKIN    = 0x4B8794;
const MITTENS = 0xEEE3CC;
const LEGS    = 0x2C3A47;
const SHOES   = 0x5A3E2B;

// Nobody else has a coat in this navy (parkas.ts).
export const SEA_COAT = 0x375C90;

// `count` is how many have come on foot, with this one.
export function comesFromTheSea(count: number)
{
    const before = count - 1;
    const round  = Math.floor(before / ROUND);
    const chosen = HALF + Math.floor(seededLuck(round)() * HALF);

    return before % ROUND === chosen;
}

// They keep the height and hats they were given, though no hat is seen, so whoever comes next is dressed as ever.
export const seaStyle = (given: Style): Style => ({ ...given, woman: false, skirt: null, skin: SKIN, scarfC: MITTENS, legs: LEGS, shoes: SHOES });
