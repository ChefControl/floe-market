// The card that says how a fight went: up once the loser's down, for ten seconds or until it's tapped away.
import type { Cellar } from './cellar';
import type { Rush } from './fightRecord';
import { fallsAt } from './finishTimes';

const READ_FOR   = 10;
const AFTER_FALL = 0.35;

export interface ResultCard {
    rush:  Rush;
    // Seconds of the ring's own clock before it can be seen, and then how long it stays.
    waits: number;
    left:  number;
}

export function dealResult(cellar: Cellar, rush: Rush)
{
    cellar.result = { rush, waits: fallsAt(rush, cellar.fight.bout) + AFTER_FALL, left: READ_FOR };
}

// Nobody calls on them from the end of the fight until they've put it away.
export const isReading = ({ result }: Cellar) => result !== null;

export function putResultAway(cellar: Cellar)
{
    cellar.result = null;
}

// `ringTime` is how far the ring's clock has gone in `dt`.
export function showResult(cellar: Cellar, ringTime: number, dt: number)
{
    const { result, watch } = cellar;

    if (!result)
    {
        return;
    }

    if (result.waits > 0)
    {
        result.waits -= ringTime;

        if (result.waits <= 0)
        {
            watch.result?.(result.rush);
        }

        return;
    }

    result.left -= dt;

    if (result.left <= 0)
    {
        putResultAway(cellar);
    }
}
