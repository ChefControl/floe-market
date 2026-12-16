// The finish of a won fight, played by hand: push, then slam while the ring slows down for it.
import { bossOf, BOUT, FINISH, HITS, LANDS, SLAM } from './cellarNumbers';
import type { Cellar } from './cellar';
import { takeIn } from './chips';
import type { Fight, Fin, Finish, Rush } from './fightRecord';
import { endFight } from './rush';

const SLAM_SHOWN = 0.6;
const PERFECT    = 2;

// The finish being played, or the fall it ended in.
export function finishNow({ rush, bout }: Fight)
{
    const finish = rush?.fin;

    if (!finish)
    {
        return null;
    }

    if (bout.phase === 'fight')
    {
        return finish;
    }

    return bout.phase === 'pay' && (finish.step !== 'slammed' || bout.t < finish.holdAt + FINISH.before + SLAM_SHOWN) ? finish : null;
}

export function push(cellar: Cellar)
{
    const finish = finishNow(cellar.fight);

    if (!finish || finish.step !== 'push')
    {
        return null;
    }

    finish.n = Math.min(FINISH.need, finish.n + 1);

    if (finish.n >= FINISH.need)
    {
        startThrow(cellar, finish);
    }

    return finish.n;
}

export function canSlam(fight: Fight)
{
    const finish = finishNow(fight);

    return !!finish && finish.step === 'move' && fight.bout.phase === 'pay' && finish.holdAt >= 0 && fight.bout.t >= finish.holdAt - FINISH.slowFor;
}

export function hasSlammed(fight: Fight)
{
    const finish = finishNow(fight);

    return !!finish && finish.step === 'slammed' && finish.slam > 0 && fight.bout.t >= finish.holdAt + FINISH.before;
}

export function slam(cellar: Cellar)
{
    const { fight } = cellar;
    const finish    = finishNow(fight);

    if (!finish || !canSlam(fight))
    {
        return null;
    }

    // (seconds of the player's from the moment it holds: before it, by the slow motion still to run)
    const off = finish.held >= 0 ? finish.held : (finish.holdAt - fight.bout.t) / FINISH.slow;
    slamDown(cellar, finish, off <= FINISH.perfect ? PERFECT : 1);

    return finish.slam;
}

function startThrow(cellar: Cellar, finish: Fin)
{
    const { bout, rush } = cellar.fight;
    finish.step = 'move';
    finish.pushed = howWellPushed(finish);

    if (finish.pushed > 0)
    {
        bout.finish = 'grand';
    }

    bout.t = BOUT.fight;
    endFight(cellar);
    finish.holdAt = Math.max(FINISH.slowFor + 0.3, hitsAt(rush!, bout.finish) - FINISH.before);
}

function hitsAt({ boss, fin }: Rush, finish: Finish)
{
    const { tight, grand, epic } = HITS[bossOf(boss).kind ?? 'partner'];

    if (finish === 'grand')
    {
        return fin?.pushed === PERFECT ? epic : grand;
    }

    return finish === 'tight' ? tight : LANDS;
}

function howWellPushed({ n: pushes }: Fin)
{
    if (pushes >= FINISH.need)
    {
        return PERFECT;
    }

    return pushes >= FINISH.half ? 1 : 0;
}

function slamDown(cellar: Cellar, finish: Fin, how: number)
{
    const rush = cellar.fight.rush!;
    finish.step = 'slammed';
    finish.slam = how;
    rush.slam = Math.min(finish.pushed, how);

    if (rush.slam > 0)
    {
        takeIn(cellar, bossOf(rush.boss).prize * SLAM.bonus[rush.slam], 'prize');
    }
}

// How fast the ring's clock runs: it stands still for the pushing, and slows down for the slam.
export function ringRate({ rush, bout }: Fight)
{
    const finish = rush?.fin;

    if (!finish)
    {
        return 1;
    }

    if (bout.phase === 'fight')
    {
        return 0;
    }

    if (bout.phase !== 'pay' || finish.holdAt < 0)
    {
        return 1;
    }

    if (finish.step === 'move')
    {
        return rateBeforeSlam(bout.t, finish.holdAt);
    }

    return finish.step === 'slammed' && bout.t < finish.holdAt + FINISH.before ? FINISH.fast : 1;
}

function rateBeforeSlam(time: number, holdAt: number)
{
    if (time >= holdAt)
    {
        return 0;
    }

    return time >= holdAt - FINISH.slowFor ? FINISH.slow : 1;
}

export function moveFinish(cellar: Cellar, dt: number)
{
    const { rush, bout } = cellar.fight;

    if (!rush)
    {
        return;
    }

    if (bout.phase === 'fight' && !rush.fin && rush.win && bout.t >= FINISH.at)
    {
        rush.fin = newFinish();
    }

    if (rush.fin)
    {
        rush.fin.t += dt;
        advance(cellar, rush.fin, dt);
    }
}

const newFinish = (): Fin => ({ t: 0, step: 'push', n: 0, pushed: 0, holdAt: -1, held: -1, slam: -1 });

function advance(cellar: Cellar, finish: Fin, dt: number)
{
    const { bout } = cellar.fight;

    if (finish.step === 'push' && bout.phase === 'fight' && finish.t > FINISH.settle)
    {
        finish.n = Math.max(0, finish.n - FINISH.back * Math.min(dt, finish.t - FINISH.settle));

        if (finish.t >= FINISH.settle + FINISH.push)
        {
            startThrow(cellar, finish);
        }
    }
    else if (finish.step === 'move' && bout.phase === 'pay' && finish.holdAt >= 0 && bout.t >= finish.holdAt)
    {
        finish.held = Math.max(0, finish.held) + dt;

        if (finish.held > FINISH.holdFor)
        {
            slamDown(cellar, finish, 0);
        }
    }
}
