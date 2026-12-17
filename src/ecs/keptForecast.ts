// Playing a night out is a lot of work, so whoever asks often is told the same for half a second.
import type { Cellar } from './cellar';
import type { Fight } from './fightRecord';
import { forecastNight, type Forecast, type Night } from './forecast';

const GOOD_FOR = 0.5;

interface Kept { fight: Fight; t: number; beaten: number; forecast: Forecast }

export function keepForecasts(cellar: Cellar)
{
    const kept = new Map<string, Kept>();

    return ({ kept: home = 0, bonus = 0, need }: Night = {}) =>
    {
        const { fight } = cellar;
        const key       = `${home}|${bonus}|${need ?? ''}`;
        const last      = kept.get(key);

        if (last && isFresh(last, fight))
        {
            return last.forecast;
        }

        const now = forecastNight(cellar, { kept: home, bonus, need });

        if (now)
        {
            kept.set(key, { fight, t: fight.t, beaten: fight.beaten, forecast: now });
        }

        return now;
    };
}

const isFresh = ({ fight: of, t: at, beaten }: Kept, fight: Fight) =>
    of === fight && !fight.rush && !fight.called && beaten === fight.beaten && fight.t - at < GOOD_FOR && fight.t >= at;
