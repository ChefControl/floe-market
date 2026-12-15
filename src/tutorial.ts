import { player } from './player';
import { onScreen } from './pointers';
import { d2xz } from './util';
import { viewSize } from './viewSize';
import { wallet } from './wallet';
import { cost, from, lesson, type Step } from './tutorialTasks';

export { type Lesson, forgetLessons, type Goal, lesson, learn } from './tutorialTasks';
import { OVER, TIP, arrow, bubble, dir, guide, head, more, power, ring, ringHiMat, ringMat, stars } from './tutorialSteps';

export { olderGame, loadLessons, learntLessons, cellarKnown, updTutorial, guide } from './tutorialSteps';

let factor             = 0;
let time2              = 0;
let drawn: Step | null = null;
let said               = '';
const still            = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const goalEl           = document.getElementById('goal')!;
const goalIc           = document.getElementById('goalIc')!;
const goalName         = document.getElementById('goalName')!;
const goalN            = document.getElementById('goalN')!;
const goalBar          = document.getElementById('goalBar')!;
let goalShown          = '';

// The goal by the cash: what's being saved up for, how much so far, and a bar filling up; gold once it's there.
function drawGoal()
{
    const goal2 = lesson.goal;
    const have  = Math.max(0, Math.floor(wallet.money));
    const key   = goal2 ? `${goal2.icon}${goal2.name}${goal2.need}|${Math.min(have, goal2.need)}` : '';

    if (key === goalShown)
    {
        return;
    }

    goalShown = key;
    goalEl.hidden = !goal2;

    if (!goal2)
    {
        return;
    }

    const ready = have >= goal2.need;
    goalIc.textContent = goal2.icon;
    goalName.textContent = goal2.name;
    goalN.textContent = ready ? `${cost({ goal2, value: goal2.need })} ✓` : `${cost({ goal2, value: have, held: true })} / ${cost({ goal2, value: goal2.need })}`;
    goalBar.style.width = Math.round(Math.min(1, have / Math.max(1, goal2.need)) * 100) + '%';
    goalEl.classList.toggle('ready', ready);
    goalEl.setAttribute('aria-label', ready ? `${goal2.name}: you can buy it now` : `Saving up for ${goal2.name}: ${cost({ goal2, value: have, held: true })} of ${cost({ goal2, value: goal2.need })}`);
}

const PANELS  = ['gong', 'eddie', 'monte', 'loans', 'coin', 'fightCard', 'show', 'way', 'meet'].map(id => document.getElementById(id));
const panelUp = () => PANELS.some(element => element && !element.hidden);

export function drawTutorial(dt: number)
{
    drawGoal();
    const now2 = lesson.now;
    const spot = now2?.at();

    applyDrawTutorial();

    function applyDrawTutorial()
    {
        if (now2 !== drawn)
        {
            drawn = now2;
            factor = 0;
        }
    }

    // standing there doing it, the arrow and the bubble step aside, unless what to do there needs saying
    const there = !!now2 && !!spot && !now2.stay && d2xz(player.g.position, spot) < spot.r * spot.r;
    const on    = !!now2 && !!spot && !there && !panelUp();
    factor = on ? Math.min(1, factor + dt * 4) : 0;
    time2 += dt;
    guide.visible = on && !now2.plain;
    bubble.hidden = !on;
    stars.classList.toggle('teach', on && now2.id === 'stars');
    power.classList.toggle('teach', on && now2.id === 'fed');

    return finishMakePop();

    function finishMakePop()
    {
        if (!on)
        {
            return;
        }

        const lessonNow       = now2;
        const destination     = spot;
        const { pop, object } = makePop();

        function makePop()
        {
            const calm = still();
            const bob  = calm ? 0 : Math.sin(time2 * 4) * 0.12;
            // easing out with a little overshoot, like the pop-in (pop.ts)
            const pop = 1 + 2.7 * (factor - 1) ** 3 + 1.7 * (factor - 1) ** 2;
            guide.position.set(destination.x, destination.y, destination.z);
            const tip = lessonNow.stay ? OVER : TIP;
            arrow.position.y = tip + bob;
            arrow.rotation.y = calm ? 0 : time2 * 1.5;
            arrow.scale.setScalar(Math.max(0.01, pop));
            ring.visible = destination.r > 0;
            ring.scale.setScalar(destination.r * (calm ? 1 : 1 + Math.sin(time2 * 4) * 0.06));
            ringMat.opacity = ringHiMat.opacity = calm ? 0.7 : 0.55 + Math.sin(time2 * 4) * 0.2;

            const [title, line = ''] = lessonNow.say();

            applyTextContent();

            function applyTextContent()
            {
                if (title + line !== said)
                {
                    said = title + line;
                    head.textContent = title;
                    more.textContent = line;
                    more.hidden = !line;
                }
            }

            const object = onScreen({ x: destination.x, y: destination.y + tip + 1.1, z: destination.z });

            if (object.inView && (!lessonNow.moved || d2xz(player.g.position, from) > 0.3 * 0.3))
            {
                lesson.viewed += dt;
            }

            return { pop, object };
        }

        applyBubble();

        function applyBubble()
        {
            bubble.classList.toggle('edge', !object.inView);
            // the whole bubble stays on the screen (at the edge, with room for its badge)
            const bw    = bubble.offsetWidth / 2;
            const bh    = bubble.offsetHeight / 2;
            const model = object.inView ? 8 : 22;
            const x     = Math.min(Math.max(object.x, bw + model), viewSize.w - bw - model);
            let y       = object.y;

            if (object.inView)
            {
                y = Math.max(y, bh * 2 + model);
            } // over the arrow, it sits above the point
            else
            {
                y = Math.min(Math.max(y, bh + model), viewSize.h - bh - model);
                // the badge goes where the way out of the bubble meets its rim
                const cosine = Math.cos(object.angle);
                const sn     = Math.sin(object.angle);
                const radius = Math.min(bw / Math.max(Math.abs(cosine), 1e-6), bh / Math.max(Math.abs(sn), 1e-6));
                dir.style.transform = `translate(${Math.round(cosine * radius)}px, ${Math.round(sn * radius)}px) rotate(${object.angle}rad)`;
            }

            bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, ${object.inView ? '-100%' : '-50%'}) scale(${pop.toFixed(3)})`;
        }
    }
}
