import { BOSSES, nextBoss } from './fight';

export const stakeNow = () => (nextBoss() ?? BOSSES[BOSSES.length - 1]).stake;
// The stake as it was when the player walked in (holdStake).
let held: number | null = null;

export function holdStake()
{
    held = stakeNow();

    return held;
}

// The stake the hosts go by, in chips: as it was held, or now if it never was.
export const heldStake = () => held ?? holdStake();
