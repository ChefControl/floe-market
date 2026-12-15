import {moveMoney,finishSpin,SPIN_SECONDS,dueAt} from './ecs/casino';
import { casinoSession as owner } from './casinoSession';
import { trait } from './vendor/koota/index';
// The casino boat's slot machines: a bank of three along the back of the deck, the middle one yours to play. Standing
// on its pad brings the camera in on its front and opens the controls: pick a stake and pull. The lever goes down,
// and the reels on the machine's screen spin and stop left to right; what pays is printed on the cabinet under them.
// Walking off mid-spin, the reels spin on and pay as usual.
import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { every } from './audio';
import { cheer, gamePad, greeting, speaker, Stakes } from './casinoKit';
import { GAMES, pushOutOfBox } from './layout';
import { bake, bakePainted, canvasTex, EMOJI, FONT, G, mesh, painted, rr, scene, type Part } from './render';
import { clack, jackpot, lose, reelStop, win } from './sfx';
import type { Moves } from './round';
import { lineMultiplier, REEL, resultLine, startRound, THREE, TWO_CHERRIES, type SlotsRound } from './slots';
import { popText } from './ui';
import { state } from './uiKit';
import { money, V, type XZ } from './util';
import { wallet } from './wallet';
import { scoreBet } from './worstBet';

const AT = GAMES.slots;
/** The middle machine; the other two stand either side of it. */
export const BANK = { x: AT.x, z: AT.z - 2.25, gap: 0.85 };
/** Seconds until each reel stops. */
const STOP = [1.0, 1.4, SPIN_SECONDS.slots];
const N = REEL.length;
const mod = (x: number, m: number) => ((x % m) + m) % m;

// ---------- the reels ----------
const W = 270, H = 180, CELL = 60, REEL_W = 80, GAP = 15;
/** The reels' canvas size, for other machines' screens (the salon's, casinoSalon.ts). */
export const REELS_PX = { w: W, h: H };

/** Three reels at positions `pos` (in symbols down the strip), with the pay line across the middle. */
export function drawReels(c: CanvasRenderingContext2D, pos: readonly number[], lit = false) {
  c.fillStyle = '#5A1420'; c.fillRect(0, 0, W, H);
  pos.forEach((p, r) => {
    const x = GAP / 2 + r * (REEL_W + 5) + 5;
    c.save();
    rr(c, x, 4, REEL_W, H - 8, 10); c.fillStyle = '#FFF8EC'; c.fill(); c.clip();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // symbol i sits (p - i) cells below the middle: as p grows, the strip runs down
    for (let i = Math.floor(p) - 2; i <= Math.floor(p) + 2; i++) {
      const y = H / 2 + (p - i) * CELL, s = REEL[mod(i, N)];
      if (s === '7') { c.font = `800 46px ${FONT}`; c.fillStyle = '#D8394B'; }
      else { c.font = `38px ${EMOJI}`; c.fillStyle = '#000'; }
      c.fillText(s, x + REEL_W / 2, y + 2);
    }
    // shading top and bottom, so the reels look round
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(40,10,15,.55)'); g.addColorStop(0.3, 'rgba(40,10,15,0)');
    g.addColorStop(0.7, 'rgba(40,10,15,0)'); g.addColorStop(1, 'rgba(40,10,15,.55)');
    c.fillStyle = g; c.fillRect(x, 0, REEL_W, H);
    c.restore();
  });
  c.fillStyle = lit ? '#F2C14E' : 'rgba(255,107,74,.85)';
  c.fillRect(0, H / 2 - 2, W, 4);
  for (const [x, d] of [[0, 1], [W, -1]]) {
    c.beginPath(); c.moveTo(x, H / 2 - 10); c.lineTo(x + d * 10, H / 2); c.lineTo(x, H / 2 + 10); c.closePath(); c.fill();
  }
}

// ---------- 3D machines ----------
/** A cabinet with `screen` on its front, a lit sign on top and a lever on its right, standing on the floor facing +z.
 *  Returns it and its lever. */
export function slotCabinet(screen: MeshBasicMaterial) {
  const g = new Group();
  g.add(mesh(new BoxGeometry(0.72, 0.5, 0.6), 0x3A1A22, 0, 0.25, 0, true));
  g.add(mesh(new BoxGeometry(0.7, 0.95, 0.55), 0xC0392B, 0, 0.97, 0, true));
  g.add(mesh(new BoxGeometry(0.6, 0.08, 0.2), 0xE3B23C, 0, 0.62, 0.32, true));
  const scr = new Mesh(new PlaneGeometry(0.54, 0.36), screen);
  scr.position.set(0, 1.08, 0.28); g.add(scr);
  g.add(mesh(new BoxGeometry(0.74, 0.3, 0.5), 0xE3B23C, 0, 1.6, 0, true));
  const sign = new Mesh(new PlaneGeometry(0.66, 0.24), new MeshBasicMaterial({ map: SIGN.tex }));
  sign.position.set(0, 1.6, 0.255); g.add(sign);
  const pays = new Mesh(new PlaneGeometry(0.6, 0.22), new MeshBasicMaterial({ map: PAYS.tex }));
  pays.position.set(0, 0.77, 0.278); g.add(pays);
  g.add(mesh(new CylinderGeometry(0.06, 0.06, 0.1, 10), 0x8A949C, 0.39, 1.0, 0, true).rotateZ(Math.PI / 2));
  const lever = new Group(); lever.position.set(0.44, 1.0, 0); g.add(lever);
  lever.add(mesh(new CylinderGeometry(0.022, 0.022, 0.42, 8), 0xB9C2C9, 0, 0.21, 0, true));
  const knob = mesh(G.sphere, 0xD8394B, 0, 0.44, 0, true); knob.scale.setScalar(0.06); lever.add(knob);
  return { g, lever };
}
/**
 * A row of cabinets like `slotCabinet` at `xs` along x, standing on the floor facing +z, one screen each: drawn in a
 * handful of meshes (the bodies baked into one, the signs into another...), however many there are. Returns the row and
 * each machine's lever.
 */
export function slotRow(xs: number[], screens: MeshBasicMaterial[]) {
  const g = new Group(), body: (Part & { c: number })[] = [], signs: Part[] = [], pays: Part[] = [];
  const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
  const shapes = { base: box(0.72, 0.5, 0.6), cab: box(0.7, 0.95, 0.55), ledge: box(0.6, 0.08, 0.2), top: box(0.74, 0.3, 0.5), hub: new CylinderGeometry(0.06, 0.06, 0.1, 10) };
  const levers = xs.map((x, i) => {
    body.push({ geo: shapes.base, at: [x, 0.25, 0], c: 0x3A1A22 }, { geo: shapes.cab, at: [x, 0.97, 0], c: 0xC0392B },
      { geo: shapes.ledge, at: [x, 0.62, 0.32], c: 0xE3B23C }, { geo: shapes.top, at: [x, 1.6, 0], c: 0xE3B23C },
      { geo: shapes.hub, at: [x + 0.39, 1.0, 0], rot: [0, 0, Math.PI / 2], c: 0x8A949C });
    signs.push({ geo: SIGN_PLANE, at: [x, 1.6, 0.255] });
    pays.push({ geo: PAYS_PLANE, at: [x, 0.77, 0.278] });
    const scr = new Mesh(new PlaneGeometry(0.54, 0.36), screens[i]);
    scr.position.set(x, 1.08, 0.28); g.add(scr);
    const lever = new Group(); lever.position.set(x + 0.44, 1.0, 0); g.add(lever);
    lever.add(mesh(bakePainted([{ geo: LEVER_ROD, at: [0, 0.21, 0], c: 0xB9C2C9 }, { geo: G.sphere, at: [0, 0.44, 0], scale: [0.06, 0.06, 0.06], c: 0xD8394B }]), painted, 0, 0, 0, true));
    return lever;
  });
  g.add(mesh(bakePainted(body), painted, 0, 0, 0, true));
  g.add(new Mesh(bake(signs), new MeshBasicMaterial({ map: SIGN.tex })), new Mesh(bake(pays), new MeshBasicMaterial({ map: PAYS.tex })));
  return { g, levers };
}
const SIGN_PLANE = new PlaneGeometry(0.66, 0.24), PAYS_PLANE = new PlaneGeometry(0.6, 0.22), LEVER_ROD = new CylinderGeometry(0.022, 0.022, 0.42, 8);

const SIGN = canvasTex(256, 96, (c, w, h) => {
  c.fillStyle = '#2A0F16'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#FFD24A';
  for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(8 + i * 16, 7, 4, 0, Math.PI * 2); c.arc(8 + i * 16, h - 7, 4, 0, Math.PI * 2); c.fill(); }
  c.font = `800 58px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FF6B4A';
  c.fillText('7 7 7', w / 2, h / 2 + 4);
});

/** What pays, from the rules, for the glass under the reels. */
const PAYTABLE = [...Object.entries(THREE).map(([s, m]) => [[s, s, s], m] as const), [['🍒', '🍒'], TWO_CHERRIES] as const];
const PAYS = canvasTex(330, 120, (c, w, h) => {
  c.fillStyle = '#2A0F16'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#E3B23C'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
  c.textBaseline = 'middle';
  PAYTABLE.forEach(([syms, m], i) => {
    const x = 12 + (i % 3) * 106, y = 22 + Math.floor(i / 3) * 38;
    c.font = `17px ${EMOJI}`; c.textAlign = 'left'; c.fillStyle = '#fff';
    c.fillText(syms.join(''), x, y + 2);
    c.font = `800 18px ${FONT}`; c.fillStyle = '#F2C14E'; c.textAlign = 'right';
    c.fillText(`×${m}`, x + 98, y + 2);
  });
});

function buildBank() {
  const live = new CanvasTexture(reels.canvas);
  const side = (pos: number[]) => new MeshBasicMaterial({ map: canvasTex(W, H, c => drawReels(c, pos)).tex });
  const at = (c: ReturnType<typeof slotCabinet>, x: number) => { c.g.position.set(x, AT.y, BANK.z); return c; };
  const mid = at(slotCabinet(new MeshBasicMaterial({ map: live })), BANK.x);
  const g = new Group();
  g.add(at(slotCabinet(side([3, 9, 15])), BANK.x - BANK.gap).g, mid.g, at(slotCabinet(side([11, 1, 6])), BANK.x + BANK.gap).g);
  // the middle machine's sign calls out a jackpot or three of a kind
  return { g, lever: mid.lever, live, sign: speaker(mid.g, 2.2) };
}

// ---------- state ----------
let bank: ReturnType<typeof buildBank> | null = null;
let pos = [0, 7, 13];
interface Spin { t: number; from: number[]; to: number[]; round: SlotsRound; stopped: number }
export const SlotsState = trait(() => ({ spin: null as Spin | null, owed: 0, played: false }));
owner.world.add(SlotsState);
const tableState = owner.world.get(SlotsState)!;
/** What the round in play owes, as counted in the wallet's in-flight cash. */

/** The symbols last under the middle of each reel, for the clacks as they go round. */
let lastSym = [0, 0, 0];

// ---------- panel ----------
const $ = (id: string) => document.getElementById(id)!;
const panel = $('slots'), msg = $('slotsMsg');
const pullBtn = $('pull') as HTMLButtonElement;
const reels = canvasTex(W, H, () => {});
const stakes = new Stakes(panel.querySelector<HTMLElement>('.stakes')!, () => !!tableState.spin, () => refresh());

// what pays, for screen readers (it's on the machine's glass)
$('pays').replaceChildren(...PAYTABLE
  .map(([syms, m]) => {
    const el = document.createElement('span');
    el.textContent = `${syms.join('')} ×${m}`;
    return el;
  }));

function redraw(lit = false) {
  drawReels(reels.ctx, pos, lit);
  if (bank) bank.live.needsUpdate = true;
}

function refresh() {
  stakes.refresh(!!tableState.spin);
  state(pullBtn, stakes.play(!!tableState.spin));
  pullBtn.textContent = tableState.spin ? 'Spinning…' : `Pull · ${stakes.label}`;
}

/** Applies the money a round moves to the wallet. What it owes is in flight, so a save mid-spin keeps a win. */
function apply(m: Moves) {if(owner.active)moveMoney(owner.world,tableState,m);}

function startSpin() {
  if(!owner.active)return;
  if (tableState.spin) return;
  const started = startRound(stakes.value, wallet.money, owner.random);
  if (!started) return;
  const { round } = started;
  apply(started.moves);
  const from = pos.map(Math.round);
  tableState.spin = { t: 0, from, to: from.map((f, i) => f + (3 + i) * N + mod(round.stops[i] - f, N)), round, stopped: 0 };
  tableState.played = true;
  msg.textContent = 'Round and round…';
  refresh();
}
pullBtn.addEventListener('click', startSpin);

/** Whether the player has pulled yet: until then the panel greets them. */


function settle(dt=Infinity) {
  if(!owner.active)return;
  const s=finishSpin(owner.world,tableState,'slots',dt);
  if(!s||!bank)return;
  pos = [...s.to];
  const { line: syms, win: won } = s.round;

  scoreBet('slots', s.round.stake, won);
  if (won > 0) {
    popText('+' + money(won), { x: BANK.x, y: AT.y + 1.9, z: BANK.z });
    if (lineMultiplier(syms) === THREE['7']) jackpot(); else win();
    cheer();
    if (syms.every(x => x === syms[0])) bank!.sign.say(syms[0] === '7' ? 'JACKPOT!' : `${syms.join('')}!`);
  } else lose();
  msg.textContent = resultLine(s.round);
  redraw(won > 0);
  refresh();
}

const pad = gamePad(AT, '🎰', panel, {
  opened() {
    if (!tableState.played) msg.textContent = greeting('Pick a stake and pull');
    redraw();
    refresh();
  },
  closed() { if (tableState.spin) settle(); },
  greet() {},
  live: () => !!tableState.spin,
  say: text => bank!.sign.say(text),
  away: 'Still spinning!',
  ask: $('slotsAsk'),
}, {
  at: V(BANK.x + 0.08, AT.y + 1.1, BANK.z + 0.3), from: V(0, 0.4, 1).normalize(), wide: 1.0, tall: 1.35,
});

/** The 'slots' unlock: puts the bank of machines on the boat. Returns it for the pop-in. */
export function enableSlots() {
  bank = buildBank();
  scene.add(bank.g);
  redraw();
  pad.enable();
  return bank.g;
}

/** What the machine's sign is calling out, for tests. */
export const signSays = () => bank?.sign.text ?? '';

/** Keeps the player out of the machines. */
export function collideSlots(p: XZ) {
  if (bank) pushOutOfBox(p, BANK.x, BANK.z, BANK.gap + 0.37 + 0.3, 0.3 + 0.3);
}

export function updSlots(dt: number) {
  if(!owner.active)return;
  if(!bank){settle(dt);return;}
  pad.upd(dt);
  bank.sign.upd(dt);
  const s = tableState.spin;
  if (!s) return;
  const elapsed=s.t+dt;
  // the lever goes down and comes back up
  bank.lever.rotation.x = Math.sin(Math.min(1, elapsed / 0.4) * Math.PI) * 1.1;
  pos = s.from.map((f, i) => {
    const k = Math.min(1, elapsed / STOP[i]);
    return f + (s.to[i] - f) * (1 - Math.pow(1 - k, 3));
  });
  const syms = pos.map(Math.floor);
  if (syms.some((v, i) => v !== lastSym[i]) && every('reel', 0.05)) clack();
  lastSym = syms;
  while (s.stopped < 3 && dueAt(elapsed, STOP[s.stopped])) { s.stopped++; reelStop(); }
  settle(dt); if(tableState.spin) redraw();
}
