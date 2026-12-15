import { Casino, CHIPS, GRACE, onPad, stepSeat, seatState, type Game } from './ecs/casino';
import { Visits, Losses, Tipsy } from './ecs/progress';
import { gameWorld } from './ecs/session';
// What the casino boat's games share: a pad that opens the game's controls while you stand on it and brings the
// camera in close over the table, the stake chips (buttons, and stacks of them on the felt), little moves for the
// cards, chips and ball, total badges, and the speech bubbles the croupier, the dealer and the slot machine's sign say
// things in.
import {
  CylinderGeometry, Group, MeshLambertMaterial, Sprite, SpriteMaterial, Vector3, type Object3D,
} from 'three';
import { decal, drawPad } from './decals';
import { quietly } from './kit';
import { level, stage } from './layout';
import { playerPosition } from './player';
import { camera, canvasTex, FONT, mesh, rr } from './render';
import type { Moves } from './round';
import { clack } from './sfx';
import { besideView, tableRoom, topOfView } from './ui';
import { info, panel as kitPanel, state, usable, type State } from './uiKit';
import { FY, type XZ } from './util';
import { viewSize } from './viewSize';
import { wallet } from './wallet';

/** How far from a pad's centre the player can stand and still be playing. */
import { TABLE_REACH as REACH } from './ecs/reach';

/** Visits to the boat: it goes up each time the player steps off it, so each game greets them once a visit. */
export const visits = gameWorld().get(Visits)!;

/** What the player is down at the games since they last had a cry in the restroom (casinoRestroom.ts): each round's
 *  stake adds to it and what it pays back takes off it, never below nothing. */
export const losses = gameWorld().get(Losses)!;
/** Counts a round's money into `losses`: each game's table calls it as it applies the round's moves to the wallet. */
export function tally(m: Moves) { losses.down = Math.max(0, losses.down + (m.take ?? 0) - (m.pay ?? 0)); }

/**
 * Where the camera comes in to while a game is open: the point it looks at, the way back from it to the camera, and
 * how wide and tall a view (in metres) it has to fit into the part of the screen the controls leave.
 */
export interface Seat { at: Vector3; from: Vector3; wide: number; tall: number }

/** Seconds a round waits for a player who stepped off its pad mid-play, before it's played out without them. */
export {GRACE};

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
  at: XZ & { y?: number }, icon: string, panel: HTMLElement,
  h: {
    game?: Game; seat?: ReturnType<typeof seatState>; opened(): void; closed?(): void; greet(): void; live?(): boolean; say(text: string): void; away: string; ask?: HTMLElement;
    info?: { who: string; lines: readonly string[] };
  },
  view: Seat, here: () => boolean = () => !level.down, reach = REACH,
) {
  const d = decal(1.9, (c, w, ht) => drawPad(c, w, ht, icon));
  d.mesh.position.set(at.x, (at.y ?? FY) + 0.01, at.z);
  d.mesh.visible = false;
  const card = kitPanel(panel, { place: 'card', skin: 'casino' });
  const ask = h.ask ? kitPanel(h.ask, { place: 'card', skin: 'casino' }) : null;
  const about = h.info ? info(panel, `What ${h.info.who} does`, h.info.lines) : null;
  const casino = gameWorld().get(Casino)!;
  const seat = h.game ? casino[h.game].seat : h.seat ?? seatState();
  if (!h.game) casino.pads.set(panel.id,seat);
  let enabled = false;
  h.ask?.querySelector<HTMLButtonElement>('.k-main')?.addEventListener('click', () => {
    if (!seat.near) return;
    seat.playing = true;
    h.ask!.hidden = true;
    clack();
  });
  return {
    /** The marking on the deck. */
    mark: d.mesh,
    enable() { enabled = true; d.mesh.visible = true; },
    upd(dt: number) {
      if (!enabled) return false;
      // The boat has already stepped all its tables, including any without a view.
      if (!h.game) {
        seat.declined = card.shut;
        stepSeat(seat, here() && onPad(playerPosition,at,reach), h.live?.() ?? false, dt, !!ask);
      }
      if (ask) h.ask!.hidden = !ask.near(seat.near && !seat.playing);
      card.near(seat.near && seat.playing);
      seat.declined = card.shut;
      panel.hidden = !seat.open;
      if (seat.event === 'open' || seat.event === 'back') {
        takeSeat(view,panel);
        h.opened();
        if (seat.greeted !== visits.n) { seat.greeted = visits.n; h.greet(); }
        else if (seat.event === 'back') h.say('Welcome back!');
      } else if (seat.event === 'away' || seat.event === 'closed') {
        about?.show(false);
        leaveSeat(panel);
        if (seat.event === 'away') h.say(h.away);
        else h.closed?.();
      }
      return seat.open;
    },
  };
}

/** The chips for each stage: each earns about ten times as much as the one before, so its chips are ten times bigger. */
export {CHIPS};
const chipLabel = (v: number) => v >= 1000 ? `$${v / 1000}k` : `$${v}`;

/** What's different about a table's stake (Tommy's, down in the cellar): its chips, a limit on the stake besides the
 *  player's cash, and how a chip and the stake are written. */
export interface StakeRules {
  chips(): number[]; limit(): number; chip(v: number): string; label(v: number): string;
  /** Whether the chips bigger than the table's limit are taken off it (rather than greyed out). */
  hideOver?: boolean;
}
const BOAT: StakeRules = {
  chips: () => CHIPS[stage.n], limit: () => Infinity, chip: chipLabel, label: v => '$' + v.toLocaleString('en-US'),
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

  constructor(readonly el: HTMLElement, private busy: () => boolean, private picked: () => void, private rules: StakeRules = BOAT) {
    el.addEventListener('pointerdown', e => {
      const b = this.button(e);
      this.owed = null;
      if (!b || b.dataset.stake === 'all' || !usable(b) || busy()) return;
      this.release();
      this.held = this.owed = b;
      try { b.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      this.press(b);
      this.repeat(b, HOLD.wait, HOLD.first);
    });
    // Undo's key held down, as with a finger (uiKit.ts)
    el.addEventListener('k-hold', e => {
      const b = this.button(e);
      if (b?.dataset.stake === 'undo' && usable(b) && !busy()) this.clear();
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => this.release());
    // a long press shouldn't bring up the browser's menu
    el.addEventListener('contextmenu', e => { if (this.button(e)) e.preventDefault(); });
    // taps from the keyboard (or All in). A chip the pointer pressed has gone down already, so the click that comes
    // with it doesn't count, however late it comes (on an iPhone it can come well after the finger's lifted). A
    // keyboard's click (detail 0) always counts.
    el.addEventListener('click', e => {
      const b = this.button(e);
      if (b && b === this.owed && (e as MouseEvent).detail > 0) { this.owed = null; return; }
      if (b && !busy()) this.press(b);
    });
  }

  private button(e: Event) { return (e.target as HTMLElement).closest<HTMLButtonElement>('[data-stake]'); }

  /** One go of `b`: a chip down, All in, or Undo. */
  private press(b: HTMLButtonElement) {
    const v = b.dataset.stake!;
    if (v === 'undo') {
      const last = this.past.pop();
      if (!last) return;
      this.pile = last.pile; this.all = last.all;
    } else {
      if (v === 'all' && this.all) return;
      this.past.push({ pile: [...this.pile], all: this.all });
      // all in starts from nothing, and so does a chip after all in
      if (v === 'all' || this.all) { this.all = v === 'all'; this.pile = [0, 0, 0, 0]; }
      if (v !== 'all') this.pile[Number(v)]++;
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
  private repeat(b: HTMLButtonElement, wait: number, every: number) {
    this.timer = window.setTimeout(() => {
      if (this.held !== b || !usable(b) || this.busy()) return;
      if (b.dataset.stake === 'undo') { this.clear(); return; }
      this.press(b);
      this.repeat(b, every, Math.max(HOLD.fastest, every * 0.85));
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
  get value() { return this.all ? this.most : this.pile.reduce((s, n, i) => s + n * this.rules.chips()[i], 0); }
  /** Whether the stake can be put down now. */
  get ok() { return this.value > 0 && this.value <= this.most; }
  /** The stake to the dollar, never shortened: $10,250 isn't $10.2k when it's made of chips. */
  get label() { return this.rules.label(this.value); }
  /** What the button that puts the stake down can do (uiKit.ts's states): nothing while `busy` or with nothing down,
   *  greyed if it's more than the player has, and nothing if it's over the table's limit. */
  play(busy: boolean): State {
    if (busy || this.value <= 0) return 'busy';
    if (this.value > wallet.money) return 'broke';
    return this.value > this.rules.limit() ? 'busy' : 'ok';
  }

  /** Labels the chips for the stage, with how many of each are down: greyed, a chip the player hasn't the cash to add
   *  (or All in with no cash at all); faded, any over the table's limit, and all of them while `busy`. */
  refresh(busy: boolean) {
    this.el.querySelectorAll<HTMLButtonElement>('[data-stake]').forEach(b => {
      const v = b.dataset.stake!;
      if (v === 'all') {
        b.setAttribute('aria-pressed', String(this.all));
        state(b, busy ? 'busy' : wallet.money <= 0 ? 'broke' : this.most <= 0 ? 'busy' : 'ok');
      } else if (v === 'undo') {
        const s: State = busy || !this.past.length ? 'busy' : 'ok';
        state(b, s);
        // (the HOLD tag, till the player's cleared a stake by holding it once; only while there's something to take back)
        if (!holdTip.learnt && s === 'ok') b.dataset.hold = 'Hold'; else delete b.dataset.hold;
      }
      else {
        const amount = this.rules.chips()[Number(v)], n = this.all ? 0 : this.pile[Number(v)];
        b.textContent = this.rules.chip(amount);
        if (n) { b.dataset.n = `×${n}`; b.setAttribute('aria-label', `${this.rules.chip(amount)} ×${n}`); }
        else { delete b.dataset.n; b.removeAttribute('aria-label'); }
        b.setAttribute('aria-pressed', String(n > 0));
        const after = (this.all ? 0 : this.value) + amount;
        state(b, busy ? 'busy' : after > wallet.money ? 'broke' : after > this.rules.limit() ? 'busy' : 'ok');
        b.hidden = !!this.rules.hideOver && amount > this.rules.limit();
      }
    });
  }
}

/** The line a game greets you with: how to start, or that you need cash first. */
export const greeting = (start: string) => wallet.money > 0 ? start : 'Come back with some cash to play';

// ---------- speech bubbles ----------
const W = 256, H = 128, SAY_SECS = 2.2, FADE = 0.25;
/** A white speech bubble with `text` in it, its tail pointing down at the speaker; long lines shrink to fit. */
function drawSay(c: CanvasRenderingContext2D, text: string) {
  c.clearRect(0, 0, W, H);
  c.fillStyle = '#fff';
  rr(c, 6, 6, W - 12, H - 34, 34); c.fill();
  c.beginPath(); c.moveTo(W / 2 - 14, H - 30); c.lineTo(W / 2, H - 6); c.lineTo(W / 2 + 14, H - 30); c.fill();
  c.font = `800 44px ${FONT}`;
  const k = Math.min(1, (W - 44) / Math.max(1, c.measureText(text).width));
  c.save(); c.translate(W / 2, (H - 28) / 2 + 4); c.scale(k, k);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#173042';
  c.fillText(text, 0, 0);
  c.restore();
}

const tmp = new Vector3(), up = new Vector3();
/** How near the top of the view a bubble can come (in the camera's -1 to 1). */
const VIEW_TOP = 0.95;
/**
 * Someone (or something) on the boat that says things in a bubble `y` above `on`. Close up, at a table, it's smaller
 * (`near` of its size), and if it would go off the top of the view it comes down, over the speaker, till it's in.
 */
export function speaker(on: Object3D, y: number, near = 0.35) {
  const t = canvasTex(W, H, () => {});
  const mat = new SpriteMaterial({ map: t.tex, depthTest: false, transparent: true, opacity: 0 });
  const s = new Sprite(mat);
  s.scale.set(1.7, 0.85, 1); s.position.set(0, y, 0); s.renderOrder = 5; s.visible = false;
  on.add(s);
  let left = 0;
  /** How high the top of the bubble is on screen, with it `h` above `on`. */
  const top = (h: number) => {
    s.position.y = h;
    return s.getWorldPosition(tmp).addScaledVector(up, s.scale.y / 2).project(camera).y;
  };
  return {
    /** What it's saying now, or '' while it's quiet. */
    text: '',
    say(text: string) {
      this.text = text;
      drawSay(t.ctx, text); t.tex.needsUpdate = true;
      left = SAY_SECS; s.visible = true;
    },
    upd(dt: number) {
      if (!s.visible) return;
      s.position.y = y;
      // smaller close up, at a table, so it doesn't fill the view
      const d = s.getWorldPosition(tmp).distanceTo(camera.position) / 12, k = Math.min(1, Math.max(near, d));
      s.scale.set(1.7 * k, 0.85 * k, 1);
      if (d < near) {
        // and down into the view, if it's over the top of it
        up.set(0, 1, 0).applyQuaternion(camera.quaternion);
        const at = top(y), lower = top(y - 0.5);
        s.position.y = at > VIEW_TOP && at > lower ? y - 0.5 * Math.min(2, (at - VIEW_TOP) / (at - lower)) : y;
      }
      left -= dt;
      mat.opacity = Math.max(0, Math.min(1, (SAY_SECS - left) / FADE, left / FADE));
      if (left <= 0) { s.visible = false; this.text = ''; }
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
export const tipsy = gameWorld().get(Tipsy)!;
/** How tipsy, 0 to 1: full until the last second, then wearing off. */
export const tipsyK = () => Math.min(1, tipsy.t);

/** Brings the camera in to `view`, with `panel` as the controls, for something besides a game's pad (the champagne). */
export function takeSeat(view: Seat, panel: HTMLElement) { gameWorld().get(Casino)!.seat=panel.id||"table"; seated = { ...view, panel }; }
/** Gives the camera back, if `panel`'s still got it. */
export function leaveSeat(panel: HTMLElement) { if (seated?.panel === panel){gameWorld().get(Casino)!.seat=""; seated = null;} }
/** Whether a game has the camera. */
export const atTable = () => !!gameWorld().get(Casino)!.seat;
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
  const s = lastSeat, w = viewSize.w, h = viewSize.h;
  if (!s.panel.hidden) {
    const r = s.panel.getBoundingClientRect(), side = besideView(r, w), top = topOfView(h);
    if (roomFor !== `${w}x${h}`) { roomFor = `${w}x${h}`; room = 0; }
    room = Math.max(room, side ? w - r.left : h - r.top);
    const fw = Math.max(0.35, side ? (w - room) / w : 1), fh = Math.max(0.3, (h - top - (side ? 0 : room)) / h);
    const t = Math.tan(camera.fov * Math.PI / 360);
    seatD = Math.max(1.2, s.wide / (2 * t * camera.aspect * fw), s.tall / (2 * t * fh));
    tableRoom.x = side ? room / 2 : 0;
    tableRoom.y = side ? 0 : Math.max(0, (room - top) / 2);
  }
  out.at.copy(s.at);
  out.eye.copy(s.from).multiplyScalar(seatD).add(s.at);
  out.k = seatK * seatK * (3 - 2 * seatK);
  return out;
}

// ---------- moves ----------
interface Tween { t: number; dur: number; step(k: number): void; done?: () => void }
let tweens: Tween[] = [];
/** Runs `step` from 0 to 1 over `dur` seconds, then `done`. */
export function tween(dur: number, step: (k: number) => void, done?: () => void) {
  step(0);
  tweens.push({ t: 0, dur, step, done });
}
export const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
export const easeInOut = (k: number) => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
/** Glides `o` to `to` (in its parent's space) with a little hop of `lift` on the way. */
export function slide(o: Object3D, to: Vector3, dur: number, lift = 0.05, done?: () => void) {
  const from = o.position.clone();
  tween(dur, k => {
    const e = easeOut(k);
    o.position.lerpVectors(from, to, e);
    o.position.y += Math.sin(Math.PI * e) * lift;
  }, done);
}
export function updTweens(dt: number) {
  if (!tweens.length) return;
  const now = tweens;
  tweens = [];
  for (const tw of now) {
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.step(k);
    if (k < 1) tweens.push(tw); else tw.done?.();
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
  let m = chipMats.get(color);
  if (m) return m;
  const css = '#' + color.toString(16).padStart(6, '0');
  const side = canvasTex(64, 8, (c, w, h) => {
    c.fillStyle = css; c.fillRect(0, 0, w, h);
    c.fillStyle = '#FFF8EC';
    for (let i = 0; i < 6; i++) c.fillRect(i * w / 6 + 2, 0, 5, h);
  });
  const top = canvasTex(64, 64, (c, w) => {
    c.fillStyle = css; c.fillRect(0, 0, w, w);
    c.strokeStyle = '#FFF8EC'; c.lineWidth = 5; c.setLineDash([7, 6]);
    c.beginPath(); c.arc(w / 2, w / 2, w * 0.36, 0, Math.PI * 2); c.stroke();
  });
  const face = new MeshLambertMaterial({ map: top.tex });
  m = [new MeshLambertMaterial({ map: side.tex }), face, face];
  chipMats.set(color, m);
  return m;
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
    const g = new Group();
    kinds.forEach((i, j) => {
      const c = mesh(chipGeo, chipMat(CHIP_COLORS[i]), (j % 2) * 0.004, CHIP_H / 2 + j * CHIP_H, 0, true);
      c.rotation.y = j * 0.7;
      g.add(c);
    });
    return g;
  });
}

// ---------- badges ----------
/** A small dark pill with a number in it, floating over the felt: a hand's total. */
export function badge(on: Object3D) {
  const t = canvasTex(128, 64, () => {});
  const m = new SpriteMaterial({ map: t.tex, depthTest: false, transparent: true });
  const s = new Sprite(m);
  s.scale.set(0.2, 0.1, 1); s.renderOrder = 4; s.visible = false;
  on.add(s);
  return {
    sprite: s,
    /** What it shows, or '' while it's hidden. */
    text: '',
    set(text: string, gold = false) {
      s.visible = text !== '';
      if (text === this.text && !gold === !s.userData.gold) return;
      this.text = text; s.userData.gold = gold;
      const c = t.ctx;
      c.clearRect(0, 0, 128, 64);
      c.font = `800 40px ${FONT}`;
      const w = Math.min(120, Math.max(56, c.measureText(text).width + 30));
      c.fillStyle = gold ? '#F2C14E' : 'rgba(20,12,16,.82)';
      rr(c, 64 - w / 2, 6, w, 52, 26); c.fill();
      c.fillStyle = gold ? '#2A0F16' : '#FFF8EC';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, 64, 34, 112);
      t.tex.needsUpdate = true;
    },
  };
}

// ---------- cheers ----------
const cheerers: (() => void)[] = [];
/** Someone in the salon who reacts when the player wins (casinoSalon.ts). */
export const onCheer = (f: () => void) => { cheerers.push(f); };
/** The player won at one of the games: the guests watching cheer. */
export const cheer = () => cheerers.forEach(f => f());
