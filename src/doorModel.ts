import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { between, noise, tone } from './audio';
import { cellar, CY } from './cellar';
import { CLUB_DOOR, STALL } from './ecs/cellarPlan';
import { doorman } from './doorway';
import { currentFight } from './fight';
import { apart, dice } from './kit';
import { level } from './layout';
import { pointAt } from './pointers';
import { canvasTex, EMOJI, G, mesh } from './render';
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
const BUILD_STEP_COUNT                         = 6;
const BACK_STEP_COUNT                          = 60;
const HEADS_STEP_COUNT                         = 10;
export const LET_GO_DRAG_AT_LIMIT              = 100;
export const UPD_SOUTH_DOOR_FACTOR_T_THRESHOLD = 3.6;
export const UPD_SOUTH_DOOR_D_DOOR_THRESHOLD   = 1.5;
export const UPD_SOUTH_DOOR_D_DOOR_THRESHOLD_2 = 2.2;
export const UPD_SOUTH_DOOR_D_DOOR_LIMIT       = 6;
export const UPD_SOUTH_DOOR_D_DOOR_LIMIT_2     = 4;
export const UPD_SOUTH_DOOR_OPEN_THRESHOLD     = 0.6;
export const UPD_SOUTH_DOOR_SLOT_K_THRESHOLD   = 0.3;
export const DX                                = CLUB_DOOR.x;
const Z0                                       = CLUB_DOOR.z0;
const winner                                   = CLUB_DOOR.z1 - CLUB_DOOR.z0;
export const height                            = 1.8;
export const MID                               = { x: DX, z: Z0 + winner / 2 };
export const by                                = ({ vector, along, y, out }: { vector: Vector3; along: number; y: number; out: number }) => vector.set(DX + out, y, MID.z + along);
export const FRONT                             = { x: STALL.x1 + 0.25, z: MID.z };
export const INSIDE                            = { x: DX + 0.95, z: MID.z };
export const KNOCK                             = 0.7;
export const AWAY                              = 2.0;

export const LINES = {
    nobody:  'Out of order. Really.', ask:     'Password?', no:      'Beat it.', ok:      "...Fugu's book. Go on in.", evening: 'Evening.',
    fugu:    ['Nice work on the crab, Chef.', 'Some friends want to meet you.', "Out-of-order stall. Show 'em this."],
};
export const wayCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0) };
// ---------- the door ----------
const IRON               = 0x23282C;
export const STALL_PAINT = 0x2A7068;
export interface Built { root: Group; leaf: Group; book: Group; dim: Mesh }
let built: Built | null = null;

// Built the first time the cellar's dressed (on dice of its own, so the game's luck never moves for it).
export function build(): Built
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

        const book = bookModel();
        book.visible = false;
        cellar.add(book);
        const dim = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: 0x0B1620, transparent: true, opacity: 0, depthWrite: false }));
        dim.visible = false;
        cellar.add(dim);

        return { root, leaf, book, dim };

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

            box({ parent: root, color: IRON, x: winner + 0.03, y: CY + ledges[1] + 0.18, z: 0.08, sx: 0.05, sy: 0.09, sz: 0.05 });
            // the doorman's slot, at his eye height, looking out east, into the stall
            const { slot, says } = doorman;
            slot.position.set(winner * 0.6, 1.5, -0.05);
            slot.rotation.y = Math.PI / 2;
            leaf.add(slot);
            cellar.add(says.sprite);

            function addHypot()
            {
                for (const y of ledges)
                {
                    box({ parent: leaf, color: LEDGE, x: (0.24 + winner - 0.08) / 2, y, z: 0.057, sx: winner - 0.32, sy: 0.13, sz: 0.025 });
                }

                for (let index2 = 0; index2 < 2; index2++)
                {
                    // (each brace from the hinge side low to the far side high, as a ledged door's are)
                    const y0  = ledges[index2] + 0.08;
                    const y1  = ledges[index2 + 1] - 0.08;
                    const x0  = 0.3;
                    const x1  = winner - 0.14;
                    const len = Math.hypot(x1 - x0, y1 - y0);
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
        }
    }, dice(0xD00A));
}

function bookModel()
{
    const Wd   = 0.2;
    const Ht   = 0.27;
    const time = 0.035;
    const face = (draw: (context: CanvasRenderingContext2D, width: number, height2: number) => void, width = 256, height2 = 346) =>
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
