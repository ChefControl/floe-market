import {
    CylinderGeometry, Group, MeshLambertMaterial, Sprite, SpriteMaterial, Vector3, type Object3D,
} from 'three';
import { decal, drawPad } from './decals';
import { quietly } from './kit';
import { level, stage, type StageN } from './layout';
import { player } from './player';
import { camera, canvasTex, FONT, mesh, rr } from './render';
import type { Moves } from './round';
import { clack } from './sfx';
import { besideView, tableRoom, topOfView } from './ui';
import { info, panel as kitPanel, state, usable, type State } from './uiKit';
import { d2xz, FY, type XZ } from './util';
import { viewSize } from './viewSize';
import { wallet } from './wallet';

const CHIP_LABEL_VALUE_LIMIT       = 1000;
const TABLE_VIEW_SEAT_K_THRESHOLD  = 0.001;
const EASE_IN_OUT_FACTOR_THRESHOLD = 0.5;
const SETTLE_TWEENS_STEP_COUNT     = 50;
const SIDE_STEP_COUNT              = 6;
const CHIP_STACK_KINDS_LENGTH      = 12;

const REACH = 0.95;

// Visits to the boat: it goes up each time the player steps off it, so each game greets them once a visit.
export const visits = { n: 0 };

export const losses = { down: 0 };

export function tally(moves: Moves)
{
    losses.down = Math.max(0, losses.down + (moves.take ?? 0) - (moves.pay ?? 0));
}

export interface Seat { at: Vector3; from: Vector3; wide: number; tall: number }

// Seconds a round waits for a player who stepped off its pad mid-play, before it's played out without them.
export const GRACE = 10;

export function gamePad(
    { at, icon, panel, height, view, here = () => !level.down, reach = REACH }: { at: XZ & { y?: number }; icon: string; panel: HTMLElement; height: {
        opened(): void; closed(): void; greet(): void; live(): boolean; say(text: string): void; away: string; ask?: HTMLElement;
        info?: { who: string; lines: readonly string[] };
    }; view: Seat; here?: () => boolean; reach?: number },
)
{
    const decal2 = decal(1.9, (context, width2, ht) => drawPad({ context, width: width2, height: ht, icon }));
    decal2.mesh.position.set(at.x, (at.y ?? FY) + 0.01, at.z);
    decal2.mesh.visible = false;
    const card  = kitPanel(panel, { place: 'card', skin: 'casino' });
    const ask   = height.ask ? kitPanel(height.ask, { place: 'card', skin: 'casino' }) : null;
    const about = height.info ? info(panel, `What ${height.info.who} does`, height.info.lines) : null;

    let enabled  = false;
    let  open    = false;
    let  greeted = -1;
    let  wait    = 0;
    let  playing = !ask;
    height.ask?.querySelector<HTMLButtonElement>('.k-main')?.addEventListener('click', () =>
    {
        playing = true;
        height.ask!.hidden = true;
        clack();
    });

    return {

        mark: decal2.mesh,
        enable()
        {
            enabled = true;
            decal2.mesh.visible = true;
        },
        upd(dt: number)
        {
            if (!enabled)
            {
                return false;
            }

            const on = here() && d2xz(player.g.position, at) < reach * reach;

            advanceAsk();

function advanceAsk()
{
if (ask)
            {
                if (!on)
                {
                    playing = false;
                }
                else if (wait > 0)
                {
                    playing = true;
                }

                const asking = ask.near(on && !playing);

                if (asking !== !height.ask!.hidden)
                {
                    height.ask!.hidden = !asking;
                }
            }
}

            const near = card.near(on && playing);

            if (near !== open)
            {
                open = near;
                panel.hidden = !open;

                const advanceVisits = () =>
{
if (!open)
                {
                    about?.show(false);
                }

                if (open)
                {
                    seated = { ...view, panel };
                }
                else if (seated?.panel === panel)
                {
                    seated = null;
                }

                if (open)
                {
                    const back = wait > 0;
                    wait = 0;
                    height.opened();

                    if (greeted !== visits.n)
                    {
                        greeted = visits.n;
                        height.greet();
                    }
                    else if (back)
                    {
                        height.say('Welcome back!');
                    }
                }
                else if (height.live())
                {
                    wait = GRACE;
                    height.say(height.away);
                }
                else
                {
                    height.closed();
                }
};
advanceVisits();
            }
            else if (wait > 0 && (!height.live() || (wait -= dt) <= 0))
            {
                wait = 0;
                height.closed();
            }

            return open;
        },
    };
}

// The chips for each stage: each earns about ten times as much as the one before, so its chips are ten times bigger.
export const CHIPS: Record<StageN, number[]> = { 1: [5, 25, 100, 500], 2: [50, 250, 1000, 5000], 3: [500, 2500, 10_000, 50_000] };
const chipLabel                              = (value2: number) => value2 >= CHIP_LABEL_VALUE_LIMIT ? `$${value2 / 1000}k` : `$${value2}`;

export interface StakeRules {
    chips(): number[]; limit(): number; chip(value2: number): string; label(value2: number): string;

    hideOver?: boolean;
}
const BOAT: StakeRules = {
    chips: () => CHIPS[stage.n], limit: () => Infinity, chip: chipLabel, label: value2 => '$' + value2.toLocaleString('en-US'),
};

export const HOLD = { wait: 400, first: 180, fastest: 45 };

const HOLD_KEY = 'floe-market-hold-undo';

export const holdTip = { learnt: (() =>
{
    try
    {
        return localStorage.getItem(HOLD_KEY) === '1';
    }
    catch
    {
        return false;
    }
})() };

export function forgetHold()
{
    holdTip.learnt = false;

    try
    {
        localStorage.removeItem(HOLD_KEY);
    }
    catch
    {
        // nothing kept
    }
}

interface Down { pile: number[]; all: boolean }

export class Stakes
{

    pile = [0, 1, 0, 0];
    // All in: everything the player has, instead of the pile.
    all = false;

    private past: Down[] = [{ pile: [0, 0, 0, 0], all: false }];

    private held: HTMLButtonElement | null = null;
    private timer = 0;

    private owed: HTMLButtonElement | null = null;

    private rules:  StakeRules;
    private picked: () => void;
    private busy:   () => boolean;
    readonly el:    HTMLElement;
    constructor({ el, busy, picked, rules = BOAT }: { el: HTMLElement; busy: () => boolean; picked: () => void; rules?: StakeRules })
    {
        this.rules = rules;
        this.picked = picked;
        this.busy = busy;
        this.el = el;

        el.addEventListener('pointerdown', event =>
        {
            const second = this.button(event);
            this.owed = null;

            if (!second || second.dataset.stake === 'all' || !usable(second) || busy())
            {
                return;
            }

            this.release();
            this.held = this.owed = second;

            try
            {
                second.setPointerCapture(event.pointerId);
            }
            catch
            {
                // pointer already gone
            }

            this.press(second);
            this.repeat(second, HOLD.wait, HOLD.first);
        });
        // Undo's key held down, as with a finger (uiKit.ts)
        el.addEventListener('k-hold', event =>
        {
            const second = this.button(event);

            if (second?.dataset.stake === 'undo' && usable(second) && !busy())
            {
                this.clear();
            }
        });

        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
        {
            el.addEventListener(ev, () => this.release());
        }

        // a long press shouldn't bring up the browser's menu
        el.addEventListener('contextmenu', event =>
        {
            if (this.button(event))
            {
                event.preventDefault();
            }
        });

        el.addEventListener('click', event =>
        {
            const second = this.button(event);

            if (second && second === this.owed && (event as MouseEvent).detail > 0)
            {
                this.owed = null;

                return;
            }

            if (second && !busy())
            {
                this.press(second);
            }
        });
    }

    private button(event: Event)
    {
        return (event.target as HTMLElement).closest<HTMLButtonElement>('[data-stake]');
    }

    private press(second: HTMLButtonElement)
    {
        const value2 = second.dataset.stake!;

        if (value2 === 'undo')
        {
            const last = this.past.pop();

            if (!last)
            {
                return;
            }

            this.pile = last.pile;
            this.all = last.all;
        }
        else
        {
            if (value2 === 'all' && this.all)
            {
                return;
            }

            this.past.push({ pile: [...this.pile], all: this.all });

            // all in starts from nothing, and so does a chip after all in
            if (value2 === 'all' || this.all)
            {
                this.all = value2 === 'all';
                this.pile = [0, 0, 0, 0];
            }

            if (value2 !== 'all')
            {
                this.pile[Number(value2)]++;
            }
        }

        this.picked();
    }

    private clear()
    {
        this.past = [];
        this.pile = [0, 0, 0, 0];
        this.all = false;
        clack();

        if (!holdTip.learnt)
        {
            holdTip.learnt = true;

            try
            {
                localStorage.setItem(HOLD_KEY, '1');
            }
            catch
            {
                // kept for this visit
            }
        }

        this.picked();
    }

    private repeat(second: HTMLButtonElement, wait: number, every: number)
    {
        this.timer = window.setTimeout(() =>
        {
            if (this.held !== second || !usable(second) || this.busy())
            {
                return;
            }

            if (second.dataset.stake === 'undo')
            {
                this.clear();

                return;
            }

            this.press(second);
            this.repeat(second, every, Math.max(HOLD.fastest, every * 0.85));
        }, wait);
    }

    private release()
    {
        clearTimeout(this.timer);
        this.held = null;
    }

    get most()
    {
        return Math.min(wallet.money, this.rules.limit());
    }

    get value()
    {
        return this.all ? this.most : this.pile.reduce((total, count, i) => total + count * this.rules.chips()[i], 0);
    }

    get ok()
    {
        return this.value > 0 && this.value <= this.most;
    }
    // The stake to the dollar, never shortened: $10,250 isn't $10.2k when it's made of chips.
    get label()
    {
        return this.rules.label(this.value);
    }

    play({ busy }: { busy: boolean }): State
    {
        if (busy || this.value <= 0)
        {
            return 'busy';
        }

        if (this.value > wallet.money)
        {
            return 'broke';
        }

        return this.value > this.rules.limit() ? 'busy' : 'ok';
    }

    refresh(busy: boolean)
    {
        this.el.querySelectorAll<HTMLButtonElement>('[data-stake]').forEach(second =>
        {
            const value2 = second.dataset.stake!;

            if (value2 === 'all')
            {
                second.setAttribute('aria-pressed', String(this.all));

                const chooseState = (): State =>
                {
                    if (busy)
                    {
                        return 'busy';
                    }

                    if (wallet.money <= 0)
                    {
                        return 'broke';
                    }

                    if (this.most <= 0)
                    {
                        return 'busy';
                    }

                    return 'ok';
                };

                state(second, chooseState());
            }
            else if (value2 === 'undo')
            {
                const state2: State = busy || !this.past.length ? 'busy' : 'ok';
                state(second, state2);

                // (the HOLD tag, till the player's cleared a stake by holding it once; only while there's something to take back)
                if (!holdTip.learnt && state2 === 'ok')
                {
                    second.dataset.hold = 'Hold';
                }
                else
                {
                    delete second.dataset.hold;
                }
            }
            else
            {
                const amount = this.rules.chips()[Number(value2)];
                const  count = this.all ? 0 : this.pile[Number(value2)];
                second.textContent = this.rules.chip(amount);

                const applyAfter = () =>
{
if (count)
                {
                    second.dataset.n = `×${count}`;
                    second.setAttribute('aria-label', `${this.rules.chip(amount)} ×${count}`);
                }
                else
                {
                    delete second.dataset.n;
                    second.removeAttribute('aria-label');
                }

                second.setAttribute('aria-pressed', String(count > 0));
                const after = (this.all ? 0 : this.value) + amount;

                const chooseState2 = (): State =>
                {
                    if (busy)
                    {
                        return 'busy';
                    }

                    if (after > wallet.money)
                    {
                        return 'broke';
                    }

                    if (after > this.rules.limit())
                    {
                        return 'busy';
                    }

                    return 'ok';
                };

                state(second, chooseState2());
                second.hidden = !!this.rules.hideOver && amount > this.rules.limit();
};
applyAfter();
            }
        });
    }
}

export const greeting = (start: string) => wallet.money > 0 ? start : 'Come back with some cash to play';

// ---------- speech bubbles ----------
const winner    = 256;
const  height   = 128;
const  SAY_SECS = 2.2;
const  FADE     = 0.25;

function drawSay(context: CanvasRenderingContext2D, text: string)
{
    context.clearRect(0, 0, winner, height);
    context.fillStyle = '#fff';
    rr({ context, x: 6, y: 6, width: winner - 12, height: height - 34, radius: 34 });
    context.fill();
    context.beginPath();
    context.moveTo(winner / 2 - 14, height - 30);
    context.lineTo(winner / 2, height - 6);
    context.lineTo(winner / 2 + 14, height - 30);
    context.fill();
    context.font = `800 44px ${FONT}`;
    const factor = Math.min(1, (winner - 44) / Math.max(1, context.measureText(text).width));
    context.save();
    context.translate(winner / 2, (height - 28) / 2 + 4);
    context.scale(factor, factor);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#173042';
    context.fillText(text, 0, 0);
    context.restore();
}

const tmp = new Vector3();
const  up = new Vector3();

const VIEW_TOP = 0.95;

export function speaker(on: Object3D, y: number, near = 0.35)
{
    const canvasTex2 = canvasTex(winner, height, () =>
    {});
    const mat     = new SpriteMaterial({ map: canvasTex2.tex, depthTest: false, transparent: true, opacity: 0 });
    const sprite2 = new Sprite(mat);
    sprite2.scale.set(1.7, 0.85, 1);
    sprite2.position.set(0, y, 0);
    sprite2.renderOrder = 5;
    sprite2.visible = false;
    on.add(sprite2);
    let left = 0;

    const top = (height2: number) =>
    {
        sprite2.position.y = height2;

        return sprite2.getWorldPosition(tmp).addScaledVector(up, sprite2.scale.y / 2).project(camera).y;
    };

    return {
    // What it's saying now, or '' while it's quiet.
        text: '',
        say(text: string)
        {
            this.text = text;
            drawSay(canvasTex2.ctx, text);
            canvasTex2.tex.needsUpdate = true;
            left = SAY_SECS;
            sprite2.visible = true;
        },
        upd(dt: number)
        {
            if (!sprite2.visible)
            {
                return;
            }

            sprite2.position.y = y;
            // smaller close up, at a table, so it doesn't fill the view
            const distance = sprite2.getWorldPosition(tmp).distanceTo(camera.position) / 12;
            const  factor  = Math.min(1, Math.max(near, distance));
            sprite2.scale.set(1.7 * factor, 0.85 * factor, 1);

            if (distance < near)
            {
                // and down into the view, if it's over the top of it
                up.set(0, 1, 0).applyQuaternion(camera.quaternion);
                const at     = top(y);
                const  lower = top(y - 0.5);
                sprite2.position.y = at > VIEW_TOP && at > lower ? y - 0.5 * Math.min(2, (at - VIEW_TOP) / (at - lower)) : y;
            }

            left -= dt;
            mat.opacity = Math.max(0, Math.min(1, (SAY_SECS - left) / FADE, left / FADE));

            if (left <= 0)
            {
                sprite2.visible = false;
                this.text = '';
            }
        },
    };
}

// ---------- the camera at the table ----------
type Seated = Seat & { panel: HTMLElement };
let seated: Seated | null    = null;
let  lastSeat: Seated | null = null;
let  seatK                   = 0;
let  seatD                   = 3;

let room     = 0;
let  roomFor = '';
const out    = { k: 0, eye: new Vector3(), at: new Vector3() };

export const tipsy = { t: 0, clock: 0 };
// How tipsy, 0 to 1: full until the last second, then wearing off.
export const tipsyK = () => Math.min(1, tipsy.t);

export function takeSeat(view: Seat, panel: HTMLElement)
{
    seated = { ...view, panel };
}

export function leaveSeat(panel: HTMLElement)
{
    if (seated?.panel === panel)
    {
        seated = null;
    }
}

export const atTable = () => seated !== null;

export function tableView(dt: number)
{
    // players who'd rather less motion get cut straight to the table and back
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    seatK += ((seated ? 1 : 0) - seatK) * (reduce ? 1 : Math.min(1, dt * 3.5));

    if (seated !== lastSeat && seated)
    {
        room = 0;
    }

    if (seated)
    {
        lastSeat = seated;
    }

    out.k = 0;
    tableRoom.on = !!seated;

    if (!lastSeat || seatK < TABLE_VIEW_SEAT_K_THRESHOLD)
    {
        return out;
    }

    const seated2  = lastSeat;
    const  width2  = viewSize.w;
    const  height2 = viewSize.h;

    applySeated2();

function applySeated2()
{
if (!seated2.panel.hidden)
    {
        const dOMRect = seated2.panel.getBoundingClientRect();
        const  side   = besideView(dOMRect, width2);
        const  top    = topOfView(height2);

        if (roomFor !== `${width2}x${height2}`)
        {
            roomFor = `${width2}x${height2}`;
            room = 0;
        }

        room = Math.max(room, side ? width2 - dOMRect.left : height2 - dOMRect.top);
        const fw    = Math.max(0.35, side ? (width2 - room) / width2 : 1);
        const  fh   = Math.max(0.3, (height2 - top - (side ? 0 : room)) / height2);
        const angle = Math.tan(camera.fov * Math.PI / 360);
        seatD = Math.max(1.2, seated2.wide / (2 * angle * camera.aspect * fw), seated2.tall / (2 * angle * fh));
        tableRoom.x = side ? room / 2 : 0;
        tableRoom.y = side ? 0 : Math.max(0, (room - top) / 2);
    }
}

    out.at.copy(seated2.at);
    out.eye.copy(seated2.from).multiplyScalar(seatD).add(seated2.at);
    out.k = seatK * seatK * (3 - 2 * seatK);

    return out;
}

// ---------- moves ----------
interface Tween { t: number; dur: number; step(factor: number): void; done?: () => void }
let tweens: Tween[] = [];

export function tween(dur: number, step: (factor: number) => void, done?: () => void)
{
    step(0);
    tweens.push({ t: 0, dur, step, done });
}

export const easeOut   = (factor: number) => 1 - Math.pow(1 - factor, 3);
export const easeInOut = (factor: number) => factor < EASE_IN_OUT_FACTOR_THRESHOLD ? 4 * factor * factor * factor : 1 - Math.pow(-2 * factor + 2, 3) / 2;

export function slide({ object, to, dur, lift = 0.05, done }: { object: Object3D; to: Vector3; dur: number; lift?: number; done?: () => void })
{
    const from = object.position.clone();
    tween(dur, factor =>
    {
        const entry = easeOut(factor);
        object.position.lerpVectors(from, to, entry);
        object.position.y += Math.sin(Math.PI * entry) * lift;
    }, done);
}

export function updTweens(dt: number)
{
    if (!tweens.length)
    {
        return;
    }

    const now = tweens;
    tweens = [];

    for (const tw of now)
    {
        tw.t += dt;
        const factor = Math.min(1, tw.t / tw.dur);
        tw.step(factor);

        if (factor < 1)
        {
            tweens.push(tw);
        }
        else
        {
            tw.done?.();
        }
    }
}

export function settleTweens()
{
    for (let i = 0; i < SETTLE_TWEENS_STEP_COUNT && tweens.length; i++)
    {
        updTweens(1e3);
    }
}

// ---------- chips on the felt ----------
const CHIP_COLORS = [0xC8323F, 0x22874A, 0x1F2A33, 0x6A3FA0];
const CHIP_R      = 0.055;
const  CHIP_H     = 0.013;
const chipGeo     = new CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 20);
const chipMats    = new Map<number, MeshLambertMaterial[]>();

function chipMat(color: number)
{
    let material = chipMats.get(color);

    if (material)
    {
        return material;
    }

    const css  = '#' + color.toString(16).padStart(6, '0');
    const side = canvasTex(64, 8, (context, width2, height2) =>
    {
        context.fillStyle = css;
        context.fillRect(0, 0, width2, height2);
        context.fillStyle = '#FFF8EC';

        for (let i = 0; i < SIDE_STEP_COUNT; i++)
        {
            context.fillRect(i * width2 / 6 + 2, 0, 5, height2);
        }
    });
    const top = canvasTex(64, 64, (context, width2) =>
    {
        context.fillStyle = css;
        context.fillRect(0, 0, width2, width2);
        context.strokeStyle = '#FFF8EC';
        context.lineWidth = 5;
        context.setLineDash([7, 6]);
        context.beginPath();
        context.arc(width2 / 2, width2 / 2, width2 * 0.36, 0, Math.PI * 2);
        context.stroke();
    });
    const face = new MeshLambertMaterial({ map: top.tex });
    material = [new MeshLambertMaterial({ map: side.tex }), face, face];
    chipMats.set(color, material);

    return material;
}

export function chipStack(amount: number)
{
    const vals             = CHIPS[stage.n];
    const  kinds: number[] = [];
    let left               = amount;

    for (let i = vals.length - 1; i >= 0; i--)
    {
        while (left >= vals[i] && kinds.length < CHIP_STACK_KINDS_LENGTH)
        {
            kinds.push(i);
            left -= vals[i];
        }
    }

    if (!kinds.length)
    {
        kinds.push(0);
    }

    return quietly(() =>
    {
        const group = new Group();
        kinds.forEach((i, j) =>
        {
            const mesh2 = mesh({ geo: chipGeo, material: chipMat(CHIP_COLORS[i]), x: (j % 2) * 0.004, y: CHIP_H / 2 + j * CHIP_H, z: 0, cast: true });
            mesh2.rotation.y = j * 0.7;
            group.add(mesh2);
        });

        return group;
    });
}

export function badge(on: Object3D)
{
    const canvasTex2 = canvasTex(128, 64, () =>
    {});
    const material = new SpriteMaterial({ map: canvasTex2.tex, depthTest: false, transparent: true });
    const sprite2  = new Sprite(material);
    sprite2.scale.set(0.2, 0.1, 1);
    sprite2.renderOrder = 4;
    sprite2.visible = false;
    on.add(sprite2);

    return {
        sprite: sprite2,
        // What it shows, or '' while it's hidden.
        text:   '',
        set(text: string, gold = false)
        {
            sprite2.visible = text !== '';

            if (text === this.text && !gold === !sprite2.userData.gold)
            {
                return;
            }

            this.text = text;
            sprite2.userData.gold = gold;
            const ctx2 = canvasTex2.ctx;
            ctx2.clearRect(0, 0, 128, 64);
            ctx2.font = `800 40px ${FONT}`;
            const width2 = Math.min(120, Math.max(56, ctx2.measureText(text).width + 30));
            ctx2.fillStyle = gold ? '#F2C14E' : 'rgba(20,12,16,.82)';
            rr({ context: ctx2, x: 64 - width2 / 2, y: 6, width: width2, height: 52, radius: 26 });
            ctx2.fill();
            ctx2.fillStyle = gold ? '#2A0F16' : '#FFF8EC';
            ctx2.textAlign = 'center';
            ctx2.textBaseline = 'middle';
            ctx2.fillText(text, 64, 34, 112);
            canvasTex2.tex.needsUpdate = true;
        },
    };
}

// ---------- cheers ----------
const cheerers: (() => void)[] = [];

// Someone in the salon who reacts when the player wins (casinoSalon.ts).
export const onCheer = (callback: () => void) =>
{
    cheerers.push(callback);
};

export const cheer = () => cheerers.forEach(callback => callback());
