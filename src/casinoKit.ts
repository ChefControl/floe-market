// What the casino boat's games share: a pad that opens the game's controls while you stand on it and brings the
// camera in close over the table, the stake chips (buttons, and stacks of them on the felt), little moves for the
// cards, chips and ball, total badges, and the speech bubbles the croupier, the dealer and the slot machine's sign say
// things in.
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

/** How far from a pad's centre the player can stand and still be playing. */
const REACH = 0.95;

/** Visits to the boat: it goes up each time the player steps off it, so each game greets them once a visit. */
export const visits = { n: 0 };

/** What the player is down at the games since they last had a cry in the restroom (casinoRestroom.ts): each round's
 *  stake adds to it and what it pays back takes off it, never below nothing. */
export const losses = { down: 0 };
/** Counts a round's money into `losses`: each game's table calls it as it applies the round's moves to the wallet. */
export function tally(moves: Moves) { losses.down = Math.max(0, losses.down + (moves.take ?? 0) - (moves.pay ?? 0)); }

/**
 * Where the camera comes in to while a game is open: the point it looks at, the way back from it to the camera, and
 * how wide and tall a view (in metres) it has to fit into the part of the screen the controls leave.
 */
export interface Seat { at: Vector3; from: Vector3; wide: number; tall: number }

/** Seconds a round waits for a player who stepped off its pad mid-play, before it's played out without them. */
export const GRACE = 10;

/**
 * A game's pad on the boat's deck. Once `enable`d, `upd` opens the panel when the player steps on the pad and closes
 * it when they step off, calling `opened`/`closed`, and `greet` the first time they step on it each visit. While it's
 * open the camera comes in to `seat`. It returns whether the panel is open.
 *
 * Stepping off while a round is `live` is often a slip, so the round waits for them: the game `say`s its `away` line,
 * and only if they're not back on the pad within `GRACE` seconds (and the round's still going) is it `closed`.
 *
 * `here` says whether the player's where the pad is: on the boat, unless it says otherwise (Tommy's table, down in the
 * Undertow).
 *
 * The panel's a card of the UI kit (uiKit.ts) in its casino skin: Esc shuts it as if the player had stepped off, till
 * they do, or press E where they stand.
 *
 * A game's pad asks first (`ask`, a card with the game's name and a Play button): stepping on it doesn't sit the player
 * down at the table till they press Play (or E). Back on the pad before a round they walked off from is played out,
 * they go straight back to it.
 *
 * A pad with `info` (the Family's, down in the Undertow) has a small "i" on its panel: a tap says what he does, in a
 * few short lines (uiKit.ts `info`), shut again as the panel closes.
 */
export function gamePad(
  { at, icon, panel, height, view, here = () => !level.down, reach = REACH }: { at: XZ & { y?: number }; icon: string; panel: HTMLElement; height: {
    opened(): void; closed(): void; greet(): void; live(): boolean; say(text: string): void; away: string; ask?: HTMLElement;
    info?: { who: string; lines: readonly string[] };
  }; view: Seat; here?: () => boolean; reach?: number },
) {
  const decal2 = decal(1.9, (context, width2, ht) => drawPad({ context, width: width2, height: ht, icon }));
  decal2.mesh.position.set(at.x, (at.y ?? FY) + 0.01, at.z);
  decal2.mesh.visible = false;
  const card = kitPanel(panel, { place: 'card', skin: 'casino' });
  const ask = height.ask ? kitPanel(height.ask, { place: 'card', skin: 'casino' }) : null;
  const about = height.info ? info(panel, `What ${height.info.who} does`, height.info.lines) : null;
  // wait: seconds left for a player who stepped off mid-round (0 when nobody's being waited for); playing: they've
  // pressed Play since they stepped on (always, for a pad that doesn't ask)
  let enabled = false, open = false, greeted = -1, wait = 0, playing = !ask;
  height.ask?.querySelector<HTMLButtonElement>('.k-main')?.addEventListener('click', () => {
    playing = true; height.ask!.hidden = true;
    clack();
  });
  return {
    /** The marking on the deck. */
    mark: decal2.mesh,
    enable() { enabled = true; decal2.mesh.visible = true; },
    upd(dt: number) {
      if (!enabled) return false;
      const on = here() && d2xz(player.g.position, at) < reach * reach;
      if (ask) {
        if (!on) playing = false;
        else if (wait > 0) playing = true;
        const asking = ask.near(on && !playing);
        if (asking !== !height.ask!.hidden) height.ask!.hidden = !asking;
      }
      const near = card.near(on && playing);
      if (near !== open) {
        open = near;
        panel.hidden = !open;
        if (!open) about?.show(false);
        if (open) seated = { ...view, panel };
        else if (seated?.panel === panel) seated = null;
        if (open) {
          const back = wait > 0;
          wait = 0;
          height.opened();
          if (greeted !== visits.n) { greeted = visits.n; height.greet(); }
          else if (back) height.say('Welcome back!');
        } else if (height.live()) { wait = GRACE; height.say(height.away); }
        else height.closed();
      } else if (wait > 0 && (!height.live() || (wait -= dt) <= 0)) { wait = 0; height.closed(); }
      return open;
    },
  };
}

/** The chips for each stage: each earns about ten times as much as the one before, so its chips are ten times bigger. */
export const CHIPS: Record<StageN, number[]> = { 1: [5, 25, 100, 500], 2: [50, 250, 1000, 5000], 3: [500, 2500, 10_000, 50_000] };
const chipLabel = (value2: number) => value2 >= 1000 ? `$${value2 / 1000}k` : `$${value2}`;

/** What's different about a table's stake (Tommy's, down in the cellar): its chips, a limit on the stake besides the
 *  player's cash, and how a chip and the stake are written. */
export interface StakeRules {
  chips(): number[]; limit(): number; chip(value2: number): string; label(value2: number): string;
  /** Whether the chips bigger than the table's limit are taken off it (rather than greyed out). */
  hideOver?: boolean;
}
const BOAT: StakeRules = {
  chips: () => CHIPS[stage.n], limit: () => Infinity, chip: chipLabel, label: value2 => '$' + value2.toLocaleString('en-US'),
};

/** Holding a chip down: how long before it starts going on its own (or Undo clears the stake), how often it goes at
 *  first, and how often at most, as it speeds up. In ms. */
export const HOLD = { wait: 400, first: 180, fastest: 45 };

/** Whether the player has taken a whole stake back by holding Undo yet: till they have, a HOLD tag on Undo says they
 *  can. Kept on the device, as the tutorial's lessons are, so it's gone for good once learnt. */
const HOLD_KEY = 'floe-market-hold-undo';
export const holdTip = { learnt: (() => { try { return localStorage.getItem(HOLD_KEY) === '1'; } catch { return false; } })() };
/** For the demo build, which keeps nothing, and the tests: the tag comes back. */
export function forgetHold() {
  holdTip.learnt = false;
  try { localStorage.removeItem(HOLD_KEY); } catch { /* nothing kept */ }
}

/** What's down: how many of each chip, or all in. */
interface Down { pile: number[]; all: boolean }

/**
 * The stake in a game's panel, made up as at a real table: each tap on a chip puts one more of it down (three $1k chips
 * make $3k), and holding one keeps putting them down, faster and faster, till it's let go or there's no cash for
 * another. Undo takes back the last change (a chip, or All in), and holding it takes the whole stake back at once (a
 * player's idea, report 19); All in puts down everything. What's down is kept as how many of each chip (one of the second, to start with), so it grows
 * with the stage at the stage-up, and it stays down from one round to the next. Changing it calls `picked`; nothing
 * while `busy`.
 */
export class Stakes {
  /** How many of each of the stage's chips are down. */
  pile = [0, 1, 0, 0];
  /** All in: everything the player has, instead of the pile. */
  all = false;
  /** What was down before each change, the last change last: Undo goes back through it (to nothing down, at most). */
  private past: Down[] = [{ pile: [0, 0, 0, 0], all: false }];
  /** The chip (or Undo) the pointer is holding down, and the timer for its next go. */
  private held: HTMLButtonElement | null = null;
  private timer = 0;
  /** The chip (or Undo) the pointer last pressed, whose click is still to come: it went down on the press already. */
  private owed: HTMLButtonElement | null = null;

  private rules: StakeRules;
private picked: () => void;
private busy: () => boolean;
readonly el: HTMLElement;
constructor({ el, busy, picked, rules = BOAT }: { el: HTMLElement; busy: () => boolean; picked: () => void; rules?: StakeRules }) {this.rules = rules;
this.picked = picked;
this.busy = busy;
this.el = el;

    el.addEventListener('pointerdown', event => {
      const second = this.button(event);
      this.owed = null;
      if (!second || second.dataset.stake === 'all' || !usable(second) || busy()) return;
      this.release();
      this.held = this.owed = second;
      try { second.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
      this.press(second);
      this.repeat(second, HOLD.wait, HOLD.first);
    });
    // Undo's key held down, as with a finger (uiKit.ts)
    el.addEventListener('k-hold', event => {
      const second = this.button(event);
      if (second?.dataset.stake === 'undo' && usable(second) && !busy()) this.clear();
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => this.release());
    // a long press shouldn't bring up the browser's menu
    el.addEventListener('contextmenu', event => { if (this.button(event)) event.preventDefault(); });
    // taps from the keyboard (or All in). A chip the pointer pressed has gone down already, so the click that comes
    // with it doesn't count, however late it comes (on an iPhone it can come well after the finger's lifted). A
    // keyboard's click (detail 0) always counts.
    el.addEventListener('click', event => {
      const second = this.button(event);
      if (second && second === this.owed && (event as MouseEvent).detail > 0) { this.owed = null; return; }
      if (second && !busy()) this.press(second);
    });
  }

  private button(event: Event) { return (event.target as HTMLElement).closest<HTMLButtonElement>('[data-stake]'); }

  /** One go of `b`: a chip down, All in, or Undo. */
  private press(second: HTMLButtonElement) {
    const value2 = second.dataset.stake!;
    if (value2 === 'undo') {
      const last = this.past.pop();
      if (!last) return;
      this.pile = last.pile; this.all = last.all;
    } else {
      if (value2 === 'all' && this.all) return;
      this.past.push({ pile: [...this.pile], all: this.all });
      // all in starts from nothing, and so does a chip after all in
      if (value2 === 'all' || this.all) { this.all = value2 === 'all'; this.pile = [0, 0, 0, 0]; }
      if (value2 !== 'all') this.pile[Number(value2)]++;
    }
    this.picked();
  }

  /** Takes the whole stake back: nothing down, and nothing left for Undo to take back. */
  private clear() {
    this.past = []; this.pile = [0, 0, 0, 0]; this.all = false;
    clack();
    if (!holdTip.learnt) {
      holdTip.learnt = true;
      try { localStorage.setItem(HOLD_KEY, '1'); } catch { /* kept for this visit */ }
    }
    this.picked();
  }

  /** Goes again in `wait` ms while `b` is held, a little sooner each time, till it can't; Undo held clears instead. */
  private repeat(second: HTMLButtonElement, wait: number, every: number) {
    this.timer = window.setTimeout(() => {
      if (this.held !== second || !usable(second) || this.busy()) return;
      if (second.dataset.stake === 'undo') { this.clear(); return; }
      this.press(second);
      this.repeat(second, every, Math.max(HOLD.fastest, every * 0.85));
    }, wait);
  }

  /** Lets go of the held chip. */
  private release() {
    clearTimeout(this.timer);
    this.held = null;
  }

  /** The most the stake can be: the player's cash, or the table's limit if that's less. */
  get most() { return Math.min(wallet.money, this.rules.limit()); }
  /** The stake in dollars. */
  get value() { return this.all ? this.most : this.pile.reduce((total, count, i) => total + count * this.rules.chips()[i], 0); }
  /** Whether the stake can be put down now. */
  get ok() { return this.value > 0 && this.value <= this.most; }
  /** The stake to the dollar, never shortened: $10,250 isn't $10.2k when it's made of chips. */
  get label() { return this.rules.label(this.value); }
  /** What the button that puts the stake down can do (uiKit.ts's states): nothing while `busy` or with nothing down,
   *  greyed if it's more than the player has, and nothing if it's over the table's limit. */
  play({ busy }: { busy: boolean }): State {
    if (busy || this.value <= 0) return 'busy';
    if (this.value > wallet.money) return 'broke';
    return this.value > this.rules.limit() ? 'busy' : 'ok';
  }

  /** Labels the chips for the stage, with how many of each are down: greyed, a chip the player hasn't the cash to add
   *  (or All in with no cash at all); faded, any over the table's limit, and all of them while `busy`. */
  refresh(busy: boolean) {
    this.el.querySelectorAll<HTMLButtonElement>('[data-stake]').forEach(second => {
      const value2 = second.dataset.stake!;
      if (value2 === 'all') {
        second.setAttribute('aria-pressed', String(this.all));
        state(second, busy ? 'busy' : wallet.money <= 0 ? 'broke' : this.most <= 0 ? 'busy' : 'ok');
      } else if (value2 === 'undo') {
        const state2: State = busy || !this.past.length ? 'busy' : 'ok';
        state(second, state2);
        // (the HOLD tag, till the player's cleared a stake by holding it once; only while there's something to take back)
        if (!holdTip.learnt && state2 === 'ok') second.dataset.hold = 'Hold'; else delete second.dataset.hold;
      }
      else {
        const amount = this.rules.chips()[Number(value2)], count = this.all ? 0 : this.pile[Number(value2)];
        second.textContent = this.rules.chip(amount);
        if (count) { second.dataset.n = `×${count}`; second.setAttribute('aria-label', `${this.rules.chip(amount)} ×${count}`); }
        else { delete second.dataset.n; second.removeAttribute('aria-label'); }
        second.setAttribute('aria-pressed', String(count > 0));
        const after = (this.all ? 0 : this.value) + amount;
        state(second, busy ? 'busy' : after > wallet.money ? 'broke' : after > this.rules.limit() ? 'busy' : 'ok');
        second.hidden = !!this.rules.hideOver && amount > this.rules.limit();
      }
    });
  }
}

/** The line a game greets you with: how to start, or that you need cash first. */
export const greeting = (start: string) => wallet.money > 0 ? start : 'Come back with some cash to play';

// ---------- speech bubbles ----------
const winner = 256, height = 128, SAY_SECS = 2.2, FADE = 0.25;
/** A white speech bubble with `text` in it, its tail pointing down at the speaker; long lines shrink to fit. */
function drawSay(context: CanvasRenderingContext2D, text: string) {
  context.clearRect(0, 0, winner, height);
  context.fillStyle = '#fff';
  rr({ context, x: 6, y: 6, width: winner - 12, height: height - 34, radius: 34 }); context.fill();
  context.beginPath(); context.moveTo(winner / 2 - 14, height - 30); context.lineTo(winner / 2, height - 6); context.lineTo(winner / 2 + 14, height - 30); context.fill();
  context.font = `800 44px ${FONT}`;
  const factor = Math.min(1, (winner - 44) / Math.max(1, context.measureText(text).width));
  context.save(); context.translate(winner / 2, (height - 28) / 2 + 4); context.scale(factor, factor);
  context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = '#173042';
  context.fillText(text, 0, 0);
  context.restore();
}

const tmp = new Vector3(), up = new Vector3();
/** How near the top of the view a bubble can come (in the camera's -1 to 1). */
const VIEW_TOP = 0.95;
/**
 * Someone (or something) on the boat that says things in a bubble `y` above `on`. Close up, at a table, it's smaller
 * (`near` of its size), and if it would go off the top of the view it comes down, over the speaker, till it's in.
 */
export function speaker(on: Object3D, y: number, near = 0.35) {
  const canvasTex2 = canvasTex(winner, height, () => {});
  const mat = new SpriteMaterial({ map: canvasTex2.tex, depthTest: false, transparent: true, opacity: 0 });
  const sprite2 = new Sprite(mat);
  sprite2.scale.set(1.7, 0.85, 1); sprite2.position.set(0, y, 0); sprite2.renderOrder = 5; sprite2.visible = false;
  on.add(sprite2);
  let left = 0;
  /** How high the top of the bubble is on screen, with it `h` above `on`. */
  const top = (height2: number) => {
    sprite2.position.y = height2;
    return sprite2.getWorldPosition(tmp).addScaledVector(up, sprite2.scale.y / 2).project(camera).y;
  };
  return {
    /** What it's saying now, or '' while it's quiet. */
    text: '',
    say(text: string) {
      this.text = text;
      drawSay(canvasTex2.ctx, text); canvasTex2.tex.needsUpdate = true;
      left = SAY_SECS; sprite2.visible = true;
    },
    upd(dt: number) {
      if (!sprite2.visible) return;
      sprite2.position.y = y;
      // smaller close up, at a table, so it doesn't fill the view
      const distance = sprite2.getWorldPosition(tmp).distanceTo(camera.position) / 12, factor = Math.min(1, Math.max(near, distance));
      sprite2.scale.set(1.7 * factor, 0.85 * factor, 1);
      if (distance < near) {
        // and down into the view, if it's over the top of it
        up.set(0, 1, 0).applyQuaternion(camera.quaternion);
        const at = top(y), lower = top(y - 0.5);
        sprite2.position.y = at > VIEW_TOP && at > lower ? y - 0.5 * Math.min(2, (at - VIEW_TOP) / (at - lower)) : y;
      }
      left -= dt;
      mat.opacity = Math.max(0, Math.min(1, (SAY_SECS - left) / FADE, left / FADE));
      if (left <= 0) { sprite2.visible = false; this.text = ''; }
    },
  };
}

// ---------- the camera at the table ----------
type Seated = Seat & { panel: HTMLElement };
let seated: Seated | null = null, lastSeat: Seated | null = null, seatK = 0, seatD = 3;
/** How much of the screen the controls take (the most they have since sitting down, so the camera doesn't move as
 *  they change), and the screen size that was for. */
let room = 0, roomFor = '';
const out = { k: 0, eye: new Vector3(), at: new Vector3() };
/** Seconds the player has left feeling the champagne (they zigzag as they walk, the camera sways), and a clock for it. */
export const tipsy = { t: 0, clock: 0 };
/** How tipsy, 0 to 1: full until the last second, then wearing off. */
export const tipsyK = () => Math.min(1, tipsy.t);

/** Brings the camera in to `view`, with `panel` as the controls, for something besides a game's pad (the champagne). */
export function takeSeat(view: Seat, panel: HTMLElement) { seated = { ...view, panel }; }
/** Gives the camera back, if `panel`'s still got it. */
export function leaveSeat(panel: HTMLElement) { if (seated?.panel === panel) seated = null; }
/** Whether a game has the camera. */
export const atTable = () => seated !== null;
/**
 * The camera's place at the table, eased in and out: `k` (0 to 1) is how far to move it from where it would be to
 * `eye`, looking at `at`. It sits back as far as it needs to fit the seat's view into the screen above the controls
 * (or beside them, on a phone held sideways), and slides the view so the table is in the middle of that space.
 */
export function tableView(dt: number) {
  // players who'd rather less motion get cut straight to the table and back
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  seatK += ((seated ? 1 : 0) - seatK) * (reduce ? 1 : Math.min(1, dt * 3.5));
  if (seated !== lastSeat && seated) room = 0;
  if (seated) lastSeat = seated;
  out.k = 0;
  tableRoom.on = !!seated;
  if (!lastSeat || seatK < 0.001) return out;
  const seated2 = lastSeat, width2 = viewSize.w, height2 = viewSize.h;
  if (!seated2.panel.hidden) {
    const dOMRect = seated2.panel.getBoundingClientRect(), side = besideView(dOMRect, width2), top = topOfView(height2);
    if (roomFor !== `${width2}x${height2}`) { roomFor = `${width2}x${height2}`; room = 0; }
    room = Math.max(room, side ? width2 - dOMRect.left : height2 - dOMRect.top);
    const fw = Math.max(0.35, side ? (width2 - room) / width2 : 1), fh = Math.max(0.3, (height2 - top - (side ? 0 : room)) / height2);
    const angle = Math.tan(camera.fov * Math.PI / 360);
    seatD = Math.max(1.2, seated2.wide / (2 * angle * camera.aspect * fw), seated2.tall / (2 * angle * fh));
    tableRoom.x = side ? room / 2 : 0;
    tableRoom.y = side ? 0 : Math.max(0, (room - top) / 2);
  }
  out.at.copy(seated2.at);
  out.eye.copy(seated2.from).multiplyScalar(seatD).add(seated2.at);
  out.k = seatK * seatK * (3 - 2 * seatK);
  return out;
}

// ---------- moves ----------
interface Tween { t: number; dur: number; step(factor: number): void; done?: () => void }
let tweens: Tween[] = [];
/** Runs `step` from 0 to 1 over `dur` seconds, then `done`. */
export function tween(dur: number, step: (factor: number) => void, done?: () => void) {
  step(0);
  tweens.push({ t: 0, dur, step, done });
}
export const easeOut = (factor: number) => 1 - Math.pow(1 - factor, 3);
export const easeInOut = (factor: number) => factor < 0.5 ? 4 * factor * factor * factor : 1 - Math.pow(-2 * factor + 2, 3) / 2;
/** Glides `o` to `to` (in its parent's space) with a little hop of `lift` on the way. */
export function slide({ object, to, dur, lift = 0.05, done }: { object: Object3D; to: Vector3; dur: number; lift?: number; done?: () => void }) {
  const from = object.position.clone();
  tween(dur, factor => {
    const entry = easeOut(factor);
    object.position.lerpVectors(from, to, entry);
    object.position.y += Math.sin(Math.PI * entry) * lift;
  }, done);
}
export function updTweens(dt: number) {
  if (!tweens.length) return;
  const now = tweens;
  tweens = [];
  for (const tw of now) {
    tw.t += dt;
    const factor = Math.min(1, tw.t / tw.dur);
    tw.step(factor);
    if (factor < 1) tweens.push(tw); else tw.done?.();
  }
}
/** Finishes every move at once (and any it leads on to): the player walked away. */
export function settleTweens() {
  for (let i = 0; i < 50 && tweens.length; i++) updTweens(1e3);
}

// ---------- chips on the felt ----------
const CHIP_COLORS = [0xC8323F, 0x22874A, 0x1F2A33, 0x6A3FA0];
const CHIP_R = 0.055, CHIP_H = 0.013;
const chipGeo = new CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 20);
const chipMats = new Map<number, MeshLambertMaterial[]>();
/** A chip's look: its colour, with white marks round the edge and a dashed ring on top. */
function chipMat(color: number) {
  let material = chipMats.get(color);
  if (material) return material;
  const css = '#' + color.toString(16).padStart(6, '0');
  const side = canvasTex(64, 8, (context, width2, height2) => {
    context.fillStyle = css; context.fillRect(0, 0, width2, height2);
    context.fillStyle = '#FFF8EC';
    for (let i = 0; i < 6; i++) context.fillRect(i * width2 / 6 + 2, 0, 5, height2);
  });
  const top = canvasTex(64, 64, (context, width2) => {
    context.fillStyle = css; context.fillRect(0, 0, width2, width2);
    context.strokeStyle = '#FFF8EC'; context.lineWidth = 5; context.setLineDash([7, 6]);
    context.beginPath(); context.arc(width2 / 2, width2 / 2, width2 * 0.36, 0, Math.PI * 2); context.stroke();
  });
  const face = new MeshLambertMaterial({ map: top.tex });
  material = [new MeshLambertMaterial({ map: side.tex }), face, face];
  chipMats.set(color, material);
  return material;
}
/** A stack of chips for `amount`, made up as a dealer would: as many of the stage's biggest chip as fit, then the
 *  next, and so on, the biggest at the bottom (up to 12 chips, and at least one). */
export function chipStack(amount: number) {
  const vals = CHIPS[stage.n], kinds: number[] = [];
  let left = amount;
  for (let i = vals.length - 1; i >= 0; i--) {
    while (left >= vals[i] && kinds.length < 12) { kinds.push(i); left -= vals[i]; }
  }
  if (!kinds.length) kinds.push(0);
  return quietly(() => {
    const group = new Group();
    kinds.forEach((i, j) => {
      const mesh2 = mesh({ geo: chipGeo, material: chipMat(CHIP_COLORS[i]), x: (j % 2) * 0.004, y: CHIP_H / 2 + j * CHIP_H, z: 0, cast: true });
      mesh2.rotation.y = j * 0.7;
      group.add(mesh2);
    });
    return group;
  });
}

// ---------- badges ----------
/** A small dark pill with a number in it, floating over the felt: a hand's total. */
export function badge(on: Object3D) {
  const canvasTex2 = canvasTex(128, 64, () => {});
  const material = new SpriteMaterial({ map: canvasTex2.tex, depthTest: false, transparent: true });
  const sprite2 = new Sprite(material);
  sprite2.scale.set(0.2, 0.1, 1); sprite2.renderOrder = 4; sprite2.visible = false;
  on.add(sprite2);
  return {
    sprite: sprite2,
    /** What it shows, or '' while it's hidden. */
    text: '',
    set(text: string, gold = false) {
      sprite2.visible = text !== '';
      if (text === this.text && !gold === !sprite2.userData.gold) return;
      this.text = text; sprite2.userData.gold = gold;
      const ctx2 = canvasTex2.ctx;
      ctx2.clearRect(0, 0, 128, 64);
      ctx2.font = `800 40px ${FONT}`;
      const width2 = Math.min(120, Math.max(56, ctx2.measureText(text).width + 30));
      ctx2.fillStyle = gold ? '#F2C14E' : 'rgba(20,12,16,.82)';
      rr({ context: ctx2, x: 64 - width2 / 2, y: 6, width: width2, height: 52, radius: 26 }); ctx2.fill();
      ctx2.fillStyle = gold ? '#2A0F16' : '#FFF8EC';
      ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle';
      ctx2.fillText(text, 64, 34, 112);
      canvasTex2.tex.needsUpdate = true;
    },
  };
}

// ---------- cheers ----------
const cheerers: (() => void)[] = [];
/** Someone in the salon who reacts when the player wins (casinoSalon.ts). */
export const onCheer = (callback: () => void) => { cheerers.push(callback); };
/** The player won at one of the games: the guests watching cheer. */
export const cheer = () => cheerers.forEach(callback => callback());
