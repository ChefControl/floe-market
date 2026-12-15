import { Calm } from './ecs/progress';
import { gameWorld } from './ecs/session';
import { project } from './ecs/project';
import type { Entity } from './vendor/koota/index';
import { Order, CounterState, Lineup, tickLine, ahead, queueTurn } from './ecs/service';
import { bindWalker } from './actorView';
import { contents, equip } from './ecs/inventory';
// Counters and the customers who queue at them. Stage 1 has the walk-up fish counter and the sled window, where
// snowmobiles buy fish in bulk; both close at the stage-up, and the sled window stays up, shut, with a sign for the
// takeout to come till the takeout kiosk opens. Stage 2 has the takeout kiosk by the restaurant,
// where snowmobiles buy boxes of sushi. Each road has a lane each way: customers keep to the one by their counter,
// and now and then someone comes the other way up the far lane and drives on by.
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Sprite, SpriteMaterial, Vector3 } from 'three';
import { drawBubble, moodMat, newMoodSprite, patienceStep, type OrderIcon } from './bubble';
import { animPerson, makeSled, moveEnt, PARKAS, Person, type Walker } from './characters';
import { decal, drawPad } from './decals';
import { drawIcon } from './icons';
import { boost, FISH_PRICE, mods, priced, SUSHI_PRICE, type ModId } from './economy';
import { KIOSK } from './hall';
import { glint } from './fx';
import { carrySlot, Holder, type Slot } from './holder';
import { newBill } from './items';
import { detail, quietly } from './kit';
import { groundY, level } from './layout';
import { playerPosition, boop as hop, player } from './player';
import { stall } from './props';
import { demand, starsFor } from './rating';
import { frontReview, toTill } from './front';
import { boop, honk, review, till } from './sfx';
import { canvasTex, FONT, mesh, rr, scene, type CanvasTex } from './render';
import { popStars, popText } from './ui';
import { FY, money, pick, rand, randi, V, type XZ } from './util';
import { crowd } from './wardrobe';
import { gapLogs, ROAD1_X, ROAD2_X, ROAD_HALF } from './world';

export interface Customer {
  readonly entity?: Entity;
  readonly position?: Vector3;
  g: Group;
  want: number;
  got: number;
  h: number;
  speed: number;
  isSled: boolean;
  moving: boolean;
  arrived: boolean;
  /** Has reached the queue; patience runs from then until served. */
  queued: boolean;
  /** Seconds spent waiting in the queue. */
  wait: number;
  payT: number;
  bubble: Sprite;
  bt: CanvasTex;
  /** What the bubble was last drawn with (items left and patience step), to skip needless redraws. */
  drawn: number;
  /** Face shown over customers further back once they're getting impatient. */
  mood: Sprite;
  /** Remaining exit waypoints once served. */
  path: Vector3[];
  hands: Holder;
  /** A driver's seconds held up by the player in the road ahead, and whether it's stopped this frame (for anyone behind). */
  held: number;
  stopped: boolean;
  /** A driver out of their seat to boop the player off the road. */
  out: Out | null;
}

interface CounterSpec {
  /** Price per item, for items that don't carry their own (fish; boxes carry theirs). */
  price: number;
  /** Where fish is dropped off for it (the stage 1 counters; the kiosk is stocked by the chefs). */
  dropPos?: Vector3;
  /** The marketing that brings it more customers, and how many more places in the queue each level adds. */
  crowd: ModId;
  qPer: number;
  maxQ: number;
  spawnEvery: number;
  /** Seconds a customer will wait in the queue before giving up. */
  patience: number;
  want: [min: number, max: number];
  enabled: boolean;
  isSled: boolean;
  icon: OrderIcon;
  cashPos: Vector3;
  /** Heading the front customer faces. */
  faceH: number;
  stockSlot: Slot;
  /** Queue position by index. */
  slot: Slot;
  spawn: () => Vector3;
  exit: () => Vector3[];
  /** Drivers on the far lane, who come the other way and don't stop: from, and to. */
  oncoming?: [from: Vector3, to: Vector3];
}

export interface Counter extends CounterSpec {
  queue: Customer[];
  spawnT: number;
  /** Seconds till the next driver on the far lane. */
  passT: number;
  serveT: number;
  /** The counter itself, and its drop-off marking. */
  meshes: Object3D[];
  stock: Holder;
  cash: Holder;
}

function makeCounter(o: CounterSpec, stockCap: number): Counter {
  const counter: Counter = {
    ...o, queue: [], spawnT: 1, passT: 5, serveT: 0, meshes: [],
    stock: new Holder(o.stockSlot, stockCap),
    cash: new Holder(i => {
      const j = i % 6;
      return V(o.cashPos.x + ((j % 2) - 0.5) * 0.44, FY + 0.03 + Math.floor(i / 6) * 0.065, o.cashPos.z + (Math.floor(j / 2) - 1) * 0.28);
    }, 90),
  };
  counter.stock.entity.add(CounterState, Lineup);
  const lineup=counter.stock.entity.get(Lineup)!;
  Object.defineProperty(counter,'queue',{get:()=>lineup.customers.map(e=>buyers.get(e)!)});
  const data = counter.stock.entity.get(CounterState)!;
  data.price = o.price; data.enabled = o.enabled;
  return project(counter, data);
}

/** Puts a counter's meshes in the scene, hidden unless it's open. */
function place(C: Counter, ...ms: Object3D[]) {
  for (const m of ms) { if (!m.parent) scene.add(m); m.visible = C.enabled; C.meshes.push(m); }
}
/**
 * A counter `len` long and `depth` deep, its top in `top`'s colour, standing at (x, z) and turned `ry` (its customers on
 * its +z side before the turn). Low: two boxes. High: a fish stall (props.ts).
 */
function counterModel(len: number, depth: number, top: number, x: number, z: number, ry: number) {
  const body = mesh(new BoxGeometry(len, 0.9, depth), 0xE8F1F6, 0, 0.45, 0, true);
  const lid = mesh(new BoxGeometry(len + 0.1, 0.08, depth + 0.1), top, 0, 0.9, 0, true);
  const [g, low, high] = quietly(() => [new Group(), new Group(), stall(len, depth, top).mesh()]);
  g.position.set(x, FY, z); g.rotation.y = ry;
  low.add(body, lid);
  g.add(low, high);
  detail(low, high);
  return g;
}
function dropPad(at: Vector3, icon: string) {
  const d = decal(1.9, (c, w, h) => drawPad(c, w, h, icon));
  d.mesh.position.set(at.x, FY + 0.01, at.z);
  return d.mesh;
}

/** The walk-up fish counter in the gap of the south fence, where the game starts out. */
export const C1 = makeCounter({
  price: FISH_PRICE.walk, maxQ: 6, spawnEvery: 2.4, patience: 40, want: [1, 3], enabled: true, isSled: false, icon: 'fish',
  crowd: 'marketing', qPer: 1,
  dropPos: V(3, FY, 6.65), cashPos: V(5.3, 0, 6.55), faceH: Math.PI,
  stockSlot: i => {
    const j = i % 6;
    return V(3 + ((j % 3) - 1) * 0.45, FY + 0.94 + Math.floor(i / 6) * 0.085, 7.95 + (Math.floor(j / 3) - 0.5) * 0.42);
  },
  // along the fence, then round the corner and down the path, so a long queue stays clear of the road
  slot: i => (i <= 5 ? V(3 + i * 0.95, 0, 9.3) : V(7.75, 0, 9.3 + (i - 5) * 0.95)),
  spawn: () => V(6.5, 0, 18),
  exit: () => [V(2.2, 0, 10.8), V(-3, 0, 19)],
}, 48);
place(C1, counterModel(2.2, 0.9, 0x5FA8C8, 3, 7.95, 0), dropPad(C1.dropPos!, '🐟'));

/** The middle of a road's west lane (-1), by the counters, or its east lane (1). */
const lane = (roadX: number, side: -1 | 1) => roadX + side * ROAD_HALF / 2;

/**
 * The sled window in the east fence (the 'sled' unlock): snowmobiles on the road buy fish in bulk. They come up the
 * road from the south, and the far lane's traffic goes down it.
 */
const WIN1 = { x: 7.95, z: -1 };
export const SLED = makeCounter({
  price: FISH_PRICE.sled, maxQ: 3, spawnEvery: 7, patience: 55, want: [4, 8], enabled: false, isSled: true, icon: 'fish',
  crowd: 'marketing', qPer: 0.5,
  dropPos: V(6.55, FY, -1), cashPos: V(6.55, 0, 1.25), faceH: Math.PI,
  stockSlot: i => {
    const j = i % 6;
    return V(WIN1.x + ((j % 2) - 0.5) * 0.4, FY + 0.94 + Math.floor(i / 6) * 0.085, WIN1.z + (Math.floor(j / 2) - 1) * 0.42);
  },
  slot: i => V(lane(ROAD1_X, -1), 0, -0.6 + i * 2.5),
  spawn: () => V(lane(ROAD1_X, -1), 0, 32),
  exit: () => [V(lane(ROAD1_X, -1), 0, -40)],
  oncoming: [V(lane(ROAD1_X, 1), 0, -40), V(lane(ROAD1_X, 1), 0, 32)],
}, 48);
place(SLED, counterModel(2.2, 0.9, 0xF2B33D, WIN1.x, WIN1.z, Math.PI / 2), dropPad(SLED.dropPos!, '🚗'));

/**
 * Stage 2's takeout kiosk, out by the road east of the restaurant; its cash lands just inside the east wall.
 * Snowmobiles come down the road from the north and queue back up it, clear of the crossing to her house; the far
 * lane's traffic comes up it.
 */
export const TAKEOUT = makeCounter({
  price: SUSHI_PRICE.box, maxQ: 3, spawnEvery: 7, patience: 55, want: [3, 6], enabled: false, isSled: true, icon: 'box',
  crowd: 'promo', qPer: 0.5,
  cashPos: V(8.9, 0, KIOSK.z), faceH: 0,
  stockSlot: i => {
    const j = i % 6;
    return V(KIOSK.x + ((j % 2) - 0.5) * 0.4, FY + 0.94 + Math.floor(i / 6) * 0.105, KIOSK.z + (Math.floor(j / 2) - 1) * 0.42);
  },
  slot: i => V(lane(ROAD2_X, -1), 0, KIOSK.z - 0.4 - i * 2.5),
  spawn: () => V(lane(ROAD2_X, -1), 0, -48),
  exit: () => [V(lane(ROAD2_X, -1), 0, 48)],
  oncoming: [V(lane(ROAD2_X, 1), 0, 48), V(lane(ROAD2_X, 1), 0, -48)],
}, 24);
place(TAKEOUT, counterModel(KIOSK.len, 0.8, 0xF2B33D, KIOSK.x, KIOSK.z, Math.PI / 2));

export const COUNTERS = [C1, SLED, TAKEOUT];

/** Opens a counter: it starts taking customers, and its meshes show. Returns them for the pop-in. */
function open(C: Counter) {
  C.enabled = true;
  C.meshes.forEach(m => { m.visible = true; });
  return C.meshes;
}

/** Fine fillets: fish sells for more at both stage 1 counters. */
export function repriceFish() {
  C1.price = priced(FISH_PRICE.walk, boost('fillets'));
  SLED.price = priced(FISH_PRICE.sled, boost('fillets'));
}

/** The 'sled' unlock: opens the sled window in the fence. */
export function openSled() {
  gapLogs.forEach(l => { l.visible = false; });
  return open(SLED);
}

/** The 'kiosk' unlock (stage 2) opens the takeout kiosk by the road, and the old sled window comes down. */
export function openTakeout() {
  if (shut) { shut.visible = false; shut = null; }
  return open(TAKEOUT);
}

/** The old sled window, stood shut in stage 2 till the takeout kiosk opens (null once it's down, or if never built). */
let shut: Object3D | null = null;
/**
 * The stage-up: the sled window stays up by the dock's east edge, shut, with a sign on its counter for what's to come
 * (a player asked what became of the old business, report 15): "Sushi takeout · Coming soon". The takeout kiosk takes
 * over from it (`openTakeout`). Returns the sign, if the window was built, for the stage-up to bring in.
 */
export function shutSledWindow() {
  const stall = SLED.meshes[0];
  if (!stall.visible || shut) return null;
  const { tex } = canvasTex(320, 150, (c, w, h) => {
    c.fillStyle = '#C0392B'; rr(c, 4, 4, w - 8, h - 8, 18); c.fill();
    c.strokeStyle = '#F2C14E'; c.lineWidth = 6; rr(c, 12, 12, w - 24, h - 24, 12); c.stroke();
    c.fillStyle = '#FFF4E6'; c.beginPath(); c.arc(62, h / 2, 38, 0, Math.PI * 2); c.fill();
    drawIcon(c, '🥡', 62, h / 2, 54);
    // the two lines, each shrunk to fit beside the badge
    const line = (text: string, y: number, size: number, colour: string) => {
      c.font = `800 ${size}px ${FONT}`;
      const k = Math.min(1, 186 / c.measureText(text).width);
      c.save(); c.translate(206, y); c.scale(k, k);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = colour; c.fillText(text, 0, 0);
      c.restore();
    };
    line('Sushi takeout', 58, 40, '#FFF4E6');
    line('Coming soon', 102, 36, '#F2C14E');
  });
  // a board on two legs, stood on the counter and turned to the camera (the window's turned a quarter, to the road)
  const sign = new Group();
  sign.position.y = 0.94; sign.rotation.y = SIGN_TURN - stall.rotation.y;
  // (lit by itself, as the restaurant's signs are, so it reads in the restaurant's shade)
  const board = new Mesh(new PlaneGeometry(1.6, 0.75), new MeshBasicMaterial({ map: tex }));
  board.position.y = 0.6;
  const back = mesh(new BoxGeometry(1.66, 0.81, 0.04), 0x7A1F17, 0, 0.6, -0.025, true);
  sign.add(board, back);
  for (const x of [-0.5, 0.5]) sign.add(mesh(new BoxGeometry(0.05, 0.25, 0.05), 0x5A3A22, x, 0.12, -0.03, true));
  stall.add(sign);
  shut = stall;
  return sign;
}
/** How the sign on the shut window is turned: square to the camera, which looks from the south-east (render.ts OFF). */
const SIGN_TURN = Math.atan2(5, 12);

// ---------- customers ----------
/** Customers on their way home, and drivers going by. */
export const leaving: Customer[] = [];

/** A customer for `C` at `at`, wanting `want` (none, for a driver going by). */
const buyers=new Map<Entity,Customer>();
function newCustomer(C: Counter, at: Vector3, want: number) {
  const isSled = C.isSled;
  const g = isSled ? makeSled(pick(PARKAS), pick(PARKAS), crowd()) : new Person(pick(PARKAS), 'parka', crowd());
  g.position.copy(at); scene.add(g);
  const bt = canvasTex(128, 128, (c, w, h) => drawBubble(c, w, h, want, 1, C.icon));
  const sp = new Sprite(new SpriteMaterial({ map: bt.tex, depthTest: false }));
  sp.scale.set(0.8, 0.8, 1); sp.position.set(0, isSled ? 2.0 : 1.75, 0); sp.renderOrder = 5; sp.visible = false;
  g.add(sp);
  const mood = newMoodSprite(isSled ? 1.75 : 1.55);
  g.add(mood);
  const c: Customer = {
    g, want, got: 0, h: isSled ? C.faceH : -Math.PI / 2, speed: isSled ? 5 : 2.4, isSled,
    moving: false, arrived: false, queued: false, wait: 0, payT: 0, bubble: sp, bt, drawn: -1, mood, path: [], held: 0, stopped: false,
    out: null,
    hands: new Holder(isSled
      // on the seat behind the driver, whichever way the sled is facing
      ? i => { const p = g.position, j = i % 2; return V(p.x + (j - 0.5) * 0.36, 0.66 + Math.floor(i / 2) * 0.105, p.z - Math.cos(c.h) * 0.52); }
      : i => carrySlot(c, i), 12),
  };
  const actor = gameWorld().spawn(Order);
  actor.get(Order)!.want = want;
  project(c, actor.get(Order)!);
  bindWalker(c, actor);
  equip(gameWorld(), actor, c.hands.entity);
  return c;
}

function spawnCustomer(C: Counter) {
  const c=newCustomer(C,C.spawn(),randi(C.want[0],C.want[1]));
  buyers.set(c.entity!,c);
  C.stock.entity.get(Lineup)!.customers.push(c.entity!);
}

/** Now and then, a driver on the far lane going the other way: they drive on by without stopping at the counter. */
function passBy(C: Counter, dt: number) {
  if (!C.oncoming || (C.passT -= dt) > 0) return;
  C.passT = rand(6, 16);
  const [from, to] = C.oncoming, c = newCustomer(C, from, 0);
  c.h = Math.atan2(to.x - from.x, to.z - from.z);
  c.path = [to.clone()]; leaving.push(c);
}

/** Redraws the order bubble when the count or the patience ring has changed. */
function showOrder(C: Counter, c: Customer, left: number) {
  const key = (c.want - c.got) * 100 + patienceStep(left);
  if (key === c.drawn) return;
  c.drawn = key;
  drawBubble(c.bt.ctx, 128, 128, c.want - c.got, left, C.icon);
  c.bt.tex.needsUpdate = true;
}

/** Bills for what a customer is holding fly onto the counter's cash stack. */
function pay(C: Counter, c: Customer) {
  const from = c.position!.clone(); from.y = 1;
  // (in stage 3, the kiosk's takings are Mr. Fugu's rent, all or most of them)
  const values = toTill(contents(c.hands.entity).map(item => item.value ?? C.price));
  values.forEach((v, i) => {
    const b = newBill(v); b.position.copy(from);
    C.cash.receiveBill(b, 0.35 + i * 0.04, 1.0, 0.35);
  });
  if (values.length) { popText('+' + money(values.reduce((a, v) => a + v, 0)), C.cashPos); till(C.cashPos); glint(V(C.cashPos.x, FY + 0.5, C.cashPos.z)); }
}

function depart(C: Counter, c: Customer, stars?: number) {
  if (stars !== undefined) { frontReview(stars); popStars(stars, c.position!); review(stars, c.position!); }
  c.bubble.visible = false; c.mood.visible = false;
  c.path = C.exit(); leaving.push(c);
}

// ---------- on the road ----------
/**
 * A driver sees this far up the road, and stops for anything this far either side of them: half a sled and half a
 * person, so someone on the centre line stops both lanes, and drivers in the other lane go by.
 */
const AHEAD=4.2;
/** Every driver on the road: queuing, or on the way home. */
const drivers = () => leaving.concat(...COUNTERS.map(C => C.queue)).filter(c => c.isSled);

/**
 * Moves a customer towards `tgt`; returns true once there. Drivers stop for the player in the road ahead (on the
 * zebra crossing to her house, or anywhere else), and behind a driver who's stopped. Kept waiting by the player, a
 * driver beeps, then leans on the horn with an angry face, again and again, until the road's clear. If that doesn't
 * work, they get out and boop the player back onto the pavement.
 */
function drive(c: Customer, tgt: XZ, dt: number) {
  if (c.out) { getOut(c, c.out, dt); c.stopped = true; c.moving = false; return false; }
  const going = c.isSled && Math.hypot(tgt.x - c.position!.x, tgt.z - c.position!.z) > 0.06;
  // (not the player down in the cellar, under the road)
  const byPlayer = going && !level.down && ahead(c.position!, tgt, playerPosition, AHEAD);
  c.stopped = byPlayer || (going && drivers().some(o => o !== c && o.stopped && ahead(c.position!, tgt, o.position!, 2.8)));
  if (!byPlayer) {
    if (c.held) c.mood.visible = false;
    c.held = 0;
  } else {
    const was = c.held;
    c.held += dt;
    if (was < 0.6 && c.held >= 0.6) honk(c.position!);
    // past 2.5 seconds, a long angry blast every 2.2
    const blasts = (t: number) => (t < 2.5 ? 0 : 1 + Math.floor((t - 2.5) / 2.2));
    if (blasts(c.held) > blasts(was)) honk(c.position!, true);
    c.mood.visible = c.held > 1.2;
    if (c.mood.visible) c.mood.material = moodMat(c.held > 2.5 ? 'angry' : 'meh');
    if (c.held >= BOOP_AT && !booping) c.out = outOfSeat(c);
  }
  if (c.stopped) { c.moving = false; return false; }
  return moveEnt(c, tgt, dt);
}

// ---------- getting out ----------
/** Kept waiting this long by the player in the road, a driver gets out to boop them off it. One at a time. */
const BOOP_AT = 8;
let booping: Customer | null = null;
interface Out {
  /** The driver, and where they are in the world (walked like anyone else). */
  d: Person;
  w: Walker;
  step: 'out' | 'walk' | 'shove' | 'back' | 'in';
  t: number;
  /** The spot beside the sled they got out at, and the middle of the road. */
  door: Vector3;
  roadX: number;
}

/** The world spot `x` across and `z` along from the middle of a sled. */
function onSled(c: Customer, x: number, z: number) {
  const p = c.position!, cs = Math.cos(c.h), sn = Math.sin(c.h);
  return V(p.x + x * cs + z * sn, 0, p.z - x * sn + z * cs);
}
const SEAT_Y = 0.28, SEAT_Z = 0.1;

function outOfSeat(c: Customer): Out {
  booping = c;
  const d = c.g.children.find((o): o is Person => o instanceof Person)!;
  // out on the side the player's on
  const p = c.position!, q = playerPosition;
  const side = (q.x - p.x) * Math.cos(c.h) - (q.z - p.z) * Math.sin(c.h) < 0 ? -1 : 1;
  const w: Walker = { g: new Object3D(), h: c.h, speed: 3, moving: false };
  w.g.position.copy(onSled(c, 0, SEAT_Z));
  bindWalker(w);
  const roadX = Math.abs(p.x - ROAD1_X) < Math.abs(p.x - ROAD2_X) ? ROAD1_X : ROAD2_X;
  return { d, w, step: 'out', t: 0, door: onSled(c, side * 0.85, SEAT_Z), roadX };
}

/** Puts the driver where their walker is, on the ground (or at `y` on the sled), with their angry face over them. */
function standAt(c: Customer, o: Out, y = groundY(o.w.position!) - c.position!.y) {
  const p = c.position!, at = o.w.position!, dx = at.x - p.x, dz = at.z - p.z, cs = Math.cos(c.h), sn = Math.sin(c.h);
  o.d.position.set(dx * cs - dz * sn, y, dx * sn + dz * cs);
  o.d.rotation.y = o.w.h - c.h;
  c.mood.position.set(o.d.position.x, o.d.position.y + 1.55 * o.d.style.height, o.d.position.z);
  c.mood.visible = true; c.mood.material = moodMat('angry');
}

/** A hop between the seat and the spot beside the sled, `k` 0 to 1 of the way out. */
function hopOut(c: Customer, o: Out, k: number) {
  o.w.position!.lerpVectors(onSled(c, 0, SEAT_Z), o.door, k);
  o.d.scale.setScalar((0.85 + 0.15 * k) * o.d.style.height);
  const ground = groundY(o.door) - c.position!.y;
  standAt(c, o, SEAT_Y + (ground - SEAT_Y) * k + Math.sin(Math.PI * k) * 0.25);
}

/**
 * Out of the sled, over to the player, a shove that hops them back onto the pavement on their side of the road,
 * back to the sled and in again. If the player gets off the road on their own first, the driver goes back.
 */
function getOut(c: Customer, o: Out, dt: number) {
  const q = playerPosition;
  o.t += dt;
  if (o.step === 'out') {
    hopOut(c, o, Math.min(1, o.t / 0.3));
    if (o.t >= 0.3) { o.step = 'walk'; o.t = 0; }
  } else if (o.step === 'walk') {
    if (Math.abs(q.x - o.roadX) > ROAD_HALF + 0.2 || player.booped) { o.step = 'back'; return; }
    const at = o.w.position!, d = Math.max(0.01, Math.hypot(q.x - at.x, q.z - at.z));
    const near = moveEnt(o.w, { x: q.x + (at.x - q.x) / d * 0.55, z: q.z + (at.z - q.z) / d * 0.55 }, dt);
    animPerson(o.d, o.w.moving, dt, false);
    standAt(c, o);
    if (near) { o.step = 'shove'; o.t = 0; o.w.h = Math.atan2(q.x - at.x, q.z - at.z); standAt(c, o); }
  } else if (o.step === 'shove') {
    // arms back, then out
    const k = o.t / 0.2;
    o.d.arms.forEach(a => { a.rotation.x = k < 1 ? 0.5 * k : -1.6; });
    if (k >= 1 && o.t - dt < 0.2) {
      const side = Math.sign(q.x - o.roadX) || Math.sign(q.x - o.w.position!.x) || -1;
      player.h = Math.atan2(o.w.position!.x - q.x, o.w.position!.z - q.z);
      hop({ x: o.roadX + side * (ROAD_HALF + 0.5), z: q.z });
      boop(q);
      popText('Boop!', q);
    }
    if (o.t >= 0.55) { o.step = 'back'; o.t = 0; }
  } else if (o.step === 'back') {
    const there = moveEnt(o.w, o.door, dt);
    animPerson(o.d, o.w.moving, dt, false);
    standAt(c, o);
    if (there) { o.step = 'in'; o.t = 0; }
  } else {
    hopOut(c, o, Math.max(0, 1 - o.t / 0.3));
    if (o.t >= 0.3) {
      o.d.position.set(0, SEAT_Y, SEAT_Z); o.d.rotation.y = 0;
      o.d.legs.forEach(l => { l.rotation.x = 0; });
      o.d.arms.forEach(a => { a.rotation.x = -1.1; });
      c.mood.position.set(0, 1.75, 0); c.mood.visible = false;
      o.w.entity!.destroy();
      c.out = null; c.held = 0; booping = null;
    }
  }
}

/** The heading from one spot to another: queuers face the one ahead of them. */
const facing = (from: XZ, to: XZ) => Math.atan2(to.x - from.x, to.z - from.z);

/** While a scene holds the world (Mr. Fugu's): those already on their way finish, but nobody new comes, nobody passes
 *  by on the road, and nobody waiting loses patience. */
export const calm = gameWorld().get(Calm)!;

export function updCounter(C: Counter, dt: number) {
  if (!C.enabled) return;
  if (!calm.on) C.spawnT -= dt;
  // marketing brings customers in faster and lets the queue grow longer
  if (C.spawnT <= 0 && C.queue.length < C.maxQ + Math.floor(mods[C.crowd] * C.qPer)) {
    C.spawnT = C.spawnEvery * rand(.7, 1.3) / demand() / boost(C.crowd);
    spawnCustomer(C);
  }
  if (!calm.on) passBy(C, dt);
  queueTurn(gameWorld(),C.stock.entity,dt,calm.on,
   (e,i)=>drive(buyers.get(e)!,C.slot(i),dt),(e,i)=>{
    const c=buyers.get(e)!;
    if (c.arrived) { c.h = i === 0 || C.isSled ? C.faceH : facing(C.slot(i), C.slot(i - 1)); }
    const left = 1 - c.wait / C.patience;
    c.bubble.visible = i === 0 && c.arrived && c.got < c.want;
    if (c.bubble.visible) showOrder(C, c, left);
    if (c.held) return; // held up on the road: drive() shows how they feel about it
    c.mood.visible = i > 0 && c.queued && left < 0.5;
    if (c.mood.visible) c.mood.material = moodMat(left < 0.25 ? 'angry' : 'meh');
  });
  tickLine(gameWorld(),C.stock.entity,dt,C.patience,
    (item,_pack,actor)=>buyers.get(actor)!.hands.drawArrival(item),
    (actor,left,expired)=>{
      const c=buyers.get(actor)!;
      pay(C,c);
      buyers.delete(actor);
      depart(C,c,expired?1:starsFor(left));
    });

}

/**
 * Closes the stage 1 counters for good (the restaurant is replacing them). Whoever is queuing pays for what they're
 * holding and goes home without a review. Their meshes stay up, for the stage-up to take down.
 */
export function closeMarket() {
  for (const C of [C1, SLED]) {
    C.enabled = false;
    for(const e of C.stock.entity.get(Lineup)!.customers.splice(0)){
      const c=buyers.get(e)!;
      pay(C,c);buyers.delete(e);depart(C,c);
    }
  }
}

/** Takes what's left on the closed counters (landed fish and bills) to hand over to the restaurant. */
export function marketLeftovers() {
  return {
    fillets: [...C1.stock.drainEntities(), ...SLED.stock.drainEntities()],
    bills: [...C1.cash.drainEntities(), ...SLED.cash.drainEntities()],
  };
}

export function updLeaving(dt: number) {
  for (let i = leaving.length - 1; i >= 0; i--) {
    const c = leaving[i];
    if (drive(c, c.path[0], dt)) c.path.shift();
    if (!c.path.length) {
      scene.remove(c.g); c.hands.retire(); c.entity!.destroy(); c.bt.tex.dispose(); c.bubble.material.dispose();
      leaving.splice(i, 1);
    }
  }
}

/** Facing, walk animation and carried items for every customer. */
export function postCustomers(dt: number) {
  for (const c of leaving.concat(...COUNTERS.map(C => C.queue))) {
    c.g.rotation.y = c.h;
    if (c.g instanceof Person) { animPerson(c.g, c.moving, dt, c.hands.n > 0); c.hands.layout(c.h); }
    else c.hands.layout(0);
  }
}
