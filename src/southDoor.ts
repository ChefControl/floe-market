import { MeshBasicMaterial } from 'three';
import { boss, CY, OFFICE, southDoor } from './cellar';
import { liftFog } from './clubFog';
import { doorman, stallDoor } from './doorway';
import { currentFight } from './fight';
import { cardUp } from './gong';
import { moveEnt } from './characters';
import { level } from './layout';
import { club } from './noir';
import { DESK_PAD } from './office';
import { player } from './player';
import { camera, cameraScale } from './render';
import { staging } from './stageView';
import { d2xz, V } from './util';
import { viewSize } from './viewSize';
import { AWAY, DX, FRONT, KNOCK, LET_GO_DRAG_AT_LIMIT, LINES, MID, UPD_SOUTH_DOOR_D_DOOR_LIMIT, UPD_SOUTH_DOOR_D_DOOR_LIMIT_2, UPD_SOUTH_DOOR_D_DOOR_THRESHOLD, UPD_SOUTH_DOOR_D_DOOR_THRESHOLD_2, UPD_SOUTH_DOOR_FACTOR_T_THRESHOLD, UPD_SOUTH_DOOR_OPEN_THRESHOLD, UPD_SOUTH_DOOR_SLOT_K_THRESHOLD, advance, by, doorModelState, doormanSays, ease, elementById, height, lineEl, lookEl, root, sayAt, sayEl, sfx, wayCam } from './doorModel';

export { LINES, wayCam, STALL_PAINT, LOOK_DIM } from './doorModel';
import { doorScene, doorSceneState, fuguScene, near, slotAt, updLook } from './doorScene';

export { dressDoor, callFugu } from './doorScene';

let armed                                     = true;
let knock: { t: number; ask: boolean } | null = null;
let evening                                   = 0;
let greeted                                   = false;
// True while a scene plays: the cellar holds still (ring.ts), and the world's sounds go quiet (game.ts).
export const wayPlaying = () => !!doorSceneState.scene;

export const wayState = () => ({
    open:    doorSceneState.open, scene:   doorSceneState.scene?.kind ?? null, says:    doorman.says.text ? doorman.says.text : doorModelState.sayLine?.text ?? '', calling: doorSceneState.calling,
    dim:     doorModelState.built?.dim.visible ? (doorModelState.built.dim.material as MeshBasicMaterial).opacity : 0,
});
const alertEl  = elementById('wayAlert');
const pocketEl = elementById('wayPocket');

function pocket()
{
    if (!doorSceneState.look || doorSceneState.look.out >= 0)
    {
        return;
    }

    doorSceneState.look.out = 0;
    lookEl.hidden = true;
    sfx.pocket();
}

lookEl.addEventListener('pointerdown', event =>
{
    if (!doorSceneState.look || event.target === pocketEl || (event.target as Element).closest?.('button'))
    {
        return;
    }

    doorSceneState.look.drag = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    doorSceneState.look.touched = true;
    doorSceneState.look.vy = doorSceneState.look.vp = 0;
    lookEl.setPointerCapture?.(event.pointerId);
});
lookEl.addEventListener('pointermove', event =>
{
    if (!doorSceneState.look?.drag)
    {
        return;
    }

    const dx   = event.clientX - doorSceneState.look.drag.x;
    const dy   = event.clientY - doorSceneState.look.drag.y;
    const secs = Math.max(1 / 120, (event.timeStamp - doorSceneState.look.drag.at) / 1000);
    doorSceneState.look.drag = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    // (a full turn for a drag across about half a phone's width)
    const factor = 6 / Math.max(320, Math.min(viewSize.w, viewSize.h));
    doorSceneState.look.yaw += dx * factor;
    doorSceneState.look.pitch = Math.max(-1.3, Math.min(1.3, doorSceneState.look.pitch + dy * factor));
    // (how fast it's going as it's let go, for a flick: never more than a couple of turns a second)
    const most = 12;
    doorSceneState.look.vy = Math.max(-most, Math.min(most, dx * factor / secs));
    doorSceneState.look.vp = Math.max(-most, Math.min(most, dy * factor / secs));
});

const letGo = (event: PointerEvent) =>
{
    if (!doorSceneState.look?.drag)
    {
        return;
    }

    // (held still before letting go: no flick)
    if (event.timeStamp - doorSceneState.look.drag.at > LET_GO_DRAG_AT_LIMIT)
    {
        doorSceneState.look.vy = doorSceneState.look.vp = 0;
    }

    doorSceneState.look.drag = null;
};

lookEl.addEventListener('pointerup', letGo);
lookEl.addEventListener('pointercancel', letGo);
pocketEl.addEventListener('click', pocket);
let close = 0;
let out   = 0;

export function updSouthDoor(dt: number)
{
    if (!doorModelState.built)
    {
        return;
    }

    const second                = doorModelState.built;
    const position2             = player.g.position;
    const down                  = level.down;
    const { says, cover, eyes } = doorman;
    const root2                 = Math.sqrt(d2xz(position2, FRONT));
    const dDoor                 = Math.sqrt(d2xz(position2, MID));
    const free                  = down && !player.held && !staging() && !currentFight().rush && !cardUp();

    placePlaceAdvanceAsk();

    function placePlaceAdvanceAsk()
    {
        if (root2 > AWAY)
        {
            armed = true;
        }

        placeAdvanceAsk();

        function placeAdvanceAsk()
        {
            if (!doorSceneState.scene && free)
            {
                // Mr. Fugu, with his matchbook to hand over
                if (currentFight().beaten >= 2 && !currentFight().den.book && d2xz(position2, DESK_PAD) < DESK_PAD.r * DESK_PAD.r)
                {
                    fuguScene();
                }
                // the stall: out of order (nobody there, or nobody who'll let you in), the scene, or (once you're in) its back opening
                else if (!currentFight().den.way && armed && !knock && root2 < KNOCK)
                {
                    armed = false;

                    if (currentFight().den.book)
                    {
                        doorScene();
                    }
                    else
                    {
                        knock = { t: 0, ask: currentFight().beaten >= 2 };
                        sfx.knock(false);
                    }
                }
            }

            advanceAsk();

            function advanceAsk()
            {
                if (knock)
                {
                    const factor = knock;
                    const was    = factor.t;
                    factor.t += dt;
                    const past = (x: number) => was < x && factor.t >= x;

                    if (!factor.ask && past(1.5))
                    {
                        says.say(LINES.nobody);
                    }

                    if (factor.ask && past(0.8))
                    {
                        doorSceneState.slotTo = 1;
                        sfx.slide(false);
                    }

                    if (factor.ask && past(1.05))
                    {
                        doormanSays({ text: LINES.ask, cue: false });
                    }

                    if (factor.ask && past(2.6))
                    {
                        doormanSays({ text: LINES.no, cue: false });
                    }

                    if (factor.ask && past(3.3))
                    {
                        doorSceneState.slotTo = 0;
                        sfx.slam();
                    }

                    if (factor.t > UPD_SOUTH_DOOR_FACTOR_T_THRESHOLD)
                    {
                        knock = null;
                    }
                }
            }

            advanceDen();

            function advanceDen()
            {
                if (currentFight().den.way && !doorSceneState.scene && down)
                {
                    const advanceSfx = () =>
                    {
                        if (dDoor < UPD_SOUTH_DOOR_D_DOOR_THRESHOLD && doorSceneState.want === 0 && evening <= 0)
                        {
                            const front = position2.x > DX;

                            if (front)
                            {
                                stallDoor.flicker = 0.4;
                                sfx.buzz({ cue: false, distance: 0.4 });
                            }

                            if (front && !greeted)
                            {
                                greeted = true;
                                evening = 0.9;
                                doorSceneState.slotTo = 1;
                                doormanSays({ text: LINES.evening, cue: false });
                                sfx.slide(false);
                            }
                            else
                            {
                                doorSceneState.want = 1;
                                sfx.bolt({ cue: false });
                                sfx.creak(false);
                            }
                        }

                        if (evening > 0 && (evening -= dt) <= 0)
                        {
                            doorSceneState.slotTo = 0;

                            if (doorSceneState.want === 0)
                            {
                                doorSceneState.want = 1;
                                sfx.bolt({ cue: false });
                                sfx.creak(false);
                            }
                        }
                    };

                    advanceSfx();

                    // (a game let in before the club's smoke rolled back off it the first time: it does now)
                    if (doorSceneState.want === 1 && !currentFight().den.door)
                    {
                        currentFight().den.door = true;
                        liftFog();
                    }

                    if (dDoor > UPD_SOUTH_DOOR_D_DOOR_THRESHOLD_2)
                    {
                        if (doorSceneState.want === 1)
                        {
                            sfx.creak(false);
                        }

                        doorSceneState.want = 0;
                    }

                    if (dDoor > UPD_SOUTH_DOOR_D_DOOR_LIMIT)
                    {
                        greeted = false;
                    }
                }

                stallDoor.flicker = Math.max(0, stallDoor.flicker - dt);

                // with his matchbook, the club's band, just, through the stall's back, close to it
                if (down && currentFight().den.book && !currentFight().den.way && !doorSceneState.scene && dDoor < UPD_SOUTH_DOOR_D_DOOR_LIMIT_2)
                {
                    club.k = Math.max(club.k, 0.2 * (1 - dDoor / 4));
                    club.muffle = 1;
                    club.vol = 1;
                }

                // the door and its slot
                doorSceneState.open += (doorSceneState.want - doorSceneState.open) * Math.min(1, dt * (doorSceneState.want ? 4 : 2.5));
                southDoor.shut = doorSceneState.open < UPD_SOUTH_DOOR_OPEN_THRESHOLD;
                stallDoor.open = doorSceneState.open;
            }

            second.leaf.rotation.y = -doorSceneState.open * Math.PI * 0.47;
            doorSceneState.slotK += (doorSceneState.slotTo - doorSceneState.slotK) * Math.min(1, dt * 14);
            cover.position.z = -doorSceneState.slotK * 0.42;
            eyes.visible = doorSceneState.slotK > UPD_SOUTH_DOOR_SLOT_K_THRESHOLD;

            // (just over the slot, his mouth behind it)
            if (says.upd(dt))
            {
                says.place({ x: DX + 0.1, y: CY + 1.85, z: MID.z });
            }
        }

        doorSceneState.bookT += dt;

        if (doorSceneState.look)
        {
            updLook(dt, second);
        }
        else if (doorSceneState.showing)
        {
            const up   = ease(Math.min(1, doorSceneState.bookT / 0.35));
            const turn = ease(Math.min(1, Math.max(0, (doorSceneState.bookT - 0.45) / 0.5)));
            // (held up in front of them, toward the stall's back: west, and a little to their left)
            second.book.position.set(position2.x - 0.32, position2.y + 1.05 + 0.4 * up, position2.z + 0.12);
            second.book.rotation.set(Math.PI / 2, Math.PI * (1 - turn) - Math.PI / 2, 0, 'YXZ');
            second.book.scale.setScalar(1.3);
        }
        else if (second.book.visible)
        {
            const factor2 = ease(Math.min(1, doorSceneState.bookT / 0.6));
            second.book.position.set(OFFICE.x + 0.2, boss.position.y + 0.85, OFFICE.z - 0.3 + 0.7 * factor2);
            second.book.rotation.y = 0.3 - 0.25 * factor2;
        }

        advanceWayCam();

        function advanceWayCam()
        {
            if (!doorSceneState.scene)
            {
                wayCam.k = Math.max(0, wayCam.k - dt / 0.8);
            }
            else
            {
                const scale2 = doorSceneState.scene;
                scale2.t += dt;

                for (const color2 of scale2.cues.filter(cue2 => cue2.t <= scale2.t))
                {
                    scale2.cues.splice(scale2.cues.indexOf(color2), 1);
                    color2.run();
                }

                wayCam.k = Math.min(1, wayCam.k + dt / 0.7);

                if (scale2.kind === 'fugu')
                {
                    boss.talking = !!doorModelState.sayLine && doorModelState.sayLine.n < doorModelState.sayLine.text.length;
                }

                // (the club's band through the stall's back, louder and clearer as it swings open); and the step into the stall
                if (scale2.kind === 'door')
                {
                    club.k = 0.2 + 0.7 * doorSceneState.open;
                    club.muffle = 1 - doorSceneState.open;
                    club.vol = 1;

                    if (doorSceneState.walkTo)
                    {
                        const sp = player.speed;
                        player.speed = 1.6;

                        if (moveEnt(player, doorSceneState.walkTo, dt))
                        {
                            doorSceneState.walkTo = null;
                        }

                        player.speed = sp;
                    }
                }
            }
        }
    }

    // the camera
    const back     = cameraScale() > 1 ? 1.35 : 1;
    const shooting = doorSceneState.scene || wayCam.k > 0 ? doorSceneState.shotOf : null;

    advanceWayCam2();

    function advanceWayCam2()
    {
        if (shooting === 'fugu')
        {
            wayCam.pos.set(OFFICE.x + 1.1 * back, CY + 2.4 * back, OFFICE.z + 4.2 * back);
            wayCam.look.set(OFFICE.x, CY + 1.45, OFFICE.z - 0.2);
        }
        else if (shooting === 'door')
        {
            close += (doorSceneState.closeIn - close) * Math.min(1, dt * 1.6);
            out += (doorSceneState.openOut - out) * Math.min(1, dt * 1.2);

            by({ vector: wayCam.pos, along: 1.6 * back, y: CY + 2.6 * back, out: 3.6 * back });
            by({ vector: wayCam.look, along: 0, y: CY + 1.1, out: 0 });
            second.root.updateMatrixWorld();
            doorman.slot.getWorldPosition(slotAt);
            wayCam.pos.lerp(near.set(DX + 2.9 * back, CY + 2.1, slotAt.z + 0.9), ease(close));
            wayCam.look.lerp(slotAt, ease(close));
            wayCam.pos.lerp(by({ vector: near, along: -0.4 * back, y: CY + 5.0 * back, out: 3.6 * back }), ease(out));
            wayCam.look.lerp(by({ vector: near, along: 0.4, y: CY + 0.2, out: -1.8 }), ease(out));
        }
    }

    // the line being said, a letter at a time, his mouth going with it
    addSayLine();

    function addSayLine()
    {
        if (doorModelState.sayLine && doorModelState.sayLine.n < doorModelState.sayLine.text.length)
        {
            doorModelState.sayLine.wait -= dt;

            while (doorModelState.sayLine.wait <= 0 && doorModelState.sayLine.n < doorModelState.sayLine.text.length)
            {
                const ch   = doorModelState.sayLine.text[doorModelState.sayLine.n++];
                const next = doorModelState.sayLine.text[doorModelState.sayLine.n];
                // (the end of a sentence, the last of a "?!": a lower "hm", and a beat before the next)
                const stop = '.?!'.includes(ch) && !'.?!'.includes(next ?? 'x');

                const chooseUpdSouthDoor = () =>
                {
                    if (stop)
                    {
                        if (next === undefined)
                        {
                            return 0;
                        }

                        return 0.5;
                    }

                    if (ch === ',')
                    {
                        return 0.12;
                    }

                    return 0.045;
                };

                doorModelState.sayLine.wait += chooseUpdSouthDoor();

                if (stop)
                {
                    boss.point();
                    sfx.stop({ deep: false, cue: true });
                }
                else if (ch.trim())
                {
                    boss.syllable();

                    if (/[a-z]/i.test(ch) && doorModelState.sayLine.n % 2)
                    {
                        sfx.voice({ deep: false, cue: true });
                    }
                }
                else
                {
                    boss.word();
                }
            }

            lineEl.textContent = doorModelState.sayLine.text.slice(0, doorModelState.sayLine.n);
            lineEl.dataset.rest = doorModelState.sayLine.text.slice(doorModelState.sayLine.n);

            if (doorModelState.sayLine.n >= doorModelState.sayLine.text.length)
            {
                sayEl.classList.add('done');
            }
        }
    }
}

export function drawWay()
{
    const chooseTarget = () =>
    {
        if (!level.down || doorSceneState.scene)
        {
            return null;
        }

        if (doorSceneState.calling)
        {
            return V(boss.position.x, boss.position.y + 2.9, boss.position.z);
        }

        if (currentFight().den.book && !currentFight().den.way && doorModelState.built)
        {
            return V(MID.x, CY + height + 0.75, MID.z);
        }

        return null;
    };

    const target = chooseTarget();

    applyAlertEl();

    function applyAlertEl()
    {
        if (alertEl.classList.contains('on') !== !!target)
        {
            alertEl.classList.toggle('on', !!target);
        }

        if (target)
        {
            const vector = target.project(camera);
            alertEl.style.visibility = vector.z > 1 ? 'hidden' : '';
            alertEl.style.left = (vector.x + 1) / 2 * viewSize.w + 'px';
            alertEl.style.top = (1 - vector.y) / 2 * viewSize.h + 'px';
        }
    }

    if (!doorSceneState.scene || !doorModelState.sayLine)
    {
        return;
    }

    const vector2 = sayAt.clone().project(camera);
    const hx      = (vector2.x + 1) / 2 * viewSize.w;
    const hy      = (1 - vector2.y) / 2 * viewSize.h;
    // over his head, its tail pointing down at him (kept on the screen)
    const offsetWidth2 = sayEl.offsetWidth;
    const x            = Math.max(12, Math.min(hx - offsetWidth2 / 2, viewSize.w - offsetWidth2 - 12));
    sayEl.style.left = x + 'px';
    sayEl.style.top = Math.max(sayEl.offsetHeight + 16, hy) + 'px';
    sayEl.style.setProperty('--tail', Math.max(22, Math.min(offsetWidth2 - 22, hx - x)) + 'px');
    root.style.setProperty('--fx', hx + 'px');
    root.style.setProperty('--fy', hy + 'px');
}

window.addEventListener('keydown', event =>
{
    if (!doorSceneState.scene)
    {
        return;
    }

    const go = [' ', 'Enter', 'z', 'Z', 'e', 'E'].includes(event.key);

    if (doorModelState.sayLine && go)
    {
        event.preventDefault();
        advance();
    }
    // (looking the matchbook over: the arrow keys turn it, and the same keys pocket it)
    else if (doorSceneState.look && go)
    {
        event.preventDefault();
        pocket();
    }
    else if (doorSceneState.look && event.key.startsWith('Arrow'))
    {
        doorSceneState.look.touched = true;

        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
        {
            doorSceneState.look.vy = event.key === 'ArrowLeft' ? -3 : 3;
        }
        else
        {
            doorSceneState.look.vp = event.key === 'ArrowUp' ? -3 : 3;
        }
    }
});
window.addEventListener('pointerdown', () =>
{
    if (doorSceneState.scene && doorModelState.sayLine)
    {
        advance();
    }
});
