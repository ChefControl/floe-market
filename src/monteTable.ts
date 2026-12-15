// Three-Card Tommy's table in the Undertow (stage 3): his monte (monte.ts) played with three real cards on his half-moon
// card table. Standing on his pad brings the camera in over the table and opens the controls: pick a stake and deal. He
// gathers the cards, shows the queen, turns her down and swaps them about, quicker the more is staked, then waits for
// you to tap where she went: your card turns over, then the other two. He plays 3 rounds a fight with you, the stake
// capped at his table's limit (the next boss's stake, stake.ts: about a minute of the stall's takings, held from when
// you walked in; the chips over it aren't on his table). The stake's taken as he deals and a win's paid the
// moment you pick, so a save mid-round never gets a stake back; walking off before picking leaves it on his table.
import { BoxGeometry, Group, Mesh, MeshLambertMaterial } from 'three';
import { gamePad, type StakeRules, Stakes } from './casinoKit';
import { CY, parts } from './cellar';
import { BOOTH_PADS, BOOTHS, DESKS } from './cellarPlan';
import { QUEEN } from './family';
import { CHIP, currentFight } from './fight';
import { found, level } from './layout';
import { met } from './meet';
import { type MonteRound, placesAfter, ROUNDS, START, startRound, SWAPS, WIN } from './monte';
import { canvasTex, FONT } from './render';
import { deal as dealSound, lose, win } from './sfx';
import { heldStake } from './stake';
import { popText } from './ui';
import { state } from './uiKit';
import { chips, V } from './util';
import { addMoney, wallet } from './wallet';

const tommy2 = DESKS.tommy, FACE = BOOTHS.tommy.face;
/** The middle of his table's top, and how far apart the cards lie on it. */
const TOP = { x: tommy2.x, y: CY + tommy2.h + 0.02, z: tommy2.z }, GAP = 0.2;
const CARD = { w: 0.13, d: 0.19, h: 0.004 };
/** Seconds: gathering the cards up, showing the queen (turning her up, holding her, turning her down), turning one
 *  over, and a swap at the slowest and quickest. */
const time = { gather: 0.4, show: 1.6, flip: 0.25, swapSlow: 0.55, swapFast: 0.16, reveal: 1.4 };

// ---------- the cards ----------
const back = canvasTex(64, 96, (context, width, height) => {
  context.fillStyle = '#F5F0E2'; context.fillRect(0, 0, width, height);
  context.fillStyle = '#8E2B26'; context.fillRect(4, 4, width - 8, height - 8);
  context.strokeStyle = 'rgba(245,240,226,.55)'; context.lineWidth = 2;
  for (let i = -height; i < width + height; i += 10) { context.beginPath(); context.moveTo(i, 4); context.lineTo(i + height, height - 4); context.moveTo(i + height, 4); context.lineTo(i, height - 4); context.stroke(); }
});
/** A black card: its rank in the corner and a big suit in the middle. */
const black = (rank: string, suit: string) => canvasTex(64, 90, (context, width, height) => {
  context.fillStyle = '#F5F0E2'; context.fillRect(0, 0, width, height);
  context.fillStyle = '#1B1A1E'; context.textAlign = 'center'; context.textBaseline = 'middle';
  context.font = `800 18px ${FONT}`; context.fillText(rank, 10, 13);
  context.font = '44px serif'; context.fillText(suit, width / 2, height / 2 + 4);
}).tex;
const edge = new MeshLambertMaterial({ color: 0xE8E0CC }), backMat = new MeshLambertMaterial({ map: back.tex });
const cardGeo = new BoxGeometry(CARD.w, CARD.h, CARD.d);
/** His table's top, turned as he sits (its x along his front, left to right as you see it; its z towards you). */
const top = new Group();
top.position.set(TOP.x, TOP.y, TOP.z); top.rotation.y = FACE;
parts.den.add(top);
/** The three cards, the queen in the middle: each a group on the table (where it is), its card inside (how it's turned). */
const cards = [black('8', '♠'), QUEEN, black('8', '♣')].map(face => {
  const group = new Group(), mesh = new Mesh(cardGeo, [edge, edge, backMat, new MeshLambertMaterial({ map: face }), edge, edge]);
  // its face is the underside: turned over, it shows the right way up to someone in front of the table
  mesh.rotation.y = Math.PI;
  group.add(mesh);
  top.add(group);
  return { g: group, m: mesh };
});
const QUEEN_CARD = START;

/** Puts card `c` at place `at` (0 to 2, fractions on the way), `lift` above the table, turned `up` (0 down, 1 face up). */
function lay({ color: color2, at, lift = 0, up = 0, dz = 0 }: { color: number; at: number; lift?: number; up?: number; dz?: number }) {
  const { g, m } = cards[color2];
  g.position.set((at - 1) * GAP, CARD.h / 2 + 0.002 + lift + Math.sin(Math.PI * up) * 0.06, dz);
  m.rotation.z = Math.PI * up;
}

// ---------- a round in play ----------
type Phase = 'gather' | 'show' | 'shuffle' | 'pick' | 'reveal';
interface Play { round: MonteRound; phase: Phase; t: number; dur: number; from: number[]; up: number[] }
let play: Play | null = null;
/** Where each card lies now, and how far turned up (for gathering them from wherever the last round left them). */
let lie = [0, 1, 2], upNow = [0, 0, 0];

const ease = (factor: number) => factor < 0.5 ? 2 * factor * factor : 1 - Math.pow(-2 * factor + 2, 2) / 2;
const clamp01 = (factor: number) => Math.max(0, Math.min(1, factor));

/** Draws the cards for the round in play (or as the last one left them). */
function drawCards() {
  if (!play) { for (let column = 0; column < 3; column++) lay({ color: column, at: lie[column], lift: 0, up: upNow[column] }); return; }
  const play2 = play, round2 = play2.round;
  if (play2.phase === 'gather') {
    const factor = ease(clamp01(play2.t / time.gather));
    for (let column2 = 0; column2 < 3; column2++) lay({ color: column2, at: play2.from[column2] + (column2 - play2.from[column2]) * factor, lift: 0, up: play2.up[column2] * (1 - factor) });
  } else if (play2.phase === 'show') {
    // the queen turns up, stays up a moment, and goes back down
    const up = clamp01(play2.t / time.flip) - clamp01((play2.t - (time.show - time.flip)) / time.flip);
    for (let column3 = 0; column3 < 3; column3++) lay({ color: column3, at: column3, lift: 0, up: column3 === QUEEN_CARD ? up : 0 });
  } else if (play2.phase === 'shuffle') {
    const i = Math.min(round2.swaps.length - 1, Math.floor(play2.t / play2.dur)), factor2 = ease(clamp01(play2.t / play2.dur - i));
    const at = placesAfter(round2.swaps, i), [first, second] = round2.swaps[i];
    for (let column4 = 0; column4 < 3; column4++) {
      if (at[column4] !== first && at[column4] !== second) { lay({ color: column4, at: at[column4] }); continue; }
      // the two being swapped pass each other, one in front and one behind
      const to = at[column4] === first ? second : first, side = at[column4] === first ? 1 : -1;
      lay({ color: column4, at: at[column4] + (to - at[column4]) * factor2, lift: 0.01 * Math.sin(Math.PI * factor2), up: 0, dz: side * 0.09 * Math.sin(Math.PI * factor2) });
    }
  } else {
    const at = placesAfter(round2.swaps, round2.swaps.length);
    for (let column5 = 0; column5 < 3; column5++) {
      const mine = at[column5] === round2.picked;
      // in a reveal, the one you picked turns first, then the other two
      const up = play2.phase === 'reveal' ? clamp01((play2.t - (mine ? 0 : 0.5)) / time.flip) : 0;
      lay({ color: column5, at: at[column5], lift: play2.phase === 'pick' ? 0.004 : 0, up });
    }
  }
}

// ---------- panel ----------
const elementById = (id: string) => document.getElementById(id)!;
const panel = elementById('monte'), msg = elementById('monteMsg'), dealBtn = elementById('monteDeal') as HTMLButtonElement, picks = elementById('montePick');
/** Fugu Chips, as the cellar counts them: 1, 5, 25 and 100 chips. */
const RULES: StakeRules = {
  chips: () => [1, 5, 25, 100].map(count => count * CHIP),
  limit: () => limit(),
  chip: value2 => `🐡 ${(value2 / CHIP).toLocaleString('en-US')}`,
  label: value2 => `🐡 ${(value2 / CHIP).toLocaleString('en-US')}`,
  hideOver: true,
};
const stakes = new Stakes({ el: panel.querySelector<HTMLElement>('.stakes')!, busy: () => !!play, picked: () => refresh(), rules: RULES });

/** His table's limit now, in dollars. */
const limit = () => heldStake() * CHIP;
/** Rounds he'll still play this bout. */
export const roundsLeft = () => ROUNDS - (currentFight().den.monte.bout === currentFight().bout.n ? currentFight().den.monte.played : 0);

function refresh() {
  stakes.refresh(!!play);
  const left = roundsLeft();
  state(dealBtn, play || left <= 0 ? 'busy' : stakes.play({ busy: false }));
  dealBtn.textContent = play ? 'Watch the lady…' : left <= 0 ? 'Three rounds a fight' : `Deal · ${stakes.label}`;
  picks.hidden = play?.phase !== 'pick';
}
/** What he says between rounds: the game, or that he's done for the bout. */
function idleLine() {
  const left = roundsLeft();
  if (left <= 0) return "That's three. Next fight, kid.";
  if (wallet.money <= 0) return 'Come back with some chips, kid.';
  return `${left} round${left === 1 ? '' : 's'} left · limit ${chips({ dollars: limit() })}`;
}

/** Deals a round of the stake down: takes it, counts the round, and starts him gathering the cards. */
export function dealMonte(rng: () => number = Math.random) {
  if (play || roundsLeft() <= 0 || !stakes.ok) return false;
  const started = startRound({ stake: stakes.value, cash: wallet.money, limit: limit(), rng });
  if (!started) return false;
  wallet.money -= started.moves.take!;
  const monte2 = currentFight().den.monte;
  if (monte2.bout !== currentFight().bout.n) { monte2.bout = currentFight().bout.n; monte2.played = 0; }
  monte2.played++;
  const round2 = started.round;
  play = { round: round2, phase: 'gather', t: 0, dur: time.swapSlow, from: [...lie], up: [...upNow] };
  // quicker the more swaps he makes: 4 slow ones, 10 in a blur
  play.dur = time.swapSlow + (time.swapFast - time.swapSlow) * (round2.swaps.length - SWAPS.min) / (SWAPS.max - SWAPS.min);
  dealSound();
  msg.textContent = "Here's the lady…";
  refresh();
  return true;
}
dealBtn.addEventListener('click', () => dealMonte());

/** Picks place `i` for the round waiting on it: settles it at once, then turns the cards over. */
export function pickMonte(i: number) {
  if (play?.phase !== 'pick') return false;
  const paid = play.round.pick(i).pay ?? 0;
  if (paid > 0) addMoney(paid);
  play.phase = 'reveal'; play.t = 0;
  refresh();
  return true;
}
picks.addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-card]');
  if (button) pickMonte(Number(button.dataset.card));
});

const PLACE = ['left', 'middle', 'right'];
/** The round's over: says how it went and leaves the cards as they lie. */
function done({ walked = false }: { walked?: boolean } = {}) {
  const round2 = play!.round, at = placesAfter(round2.swaps, round2.swaps.length);
  lie = at; upNow = walked ? at.map((_, index) => (index === QUEEN_CARD ? 1 : 0)) : [1, 1, 1];
  play = null;
  if (walked) msg.textContent = idleLine();
  else if (round2.won) {
    msg.textContent = `Sharp eyes! You win ${chips({ dollars: round2.stake * WIN })}.`;
    popText(`+${chips({ dollars: round2.stake * WIN })}`, { x: TOP.x, y: TOP.y + 0.6, z: TOP.z });
    win();
    say('Sharp eyes, kid.');
  } else {
    msg.textContent = `She was on the ${PLACE[round2.queen]}.`;
    lose();
    say('Better luck next time.');
  }
  drawCards();
  refresh();
}

/** Something for Tommy to say in his bubble (undertow.ts sets it). */
let say: (text: string) => void = () => {};
export function tommySays(callback: (text: string) => void) { say = callback; }

/** What his "i" says he does, for anyone who's forgotten since he introduced himself (report 33): his numbers from
 *  monte.ts, so they can't drift. (It's on his game, not on the card that asks first: Play costs nothing, and the stake
 *  is where it matters.) */
export const ABOUT = [
  'Find the queen after he swaps the cards.',
  `Find her: you win ${WIN}× your stake.`,
  `${ROUNDS} rounds, then wait for the next fight.`,
];

const pad = gamePad({ at: BOOTH_PADS.tommy, icon: '🃏', panel, height: {
  opened() { msg.textContent = idleLine(); drawCards(); refresh(); },
  closed() {
    // walked off before picking: the stake stays on his table, and the queen's turned up for them to see
    if (play) { play.round.pick(-1); done({ walked: true }); }
  },
  greet() {},
  live: () => !!play,
  say: text => say(text),
  away: "Hey! The lady's still on the table.",
  ask: elementById('monteAsk'),
  info: { who: 'Three-Card Tommy', lines: ABOUT },
}, view: {
  at: V(TOP.x, TOP.y, TOP.z), from: V(Math.sin(FACE) * 0.75, 0.95, Math.cos(FACE) * 0.75).normalize(), wide: 0.8, tall: 0.55,
}, here: () => level.down && found.den && met('tommy') });
// (its marking's the Undertow's own, undertow.ts's: this one's taken back out of the scene, or it'd lie on the deck up
// top, on every stage)
pad.enable();
pad.mark.removeFromParent();

/** Tommy's table, every frame (once the Undertow's found): his pad, and the round in play. */
export function updMonte(dt: number) {
  const open = pad.upd(dt);
  if (play) {
    const play2 = play;
    play2.t += dt;
    if (play2.phase === 'gather' && play2.t >= time.gather) { play2.phase = 'show'; play2.t = 0; }
    else if (play2.phase === 'show' && play2.t >= time.show) { play2.phase = 'shuffle'; play2.t = 0; msg.textContent = 'Watch her now…'; }
    else if (play2.phase === 'shuffle' && play2.t >= play2.dur * play2.round.swaps.length) {
      play2.phase = 'pick'; play2.t = 0;
      msg.textContent = "Where'd she go? Pick a card.";
      refresh();
    } else if (play2.phase === 'reveal' && play2.t >= time.reveal) done();
  }
  if (open || play) drawCards();
}

/** The round in play, for tests: its phase and the round, or null. */
export const monteNow = () => (play ? { phase: play.phase, round: play.round } : null);
/** What his table's controls say, for tests. */
export const monteMsg = () => msg.textContent ?? '';
/** Puts down `chipsWanted` chips as the stake, for tests: the pile made up from the chips there are. */
export function stakeMonte(chipsWanted: number) {
  let left = chipsWanted;
  stakes.all = false;
  stakes.pile = [100, 25, 5, 1].map(count => { const factor = Math.floor(left / count); left -= factor * count; return factor; }).reverse();
  refresh();
}

drawCards();
