// Cooking at the pot (stage 3): standing at the pot, the player presses Cook; the game holds still (game.ts) and the
// camera comes in close on the real pot, framed by a hinoki cutting board (the scoreboard of the four steps along its top,
// what to do along its foot). The four steps are played on a little set built at the hearth from the game's own things,
// over a stew of its own that answers everything done to it (drawn by hand, as the rest of the game is: a flat matte
// top with a line of foam round it, never a smooth shine): a napa cabbage, a carrot, a block of tofu and a block of
// tuna slide along a long prep board under the knife (tap as each gold line lights up under it: one through each
// vegetable, two through the tuna), the cut pieces hopping into a basket; a piece off each is thrown in one by one,
// then a mushroom and a handful of dried rice (drag up and let go: the nearer the pot's middle the better), and sink
// into the stew, and what's left in the basket is tipped in after them; salt, soy and miso are poured to a line (hold,
// let go in the band), each turning the stew its colour from where it goes in; and the stew is
// stirred round in the boil band (press the soup to take the ladle, then it follows the mouse or finger), whirling with
// the ladle, and what went in comes back up. Each step gives up to 3 stars; the 12 buy the pot a bonus for a while
// (fight.ts' showResult): bigger batches, the cook's too. It's a bonus game and nothing more: it takes
// nothing off the ledge and cooks no batch, and the pot goes on cooking from the ledge as it always does. Left half way
// (✕), it's kept as it was (F.show, saved with the game): Cook carries it on at the same step, with the stars already
// won, so a bad start can't be thrown away and played again. Press Cook for a new one once the bonus has run out. A crew
// member or anything else standing between the camera and the set is put away until it's over. (In the code it's "the
// show".)
import {
  Box3, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, type Material, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, type Object3D, Plane, Ray, Raycaster, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { cellar, CY, lights, POT_TOP, potMesh } from './cellar';
import { POT, POT_PAD } from './cellarPlan';
import { batchBowls, BONUS_S, BONUS_TIERS, canShow, currentFight, growOpen, showResult, type ShowRun } from './fight';
import { chipsFx, pourFx, splashFx, steamFx, updFx } from './fx';
import { isHigh } from './graphics';
import { keyHeld } from './input';
import { newMushroom } from './items';
import { apart, dice, rbox } from './kit';
import { level, stage } from './layout';
import { player } from './player';
import { potMusic } from './potMusic';
import { camera, canvasTex, G, mesh } from './render';
import { V } from './util';
import { viewSize } from './viewSize';

// ---------- the numbers ----------
/** Seconds of the stirring (after a moment to get going). */
const STIR_S = 5, STIR_GRACE = 0.6;
/** How fast the row slides under the knife (metres a second): a line about every 0.9 s along the fish. */
const CUT_V = 0.72 / 4.2;
/** How far off the band's middle the boil can be and still count. */
const STIR_BAND = 0.15;
/** The stew's top during the show (just under the pot's rim), and how far from the pot's middle the stew reaches. */
const STEW_Y = CY + POT_TOP - 0.06, STEW_R = 0.78;
/** The prep board's middle, in front of the hearth's ledge. */
const effectOrigin = V(0, 0, 0);
const BOARD = V(POT.x, CY + 0.92, POT.z + 1.3);
/** How far apart a cut's ends must be from the knife (metres along the board) for a clean cut, a good one, a ragged one. */
const CLEAN = 0.024, GOOD = 0.05, RAGGED = 0.075;

const add = <T extends Object3D>(p: Object3D, o: T) => { p.add(o); return o; };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// ---------- the show's camera (main.ts eases to it like the doorman's) ----------
/** How far in the show's camera is (0: the game's, 1: the show's), and where it is and looks. */
export const showCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0) };
type Shot = { eye: [number, number, number]; at: [number, number, number] };
/** Each step's camera, from the pot's foot (it cuts from one to the next). */
const SHOTS: Record<'wide' | 'cut' | 'throw' | 'season' | 'stir', Shot> = {
  wide: { eye: [0.3, 2.9, 3.7], at: [0, 1.0, 0.75] },
  cut: { eye: [0.32, 2.05, 2.45], at: [0, 0.86, 1.3] },
  throw: { eye: [0.15, 2.7, 3.5], at: [0, 1.1, 0.6] },
  season: { eye: [0.35, 2.95, 2.2], at: [0, 1.35, 0.15] },
  stir: { eye: [0.2, 3.4, 1.55], at: [0, 1.32, 0.02] },
};
/** Points the show's camera along `shot`; a tall, narrow screen (a phone held upright) has it stand further back. */
function aim(shot: Shot) {
  const asp = viewSize.w / Math.max(1, viewSize.h), back = asp < 1.25 ? 1 + (1.25 - asp) * 0.95 : 1;
  showCam.look.set(POT.x + shot.at[0], CY + shot.at[1], POT.z + shot.at[2]);
  showCam.pos.set(POT.x + shot.eye[0], CY + shot.eye[1], POT.z + shot.eye[2]).sub(showCam.look).multiplyScalar(back).add(showCam.look);
  if (S) clearShot();
}

// ---------- keeping the shot clear ----------
/** What's been put away for the show because it stood in the shot (a picker's straw hat over the board), and goes
 *  back when it's over. */
const cleared: Object3D[] = [];
/** The biggest thing (metres, any way) that's put away: people and props, never the room. */
const CLEAR_MAX = 2.6;
const bb = new Box3(), sight = new Ray(), hit = V(0, 0, 0), size = V(0, 0, 0);
/** What the shots are of: the prep board's top, the stew across the pot, and where the seasonings hang. */
const subject = () => [
  ...[-0.8, -0.5, 0, 0.5].flatMap(x => [-0.18, 0.18].map(z => V(BOARD.x + x, BOARD.y + 0.05, BOARD.z + z))),
  ...[[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].map(([x, z]) => V(POT.x + x, STEW_Y + 0.05, POT.z + z)),
  V(POT.x + 0.12, CY + 1.95, POT.z + 0.2),
];
/** Where the long prep board and its stand stand (nothing's to be in them). */
const boardBox = () => new Box3(V(BOARD.x + BOARD_L - 0.02, BOARD.y - 0.9, BOARD.z - 0.25), V(BOARD.x + BOARD_R + 0.02, BOARD.y + 0.3, BOARD.z + 0.25));
/** Puts away whatever's in the cellar between the show's camera and its set (the crew, a prop), or standing where its
 *  long board is (what's on the ledge behind it): the game holds still meanwhile, so it stays put away until gone()
 *  puts it back. */
function clearShot() {
  const eye = showCam.pos, marks = subject(), board = boardBox();
  for (const o of cellar.children) {
    if (!o.visible || o === set?.g || o === potMesh || o.name === 'potFlight' || o.name === 'potSteam') continue;
    bb.setFromObject(o);
    if (bb.isEmpty() || Math.max(...bb.getSize(size).toArray()) > CLEAR_MAX) continue;
    if (bb.intersectsBox(board)) { o.visible = false; cleared.push(o); continue; }
    if (marks.some(m => bb.containsPoint(m))) continue;
    const blocks = marks.some(m => {
      sight.set(eye, m.clone().sub(eye).normalize());
      return !!sight.intersectBox(bb, hit) && hit.distanceTo(eye) < m.distanceTo(eye) - 0.05;
    });
    if (blocks) { o.visible = false; cleared.push(o); }
  }
}

// ---------- the set ----------
/** The top of a block of bluefin tuna (items.ts' fillet face, along a loin), cured brown out of the prep hall's salt
 *  barrels, as all the cellar's fish is by the time it's at the pot (items.ts' cured fillet's colours): the dark skin
 *  down the far edge with its grey sheen and fat under it, then the brown flesh with pale fat in chevrons along it. */
function sakuFace(c: CanvasRenderingContext2D, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8A4E2C'); g.addColorStop(0.55, '#AE6A3E'); g.addColorStop(1, '#91532F');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(242,214,178,.7)'; c.lineWidth = 2.5; c.lineCap = 'round';
  for (let x = -20; x < w + 20; x += 16) {
    c.beginPath(); c.moveTo(x, h * 0.24); c.quadraticCurveTo(x + 8, h * 0.5, x + 13, h * 0.62); c.quadraticCurveTo(x + 6, h * 0.8, x - 2, h); c.stroke();
  }
  c.fillStyle = 'rgba(242,214,178,.8)'; c.fillRect(0, h * 0.15, w, h * 0.06);
  c.fillStyle = '#8A7A6A'; c.fillRect(0, h * 0.12, w, h * 0.035);
  c.fillStyle = '#2B2622'; c.fillRect(0, 0, w, h * 0.125);
}
const unlit = (c: number) => new MeshBasicMaterial({ color: c });
const STEEL = new MeshLambertMaterial({ color: 0xD6DCE1 });
/** Scales `o` to `w` × `h` × `d` (its own size measured once), lying along x. */
function fit(o: Object3D, w: number, h: number, d: number) {
  const s = new Box3().setFromObject(o).getSize(V(0, 0, 0));
  if (s.z > s.x) { o.rotation.y = Math.PI / 2; [s.x, s.z] = [s.z, s.x]; }
  o.scale.set(w / s.x, h / s.y, d / s.z);
  return o;
}
const heap = new SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), grain = new SphereGeometry(1, 6, 4);
/** A handful of rice off the drying racks: a little white heap (the racks' own mound, dried), its grains lying over it
 *  in two creams, laid round in a spiral (the same every time). */
function driedRice() {
  const g = new Group();
  add(g, mesh(heap, 0xEFE5CC, 0, 0, 0, true)).scale.set(0.09, 0.05, 0.08);
  const N = 34;
  for (let i = 0; i < N; i++) {
    const r = Math.sqrt((i + 0.5) / N) * 0.92, a = i * 2.39996;
    const x = Math.cos(a) * r * 0.09, z = Math.sin(a) * r * 0.08, y = 0.05 * Math.sqrt(1 - r * r);
    const m = add(g, mesh(grain, i % 3 ? 0xFFFBEF : 0xF3EAD6, x, y, z));
    m.scale.set(0.014, 0.0055, 0.0065);
    m.rotation.set(0, a * 1.7, -x / 0.09 * 0.6);
  }
  return g;
}
// ---------- what's cut ----------
type Cut = 'cabbage' | 'carrot' | 'tofu' | 'fish';
/** What's laid on the board, in the order it comes under the knife: what goes in the stew with the fish (a napa
 *  cabbage, a carrot, a block of tofu: the stew's own cabbage, carrot and tofu), then the block of tuna; each `d` across
 *  the board and cut into pieces `lens` long: the vegetables in half, the tuna in thirds. The piece off each one's end
 *  is what's thrown in; the rest waits in the basket, and is tipped in after the throws. */
const ROW: { k: Cut; lens: number[]; d: number }[] = [
  { k: 'cabbage', lens: [0.1, 0.1], d: 0.16 }, { k: 'carrot', lens: [0.1, 0.1], d: 0.08 }, { k: 'tofu', lens: [0.1, 0.1], d: 0.13 },
  { k: 'fish', lens: [0.15, 0.15, 0.15], d: 0.17 },
];
/** The gap between one thing and the next along the board. */
const ROW_GAP = 0.03;
/** Every piece along the row (its middle, from the row's start, and its length), which thing it's part of, and which
 *  of its pieces it is (0: the end that's cut off and thrown in). */
const PIECES = (() => {
  const out: { item: number; n: number; x: number; len: number }[] = [];
  let x = 0;
  ROW.forEach((r, item) => { r.lens.forEach((len, n) => { out.push({ item, n, x: x + len / 2, len }); x += len; }); x += ROW_GAP; });
  return out;
})();
/** Every line to cut: one through each thing (`i`: the piece left of it, the end it cuts off), and where it is along
 *  the row. */
const LINES = PIECES.flatMap((p, i) => (PIECES[i + 1]?.item === p.item ? [{ i, x: p.x + p.len / 2 }] : []));
/** Where the row's start is from the knife as the cut begins (its first line a little way off), and how long the cut
 *  lasts: till its last line has gone by. */
const ROW_FROM = 0.22 - LINES[0].x;
const CUT_S = (ROW_FROM + LINES[LINES.length - 1].x + RAGGED) / CUT_V;
/** Seconds into the cut each line comes under the knife (for the tests). */
export const cutTimes = () => LINES.map(l => (ROW_FROM + l.x) / CUT_V);
/** Where piece `i` lies along the row once `got`'s cuts are made: each cut opens its thing a little, pushing the
 *  piece it cut off on away from the knife. */
const pieceX = (got: number[], i: number) =>
  PIECES[i].x - 0.03 * LINES.filter((l, j) => got[j] > 0 && l.i >= i && PIECES[l.i].item === PIECES[i].item).length;

// ---------- the stew, as the show has it ----------
/** The show's stew is its own: a round top in the pot's place, which moves (it heaves where things land and where
 *  seasonings pour, whirls and dips in the middle as it's stirred, simmers and bubbles harder the harder it boils),
 *  takes the seasonings' colour as they spread out from where they're poured, and swallows what's thrown in: it
 *  sinks, and the stir brings it back up, round and round with it.
 *  It's drawn as the game's things are, by hand: a flat, matte top in one colour (the pot's own in the cellar is the
 *  same), cut into uneven triangles so a seasoning spreads a piece at a time, with a paler line of foam where it
 *  meets the iron; and what moves it is drawn on it: a ring where something goes under, streaks that go round with
 *  the ladle. No shine anywhere, chunky bubbles, and the fat on it in flat, uneven patches. The same on every
 *  graphics setting, and lighter than a smooth top would be (under 300 triangles, lit as one face). */
const BROTH_R = 0.8;
/** The top's cut: rings of points out from the middle (6, 12, 18… a ring), each nudged off its place, as far as the
 *  foam's inner edge, which wanders; then the rim, even. */
const CUT_RINGS = 5, FOAM_N = 36, FOAM_W = 0.05, FOAM_WOB = 0.018;
/** The foam, the rings and the streaks are this pale: salt's own colour (TINTS), the stew's mixed towards it. */
const CREAM = 0xFBF3E2, FOAM_K = 0.45;
/** A ring's drawn where something makes a wave at least this high (a piece going under, a landing: not a bubble, a
 *  drip or the ladle's wake); eight at once at most. */
const RING_MIN = 0.0115, RING_N = 8;
/** Plain dashi, before it's seasoned; what each seasoning turns it towards, and how far a good pour of it does. */
const DASHI = 0xE3BC72;
const TINTS: [number, number][] = [[0xFBF3E2, 0.3], [0x5A2610, 0.72], [0xB8692A, 0.78]];
/** How fast a seasoning's colour spreads through the stew (metres a second). */
const DYE_V = 0.45;
/** How far the stew's middle dips at a full whirl (metres). */
const WHIRL_DIP = 0.05;
const B = {
  t: 0, whirl: 0, swirl: 0, boil: 0.15, rise: 0, puff: 0,
  /** Its colour: what it was, and what it's being turned by the seasoning being poured, spreading from `dye`. */
  was: new Color(DASHI), now: new Color(DASHI), dye: null as { x: number; z: number; t: number } | null,
};
const waves: { x: number; z: number; t: number; a: number }[] = [];
/** What's gone into the stew: sinking from `t` where it went in, then going round with it (and back up as it's stirred,
 *  `up`: the rice stays down). */
const bits: { o: Object3D; a: number; r: number; t: number; tip: number; up: boolean; gloop: boolean; placed?: boolean }[] = [];
const tint = new Color(), shadeC = new Color(), cream = new Color(CREAM);
/** The stew's colour for seasonings poured to `levels` (salt, soy, miso: 0 to 1, none yet: 0). */
function seasoned(levels: number[], out = new Color()) {
  out.setHex(DASHI);
  TINTS.forEach(([c, w], j) => { if (levels[j] > 0) out.lerp(tint.setHex(c), w * Math.min(1, levels[j] / 0.5)); });
  return out;
}
/** Rings out from `x, z` on the stew, `a` high (and a ring drawn on it, for a big one, unless `ring` says not). */
const wave = (x: number, z: number, a: number, ring = true) => {
  waves.push({ x, z, t: B.t, a }); if (waves.length > 24) waves.shift();
  if (ring && a >= RING_MIN) ringAt(x, z, a);
};
/** How far the stew's top is above or below its rest at `x, z` now. */
function stewH(x: number, z: number) {
  const dx = x - POT.x, dz = z - POT.z, r = Math.hypot(dx, dz) / BROTH_R;
  if (r >= 1) return 0;
  let h = 0;
  for (const w of waves) {
    const age = B.t - w.t, behind = age * 0.8 - Math.hypot(x - w.x, z - w.z);
    if (behind > 0) h += w.a * Math.exp(-age * 1.6 - behind * 3) * Math.sin(behind * 32);
  }
  const th = Math.atan2(dz, dx);
  h += B.whirl * (-WHIRL_DIP * (1 - r * r) + 0.012 * r * Math.sin(3 * th - B.swirl * 2 + r * 9));
  h += B.boil * 0.012 * Math.sin(dx * 21 + B.t * 6.3) * Math.sin(dz * 17 - B.t * 5.1);
  return h * (1 - r ** 6);
}
/** How the top's cut: its points (x, z from the pot's middle), the triangles between them, each triangle's middle,
 *  and from which triangle on they're the foam. Worked out once, on dice of its own. */
interface TopCut { pts: Float32Array; tri: Uint16Array; mid: Float32Array; foamFrom: number; h: Float32Array }
let topCut: TopCut | null = null;
function cutTop(): TopCut {
  const d = dice(0x50B9), jit = (a: number) => (d() * 2 - 1) * a;
  const shore = BROTH_R - FOAM_W, pts: number[] = [0, 0], first = [0];
  for (let r = 1; r <= CUT_RINGS; r++) {
    first.push(pts.length / 2);
    for (let k = 0, n = r * 6; k < n; k++) {
      const a = (k + jit(0.32)) / n * Math.PI * 2, rad = (r + jit(0.3)) / (CUT_RINGS + 1) * shore;
      pts.push(Math.cos(a) * rad, Math.sin(a) * rad);
    }
  }
  // (the foam's inner edge, wandering, and the rim, point for point outside it)
  for (const rim of [false, true]) {
    first.push(pts.length / 2);
    for (let k = 0; k < FOAM_N; k++) {
      const a = k / FOAM_N * Math.PI * 2, rad = rim ? BROTH_R : shore + jit(FOAM_WOB);
      pts.push(Math.cos(a) * rad, Math.sin(a) * rad);
    }
  }
  const tri: number[] = [];
  for (let k = 0; k < 6; k++) tri.push(0, 1 + (k + 1) % 6, 1 + k);
  // (between two rings of different counts: round both together, a triangle for each step along either)
  const join = (a0: number, m: number, b0: number, n: number) => {
    for (let i = 0, j = 0; i < m || j < n;) {
      if (j < n && (i >= m || (j + 0.5) / n <= (i + 0.5) / m)) { tri.push(a0 + i % m, b0 + (j + 1) % n, b0 + j % n); j++; }
      else { tri.push(a0 + i % m, a0 + (i + 1) % m, b0 + j % n); i++; }
    }
  };
  for (let r = 1; r < CUT_RINGS; r++) join(first[r], r * 6, first[r + 1], r * 6 + 6);
  join(first[CUT_RINGS], CUT_RINGS * 6, first[CUT_RINGS + 1], FOAM_N);
  const foamFrom = tri.length / 3;
  join(first[CUT_RINGS + 1], FOAM_N, first[CUT_RINGS + 2], FOAM_N);
  const mid = new Float32Array(tri.length / 3 * 2);
  for (let t = 0; t < tri.length / 3; t++) {
    const [a, b, c] = [tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2]];
    mid[t * 2] = (pts[a * 2] + pts[b * 2] + pts[c * 2]) / 3; mid[t * 2 + 1] = (pts[a * 2 + 1] + pts[b * 2 + 1] + pts[c * 2 + 1]) / 3;
  }
  return { pts: new Float32Array(pts), tri: new Uint16Array(tri), mid, foamFrom, h: new Float32Array(pts.length / 2) };
}
/** The stew's top: its triangles each a flat colour, their heights and colours moved every frame, all lit as one level
 *  face (so it's matte and even, however it heaves). */
function brothMesh() {
  const cut = topCut ??= cutTop();
  const n = cut.tri.length, pos = new Float32Array(n * 3), up = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) { pos[v * 3] = cut.pts[cut.tri[v] * 2]; pos[v * 3 + 2] = cut.pts[cut.tri[v] * 2 + 1]; up[v * 3 + 1] = 1; }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('normal', new BufferAttribute(up, 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(n * 3), 3));
  const m = new Mesh(geo, new MeshLambertMaterial({ vertexColors: true }));
  m.position.set(POT.x, STEW_Y, POT.z);
  m.receiveShadow = true;
  // (its shape changes every frame: never merged with what stands still, batch.ts)
  m.userData.noBatch = true;
  return m;
}
/** What's drawn on the stew: rings that spread where something went under, and streaks that go round with the ladle. */
const drawn = { rings: [] as Mesh[], next: 0, streaks: null as Mesh | null };
/** A flat band between two circles, `r0` and `r1` out, from angle `a0` round to `a1` in `n` pieces: its edges wander
 *  by `wob` (on `d`), and `taper` thins it to nothing at both ends. `dip`: how far each point is sunk, by how far out
 *  it is. */
function band(d: () => number, r0: number, r1: number, wob: number, n: number, a0 = 0, a1 = Math.PI * 2, taper = false, dip = (_r: number) => 0) {
  const pos: number[] = [], idx: number[] = [], whole = a1 - a0 >= Math.PI * 2 - 1e-6, m = whole ? n : n + 1;
  for (let k = 0; k < m; k++) {
    const a = a0 + (a1 - a0) * k / n, e = taper ? Math.sin(Math.PI * k / n) : 1, w = (d() * 2 - 1) * wob;
    const c = (r0 + r1) / 2, half = (r1 - r0) / 2 * e, i = c - half + w * e, o = whole ? r1 : c + half + w * e;
    pos.push(Math.cos(a) * i, dip(i), Math.sin(a) * i, Math.cos(a) * o, dip(o), Math.sin(a) * o);
  }
  for (let k = 0; k < n; k++) { const a = k * 2, b = ((k + 1) % m) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return { pos, idx };
}
const shape = (pos: number[], idx: number[]) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
};
/** Makes them (off the luck, on dice of their own): eight rings of one uneven shape, and three streaks as one. */
function drawnParts(g: Group) {
  apart(() => {
    const d = dice(0xF0A3), pale = () => new MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0, depthWrite: false });
    const r = band(d, 0.86, 1, 0.03, 11), ring = shape(r.pos, r.idx);
    drawn.rings = Array.from({ length: RING_N }, () => { const o = add(g, new Mesh(ring, pale())); o.visible = false; o.renderOrder = 1; return o; });
    // (the streaks lie in the dip the whirl makes: sunk by how near the middle they are, the more the harder it whirls)
    const pos: number[] = [], idx: number[] = [];
    for (const [rad, a, len] of [[0.24, 0.3, 2.0], [0.42, 2.5, 1.7], [0.6, 4.6, 1.5]]) {
      const s = band(d, rad - 0.016, rad + 0.016, 0.006, 9, a, a + len, true, x => -WHIRL_DIP * (1 - (x / BROTH_R) ** 2));
      idx.push(...s.idx.map(i => i + pos.length / 3)); pos.push(...s.pos);
    }
    drawn.streaks = add(g, new Mesh(shape(pos, idx), pale()));
    drawn.streaks.position.set(POT.x, STEW_Y + 0.006, POT.z); drawn.streaks.renderOrder = 1; drawn.streaks.visible = false;
  }, dice(0xF0A3));
}
/** A ring on the stew from `x, z`, the bigger and longer the harder it was hit (`a`): the oldest one's taken. */
function ringAt(x: number, z: number, a: number) {
  // (never out over the foam)
  const room = BROTH_R - FOAM_W - FOAM_WOB - Math.hypot(x - POT.x, z - POT.z);
  if (!drawn.rings.length || room < 0.06) return;
  const r = drawn.rings[drawn.next++ % RING_N];
  r.visible = true; r.position.set(x, STEW_Y, z); r.rotation.y = drawn.next * 2.4; r.scale.setScalar(0.03);
  r.userData = { t: 0, a, max: Math.min(room, 0.1 + a * 6), life: 0.5 + a * 8 };
}
function updDrawn(dt: number) {
  for (const r of drawn.rings) {
    if (!r.visible) continue;
    const u = r.userData as { t: number; a: number; max: number; life: number };
    u.t += dt / u.life;
    if (u.t >= 1) { r.visible = false; continue; }
    // (it rides the front of its own wave, and the top's cut too coarsely to follow that: it's kept above the wave's
    // crest, as high as that still is)
    r.position.y = STEW_Y + 0.008 + u.a * Math.exp(-1.6 * u.t * u.life);
    r.scale.setScalar(0.03 + (1 - (1 - u.t) ** 2) * u.max);
    (r.material as MeshBasicMaterial).opacity = 0.7 * (1 - u.t);
  }
  const s = drawn.streaks;
  if (!s) return;
  s.visible = B.whirl > 0.03;
  s.rotation.y = -B.swirl * 2; s.scale.y = B.whirl;
  (s.material as MeshBasicMaterial).opacity = Math.min(0.55, B.whirl * 0.9);
}
/** Into the stew at `x, z` goes `o` (already sunk, `under`): it sinks, then goes round with it. */
function drown(o: Object3D, x: number, z: number, up = true, under = false) {
  const dx = x - POT.x, dz = z - POT.z;
  set!.g.add(o); o.visible = true;
  bits.push({ o, a: Math.atan2(dz, dx), r: Math.min(0.6, Math.hypot(dx, dz)), t: under ? -99 : B.t, tip: rnd(-1, 1), up, gloop: under });
}
const ease = (k: number) => k * k * (3 - 2 * k);
/** Moves the stew on: its top, its colour, what's in it, its bubbles and steam. */
function updStew(dt: number) {
  const s = set!;
  B.t += dt;
  while (waves.length && B.t - waves[0].t > 3) waves.shift();
  if (B.dye && (B.t - B.dye.t) * DYE_V > 2 * BROTH_R + 0.4) { B.was.copy(B.now); B.dye = null; }
  // its top: each point's height, and each triangle's colour (a seasoning spreads out in a ragged ring from where it
  // went in, a triangle at a time; the foam's the same, paler)
  const geo = s.broth.geometry, pos = geo.attributes.position.array as Float32Array, col = geo.attributes.color.array as Float32Array;
  const { pts, tri, mid, foamFrom, h } = topCut!;
  for (let p = 0; p < h.length; p++) h[p] = stewH(POT.x + pts[p * 2], POT.z + pts[p * 2 + 1]);
  for (let t = 0; t < tri.length / 3; t++) {
    let k = 1;
    if (B.dye) {
      const x = POT.x + mid[t * 2], z = POT.z + mid[t * 2 + 1];
      const d = Math.hypot(x - B.dye.x, z - B.dye.z), th = Math.atan2(z - B.dye.z, x - B.dye.x);
      k = clamp(((B.t - B.dye.t) * DYE_V * (1 + 0.3 * Math.sin(3 * th + B.dye.t * 7 + B.swirl)) - d) / 0.25, 0, 1);
    }
    shadeC.copy(B.was).lerp(B.now, k);
    if (t >= foamFrom) shadeC.lerp(cream, FOAM_K);
    for (let v = t * 3; v < t * 3 + 3; v++) {
      pos[v * 3 + 1] = h[tri[v]];
      col[v * 3] = shadeC.r; col[v * 3 + 1] = shadeC.g; col[v * 3 + 2] = shadeC.b;
    }
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  updDrawn(dt);
  // what's in it: sinking for a second and more after it goes in (with a last gloop), round with the stew, and as
  // it's stirred, back up to show at the top
  bits.forEach((b, j) => {
    const age = B.t - b.t, k = ease(clamp(age / 1.3, 0, 1));
    // (out of sight at the bottom, it's moved round to a place of its own, so what comes back up is spread over the pot)
    if (k >= 1 && !b.placed && B.rise < 0.05) { b.placed = true; b.a = j * 2.4 + 0.5; b.r = 0.14 + ((j * 0.37) % 0.46); }
    if (!b.gloop && age > 0.55) { b.gloop = true; wave(POT.x + Math.cos(b.a) * b.r, POT.z + Math.sin(b.a) * b.r, 0.012); }
    b.a += B.whirl * dt * 1.7 * (1.3 - b.r / BROTH_R);
    const x = POT.x + Math.cos(b.a) * b.r, z = POT.z + Math.sin(b.a) * b.r;
    const y = lerp(lerp(0.015, -0.13, k), -0.012, b.up ? B.rise : 0);
    b.o.position.set(x, STEW_Y + stewH(x, z) + y, z);
    b.o.rotation.set(b.tip * 0.5 * k * (1 - B.rise), b.a * 0.6, b.tip * 0.3 * k * (1 - B.rise));
  });
  // patches of fat on top, drifting, and going round with the stew
  for (const d of s.fat) {
    const u = d.userData as { a: number; r: number; v: number };
    u.a += (B.whirl * 1.7 * (1.3 - u.r / BROTH_R) + u.v) * dt;
    const x = POT.x + Math.cos(u.a) * u.r, z = POT.z + Math.sin(u.a) * u.r;
    d.position.set(x, STEW_Y + stewH(x, z) + 0.004, z);
  }
  // bubbles, more and quicker the harder it boils, and steam
  const lv = B.boil;
  s.bubbles.forEach((b, j) => {
    b.userData.t += dt * (0.6 + lv * 2.5);
    const k = b.userData.t % 1, a = j * 2.4 + Math.floor(Number(b.userData.t)) * 1.7, r = 0.15 + ((j * 0.37 + Math.floor(Number(b.userData.t)) * 0.23) % 0.55);
    const x = POT.x + Math.cos(a) * r, z = POT.z + Math.sin(a) * r;
    b.visible = j < 2 + lv * 10;
    b.position.set(x, STEW_Y + stewH(x, z) + 0.01, z);
    // (each its own size, squat)
    const w = (0.028 + (j * 0.61 % 1) * 0.026) * Math.sin(k * Math.PI);
    b.scale.set(w, w * 0.7, w);
    // (and each one that bursts sends out a little ring)
    if (b.visible && k < (b.userData.k ?? 1)) wave(x, z, 0.003 + lv * 0.004);
    b.userData.k = k;
  });
  if ((B.puff -= dt) <= 0) { B.puff = 0.45 - lv * 0.3; steamFx(effectOrigin.set(POT.x, STEW_Y + 0.1, POT.z), lv > 0.85 ? 3 : 1); }
  if (!stirring) { B.whirl *= Math.exp(-dt * 1.5); B.boil += (0.15 - B.boil) * Math.min(1, dt * 2); }
}
let stirring = false;

// ---------- the set ----------
interface Set {
  g: Group; knife: Group; row: Group; pieces: Object3D[]; guides: Group[];
  target: Group; shakers: Group[]; ladle: Group; bubbles: Mesh[]; mush: Object3D; rice: Object3D; broth: Mesh; fat: Mesh[];
  /** What's being thrown, held together; and the dotted arc it'll fly along, while it's aimed. */
  hand: Group; dots: Mesh[];
}
let set: Set | null = null;
/** The prep board's top, along its length (from the knife: it runs on well past both sides of the close shot), and
 *  the bamboo basket at its left end the cut pieces go into. */
const BOARD_L = -1.02, BOARD_R = 1.62;
const ZARU = V(BOARD.x - 0.8, BOARD.y + 0.031, BOARD.z);
/** Where piece `i` lies in the basket: heaped up in a spiral. */
const slot = (i: number) => {
  const a = i * 2.4, r = 0.17 * Math.sqrt((i + 0.5) / PIECES.length), p = set!.pieces[i];
  return V(ZARU.x + Math.cos(a) * r, ZARU.y + 0.012 + (p.userData.y - 0.031) + (i % 3) * 0.025, ZARU.z + Math.sin(a) * r * 0.8);
};
/** Where the mushroom and the rice wait on the board till it's their turn, right of the knife. */
const MUSH_AT = V(BOARD.x + 0.8, BOARD.y + 0.07, BOARD.z - 0.05), RICE_AT = V(BOARD.x + 1.05, BOARD.y + 0.07, BOARD.z + 0.03);
/** How many dots the aimed throw's arc is drawn with, and how high a throw flies (metres over the straight line). */
const AIM_DOTS = 22, ARC = 0.55;
/** Where along a throw from `a` to `b` it is `k` of the way (0 to 1): up in an arc between them. */
const arcAt = (a: Vector3, b: Vector3, k: number, out = V(0, 0, 0)) => { out.lerpVectors(a, b, k); out.y += Math.sin(k * Math.PI) * ARC; return out; };
/** Draws the dotted arc a throw from `a` would fly to `b`, the dots marching along it (`t`: seconds), in its colour
 *  for landing in the pot or not; none for `b` null. */
function aimArc(a: Vector3 | null, b: Vector3 | null, t = 0, inPot = true) {
  set!.dots.forEach((d, j) => {
    d.visible = !!a && !!b;
    if (!a || !b) return;
    const k = (j + (t * 1.6) % 1) / AIM_DOTS;
    arcAt(a, b, k, d.position);
    d.material = (inPot ? d.userData.in : d.userData.out) as MeshBasicMaterial;
    // (smaller at the hand, bigger coming down onto the stew)
    d.scale.setScalar(0.015 + 0.01 * k);
  });
}
const hops: { o: Object3D; a: Vector3; b: Vector3; t: number; up: number; dur: number; then?: () => void }[] = [];
/** `o` hops off to `to` (in the world) in an arc `up` high, over `dur` seconds (a third of one), after `wait`; `then`
 *  when it's there. */
function hop(o: Object3D, to: Vector3, up = 0.16, { dur = 0.34, wait = 0, then }: { dur?: number; wait?: number; then?: () => void } = {}) {
  const a = o.getWorldPosition(V(0, 0, 0));
  set!.g.add(o); o.position.copy(a); o.visible = true;
  hops.push({ o, a, b: to.clone(), t: -wait / dur, up, dur, then });
}
function updHops(dt: number) {
  for (let j = hops.length - 1; j >= 0; j--) {
    const h = hops[j];
    h.t = Math.min(1, h.t + dt / h.dur);
    if (h.t < 0) continue;
    h.o.position.lerpVectors(h.a, h.b, h.t); h.o.position.y += Math.sin(h.t * Math.PI) * h.up;
    if (h.t >= 1) { hops.splice(j, 1); h.then?.(); }
  }
}
const cabbageRib = new MeshLambertMaterial({ color: 0xE8EFCB }), cabbageLeaf = new MeshLambertMaterial({ color: 0x8FC46A });
const CARROT = new MeshLambertMaterial({ color: 0xE8833A }), TOFU = new MeshLambertMaterial({ color: 0xF6F0DC });
/** Piece `i` of a thing on the board, `len` long and `d` across, in the stew's own colours: a napa cabbage's pale ribs
 *  under its leaves, a carrot tapering to its tip (its leaves at the far end), tofu, and the tuna's (from `fish`, `at`
 *  along the block). Its middle's `y` above the board (whose top is 0.031 up), its top `top`. */
function piece(k: Cut, i: number, len: number, d: number, fish: (at: number, len: number) => Material[], at: number) {
  const g = new Group();
  let y = 0.066, top = 0.104;
  if (k === 'cabbage') {
    add(g, mesh(rbox(len - 0.004, 0.06, d, 0.02), cabbageRib, 0, -0.019, 0, true));
    add(g, mesh(rbox(len - 0.002, 0.034, d * 0.94, 0.015), cabbageLeaf, 0, 0.026, -0.004, true));
    y = 0.08; top = 0.126;
  } else if (k === 'carrot') {
    const [a, b] = i ? [0.034, 0.043] : [0.022, 0.034];
    const c = add(g, mesh(new CylinderGeometry(a, b, len - 0.004, 12), CARROT, 0, 0, 0, true)); c.rotation.z = Math.PI / 2;
    if (i) add(g, mesh(new CylinderGeometry(0.012, 0.02, 0.05, 6), 0x5E9E3E, len / 2 + 0.02, 0.004, 0)).rotation.z = Math.PI / 2;
    y = 0.031 + 0.04; top = 0.031 + 0.083;
  } else if (k === 'tofu') {
    add(g, mesh(rbox(len - 0.006, 0.08, d, 0.012), TOFU, 0, 0, 0, true));
    y = 0.071; top = 0.111;
  } else add(g, mesh(rbox(len, 0.07, d, 0.012), fish(at, len), 0, 0, 0, true));
  g.userData = { k, y, top };
  return g;
}
/** The set, built the first time the show's on: the long prep board on its stand, the knife, the row of things to
 *  cut, the basket, the stew's own top, the seasonings and a ladle. */
function build(): Set {
  const g = add(cellar, new Group());
  // the prep stand and its long hinoki board, in front of the ledge
  const mid = BOARD.x + (BOARD_L + BOARD_R) / 2, len = BOARD_R - BOARD_L;
  add(g, mesh(rbox(len - 0.3, 0.86, 0.38, 0.04), 0x5E3B2C, mid, BOARD.y - 0.46, BOARD.z, true));
  add(g, mesh(rbox(len, 0.06, 0.46, 0.025), 0xBF9A64, mid, BOARD.y - 0.0, BOARD.z, true));
  add(g, mesh(rbox(len - 0.16, 0.012, 0.03, 0.005), 0xC9AE7A, mid, BOARD.y + 0.031, BOARD.z + 0.19));
  // a red line across the board under the knife: where a gold line wants to be when you tap
  const mark = add(g, mesh(G.box, unlit(0xD9342B), BOARD.x, BOARD.y + 0.032, BOARD.z)); mark.scale.set(0.01, 0.002, 0.44);
  // the knife: a long steel blade along the board's depth, its wooden handle towards the camera
  const knife = add(g, new Group());
  add(knife, mesh(rbox(0.022, 0.13, 0.34, 0.008), STEEL, 0, 0.065, -0.04, true));
  add(knife, mesh(rbox(0.024, 0.014, 0.34, 0.004), 0x9AA4AC, 0, 0.13, -0.04));
  add(knife, mesh(rbox(0.03, 0.04, 0.03, 0.008), 0x3E3E44, 0, 0.075, 0.145));
  add(knife, mesh(rbox(0.034, 0.046, 0.17, 0.016), 0x5B3424, 0, 0.075, 0.245, true));
  // the row: the cabbage, the carrot and the tofu, then the block of tuna, end to end, a gold line over each cut
  const row = add(g, new Group());
  // (the tuna off the loin, cured, in the cured fillet's colours: a slice and the rest, the top picture running on from
  // one to the other)
  const { tex } = canvasTex(256, 64, sakuFace), side = new MeshLambertMaterial({ color: 0x7A4626 }), front = new MeshLambertMaterial({ color: 0x8A4E2C });
  const block = ROW[3].lens.reduce((a, l) => a + l, 0);
  const fish = (at: number, len: number) => {
    const t = tex.clone(); t.repeat.set(len / block, 1); t.offset.set(at / block, 0); t.needsUpdate = true;
    return [side, side, new MeshLambertMaterial({ map: t }), side, front, side];
  };
  const pieces = PIECES.map(p => {
    const r = ROW[p.item], o = add(row, piece(r.k, p.n, p.len, r.d, fish, r.lens.slice(0, p.n).reduce((a, l) => a + l, 0)));
    o.position.set(p.x, Number(o.userData.y), 0);
    return o as Object3D;
  });
  const guides = LINES.map(l => {
    const r = ROW[PIECES[l.i].item], gl = add(row, new Group());
    gl.position.set(l.x, Number(pieces[l.i].userData.top) + 0.003, 0);
    // (each line its own paint: it lights up while it's under the knife)
    const paint = unlit(0xE8B84A);
    for (const z of [-r.d / 3, 0, r.d / 3]) add(gl, mesh(G.box, paint, 0, 0, z)).scale.set(0.012, 0.004, r.d / 4);
    gl.userData.paint = paint;
    return gl;
  });
  // the bamboo basket at the board's left end
  const zaru = add(g, new Group()); zaru.position.copy(ZARU);
  add(zaru, mesh(new CylinderGeometry(0.26, 0.2, 0.07, 24, 1, true), new MeshLambertMaterial({ color: 0xC9A86A, side: DoubleSide }), 0, 0.035, 0, true));
  add(zaru, mesh(new CylinderGeometry(0.2, 0.2, 0.008, 24), 0xB8955A, 0, 0.004, 0));
  add(zaru, mesh(new TorusGeometry(0.26, 0.013, 5, 28), 0xA27B45, 0, 0.07, 0)).rotation.x = Math.PI / 2;
  for (let k = 0; k < 6; k++) add(zaru, mesh(new TorusGeometry(0.205 + k * 0.009, 0.003, 3, 28), 0xA9874F, 0, 0.012 + k * 0.01, 0)).rotation.x = Math.PI / 2;
  // where a throw's going to land, while it's aimed: a shadow on the stew
  const target = add(g, new Group());
  add(target, mesh(new CylinderGeometry(0.11, 0.11, 0.004, 20), new MeshBasicMaterial({ color: 0x2A1810, transparent: true, opacity: 0.45, depthWrite: false })));
  // the seasonings: a salt shaker, a bottle of soy, a tub of miso with its paddle
  const salt = new Group();
  add(salt, mesh(new CylinderGeometry(0.055, 0.06, 0.17, 12), 0xF4F1EA, 0, 0, 0, true));
  add(salt, mesh(new CylinderGeometry(0.058, 0.058, 0.04, 12), 0x8A99A6, 0, 0.1, 0));
  const soy = new Group();
  add(soy, mesh(new CylinderGeometry(0.055, 0.06, 0.2, 12), 0x3A1E14, 0, 0, 0, true));
  add(soy, mesh(new CylinderGeometry(0.025, 0.045, 0.06, 10), 0x3A1E14, 0, 0.13, 0));
  add(soy, mesh(new CylinderGeometry(0.03, 0.03, 0.04, 10), 0xC0392B, 0, 0.18, 0));
  add(soy, mesh(new CylinderGeometry(0.0565, 0.0605, 0.08, 12), 0xF4EEDF, 0, 0.0, 0));
  const miso = new Group();
  add(miso, mesh(new CylinderGeometry(0.1, 0.09, 0.09, 14), 0xB5844A, 0, 0, 0, true));
  add(miso, mesh(new CylinderGeometry(0.092, 0.092, 0.01, 14), 0xC98A3C, 0, 0.04, 0));
  add(miso, mesh(rbox(0.03, 0.2, 0.012, 0.005), 0x8A5A3B, 0.03, 0.1, 0)).rotation.z = -0.3;
  const shakers = [salt, soy, miso].map(s => add(g, s));
  // a ladle of its own, to stir with (the pot's own one is put away while the show's on)
  const ladle = add(g, new Group());
  add(ladle, mesh(G.sphere, 0x9AA4AC, 0, 0, 0)).scale.set(0.13, 0.06, 0.13);
  const handle = add(ladle, mesh(G.rope, 0x8A5A3B, 0, 0.45, 0)); handle.scale.set(1.3, 0.95, 1.3);
  // the stew's top and what's drawn on it, and bubbles: chunky ones, of twenty flat faces
  const broth = add(g, brothMesh());
  drawnParts(g);
  const bubble = apart(() => new IcosahedronGeometry(1, 0), dice(0xB0B));
  const bubbles = Array.from({ length: 12 }, (_, j) => { const b = add(g, mesh(bubble, 0xF6E2BE, 0, 0, 0)); b.visible = false; b.rotation.y = j * 1.3; b.userData.t = Math.random(); return b; });
  // (and patches of golden fat floating on it, the same scatter every time: one flat, uneven six-sided shape, each
  // turned and stretched its own way)
  const fatMat = new MeshLambertMaterial({ color: 0xF5C858 });
  const edge = dice(0xFA7), patch: number[] = [0, 0, 0], fan: number[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k + (edge() - 0.5) * 0.5) / 6 * Math.PI * 2, r = 0.7 + edge() * 0.5;
    patch.push(Math.cos(a) * r, 0, Math.sin(a) * r); fan.push(0, 1 + (k + 1) % 6, 1 + k);
  }
  const disc = shape(patch, fan);
  const fat = Array.from({ length: 16 }, (_, j) => {
    const d = add(g, mesh(disc, fatMat, 0, 0, 0)), w = 0.016 + ((j * 0.37) % 1) * 0.03;
    d.scale.set(w, 1, w * 0.85); d.rotation.y = j * 1.9; d.receiveShadow = false;
    d.userData = { a: j * 2.4, r: 0.1 + ((j * 0.61) % 1) * 0.6, v: (j % 2 ? 1 : -1) * (0.02 + (j % 5) * 0.01) };
    return d;
  });
  // the mushroom and the handful of dried rice that are thrown in after the rest
  const mush = add(g, fit(newMushroom(), 0.2, 0.17, 0.2)), rice = add(g, driedRice());
  for (const o of [mush, rice]) { o.visible = false; o.userData.sc = o.scale.clone(); o.userData.ry = o.rotation.y; }
  const hand = add(g, new Group());
  // (the arc's dots: cream while it'd land in the pot, red while it'd miss)
  const dotIn = new MeshBasicMaterial({ color: 0xFFF8E6, transparent: true, opacity: 0.95, depthWrite: false });
  const dots = Array.from({ length: AIM_DOTS }, () => {
    const d = add(g, new Mesh(G.sphere, dotIn)); d.visible = false; d.renderOrder = 3;
    d.userData.out = new MeshBasicMaterial({ color: 0xE0533F, transparent: true, opacity: 0.95, depthWrite: false });
    d.userData.in = dotIn;
    return d;
  });
  g.visible = false;
  return { g, knife, row, pieces, guides, target, shakers, ladle, bubbles, mush, rice, broth, fat, hand, dots };
}

// ---------- the steps ----------
interface Step {
  name: string; kanji: string; cap: string; shot: keyof typeof SHOTS;
  stars: number; done: boolean;
  /** Holds started while the step's name is up carry on into it. */
  hold?: boolean;
  start(): void; update(dt: number): void;
  down?(x: number, y: number): void; move?(x: number, y: number): void; up?(x: number, y: number): void;
  /** Space or E (instead of the pointer). */
  key?(): void;
  /** The show's left half way: what's under way is settled as it stands (a throw in the air lands, a pour stops), so
   *  carrying on later can't play it again. */
  leave?(): void;
  /** Carrying on past it (it was played before): the set as it left it. */
  settle?(): void;
}
/** Each step's stars, from what it's scored (ShowRun's got): the cuts' and the throws' scores averaged (three stars for
 *  all of them in the middle), the pours' added up, and the stir's share of its seconds in the band. */
const STARS = [
  (got: number[]) => Math.round(got.slice(0, LINES.length).reduce((a, x) => a + Math.max(0, x), 0) / LINES.length * 3),
  (got: number[]) => (got.length ? Math.round(got.reduce((a, x) => a + x, 0) / got.length * 3) : 0),
  (got: number[]) => Math.round(got.reduce((a, x) => a + x, 0)),
  (got: number[]) => { const f = (got[1] ?? 0) / STIR_S; return f >= 0.75 ? 3 : f >= 0.5 ? 2 : f >= 0.25 ? 1 : 0; },
];
/** A word from the show at `at` in the world (Clean! Bullseye! Too much!): gold for a hit, red for a miss. */
function callout(text: string, at: Vector3, score: number, big = false) {
  const el = document.createElement('div');
  el.className = `shPop${score >= 1 ? ' top' : score > 0 ? '' : ' miss'}${big ? ' big' : ''}`;
  el.textContent = text;
  const p = at.clone().project(camera);
  el.style.left = `${(p.x + 1) / 2 * 100}%`; el.style.top = `${(1 - p.y) / 2 * 100}%`;
  ui.pops.append(el);
  setTimeout(() => el.remove(), 1000);
}
const shake = { t: 0 };

/** The cut: the row slides along under the knife (a line through each vegetable, two through the tuna), and each line's
 *  cut or missed once (`got`: their scores, -1 for one still to come, kept by the run); what's gone by hops off into
 *  the basket. Left half way, what's cut stays cut and what's missed stays missed; the row comes back along for the
 *  lines still to come. */
function cutStep(s: Set, got: number[]): Step {
  for (let j = got.length; j < LINES.length; j++) got.push(-1);
  const cuts = LINES.map((_, j) => ({ done: got[j] >= 0, cut: got[j] > 0, score: Math.max(0, got[j]) }));
  const mark = (j: number, score: number) => { const c = cuts[j]; c.done = true; c.cut = score > 0; c.score = score; got[j] = score; };
  const off = PIECES.map(() => false);
  let t = 0, chop = 0, end = 0, swept = false;
  const knifeX = BOARD.x;
  const rowX = () => BOARD.x + ROW_FROM - CUT_V * t;
  const lineX = (j: number) => rowX() + LINES[j].x;
  const toBasket = (i: number) => { if (!off[i]) { off[i] = true; hop(s.pieces[i], slot(i)); } };
  /** Where the cut's words go up: left of the knife, over what's been cut and going away, so they never cover the next
   *  line coming in from the right. */
  const SAY = V(knifeX - 0.24, BOARD.y + 0.2, BOARD.z - 0.04);
  function tap() {
    if (chop > 0.4) return;
    chop = 1;
    const open = cuts.map((c, j) => ({ c, j })).filter(x => !x.c.done);
    if (!open.length) return;
    let best = open[0], err = Infinity;
    for (const o of open) { const e = Math.abs(lineX(o.j) - knifeX); if (e < err) { err = e; best = o; } }
    const at = V(knifeX, BOARD.y + 0.12, BOARD.z);
    if (err >= RAGGED) { callout('Miss', SAY, 0); return; }
    const c = best.c;
    mark(best.j, err < CLEAN ? 1 : err < GOOD ? 0.6 : 0.2);
    callout(c.score === 1 ? 'Clean!' : c.score > 0.5 ? 'Good' : 'Ragged', SAY, c.score, c.score === 1);
    chipsFx(at);
    shake.t = 0.12;
    s.guides[best.j].visible = false;
  }
  return {
    name: 'Cut', kanji: '切', cap: 'Tap when a gold line lights up', shot: 'cut', stars: 0, done: false,
    start() {
      s.row.visible = s.knife.visible = true;
      s.pieces.forEach((p, i) => { s.row.add(p); p.visible = true; p.position.set(pieceX(got, i), Number(p.userData.y), 0); p.rotation.set(0, 0, 0); });
      s.guides.forEach((l, j) => { l.visible = !cuts[j].done; });
      s.row.position.set(rowX(), BOARD.y, BOARD.z);
      s.knife.position.set(knifeX, BOARD.y + 0.2, BOARD.z);
    },
    update(dt) {
      t += dt; chop = Math.max(0, chop - dt * 5.5);
      s.row.position.x = rowX();
      // (a cut opens its thing there: the piece that's through the knife is pushed on away from it, and what's still to
      // cut stays put, so the next line comes up to the knife just as it was going to; well past it, into the basket)
      s.pieces.forEach((p, i) => {
        if (off[i]) return;
        p.position.x = pieceX(got, i);
        if (rowX() + p.position.x < knifeX - 0.42) toBasket(i);
      });
      // the knife comes down and goes back up
      s.knife.position.y = BOARD.y + 0.035 + 0.17 * (1 - Math.sin((1 - chop) * Math.PI) * (chop > 0 ? 1 : 0));
      cuts.forEach((c, j) => { if (!c.done && lineX(j) < knifeX - RAGGED) { mark(j, 0); callout('Missed', SAY, 0); } });
      // a line under the knife, near enough for a good cut, lights up and stands out: tap now
      s.guides.forEach((l, j) => {
        const lit = !cuts[j].done && Math.abs(lineX(j) - knifeX) < GOOD;
        (l.userData.paint as MeshBasicMaterial).color.setHex(lit ? 0xFFF8DC : 0xE8B84A);
        l.scale.set(lit ? 1.8 : 1, lit ? 2.5 : 1, 1);
      });
      if (t > CUT_S + 0.3) cuts.forEach((c, j) => { if (!c.done) mark(j, 0); });
      // the last line done, what's left on the board is swept into the basket too
      if (cuts.every(c => c.done)) {
        if (!swept) { swept = true; PIECES.forEach((_, i) => toBasket(i)); }
        if ((end += dt) > 0.6) this.done = true;
      }
      if (this.done) this.stars = STARS[0](got);
    },
    down: tap,
  };
}

/** The throw: what was cut off each thing, one at a time (a thing whose line was missed goes in whole), the cabbage
 *  first and the tuna last, then a mushroom (once the grow room's open) and a handful of dried rice: six throws, five
 *  before the grow room; then the rest of each thing is tipped in from the basket. Each hops up from the basket
 *  onto the board right of the knife to be thrown, and what goes in sinks into the stew. `got`: each throw's score,
 *  kept by the run, so carrying on starts at the next one. */
function throwStep(s: Set, cut: number[], got: number[]): Step {
  type Hand = { parts: Object3D[]; offs: Vector3[]; up: boolean };
  let hands: Hand[] = [];
  let i = got.length, t = 0, wait = 0;
  let st: 'hop' | 'ready' | 'fly' | 'wait' | 'tip' = 'ready';
  /** What's left in the basket once every throw's made: the rest of each thing cut. */
  let rest: Object3D[] = [];
  let drag: { x: number; y: number } | null = null, fly: { a: Vector3; b: Vector3; t: number } | null = null;
  /** Where it'll land, while it's aimed (anywhere on the stew's level, in the pot or not). */
  let aimAt: Vector3 | null = null;
  /** Where each piece is held to be thrown: on the board, right of the knife. */
  const REST = V(BOARD.x + 0.32, BOARD.y + 0.031, BOARD.z + 0.04);
  /** What was cut off each thing, one throw each: the piece off its end (up to its first line that was cut), or, no
   *  line through it cut, the whole thing. */
  function cutPieces(): Hand[] {
    return ROW.map((_, item) => {
      const all = PIECES.flatMap((p, k) => (p.item === item ? [k] : []));
      const first = LINES.findIndex((l, j) => PIECES[l.i].item === item && cut[j] > 0);
      const ids = first < 0 ? all : all.filter(k => k <= LINES[first].i), whole = ids.reduce((a, id) => a + PIECES[id].len, 0);
      let x = -whole / 2;
      const offs = ids.map(id => { const o = V(x + PIECES[id].len / 2, s.pieces[id].userData.y - 0.031, 0); x += PIECES[id].len; return o; });
      return { parts: ids.map(id => s.pieces[id]), offs, up: true };
    });
  }
  /** The board and the stew as they are with `n` thrown: those in the stew (or gone), the rest waiting. */
  function lay(n: number) {
    s.row.visible = s.knife.visible = false;
    hands = [...cutPieces(),
      ...(growOpen() ? [{ parts: [s.mush], offs: [V(0, 0.039, 0)], up: true }] : []), { parts: [s.rice], offs: [V(0, 0.039, 0)], up: false }];
    s.mush.visible = growOpen(); s.rice.visible = true;
    s.g.add(s.mush); s.mush.position.copy(MUSH_AT);
    s.g.add(s.rice); s.rice.position.copy(RICE_AT);
    s.pieces.forEach((p, k) => { s.g.add(p); p.visible = true; p.position.copy(slot(k)); p.rotation.set(0, k * 1.3, 0); });
    hands.slice(0, n).forEach((h, j) => {
      if (!(got[j] > 0)) { h.parts.forEach(o => { o.visible = false; }); return; }
      const a = rnd(0, 6), r = rnd(0, 0.4);
      h.parts.forEach(o => drown(o, POT.x + Math.cos(a) * r + rnd(-0.1, 0.1), POT.z + Math.sin(a) * r + rnd(-0.1, 0.1), h.up, true));
    });
    const thrown = hands.flatMap(h => h.parts);
    rest = s.pieces.filter(p => !thrown.includes(p));
    // (every throw made: what was left in the basket went in after them)
    if (n >= hands.length) rest.forEach((o, k) => { const [x, z] = tipAt(k); drown(o, x, z, true, true); });
  }
  /** Where in the stew the basket's `k`th leftover goes. */
  const tipAt = (k: number) => { const a = k * 2.1 + 0.4, r = 0.22 + (k % 3) * 0.13; return [POT.x + Math.cos(a) * r, POT.z + Math.sin(a) * r]; };
  /** Every throw made, the basket's tipped into the pot: what's left of each thing flies in after the rest, one
   *  after another, and sinks. (It's not scored: it just all goes in.) */
  function tip() {
    st = 'tip';
    rest.forEach((o, k) => {
      const [x, z] = tipAt(k);
      hop(o, V(x, STEW_Y + 0.02, z), 0.55, {
        dur: 0.5, wait: k * 0.14,
        then: () => { wave(x, z, 0.03, !isHigh()); splashFx({ x, z }, STEW_Y); drown(o, x, z); },
      });
    });
  }
  const finish = () => { this_.stars = STARS[1](got); this_.done = true; };
  function next() {
    if (i >= hands.length) { if (rest.length) tip(); else finish(); return; }
    const h = hands[i];
    h.parts.forEach((o, k) => { o.rotation.set(0, 0, 0); hop(o, REST.clone().add(h.offs[k]), 0.22); });
    st = 'hop';
  }
  /** The next one's on the board: held (a joined run together), to drag and throw. */
  function grab() {
    const h = hands[i];
    s.hand.position.copy(REST); s.hand.rotation.set(0, 0, 0);
    h.parts.forEach((o, k) => { s.hand.add(o); o.position.copy(h.offs[k]); });
    st = 'ready';
  }
  /** What's in the air comes down where it was aimed: in the pot, and the nearer its middle the better. */
  function land() {
    if (!fly) return;
    const h = hands[i], d = Math.hypot(fly.b.x - POT.x, fly.b.z - POT.z) / STEW_R, inPot = d < 1;
    const sc = !inPot ? 0 : d < 0.35 ? 1 : 0.6;
    got.push(sc);
    callout(sc === 1 ? 'Bullseye!' : sc ? 'In!' : 'Splash!', fly.b.clone().setY(STEW_Y + 0.25), sc, sc === 1);
    if (inPot) {
      // (on High the splash draws its own ring: fx.ts)
      splashFx({ x: fly.b.x, z: fly.b.z }, STEW_Y);
      wave(fly.b.x, fly.b.z, 0.045, !isHigh());
      // (a joined run lands a little apart)
      h.parts.forEach((o, k) => drown(o, fly!.b.x + h.offs[k].x * 0.7 + rnd(-0.05, 0.05), fly!.b.z + rnd(-0.08, 0.08), h.up));
    } else h.parts.forEach(o => { s.g.add(o); o.visible = false; });
    fly = null;
    st = 'wait'; wait = 0.3;
  }
  const this_: Step = {
    name: 'Throw', kanji: '投', cap: 'Drag up to aim, let go', shot: 'throw', stars: 0, done: false,
    start() { s.target.visible = false; aimArc(null, null); lay(i); next(); },
    settle() { lay(Infinity); },
    update(dt) {
      t += dt;
      if (st === 'hop' && !hops.some(x => hands[i].parts.includes(x.o))) grab();
      else if (st === 'tip') { if (!hops.some(x => rest.includes(x.o))) finish(); }
      else if (st === 'fly' && fly) {
        fly.t = Math.min(1, fly.t + dt / 0.55);
        const k = fly.t;
        arcAt(fly.a, fly.b, k, s.hand.position);
        s.hand.rotation.x += dt * 9; s.hand.rotation.z += dt * 5;
        if (k >= 1) land();
      } else if (st === 'wait' && (wait -= dt) <= 0) { i++; next(); }
      else if (st === 'ready' && !drag) s.hand.position.y = REST.y + Math.abs(Math.sin(t * 5)) * 0.03;
      // while it's aimed, the dotted arc it'll fly along, from where it's held to where it'll land
      aimArc(drag && aimAt ? s.hand.position : null, drag ? aimAt : null, t, !!aimAt && Math.hypot(aimAt.x - POT.x, aimAt.z - POT.z) < STEW_R);
    },
    down(x, y) { if (st === 'ready') drag = { x, y }; },
    move(x, y) {
      if (!drag || st !== 'ready') return;
      // (it follows the finger a little, up off the board, and its shadow shows where it'd land)
      const dy = clamp((drag.y - y) / viewSize.h, 0, 0.2);
      s.hand.position.set(REST.x + clamp((x - drag.x) / viewSize.w, -0.15, 0.15) * 0.8, REST.y + dy * 0.6, REST.z - dy * 0.4);
      const b = y < drag.y - 14 ? onStew(drag.x + (x - drag.x) * 2.7, drag.y + (y - drag.y) * 2.7) : null;
      s.target.visible = !!b && Math.hypot(b.x - POT.x, b.z - POT.z) < STEW_R;
      if (b) s.target.position.set(b.x, STEW_Y + stewH(b.x, b.z) + 0.012, b.z);
      aimAt = b;
    },
    up(x, y) {
      if (!drag || st !== 'ready') { drag = null; return; }
      const dx = x - drag.x, dy = y - drag.y, from = drag;
      drag = null; s.target.visible = false; aimAt = null; aimArc(null, null);
      // where the drag points, carried on 2.7 times as far
      if (dy > -14) { s.hand.position.copy(REST); callout('Drag it up', REST.clone().setY(REST.y + 0.25), 0.5); return; }
      const b = onStew(from.x + dx * 2.7, from.y + dy * 2.7);
      if (!b) return;
      fly = { a: s.hand.position.clone(), b, t: 0 };
      st = 'fly';
    },
    leave() {
      land();
      if (got.length >= hands.length) finish();
    },
  };
  return this_;
}

interface Season { name: string; color: number; size: number; c: number; level: number; score: number | null }
/** The seasoning: salt, soy and miso, each poured to its line once (`got`: their scores; `lines`: where the lines are,
 *  rolled once a show, both kept by the run). Each turns the stew its colour as it goes in. */
function seasonStep(s: Set, got: number[], lines: number[]): Step {
  for (let j = lines.length; j < 3; j++) lines.push(rnd(0.42, 0.78));
  // (one poured before, the show left since: it went in about to its line)
  const kinds: Season[] = [['Salt', 0xFFFFFF, 0.014], ['Soy', 0x3A1E14, 0.02], ['Miso', 0xB8772F, 0.03]].map(([name, color, size], j) =>
    ({ name: name as string, color: color as number, size: size as number, c: lines[j], level: j < got.length ? lines[j] : 0, score: got[j] ?? null }));
  let i = got.length, held = 0, wait = 0, tilt = 0, drip = 0;
  let st: 'ready' | 'pour' | 'wait' = 'ready';
  const HANG = V(POT.x + 0.12, CY + 1.95, POT.z + 0.2);
  const show = () => { s.shakers.forEach((m, j) => { m.visible = j === i; m.position.copy(HANG); m.rotation.set(0, 0, 0); }); meter(kinds[i]); };
  function stop() {
    if (st !== 'pour') return;
    const k = kinds[i], d = Math.abs(k.level - k.c);
    k.score = d < 0.025 ? 1 : d < 0.07 ? 0.6 : d < 0.13 ? 0.2 : 0;
    got.push(k.score);
    callout(k.score === 1 ? 'Perfect!' : k.score > 0.5 ? 'Good' : k.score > 0 ? 'A bit off' : k.level > k.c ? 'Too much!' : 'Too little',
      V(POT.x, STEW_Y + 0.35, POT.z), k.score, k.score === 1);
    st = 'wait'; wait = 0.6;
  }
  return {
    name: 'Season', kanji: '味', cap: 'Hold to pour, let go in the band', shot: 'season', stars: 0, done: false, hold: true,
    start() { s.target.visible = false; show(); },
    update(dt) {
      const k = kinds[i], m = s.shakers[i];
      tilt = lerp(tilt, st === 'pour' ? 1 : 0, Math.min(1, dt * 12));
      m.rotation.z = tilt * 2.3; m.position.y = HANG.y + tilt * 0.08;
      if (st === 'pour') {
        held += dt;
        k.level = Math.min(1, k.level + (0.16 + 0.6 * held) * dt);
        const mouth = effectOrigin.set(0, 0.13, 0).applyEuler(m.rotation).add(m.position);
        pourFx(mouth, k.color, k.name === 'Salt' ? 3 : 2, k.size);
        // (where it goes in, the stew rings and takes its colour, the more the more's poured)
        seasoned(kinds.map(q => q.level), B.now);
        if ((drip -= dt) <= 0) { drip = 0.08; wave(mouth.x - 0.05, mouth.z, 0.007); }
        if (k.level >= 1) stop();
      } else if (st === 'wait' && (wait -= dt) <= 0) {
        i++; held = 0; tilt = 0;
        if (i >= kinds.length) { this.stars = STARS[2](got); this.done = true; meter(null); s.shakers.forEach(x => { x.visible = false; }); }
        else { st = 'ready'; show(); }
      }
      if (!this.done) meter(kinds[i]);
    },
    down() {
      if (st !== 'ready') return;
      st = 'pour'; held = 0;
      // (the colour spreads out from under the pour: what it was so far is what it is now)
      const mouth = effectOrigin.set(0, 0.13, 0).applyEuler(s.shakers[i].rotation).add(s.shakers[i].position);
      if (B.dye) B.was.copy(B.now);
      B.dye = { x: mouth.x - 0.05, z: mouth.z, t: B.t };
    },
    up: stop,
    leave() {
      stop();
      if (got.length >= kinds.length) { this.stars = STARS[2](got); this.done = true; }
    },
  };
}

/** The stir: five seconds of circling in the band, from the first press on the soup (`got`: the seconds stirred and the
 *  seconds of them in the band, kept by the run: carrying on, the ladle's taken up again and the clock goes on). The
 *  stew whirls round with the ladle, and what went in comes back up. */
function stirStep(s: Set, got: number[]): Step {
  if (got.length < 2) got.splice(0, got.length, 0, 0);
  let acc = 0, speed = 0, last: number | null = null, ang = -Math.PI / 2, on = false, idle = 0, spin = 0, wake = 0;
  const toScreen = (x: number, z: number) => { const p = V(x, STEW_Y, z).project(camera); return { x: (p.x + 1) / 2 * viewSize.w, y: (1 - p.y) / 2 * viewSize.h }; };
  const centre = () => toScreen(POT.x, POT.z);
  // (the band drifts a little and slowly, and it's wide: a finger's circles are never even)
  const band = () => 0.5 + Math.sin(got[0] * 0.8) * 0.08;
  const this_: Step = {
    name: 'Stir', kanji: '混', cap: 'Press the soup, then circle round', shot: 'stir', stars: 0, done: false,
    start() { s.ladle.visible = true; stirring = true; boil(0, band(), ''); },
    update(dt) {
      idle += dt;
      // (nothing counts till the ladle's been taken up, on the soup)
      if (on) got[0] += dt;
      const t = got[0];
      const inst = acc / Math.max(dt, 1e-3); acc = 0;
      // (smoothed over about half a second, so an uneven circle or a frame without a move doesn't jolt the boil)
      speed += (inst - speed) * Math.min(1, dt * 2);
      speed *= Math.exp(-dt * 0.3);
      // (full boil at 1.6 turns a second: the band's middle, under one, is a pace a mouse keeps up too)
      const lv = clamp(speed / (Math.PI * 2 * 1.6), 0, 1.15), c = band(), ok = Math.abs(lv - c) < STIR_BAND;
      if (on && t > STIR_GRACE && t <= STIR_GRACE + STIR_S && ok) got[1] += dt;
      boil(lv, c, !on ? '' : t > STIR_GRACE ? (ok ? 'Nice simmer' : lv < c ? 'Faster!' : 'Boiling over!') : '');
      // the stew goes round with the ladle and dips in the middle, simmering the harder the harder it boils, and what
      // went in comes back up as it's stirred
      B.whirl = lv; B.boil = 0.15 + lv * 0.85; B.swirl += speed * dt * 0.35;
      B.rise = Math.max(B.rise, clamp(t / (STIR_GRACE + STIR_S) * 1.4, 0, 1));
      // the ladle goes round with the finger (and till it's taken up, it bobs where it lies, asking to be), leaving a wake
      if (last == null) ang += speed * dt;
      const lx = POT.x + Math.cos(ang) * 0.42, lz = POT.z + Math.sin(ang) * 0.42;
      s.ladle.position.set(lx, STEW_Y + stewH(lx, lz) + 0.02 + (on ? 0 : Math.abs(Math.sin(idle * 4)) * 0.05), lz);
      s.ladle.rotation.set(Math.sin(ang) * 0.5, 0, -Math.cos(ang) * 0.5);
      if (lv > 0.05 && (wake -= dt) <= 0) { wake = 0.12; wave(lx, lz, 0.004 + lv * 0.008); }
      if (t >= STIR_GRACE + STIR_S) {
        this_.stars = STARS[3](got);
        callout(`${Math.round(got[1] / STIR_S * 100)}% in the band`, effectOrigin.set(POT.x, STEW_Y + 0.4, POT.z), this_.stars / 3, this_.stars === 3);
        this_.done = true; boil(null); stirring = false; B.rise = 1;
      }
    },
    down(x, y) {
      // (the first press has to be on the soup: that's where the ladle is)
      if (!on) {
        const b = onStew(x, y);
        if (!b || Math.hypot(b.x - POT.x, b.z - POT.z) > STEW_R) { callout('On the soup!', V(POT.x, STEW_Y + 0.3, POT.z), 0.5); return; }
        on = true;
        wave(b.x, b.z, 0.02);
      }
      const c = centre();
      last = Math.hypot(x - c.x, y - c.y) > 4 ? Math.atan2(y - c.y, x - c.x) : null;
    },
    move(x, y) {
      if (!on) return;
      const c = centre(), a = Math.atan2(y - c.y, x - c.x);
      // (right over the middle the angle swings wildly for a tiny move: it doesn't count there)
      if (Math.hypot(x - c.x, y - c.y) < 24) { last = null; return; }
      if (last == null) { last = a; return; }
      let d = a - last;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      acc += Math.min(Math.abs(d), 1); last = a;
      // (the screen's y runs down, the world's z towards the camera: the same way round)
      ang = a;
    },
    // (letting go doesn't stop it: the ladle goes on following the mouse; a finger lifted just leaves it there)
    up() { /* the next press picks the ladle up where it's pointed */ },
    // (each press of the key takes the ladle a step round, on the soup half way out)
    key() {
      const c = centre(), e = toScreen(POT.x + STEW_R / 2, POT.z), r = Math.max(30, Math.hypot(e.x - c.x, e.y - c.y));
      this_.down!(c.x + Math.cos(spin) * r, c.y + Math.sin(spin) * r);
      spin += 1.4;
      this_.move!(c.x + Math.cos(spin) * r, c.y + Math.sin(spin) * r);
    },
    leave() { stirring = false; },
  };
  return this_;
}

// ---------- the broadcast's frame ----------
const $ = (id: string) => document.getElementById(id)!;
const ui = {
  root: $('show'), steps: $('showSteps'), banner: $('showBanner'), pops: $('showPops'), cap: $('showCap'),
  meter: $('showMeter'), boil: $('showBoil'), card: $('showCard'), intro: $('showIntro'), btn: $('cook') as HTMLButtonElement,
  bonus: $('potBonus'),
};
const SEAS = ['Salt', 'Soy', 'Miso'];
function meter(k: Season | null) {
  ui.meter.hidden = !k;
  if (!k) return;
  ui.meter.style.setProperty('--c', String(k.c)); ui.meter.style.setProperty('--lv', String(k.level));
  ui.meter.dataset.k = k.name;
  ui.meter.querySelector('b')!.textContent = k.name;
  ui.meter.querySelectorAll('i.dot').forEach((d, j) => { (d as HTMLElement).dataset.on = String(SEAS[j] === k.name); });
}
function boil(lv: number | null, c = 0.5, msg = '') {
  ui.boil.hidden = lv == null;
  if (lv == null) return;
  ui.boil.style.setProperty('--lv', String(Math.min(1.1, lv) / 1.1)); ui.boil.style.setProperty('--c', String(c / 1.1));
  ui.boil.dataset.ok = String(Math.abs(lv - c) < STIR_BAND);
  ui.boil.querySelector('b')!.textContent = msg;
}
function scoreboard() {
  if (!S) return;
  ui.steps.innerHTML = S.steps.map((st, j) => {
    const on = j === S!.i && (S!.phase === 'banner' || S!.phase === 'play'), done = st.done;
    return `<li class="${on ? 'on' : ''}${done ? ' done' : ''}"><span class="k">${st.kanji}</span><span class="n">${st.name}</span><span class="st">${'★'.repeat(done ? st.stars : 0)}${'☆'.repeat(done ? 3 - st.stars : 3)}</span></li>`;
  }).join('');
}
function bannerFor(st: Step) {
  ui.banner.querySelector('.k')!.textContent = st.kanji;
  ui.banner.querySelector('.w')!.textContent = `${st.name}!`;
  ui.banner.classList.remove('show'); void ui.banner.offsetWidth; ui.banner.classList.add('show');
}

// ---------- the run ----------
const keyWas = V(0, 0, 0);
type Phase = 'in' | 'intro' | 'banner' | 'play' | 'after' | 'result' | 'out';
/** The show on screen: where it is, its steps, and the run they keep their scores in (F.show once it's begun). */
let S: { phase: Phase; t: number; i: number; steps: Step[]; downSent: boolean; run: ShowRun } | null = null;
/** Whether the show's on (the game holds still: game.ts), easing out included. */
export const showing = () => !!S;

/** A run from the start: no step played, no line cut yet. */
const freshRun = (): ShowRun => ({ step: 0, got: [LINES.map(() => -1), [], [], []], lines: [] });
/** Starts the show, or carries on the one left half way (F.show): the game holds still, and the camera cuts in to the
 *  pot. It takes nothing: it's played for the bonus alone. */
export function startShow() {
  if (S || !canShow()) return false;
  set ??= build();
  const s = set;
  s.g.visible = true;
  [s.knife, s.target, s.ladle, ...s.shakers, ...s.dots].forEach(o => { o.visible = false; });
  // the row back on the board, whole, and the stew plain dashi with nothing in it (or as it was left)
  s.row.visible = true;
  s.pieces.forEach((p, i) => { s.row.add(p); p.visible = true; p.position.set(PIECES[i].x, Number(p.userData.y), 0); p.rotation.set(0, 0, 0); });
  for (const o of [s.mush, s.rice]) { o.visible = false; o.rotation.set(0, Number(o.userData.ry), 0); o.scale.copy(o.userData.sc as Vector3); }
  bits.length = 0; waves.length = 0; hops.length = 0;
  drawn.rings.forEach(r => { r.visible = false; });
  const was = currentFight().show, run = was ?? freshRun(), g = run.got;
  Object.assign(B, { whirl: 0, swirl: 0, boil: 0.15, dye: null, rise: run.step > 3 ? 1 : clamp((g[3]?.[0] ?? 0) / (STIR_GRACE + STIR_S) * 1.4, 0, 1) });
  seasoned([0, 1, 2].map(j => (j < g[2].length ? run.lines[j] : 0)), B.was); B.now.copy(B.was);
  stirring = false;
  const steps = [cutStep(s, g[0]), throwStep(s, g[0], g[1]), seasonStep(s, g[2], run.lines), stirStep(s, g[3])];
  // (carrying on: the steps already played are done, their stars as they were, the set as they left it)
  steps.forEach((st, j) => { if (j < run.step) { st.done = true; st.stars = STARS[j](g[j]); st.settle?.(); } });
  S = { phase: 'in', t: 0, i: run.step, steps, downSent: false, run };
  aim(SHOTS.wide);
  // the stew is the show's own (the pot's, with what's in it, is put away), its ladle and tag too, the player out of
  // the shot
  potMesh.getObjectByName('potFill')!.visible = false;
  updStew(0);
  for (const n of ['potLadle', 'potTally', 'potCord']) { const o = potMesh.getObjectByName(n); if (o) o.visible = false; }
  const pad = cellar.getObjectByName('potPad'); if (pad) pad.visible = false;
  // (and what would hang frozen in the air while the game holds still: bowls on their way to the counter, the steam)
  cellar.children.forEach(o => { if (o.name === 'potFlight' || o.name === 'potSteam') o.visible = false; });
  player.g.visible = false;
  // (what's in their arms too: it stands in the scene, not on them, right in front of the board)
  for (const m of player.back.all()) if (m.visible) { m.visible = false; cleared.push(m); }
  // (the hearth's fire light hangs right over the prep board: up and back it goes, as the show's key light)
  keyWas.copy(lights[3].position);
  lights[3].position.set(POT.x + 0.7, CY + 2.7, POT.z + 2.9);
  document.body.classList.add('show');
  ui.root.hidden = false; ui.card.hidden = true; ui.intro.hidden = false;
  ui.cap.textContent = 'The game waits while you cook';
  const sofar = steps.reduce((a, st) => a + (st.done ? st.stars : 0), 0);
  ui.intro.querySelector('.sub')!.textContent = was
    ? `★ ${sofar} so far · ${steps[Math.min(run.step, steps.length - 1)].name} next`
    : '🔪 Cut · 🐟 Throw · 🧂 Season · 🥄 Stir';
  ui.intro.querySelector('.bonus')!.textContent = `Up to +${BONUS_TIERS[0].pct}% bowls for ${BONUS_S} s`;
  $('showGo').textContent = was ? 'Carry on' : 'Start';
  meter(null); boil(null);
  scoreboard();
  potMusic(true);
  return true;
}
function begin() {
  if (!S) return;
  // (it's kept from here on: leaving now carries on later from where it was left)
  currentFight().show = S.run;
  if (S.i >= S.steps.length) { S.i = S.steps.length - 1; finish(); return; }
  const st = S.steps[S.i];
  S.phase = 'banner'; S.t = 0; S.downSent = false;
  aim(SHOTS[st.shot]);
  ui.cap.textContent = st.cap;
  st.start();
  scoreboard(); bannerFor(st);
}
function finish() {
  if (!S) return;
  S.phase = 'result'; S.t = 0;
  const total = S.steps.reduce((a, st) => a + st.stars, 0), tier = showResult(total);
  aim(SHOTS.wide);
  ui.cap.textContent = `${total} of 12 stars`;
  ui.card.hidden = false;
  ui.card.querySelector('.stars')!.textContent = `★ ${total} / 12`;
  ui.card.querySelector('.tier')!.textContent = tier.name;
  ui.card.querySelector('.bonus')!.textContent = tier.pct ? `+${tier.pct}% bowls · ${BONUS_S} s` : 'No bonus this time';
  ui.card.querySelector('.sub')!.textContent = tier.pct ? `🍲 ${batchBowls()} a batch` : 'Cook again any time';
  const hanko = ui.card.querySelector('.hanko')!;
  hanko.textContent = tier.pct >= 50 ? '極' : tier.pct >= 35 ? '旨' : tier.pct ? '良' : '薄';
  hanko.classList.remove('show'); void (hanko as HTMLElement).offsetWidth; hanko.classList.add('show');
  scoreboard();
}
/** Ends the show: the camera eases back out to the player. Left half way, it's kept (F.show) as it stands, what's in
 *  the air settled, to carry on from at the same step. */
export function stopShow() {
  if (!S || S.phase === 'out') return;
  if (S.phase === 'play') {
    const st = S.steps[S.i];
    st.leave?.();
    if (st.done) S.run.step = S.i + 1;
  }
  S.phase = 'out'; S.t = 0;
  ui.root.hidden = true;
  document.body.classList.remove('show');
  meter(null); boil(null);
  potMusic(false);
}
function gone() {
  const s = set!;
  s.g.visible = false;
  for (const n of ['potLadle', 'potTally', 'potCord']) { const o = potMesh.getObjectByName(n); if (o) o.visible = true; }
  const pad = cellar.getObjectByName('potPad'); if (pad) pad.visible = true;
  cellar.children.forEach(o => { if (o.name === 'potFlight') o.visible = true; });
  potMesh.getObjectByName('potFill')!.visible = true;
  stirring = false;
  player.g.visible = true;
  // (and what was put away for the camera)
  cleared.splice(0).forEach(o => { o.visible = true; });
  lights[3].position.copy(keyWas);
  showCam.k = 0;
  S = null;
}

/** Moves the show on by `dt` (instead of the game, while it's on: game.ts). */
export function updShow(dt: number) {
  if (!S) return;
  S.t += dt;
  updFx(dt);
  updStew(dt); updHops(dt);
  shake.t = Math.max(0, shake.t - dt);
  if (S.phase === 'in') { showCam.k = Math.min(1, S.t / 0.5); if (S.t >= 0.5) { S.phase = 'intro'; S.t = 0; } return; }
  if (S.phase === 'out') { showCam.k = Math.max(0, 1 - S.t / 0.5); if (S.t >= 0.5) gone(); return; }
  showCam.k = 1;
  const st = S.steps[S.i];
  if (S.phase === 'banner' && S.t > 0.85) {
    S.phase = 'play'; S.t = 0;
    if (pressed && st.hold) { S.downSent = true; st.down?.(viewSize.w / 2, viewSize.h / 2); }
  } else if (S.phase === 'play') {
    st.update(dt);
    if (st.done) { S.phase = 'after'; S.t = 0; S.run.step = S.i + 1; scoreboard(); }
  } else if (S.phase === 'after' && S.t > 0.9) {
    S.i++;
    if (S.i >= S.steps.length) { S.i = S.steps.length - 1; finish(); } else begin();
  }
}
/** The camera's little jolt on a chop (main.ts adds it). */
export const showShake = () => (shake.t > 0 ? shake.t * 0.08 : 0);

// ---------- the Cook button, and the bonus on the HUD ----------
let eWas = false;
const atPot = () => stage.n === 3 && level.down && Math.hypot(player.g.position.x - POT_PAD.x, player.g.position.z - POT_PAD.z) < POT_PAD.r;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
/** Shows the Cook button while the player's at the pot (pressing E there works too), and the bonus while it lasts. */
export function updCookButton() {
  const here = atPot() && !S, ready = canShow();
  ui.btn.hidden = !here;
  if (here) {
    ui.btn.disabled = !ready;
    // (waiting out the bonus)
    ui.btn.querySelector('b')!.textContent = ready ? 'Cook' : mmss(currentFight().bonus.t);
  }
  const e = keyHeld('e');
  if (here && ready && e && !eWas) startShow();
  eWas = e;
  const on = stage.n === 3 && currentFight().bonus.t > 0;
  ui.bonus.hidden = !on;
  if (on) ui.bonus.querySelector('.v')!.textContent = `+${currentFight().bonus.pct}% · ${mmss(currentFight().bonus.t)}`;
}
ui.btn.addEventListener('click', () => { if (atPot()) startShow(); });

// ---------- input ----------
const ray = new Raycaster(), ndc = new Vector2(), stewTop = new Plane(V(0, 1, 0), -STEW_Y);
/** Where a point on the screen falls on the stew's surface. */
function onStew(x: number, y: number) {
  ndc.set(x / viewSize.w * 2 - 1, -(y / viewSize.h) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(stewTop, V(0, 0, 0));
}
let pressed = false;
const play = $('showPlay');
play.addEventListener('pointerdown', e => {
  // (the cards' buttons are pressed as buttons)
  if (!S || (e.target as Element).closest('.shCard')) return;
  pressed = true;
  try { play.setPointerCapture(e.pointerId); } catch { /* a pointer that's already gone */ }
  e.preventDefault();
  if (S.phase === 'play') { S.downSent = true; S.steps[S.i].down?.(e.clientX, e.clientY); }
});
// (moves and lets-go are heard anywhere on the screen, the step bar above too: the stir's ladle follows the mouse with
// no button held, so nothing captures it there)
addEventListener('pointermove', e => {
  if (S?.phase !== 'play') return;
  const st = S.steps[S.i];
  if (pressed && !S.downSent && st.hold) { S.downSent = true; st.down?.(e.clientX, e.clientY); }
  st.move?.(e.clientX, e.clientY);
});
const lift = (e: PointerEvent) => {
  if (!pressed) return;
  pressed = false;
  if (S?.phase === 'play' && S.downSent) S.steps[S.i].up?.(e.clientX, e.clientY);
};
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
// the keyboard: Space (or E) taps, holds and stirs; it starts the show from its ready card too
addEventListener('keydown', e => {
  if (!S || (e.code !== 'Space' && e.code !== 'KeyE')) return;
  e.preventDefault();
  if (e.repeat) return;
  if (S.phase === 'intro') { $('showGo').click(); return; }
  if (S.phase !== 'play') return;
  const st = S.steps[S.i];
  if (st.key) st.key();
  else st.down?.(viewSize.w / 2, viewSize.h / 2);
});
addEventListener('keyup', e => {
  if (S?.phase !== 'play' || (e.code !== 'Space' && e.code !== 'KeyE')) return;
  const st = S.steps[S.i];
  if (st.name === 'Season') st.up?.(0, 0);
});
$('showGo').addEventListener('click', () => { if (S?.phase === 'intro') { ui.intro.hidden = true; begin(); } });
$('showShut').addEventListener('click', stopShow);
$('showBack').addEventListener('click', stopShow);

/** For tests: where the show is. */
export const showState = () => (S ? {
  phase: S.phase, step: S.steps[S.i]?.name, stars: S.steps.map(s => s.stars), run: structuredClone(S.run), hidden: cleared.length,
  /** The aimed throw's dotted arc: how many dots show, and how many of them are red (it'd miss the pot). */
  aim: { dots: set!.dots.filter(d => d.visible).length, red: set!.dots.filter(d => d.visible && d.material !== d.userData.in).length },
  /** The stew: its colour, and how far below its top each thing in it is (metres; less than 0, under). */
  stew: { colour: B.now.getHex(), was: B.was.getHex(), in: bits.map(b => b.o.position.y - STEW_Y), rise: B.rise },
} : null);
/** For tests: the stew as it's drawn (once the show's been on): its top, its bubbles and fat, and what's drawn on it. */
export const stewParts = () => (set ? { top: set.broth, foamFrom: topCut!.foamFrom, bubbles: set.bubbles, fat: set.fat, rings: drawn.rings, streaks: drawn.streaks! } : null);
export { BONUS_TIERS };
