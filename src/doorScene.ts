import { MeshBasicMaterial } from 'three';
import { boss, CY, OFFICE, showDen, southDoor } from './cellar';
import { liftFog } from './clubFog';
import { stallDoor } from './doorway';
import { currentFight } from './fight';
import { dustFx } from './fx';
import { DEN, level } from './layout';
import { player } from './player';
import { pointAt } from './pointers';
import { camera } from './render';
import { requestSave } from './deviceSave';
import { chime } from './sfx';
import { shot } from './swarm';
import { V } from './util';
import { AX, DX, INSIDE, LINES, LOOK_DIM, MID, build, doorModelState, doormanSays, ease, flash, fromAt, fromQ, lookEl, pointDoor, reduce, root, say, sfx, type Built, view, whoEl } from './doorModel';

export const doorSceneState = {
    get open()
    {
        return open;
    },
    set open(value)
    {
        open = value;
    },
    get want()
    {
        return want;
    },
    set want(value)
    {
        want = value;
    },
    get calling()
    {
        return calling;
    },
    get scene()
    {
        return scene;
    },
    get shotOf()
    {
        return shotOf;
    },
    get showing()
    {
        return showing;
    },
    get bookT()
    {
        return bookT;
    },
    set bookT(value)
    {
        bookT = value;
    },
    get look()
    {
        return look;
    },
    get walkTo()
    {
        return walkTo;
    },
    set walkTo(value)
    {
        walkTo = value;
    },
    get closeIn()
    {
        return closeIn;
    },
    get openOut()
    {
        return openOut;
    },
    get slotK()
    {
        return slotK;
    },
    set slotK(value)
    {
        slotK = value;
    },
    get slotTo()
    {
        return slotTo;
    },
    set slotTo(value)
    {
        slotTo = value;
    },
};
let open    = 0;
let want    = 0;
let calling = false;
// A scene, while it plays: which, seconds into it, and what's to happen when.
let scene: { kind: 'fugu' | 'door'; t: number; cues: { t: number; run: () => void }[] } | null = null;
let shotOf: 'fugu' | 'door'                                                                    = 'door';

const at = (dt: number, run: () => void) =>
{
    scene?.cues.push({ t: scene.t + dt, run });
};

export function dressDoor()
{
    build();
    calling = currentFight().beaten >= 2 && !currentFight().den.book;
    open = want = 0;
    southDoor.shut = true;

    if (calling)
    {
        callFugu();
    }
    else if (currentFight().den.book && !currentFight().den.way)
    {
        pointDoor();
    }
}

export function callFugu()
{
    calling = true;
    pointAt({ x: OFFICE.x, y: CY + 1, z: OFFICE.z }, '❗', () => calling && level.down);
}

// ---------- the scenes ----------
function begin(kind: 'fugu' | 'door')
{
    scene = { kind, t: 0, cues: [] };
    shotOf = kind;
    player.held = true;
    player.moving = false;
    root.hidden = false;
    document.body.classList.add('way');
    closeIn = 0;
    openOut = 0;
    slotK = 0;
    walkTo = null;
}

function end(after: () => void)
{
    scene = null;
    player.held = false;
    document.body.classList.remove('way');
    root.hidden = true;
    shot.hide = null;
    shot.quiet = false;
    requestSave();
    after();
}

export function fuguScene()
{
    const second = build();
    calling = false;
    begin('fugu');
    whoEl.textContent = 'Mr. Fugu';
    const head = V(boss.position.x, boss.position.y + 2.5, boss.position.z);
    at(0.8, () => say(LINES.fugu[0], head, () => say(LINES.fugu[1], head, () =>
    {
        second.book.visible = true;
        bookT = 0;
        sfx.slide2();
        boss.glint();
        say(LINES.fugu[2], head, inspect);
    })));
}

let showing                                                                                                                                                          = false;
let bookT                                                                                                                                                            = 0;
let look: { t: number; yaw: number; pitch: number; vy: number; vp: number; drag: { x: number; y: number; at: number } | null; touched: boolean; out: number } | null = null;

function inspect()
{
    const second = build();
    second.book.updateMatrixWorld();
    second.book.getWorldPosition(fromAt);
    second.book.getWorldQuaternion(fromQ);
    look = { t: 0, yaw: 0, pitch: 0, vy: 0, vp: 0, drag: null, touched: false, out: -1 };
    second.dim.visible = true;
    lookEl.hidden = false;
    sfx.slide2();
}

export function updLook(dt: number, second: Built)
{
    const left2 = look!;
    left2.t += dt;

    advanceLeft2();

    function advanceLeft2()
    {
        if (!left2.drag)
        {
            // (after a flick it carries on, slowing; untouched, it sways a little, to show it turns)
            left2.yaw += left2.vy * dt;
            left2.pitch = Math.max(-1.3, Math.min(1.3, left2.pitch + left2.vp * dt));
            left2.vy *= Math.exp(-dt * 3);
            left2.vp *= Math.exp(-dt * 3);

            if (!left2.touched)
            {
                left2.yaw = Math.sin(left2.t * 1.1) * 0.45;
            }
        }
    }

    // in front of the camera, as big as about half the view (or its width, on a phone held upright)
    const half     = Math.tan(camera.fov * Math.PI / 360);
    const distance = Math.max(0.27 / (0.5 * 2 * half), 0.2 / (0.55 * 2 * half * camera.aspect));
    camera.getWorldDirection(view.fwd);
    const at = view.offset.copy(camera.position).addScaledVector(view.fwd, distance);
    // (its front to the camera, the matches' end up; turned about the view's up and across)
    view.turn.setFromAxisAngle(AX.y, left2.yaw);
    view.tilt.setFromAxisAngle(AX.x, left2.pitch);
    view.up.setFromAxisAngle(AX.x, Math.PI / 2);
    view.q.copy(camera.quaternion).multiply(view.turn).multiply(view.tilt).multiply(view.up);
    const factor = ease(Math.min(1, left2.t / 0.6));
    second.book.position.copy(fromAt).lerp(at, factor);
    second.book.quaternion.copy(fromQ).slerp(view.q, factor);

    return finishLeft2();

    function finishLeft2()
    {
        if (left2.out >= 0)
        {
            // into the pocket: down out of the view, quickly
            left2.out += dt;
            const object = Math.min(1, left2.out / 0.35);
            second.book.position.addScaledVector(view.offset.set(0, 1, 0).applyQuaternion(camera.quaternion), -object * object * distance);
            second.book.scale.setScalar(1 - 0.5 * object);

            if (object >= 1)
            {
                look = null;
                second.book.visible = false;
                second.book.scale.setScalar(1);
                second.dim.visible = false;
                currentFight().den.book = true;
                end(() =>
                {
                    chime();
                    pointDoor();
                });

                return;
            }
        }

        // the view dimmed behind it
        const back = distance + 0.5;
        second.dim.position.copy(camera.position).addScaledVector(view.fwd, back);
        second.dim.quaternion.copy(camera.quaternion);
        second.dim.scale.set(back * half * 2 * camera.aspect * 1.2, back * half * 2 * 1.2, 1);
        (second.dim.material as MeshBasicMaterial).opacity = LOOK_DIM * Math.min(1, left2.t / 0.4) * (left2.out >= 0 ? 1 - Math.min(1, left2.out / 0.35) : 1);
    }
}

let walkTo: { x: number; z: number } | null = null;

export function doorScene()
{
    begin('door');
    // (the fans and diners standing where it's filmed kept out of the shot, and the crowd hushed)
    shot.hide = (x, z) => x > DX - 0.5 && x < DX + 4 && z > MID.z - 2.6 && z < MID.z + 2.8;
    shot.quiet = true;
    at(0.4, () =>
    {
        stallDoor.torn = true;
        sfx.tear();
    });
    at(0.8, () =>
    {
        walkTo = INSIDE;
    });
    at(1.6, () =>
    {
        stallDoor.flicker = 1.1;
        sfx.buzz({ cue: true, distance: 1.1 });
    });
    at(2.0, () => sfx.knock(true));
    at(2.7, () =>
    {
        slotTo = 1;
        sfx.slide(true);
        closeIn = 1;
    });
    at(2.95, () => doormanSays({ text: LINES.ask, cue: true }));
    at(4.0, () =>
    {
        showing = true;
        doorModelState.built!.book.visible = true;
        bookT = 0;
        sfx.pocket();
    });
    at(4.8, () => doormanSays({ text: LINES.ok, cue: true }));
    at(5.9, () =>
    {
        showing = false;
        doorModelState.built!.book.visible = false;
        doorModelState.built!.book.scale.setScalar(1);
        slotTo = 0;
        sfx.slide(true);
        closeIn = 0;
    });
    at(6.3, () =>
    {
        sfx.bolt({ cue: true });
        sfx.bolt({ cue: true, time: 0.18 });
    });
    at(6.7, () =>
    {
        want = 1;
        sfx.creak(true);

        if (!reduce())
        {
            flash.style.transition = 'none';
            flash.style.opacity = '0.75';
            void flash.offsetWidth;
            flash.style.transition = 'opacity 1.1s ease-out';
            flash.style.opacity = '0';
        }

        dustFx({ at: V(DX - 0.4, CY + 0.9, MID.z), count: 14, big: 1.4, tints: [0x8A7A90, 0xC8A0B8] });
        showDen(true);
        currentFight().den.way = currentFight().den.door = true;
        liftFog();
        openOut = 1;
    });
    at(9.3, () => end(() => pointAt({ x: DEN.x1 - 2.5, y: CY, z: MID.z }, '🃏', () => level.down)));
}

let closeIn         = 0;
let openOut         = 0;
let slotK           = 0;
let slotTo          = 0;
export const near   = V(0, 0, 0);
export const slotAt = V(0, 0, 0);
