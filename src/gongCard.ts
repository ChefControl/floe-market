import { CY, RING } from './cellar';
import { WATCH } from './cellarPlan';
import { ringCam } from './dohyo';
import { type Boss, bossOf, BUYOUT, canRing, currentFight, fixOn, forecast, ICON, keptHome, NAME, nextBoss, practiceDue, PRACTICE, ringGong, finish, type Rush, sides, toBeat, worstShort } from './fight';
import { buyHeld, keyHeld } from './input';
import { level, stage } from './layout';
import { player } from './player';
import { landsOf, moveOf } from './finishers';
import { epicFx } from './epicFx';
import { showFace } from './portraits';
import { CHAMP } from './rikishi';
import { coinDrop, coinEdge, coinPing } from './sfx';
import { CELLAR_ZOOM, view } from './stageView';
import { DROP, EDGE, READY, RENDER_BOUT_BOUT2_T_THRESHOLD, SAYS, SHOW_STAGE_N_VALUE, SHOW_WATCH_THRESHOLD, UPD_WATCH_THRESHOLD, VERDICT, WATCH_OFFERED_STAGE_N_VALUE, amount, banner, bossEl, castEl, chipsEl, coinEl, coinHead, coinSub, cookedAt, elementById, fit, fitted, go, lessMotion, mini, on, panel, sting, struck, themP, type Row, updStroke, verdict, vsEl, youP } from './gongStroke';

export const gongCardState = {
    get said()
    {
        return said;
    },
    set said(value)
    {
        said = value;
    },
    get watch()
    {
        return watch;
    },
    get held()
    {
        return held;
    },
    set held(value)
    {
        held = value;
    },
};
// What the panel says, so it's only rewritten when something in it changes.
let said = '';

export function render()
{
    const second = nextBoss();
    const rush2  = currentFight().rush;
    const on     = rush2 && !rush2.done ? bossOf(rush2.boss) : second;
    // (the sparring partner's practice fight says so, first)
    const practice            = rush2 && !rush2.done ? rush2.boss < 0 : practiceDue();
    let chips: string[]       = [];
    let rows: Row[]           = [];
    let button: string | null = 'Ring the gong';

    const applyRush2 = () =>
    {
        if (rush2 && !rush2.done)
        {
            chips = [`👥 ${rush2.n}`, `💪 ${toBeat(on!, rush2.n)}`, `🔔 ${on!.bell} s`, `🐡 ${amount(on!.prize)}`];

            if (practice)
            {
                chips.unshift(`${PRACTICE.face} Practice`);
            }

            rows = [{ say: 'Keep the bowls coming!' }];
            button = null;
        }
        else if (second && currentFight().called)
        {
            // (rung while a local fight was on: he walks in once it's over)
            chips = [`👥 ${second.crowd}`, `💪 ${toBeat(second)}`, `🔔 ${second.bell} s`, `🐡 ${amount(second.prize)}`];
            rows = [{ say: 'He walks in after this fight' }];
            button = null;
        }
        else if (!second)
        {
            rows = [{ say: 'All five beaten' }, { say: `Buy Mr. Fugu out: 🐡 ${amount(BUYOUT)}` }];
            button = null;
        }
        else
        {
            const applyFix = () =>
            {
                chips = [`👥 ${second.crowd}`, `💪 ${toBeat(second)}`, `🔔 ${second.bell} s`, `🐡 ${amount(second.prize)}`];

                if (practice)
                {
                    chips.unshift(`${PRACTICE.face} Practice`);
                }

                // (no forecast while the last boss's crowd is still on the floor: the gong can't be rung until it clears)
                const forecast2 = rush2 ? null : forecast();
                const fix       = fixOn();

                if (forecast2 && fix)
                {
                    // one for each way his coin could land: the fix holding, his boys keeping some home; or caught, all of them
                    const kept = keptHome(second, fix.cut);
                    rows = [{ face: 'Grin', say: 'Fix holds', v: verdict({ boss: second, forecast2: forecast(kept)!, crowd2: second.crowd - kept, cooked: cookedAt(kept) }) }, { face: 'Grimace', say: 'Caught', v: verdict({ boss: second, forecast2, crowd2: second.crowd, cooked: cookedAt() }) }];
                }
                else if (forecast2)
                {
                    rows = [{ say: 'Your chances', v: verdict({ boss: second, forecast2, crowd2: second.crowd, cooked: cookedAt() }) }];
                }

                if (rush2)
                {
                    button = 'Wait for the ring to clear';
                }
            };

            applyFix();
        }
    };

    applyRush2();

    return finishKey();

    function finishKey()
    {
        const key = JSON.stringify([on?.name, chips, rows, button]);

        if (key === said)
        {
            return;
        }

        said = key;
        vsEl.hidden = !on;

        if (on)
        {
            bossEl.textContent = on.name;
            fit(bossEl);
            showFace(youP, 'champ', '🍙');
            showFace(themP, on.kind ?? 'local', on.face);
        }

        chipsEl.replaceChildren(...chips.map(character =>
        {
            const hTMLSpanElement = document.createElement('span');
            hTMLSpanElement.className = 'fchip';
            hTMLSpanElement.textContent = character;

            return hTMLSpanElement;
        }));
        castEl.replaceChildren(...rows.map(row =>
        {
            const element = document.createElement('div');
            element.className = row.face ? 'odds fix' : 'odds';

            if (row.face)
            {
                element.insertAdjacentHTML('beforeend', mini(row.face));
            }

            const say = document.createElement('span');
            say.className = 'lbl';
            say.textContent = row.say;
            element.append(say);

            if (row.v)
            {
                const hTMLSpanElement = document.createElement('span');
                hTMLSpanElement.className = `seal v-${row.v}`;
                hTMLSpanElement.textContent = VERDICT[row.v];
                element.append(hTMLSpanElement);
            }

            return element;
        }));
        go.hidden = button === null;

        if (button)
        {
            go.textContent = button;
            go.disabled = !!rush2;
        }
    }
}

export function ring()
{
    if (!canRing())
    {
        return false;
    }

    const boss  = nextBoss()!;
    const entry = fixOn();

    // (the coin's up before he's called in, so his banner waits for it)
    if (entry)
    {
        toss(boss, entry.caught, entry.caught ? boss.crowd : boss.crowd - keptHome(boss, entry.cut));
    }

    ringGong();
    struck();
    said = '';

    return true;
}

export function walkIn(rush2: Rush)
{
    if (!coinUp())
    {
        banner(rush2);
    }
}

go.addEventListener('click', () =>
{
    if (!go.disabled)
    {
        ring();
    }
});
// Seconds since the toss (-1: no coin up); when it comes down on its edge, drops flat, and says what it means.
let coinT           = -1;
export const coinUp = () => coinT >= 0;

function toss(boss: Boss, caught: boolean, count: number)
{
    coinEl.className = caught ? 'caught' : 'hold';
    coinHead.textContent = caught ? '🗞️ CAUGHT!' : 'THE FIX HOLDS';
    coinSub.textContent = caught ? `He brings all ${count}` : `${boss.name} brings ${count}, not ${boss.crowd}`;
    coinEl.hidden = false;
    panel.hidden = true;
    player.held = true;
    player.moving = false;
    coinT = 0;

    if (lessMotion.matches)
    {
        coinT = SAYS;
        sting({ caught });
    }
    else
    {
        coinPing();
    }
}

function endCoin()
{
    coinEl.hidden = true;
    coinEl.classList.remove('ready');
    coinT = -1;
    player.held = false;
    said = '';
    // (or, with a local fight being seen out, when he walks in after it)
    const rushNow = currentFight().rush;

    if (rushNow)
    {
        banner(rushNow);
    }
}

coinEl.addEventListener('click', () =>
{
    if (coinT >= READY)
    {
        endCoin();
    }
});

export function updCoin(dt: number)
{
    if (coinT < 0)
    {
        return;
    }

    const was = coinT;
    coinT += dt;
    const passed = (time: number) => was < time && coinT >= time;

    if (passed(EDGE))
    {
        coinEdge();
    }

    if (passed(DROP))
    {
        coinDrop();
    }

    if (passed(SAYS))
    {
        sting({ caught: coinEl.classList.contains('caught') });
    }

    if (coinT >= READY)
    {
        coinEl.classList.add('ready');
    }

    const press = buyHeld() && !held;
    held = buyHeld();

    if (press && coinT >= READY)
    {
        endCoin();
    }

    updStroke(dt);
}

// ---------- the strip, and the card after a boss ----------
const rushEl    = elementById('rush');
const rushBell  = elementById('rushBell');
const rushBar   = elementById('rushBar');
const rushGoal  = elementById('rushGoal');
const rushKnot  = elementById('rushKnot');
const rushYou   = elementById('rushYou');
const rushThem  = elementById('rushThem');
const rushYouP  = elementById('rushYouP');
const rushThemP = elementById('rushThemP');
fitted.push(rushYou, rushThem);
// (the strip's small already: two lines sooner)
rushYou.dataset.least = rushThem.dataset.least = '0.85';
export const card = elementById('fightCard');

export function lossReason(rush2: Rush)
{
    const worst = worstShort(rush2);

    if (rush2.dryT > 1 && worst)
    {
        return `${ICON[worst]} Pot waited on ${NAME[worst]}`;
    }

    if (rush2.dryT > 1)
    {
        return `🍲 Soup bar empty ${Math.round(rush2.dryT)} s`;
    }

    return '🍲 Kitchen too slow for his crowd';
}

let barSaid = '';
let fitSaid = '';

export function renderBout()
{
    // (a local's from the watch spot only once the doors are open: before, there's no fight to show)
    const rush2 = currentFight().rush;
    const show  = level.down && stage.n === SHOW_STAGE_N_VALUE && !coinUp() && (!!rush2 || (watch > SHOW_WATCH_THRESHOLD && !currentFight().quiet));

    if (show === rushEl.hidden)
    {
        rushEl.hidden = !show;
        rushEl.classList.toggle('in', show);
    }

    return finishBout2();

    function finishBout2()
    {
        if (!show)
        {
            barSaid = fitSaid = '';

            return;
        }

        const bout2             = currentFight().bout;
        const boss              = rush2 ? bossOf(rush2.boss) : null;
        const name              = boss ? boss.name : 'Local';
        const move              = moveOf(rush2, bout2.finish);
        const lands             = landsOf(rush2, bout2.finish);
        const { yours, theirs } = sides();
        let left                = `${CHAMP} ${yours}`;
        let right               = `${theirs} ${name}`;

        let fill = yours + theirs ? yours / (yours + theirs) : 0.5;
        let goal = -1;

        const mid = applyBout2();

        function applyBout2(): string
        {
            let mid: string;

            if (rush2 && bout2.phase === 'prep')
            {
                // (his bell waits for his whole crowd to reach the bar)
                left = `${CHAMP} ${rush2.turned}`;
                right = `${rush2.n - rush2.turned} ${name}`;
                mid = `🔔 ${Math.max(0, Math.ceil(boss!.bell - rush2.t))}`;
                fill = rush2.turned / rush2.n;
                goal = toBeat(boss!, rush2.n) / rush2.n;
            }
            else if (bout2.phase === 'pay' && move && bout2.t >= RENDER_BOUT_BOUT2_T_THRESHOLD && bout2.t < lands + 1.2)
            {
                mid = move.name;
            }
            else if (bout2.phase === 'fight' || (bout2.phase === 'pay' && bout2.t < lands))
            {
                mid = 'FIGHT!';
            }
            // (who won, once the loser's down)
            else if (bout2.phase === 'pay')
            {
                mid = bout2.win ? 'WIN!' : 'LOSE';
            }
            else
            {
                mid = 'VS';
            }

            return mid;
        }

        // (the knot waits on the middle until the fight pulls it one way or the other)
        const knot = bout2.phase === 'fight' || bout2.phase === 'pay' ? 50 - bout2.tug * 46 : -1;
        const key  = [name, left, mid, right, Math.round(fill * 200), Math.round(goal * 200), Math.round(knot * 2)].join('|');

        return finishLocal();

        function finishLocal()
        {
            if (key === barSaid)
            {
                return;
            }

            barSaid = key;
            showFace(rushYouP, 'champ', '🍙');

            if (boss)
            {
                showFace(rushThemP, boss.kind ?? 'local', boss.face);
            }
            else
            {
                showFace(rushThemP, 'local', '🙂');
            }

            rushYou.textContent = left;
            rushBell.textContent = mid;
            rushThem.textContent = right;
            const words = [left, mid, right].join('|');

            if (words !== fitSaid)
            {
                fitSaid = words;
                fit(rushYou);
                fit(rushThem);
            }

            rushBar.style.width = Math.round(fill * 1000) / 10 + '%';
            rushGoal.hidden = goal < 0;
            rushGoal.style.left = Math.round(goal * 1000) / 10 + '%';
            rushKnot.hidden = knot < 0;
            rushKnot.style.left = Math.round(knot * 10) / 10 + '%';
        }
    }
}

const watchGo = elementById('watchGo') as HTMLButtonElement;
// The button's on (for this fight only), and whether V was down last frame.
let watchOn               = false;
let vHeld                 = false;
export const watchOffered = () => level.down && stage.n === WATCH_OFFERED_STAGE_N_VALUE && !!currentFight().rush && currentFight().bout.phase !== 'prep' && !coinUp();
watchGo.addEventListener('click', () =>
{
    if (watchOffered())
    {
        watchOn = !watchOn;
    }
});

export function updWatchGo()
{
    const enabled = keyHeld('v');
    const press   = enabled && !vHeld;
    vHeld = enabled;
    const offered = watchOffered();

    if (!offered)
    {
        watchOn = false;
    }
    else if (press)
    {
        watchOn = !watchOn;
    }

    // (and out of the way while a win's finish has the screen)
    const show = offered && !finish();

    if (show === watchGo.hidden)
    {
        watchGo.hidden = !show;
    }

    // (standing on the spot watches too, and it says so)
    const shown = watchOn || on(WATCH);

    if (watchGo.getAttribute('aria-pressed') !== String(shown))
    {
        watchGo.setAttribute('aria-pressed', String(shown));
        watchGo.textContent = shown ? '👁️ Watching' : '👁️ Watch';
    }
}

let watch     = 0;
const flashEl = document.getElementById('ringFlash')!;

export function updWatch(dt: number)
{

    const want = on(WATCH) || ringCam.take || watchOn || !!finish() ? 1 : 0;
    view.shake = 0;

    if (want === 0 && watch === 0)
    {
        flashEl.style.opacity = '0';
        epicFx.watch = 0;

        return;
    }

    watch += (want - watch) * Math.min(1, dt * 2.5);

    if (Math.abs(want - watch) < UPD_WATCH_THRESHOLD)
    {
        watch = want;
    }

    epicFx.watch = watch;

    const punch = Math.min(1, ringCam.punch) * watch;
    // (and an epic looks up after a man thrown high, and pulls back to keep it all in)
    view.focus.set(RING.x + (ringCam.at.x - RING.x) * 0.6 * punch, CY + 0.4 + ringCam.y * watch, RING.z + (ringCam.at.z - RING.z) * 0.6 * punch);
    view.k = 0.85 * watch;
    view.zoom = CELLAR_ZOOM * (1 - 0.45 * watch) * (1 - 0.25 * punch) * (1 + 0.8 * ringCam.wide * watch);
    view.shake = ringCam.shake * watch;
    flashEl.style.opacity = lessMotion.matches ? '0' : String(Math.min(1, ringCam.flash) * 0.8 * watch);
}

// ---------- every frame ----------
let held = false;
