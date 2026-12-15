import { POT_PAD } from './cellarPlan';
import { canShow, currentFight } from './fight';
import { updFx } from './fx';
import { keyHeld } from './input';
import { level, stage } from './layout';
import { player } from './player';
import { potMusic } from './potMusic';
import { viewSize } from './viewSize';
import { AT_POT_STAGE_N_VALUE, ON_STAGE_N_VALUE, SHOTS, STEW_Y, UPD_SHOW_STATE_T_THRESHOLD, UPD_SHOW_STATE_T_THRESHOLD_2, UPD_SHOW_STATE_T_THRESHOLD_3, bits, cleared, drawn, end2, showCam, soupSurfaceState } from './soupSurface';

export { showCam } from './soupSurface';
import { boil, elementById, ui, updStew } from './soupStir';
import { shake } from './soupCut';
import { meter } from './soupThrow';
import { aim, bannerFor, finish, gone, scoreboard, soupSeasonState, startShow, updHops } from './soupSeason';

export { cutTimes, showing, startShow } from './soupSeason';

function begin()
{
    if (!soupSeasonState.state)
    {
        return;
    }

    // (it's kept from here on: leaving now carries on later from where it was left)
    currentFight().show = soupSeasonState.state.run;

    if (soupSeasonState.state.i >= soupSeasonState.state.steps.length)
    {
        soupSeasonState.state.i = soupSeasonState.state.steps.length - 1;
        finish();

        return;
    }

    const st = soupSeasonState.state.steps[soupSeasonState.state.i];
    soupSeasonState.state.phase = 'banner';
    soupSeasonState.state.t = 0;
    soupSeasonState.state.downSent = false;
    aim(SHOTS[st.shot]);
    ui.cap.textContent = st.cap;
    st.start();
    scoreboard();
    bannerFor(st);
}

export function stopShow()
{
    if (!soupSeasonState.state || soupSeasonState.state.phase === 'out')
    {
        return;
    }

    if (soupSeasonState.state.phase === 'play')
    {
        const st = soupSeasonState.state.steps[soupSeasonState.state.i];
        st.leave?.();

        if (st.done)
        {
            soupSeasonState.state.run.step = soupSeasonState.state.i + 1;
        }
    }

    soupSeasonState.state.phase = 'out';
    soupSeasonState.state.t = 0;
    ui.root.hidden = true;
    document.body.classList.remove('show');
    meter(null);
    boil(null);
    potMusic({ play: false });
}

// Moves the show on by `dt` (instead of the game, while it's on: game.ts).
export function updShow(dt: number)
{
    if (!soupSeasonState.state)
    {
        return;
    }

    const showState = soupSeasonState.state;
    showState.t += dt;
    updFx(dt);
    updStew(dt);
    updHops(dt);
    shake.t = Math.max(0, shake.t - dt);

    return finishSoupSeasonState();

    function finishSoupSeasonState()
    {
        if (showState.phase === 'in')
        {

            const advanceState2 = () =>
            {
                showCam.k = Math.min(1, showState.t / 0.5);

                if (showState.t >= UPD_SHOW_STATE_T_THRESHOLD)
                {
                    showState.phase = 'intro';
                    showState.t = 0;
                }
            };

            advanceState2();

            return;
        }

        if (showState.phase === 'out')
        {
            showCam.k = Math.max(0, 1 - showState.t / 0.5);

            if (showState.t >= UPD_SHOW_STATE_T_THRESHOLD)
            {
                gone();
            }

            return;
        }

        showCam.k = 1;
        const st = showState.steps[showState.i];

        advanceState();

        function advanceState()
        {
            if (showState.phase === 'banner' && showState.t > UPD_SHOW_STATE_T_THRESHOLD_2)
            {
                showState.phase = 'play';
                showState.t = 0;

                if (pressed && st.hold)
                {
                    showState.downSent = true;
                    st.down?.(viewSize.w / 2, viewSize.h / 2);
                }
            }
            else if (showState.phase === 'play')
            {
                st.update(dt);

                if (st.done)
                {
                    showState.phase = 'after';
                    showState.t = 0;
                    showState.run.step = showState.i + 1;
                    scoreboard();
                }
            }
            else if (showState.phase === 'after' && showState.t > UPD_SHOW_STATE_T_THRESHOLD_3)
            {
                showState.i++;

                if (showState.i >= showState.steps.length)
                {
                    showState.i = showState.steps.length - 1;
                    finish();
                }
                else
                {
                    begin();
                }
            }
        }
    }
}

export const showShake = () => (shake.t > 0 ? shake.t * 0.08 : 0);
// ---------- the Cook button, and the bonus on the HUD ----------
let eWas    = false;
const atPot = () => stage.n === AT_POT_STAGE_N_VALUE && level.down && Math.hypot(player.g.position.x - POT_PAD.x, player.g.position.z - POT_PAD.z) < POT_PAD.r;
const mmss  = (scale2: number) => `${Math.floor(scale2 / 60)}:${String(Math.ceil(scale2) % 60).padStart(2, '0')}`;

// Shows the Cook button while the player's at the pot (pressing E there works too), and the bonus while it lasts.
export function updCookButton()
{
    const here  = atPot() && !soupSeasonState.state;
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
    const on = stage.n === ON_STAGE_N_VALUE && currentFight().bonus.t > 0;
    ui.bonus.hidden = !on;

    if (on)
    {
        ui.bonus.querySelector('.v')!.textContent = `+${currentFight().bonus.pct}% · ${mmss(currentFight().bonus.t)}`;
    }
}

ui.btn.addEventListener('click', () =>
{
    if (atPot())
    {
        startShow();
    }
});
let pressed = false;
const play  = elementById('showPlay');
play.addEventListener('pointerdown', event =>
{
    // (the cards' buttons are pressed as buttons)
    if (!soupSeasonState.state || (event.target as Element).closest('.shCard'))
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

    if (soupSeasonState.state.phase === 'play')
    {
        soupSeasonState.state.downSent = true;
        soupSeasonState.state.steps[soupSeasonState.state.i].down?.(event.clientX, event.clientY);
    }
});
addEventListener('pointermove', event =>
{
    if (soupSeasonState.state?.phase !== 'play')
    {
        return;
    }

    const st = soupSeasonState.state.steps[soupSeasonState.state.i];

    if (pressed && !soupSeasonState.state.downSent && st.hold)
    {
        soupSeasonState.state.downSent = true;
        st.down?.(event.clientX, event.clientY);
    }

    st.move?.(event.clientX, event.clientY);
});

const lift = (event: PointerEvent) =>
{
    if (!pressed)
    {
        return;
    }

    pressed = false;

    if (soupSeasonState.state?.phase === 'play' && soupSeasonState.state.downSent)
    {
        soupSeasonState.state.steps[soupSeasonState.state.i].up?.(event.clientX, event.clientY);
    }
};

addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
// the keyboard: Space (or E) taps, holds and stirs; it starts the show from its ready card too
addEventListener('keydown', event =>
{
    if (!soupSeasonState.state || (event.code !== 'Space' && event.code !== 'KeyE'))
    {
        return;
    }

    event.preventDefault();

    if (event.repeat)
    {
        return;
    }

    if (soupSeasonState.state.phase === 'intro')
    {
        elementById('showGo').click();

        return;
    }

    if (soupSeasonState.state.phase !== 'play')
    {
        return;
    }

    const st = soupSeasonState.state.steps[soupSeasonState.state.i];

    if (st.key)
    {
        st.key();
    }
    else
    {
        st.down?.(viewSize.w / 2, viewSize.h / 2);
    }
});
addEventListener('keyup', event =>
{
    if (soupSeasonState.state?.phase !== 'play' || (event.code !== 'Space' && event.code !== 'KeyE'))
    {
        return;
    }

    const st = soupSeasonState.state.steps[soupSeasonState.state.i];

    if (st.name === 'Season')
    {
        st.up?.(0, 0);
    }
});
elementById('showGo').addEventListener('click', () =>
{
    if (soupSeasonState.state?.phase === 'intro')
    {
        ui.intro.hidden = true;
        begin();
    }
});
elementById('showShut').addEventListener('click', stopShow);
elementById('showBack').addEventListener('click', stopShow);

export const showState = () => (soupSeasonState.state ? {
    phase: soupSeasonState.state.phase, step: soupSeasonState.state.steps[soupSeasonState.state.i]?.name, stars: soupSeasonState.state.steps.map(step2 => step2.stars), run: structuredClone(soupSeasonState.state.run), hidden: cleared.length,

    aim: { dots: soupSurfaceState.set!.dots.filter(mesh2 => mesh2.visible).length, red: soupSurfaceState.set!.dots.filter(mesh2 => mesh2.visible && mesh2.material !== mesh2.userData.in).length },

    stew: { colour: end2.now.getHex(), was: end2.was.getHex(), in: bits.map(bit => bit.o.position.y - STEW_Y), rise: end2.rise },
} : null);
export const stewParts = () => (soupSurfaceState.set ? { top: soupSurfaceState.set.broth, foamFrom: soupSurfaceState.topCut!.foamFrom, bubbles: soupSurfaceState.set.bubbles, fat: soupSurfaceState.set.fat, rings: drawn.rings, streaks: drawn.streaks! } : null);
export { BONUS_TIERS } from './fight';
