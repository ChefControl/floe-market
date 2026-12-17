// When a finisher hits, and when the loser's on the floor. The animations keep to these.
import { epic } from './cellar';
import { bossOf, LANDS, type Monster } from './cellarNumbers';
import type { Bout, Rush } from './fightRecord';

interface Falls { theirs: { tight: number; heavy: number }; yours: { tight: number; grand: number; epic: number } }

// Seconds in that the loser's down, by the wrestler who isn't ours: when he wins, and when he's beaten.
export const FALLS: Record<Monster | 'partner', Falls> = {
    octopus: { theirs: { tight: 2.513, heavy: 3.01 }, yours: { tight: 1.892, grand: 2.085, epic: 5.505 } },
    crab:    { theirs: { tight: 2.51, heavy: 3.05 }, yours: { tight: 1.83, grand: 2.73, epic: 5.397 } },
    catfish: { theirs: { tight: 2.4, heavy: 2.92 }, yours: { tight: 1.733, grand: 1.96, epic: 5.595 } },
    shark:   { theirs: { tight: 1.826, heavy: 2.34 }, yours: { tight: 2.91, grand: 2.95, epic: 5.433 } },
    puffer:  { theirs: { tight: 2.416, heavy: 2.35 }, yours: { tight: 2.07, grand: 3.093, epic: 4.117 } },
    partner: { theirs: { tight: 2.688, heavy: 2.533 }, yours: { tight: 2.688, grand: 2.379, epic: 5.463 } },
};

// The belly bomb hits the catfish well before he's down.
export const BELLY_BOMB = 4.23;

export function fallsAt(rush: Rush, bout: Bout)
{
    const { theirs, yours } = FALLS[whoOf(rush)];

    switch (bout.finish)
    {
        case 'push':
            return LANDS;
        case 'heavy':
            return theirs.heavy;
        case 'tight':
            return (rush.win ? yours : theirs).tight;
        case 'grand':
            return epic(bout, rush) ? yours.epic : yours.grand;
    }
}

export function hitsAt(rush: Rush, bout: Bout)
{
    return whoOf(rush) === 'catfish' && epic(bout, rush) ? BELLY_BOMB : fallsAt(rush, bout);
}

const whoOf = ({ boss }: Rush) => bossOf(boss).kind ?? 'partner';
