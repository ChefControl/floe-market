import { Group, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { between, noise, tone } from './audio';
import { cellar, CY } from './cellar';
import { CLUB_DOOR } from './ecs/cellarPlan';
import { matchbook } from './doorModel/matchbook';
import { doorman } from './doorway';
import { currentFight } from './fight';
import { apart, dice } from './kit';
import { level } from './layout';
import { copyOf, partOf } from './models';
import { pointAt } from './pointers';
import { V } from './util';

export const doorModelState = {
    get built()
    {
        return built;
    },
    get sayLine()
    {
        return sayLine;
    },
};
export const LET_GO_DRAG_AT_LIMIT            = 100;
export const UPD_SOUTH_DOOR_SLOT_K_THRESHOLD = 0.3;
export const DX                              = CLUB_DOOR.x;
const Z0                                     = CLUB_DOOR.z0;
const winner                                 = CLUB_DOOR.z1 - CLUB_DOOR.z0;
export const height                          = 1.8;
export const MID                             = { x: DX, z: Z0 + winner / 2 };
export const by                              = ({ vector, along, y, out }: { vector: Vector3; along: number; y: number; out: number }) => vector.set(DX + out, y, MID.z + along);

export const LINES = {
    nobody:  'Out of order. Really.', ask:     'Password?', no:      'Beat it.', ok:      "...Fugu's book. Go on in.", evening: 'Evening.',
    fugu:    ['Nice work on the crab, Chef.', 'Some friends want to meet you.', "Out-of-order stall. Show 'em this."],
};
export const wayCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0) };
// ---------- the door ----------
export interface Built { root: Group; leaf: Group; cover: Object3D; book: Group; dim: Mesh }
let built: Built | null = null;

const HINGE = 0.6;
// Its slot, from the hinge.
export const SLOT = { x: -0.72, y: 1.5, z: 0.05 };
const COVER_OUT   = 0.012;

// Built the first time the cellar's dressed (on dice of its own, so the game's luck never moves for it).
export function build(): Built
{
    return built ??= apart(() =>
    {
        const model = copyOf('hiddenStallDoor');
        const leaf  = new Group();
        const cover = partOf(model, 'slotCover');
        const root  = new Group().add(leaf, model);
        root.position.set(DX, CY, MID.z);
        root.rotation.y = Math.PI / 2;
        leaf.position.x = HINGE;
        leaf.add(onHinge(partOf(model, 'leaf')), cover, doorman.slot);
        cover.position.set(SLOT.x, SLOT.y, SLOT.z + COVER_OUT);
        doorman.slot.position.set(SLOT.x, SLOT.y, SLOT.z);
        doorman.slot.rotation.y = -Math.PI / 2;

        const book = matchbook();
        book.visible = false;
        const dim = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: 0x0B1620, transparent: true, opacity: 0, depthWrite: false }));
        dim.visible = false;
        cellar.add(root, doorman.says.sprite, book, dim);

        return { root, leaf, cover, book, dim };
    }, dice(0xD00A));
}

function onHinge(panel: Object3D)
{
    panel.position.set(0, 0, 0);

    return panel;
}

const AT = MID;
const on = (cue: boolean) => (cue ? { bus: 'cue' as const } : { at: AT });

export const sfx = {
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
export const pointDoor = () => pointAt({ x: MID.x, y: CY + 1, z: MID.z }, '❗', () => currentFight().den.book && !currentFight().den.way && level.down);
// ---------- the page: the "!", the speech bubble, the dark round the edges ----------
export const elementById                                                        = (id: string) => document.getElementById(id)!;
export const root                                                               = elementById('way');
export const sayEl                                                              = elementById('waySay');
export const whoEl                                                              = elementById('wayWho');
export const lineEl                                                             = elementById('wayLine');
const liveEl                                                                    = elementById('wayLive');
export const flash                                                              = elementById('doorFlash');
let sayLine: { text: string; n: number; wait: number; then: () => void } | null = null;
export const sayAt                                                              = V(0, 0, 0);

export function say(text: string, vector: Vector3, then: () => void)
{
    sayAt.copy(vector);
    sayLine = { text, n: 0, wait: 0.15, then };
    lineEl.textContent = '';
    lineEl.dataset.rest = text;
    sayEl.classList.add('on');
    sayEl.classList.remove('done');
    liveEl.textContent = whoEl.textContent + ': ' + text;
}

export function advance()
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

export const reduce = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Where it was on the desk when it came up (it flies from there).
export const fromAt   = V(0, 0, 0);
export const fromQ    = new Quaternion();
export const lookEl   = elementById('wayLook');
export const view     = { offset: V(0, 0, 0), fwd: V(0, 0, 0), q: new Quaternion(), turn: new Quaternion(), tilt: new Quaternion(), up: new Quaternion() };
export const LOOK_DIM = 0.2;
export const AX       = { x: V(1, 0, 0), y: V(0, 1, 0) };

export function doormanSays({ text, cue }: { text: string; cue: boolean })
{
    doorman.says.say(text);
    let time  = 0.1;
    let count = 0;

    for (let i = 0; i < text.length; i++)
    {
        const ch  = text[i];
        const end = '.!?'.includes(ch) && !'.!?'.includes(text[i + 1] ?? 'x');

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

export const ease = (factor: number) => factor * factor * (3 - 2 * factor);
