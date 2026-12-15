// Meeting the Family (stage 3, the Undertow). The first time the player steps up to each of them, Slick Eddie at his
// booth, Hammerhead Harry at his desk or Three-Card Tommy at his card table, he introduces himself, staged as Mr. Fugu
// is at his desk (southDoor.ts): the cellar holds still, the camera eases in on him over the table and creeps closer
// as he talks, and his lines come one at a time in a speech bubble with his name on it, a tap (or Space) for the next,
// in blips of his own voice. Then his panel opens as it always does. Once a game (F.den.met, saved): never again. A
// save from before this counts a vendor met when it shows he's been used (fight.ts's fightFrom).
import { between, tone } from './audio';
import { CY } from './cellar';
import { type Booth, BOOTH_PADS, BOOTHS } from './cellarPlan';
import { currentFight } from './fight';
import { family } from './family';
import { cardUp } from './gong';
import { found, level } from './layout';
import { player } from './player';
import { camera, cameraScale } from './render';
import { requestSave } from './deviceSave';
import { staging } from './stageView';
import { wayPlaying } from './southDoor';
import { d2xz, V } from './util';
import { viewSize } from './viewSize';

/** What each says, a line at a time (a few words each: his panel has the numbers). */
export const INTRO: Record<Booth, string[]> = {
  eddie: [
    "Well, well. Fugu's new chef.",
    'Slick Eddie. I fix boss fights.',
    'Pay me, and his fans stay home.',
    'Bigger fix, bigger chance we get caught.',
    "Sit. Let's talk business.",
  ],
  harry: [
    'Close the door, kid. Sit.',
    "Hammerhead Harry. Samehada's my nephew.",
    'Short on chips? I lend.',
    'You pay back a quarter more.',
    "I take 30% of sales till it's paid.",
  ],
  tommy: [
    'Hey, new face! Step right up.',
    'Three-Card Tommy. Find the queen.',
    'I shuffle. You point. Simple.',
    'Find her, I pay half again.',
    'Three rounds a fight. Ready?',
  ],
};
const NAME: Record<Booth, string> = { eddie: 'Slick Eddie', harry: 'Hammerhead Harry', tommy: 'Three-Card Tommy' };
/** How high his face is (each sits: Eddie in his booth, Harry behind his desk, Tommy on his stool), how far over it
 *  his bubble goes, and how high the camera's held (low enough to see under Tommy's cap). */
const FACE: Record<Booth, number> = { eddie: 1.35, harry: 1.15, tommy: 1.3 };
const CAM_Y: Record<Booth, number> = { eddie: 2.15, harry: 2.1, tommy: 1.6 };
const OVER = 0.45;

// ---------- their voices ----------
/** A syllable and the end of a sentence, in each one's own voice: Eddie's smooth and quick, a little higher than Mr.
 *  Fugu's mumble; Harry's low and gravelly, slower; Tommy's bright and fast. On the scene's bus, heard while the world's
 *  hushed. */
const VOICE: Record<Booth, { syl: () => void; stop: () => void; letter: number }> = {
  eddie: {
    syl: () => tone({ f: between(150, 185), d: 0.07, type: 'triangle', a: 0.008, v: 0.32, bus: 'cue' }),
    stop: () => tone({ f: between(122, 132), f2: 110, d: 0.16, type: 'triangle', a: 0.008, v: 0.32, bus: 'cue' }),
    letter: 0.04,
  },
  harry: {
    syl: () => tone({ f: between(74, 92), d: 0.1, type: 'sawtooth', lp: 520, a: 0.01, v: 0.3, bus: 'cue' }),
    stop: () => tone({ f: between(62, 67), f2: 56, d: 0.22, type: 'sawtooth', lp: 480, a: 0.01, v: 0.3, bus: 'cue' }),
    letter: 0.052,
  },
  tommy: {
    syl: () => tone({ f: between(200, 245), d: 0.05, type: 'square', lp: 1500, a: 0.006, v: 0.2, bus: 'cue' }),
    stop: () => tone({ f: between(168, 178), f2: 150, d: 0.12, type: 'square', lp: 1400, a: 0.006, v: 0.2, bus: 'cue' }),
    letter: 0.036,
  },
};

// ---------- the state ----------
/** Whether he's been met (and so his table's open). */
export const met = (booth: Booth) => currentFight().den.met[booth];
/** The meeting under way: whose, seconds into it, and the line being said (a letter at a time) and which. */
let scene: { k: Booth; t: number; line: number; text: string; n: number; wait: number } | null = null;
/** True while one's on: the cellar holds still (ring.ts), and the world's sounds go quiet (game.ts). */
export const meetPlaying = () => !!scene;
/** Whose he is talking, for his head bobbing (undertow.ts). */
export const meetTalking = (booth: Booth) => !!scene && scene.k === booth && scene.line >= 0 && scene.n < scene.text.length;
/** What's going on, for tests. */
export const meetState = () => ({ who: scene?.k ?? null, says: scene && scene.line >= 0 ? scene.text : '', line: scene?.line ?? -1 });
/** The camera's view of the meeting, blended in by `k` (main.ts), and how far it's crept in. */
export const meetCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0) };
/** Whose shot the camera's on, kept as it eases back to the player after. */
let shotOf: Booth = 'eddie', creep = 0;

// ---------- the page ----------
const elementById = (id: string) => document.getElementById(id)!;
const root = elementById('meet'), sayEl = elementById('meetSay'), whoEl = elementById('meetWho'), lineEl = elementById('meetLine'), liveEl = elementById('meetLive');

function begin(booth: Booth) {
  scene = { k: booth, t: 0, line: -1, text: '', n: 0, wait: 0 };
  shotOf = booth; creep = 0;
  player.held = true; player.moving = false;
  // (facing him)
  const point = BOOTHS[booth], position2 = player.g.position;
  player.h = Math.atan2(point.x - position2.x, point.z - position2.z); player.g.rotation.y = player.h;
  whoEl.textContent = NAME[booth];
  root.hidden = false;
  document.body.classList.add('meet');
}
function sayLine(i: number) {
  const scale = scene!;
  scale.line = i; scale.text = INTRO[scale.k][i]; scale.n = 0; scale.wait = 0.15;
  lineEl.textContent = ''; lineEl.dataset.rest = scale.text;
  sayEl.classList.add('on'); sayEl.classList.remove('done');
  liveEl.textContent = `${NAME[scale.k]}: ${scale.text}`;
}
function end() {
  const booth = scene!.k;
  scene = null;
  currentFight().den.met[booth] = true;
  player.held = false;
  sayEl.classList.remove('on', 'done');
  root.hidden = true;
  document.body.classList.remove('meet');
  family[booth].talking = false;
  requestSave();
}
/** A tap or a key: the rest of the line at once, or on to the next (or, after the last, back to the game). */
export function advanceMeet() {
  const scale = scene;
  if (!scale || scale.line < 0) return;
  if (scale.n < scale.text.length) { scale.n = scale.text.length; lineEl.textContent = scale.text; lineEl.dataset.rest = ''; sayEl.classList.add('done'); return; }
  if (scale.line + 1 < INTRO[scale.k].length) sayLine(scale.line + 1);
  else end();
}

/** On his pad and free to talk: the player down here, not held by anything else, and no fight's card up. */
const free = () => level.down && found.den && !player.held && !staging() && !wayPlaying() && !cardUp();

// ---------- every frame ----------
/** The meetings, every frame (from undertow.ts, while the club's found): starting one on a pad whose host's not been
 *  met, and the one under way. */
export function updMeet(dt: number) {
  if (!scene) {
    meetCam.k = Math.max(0, meetCam.k - dt / 0.8);
    if (!free()) return;
    const point = player.g.position;
    for (const booth of Object.keys(BOOTHS) as Booth[]) {
      const pad = BOOTH_PADS[booth];
      if (!met(booth) && d2xz(point, pad) < pad.r * pad.r) { begin(booth); break; }
    }
    if (!scene) return;
  }
  const scale = scene;
  scale.t += dt;
  meetCam.k = Math.min(1, meetCam.k + dt / 0.7);
  creep = Math.min(1, creep + dt / 14);
  if (scale.line < 0 && scale.t >= 0.8) sayLine(0);
  // the line, a letter at a time, his head bobbing with it
  if (scale.line >= 0 && scale.n < scale.text.length) {
    const value = VOICE[scale.k], host = family[scale.k];
    scale.wait -= dt;
    while (scale.wait <= 0 && scale.n < scale.text.length) {
      const ch = scale.text[scale.n++], next = scale.text[scale.n];
      // (the end of a sentence, the last of a "?!": a lower note, and a beat before the next)
      const stop = '.?!'.includes(ch) && !'.?!'.includes(next ?? 'x');
      scale.wait += stop ? (next === undefined ? 0 : 0.45) : ch === ',' ? 0.12 : value.letter;
      if (stop) value.stop();
      else if (/[a-z0-9]/i.test(ch) && scale.n % 2) { value.syl(); host.syllable(); }
    }
    lineEl.textContent = scale.text.slice(0, scale.n);
    lineEl.dataset.rest = scale.text.slice(scale.n);
    if (scale.n >= scale.text.length) sayEl.classList.add('done');
  }
}

const near = V(0, 0, 0);
/** Puts the camera's view and the speech bubble in place for this frame (main.ts, before the camera's drawn). The shot
 *  is across his table from the player's side, a little to his left and up, him in the middle; creeping in as he
 *  talks; further back on a phone held upright. */
export function drawMeet() {
  if (meetCam.k <= 0) return;
  const point = BOOTHS[shotOf], back = cameraScale() > 1 ? 1.35 : 1, face = CY + FACE[shotOf];
  // (out along the way he faces, and a little to the side)
  const fx = Math.sin(point.face), fz = Math.cos(point.face);
  meetCam.pos.set(point.x + fx * 2.7 * back - fz * 0.9 * back, CY + CAM_Y[shotOf] * back, point.z + fz * 2.7 * back + fx * 0.9 * back);
  meetCam.look.set(point.x + fx * 0.15, face - 0.1, point.z + fz * 0.15);
  meetCam.pos.lerp(near.copy(meetCam.look), 0.18 * creep);
  if (!scene || scene.line < 0) return;
  // over his head, its tail pointing down at him (kept on the screen)
  const toScreen = (y: number) => { const vector = V(point.x, y, point.z).project(camera); return { x: (vector.x + 1) / 2 * viewSize.w, y: (1 - vector.y) / 2 * viewSize.h }; };
  const { x: hx, y: hy } = toScreen(face + OVER), item = toScreen(face);
  const offsetWidth2 = sayEl.offsetWidth, x = Math.max(12, Math.min(hx - offsetWidth2 / 2, viewSize.w - offsetWidth2 - 12));
  sayEl.style.left = x + 'px'; sayEl.style.top = Math.max(sayEl.offsetHeight + 16, hy) + 'px';
  sayEl.style.setProperty('--tail', Math.max(22, Math.min(offsetWidth2 - 22, hx - x)) + 'px');
  // (the dark round the edges, clear round his face)
  root.style.setProperty('--fx', item.x + 'px'); root.style.setProperty('--fy', item.y + 'px');
}

window.addEventListener('keydown', event => {
  if (!scene || scene.line < 0) return;
  if ([' ', 'Enter', 'z', 'Z', 'e', 'E'].includes(event.key)) { event.preventDefault(); advanceMeet(); }
});
window.addEventListener('pointerdown', () => { if (scene) advanceMeet(); });
