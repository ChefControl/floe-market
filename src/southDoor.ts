import {
    BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, Quaternion, Vector3,
} from 'three';
import { between, noise, tone } from './audio';
import { boss, cellar, CY, OFFICE, showDen, southDoor } from './cellar';
import { CLUB_DOOR, STALL } from './cellarPlan';
import { liftFog } from './clubFog';
import { doorman, stallDoor } from './doorway';
import { currentFight } from './fight';
import { dustFx } from './fx';
import { cardUp } from './gong';
import { moveEnt } from './characters';
import { apart, dice } from './kit';
import { DEN, level } from './layout';
import { club } from './noir';
import { DESK_PAD } from './office';
import { player } from './player';
import { pointAt } from './pointers';
import { camera, cameraScale, canvasTex, EMOJI, G, mesh } from './render';
import { requestSave } from './deviceSave';
import { chime } from './sfx';
import { staging } from './stageView';
import { shot } from './swarm';
import { d2xz, V } from './util';
import { viewSize } from './viewSize';

const BUILD_STEP_COUNT                  = 6;
const BACK_STEP_COUNT                   = 60;
const HEADS_STEP_COUNT                  = 10;
const LET_GO_DRAG_AT_LIMIT              = 100;
const UPD_SOUTH_DOOR_FACTOR_T_THRESHOLD = 3.6;
const UPD_SOUTH_DOOR_D_DOOR_THRESHOLD   = 1.5;
const UPD_SOUTH_DOOR_D_DOOR_THRESHOLD_2 = 2.2;
const UPD_SOUTH_DOOR_D_DOOR_LIMIT       = 6;
const UPD_SOUTH_DOOR_D_DOOR_LIMIT_2     = 4;
const UPD_SOUTH_DOOR_OPEN_THRESHOLD     = 0.6;
const UPD_SOUTH_DOOR_SLOT_K_THRESHOLD   = 0.3;

const DX      = CLUB_DOOR.x;
const  Z0     = CLUB_DOOR.z0;
const  winner = CLUB_DOOR.z1 - CLUB_DOOR.z0;
const  height = 1.8;
const MID     = { x: DX, z: Z0 + winner / 2 };

const by = ({ vector, along, y, out }: { vector: Vector3; along: number; y: number; out: number }) => vector.set(DX + out, y, MID.z + along);

const FRONT   = { x: STALL.x1 + 0.25, z: MID.z };
const  INSIDE = { x: DX + 0.95, z: MID.z };
const KNOCK   = 0.7;
const  AWAY   = 2.0;

export const LINES = {
    nobody:  'Out of order. Really.', ask:     'Password?', no:      'Beat it.', ok:      "...Fugu's book. Go on in.", evening: 'Evening.',
    fugu:    ['Nice work on the crab, Chef.', 'Some friends want to meet you.', "Out-of-order stall. Show 'em this."],
};

export const wayCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0) };

// ---------- the door ----------
const IRON = 0x23282C;

export const STALL_PAINT = 0x2A7068;
interface Built { root: Group; leaf: Group; book: Group; dim: Mesh }
let built: Built | null = null;

// Built the first time the cellar's dressed (on dice of its own, so the game's luck never moves for it).
function build(): Built
{
    return built ??= apart(() =>
    {
        const root = new Group();
        root.position.set(DX, 0, Z0);
        root.rotation.y = -Math.PI / 2;
        cellar.add(root);

        const box = ({ parent, color: color2, x, y, z, sx, sy, sz, cast = true }: { parent: Object3D; color: number | MeshLambertMaterial; x: number; y: number; z: number; sx: number; sy: number; sz: number; cast?: boolean }) =>
        {
            const mesh2 = mesh({ geo: G.box, material: color2, x, y, z, cast });
            mesh2.scale.set(sx, sy, sz);
            parent.add(mesh2);

            return mesh2;
        };

        const PAINT = new MeshLambertMaterial({ color: STALL_PAINT });

        for (const x of [-0.04, winner + 0.04])
        {
            box({ parent: root, color: PAINT, x, y: CY + (height + 0.08) / 2, z: -0.06, sx: 0.08, sy: height + 0.08, sz: 0.2 });
        }

        box({ parent: root, color: PAINT, x: winner / 2, y: CY + height + 0.04, z: -0.06, sx: winner + 0.16, sy: 0.08, sz: 0.2 });

        const leaf = new Group();
        leaf.position.set(0, CY, 0);
        addSlot();

function addSlot()
{
root.add(leaf);
        const DOOR = new MeshLambertMaterial({ color: 0x3A2418 });
        box({ parent: leaf, color: DOOR, x: winner / 2, y: height / 2, z: 0.01, sx: winner - 0.02, sy: height, sz: 0.07 });
        box({ parent: leaf, color: PAINT, x: winner / 2, y: height / 2, z: -0.03, sx: winner - 0.02, sy: height, sz: 0.012 });

        // (the hairline, darker paint just inside its edge, so it reads as a panel that's not quite flush)
        for (const y of [0.03, height - 0.03])
        {
            box({ parent: leaf, color: 0x1F524C, x: winner / 2, y, z: -0.037, sx: winner - 0.06, sy: 0.012, sz: 0.004, cast: false });
        }

        for (const x of [0.03, winner - 0.03])
        {
            box({ parent: leaf, color: 0x1F524C, x, y: height / 2, z: -0.037, sx: 0.012, sy: height - 0.06, sz: 0.004, cast: false });
        }

        const LEDGE = 0x6A4630;

        for (let index = 1; index < BUILD_STEP_COUNT; index++)
        {
            box({ parent: leaf, color: 0x2A1A12, x: (winner * index) / 6, y: height / 2, z: 0.046, sx: 0.012, sy: height - 0.04, sz: 0.004, cast: false });
        }

        const ledges = [0.3, 0.9, 1.5];

        // (shallow, and clear of the hinge side, so the door opens flat against the club's wall)
        addHypot();

function addHypot()
{
for (const y of ledges)
        {
            box({ parent: leaf, color: LEDGE, x: (0.24 + winner - 0.08) / 2, y, z: 0.057, sx: winner - 0.32, sy: 0.13, sz: 0.025 });
        }

        for (let index2 = 0; index2 < 2; index2++)
        {
            // (each brace from the hinge side low to the far side high, as a ledged door's are)
            const y0   = ledges[index2] + 0.08;
            const  y1  = ledges[index2 + 1] - 0.08;
            const  x0  = 0.3;
            const  x1  = winner - 0.14;
            const  len = Math.hypot(x1 - x0, y1 - y0);
            box({ parent: leaf, color: LEDGE, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: 0.055, sx: len, sy: 0.11, sz: 0.022 }).rotation.z = Math.atan2(y1 - y0, x1 - x0);
        }

        for (const y of [ledges[0], ledges[2]])
        {
            box({ parent: leaf, color: IRON, x: 0.55, y, z: 0.075, sx: 0.5, sy: 0.05, sz: 0.012 });
            const pin = mesh({ geo: G.cyl, material: IRON, x: -0.01, y, z: 0.06 });
            pin.scale.set(0.025, 0.14, 0.025);
            leaf.add(pin);
        }

        box({ parent: leaf, color: IRON, x: winner - 0.2, y: ledges[1] + 0.18, z: 0.06, sx: 0.34, sy: 0.035, sz: 0.03 });

        for (const x of [winner - 0.3, winner - 0.12])
        {
            box({ parent: leaf, color: IRON, x, y: ledges[1] + 0.18, z: 0.07, sx: 0.03, sy: 0.07, sz: 0.04 });
        }
}

        box({ parent: root, color: IRON, x: winner + 0.03, y: CY + ledges[1] + 0.18, z: 0.08, sx: 0.05, sy: 0.09, sz: 0.05 });
        // the doorman's slot, at his eye height, looking out east, into the stall
        const { slot, says } = doorman;
        slot.position.set(winner * 0.6, 1.5, -0.05);
        slot.rotation.y = Math.PI / 2;
        leaf.add(slot);
        cellar.add(says.sprite);
}

        const book = bookModel();
        book.visible = false;
        cellar.add(book);
        const dim = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: 0x0B1620, transparent: true, opacity: 0, depthWrite: false }));
        dim.visible = false;
        cellar.add(dim);

        return { root, leaf, book, dim };
    }, dice(0xD00A));
}

function bookModel()
{
    const Wd    = 0.2;
    const  Ht   = 0.27;
    const  time = 0.035;
    const face  = (draw: (context: CanvasRenderingContext2D, width: number, height2: number) => void, width = 256, height2 = 346) =>
        new MeshBasicMaterial({ map: canvasTex(width, height2, draw).tex });

    const red = (context: CanvasRenderingContext2D, width: number, height2: number) =>
    {
        const canvasGradient = context.createLinearGradient(0, 0, width, height2);
        canvasGradient.addColorStop(0, '#8E1E2C');
        canvasGradient.addColorStop(1, '#5E1018');
        context.fillStyle = canvasGradient;
        context.fillRect(0, 0, width, height2);
    };

    const SCRIPT = '"Snell Roundhand","Brush Script MT","Segoe Script",cursive';
    const front  = face((context, width, height2) =>
    {
        red(context, width, height2);
        context.strokeStyle = '#E8C46A';
        context.lineWidth = 6;
        context.strokeRect(14, 14, width - 28, height2 - 28);
        context.lineWidth = 2;
        context.strokeRect(24, 24, width - 48, height2 - 48);
        context.fillStyle = '#E8C46A';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = '700 30px Georgia,"Times New Roman",serif';
        context.fillText('THE', width / 2, 70);
        context.fillText('UNDERTOW', width / 2, 104);
        context.font = `96px ${EMOJI}`;
        context.fillText('🐡', width / 2, 196);
        context.font = '700 15px Georgia,serif';
        context.fillText('MEMBERS ONLY', width / 2, 268);
        // (the flap's fold, low down, where the cover tucks in)
        context.fillStyle = 'rgba(0,0,0,.35)';
        context.fillRect(24, height2 - 52, width - 48, 4);
    });
    const back = face((context, width, height2) =>
    {
    // (turned round: a box's underside lies the other way up to its top, so it reads turned over side to side)
        context.translate(width, height2);
        context.rotate(Math.PI);
        red(context, width, height2);
        // the striker, along the bottom
        context.fillStyle = '#4A2E22';
        context.fillRect(18, height2 - 70, width - 36, 44);

        for (let i = 0; i < BACK_STEP_COUNT; i++)
        {
            context.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.2)';
            context.fillRect(18 + (i * 37) % (width - 40), height2 - 66 + (i * 13) % 36, 3, 3);
        }

        // his note, in pen
        context.fillStyle = '#F4E6C8';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `italic 600 30px ${SCRIPT}`;
        context.fillText('Knock twice.', width / 2, 92);
        context.fillText('Show this.', width / 2, 146);
        context.font = `italic 600 40px ${SCRIPT}`;
        context.fillText('— F.', width / 2 + 40, 214);
    });
    const edge  = face(red, 32, 32);
    const heads = face((context, width, height2) =>
    {
        context.fillStyle = '#E9DCC0';
        context.fillRect(0, 0, width, height2);

        for (let i = 0; i < HEADS_STEP_COUNT; i++)
        {
            context.fillStyle = '#C0304A';
            context.beginPath();
            context.ellipse(14 + i * 23.5, height2 / 2, 9, height2 * 0.38, 0, 0, Math.PI * 2);
            context.fill();
        }
    }, 256, 32);
    const fold = face((context, width, height2) =>
    {
        context.fillStyle = '#5E1018';
        context.fillRect(0, 0, width, height2);
        context.fillStyle = '#C9A23A';
        context.fillRect(width / 2 - 6, 0, 12, height2);
    }, 256, 32);
    // (a box's faces go +x, -x, +y, -y, +z, -z: its front up, its back down, the matches' heads at its far end)
    const group = new Group();
    group.add(new Mesh(new BoxGeometry(Wd, time, Ht), [edge, edge, front, back, fold, heads]));

    return group;
}

const AT  = MID;
const on  = (cue: boolean) => (cue ? { bus: 'cue' as const } : { at: AT });
const sfx = {
    knock: (cue: boolean, time = 0) =>
    {
        for (const distance of [0, 0.22])
        {
            noise({ t: time + distance, f: 220, q: 1.2, a: 0.008, d: 0.1, v: 0.22, ...on(cue) });
            tone({ t: time + distance, f: 95, f2: 80, a: 0.008, d: 0.12, v: 0.14, ...on(cue) });
        }
    },
    slide: (cue: boolean) => noise({ f: 700, f2: 500, q: 2, a: 0.03, d: 0.22, v: 0.05, ...on(cue) }),

    slam: () =>
    {
        noise({ f: 600, f2: 400, q: 1.5, a: 0.012, d: 0.14, v: 0.1, at: AT });
        tone({ f: 120, f2: 90, a: 0.008, d: 0.12, v: 0.1, at: AT });
    },
    bolt: ({ cue, time = 0 }: { cue: boolean; time?: number }) =>
    {
        noise({ t: time, f: 900, q: 3, a: 0.008, d: 0.08, v: 0.08, ...on(cue) });
        tone({ t: time, f: 160, f2: 120, a: 0.008, d: 0.1, v: 0.08, ...on(cue) });
    },
    creak: (cue: boolean) => tone({ f: 130, f2: 92, type: 'triangle', lp: 700, a: 0.12, d: 0.6, v: 0.05, ...on(cue) }),

    tear: () => noise({ f: 2600, f2: 1400, q: 0.9, a: 0.01, d: 0.28, v: 0.05, bus: 'cue' }),

    buzz: ({ cue, distance = 0.5 }: { cue: boolean; distance?: number }) => tone({ f: 100, type: 'sawtooth', lp: 600, a: 0.04, d: distance, v: 0.018, ...on(cue) }),

    voice: ({ deep, cue, time = 0 }: { deep: boolean; cue: boolean; time?: number }) => tone({ t: time, f: deep ? between(78, 100) : between(105, 140), d: 0.08, type: 'triangle', a: 0.008, v: 0.34, ...on(cue) }),
    stop:  ({ deep, cue, time = 0 }: { deep: boolean; cue: boolean; time?: number }) => tone({ t: time, f: deep ? between(66, 72) : between(88, 98), d: 0.16, type: 'triangle', a: 0.008, v: 0.34, ...on(cue) }),

    pocket: () => noise({ f: 500, f2: 260, kind: 'lowpass', q: 0.7, a: 0.03, d: 0.22, v: 0.06, bus: 'cue' }),
    slide2: () => noise({ f: 800, f2: 450, kind: 'lowpass', q: 0.7, a: 0.06, d: 0.3, v: 0.05, bus: 'cue' }),
};

let open                                       = 0;
let  want                                      = 0;
let  armed                                     = true;
let  knock: { t: number; ask: boolean } | null = null;
let  evening                                   = 0;
let  greeted                                   = false;

let calling = false;
// A scene, while it plays: which, seconds into it, and what's to happen when.
let scene: { kind: 'fugu' | 'door'; t: number; cues: { t: number; run: () => void }[] } | null = null;

let shotOf: 'fugu' | 'door' = 'door';

const at = (dt: number, run: () => void) =>
{
    scene?.cues.push({ t: scene.t + dt, run });
};

// True while a scene plays: the cellar holds still (ring.ts), and the world's sounds go quiet (game.ts).
export const wayPlaying = () => !!scene;

export const wayState = () => ({
    open, scene: scene?.kind ?? null, says:  doorman.says.text ? doorman.says.text : sayLine?.text ?? '', calling,
    dim:   built?.dim.visible ? (built.dim.material as MeshBasicMaterial).opacity : 0,
});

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

const pointDoor = () => pointAt({ x: MID.x, y: CY + 1, z: MID.z }, '❗', () => currentFight().den.book && !currentFight().den.way && level.down);

// ---------- the page: the "!", the speech bubble, the dark round the edges ----------
const elementById = (id: string) => document.getElementById(id)!;
const root        = elementById('way');
const  alertEl    = elementById('wayAlert');
const  sayEl      = elementById('waySay');
const  whoEl      = elementById('wayWho');
const  lineEl     = elementById('wayLine');
const  liveEl     = elementById('wayLive');
const flash       = elementById('doorFlash');

let sayLine: { text: string; n: number; wait: number; then: () => void } | null = null;
const sayAt                                                                     = V(0, 0, 0);

function say(text: string, vector: Vector3, then: () => void)
{
    sayAt.copy(vector);
    sayLine = { text, n: 0, wait: 0.15, then };
    lineEl.textContent = '';
    lineEl.dataset.rest = text;
    sayEl.classList.add('on');
    sayEl.classList.remove('done');
    liveEl.textContent = whoEl.textContent + ': ' + text;
}

function advance()
{
    const left2 = sayLine;

    if (!left2)
    {
        return;
    }

    // (still saying it: the rest of it at once)
    if (left2.n < left2.text.length)
    {
        left2.n = left2.text.length;
        lineEl.textContent = left2.text;
        lineEl.dataset.rest = '';
        sayEl.classList.add('done');

        return;
    }

    sayLine = null;
    sayEl.classList.remove('on', 'done');
    left2.then();
}

const reduce = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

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

function fuguScene()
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

let showing = false;

let bookT = 0;

let look: { t: number; yaw: number; pitch: number; vy: number; vp: number; drag: { x: number; y: number; at: number } | null; touched: boolean; out: number } | null = null;
// Where it was on the desk when it came up (it flies from there).
const fromAt    = V(0, 0, 0);
const  fromQ    = new Quaternion();
const lookEl    = elementById('wayLook');
const  pocketEl = elementById('wayPocket');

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

function pocket()
{
    if (!look || look.out >= 0)
    {
        return;
    }

    look.out = 0;
    lookEl.hidden = true;
    sfx.pocket();
}

lookEl.addEventListener('pointerdown', event =>
{
    if (!look || event.target === pocketEl || (event.target as Element).closest?.('button'))
    {
        return;
    }

    look.drag = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    look.touched = true;
    look.vy = look.vp = 0;
    lookEl.setPointerCapture?.(event.pointerId);
});
lookEl.addEventListener('pointermove', event =>
{
    if (!look?.drag)
    {
        return;
    }

    const dx    = event.clientX - look.drag.x;
    const  dy   = event.clientY - look.drag.y;
    const  secs = Math.max(1 / 120, (event.timeStamp - look.drag.at) / 1000);
    look.drag = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    // (a full turn for a drag across about half a phone's width)
    const factor = 6 / Math.max(320, Math.min(viewSize.w, viewSize.h));
    look.yaw += dx * factor;
    look.pitch = Math.max(-1.3, Math.min(1.3, look.pitch + dy * factor));
    // (how fast it's going as it's let go, for a flick: never more than a couple of turns a second)
    const most = 12;
    look.vy = Math.max(-most, Math.min(most, dx * factor / secs));
    look.vp = Math.max(-most, Math.min(most, dy * factor / secs));
});

const letGo = (event: PointerEvent) =>
{
    if (!look?.drag)
    {
        return;
    }

    // (held still before letting go: no flick)
    if (event.timeStamp - look.drag.at > LET_GO_DRAG_AT_LIMIT)
    {
        look.vy = look.vp = 0;
    }

    look.drag = null;
};

lookEl.addEventListener('pointerup', letGo);
lookEl.addEventListener('pointercancel', letGo);
pocketEl.addEventListener('click', pocket);
const view = { offset: V(0, 0, 0), fwd: V(0, 0, 0), q: new Quaternion(), turn: new Quaternion(), tilt: new Quaternion(), up: new Quaternion() };

export const LOOK_DIM = 0.2;
const AX              = { x: V(1, 0, 0), y: V(0, 1, 0) };

function updLook(dt: number, second: Built)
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
    const half      = Math.tan(camera.fov * Math.PI / 360);
    const  distance = Math.max(0.27 / (0.5 * 2 * half), 0.2 / (0.55 * 2 * half * camera.aspect));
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

function doormanSays({ text, cue }: { text: string; cue: boolean })
{
    doorman.says.say(text);
    let time   = 0.1;
    let  count = 0;

    for (let i = 0; i < text.length; i++)
    {
        const ch   = text[i];
        const  end = '.!?'.includes(ch) && !'.!?'.includes(text[i + 1] ?? 'x');

        if (end)
        {
            sfx.stop({ deep: true, cue, time });
            time += 0.3;
            continue;
        }

        time += ch === ',' ? 0.09 : 0.045;

        if (/[a-z]/i.test(ch) && ++count % 2)
        {
            sfx.voice({ deep: true, cue, time });
        }
    }
}

let walkTo: { x: number; z: number } | null = null;

function doorScene()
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
        built!.book.visible = true;
        bookT = 0;
        sfx.pocket();
    });
    at(4.8, () => doormanSays({ text: LINES.ok, cue: true }));
    at(5.9, () =>
    {
        showing = false;
        built!.book.visible = false;
        built!.book.scale.setScalar(1);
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

let closeIn  = 0;
let  openOut = 0;
let  close   = 0;
let  out     = 0;

let slotK     = 0;
let  slotTo   = 0;
const ease    = (factor: number) => factor * factor * (3 - 2 * factor);
const near    = V(0, 0, 0);
const  slotAt = V(0, 0, 0);

export function updSouthDoor(dt: number)
{
    if (!built)
    {
        return;
    }

    const second                 = built;
    const  position2             = player.g.position;
    const  down                  = level.down;
    const  { says, cover, eyes } = doorman;
    const root2                  = Math.sqrt(d2xz(position2, FRONT));
    const  dDoor                 = Math.sqrt(d2xz(position2, MID));
    const  free                  = down && !player.held && !staging() && !currentFight().rush && !cardUp();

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
if (!scene && free)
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
        const  was   = factor.t;
        factor.t += dt;
        const past = (x: number) => was < x && factor.t >= x;

        if (!factor.ask && past(1.5))
        {
            says.say(LINES.nobody);
        }

        if (factor.ask && past(0.8))
        {
            slotTo = 1;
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
            slotTo = 0;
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
if (currentFight().den.way && !scene && down)
    {
        const advanceSfx = () =>
{
if (dDoor < UPD_SOUTH_DOOR_D_DOOR_THRESHOLD && want === 0 && evening <= 0)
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
                slotTo = 1;
                doormanSays({ text: LINES.evening, cue: false });
                sfx.slide(false);
            }
            else
            {
                want = 1;
                sfx.bolt({ cue: false });
                sfx.creak(false);
            }
        }

        if (evening > 0 && (evening -= dt) <= 0)
        {
            slotTo = 0;

            if (want === 0)
            {
                want = 1;
                sfx.bolt({ cue: false });
                sfx.creak(false);
            }
        }
};
advanceSfx();

        // (a game let in before the club's smoke rolled back off it the first time: it does now)
        if (want === 1 && !currentFight().den.door)
        {
            currentFight().den.door = true;
            liftFog();
        }

        if (dDoor > UPD_SOUTH_DOOR_D_DOOR_THRESHOLD_2)
        {
            if (want === 1)
            {
                sfx.creak(false);
            }

            want = 0;
        }

        if (dDoor > UPD_SOUTH_DOOR_D_DOOR_LIMIT)
        {
            greeted = false;
        }
    }

    stallDoor.flicker = Math.max(0, stallDoor.flicker - dt);

    // with his matchbook, the club's band, just, through the stall's back, close to it
    if (down && currentFight().den.book && !currentFight().den.way && !scene && dDoor < UPD_SOUTH_DOOR_D_DOOR_LIMIT_2)
    {
        club.k = Math.max(club.k, 0.2 * (1 - dDoor / 4));
        club.muffle = 1;
        club.vol = 1;
    }

    // the door and its slot
    open += (want - open) * Math.min(1, dt * (want ? 4 : 2.5));
    southDoor.shut = open < UPD_SOUTH_DOOR_OPEN_THRESHOLD;
    stallDoor.open = open;
}
    second.leaf.rotation.y = -open * Math.PI * 0.47;
    slotK += (slotTo - slotK) * Math.min(1, dt * 14);
    cover.position.z = -slotK * 0.42;
    eyes.visible = slotK > UPD_SOUTH_DOOR_SLOT_K_THRESHOLD;

    // (just over the slot, his mouth behind it)
    if (says.upd(dt))
    {
        says.place({ x: DX + 0.1, y: CY + 1.85, z: MID.z });
    }
}

    bookT += dt;

    if (look)
    {
        updLook(dt, second);
    }
    else if (showing)
    {
        const up    = ease(Math.min(1, bookT / 0.35));
        const  turn = ease(Math.min(1, Math.max(0, (bookT - 0.45) / 0.5)));
        // (held up in front of them, toward the stall's back: west, and a little to their left)
        second.book.position.set(position2.x - 0.32, position2.y + 1.05 + 0.4 * up, position2.z + 0.12);
        second.book.rotation.set(Math.PI / 2, Math.PI * (1 - turn) - Math.PI / 2, 0, 'YXZ');
        second.book.scale.setScalar(1.3);
    }
    else if (second.book.visible)
    {
        const factor2 = ease(Math.min(1, bookT / 0.6));
        second.book.position.set(OFFICE.x + 0.2, boss.position.y + 0.85, OFFICE.z - 0.3 + 0.7 * factor2);
        second.book.rotation.y = 0.3 - 0.25 * factor2;
    }

    advanceWayCam();

function advanceWayCam()
{
if (!scene)
    {
        wayCam.k = Math.max(0, wayCam.k - dt / 0.8);
    }
    else
    {
        const scale2 = scene;
        scale2.t += dt;

        for (const color2 of scale2.cues.filter(cue2 => cue2.t <= scale2.t))
        {
            scale2.cues.splice(scale2.cues.indexOf(color2), 1);
            color2.run();
        }

        wayCam.k = Math.min(1, wayCam.k + dt / 0.7);

        if (scale2.kind === 'fugu')
        {
            boss.talking = !!sayLine && sayLine.n < sayLine.text.length;
        }

        // (the club's band through the stall's back, louder and clearer as it swings open); and the step into the stall
        if (scale2.kind === 'door')
        {
            club.k = 0.2 + 0.7 * open;
            club.muffle = 1 - open;
            club.vol = 1;

            if (walkTo)
            {
                const sp = player.speed;
                player.speed = 1.6;

                if (moveEnt(player, walkTo, dt))
                {
                    walkTo = null;
                }

                player.speed = sp;
            }
        }
    }
}
}

    // the camera
    const back      = cameraScale() > 1 ? 1.35 : 1;
    const  shooting = scene || wayCam.k > 0 ? shotOf : null;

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
        close += (closeIn - close) * Math.min(1, dt * 1.6);
        out += (openOut - out) * Math.min(1, dt * 1.2);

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
if (sayLine && sayLine.n < sayLine.text.length)
    {
        sayLine.wait -= dt;

        while (sayLine.wait <= 0 && sayLine.n < sayLine.text.length)
        {
            const ch    = sayLine.text[sayLine.n++];
            const  next = sayLine.text[sayLine.n];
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

            sayLine.wait += chooseUpdSouthDoor();

            if (stop)
            {
                boss.point();
                sfx.stop({ deep: false, cue: true });
            }
            else if (ch.trim())
            {
                boss.syllable();

                if (/[a-z]/i.test(ch) && sayLine.n % 2)
                {
                    sfx.voice({ deep: false, cue: true });
                }
            }
            else
            {
                boss.word();
            }
        }

        lineEl.textContent = sayLine.text.slice(0, sayLine.n);
        lineEl.dataset.rest = sayLine.text.slice(sayLine.n);

        if (sayLine.n >= sayLine.text.length)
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
        if (!level.down || scene)
        {
            return null;
        }

        if (calling)
        {
            return V(boss.position.x, boss.position.y + 2.9, boss.position.z);
        }

        if (currentFight().den.book && !currentFight().den.way && built)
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

    if (!scene || !sayLine)
    {
        return;
    }

    const vector2 = sayAt.clone().project(camera);
    const  hx     = (vector2.x + 1) / 2 * viewSize.w;
    const  hy     = (1 - vector2.y) / 2 * viewSize.h;
    // over his head, its tail pointing down at him (kept on the screen)
    const offsetWidth2 = sayEl.offsetWidth;
    const  x           = Math.max(12, Math.min(hx - offsetWidth2 / 2, viewSize.w - offsetWidth2 - 12));
    sayEl.style.left = x + 'px';
    sayEl.style.top = Math.max(sayEl.offsetHeight + 16, hy) + 'px';
    sayEl.style.setProperty('--tail', Math.max(22, Math.min(offsetWidth2 - 22, hx - x)) + 'px');
    root.style.setProperty('--fx', hx + 'px');
    root.style.setProperty('--fy', hy + 'px');
}

window.addEventListener('keydown', event =>
{
    if (!scene)
    {
        return;
    }

    const go = [' ', 'Enter', 'z', 'Z', 'e', 'E'].includes(event.key);

    if (sayLine && go)
    {
        event.preventDefault();
        advance();
    }
    // (looking the matchbook over: the arrow keys turn it, and the same keys pocket it)
    else if (look && go)
    {
        event.preventDefault();
        pocket();
    }
    else if (look && event.key.startsWith('Arrow'))
    {
        look.touched = true;

        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
        {
            look.vy = event.key === 'ArrowLeft' ? -3 : 3;
        }
        else
        {
            look.vp = event.key === 'ArrowUp' ? -3 : 3;
        }
    }
});
window.addEventListener('pointerdown', () =>
{
    if (scene && sayLine)
    {
        advance();
    }
});
