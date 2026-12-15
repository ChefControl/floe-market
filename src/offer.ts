export { offer, offerPlaying } from './offerState';
import { offer, pitchScene } from './offerState';
import { Vector3 } from 'three';
import { stage3On } from './flags';
import { stage } from './layout';
import { player } from './player';
import { camera, cameraScale } from './render';
import { setNight, staging } from './stage';
import { stageBuilt } from './upgradeTiles';
import { d2xz, V } from './util';
import { viewSize } from './viewSize';
import { ENTRY_FACTOR_THRESHOLD, HATCH, UPD_OFFER_STAND_T_THRESHOLD, alertEl, offerCam, offerStageState, pickEl, placeHatch, root, sayEl, sfx, shown } from './offerStage';

export { HATCH, offerCam } from './offerStage';
import { CLEAR, ON, RANGE, ease, free, knock, light, meet, nextLine, offerDialogueState, peek, summon, updBass } from './offerDialogue';

export { meet } from './offerDialogue';

// Seconds per letter, and the pauses: only a breath at a comma (a list rattles off), and a beat at a full stop.
const LETTER = 0.042;
const COMMA  = 0.09;
const STOP   = 0.75;

function typeOn(dt: number)
{
    if (!offerDialogueState.typing || offerDialogueState.typing.n >= offerDialogueState.typing.text.length)
    {
        return;
    }

    offerDialogueState.typing.wait -= dt;

    const activeTyping = offerDialogueState.typing;
    applyTyping();

    shown(offerDialogueState.typing.text.slice(0, offerDialogueState.typing.n), offerDialogueState.typing.text.slice(offerDialogueState.typing.n));

    if (offerDialogueState.typing.n >= offerDialogueState.typing.text.length)
    {
        sayEl.classList.add('done');
        offerDialogueState.fugu!.talking = false;
    }

    function applyTyping()
    {
        while (activeTyping.wait <= 0 && activeTyping.n < activeTyping.text.length)
        {
            const ch   = activeTyping.text[activeTyping.n++];
            const next = activeTyping.text[activeTyping.n];
            // the end of a sentence (the last of a "?!"), with more to say after it
            const stop = '.!?'.includes(ch) && !'.!?'.includes(next ?? 'x');

            if (stop)
            {
                offerDialogueState.fugu!.point();
                sfx.stop();
                activeTyping.wait += next === undefined ? 0 : STOP;
            }
            else
            {
                activeTyping.wait += ch === ',' || ch === ':' ? COMMA : LETTER;

                if (ch.trim())
                {
                    offerDialogueState.fugu!.syllable();
                }
                else
                {
                    offerDialogueState.fugu!.word();
                }

                if (ch.trim() && activeTyping.n % 2)
                {
                    sfx.voice();
                }
            }
        }
    }
}

function advance()
{
    if (offerDialogueState.mode !== 'line' || !offerDialogueState.typing)
    {
        return;
    }

    if (offerDialogueState.typing.n < offerDialogueState.typing.text.length)
    {
        offerDialogueState.typing.n = offerDialogueState.typing.text.length;
        shown(offerDialogueState.typing.text, '');
        sayEl.classList.add('done');
        offerDialogueState.fugu!.talking = false;
    }
    else
    {
        nextLine();
    }
}

// ---------- every frame ----------
export function updOffer(dt: number)
{
    // (stage 3 not open yet: no hatch, and nobody knocks)
    if (!stage3On())
    {
        return;
    }

    advanceDusk();

    if (!pitchScene.show)
    {
        offerCam.k = Math.max(0, offerCam.k - dt);
        const distance = d2xz(player.g.position, HATCH);
        const clear    = offer.answer === 0 ? CLEAR : ON + 0.4;

        if (distance > clear * clear)
        {
            offerDialogueState.armed = true;
        }

        const advanceOffer = () =>
        {
            if (offer.answer === 0)
            {
                if (!offerDialogueState.waiting && stage.n === 2 && !staging() && stageBuilt(2))
                {
                    summon();
                }

                if (offerDialogueState.waiting)
                {
                    knock(dt);

                    if (offerDialogueState.armed && free() && distance < RANGE * RANGE)
                    {
                        peek();
                    }
                }
            }
            else if (offer.answer === 1 && offerDialogueState.armed && free() && distance < ON * ON)
            {
            // standing on the hatch for a moment brings him back up (once he's in, it's the way down to the ring: stage.ts)
                offerDialogueState.standT += dt;

                if (offerDialogueState.standT > UPD_OFFER_STAND_T_THRESHOLD)
                {
                    meet(true);
                }
            }
            else
            {
                offerDialogueState.standT = 0;
            }
        };

        advanceOffer();

        return;
    }

    pitchScene.show.t += dt;
    updBass();

    const sceneNow = pitchScene.show;

    return finishClimb();

    function advanceDusk()
    {
        offerStageState.hatch?.update(dt);
        offerStageState.fx?.update(dt);
        offerCam.shake = Math.max(0, offerCam.shake - dt);
        offerCam.close += (offerDialogueState.closeTo - offerCam.close) * Math.min(1, dt * 0.9);

        if (offerDialogueState.dusk)
        {
            offerDialogueState.dusk.t += dt;
            const factor = Math.min(1, offerDialogueState.dusk.t / offerDialogueState.dusk.dur);
            setNight(offerDialogueState.dusk.from + (offerDialogueState.dusk.to - offerDialogueState.dusk.from) * ease(factor));

            if (factor >= 1)
            {
                offerDialogueState.dusk = null;
            }
        }
    }

    function finishClimb()
    {
        for (const cue of sceneNow.cues.filter(cue2 => cue2.t <= sceneNow.t))
        {
            sceneNow.cues.splice(sceneNow.cues.indexOf(cue), 1);
            cue.run();
        }

        // (a cue may have ended the scene: "Not now")
        if (!pitchScene.show || !offerDialogueState.fugu)
        {
            return;
        }

        if (offerDialogueState.climb)
        {
            offerDialogueState.climb.t += dt;
            const factor2 = Math.min(1, offerDialogueState.climb.t / offerDialogueState.climb.dur);
            // smoothly, on the lift: easing off, rising, and slowing to a stop
            const entry = factor2 < ENTRY_FACTOR_THRESHOLD ? 2 * factor2 * factor2 : 1 - 2 * (1 - factor2) * (1 - factor2);
            offerDialogueState.fugu.position.y = offerDialogueState.climb.from + (offerDialogueState.climb.to - offerDialogueState.climb.from) * entry;

            if (factor2 >= 1)
            {
                offerDialogueState.climb = null;
            }
        }

        // the lift under his feet, all the way
        if (offerStageState.hatch)
        {
            offerStageState.hatch.lift.visible = offerDialogueState.fugu.visible;
            offerStageState.hatch.lift.position.y = offerDialogueState.fugu.position.y - HATCH.y;
        }

        if (offerStageState.hatch && offerStageState.fx)
        {
            light(dt);
        }

        offerDialogueState.fugu.update(dt);
        typeOn(dt);
    }
}

const toScreen = (vector: Vector3) =>
{
    const vector2 = vector.clone().project(camera);

    return { x: (vector2.x + 1) / 2 * viewSize.w, y: (1 - vector2.y) / 2 * viewSize.h };
};

const near = V(0, 0, 0);
const ots  = V(0, 0, 0);

export function drawOffer()
{
    const back = cameraScale() > 1 ? 1.35 : 1;
    // (pulling back up and aside more than back, which would put it in the restaurant's front beam)
    offerCam.pos.set(HATCH.x + 1.6 * back, HATCH.y + 2.4 * back, HATCH.z + 4.8 + 0.6 * (back - 1));
    offerCam.look.set(HATCH.x - 0.6, HATCH.y + (cameraScale() > 1 ? 0.2 : 0.6), HATCH.z);
    // the peek: a slow move in on the crack, from the same angle (so it still looks into it)
    const close2 = offerCam.close;

    applyHatch();

    if (root.hidden)
    {
        return;
    }

    // the "!" floats over the hatch
    const first = toScreen(V(HATCH.x, HATCH.y + 1.4, HATCH.z));
    alertEl.style.left = first.x + 'px';
    alertEl.style.top = first.y + 'px';

    return finishHead();

    function applyHatch()
    {
        if (close2 > 0)
        {
            offerCam.pos.lerp(near.set(HATCH.x + 1.45 * back, HATCH.y + 1.3 * back, HATCH.z + 0.1 + 2.45 * back), close2);
            offerCam.look.lerp(near.set(HATCH.x - 0.1, HATCH.y + 0.1, HATCH.z - 0.1), close2);
        }

        const near2 = offerCam.near;

        if (near2 > 0)
        {
            const phone = cameraScale() > 1;
            ots.set(HATCH.x + (phone ? 0.0 : 0.15), HATCH.y + (phone ? 1.5 : 1.4), HATCH.z + (phone ? 4.5 : 4.47));
            near.set(HATCH.x - (phone ? 0.12 : 0.49), HATCH.y + (phone ? 1.12 : 1.23), HATCH.z - 0.07);
            ots.lerp(near, 0.09 * offerCam.creep);
            offerCam.pos.lerp(ots, near2);
            offerCam.look.lerp(near, near2);
        }
    }

    function finishHead()
    {
        if (!offerDialogueState.fugu)
        {
            return;
        }

        const head = toScreen(offerDialogueState.fugu.head.getWorldPosition(near).add(V(0, 0.07, 0)));
        root.style.setProperty('--fx', head.x + 'px');
        root.style.setProperty('--fy', head.y + 'px');
        // over his head, like everyone's speech bubbles, with its tail pointing down at him (kept on the screen)
        const offsetWidth2 = sayEl.offsetWidth;
        const x            = Math.max(12, Math.min(head.x - offsetWidth2 / 2, viewSize.w - offsetWidth2 - 12));
        sayEl.style.left = x + 'px';
        sayEl.style.top = Math.max(sayEl.offsetHeight + 16, head.y - 70) + 'px';
        sayEl.style.setProperty('--tail', Math.max(22, Math.min(offsetWidth2 - 22, head.x - x)) + 'px');
    }
}

export function loadOffer(answer: number)
{
    offer.answer = (Math.min(2, Math.max(0, answer)) | 0) as 0 | 1 | 2;

    if (!stage3On())
    {
        return;
    }

    const hatch2 = placeHatch();
    hatch2.open = hatch2.openTo = offer.answer === 2 ? 1 : 0;
    hatch2.light.visible = hatch2.openTo > 0;
    hatch2.update(0);
}

if (stage3On())
{
    placeHatch();
}

window.addEventListener('keydown', event =>
{
    if (!pitchScene.show)
    {
        return;
    }

    if (offerDialogueState.mode === 'line' && [' ', 'Enter', 'z', 'Z'].includes(event.key))
    {
        event.preventDefault();
        advance();
    }

    if (offerDialogueState.mode === 'pick' && event.key.startsWith('Arrow'))
    {
        const bs       = [...pickEl.children] as HTMLElement[];
        const i        = bs.indexOf(document.activeElement as HTMLElement);
        const distance = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
        bs[(i + distance + bs.length) % bs.length]?.focus();
    }
});
window.addEventListener('pointerdown', event =>
{
    if (pitchScene.show && offerDialogueState.mode === 'line' && !(event.target as Element).closest?.('button'))
    {
        advance();
    }
});
