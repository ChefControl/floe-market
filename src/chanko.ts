import { endPour, isAtPot, leaveShow, starsOf, startCooking, STEPS, type Show } from './ecs/cooking';
import { simulation } from './simulation';
import { canShow, currentFight } from './fight';
import { updFx } from './fx';
import { keyHeld } from './input';
import { CELLAR_STAGE, stage } from './layout';
import { potMusic } from './potMusic';
import { viewSize } from './viewSize';
import { SHOTS, STEW_Y, bits, cleared, drawn, end2, showCam, soupSurfaceState } from './soupSurface';

export { showCam } from './soupSurface';
import { boil, elementById, soupStirState, ui, updStew } from './soupStir';
import { shake } from './soupCut';
import { meter } from './soupThrow';
import { aim, bannerFor, drawResult, gone, scoreboard, showing, startShow, updHops, viewOf, type Step } from './soupSeason';

export { cutTimes } from './ecs/cookingPlan';
export { showing, startShow } from './soupSeason';

// Seconds for the camera to come down to the pot, and to go back.
const CAMERA_S = 0.5;

const { cooking } = simulation;
const { watch }   = cooking;

export const stopShow = () => leaveShow(cooking);

watch.phase = show =>
{
    switch (show.phase)
    {
        case 'banner':
            drawStart(show.i);
            break;
        case 'play':
            carryHold(show.i);
            break;
        case 'after':
            scoreboard();
            break;
        case 'result':
            drawResult(show);
            break;
        case 'out':
            putAway();
            break;
        case 'in':
        case 'intro':
            break;
    }
};

watch.closed = gone;

function drawStart(i: number)
{
    const view = viewOf(i);
    downSent = false;
    aim(SHOTS[view.shot]);
    ui.cap.textContent = view.cap;
    view.start();
    scoreboard();
    bannerFor(i);
}

function carryHold(i: number)
{
    const view = viewOf(i);

    if (pressed && view.hold)
    {
        downSent = true;
        view.down?.(viewSize.w / 2, viewSize.h / 2);
    }
}

function putAway()
{
    ui.root.hidden = true;
    document.body.classList.remove('show');
    meter(null);
    boil(null);
    potMusic({ play: false });

    // (left in the middle of a step, the soup calms down)
    if (drawing)
    {
        soupStirState.stirring = false;
    }
}

// The step being played now, as it's drawn.
const played             = () => (cooking.show?.phase === 'play' ? viewOf(cooking.show.i) : null);
let drawing: Step | null = null;

export function beforeCooking(dt: number)
{
    updFx(dt);
    updStew(dt);
    updHops(dt);
    shake.t = Math.max(0, shake.t - dt);
    drawing = played();
}

// (a step that's just been finished is drawn once more, as it ended)
export function afterCooking(dt: number)
{
    drawing?.draw(dt);

    if (cooking.show)
    {
        showCam.k = closeness(cooking.show);
    }
}

function closeness({ phase, t: seconds }: Show)
{
    if (phase === 'in')
    {
        return Math.min(1, seconds / CAMERA_S);
    }

    return phase === 'out' ? Math.max(0, 1 - seconds / CAMERA_S) : 1;
}

export const showShake = () => (shake.t > 0 ? shake.t * 0.08 : 0);
// ---------- the Cook button, and the bonus on the HUD ----------
let eWas   = false;
const mmss = (scale2: number) => `${Math.floor(scale2 / 60)}:${String(Math.ceil(scale2) % 60).padStart(2, '0')}`;

// Shows the Cook button while the player's at the pot (pressing E there works too), and the bonus while it lasts.
export function updCookButton()
{
    const here  = isAtPot(cooking) && !showing();
    const ready = canShow();
    ui.btn.hidden = !here;

    if (here)
    {
        ui.btn.disabled = !ready;
        // (waiting out the bonus)
        ui.btn.querySelector('b')!.textContent = ready ? 'Cook' : mmss(currentFight().bonus.t);
    }

    const enabled = keyHeld('e');

    if (here && ready && enabled && !eWas)
    {
        startShow();
    }

    eWas = enabled;
    const on = stage.n === CELLAR_STAGE && currentFight().bonus.t > 0;
    ui.bonus.hidden = !on;

    if (on)
    {
        ui.bonus.querySelector('.v')!.textContent = `+${currentFight().bonus.pct}% · ${mmss(currentFight().bonus.t)}`;
    }
}

ui.btn.addEventListener('click', () =>
{
    if (isAtPot(cooking))
    {
        startShow();
    }
});
let pressed = false;
// Whether the step that's on has been pressed yet: a hold from before it doesn't count till then.
let downSent = false;
const play   = elementById('showPlay');
play.addEventListener('pointerdown', event =>
{
    // (the cards' buttons are pressed as buttons)
    if (!showing() || (event.target as Element).closest('.shCard'))
    {
        return;
    }

    pressed = true;

    try
    {
        play.setPointerCapture(event.pointerId);
    }
    catch
    {
        // a pointer that's already gone
    }

    event.preventDefault();

    const view = played();

    if (view)
    {
        downSent = true;
        view.down?.(event.clientX, event.clientY);
    }
});
addEventListener('pointermove', event =>
{
    const view = played();

    if (pressed && !downSent && view?.hold)
    {
        downSent = true;
        view.down?.(event.clientX, event.clientY);
    }

    view?.move?.(event.clientX, event.clientY);
});

const lift = (event: PointerEvent) =>
{
    if (!pressed)
    {
        return;
    }

    pressed = false;

    if (downSent)
    {
        played()?.up?.(event.clientX, event.clientY);
    }
};

addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
// the keyboard: Space (or E) taps, holds and stirs; it starts the show from its ready card too
addEventListener('keydown', event =>
{
    if (!cooking.show || (event.code !== 'Space' && event.code !== 'KeyE'))
    {
        return;
    }

    event.preventDefault();

    if (event.repeat)
    {
        return;
    }

    if (cooking.show.phase === 'intro')
    {
        elementById('showGo').click();

        return;
    }

    const view = played();

    if (view?.key)
    {
        view.key();
    }
    else
    {
        view?.down?.(viewSize.w / 2, viewSize.h / 2);
    }
});
addEventListener('keyup', event =>
{
    if (event.code === 'Space' || event.code === 'KeyE')
    {
        endPour(cooking);
    }
});
elementById('showGo').addEventListener('click', () =>
{
    if (cooking.show?.phase === 'intro')
    {
        ui.intro.hidden = true;
        startCooking(cooking);
    }
});
elementById('showShut').addEventListener('click', stopShow);
elementById('showBack').addEventListener('click', stopShow);

export const showState = () => (cooking.show && {
    phase: cooking.show.phase, step: STEPS[cooking.show.i], stars: STEPS.map((_, i) => starsOf(cooking.show!, i)), run: structuredClone(cooking.show.run), hidden: cleared.length,

    aim: { dots: soupSurfaceState.set!.dots.filter(mesh2 => mesh2.visible).length, red: soupSurfaceState.set!.dots.filter(mesh2 => mesh2.visible && mesh2.material !== mesh2.userData.in).length },

    stew: { colour: end2.now.getHex(), was: end2.was.getHex(), in: bits.map(bit => bit.o.position.y - STEW_Y), rise: end2.rise },
});
export const stewParts = () => (soupSurfaceState.set ? { top: soupSurfaceState.set.broth, foamFrom: soupSurfaceState.topCut!.foamFrom, bubbles: soupSurfaceState.set.bubbles, fat: soupSurfaceState.set.fat, rings: drawn.rings, streaks: drawn.streaks! } : null);
export { BONUS_TIERS } from './fight';
