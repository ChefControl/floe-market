import { AdditiveBlending, DoubleSide, Mesh, MeshBasicMaterial, NormalBlending, RingGeometry, Vector3 } from 'three';
import { cellar, CY, gongMaterial, gongDisc, RING } from './cellar';
import { GONG, GONG_PAD, WATCH } from './cellarPlan';
import { decal, drawPad } from './decals';
import { dustFx } from './fx';
import { ringCam } from './dohyo';
import {
    type Boss, bossOf, BOSSES, BUYOUT, canRing, canShow, type Carry, currentFight, type Forecast, fixOn, forecast, ICON, type Ing, keptHome, NAME, nextBoss, practiceDue, PRACTICE, ringGong,
    finish, FINISH, push, ringRate, type Rush, sides, SLAM, slamDown, slamLanded, slamOn, strength, toBeat, worstShort, you,
} from './fight';
import { isTouch } from './hint';
import { kindOf } from './items';
import { buyHeld, keyHeld } from './input';
import { level, stage } from './layout';
import { player } from './player';
import { landsOf, moveOf } from './finishers';
import { epicFx } from './epicFx';
import { showFace } from './portraits';
import { CHAMP } from './rikishi';
import { chime, coinDrop, coinEdge, coinPing, lose, sceneIn, shoveSound, slowSound, swooshSound, throwSound, win } from './sfx';
import { CELLAR_ZOOM, view } from './stageView';
import { d2xz } from './util';

const VERDICT_RADIUS_THRESHOLD      = 1.2;
const VERDICT_RADIUS_THRESHOLD_2    = 0.85;
const VERDICT_RADIUS_THRESHOLD_3    = 0.6;
const SHOW_STAGE_N_VALUE            = 3;
const SHOW_WATCH_THRESHOLD          = 0.5;
const RENDER_BOUT_BOUT2_T_THRESHOLD = 0.5;
const GONG_DY_LIMIT                 = 40;
const WATCH_OFFERED_STAGE_N_VALUE   = 3;
const UPD_WATCH_THRESHOLD           = 0.002;
const WATCHING_WATCH_THRESHOLD      = 0.5;
const UPD_STROKE_TIME_LIMIT         = 6;
const UPD_STROKE_TIME_THRESHOLD     = 0.08;
const AT_GONG_STAGE_N_VALUE         = 3;
const UPD_GONG_SINCE_THRESHOLD      = 0.6;

const elementById = (id: string) => document.getElementById(id)!;
const amount      = (value: number) => Math.floor(value).toLocaleString('en-US');

export function fit(el: HTMLElement, least = Number(el.dataset.least) || 0.7)
{
    el.style.fontSize = '';
    el.classList.remove('two');

    if (!el.isConnected || el.clientWidth <= 0)
    {
        return;
    }

    const base = parseFloat(getComputedStyle(el).fontSize) || 16;

    for (let index = 1; index >= least - 1e-9 && el.scrollWidth > el.clientWidth + 0.5; index -= 0.05)
    {
        el.style.fontSize = `${(base * index).toFixed(1)}px`;
    }

    if (el.scrollWidth > el.clientWidth + 0.5)
    {
        el.style.fontSize = '';
        el.classList.add('two');
    }
}

const fitted: HTMLElement[] = [];

const refit = () => fitted.forEach(el => fit(el));
document.fonts?.ready?.then(refit).catch(() =>
{});

document.fonts?.addEventListener?.('loadingdone', refit);
window.addEventListener('resize', refit);

// ---------- the pads ----------
const pads = [
    { at: GONG_PAD, d: decal(GONG_PAD.r * 2, (context, width2, height) => drawPad({ context, width: width2, height, icon: '🔔' })) },
    { at: WATCH, d: decal(WATCH.r * 2, (context, width2, height) => drawPad({ context, width: width2, height, icon: '👁️' })) },
];

for (const pad of pads)
{
    pad.d.mesh.position.set(pad.at.x, CY + 0.012, pad.at.z);
    cellar.add(pad.d.mesh);
}

const on = (point: { x: number; z: number; r: number }) => level.down && d2xz(player.g.position, point) < point.r * point.r;

function carried(): Carry | null
{
    const all   = player.back.all();
    const  of   = (key2: string) => all.filter(mesh2 => kindOf(mesh2) === key2);
    const bowls = of('bowl');

    if (bowls.length)
    {
        return { k: 'bowl', bowls: bowls.map(second => !!second.userData.mush) };
    }

    const ready: [Ing, number][] = [['rice', of('rrice').length], ['fish', of('cfish').length], ['mush', of('mush').length]];
    const [ing, count]           = ready.sort((first, second) => second[1] - first[1])[0];

    return count ? { k: ing, ready: true, n: count } : null;
}

function room(carry2: Carry | null)
{
    const chooseLoad = () =>
    {
        if (!carry2)
        {
            return 0;
        }

        if (carry2.k === 'bowl')
        {
            return carry2.bowls.length;
        }

        return carry2.n;
    };

    const count = player.back.all().length;
    const  load = chooseLoad();

    return Math.max(1, player.back.cap - (count - load));
}

you.now = () =>
{
    if (!level.down)
    {
        return null;
    }

    const carry2 = carried();

    return { x: player.g.position.x, z: player.g.position.z, speed: player.speed, cap: room(carry2), carry: carry2 };
};

// ---------- your chances ----------
export type Verdict = 'win' | 'likelywin' | 'maybe' | 'likelylose' | 'lose';
export const VERDICT: Record<Verdict, string> = { win: 'Win', likelywin: 'Likely win', maybe: 'Maybe', likelylose: 'Likely lose', lose: 'Lose' };

export function verdict({ boss, forecast2, crowd2 = boss.crowd, cooked }: { boss: Boss; forecast2: Forecast; crowd2?: number; cooked?: { at35: Forecast; at50: Forecast } }): Verdict
{
    const need    = toBeat(boss, crowd2);
    const  radius = forecast2.turned / need;

    if (radius >= 1)
    {
        return radius >= VERDICT_RADIUS_THRESHOLD || forecast2.turned >= crowd2 ? 'win' : 'likelywin';
    }

    if (cooked)
    {
        if (cooked.at35.turned >= need)
        {
            return 'maybe';
        }

        if (cooked.at50.turned >= need)
        {
            return 'likelylose';
        }

        return 'lose';
    }

    {
        if (radius >= VERDICT_RADIUS_THRESHOLD_2)
        {
            return 'maybe';
        }

        if (radius >= VERDICT_RADIUS_THRESHOLD_3)
        {
            return 'likelylose';
        }

        return 'lose';
    }
}

function cookedAt(kept = 0)
{
    if (!canShow())
    {
        return undefined;
    }

    const at35  = forecast(kept, { bonus: 35 });
    const  at50 = forecast(kept, { bonus: 50 });

    return at35 && at50 ? { at35, at50 } : undefined;
}

// ---------- the gong's panel ----------
const panel    = elementById('gong');
const  vsEl    = panel.querySelector<HTMLElement>('.vs')!;
const  bossEl  = elementById('gongBoss');
const  chipsEl = elementById('gongCrowd');
const castEl   = elementById('gongCast');
const  go      = elementById('gongGo') as HTMLButtonElement;
const  youP    = elementById('gongYouP');
const  themP   = elementById('gongThemP');
fitted.push(bossEl);

const mini = (face: 'Grin' | 'Grimace') => `<svg class="mini" viewBox="-60 -60 120 120" aria-hidden="true"><use href="#coinRim"/><use href="#coinEddie"/><use href="#coin${face}"/></svg>`;

interface Row { face?: 'Grin' | 'Grimace'; say: string; v?: Verdict }
// What the panel says, so it's only rewritten when something in it changes.
let said = '';

function render()
{
    const second = nextBoss();
    const  rush2 = currentFight().rush;
    const  on    = rush2 && !rush2.done ? bossOf(rush2.boss) : second;
    // (the sparring partner's practice fight says so, first)
    const practice             = rush2 && !rush2.done ? rush2.boss < 0 : practiceDue();
    let chips: string[]        = [];
    let  rows: Row[]           = [];
    let  button: string | null = 'Ring the gong';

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
        const  fix      = fixOn();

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

    const boss   = nextBoss()!;
    const  entry = fixOn();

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

// ---------- the banner: a boss walks in ----------
const bannerEl    = elementById('fightBanner');
const  bannerWho  = elementById('bannerWho');
const  bannerGoal = elementById('bannerGoal');
const bannerFace  = elementById('bannerFace');
const  bannerTag  = elementById('bannerTag');
let bannerT       = 0;

function banner(rush2: Rush)
{
    const boss = bossOf(rush2.boss);
    bannerFace.textContent = boss.face;
    bannerTag.textContent = rush2.boss < 0 ? 'PRACTICE' : `BOSS ${rush2.boss + 1}`;
    bannerWho.textContent = `${boss.name} · ${rush2.n}\u00a0fans`; // (on a narrow phone it breaks after the ·)
    bannerGoal.textContent = `💪 ${toBeat(boss, rush2.n)} TO WIN`;
    bannerEl.classList.remove('on');
    bannerEl.hidden = false;
    void bannerEl.offsetWidth; // (so the animation starts over)
    bannerEl.classList.add('on');
    bannerT = 2.8;
}

const coinEl    = elementById('coin');
const  coinHead = elementById('coinHead');
const  coinSub  = elementById('coinSub');
// Seconds since the toss (-1: no coin up); when it comes down on its edge, drops flat, and says what it means.
let coinT    = -1;
const EDGE   = 1.4;
const  DROP  = 3.71;
const  SAYS  = 4.95;
const  READY = 5.3;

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

const sting = ({ caught }: { caught: boolean }) =>
{
    if (caught)
    {
        lose();
    }
    else
    {
        win();
        chime();
    }
};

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
const rushEl     = elementById('rush');
const  rushBell  = elementById('rushBell');
const  rushBar   = elementById('rushBar');
const  rushGoal  = elementById('rushGoal');
const  rushKnot  = elementById('rushKnot');
const rushYou    = elementById('rushYou');
const  rushThem  = elementById('rushThem');
const  rushYouP  = elementById('rushYouP');
const  rushThemP = elementById('rushThemP');
fitted.push(rushYou, rushThem);
// (the strip's small already: two lines sooner)
rushYou.dataset.least = rushThem.dataset.least = '0.85';
const card = elementById('fightCard');

let cardT                           = 0;
let  cardIn                         = 0;
let  cardSting: (() => void) | null = null;

export const cardUp = () => !card.hidden;
card.addEventListener('click', () =>
{
    card.hidden = true;
    cardIn = 0;
    cardSting = null;
});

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

export function showCard(rush2: Rush, sting?: () => void)
{
    const boss = bossOf(rush2.boss);

    const  el = (tag: string, cls: string, text = '') =>
    {
        const element = document.createElement(tag);
        element.className = cls;
        element.textContent = text;

        return element;
    };

    const kids = [el('div', 'burst'), el('div', 'hanko', rush2.win ? '勝' : '負')];
    // practice: what it takes to beat the first boss (his prize hires it)
    const next = BOSSES[0];

    if (rush2.win && rush2.boss < 0)
    {
        kids.push(el('h2', '', 'PRACTICE WON'), el('div', 'prize', `🐡 ${amount(boss.prize)}`), el('div', 'unlock', `Next: ${next.name} ${next.face} · hire a washer and salter`));
    }
    else if (rush2.win)
    {
        kids.push(el('h2', '', 'YOU WIN'), el('div', 'prize', `🐡 ${amount(boss.prize)}`), el('div', 'unlock', `🔓 New: ${boss.opens}`));
    }
    else
    {
        kids.push(el('h2', '', `SHORT BY ${toBeat(boss, rush2.n) - rush2.turned}`), el('span', 'fchip reason', lossReason(rush2)));
    }

    kids.push(el('div', 'tap', 'Tap to close'));
    card.className = `${rush2.win ? 'win' : 'lose'} wait`;
    card.replaceChildren(...kids);
    card.hidden = false;
    cardIn = landsOf(rush2, currentFight().bout.finish) + 0.35;
    cardSting = sting ?? null;
    cardR = rush2;
}

let cardR: Rush | null = null;

function slamChip()
{
    const rush2 = cardR;

    if (!rush2?.win || rush2.slam <= 0 || card.querySelector('.slam'))
    {
        return;
    }

    const prize = card.querySelector('.prize');
    const  chip = document.createElement('span');
    chip.className = 'fchip slam';
    chip.textContent = `💥 Slam +🐡 ${amount(bossOf(rush2.boss).prize * SLAM.bonus[rush2.slam] + 0.5)}`;
    prize?.after(chip);
}

let barSaid  = '';
let  fitSaid = '';

function renderBout()
{
    // (a local's from the watch spot only once the doors are open: before, there's no fight to show)
    const rush2 = currentFight().rush;
    const  show = level.down && stage.n === SHOW_STAGE_N_VALUE && !coinUp() && (!!rush2 || (watch > SHOW_WATCH_THRESHOLD && !currentFight().quiet));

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
    const  boss             = rush2 ? bossOf(rush2.boss) : null;
    const  name             = boss ? boss.name : 'Local';
    const  move             = moveOf(rush2, bout2.finish);
    const  lands            = landsOf(rush2, bout2.finish);
    const { yours, theirs } = sides();
    let left                = `${CHAMP} ${yours}`;
    let  right              = `${theirs} ${name}`;
    
    let  fill = yours + theirs ? yours / (yours + theirs) : 0.5;
    let  goal = -1;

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

const finEl     = elementById('finish');
const  finSay   = elementById('finSay');
const  finIcon  = elementById('finIcon');
const  finMeter = elementById('finMeter');
const  finFill  = finMeter.querySelector('b')!;
const  finBlink = elementById('finBlink');

let touch = isTouch();

let stepWas                                = '';
let  sayWas                                = '';
let  slowWas                               = false;
let  landWas                               = false;
let  down: { x: number; y: number } | null = null;

const bump = (element: HTMLElement) =>
{
    element.classList.remove('hit');
    void element.offsetWidth;
    element.classList.add('hit');
};

function goPush()
{
    if (push() !== null)
    {
        shoveSound();
        bump(finIcon);
    }
}

function goSlam()
{
    if (slamDown() !== null)
    {
        swooshSound();
        bump(finIcon);
    }
}

window.addEventListener('pointerdown', event =>
{
    if (event.pointerType !== 'mouse')
    {
        touch = true;
    }

    if (!finish() || (event.pointerType === 'mouse' && event.button !== 0))
    {
        return;
    }

    if ((event.target as Element | null)?.closest?.('button, a, input, select, textarea, label, .k-panel'))
    {
        return;
    }

    down = { x: event.clientX, y: event.clientY };
    goPush();
}, { capture: true });
window.addEventListener('pointermove', event =>
{
    if (!down || !finish())
    {
        return;
    }

    const dy = event.clientY - down.y;

    if (dy > GONG_DY_LIMIT && Math.abs(event.clientX - down.x) < dy)
    {
        down = null;
        goSlam();
    }
}, { capture: true });
window.addEventListener('pointerup', () =>
{
    down = null;
}, { capture: true });

window.addEventListener('keydown', event =>
{
    if (!finish())
    {
        return;
    }

    const chooseFactor = () =>
    {
        if (event.code === 'Space' || event.key === ' ')
        {
            return 'push';
        }

        if (event.code === 'ArrowDown' || event.key === 'ArrowDown' || event.code === 'KeyS' || event.key === 's')
        {
            return 'slam';
        }

        return '';
    };

    const factor = chooseFactor();

    if (!factor)
    {
        return;
    }

    event.preventDefault();

    if (!event.repeat)
    {
        (factor === 'push' ? goPush : goSlam)();
    }
}, { capture: true });

function updFinish()
{
    const fin   = finish();
    const  step = fin?.step ?? '';
    const  slow = slamOn(fin);

    // in and out: a blink, and the bars
    if (!!step !== !!stepWas)
    {
        finBlink.classList.remove('go');
        void finBlink.offsetWidth;
        finBlink.classList.add('go');

        if (step)
        {
            sceneIn();
        }
    }

    finEl.classList.toggle('on', !!fin);
    document.body.classList.toggle('cine', !!fin);
    const land = slamLanded(fin);

    if (slow && !slowWas)
    {
        slowSound();
    }

    advanceWhat();

function advanceWhat()
{
if (land && !landWas)
    {
        throwSound(fin!.slam);
    }

    stepWas = step;
    slowWas = slow;
    landWas = land;

    // what to do, in a picture and a few words: the push, then the slam (and how it went)
    const chooseWhat = () =>
    {
        if (fin?.step === 'push')
        {
            return 'push';
        }

        if (slow)
        {
            return 'slam';
        }

        return '';
    };

    const what = chooseWhat();

    const chooseSay = () =>
    {
        if (what === 'push')
        {
            return 'Push him out!';
        }

        if (what === 'slam')
        {
            return 'Slam him down!';
        }

        if (land)
        {
            if (fin!.slam > 1)
            {
                return 'PERFECT SLAM!';
            }

            return 'SLAM!';
        }

        return '';
    };

    const say = chooseSay();

    if (say !== sayWas)
    {
        sayWas = say;
        finSay.textContent = say;
        finIcon.className = what ? `${what} ${touch ? 'finger' : 'key'}` : '';

        const chooseInnerHTML = (): string =>
        {
            if (!what)
            {
                return '';
            }

            if (touch)
            {
                return '<i>👆</i>';
            }

            return `<kbd>${what === 'push' ? 'SPACE' : '↓'}</kbd>`;
        };

        finIcon.innerHTML = chooseInnerHTML();
    }

    finMeter.hidden = what !== 'push';

    if (fin)
    {
        finFill.style.width = `${(fin.n / FINISH.need * 100).toFixed(1)}%`;
        finMeter.classList.toggle('half', fin.n >= FINISH.half);
    }
}
}

export const finishSaid = () => sayWas;

// ---------- 💪 ----------
const power                  = elementById('power');
const  powerN                = elementById('powerN');
const  seasonChip            = elementById('season');
let shownPower               = -1;
let  shownOn: boolean | null = null;

function renderPower()
{
    const show = stage.n === SHOW_STAGE_N_VALUE && level.down;

    if (show !== shownOn)
    {
        shownOn = show;
        power.hidden = !show;
        seasonChip.hidden = show;
    }

    const count = strength();

    if (show && count !== shownPower)
    {
        shownPower = count;
        powerN.textContent = String(count);
    }
}

const watchGo = elementById('watchGo') as HTMLButtonElement;
// The button's on (for this fight only), and whether V was down last frame.
let watchOn = false;
let  vHeld  = false;

export const watchOffered = () => level.down && stage.n === WATCH_OFFERED_STAGE_N_VALUE && !!currentFight().rush && currentFight().bout.phase !== 'prep' && !coinUp();
watchGo.addEventListener('click', () =>
{
    if (watchOffered())
    {
        watchOn = !watchOn;
    }
});

function updWatchGo()
{
    const enabled = keyHeld('v');
    const  press  = enabled && !vHeld;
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

let watch        = 0;
const flashEl    = document.getElementById('ringFlash')!;
const lessMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };

function updWatch(dt: number)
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

export const watching = () => watch > WATCHING_WATCH_THRESHOLD;

let since = Infinity;
// The player's stroke: which way they're knocked (away from the gong) and how far they've gone so far.
let recoil: { x: number; z: number; gone: number } | null = null;

const KNOCK = 0.3;
const  POSE = 0.9;

const DISC_Y = 1.43;

const waveMat = ({ color, add }: { color: number; add: boolean }) => new MeshBasicMaterial({
    color, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, blending: add ? AdditiveBlending : NormalBlending,
});
const waves: [Mesh, number, number, number][] = [
    [new Mesh(new RingGeometry(0.92, 1, 48), waveMat({ color: 0xFFE2A0, add: true })), 0, 0.45, 1.2],
    [new Mesh(new RingGeometry(0.94, 1, 48), waveMat({ color: 0xFFE2A0, add: true })), 0.13, 0.5, 1.6],
    [new Mesh(new RingGeometry(0.85, 1, 48), waveMat({ color: 0xC9B48C, add: false })), 0.03, 0.6, 2.3],
];
waves.forEach(([mesh2], i) =>
{
    mesh2.visible = false;

    if (i < 2)
    {
        mesh2.position.set(GONG.x, CY + DISC_Y, GONG.z + 0.06);
    }
    else
    {
        mesh2.position.set(GONG.x, CY + 0.03, GONG.z);
        mesh2.rotation.x = -Math.PI / 2;
    }

    cellar.add(mesh2);
});
const feet = new Vector3();

function struck()
{
    since = 0;
    feet.set(GONG.x, CY + 0.05, GONG.z);

    for (const scale2 of [-1, 1])
    {
        dustFx({ at: feet.setX(GONG.x + scale2 * 0.85), count: 5, big: 0.8 });
    }

    if (!on(GONG_PAD))
    {
        return;
    }

    const point     = player.g.position;
    const  distance = Math.hypot(point.x - GONG.x, point.z - GONG.z) || 1;
    recoil = { x: (point.x - GONG.x) / distance, z: (point.z - GONG.z) / distance, gone: 0 };
    player.h = Math.atan2(-recoil.x, -recoil.z);
}

const ease = (factor: number) => 1 - (1 - factor) ** 3;

function updStroke(dt: number)
{
    if (since === Infinity)
    {
        return;
    }

    since += dt;
    const time = since;
    // the disc: thrown back away from the striker, and swinging slow (a heavy pendulum) and shivering as it rings
    gongDisc.rotation.x = 0.2 * Math.exp(-time * 0.9) * Math.sin(time * 4.6) + 0.012 * Math.exp(-time * 3) * Math.sin(time * 70);
    const bronze = gongMaterial();

    if (bronze)
    {
        bronze.emissiveIntensity = 1 + 2.4 * Math.exp(-time * 3.5);
    }

    placeEase();

function placeEase()
{
for (const [mesh2, at, life, far] of waves)
    {
        const factor = (time - at) / life;
        mesh2.visible = factor > 0 && factor < 1;

        if (!mesh2.visible)
        {
            continue;
        }

        mesh2.scale.setScalar(0.7 + far * ease(factor));
        (mesh2.material as MeshBasicMaterial).opacity = (1 - factor) ** 1.5 * (mesh2 === waves[2][0] ? 0.4 : 0.75);
    }

    if (time > UPD_STROKE_TIME_LIMIT)
    {
        since = Infinity;
        gongDisc.rotation.x = 0;

        if (bronze)
        {
            bronze.emissiveIntensity = 1;
        }
    }
}

    // the player: knocked back (easing out), leaning away and squashed by the blow, their striking arm flung up
    return finishArm();

function finishArm()
{
if (!recoil)
    {
        return;
    }

    const point = player.g.position;
    const  to   = KNOCK * ease(Math.min(1, time / 0.3));
    const  step = to - recoil.gone;
    point.x += recoil.x * step;
    point.z += recoil.z * step;
    recoil.gone = to;
    const second  = player.g.body;
    const  width2 = Math.max(0, 1 - time / POSE) ** 2;
    second.rotation.x = -0.3 * Math.exp(-time * 5) * Math.cos(time * 9) * (time < UPD_STROKE_TIME_THRESHOLD ? time / 0.08 : 1);
    second.scale.y *= 1 - 0.07 * Math.exp(-time * 9);
    const arm = player.g.arms[0];
    arm.rotation.x += (-2.3 - arm.rotation.x) * width2;
    arm.rotation.z += (-0.5 - arm.rotation.z) * width2;

    if (time >= POSE)
    {
        recoil = null;
    }
}
}

// ---------- every frame ----------
let held = false;

export function updGong(dt: number)
{
    const atGong = on(GONG_PAD) && stage.n === AT_GONG_STAGE_N_VALUE;

    if (atGong !== !panel.hidden)
    {
        panel.hidden = !atGong;
        said = '';
    }

    if (atGong)
    {
        render();
    }

    // E rings it, once a press
    const press = buyHeld() && !held;
    held = buyHeld();

    if (atGong && press)
    {
        ring();
    }

    updStroke(dt);
    renderBout();
    updFinish();
    renderPower();
    updWatchGo();
    updWatch(dt);

    // the stroke's jolt (on top of the ring's, if the camera's on it)
    if (since < UPD_GONG_SINCE_THRESHOLD)
    {
        view.shake = Math.max(view.shake, 0.45 * (1 - since / 0.6) ** 2);
    }

    advanceWait();

function advanceWait()
{
if (cardIn > 0 && (cardIn -= dt * ringRate()) <= 0)
    {
        cardIn = 0;
        slamChip();
        card.classList.remove('wait');
        cardT = 10;
        cardSting?.();
        cardSting = null;
    }
    else if (cardT > 0)
    {
        cardT -= dt;

        if (cardT <= 0)
        {
            card.hidden = true;
        }
    }

    if (bannerT > 0)
    {
        bannerT -= dt;

        if (bannerT <= 0)
        {
            bannerEl.hidden = true;
            bannerEl.classList.remove('on');
        }
    }
}
}
