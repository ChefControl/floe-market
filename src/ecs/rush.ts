// A boss's night: calling him in, his crowd at the stall, and how it ends. Eddie can fix it.
import { BOSSES, bossOf, PER_BATCH, PRACTICE, SLAM, STALL_CAP, BATCH, WALK_IN, ING, type Boss } from './cellarNumbers';
import type { Ing } from './cellarPlan';
import { canCook, inPot, isPracticeDue, machineKind, nextBoss, type Cellar } from './cellar';
import { sellBowls } from './cellarKitchen';
import { takeIn } from './chips';
import { freshBout, syncMachines, type Fight, type Finish, type Rush } from './fightRecord';

export const FIX = { caught: [0.05, 0.15, 0.3, 0.5, 0.7], scandal: [1, 1, 2, 2, 3] };

const MOST_FIXED   = 5;
const CLOSE_CALL   = 0.1;
const RAN_SHORT    = 0.5;
const NOBODY_FIXED = { boss: -1, cut: 0, caught: false };

// ---------- Eddie's fix ----------
export const keptHome = (boss: Boss, cut: number) => Math.round(boss.crowd * cut / 10);
export const fixFee   = (boss: Boss, cut: number) => boss.stake * cut;

export function fixOn(fight: Fight)
{
    const { eddie } = fight.den;

    return nextBoss(fight) && !isPracticeDue(fight) && eddie.boss === fight.beaten && eddie.cut > 0 ? eddie : null;
}

export function setFix(fight: Fight, { cut, caught }: { cut: number; caught: boolean })
{
    if (!nextBoss(fight) || isPracticeDue(fight) || fight.rush || fight.called || fixOn(fight))
    {
        return false;
    }

    fight.den.eddie = { boss: fight.beaten, cut: Math.max(1, Math.min(MOST_FIXED, Math.round(cut))), caught };

    return true;
}

export function forgetFix({ den }: Fight)
{
    den.eddie = { ...NOBODY_FIXED };
}

// ---------- calling him in ----------
export const toBeat = (boss: Boss, crowd = boss.crowd) => Math.min(crowd, Math.floor(crowd * (boss.share ?? 0.5)) + 1);

// His crowd comes in, doors shut or not, and a local bout's called off.
export function startRush({ fight, watch }: Cellar, kept: number, fix: Rush['fix'])
{
    fight.quiet = false;
    fight.rush = {
        boss:     isPracticeDue(fight) ? -1 : fight.beaten, n:        nextBoss(fight)!.crowd - kept, turned:   0, walk:     WALK_IN, t:        0, lastTurn: 0, short:    { rice: 0, fish: 0, mush: 0 },
        dryT:     0, done:     false, win:      false, fix, kept, slam:     -1, fin:      null,
    };
    fight.queue = [];
    fight.bout = { ...freshBout(fight.bout.n), crowd: 0 };
    watch.rush?.(fight.rush);
}

export function callIn(cellar: Cellar)
{
    const { fight } = cellar;
    const boss      = nextBoss(fight)!;
    const fixed     = fixOn(fight);
    const fix       = fixed ? { cut: fixed.cut, caught: fixed.caught } : null;
    forgetFix(fight);

    if (fix?.caught)
    {
        fight.den.scandal = { cut: fix.cut, bouts: FIX.scandal[fix.cut - 1] };
    }

    startRush(cellar, fix && !fix.caught ? keptHome(boss, fix.cut) : 0, fix);
    cellar.forecasts.clear();
}

// ---------- his crowd ----------
export function moveRush(cellar: Cellar, dt: number)
{
    const { rush, stall } = cellar.fight;

    if (!rush || rush.done)
    {
        return;
    }

    if (rush.walk > 0)
    {
        rush.walk = Math.max(0, rush.walk - dt);

        return;
    }

    rush.t += dt;
    const served = Math.min(stall.length, rush.n - rush.turned);

    if (served)
    {
        sellBowls(cellar, served);
        rush.turned += served;
        rush.lastTurn = rush.t;
    }

    if (!stall.length)
    {
        noteShortage(cellar.fight, rush, dt);
    }

    // the stall shuts and his crowd sits down: as many turned as his strength (💪), and the champion wins
    if (rush.turned >= rush.n || rush.t >= bossOf(rush.boss).bell)
    {
        rush.done = true;
        rush.win = rush.turned >= toBeat(bossOf(rush.boss), rush.n);
        sitDown(cellar, { win: rush.win, finish: finishOf(rush) });
    }
}

function noteShortage(fight: Fight, rush: Rush, dt: number)
{
    rush.dryT += dt;

    if (canCook(fight))
    {
        return;
    }

    for (const ing of inPot(fight))
    {
        if (fight.pantry[ing] < PER_BATCH)
        {
            rush.short[ing] += dt;
        }
    }
}

// What they ran out of the longest.
export function worstShort({ short }: Rush): Ing | null
{
    const missing = ING.filter(ing => short[ing] > RAN_SHORT);
    missing.sort((first, second) => short[second] - short[first]);

    return missing[0] ?? null;
}

// Pots a minute it takes to beat him, with the stall full to start with.
export const needRate = (boss: Boss, crowd = boss.crowd) => Math.ceil(Math.max(0, toBeat(boss, crowd) - STALL_CAP) * 60 / boss.bell / BATCH);

// ---------- how it ends ----------
export function grand({ boss, n: crowd, turned, win }: Rush)
{
    const need = toBeat(bossOf(boss), crowd);

    return win && turned >= crowd - Math.floor((crowd - need + 1) / 3);
}

export function finishOf(rush: Rush): Finish
{
    const { n: crowd, turned } = rush;
    const need                 = toBeat(bossOf(rush.boss), crowd);

    if (grand(rush))
    {
        return 'grand';
    }

    if (rush.win)
    {
        return turned >= need + Math.ceil((crowd - need + 1) / 3) ? 'push' : 'tight';
    }

    if (turned * 2 < need)
    {
        return 'heavy';
    }

    return need - turned <= Math.round(need * CLOSE_CALL) ? 'tight' : 'push';
}

export function sitDown({ fight: { bout }, watch }: Cellar, { win, finish }: { win: boolean; finish: Finish })
{
    Object.assign(bout, { phase: 'sit', t: 0, win, tug: 0, finish });
    watch.bout?.('sit');
}

export function endFight(cellar: Cellar)
{
    const { bout, rush, den } = cellar.fight;
    bout.phase = 'pay';
    bout.t = 0;
    bout.n++;

    if (rush)
    {
        settle(cellar, rush);
    }
    // (a local bout over: one fewer for a scandal to last)
    else if (den.scandal.bouts > 0)
    {
        den.scandal.bouts--;
    }

    cellar.watch.bout?.('pay');
}

function settle(cellar: Cellar, rush: Rush)
{
    const { fight, rehearsal, watch } = cellar;

    if (rehearsal)
    {
        return;
    }

    if (rush.win)
    {
        winFight(cellar, fight, rush);
    }

    watch.rushEnd?.(rush);
}

function winFight(cellar: Cellar, fight: Fight, rush: Rush)
{
    const isPractice = rush.boss < 0;

    if (isPractice)
    {
        fight.practice = false;
        fight.sparred = true;
    }
    else
    {
        fight.beaten++;
    }

    takeIn(cellar, (isPractice ? PRACTICE : BOSSES[rush.boss]).prize * (1 + SLAM.bonus[Math.max(0, rush.slam)]), 'prize');

    if (!isPractice && fight.beaten === 1)
    {
        openGrowRoom(cellar);
    }

    if (!isPractice && fight.beaten === 2)
    {
        cellar.watch.den?.();
    }
}

// With a full crop in it, and enough on the ledge for a batch.
function openGrowRoom({ fight, watch }: Cellar)
{
    const { lines: { mush }, pantry } = fight;
    mush.n = Math.max(mush.n, 1);
    syncMachines(fight);

    for (const machine of mush.m)
    {
        machine.ready = machineKind(fight, 'mush').cap;
    }

    pantry.mush = Math.max(pantry.mush, PER_BATCH);
    watch.grow?.();
}
