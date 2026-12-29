import { pocketBook } from './ecs/clubWay';
import { MeshBasicMaterial } from 'three';
import { boss, CY, OFFICE } from './cellar';
import { doorman, stallDoor } from './doorway';
import { currentFight } from './fight';

import { level } from './layout';
import { club } from './noir';
import { drawPlayer, player } from './player';
import { simulation } from './simulation';
import { camera, cameraScale } from './render';
import { d2xz, V } from './util';
import { viewSize } from './viewSize';
import { type Built, DX, LET_GO_DRAG_AT_LIMIT, LINES, MID, SLOT, UPD_SOUTH_DOOR_SLOT_K_THRESHOLD, advance, by, doorModelState, doormanSays, ease, elementById, height, lineEl, lookEl, root, sayAt, sayEl, sfx, wayCam } from './doorModel';

export { LINES, wayCam, LOOK_DIM } from './doorModel';
import { doorSceneState, near, runCues, slotAt, updLook } from './doorScene';

export { dressDoor } from './doorScene';

// How near the stall's back the club's band is heard through it.
const HEARD_FROM = 4;

const { clubWay } = simulation;
const { watch }   = clubWay;

// True while a scene plays: the cellar holds still (ring.ts), and the world's sounds go quiet (game.ts).
export const wayPlaying = () => !!clubWay.scene;

export const wayState = () => ({
    open:    clubWay.open, scene:   clubWay.scene?.kind ?? null, says:    doorman.says.text ? doorman.says.text : doorModelState.sayLine?.text ?? '', calling: clubWay.isCalling,
    dim:     doorModelState.built?.dim.visible ? (doorModelState.built.dim.material as MeshBasicMaterial).opacity : 0,
});

watch.knocked = () => sfx.knock(false);

watch.buzzed = () =>
{
    stallDoor.flicker = 0.4;
    sfx.buzz({ cue: false, distance: 0.4 });
};

watch.greeted = () =>
{
    doorSceneState.slotTo = 1;
    doormanSays({ text: LINES.evening, cue: false });
    sfx.slide(false);
};

watch.slotShut = () =>
{
    doorSceneState.slotTo = 0;
};

watch.unlocked = () =>
{
    sfx.bolt({ cue: false });
    sfx.creak(false);
};

watch.shuts = () => sfx.creak(false);

const alertEl  = elementById('wayAlert');
const pocketEl = elementById('wayPocket');

function pocket()
{
    if (!doorSceneState.look || doorSceneState.look.out >= 0)
    {
        return;
    }

    doorSceneState.look.out = 0;
    pocketBook(simulation);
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

// Seconds into the knock that's been answered so far.
let answered = 0;

// Nobody there, or somebody who wants a password they haven't got.
function answerKnock()
{
    const { knock } = clubWay;

    if (!knock)
    {
        answered = 0;

        return;
    }

    const was = answered;
    answered = knock.t;

    for (const { t: time, asks, run } of ANSWERS)
    {
        if (asks === knock.asks && was < time && answered >= time)
        {
            run();
        }
    }
}

const openSlot = () =>
{
    doorSceneState.slotTo = 1;
    sfx.slide(false);
};

const slamSlot = () =>
{
    doorSceneState.slotTo = 0;
    sfx.slam();
};

const ANSWERS = [
    { t: 1.5, asks: false, run: () => doorman.says.say(LINES.nobody) },
    { t: 0.8, asks: true, run: openSlot },
    { t: 1.05, asks: true, run: () => doormanSays({ text: LINES.ask, cue: false }) },
    { t: 2.6, asks: true, run: () => doormanSays({ text: LINES.no, cue: false }) },
    { t: 3.3, asks: true, run: slamSlot },
];

export function updSouthDoor(dt: number)
{
    if (!doorModelState.built)
    {
        return;
    }

    const second = doorModelState.built;
    answerKnock();
    drawDoor(second, dt);
    drawBook(second, dt);
    playWay(dt);
    moveCamera(second, dt);
    // the line being said, a letter at a time, his mouth going with it
    addSayLine();

    function drawDoor({ leaf, cover }: Built, seconds: number)
    {
        const { says, eyes } = doorman;
        stallDoor.open = clubWay.open;
        stallDoor.flicker = Math.max(0, stallDoor.flicker - seconds);
        leaf.rotation.y = -clubWay.open * Math.PI * 0.47;
        doorSceneState.slotK += (doorSceneState.slotTo - doorSceneState.slotK) * Math.min(1, seconds * 14);
        cover.position.x = SLOT.x + doorSceneState.slotK * 0.42;
        eyes.visible = doorSceneState.slotK > UPD_SOUTH_DOOR_SLOT_K_THRESHOLD;

        // (just over the slot, his mouth behind it)
        if (says.upd(seconds))
        {
            says.place({ x: DX + 0.1, y: CY + 1.85, z: MID.z });
        }
    }

    function moveCamera({ root: room }: Built, seconds: number)
    {
        const back     = cameraScale() > 1 ? 1.35 : 1;
        const shooting = clubWay.scene || wayCam.k > 0 ? doorSceneState.shotOf : null;

        if (shooting === 'fugu')
        {
            wayCam.pos.set(OFFICE.x + 1.1 * back, CY + 2.4 * back, OFFICE.z + 4.2 * back);
            wayCam.look.set(OFFICE.x, CY + 1.45, OFFICE.z - 0.2);
        }
        else if (shooting === 'door')
        {
            close += (doorSceneState.closeIn - close) * Math.min(1, seconds * 1.6);
            out += (doorSceneState.openOut - out) * Math.min(1, seconds * 1.2);

            by({ vector: wayCam.pos, along: 1.6 * back, y: CY + 2.6 * back, out: 3.6 * back });
            by({ vector: wayCam.look, along: 0, y: CY + 1.1, out: 0 });
            room.updateMatrixWorld();
            doorman.slot.getWorldPosition(slotAt);
            wayCam.pos.lerp(near.set(DX + 2.9 * back, CY + 2.1, slotAt.z + 0.9), ease(close));
            wayCam.look.lerp(slotAt, ease(close));
            wayCam.pos.lerp(by({ vector: near, along: -0.4 * back, y: CY + 5.0 * back, out: 3.6 * back }), ease(out));
            wayCam.look.lerp(by({ vector: near, along: 0.4, y: CY + 0.2, out: -1.8 }), ease(out));
        }
    }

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

// The matchbook: handed over, turned about up close, or held up for the doorman to see.
function drawBook(second: Built, dt: number)
{
    const { book } = second;
    doorSceneState.bookT += dt;

    if (doorSceneState.look)
    {
        updLook(dt, second);
    }
    else if (doorSceneState.showing)
    {
        const up          = ease(Math.min(1, doorSceneState.bookT / 0.35));
        const turn        = ease(Math.min(1, Math.max(0, (doorSceneState.bookT - 0.45) / 0.5)));
        const { x, y, z } = player.g.position;
        // (held up in front of them, toward the stall's back: west, and a little to their left)
        book.position.set(x - 0.32, y + 1.05 + 0.4 * up, z + 0.12);
        book.rotation.set(Math.PI / 2, Math.PI * (1 - turn) - Math.PI / 2, 0, 'YXZ');
        book.scale.setScalar(1.3);
    }
    else if (book.visible)
    {
        const along = ease(Math.min(1, doorSceneState.bookT / 0.6));
        book.position.set(OFFICE.x + 0.2, boss.position.y + 0.85, OFFICE.z - 0.3 + 0.7 * along);
        book.rotation.y = 0.3 - 0.25 * along;
    }
}

// (the camera's on them to the very end of the tick they're let go in)
function playWay(dt: number)
{
    const scene = clubWay.scene ?? doorSceneState.ended;
    doorSceneState.ended = null;

    if (!scene)
    {
        wayCam.k = Math.max(0, wayCam.k - dt / 0.8);
        hearClub();

        return;
    }

    runCues(scene.t);
    wayCam.k = Math.min(1, wayCam.k + dt / 0.7);

    if (scene.kind === 'fugu')
    {
        boss.talking = !!doorModelState.sayLine && doorModelState.sayLine.n < doorModelState.sayLine.text.length;

        return;
    }

    // (the club's band through the stall's back, louder and clearer as it swings open); and the step into the stall
    club.k = 0.2 + 0.7 * clubWay.open;
    club.muffle = 1 - clubWay.open;
    club.vol = 1;
    drawPlayer();
}

// With his matchbook, the club's band, just, through the stall's back, close to it.
function hearClub()
{
    const { book, way } = currentFight().den;
    const toDoor        = Math.sqrt(d2xz(player.g.position, MID));

    if (level.down && book && !way && toDoor < HEARD_FROM)
    {
        club.k = Math.max(club.k, 0.2 * (1 - toDoor / HEARD_FROM));
        club.muffle = 1;
        club.vol = 1;
    }
}

export function drawWay()
{
    const chooseTarget = () =>
    {
        if (!level.down || clubWay.scene)
        {
            return null;
        }

        if (clubWay.isCalling)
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

    if (!clubWay.scene || !doorModelState.sayLine)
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
}

window.addEventListener('keydown', event =>
{
    if (!clubWay.scene)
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
    if (clubWay.scene && doorModelState.sayLine)
    {
        advance();
    }
});
