// DOM overlay: cash/rating HUD (what's carried shows in the player's arms), the stage chip, toasts, tile tips,
// floating "+$" text, and the banner and confetti for the stage-up and the end of the tutorial.
import { front } from './front';
import { level, type StageN } from './layout';
import { rating } from './rating';
import { camera, slideView } from './render';
import { kitPanels } from './uiKit';
import { amount, pick, rand, V } from './util';
import { viewSize } from './viewSize';
import { wallet } from './wallet';

const elementById = (id: string) => document.getElementById(id)!;

const cashN = elementById('cashN'), cashEl = elementById('cash'), cashIc = cashEl.querySelector('.ic')!;
const starsN = elementById('starsN'), starsEl = elementById('stars');
let shownMoney = -1, shownStars = '', shownDown: boolean | null = null;

export function hud(dt: number) {
  // down in the cellar, money's Fugu Chips ($1,000 a chip), and there's no rating
  if (shownDown !== level.down) {
    shownDown = level.down;
    cashIc.textContent = level.down ? '🐡' : '$';
    cashEl.classList.toggle('chips', level.down);
    starsEl.hidden = level.down;
    shownMoney = -1;
  }
  if (shownMoney !== wallet.money) {
    shownMoney = wallet.money;
    cashN.textContent = level.down ? amount({ value: Math.floor(wallet.money / 1000) }) : amount({ value: wallet.money });
  }
  const st = rating().toFixed(1);
  if (st !== shownStars) {
    shownStars = st;
    starsN.textContent = st;
  }
  if (wallet.bumpT > 0) { wallet.bumpT -= dt; cashEl.classList.add('bump'); }
  else cashEl.classList.remove('bump');
  if (bits.length) drawConfetti(dt);
}

// ---------- stage ----------
const stageEl = elementById('stage'), stageNum = elementById('stageNum'), stageName = elementById('stageName'), stageBar = elementById('stageBar'), stageCount = elementById('stageCount');
/** What each stage is called, and what its chip says once its upgrades are all built. */
const STAGE_NAMES: Record<StageN, string> = { 1: 'Fish Market', 2: 'Floe Sushi', 3: 'The Dohyo Below' };
/** The stage chip: which stage, and how many of its upgrades are built. */
export function showStage(stageN: StageN, done: number, total: number) {
  stageEl.classList.toggle('s2', stageN === 2);
  stageEl.classList.toggle('s3', stageN === 3);
  stageNum.textContent = String(stageN);
  stageName.textContent = STAGE_NAMES[stageN];
  stageBar.style.width = Math.round(done / total * 100) + '%';
  const finished = stageN === 1 ? 'Floe Sushi ready' : stageN === 3 && !front.boughtOut ? 'Buyout ready' : 'Complete';
  stageCount.textContent = done < total ? `${done}/${total}` : finished;
  stageEl.classList.toggle('ready', done >= total);
}

// The stage chip opens and closes the modifiers under it. They start closed on phone-sized screens (index.html's
// media query), where they'd cover the game, and follow the screen size until the player taps the chip.
const modsEl = elementById('mods'), phone = window.matchMedia?.('(max-width: 720px), (max-height: 500px)');
let modsPicked = false;
function showMods(open: boolean) {
  modsEl.hidden = !open;
  stageEl.setAttribute('aria-expanded', String(open));
}
showMods(!phone?.matches);
// (Safari before 14 has no addEventListener on a media query)
phone?.addEventListener?.('change', () => { if (!modsPicked) showMods(!phone.matches); });
stageEl.addEventListener('click', () => { modsPicked = true; showMods(modsEl.hidden !== false); });

// ---------- keeping the player in sight ----------
// (every panel of the UI kit, uiKit.ts, and those not moved onto it yet: the shop, your look and the gong)
const notKit = [elementById('shop'), elementById('look'), elementById('gong')];
const panels = () => [...notKit, ...kitPanels()];
const slid = { x: 0, y: 0 };
/** How far a casino game slides the view to put its table in the middle of the space its controls leave (casinoKit.ts). */
export const tableRoom = { on: false, x: 0, y: 0 };
/** Whether a casino game's controls are down the right-hand side (a phone held sideways) rather than along the bottom. */
export const besideView = (dOMRect: DOMRect, width2: number) => dOMRect.left + dOMRect.width / 2 > width2 * 0.6;
/** How much of the top of the screen to leave the HUD, over a casino table. */
export const topOfView = (height2: number) => Math.min(document.getElementById('hud')?.getBoundingClientRect().bottom ?? 0, height2 * 0.14);
/** Slides the view so an open panel doesn't cover the player: sideways for a panel down the right-hand side (a phone
 *  held sideways), up for one along the bottom of a short screen; one marked `data-still` (the shop counter's menu)
 *  leaves the player where they are. Eases there and back. While the camera's on something else instead (`away` of the
 *  way: a new upgrade in the spotlight), that goes in the middle of the space the panel leaves, a still one's too. */
export function keepInSight(dt: number, away = 0) {
  const width2 = viewSize.w, height2 = viewSize.h;
  // (a panel that's stepped out of the spotlight's way, the shop's, leaves the whole screen to it)
  const open = panels().find(element => !element.hidden && !element.classList.contains('away') && (!element.dataset.still || away > 0));
  let x = 0, y = 0;
  if (open) {
    const dOMRect = open.getBoundingClientRect(), still = !!open.dataset.still;
    // where on the screen what the camera's on goes: the player just clear of the panel (or, a still panel, where they
    // are), anything else in the middle of the space it leaves
    const to = (player: number, middle: number) => player + (middle - player) * away;
    // a casino game's camera is on its table: that goes in the middle of the screen the controls leave
    if (tableRoom.on && open.classList.contains('casino')) ({ x, y } = tableRoom);
    // down the right-hand side, against its edge (not just a bottom panel centred on a wide screen)
    else if (dOMRect.left > width2 * 0.25 && dOMRect.right > width2 - 60) x = Math.max(0, width2 / 2 - to(still ? width2 / 2 : dOMRect.left - 50, dOMRect.left / 2));
    else y = Math.max(0, height2 / 2 - to(still ? height2 / 2 : dOMRect.top - 70, (topOfView(height2) + dOMRect.top) / 2));
  }
  const factor = Math.min(1, dt * 8);
  slid.x += (x - slid.x) * factor;
  slid.y += (y - slid.y) * factor;
  slideView(slid.x, slid.y);
}

const fadeEl = elementById('fade');
/** Darkens the screen (going up or down the ladder), or lets it come back, `slow`ly for the stage-up. */
export function fade({ on, slow = false }: { on: boolean; slow?: boolean }) {
  fadeEl.classList.toggle('slow', slow);
  fadeEl.classList.toggle('on', on);
}

const bannerEl = elementById('banner');
/** The big centred banner for the stage-up and the end of the tutorial, with a smaller `line` under the title if
 *  there's more to say; `null` hides it. */
export function banner(kicker: string | null, title = '', line = '') {
  if (kicker === null) { bannerEl.classList.remove('on'); return; }
  bannerEl.querySelector('.k')!.textContent = kicker;
  bannerEl.querySelector('.t')!.textContent = title;
  const element = bannerEl.querySelector<HTMLElement>('.s')!;
  element.textContent = line; element.hidden = !line;
  bannerEl.classList.add('on');
}

const confettiEl = elementById('confetti') as HTMLCanvasElement, cctx = confettiEl.getContext('2d')!;
const COLORS = ['#FFC34A', '#FF6B4A', '#49C25B', '#5B8DEF', '#FFFFFF', '#E0392B'];
interface Bit { x: number; y: number; vx: number; vy: number; r: number; c: string; a: number; va: number }
let bits: Bit[] = [];
/** A burst of confetti from the middle of the screen (none for players who'd rather not have motion). */
export function confetti() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const factor = Math.min(window.devicePixelRatio || 1, 2);
  confettiEl.hidden = false;
  const width2 = confettiEl.width = viewSize.w * factor, height2 = confettiEl.height = viewSize.h * factor;
  for (let i = 0; i < 160; i++) {
    bits.push({
      x: width2 / 2 + rand(-width2 * .2, width2 * .2), y: height2 * .45, vx: rand(-1, 1) * width2 * .5, vy: rand(-1.2, -.4) * height2,
      r: rand(4, 9) * factor, c: pick(COLORS), a: rand(0, 6), va: rand(-8, 8),
    });
  }
}
function drawConfetti(dt: number) {
  const width2 = confettiEl.width, height2 = confettiEl.height;
  cctx.clearRect(0, 0, width2, height2);
  for (const bit of bits) {
    bit.vy += height2 * 1.1 * dt; bit.x += bit.vx * dt; bit.y += bit.vy * dt; bit.vx *= 0.99; bit.a += bit.va * dt;
    cctx.save(); cctx.translate(bit.x, bit.y); cctx.rotate(bit.a);
    cctx.fillStyle = bit.c; cctx.fillRect(-bit.r, -bit.r / 2, bit.r * 2, bit.r);
    cctx.restore();
  }
  bits = bits.filter(point => point.y < height2 + 40);
  // Once it's all fallen, the canvas goes away: a full-screen layer over the game costs a phone even when empty.
  if (!bits.length) { confettiEl.width = confettiEl.height = 0; confettiEl.hidden = true; }
}

const toastEl = elementById('toast');
let toastT: ReturnType<typeof setTimeout> | undefined;
/** Messages waiting their turn (with how long each stays up, in ms), and the `key` of the one showing. */
const waiting: { m: string; key?: string; ms: number }[] = [];
let busy = false, showing: string | undefined;
function nextToast() {
  const count = waiting.shift();
  busy = !!count;
  if (!count) return;
  showing = count.key;
  toastEl.textContent = count.m;
  toastEl.classList.add('on');
  holdToast(count.ms);
}
function holdToast(ms = 1700) {
  clearTimeout(toastT);
  toastT = setTimeout(() => { toastEl.classList.remove('on'); toastT = setTimeout(nextToast, 250); }, ms);
}
/**
 * Shows a message for a moment. Messages take turns, so none is missed. One with the same `key` as the message
 * showing or waiting replaces it instead (buying the same kind of upgrade several times in a row). A longer one can
 * stay up for `ms`.
 */
export function toast(message: string, key?: string, ms = 1700) {
  if (key && key === showing && toastEl.classList.contains('on')) { toastEl.textContent = message; holdToast(); return; }
  const same = waiting.find(width2 => (key ? width2.key === key : width2.m === message));
  if (same) { same.m = message; return; }
  waiting.push({ m: message, key, ms });
  if (!busy) nextToast();
}

export interface TipContent { name: string; desc: string }
const tipEl = elementById('tip');
let tipFor: TipContent | null = null;
export function setTip(tipContent: TipContent | null) {
  // (rewritten only when what it says changes: the same tip comes back every frame)
  const same = tipContent === tipFor || (!!tipContent && !!tipFor && tipContent.name === tipFor.name && tipContent.desc === tipFor.desc);
  tipFor = tipContent;
  if (same) return;
  if (tipContent) {
    tipEl.innerHTML = '<b></b><span></span>';
    tipEl.firstChild!.textContent = tipContent.name;
    tipEl.lastChild!.textContent = tipContent.desc;
    tipEl.classList.add('on');
  } else tipEl.classList.remove('on');
}

/** Floating text that rises from a world position. */
export function popText(txt: string, wp: { x: number; y?: number; z: number }, cls?: string) {
  const vector = V(wp.x, (wp.y ?? 0) + 1.2, wp.z).project(camera);
  if (vector.z > 1) return;
  const el = document.createElement('div');
  el.className = cls ? 'pop ' + cls : 'pop';
  el.textContent = txt;
  el.style.left = ((vector.x + 1) / 2 * viewSize.w) + 'px';
  el.style.top = ((1 - vector.y) / 2 * viewSize.h) + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

/** A customer's review rising over their head: stars, or an angry face for a 1★. */
export function popStars(stars: number, wp: { x: number; y?: number; z: number }) {
  popText(stars > 1 ? '★'.repeat(stars) : '😠', { x: wp.x, y: (wp.y ?? 0) + 0.6, z: wp.z }, 'review');
}
