// The paddle beach, from stage 2 (layout.ts BEACH: in stage 1 the road runs a step from the water): a strip of sand
// between the sea and the road, along the water north of the dock and east of its fence, through the old drive-up
// window's gap in it, with a lifeguard's tower at the north end; snow lies on it in winter. In spring and summer
// there are umbrellas by the water with towels under them and two beachgoers sitting it out, and a cool box; the
// umbrellas and the tower's roof are canvas and straw. By the water a beach regular, tanned, in a sun hat, bounces a
// ball on his paddle: step on the pad in front of him and Play, and the two of you knock it back and forth, the
// camera in from the side. Press Hit (E) as the ball reaches you: each one counts and the ball comes back faster, and
// a miss (too soon or too late) ends the rally. In autumn and winter he's gone, and the umbrellas and everyone with him (a rally under way plays out
// first). The best rally is saved (layout.ts beach.best); nothing else of it is.
import {
  BoxGeometry, ConeGeometry, CylinderGeometry, Group, type Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Vector3,
} from 'three';
import { crowdModel, type Person } from './characters';
import { sandEdge } from './beachEdge';
import { decal, drawPad } from './decals';
import { apart, Build, detail, dice, jitter, K, rbox, seasonLayer } from './kit';
import { BEACH, beach, level, pushOutOfBox, stage } from './layout';
import { C } from './palette';
import { player } from './player';
import { bakePainted, cameraScale, canvasTex, mesh, painted, scene } from './render';
import { save } from './save';
import { current, type Swatch } from './season';
import { thud, tock } from './sfx';
import { bubble } from './speech';
import { panel as kitPanel, state } from './uiKit';
import { d2xz, V, type XZ } from './util';
import { crowdStyle } from './wardrobe';
import { gapLogs, treeSpots } from './world';

// ---------- the plan ----------
/** The court: the regular stands at `HIM`, facing south down the beach to the pad (`PAD`), where the player stands. */
const COURT_X = 10.6;
export const HIM = { x: COURT_X, z: -15.3 }, PAD = { x: COURT_X, z: -11.3 };
/** How far from the pad's middle the player can stand and still be at it. */
const REACH = 0.95;
/** The umbrellas, by the water (their towels before them, to the east), and who's sitting under them. */
const UMBRELLAS: XZ[] = [{ x: 8.75, z: -9.3 }, { x: 8.65, z: -16.7 }];
/** The lifeguard's tower at the north end, and the cool box by the court. */
const TOWER = { x: 11.0, z: -18.1 }, COOL = { x: 9.35, z: -15.9 };
/** The regular's sun hat and the cool box: a bright blue. */
const BLUE = 0x0038B8;
/** The paddle's angle in the arm at its ready pose, so it stands upright there (a paddle held up in front). */
const READY = -0.9;
/** How much snow lies on the sand in each season. */
const SNOWY: Swatch = [1, 0, 0, 0];
/** Whether it's the season for the beach: the regular's out, and you can play. */
export const beachSeason = () => current() === 'spring' || current() === 'summer';

// ---------- the rally ----------
/** Seconds the ball takes from paddle to paddle at the first serve, at its fastest, and how much quicker each hit of
 *  the player's sends it back. */
const T0 = 1.15, T_MIN = 0.5, FASTER = 0.94;
/** How early before the ball reaches the player a hit counts (from slow to fast), and how late after. */
const EARLY = [0.28, 0.12], LATE = 0.07;
/** Seconds: his serve after Play, a swing, the ball dropping in the sand after a miss and lying there. */
const SERVE = 0.8, SWING = 0.25, DROP = 0.6, OVER = 1.4;

type Rally = 'idle' | 'serve' | 'toYou' | 'toHim' | 'missed';
/** The rally, for tests too: what's happening, the hits so far, how long the ball's flight is and how far into it. */
export const rally = { state: 'idle' as Rally, n: 0, T: T0, t: 0, over: 0 };
/** How early a hit counts, at the ball's speed now. */
export const early = (time = rally.T) => EARLY[1] + (EARLY[0] - EARLY[1]) * (time - T_MIN) / (T0 - T_MIN);

// ---------- the beach ----------
interface Built {
  /** All year: the sand and the tower. */
  g: Group;
  /** In spring and summer: the umbrellas, the towels, the cool box, the beachgoers, the regular and his pad. */
  fair: Group;
  /** The snow on the sand, in winter. */
  snow: Mesh;
  him: Person;
  /** His paddle and the player's (in their right hands), the ball and its shadow on the sand. */
  his: Group; yours: Group; ball: Mesh; shadow: Mesh; shadowMat: MeshBasicMaterial;
  pad: Mesh;
  says: ReturnType<typeof bubble>;
}

/** A beach paddle for a right hand: a wooden blade on a taped handle, at the hand, standing upright at `READY`, its
 *  face turned `turn` from straight ahead (towards the road, where the camera watches from). */
function paddle(blade: number, turn: number) {
  const group = new Group();
  group.position.set(0, -0.315, 0.004);
  group.rotation.set(-READY, turn, 0);
  const second = new Build()
    .add({ geo: new CylinderGeometry(0.018, 0.02, 0.12, 6), color: C.ink, x: 0, y: 0.05, z: 0 })
    .add({ geo: new CylinderGeometry(0.115, 0.115, 0.018, 14), color: blade, x: 0, y: 0.2, z: 0, rot: [Math.PI / 2, 0, 0] })
    .add({ geo: new CylinderGeometry(0.118, 0.118, 0.008, 14), color: C.snow, x: 0, y: 0.2, z: 0, rot: [Math.PI / 2, 0, 0] });
  group.add(second.mesh());
  return group;
}

/** A beach umbrella at (x, z): eight panels, `a` and `b` in turn, on a pole leaning a little. */
function umbrella({ build2, x, z, first, second }: { build2: Build; x: number; z: number; first: number; second: number }) {
  build2.add({ geo: K.post, color: C.snow, x, y: 1.0, z, rot: [0, 0, 0.06], scale: [0.025, 2.0, 0.025] });
  for (let i = 0; i < 8; i++) {
    const panel = new ConeGeometry(1.05, 0.42, 1, 1, true, i * Math.PI / 4, Math.PI / 4);
    build2.add({ geo: panel, color: i % 2 ? second : first, x: x + 0.12, y: 2.02, z, rot: [0, 0, 0.06] });
  }
  build2.add({ geo: K.ball, color: second, x: x + 0.13, y: 2.24, z, rot: null, scale: 0.04 });
}

/** The sand: plain on Low; on High, grains and soft ripples, its far edges ragged into the ground. */
function sand(width: number, distance: number) {
  const lo = mesh({ geo: new PlaneGeometry(width, distance), material: C.sand });
  const css = (color2: number, first = 1) => `rgba(${color2 >> 16},${color2 >> 8 & 255},${color2 & 255},${first})`;
  const tex = canvasTex(128, 512, (context, cw, ch) => {
    context.fillStyle = css(C.sand); context.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 1400; i++) {
      context.fillStyle = jitter(0, 1) < 0.5 ? css(C.wetSand, 0.35) : css(C.snow, 0.35);
      context.fillRect(jitter(0, cw), jitter(0, ch), 1.2, 1.2);
    }
    context.strokeStyle = css(C.wetSand, 0.28); context.lineWidth = 2;
    for (let y = 8; y < ch; y += 14) {
      context.beginPath();
      for (let x = 0; x <= cw; x += 8) context.lineTo(x, y + Math.sin(x * 0.09 + y) * 3);
      context.stroke();
    }
  });
  const hi = mesh({ geo: new PlaneGeometry(width, distance), material: new MeshLambertMaterial({ map: tex.tex }) });
  for (const mesh2 of [lo, hi]) { mesh2.rotation.x = -Math.PI / 2; mesh2.receiveShadow = true; }
  detail(lo, hi);
  return [lo, hi];
}

// ---------- building it: blocks drawn plain on Low and bevelled on High ----------
/** A block, `w` by `h` by `d`, painted `c`, its middle at (x, y, z) (y from the ground), turned `ry` about the vertical
 *  and `rz` across. */
interface Block { w: number; h: number; d: number; c: number; x: number; y: number; z: number; ry: number; rz: number }
type Add = (options: { width: number; height: number; depth: number; color: number; x: number; y: number; z: number; ry?: number; rz?: number }) => void;
function blocks(callback: (add2: Add) => void) {
  const out: Block[] = [];
  callback(({ width, height: height2, depth: distance, color: color2, x, y, z, ry = 0, rz = 0 }) => out.push({ w: width, h: height2, d: distance, c: color2, x, y, z, ry, rz }));
  return out;
}
/** The unit box every block is drawn with, made with the beach. */
let BOX: BoxGeometry;
/** `bs` as a Low mesh (plain boxes, `painted`) and a High one (the kit's bevelled boxes, the thin ones plain), shown by
 *  the setting, in `g`. */
function twin(group: Group, bs: Block[]) {
  if (!BOX) BOX = new BoxGeometry(1, 1, 1);
  const lo = mesh({ geo: bakePainted(bs.map(block => ({ geo: BOX, c: block.c, at: [block.x, block.y, block.z], rot: [0, block.ry, block.rz], scale: [block.w, block.h, block.d] }))), material: painted, x: 0, y: 0, z: 0, cast: true });
  const hi = new Build();
  for (const block of bs) {
    const time = Math.min(block.w, block.h, block.d), small = time < 0.02;
    hi.add({ geo: small ? BOX : rbox({ width: block.w, height: block.h, depth: block.d, radius: Math.min(0.015, time / 3) }), color: block.c, x: block.x, y: block.y, z: block.z, rot: [0, block.ry, block.rz], scale: small ? [block.w, block.h, block.d] : undefined });
  }
  const high = hi.mesh({ cast: true, material: painted });
  group.add(lo, high);
  detail(lo, high);
}

function build(): Built {
  const group = new Group(), fair = new Group();
  group.visible = false;
  group.add(fair);
  scene.add(group);
  // ---- the sand, the wet strip along the water, and the snow on them in winter ----
  const width = BEACH.x1 - BEACH.x0, distance = BEACH.z1 - BEACH.z0;
  const sandy = sand(width, distance);
  for (const mesh2 of sandy) { mesh2.position.set(BEACH.x0 + width / 2, 0.004, BEACH.z0 + distance / 2); group.add(mesh2); }
  const wet = mesh({ geo: new PlaneGeometry(0.6, BEACH.shore - BEACH.z0), material: C.wetSand });
  wet.rotation.x = -Math.PI / 2; wet.position.set(BEACH.x0 + 0.3, 0.006, (BEACH.z0 + BEACH.shore) / 2);
  group.add(wet);
  const snow = seasonLayer(mesh({ geo: new PlaneGeometry(width, distance), material: C.snow }), SNOWY);
  snow.rotation.x = -Math.PI / 2; snow.position.set(BEACH.x0 + width / 2, 0.008, BEACH.z0 + distance / 2);
  group.add(snow);

  // ---- what stands on it: umbrellas and towels and the cool box, in season; and the tower ----
  const props = new Build();
  for (const point of UMBRELLAS) umbrella({ build2: props, x: point.x, z: point.z, first: C.paper, second: C.rope });
  fair.add(props.mesh());
  twin(fair, blocks((add2: Add) => {
    for (const [i, point2] of UMBRELLAS.entries()) {
      // a towel before each, striped across
      const tx = point2.x + 0.75, color2 = i ? C.tomato : C.amber;
      add2({ width: 0.8, height: 0.012, depth: 1.6, color: color2, x: tx, y: 0.012, z: point2.z });
      for (const factor of [-1, 1]) add2({ width: 0.8, height: 0.014, depth: 0.12, color: C.snow, x: tx, y: 0.013, z: point2.z + factor * 0.55 });
    }
    // the cool box
    add2({ width: 0.55, height: 0.36, depth: 0.38, color: BLUE, x: COOL.x, y: 0.18, z: COOL.z });
    add2({ width: 0.57, height: 0.08, depth: 0.4, color: C.snow, x: COOL.x, y: 0.39, z: COOL.z });
  }));
  twin(group, blocks((add2: Add) => {
    // the lifeguard's tower: four legs, a deck, a hut with its window to the sea and a roof (straw, like the
    // umbrellas), a ladder up its south side
    const { x, z } = TOWER, top = 1.5, roof = C.rope;
    for (const [dx, dz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) add2({ width: 0.1, height: top, depth: 0.1, color: C.post, x: x + dx, y: top / 2, z: z + dz });
    add2({ width: 1.4, height: 0.08, depth: 1.4, color: C.plank, x, y: top, z });
    add2({ width: 1.2, height: 0.95, depth: 0.06, color: C.snow, x, y: top + 0.5, z: z - 0.6 });
    add2({ width: 1.2, height: 0.95, depth: 0.06, color: C.snow, x, y: top + 0.5, z: z + 0.6 });
    add2({ width: 0.06, height: 0.95, depth: 1.2, color: C.snow, x: x + 0.6, y: top + 0.5, z });
    add2({ width: 0.06, height: 0.3, depth: 1.2, color: C.snow, x: x - 0.6, y: top + 0.18, z });
    add2({ width: 1.55, height: 0.08, depth: 1.55, color: roof, x, y: top + 1.0, z });
    add2({ width: 0.9, height: 0.12, depth: 0.1, color: roof, x: x + 0.05, y: top + 0.85, z: z + 0.64 });
    for (let row2 = 0; row2 < 5; row2++) add2({ width: 0.5, height: 0.04, depth: 0.06, color: C.post, x, y: 0.25 + row2 * 0.3, z: z + 0.95 - row2 * 0.03 });
    for (const factor of [-1, 1]) add2({ width: 0.05, height: top + 0.1, depth: 0.05, color: C.post, x: x + factor * 0.26, y: (top + 0.1) / 2, z: z + 0.92, ry: 0, rz: 0 });
  }));

  // ---- the beachgoers, sitting it out under the umbrellas ----
  UMBRELLAS.forEach((point2, i) => {
    const st = crowdStyle(271_200 + i * 13);
    Object.assign(st, { summer: i ? 'shades' : 'straw', skirt: null });
    const person = crowdModel(st, 'parka');
    person.restyle(i ? C.lacquer : C.shallows, st);
    person.season = 'summer'; person.wear();
    person.position.set(point2.x + 0.65, -0.2, point2.z + (i ? 0.2 : -0.2));
    person.rotation.y = Math.PI / 2 + (i ? 0.3 : -0.3);
    for (const leg of person.legs) leg.rotation.x = -1.5;
    for (const arm of person.arms) arm.rotation.x = 0.3;
    fair.add(person);
  });

  // ---- the regular, tanned, in a sun hat and his beach clothes, his paddle and the ball ----
  const st = crowdStyle(271_301);
  Object.assign(st, { woman: false, skirt: null, skin: 0xC68B5E, summer: 'sunhat', summerC: BLUE, hat: 'bare', glasses: null, legs: C.navy, height: 1.02 });
  const him = crowdModel(st, 'parka');
  him.restyle(C.snow, st);
  him.season = 'summer'; him.wear();
  him.position.set(HIM.x, 0, HIM.z);
  fair.add(him);
  const his = paddle(C.endGrain, 0.7);
  him.arms[0].add(his);
  const yours = paddle(C.endGrain, -0.7);
  yours.visible = false;
  player.g.arms[0].add(yours);
  const ball = mesh({ geo: K.ball, material: C.tomato, x: HIM.x, y: 1.4, z: HIM.z + 0.5, cast: true });
  ball.scale.setScalar(0.07); ball.userData.noBatch = true;
  scene.add(ball);
  const shadowMat = new MeshBasicMaterial({ color: C.ink, transparent: true, opacity: 0.25, depthWrite: false });
  const shadow = mesh({ geo: K.dot, material: shadowMat });
  shadow.scale.set(0.06, 0.002, 0.06); shadow.userData.noBatch = true;
  scene.add(shadow);
  const pad = decal(1.9, (context, cw, ch) => drawPad({ context, width: cw, height: ch, icon: '🏓' })).mesh;
  pad.position.set(PAD.x, 0.012, PAD.z);
  fair.add(pad);
  // where the sand meets the land: its edge cut to a wandering line, soft sand over that, and the coast's sand running
  // on north (beachEdge.ts)
  group.add(apart(() => sandEdge(sandy[0], sandy[1], wet), dice(0x5A4DF)));
  const says = bubble(scene, 2.0);
  return { g: group, fair, snow, him, his, yours, ball, shadow, shadowMat, pad, says };
}

/** The beach, built the first time it's up (from stage 2, up top: a game that never gets there never pays for it),
 *  off the game's luck, on dice of its own for the scenery's too, so neither moves on for it. */
let sands: Built | null = null;
export function beachScene() { return sands; }

// ---------- the card ----------
/** The card at the pad: what's up (the best, the rally so far), and Play, or Hit while the ball's in play. */
function card() {
  const el = document.createElement('div');
  el.id = 'matkot'; el.hidden = true;
  const title = document.createElement('p'); title.className = 'k-title'; title.textContent = '🏓 Paddle';
  const msg = document.createElement('p'); msg.className = 'k-msg';
  const row = document.createElement('div'); row.className = 'k-row';
  const button = (label: string) => {
    const second = document.createElement('button');
    second.type = 'button'; second.className = 'k-btn k-main'; second.textContent = label;
    row.append(second);
    return second;
  };
  const play = button('🏓 Play'), hit = button('🏓 Hit');
  el.append(title, msg, row);
  document.body.append(el);
  return { el, msg, play, hit, kit: kitPanel(el, { place: 'card', close: () => { stop(); court!.kit.shut = true; } }) };
}
let court: ReturnType<typeof card> | null = null;
/** Builds the beach and its card, once. */
function lay() {
  if (sands) return;
  sands = apart(build, dice(0xBEAC4));
  court = card();
  court.play.addEventListener('click', () => start());
  court.hit.addEventListener('click', () => swing());
}

// ---------- playing ----------
/** The ball's flight: from where it was hit, to the other paddle; and after a miss, which way it was going. */
const from = new Vector3(), to = new Vector3(), on = new Vector3();
/** Seconds since each of them last swung. */
let mine = SWING, theirs = SWING, idle = 0;

/** Sends the ball from where it is to the other paddle. */
function send(toYou: boolean) {
  const built = sands!, at = toYou ? built.yours : built.his;
  from.copy(built.ball.position);
  at.updateWorldMatrix(true, false);
  at.localToWorld(to.set(0, 0.2, 0));
  rally.state = toYou ? 'toYou' : 'toHim';
  rally.t = 0;
}

function start() {
  if (!sands || rally.state !== 'idle' || !beachSeason()) return;
  Object.assign(rally, { state: 'serve', n: 0, T: T0, t: 0, over: 0 });
  player.held = true; player.moving = false;
  player.g.position.set(PAD.x, player.g.position.y, PAD.z);
  player.h = Math.atan2(HIM.x - PAD.x, HIM.z - PAD.z); player.g.rotation.y = player.h;
  sands.yours.visible = true;
  sands.says.say('Here it comes!');
}

/** The player swings: a hit if the ball's reaching them, a miss if it's still on its way. */
function swing() {
  if (!sands || rally.state === 'idle' || rally.state === 'missed') return;
  mine = 0;
  if (rally.state !== 'toYou') return;
  const left = rally.T - rally.t;
  if (left > early()) { miss(); return; }
  rally.n++;
  tock({ at: PAD, yours: true });
  rally.T = Math.max(T_MIN, rally.T * FASTER);
  send(false);
}

function miss() {
  rally.state = 'missed'; rally.t = 0;
  // (on the way it was going, a little further, from where it is)
  on.subVectors(to, from).setY(0).setLength(0.7);
  from.copy(sands!.ball.position);
  const best = beach.best;
  if (rally.n > best) { beach.best = rally.n; save(); }
  sands!.says.say(rally.n > best && best > 0 ? 'New best!' : rally.n >= 15 ? 'What a rally!' : rally.n >= 5 ? 'Nice rally!' : 'Again! Watch the ball.');
}

/** Ends the rally there and then (Esc), as a miss. */
function stop() {
  if (rally.state === 'serve' || rally.state === 'toYou' || rally.state === 'toHim') miss();
  if (rally.state === 'missed') rally.over = OVER;
}

// ---------- every frame ----------
/** The camera on the court from the side while they play, in from the road. */
export const beachCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0) };

export function updBeach(dt: number) {
  const up = stage.n >= 2 && !level.down;
  beach.open = stage.n >= 2;
  // the old drive-up window's gap in the dock's fence, open onto the sand
  if (stage.n >= 2) for (const gapLog of gapLogs) if (gapLog.visible) gapLog.visible = false;
  if (up) lay();
  if (!sands || !court) return;
  const built = sands;
  built.g.visible = up;
  // the regular's out in spring and summer: a rally under way, and his word on it, play out before he goes
  const fair = up && (beachSeason() || rally.state !== 'idle' || built.says.text !== '');
  built.fair.visible = fair; built.ball.visible = fair; built.shadow.visible = fair;
  if (!fair) { court.el.hidden = !court.kit.near(false); return; }
  built.says.upd(dt);
  built.says.sprite.position.set(HIM.x, 2.45, HIM.z);
  const point = player.g.position, near = d2xz(point, PAD) < REACH * REACH;
  // the card: Play, or Hit while the ball's in play
  const open = court.kit.near(near || rally.state !== 'idle');
  court.el.hidden = !open;
  const playing = rally.state !== 'idle';
  court.play.hidden = playing; court.hit.hidden = !playing;
  state(court.hit, rally.state === 'missed' ? 'busy' : 'ok');
  court.msg.textContent = playing ? `Rally ${rally.n}${rally.state === 'missed' ? ` · Best ${beach.best}` : ''}`
    : beach.best ? `Best rally ${beach.best}` : 'Keep the ball in the air';
  // their arms: his up with the paddle flat while he bounces it, upright in play; a swing on each hit
  const swingOf = (time: number) => time < SWING ? -0.6 * Math.sin(Math.PI * time / SWING) : 0;
  const bouncing = rally.state === 'idle';
  rally.t += dt; mine += dt; theirs += dt;
  built.him.arms[0].rotation.set(bouncing ? -1.25 + 0.05 * Math.sin(idle * 7.2) : READY + swingOf(theirs), 0, 0.1);
  built.his.rotation.x = -READY + (bouncing ? Math.PI / 2 - 0.35 : 0);
  built.him.rotation.y = bouncing ? 0.25 : 0;
  if (built.yours.visible) player.g.arms[0].rotation.set(READY + swingOf(mine), 0, -0.1);
  // the ball
  const ball = built.ball.position;
  if (rally.state === 'idle') {
    // he bounces it on his paddle, held flat
    idle += dt;
    built.his.updateWorldMatrix(true, false);
    built.his.localToWorld(ball.set(0, 0.2, 0.06));
    ball.y += 0.08 + 0.3 * Math.abs(Math.sin(idle * 3.6));
  } else if (rally.state === 'serve') {
    built.his.updateWorldMatrix(true, false);
    built.his.localToWorld(ball.set(0, 0.2, 0.08));
    if (rally.t >= SERVE) { theirs = 0; tock({ at: HIM, yours: false }); send(true); }
  } else if (rally.state === 'toYou' || rally.state === 'toHim') {
    const factor = Math.min(1.25, rally.t / rally.T), arc = 0.3 + 0.35 * (rally.T - T_MIN) / (T0 - T_MIN);
    ball.lerpVectors(from, to, factor);
    ball.y += Math.sin(Math.PI * Math.min(1, factor)) * arc - (factor > 1 ? (factor - 1) * 3 : 0);
    if (rally.state === 'toHim' && rally.t >= rally.T) { theirs = 0; tock({ at: HIM, yours: false }); send(true); }
    else if (rally.state === 'toYou' && rally.T - rally.t < -LATE) miss();
  } else {
    // missed: it drops in the sand past whoever missed it, and lies there; then back to his bouncing
    const factor2 = Math.min(1, rally.t / DROP);
    ball.set(from.x + on.x * factor2, from.y + (0.07 - from.y) * factor2 * factor2, from.z + on.z * factor2);
    if (factor2 >= 1 && rally.t - dt < DROP) thud(ball);
    rally.over += dt;
    if (rally.over >= OVER) {
      rally.state = 'idle'; idle = 0;
      player.held = false;
      built.yours.visible = false;
    }
  }
  // its shadow on the sand, gold while it's there to be hit
  built.shadow.position.set(ball.x, 0.014, ball.z);
  const ready = rally.state === 'toYou' && rally.T - rally.t <= early() && rally.T - rally.t >= -LATE;
  built.shadowMat.color.setHex(ready ? C.gold : C.ink);
  built.shadowMat.opacity = ready ? 0.8 : 0.25;
  built.shadow.scale.set(0.06 + 0.04 * Math.max(0, 1.4 - ball.y), 0.002, 0.06 + 0.04 * Math.max(0, 1.4 - ball.y));
  // the camera in on the court while they play
  beachCam.k = Math.max(0, Math.min(1, beachCam.k + (playing ? dt : -dt) / 0.6));
}

export function drawBeach() {
  if (!sands || beachCam.k <= 0) return;
  const back = cameraScale() > 1 ? 1.6 : 1, mx = (HIM.x + PAD.x) / 2, mz = (HIM.z + PAD.z) / 2;
  beachCam.pos.set(mx + 4.8 * back, 2.1 * back, mz + 0.5 * back);
  beachCam.look.set(mx - 0.3, 1.2, mz - 0.1);
}

/** Keeps the player out of the tower and any trees standing on the sand, and in season the
 *  regular, the umbrellas' poles, the cool box and the beachgoers. */
export function collideBeach(point: XZ) {
  if (!sands || stage.n < 2 || level.down || point.x < BEACH.x0) return;
  if (sands.fair.visible) {
    pushOutOfBox({ point, cx: HIM.x, cz: HIM.z, hx: 0.45, hz: 0.45 });
    for (const point2 of UMBRELLAS) { pushOutOfBox({ point, cx: point2.x, cz: point2.z, hx: 0.3, hz: 0.3 }); pushOutOfBox({ point, cx: point2.x + 0.75, cz: point2.z, hx: 0.6, hz: 0.85 }); }
    pushOutOfBox({ point, cx: COOL.x, cz: COOL.z, hx: 0.5, hz: 0.42 });
  }
  pushOutOfBox({ point, cx: TOWER.x, cz: TOWER.z, hx: 0.95, hz: 1.2 });
  for (const treeSpot of treeSpots) if (treeSpot.two && treeSpot.x > BEACH.x0 && treeSpot.z < BEACH.z1) pushOutOfBox({ point, cx: treeSpot.x, cz: treeSpot.z, hx: 0.45, hz: 0.45 });
}
