import { isAtGong } from './ecs/gong';
import { cellar, CY } from './cellar';
import { GONG } from './ecs/cellarPlan';
import { putResultAway } from './ecs/resultCard';
import { bossOf, BOSSES, finish, FINISH, push, type Rush, SLAM, slamDown, slamLanded, slamOn, strength, toBeat } from './fight';
import { isTouch } from './hint';
import { buyHeld } from './input';
import { CELLAR_STAGE, level, stage } from './layout';
import { chime, fanfare, levelUp, sceneIn, shoveSound, slowSound, swooshSound, throwSound } from './sfx';
import { simulation } from './simulation';
import { view } from './stageView';
import { GONG_DY_LIMIT, UPD_GONG_SINCE_THRESHOLD, WATCHING_WATCH_THRESHOLD, amount, bannerEl, elementById, gongStrokeState, panel, updStroke, waves } from './gongStroke';

export { fit, VERDICT } from './gongStroke';
import { card, gongCardState, lossReason, render, renderBout, ring, updWatch, updWatchGo } from './gongCard';

export { ring, walkIn, coinUp, updCoin, lossReason, watchOffered } from './gongCard';

const { cellar: under } = simulation;

card.addEventListener('click', () =>
{
    putResultAway(under);
    card.hidden = true;
});

export function showCard(rush2: Rush)
{
    const boss = bossOf(rush2.boss);

    const el = (tag: string, cls: string, text = '') =>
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
}

// The loser's down, and the card comes up.
under.watch.result = rush2 =>
{
    slamChip(rush2);
    card.classList.remove('wait');

    if (rush2.win)
    {
        fanfare(3);
        chime();
    }
    else
    {
        levelUp();
    }
};

function slamChip(rush2: Rush)
{
    if (!rush2.win || rush2.slam <= 0 || card.querySelector('.slam'))
    {
        return;
    }

    const prize = card.querySelector('.prize');
    const chip  = document.createElement('span');
    chip.className = 'fchip slam';
    chip.textContent = `💥 Slam +🐡 ${amount(bossOf(rush2.boss).prize * SLAM.bonus[rush2.slam] + 0.5)}`;
    prize?.after(chip);
}

const finEl                               = elementById('finish');
const finSay                              = elementById('finSay');
const finIcon                             = elementById('finIcon');
const finMeter                            = elementById('finMeter');
const finFill                             = finMeter.querySelector('b')!;
const finBlink                            = elementById('finBlink');
let touch                                 = isTouch();
let stepWas                               = '';
let sayWas                                = '';
let slowWas                               = false;
let landWas                               = false;
let down: { x: number; y: number } | null = null;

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
    const fin  = finish();
    const step = fin?.step ?? '';
    const slow = slamOn();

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
    const land = slamLanded();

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
const power                 = elementById('power');
const powerN                = elementById('powerN');
const seasonChip            = elementById('season');
let shownPower              = -1;
let shownOn: boolean | null = null;

function renderPower()
{
    const show = stage.n === CELLAR_STAGE && level.down;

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

export const watching = () => gongCardState.watch > WATCHING_WATCH_THRESHOLD;
const DISC_Y          = 1.43;
const IN_FRONT        = 0.15;
waves.forEach(([mesh2], i) =>
{
    mesh2.visible = false;

    if (i < 2)
    {
        mesh2.position.set(GONG.x, CY + DISC_Y, GONG.z + IN_FRONT);
    }
    else
    {
        mesh2.position.set(GONG.x, CY + 0.03, GONG.z);
        mesh2.rotation.x = -Math.PI / 2;
    }

    cellar.add(mesh2);
});

export function updGong(dt: number)
{
    const atGong = isAtGong(under);

    if (atGong !== !panel.hidden)
    {
        panel.hidden = !atGong;
        gongCardState.said = '';
    }

    if (atGong)
    {
        render();
    }

    // E rings it, once a press
    const press = buyHeld() && !gongCardState.held;
    gongCardState.held = buyHeld();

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
    if (gongStrokeState.since < UPD_GONG_SINCE_THRESHOLD)
    {
        view.shake = Math.max(view.shake, 0.45 * (1 - gongStrokeState.since / 0.6) ** 2);
    }

    advanceWait();

    function advanceWait()
    {
        card.hidden ||= !under.result;

        if (gongStrokeState.bannerT > 0)
        {
            gongStrokeState.bannerT -= dt;

            if (gongStrokeState.bannerT <= 0)
            {
                bannerEl.hidden = true;
                bannerEl.classList.remove('on');
            }
        }
    }
}
