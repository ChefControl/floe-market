// The forecast on the gong's card. Playing a night out is a lot of work, so one is kept for half a second.
import { forecastNight, type Forecast, type Night } from './ecs/forecast';
import type { Fight } from './ecs/fightRecord';
import { simulation } from './simulation';

const GOOD_FOR = 0.5;

interface Kept { fight: Fight; t: number; beaten: number; forecast: Forecast }

const { cellar } = simulation;
const kept       = new Map<string, Kept>();

export function forecast(home = 0, { bonus = 0, need }: Night = {})
{
    const { fight } = cellar;
    const key       = `${home}|${bonus}|${need ?? ''}`;
    const last      = kept.get(key);

    if (last && isFresh(last))
    {
        return last.forecast;
    }

    const now = forecastNight(cellar, { kept: home, bonus, need });

    if (now)
    {
        kept.set(key, { fight, t: fight.t, beaten: fight.beaten, forecast: now });
    }

    return now;
}

function isFresh({ fight: of, t: at, beaten }: Kept)
{
    const { fight } = cellar;

    return of === fight && !fight.rush && !fight.called && beaten === fight.beaten && fight.t - at < GOOD_FOR && fight.t >= at;
}
