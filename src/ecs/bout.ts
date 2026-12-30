// The fights in the ring, one after another: the locals' free show, and a boss's once the gong has called him.
import { ARRIVE, bossOf, BOUT, HURRY, LANDS, REACH } from './cellarNumbers';
import { crowdNow, nextBoss, payLen, sides, type Cellar } from './cellar';
import { sellBowls } from './cellarKitchen';
import { freshBout, type Bout, type Fight } from './fightRecord';
import { moveFinish, ringRate } from './finish';
import { callIn, endFight, sitDown } from './rush';

const NEARLY = 1e-9;

// ---------- the gong ----------
export const canRing = (fight: Fight) => !!nextBoss(fight) && !fight.rush && !fight.called;

export function ringGong(cellar: Cellar)
{
    if (!canRing(cellar.fight))
    {
        return false;
    }

    cellar.watch.gong?.();

    if (!seeOut(cellar))
    {
        callIn(cellar);
    }

    return true;
}

// A local fight that's on is ended first, and the boss called in waits for its result.
export function seeOut(cellar: Cellar)
{
    const { fight } = cellar;
    const { bout }  = fight;

    if (fight.quiet || (bout.phase !== 'fight' && bout.phase !== 'pay'))
    {
        return false;
    }

    fight.called = true;

    if (bout.phase === 'fight')
    {
        bout.tug = 1;
        endFight(cellar);
    }

    return true;
}

// ---------- the fans ----------
export function moveFans(cellar: Cellar)
{
    const { fight }              = cellar;
    const { bout, queue, stall } = fight;

    if (fight.rush || fight.quiet || bout.phase !== 'prep')
    {
        return;
    }

    if (bout.crowd < 0)
    {
        bout.crowd = crowdNow(cellar);
    }

    const due = Math.min(bout.crowd, Math.floor(bout.crowd * Math.min(1, bout.t / (BOUT.prep * ARRIVE)) + NEARLY));

    while (bout.came < due)
    {
        bout.came++;
        queue.push(fight.t);
    }

    let served = 0;

    // (the ones who've had time to walk up to the stall)
    while (served < queue.length && served < stall.length && fight.t - queue[served] >= REACH - NEARLY)
    {
        served++;
    }

    if (served)
    {
        queue.splice(0, served);
        sellBowls(cellar, served);
        bout.fed += served;
    }
}

// ---------- the bouts ----------
export function moveBout(cellar: Cellar, dt: number)
{
    const { fight }      = cellar;
    const { bout, rush } = fight;

    // (the doors still shut: no local fight yet, its preparation waiting at its start)
    if (fight.quiet && !rush)
    {
        bout.t = 0;

        return;
    }

    // (a win's finish holds and slows the ring's clock while its scene plays)
    bout.t += dt * ringRate(fight);
    moveFinish(cellar, dt);

    // (a boss called in by the gong waits on this local's result: after the fall it hurries)
    if (fight.called && bout.phase === 'pay' && bout.t > LANDS)
    {
        bout.t += dt * (HURRY - 1);
    }

    changePhase(cellar);
}

function changePhase(cellar: Cellar)
{
    const { fight }      = cellar;
    const { bout, rush } = fight;

    switch (bout.phase)
    {
        case 'prep':
            // (a boss's preparation lasts until his bell: rush.ts)
            if (!rush && bout.t >= BOUT.prep)
            {
                // the stall shuts: the hungry go home, and the champion wins the free show
                fight.queue = [];
                sitDown(cellar, { win: true, finish: 'push' });
            }

            break;
        case 'sit':
            startFight(cellar);
            break;
        case 'fight':
            if (!rush?.fin)
            {
                wrestle(cellar);
            }

            break;
        case 'pay':
            if (bout.t >= payLen(bout, rush))
            {
                clearHall(cellar);
            }

            break;
    }
}

function startFight({ fight, watch }: Cellar)
{
    const { bout } = fight;

    if (bout.t >= BOUT.sit)
    {
        bout.phase = 'fight';
        bout.t = 0;
        bout.noise = draw(fight) * 6;
        watch.bout?.('fight');
    }
}

function wrestle(cellar: Cellar)
{
    const { bout } = cellar.fight;
    bout.tug = tugOf(cellar.fight, bout);

    if (bout.t >= BOUT.fight)
    {
        endFight(cellar);
    }
}

// How far the champion has the other one back, -1 to 1: by the crowds at first, and by who wins towards the end.
function tugOf(fight: Fight, { t: time, noise, win, finish }: Bout)
{
    const { rush }          = fight;
    const { yours, theirs } = sides(fight);
    const all               = Math.max(1, yours + theirs);
    const line              = all * (rush ? bossOf(rush.boss).share ?? 0.5 : 0.5);
    const lean              = (yours - line) / all * 0.7;
    // (a tight one goes the other way first: the winner's driven back to his own straw, and turns it there at the end)
    const part   = time / BOUT.fight;
    const target = (win ? 1 : -1) * (finish === 'tight' ? -0.85 : 1);
    const wobble = Math.sin(time * 1.7 + noise) * 0.4 * (1 - part);

    return Math.max(-1, Math.min(1, lean + wobble + (target - lean) * ease(Math.max(0, Math.min(1, (part - 0.35) / 0.6)))));
}

// The fans go home, and the next ones come in, or the boss the gong called with his crowd.
function clearHall(cellar: Cellar)
{
    const { fight } = cellar;
    fight.rush = null;
    fight.queue = [];
    fight.bout = freshBout(fight.bout.n + 1);

    if (fight.called)
    {
        fight.called = false;
        callIn(cellar);
    }
    else
    {
        cellar.watch.bout?.('prep');
    }
}

const ease = (part: number) => part * part * (3 - 2 * part);

// The fight has luck of its own, so a forecast doesn't use up the game's.
function draw(fight: Fight)
{
    fight.seed = (fight.seed * 16807) % 2147483647;

    return fight.seed / 2147483647;
}
