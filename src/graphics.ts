export type Quality = 'potato' | 'low' | 'high';

export type Choice = Quality | 'auto';

const KEY = 'floe-market-graphics';
// Set to 'low' or 'potato' once Auto has dropped there on this device, so it starts there next time.
const AUTO_KEY  = 'floe-market-graphics-auto';
const isQuality = (label: string | null): label is Quality => label === 'potato' || label === 'low' || label === 'high';

export const gfx = { quality: 'high' as Quality, choice: 'auto' as Choice, picked: false, reload: false };

try
{
    const label = localStorage.getItem(KEY);
    const first = localStorage.getItem(AUTO_KEY);

    if (isQuality(label))
    {
        Object.assign(gfx, { quality: label, choice: label, picked: true });
    }
    else if (first === 'low' || first === 'potato')
    {
        gfx.quality = first;
    }
}
catch
{
// storage blocked: Auto
}

export const highBuilt = gfx.quality !== 'potato';

const listeners: (() => void)[] = [];

export const onQuality = (callback: () => void) =>
{
    listeners.push(callback);
};

export const isHigh   = () => gfx.quality === 'high';
export const isPotato = () => gfx.quality === 'potato';

export const frameRate = { fps: 0 };

function setQuality(quality2: Quality)
{
    gfx.quality = quality2 === 'potato' || highBuilt ? quality2 : 'low';
    listeners.forEach(callback => callback());
}

export function choose(choice2: Choice)
{
    Object.assign(gfx, { choice: choice2, picked: choice2 !== 'auto', reload: (choice2 === 'potato') === highBuilt });

    try
    {
        if (choice2 === 'auto')
        {
            localStorage.removeItem(KEY);
        }
        else
        {
            localStorage.setItem(KEY, choice2);
        }

        localStorage.removeItem(AUTO_KEY);
    }
    catch
    {
        // kept for this visit only
    }

    if (choice2 === 'auto')
    {
        watchAgain();
    }

    setQuality(choice2 === 'auto' ? 'high' : choice2);
}

function drop(other: 'low' | 'potato')
{
    try
    {
        localStorage.setItem(AUTO_KEY, other);
    }
    catch
    {
        // for this visit
    }

    gfx.reload = false;
    watchAgain();
    setQuality(other);
}

export function lowAfterLoss()
{
    if (gfx.picked || gfx.quality === 'potato')
    {
        return;
    }

    drop(gfx.quality === 'high' ? 'low' : 'potato');
}

const SETTLE = 3;
const SPAN   = 2;

const BAR = {
    high: { fps: 50, p95: 0.025, p99: 0.05 },
    low:  { fps: 25, p95: 0.05, p99: Infinity },
};
const BAD  = 4;
const OF   = 5;
let settle = SETTLE;
let span   = 0;

const times: number[]  = [];
const looks: boolean[] = [];

function watchAgain()
{
    settle = SETTLE;
    span = 0;
    times.length = looks.length = 0;
}

const pct = (sorted: number[], point: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * point))];

export function frameDrawn(sec: number)
{
    // a smoothed frame rate, for bug reports (report.ts)
    if (sec > 0 && sec < 1)
    {
        frameRate.fps += (1 / sec - frameRate.fps) * 0.05;
    }

    if (gfx.picked || gfx.quality === 'potato')
    {
        return;
    }

    if (sec > 1 || document.hidden)
    {
        watchAgain();

        return;
    }

    if (settle > 0)
    {
        settle -= sec;

        return;
    }

    span += sec;
    times.push(sec);

    const qualityNow = gfx.quality;

    return finishBar();

    function finishBar()
    {
        if (span < SPAN)
        {
            return;
        }

        times.sort((first2, second) => first2 - second);
        const bar = BAR[qualityNow];
        looks.push(times.length / span < bar.fps || pct(times, 0.95) > bar.p95 || pct(times, 0.99) > bar.p99);

        if (looks.length > OF)
        {
            looks.shift();
        }

        span = 0;
        times.length = 0;

        if (looks.filter(Boolean).length < BAD)
        {
            return;
        }

        drop(qualityNow === 'high' ? 'low' : 'potato');
    }
}
