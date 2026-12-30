import './errors'; // must stay first: catches errors thrown while the other modules build the scene
import './noMenus';
import { batchStill } from './batch';
import { tableView } from './casinoKit';
import { tipsiness } from './ecs/player';
import { initCloud } from './cloud';
import { CLOSE, CLOSE_AIM, closeUp } from './customize';
import { DEMO, startDemo } from './fuguDemo';
import { tick } from './game';
import { frameDrawn, isPotato } from './graphics';
import { initHint, updHint } from './hint';
import { inputVec } from './input';
import { hideAbove } from './levelCull';
import { level } from './layout';
import { whenPacked } from './models/compact';
import { shadeYacht } from './yachtShade';
import { showCam, showShake } from './chanko';
import { drawOffer, offerCam } from './offer';
import { finishCam } from './dohyo';
import { updKofi } from './kofi';
import { player } from './player';
import { updPointers } from './pointers';
import { drawPooled } from './pooled';
import { initReports, updReports } from './report';
import { camera, cameraScale, fog, OFF, renderer, scene, sun, sunOff } from './render';
import { isStale, load, startAutosave, wipeSave } from './save';
import { initScores } from './scores';
import { drawMeet, meetCam } from './meet';
import { drawWay, wayCam } from './southDoor';
import './settings';
import { view } from './stageView';
import { newBubbleFrame } from './speech';
import { drawTutorial } from './tutorial';
import { hud, keepInSight } from './ui';
import { jitter } from './kit';
import { V } from './util';

const shakeOffset = V(0, 0, 0);
import { beachCam, drawBeach } from './beach';
import { simulation } from './simulation';

const MAIN_THRESHOLD_LIMIT = 600;

if (DEMO)
{
    startDemo();
}
else
{
    load();
    startAutosave();
    initCloud();
    initReports();
    initHint();
    initScores();
}

batchStill(scene);
// (the items, chips and fish: a call for each kind, pooled.ts)
drawPooled(scene);

// the demo build's tool panel (demo.ts); the game itself never loads it
if (import.meta.env.MODE === 'demo')
{
    void import('./demo');
}

// the UI kit's showcase, ?ui=kit (uiShowcase.ts): in dev and demo builds only
if ((import.meta.env.DEV || import.meta.env.MODE === 'demo') && new URLSearchParams(location.search).get('ui') === 'kit')
{
    void import('./uiShowcase');
}

// Cooking Hazard's greybox, ?arcade=on (hazardPlay.ts): the arcade cabinet's fight, in dev and demo builds only
if ((import.meta.env.DEV || import.meta.env.MODE === 'demo') && new URLSearchParams(location.search).get('arcade') === 'on')
{
    void import('./hazardPlay').then(model => model.openHazard());
}

const restartBtn  = document.getElementById('restart')!;
const restartText = document.getElementById('restartText')!;
let armT: ReturnType<typeof setTimeout> | undefined;
let armedAt = 0;
restartBtn.addEventListener('click', () =>
{
    // First tap arms the button; a second, deliberate tap within 2.5s erases the save.
    if (!restartBtn.classList.contains('armed'))
    {
        restartBtn.classList.add('armed');
        restartText.textContent = 'Tap again to erase progress';
        armedAt = performance.now();
        clearTimeout(armT);
        armT = setTimeout(() =>
        {
            restartBtn.classList.remove('armed');
            restartText.textContent = 'Restart';
        }, 2500);

        return;
    }

    // Both taps of a double-tap land within a few hundred ms; that shouldn't erase everything.
    if (performance.now() - armedAt < MAIN_THRESHOLD_LIMIT)
    {
        return;
    }

    wipeSave();
    location.reload();
});

// ---------- loop ----------
const camTarget    = player.g.position.clone();
const look         = camTarget.clone();
const camOff       = OFF.clone();
const aim          = look.clone();
const smooth       = (factor: number) => factor * factor * (3 - 2 * factor);
let last           = performance.now();
const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };

const POTATO_MS = 1000 / 30 - 2;

function frame(now: number)
{
    if (isPotato() && now - last < POTATO_MS)
    {
        requestAnimationFrame(frame);

        return;
    }

    frameDrawn((now - last) / 1000);
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // a first frame can be stamped before boot
    last = now;
    newBubbleFrame();

    addTable();

    function addTable()
    {
        if (!isStale())
        {
            tick(dt);
            updKofi(dt);
            updReports(dt);
        }

        if (view.snap)
        {
            camTarget.copy(player.g.position);
            view.snap = false;
        }

        camTarget.lerp(player.g.position, Math.min(1, dt * 6));
        look.copy(camTarget).lerp(view.focus, view.k);
        const factor = cameraScale() * view.zoom * view.close;
        const near   = closeUp(dt);
        camOff.copy(OFF).multiplyScalar(factor).lerp(CLOSE, near);
        camera.position.copy(look).add(camOff);
        // a little over the player's feet; something else in view, at its middle
        aim.set(look.x, look.y + 0.4 * (1 - view.k) + (CLOSE_AIM - 0.4) * near, look.z);
        const table = tableView(dt);

        if (table.k > 0)
        {
            camera.position.lerp(table.eye, table.k);
            aim.lerp(table.at, table.k);
        }

        // Mr. Fugu's offer cuts to its own view of the hatch, and eases back to the player afterwards.
        drawOffer();

        addLerp();
    }

    function addLerp()
    {
        if (offerCam.k > 0)
        {
            const second = smooth(offerCam.k);
            const scale  = offerCam.shake * 0.25;
            camera.position.lerp(offerCam.pos, second);
            aim.lerp(offerCam.look, second);

            if (scale)
            {
                camera.position.add(shakeOffset.set((Math.random() - 0.5) * scale, (Math.random() - 0.5) * scale, 0));
            }
        }

        // a win's finish, close and low on the pair at the straw (dohyo.ts)
        if (finishCam.k > 0)
        {
            const second2 = smooth(finishCam.k);
            camera.position.lerp(finishCam.pos, second2);
            aim.lerp(finishCam.look, second2);
        }

        // the way south: Mr. Fugu with his matchbook, and the doorman looking you over at his door (southDoor.ts)
        if (wayCam.k > 0)
        {
            const second3 = smooth(wayCam.k);
            camera.position.lerp(wayCam.pos, second3);
            aim.lerp(wayCam.look, second3);
        }

        // one of the Family introducing himself in the Undertow (meet.ts)
        drawMeet();

        if (meetCam.k > 0)
        {
            const second4 = smooth(meetCam.k);
            camera.position.lerp(meetCam.pos, second4);
            aim.lerp(meetCam.look, second4);
        }
    }

    // playing paddle ball on the beach (beach.ts): in on the court from the side
    drawBeach();

    positionCamera();

    function positionCamera()
    {
        if (beachCam.k > 0)
        {
            const second5 = smooth(beachCam.k);
            camera.position.lerp(beachCam.pos, second5);
            aim.lerp(beachCam.look, second5);
        }

        // the cooking show at the pot: its own camera on the stew (chanko.ts), jolting a little on a chop
        addJitter();

        sun.target.position.copy(look);

        keepInSight(dt, view.k);
        updHint({ dt, walking: !!inputVec() });
        updPointers(dt);
        drawTutorial(dt);
        hud(dt);
        // (down in the cellar, the world up top isn't drawn: levelCull.ts)
        const showAbove = hideAbove();

        if (!level.down)
        {
            shadeYacht();
        }

        renderer.render(scene, camera);
        showAbove();
        drawWay();

        function addJitter()
        {
            if (showCam.k > 0)
            {
                const second6 = smooth(showCam.k);
                const scale2  = reduceMotion.matches ? 0 : showShake();
                camera.position.lerp(showCam.pos, second6);
                aim.lerp(showCam.look, second6);

                if (scale2)
                {
                    camera.position.add(shakeOffset.set(jitter(-scale2, scale2), jitter(-scale2, scale2), jitter(-scale2, scale2)));
                }
            }

            // tipsy: the view sways and rolls (not for players who'd rather less motion)
            const sway = reduceMotion.matches ? 0 : tipsiness(simulation.player);

            if (sway)
            {
                aim.x += Math.sin(now / 760) * 0.45 * sway;
                aim.z += Math.cos(now / 910) * 0.3 * sway;
            }

            // a big hit in the ring, seen from the watch spot (not for players who'd rather less motion)
            if (view.shake && !reduceMotion.matches)
            {
                const scale3 = view.shake * 0.35;
                camera.position.add(shakeOffset.set(jitter(-scale3, scale3), jitter(-scale3, scale3), jitter(-scale3, scale3)));
            }

            camera.lookAt(aim);

            if (sway)
            {
                camera.rotateZ(Math.sin(now / 580) * 0.09 * sway);
            }

            fog.near = 34 * view.zoom;
            fog.far = 70 * view.zoom;
            sun.position.copy(look).add(sunOff);
        }
    }

    if (loading)
    {
        const el = loading;
        el.classList.add('done');
        setTimeout(() => el.remove(), 400); // once it has faded out
        loading = null;
    }

    requestAnimationFrame(frame);
}

// The loading screen (index.html), until the first frame is drawn.
let loading = document.getElementById('loading');
whenPacked(() => requestAnimationFrame(frame));
