// The seasons, one after another. How each looks is in src/season.ts.
export type Season = 'winter' | 'spring' | 'summer' | 'fall';

export const SEASONS: Season[] = ['winter', 'spring', 'summer', 'fall'];

// Seconds a season lasts, and how long one takes to turn into the next.
export const SEASON_LEN = 300;
export const BLEND      = 6;

export interface SeasonWatch {
    set?:    () => void;
    // The next one has come round by itself.
    turned?: () => void;
}

export interface Seasons {
    // Which one it is, and how long it has been.
    i:     number;
    t:     number;
    // How far it has turned from the one before, 0 to 1.
    k:     number;
    from:  number;
    watch: SeasonWatch;
}

export const newSeasons = (): Seasons => ({ i: 0, t: 0, k: 1, from: 0, watch: {} });

export const currentSeason = ({ i }: Seasons) => SEASONS[i];

export function setSeason(season: Seasons, { index, time = 0, silent = false }: { index: number; time?: number; silent?: boolean })
{
    season.from = silent ? index : season.i;
    season.i = index;
    season.t = time;
    season.k = silent ? 1 : 0;
    season.watch.set?.();
}

export function runSeasons(season: Seasons, dt: number)
{
    season.t += dt;
    const isOver = season.t >= SEASON_LEN;

    if (isOver)
    {
        setSeason(season, { index: (season.i + 1) % SEASONS.length, time: season.t - SEASON_LEN });
    }

    season.k = Math.min(1, season.k + dt / BLEND);

    if (isOver)
    {
        season.watch.turned?.();
    }
}
