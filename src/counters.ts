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
import { addBillValue, newBill } from './items';
import { detail, quietly } from './kit';
import { groundY, level } from './layout';
import { boop as hop, player } from './player';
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

function makeCounter(counterSpec: CounterSpec, stockCap: number): Counter {
  return {
    ...counterSpec, queue: [], spawnT: 1, passT: 5, serveT: 0, meshes: [],
    stock: new Holder(counterSpec.stockSlot, stockCap),
    cash: new Holder(i => {
      const j = i % 6;
      return V(counterSpec.cashPos.x + ((j % 2) - 0.5) * 0.44, FY + 0.03 + Math.floor(i / 6) * 0.065, counterSpec.cashPos.z + (Math.floor(j / 2) - 1) * 0.28);
    }, 90),
  };
}

/** Puts a counter's meshes in the scene, hidden unless it's open. */
function place(counter: Counter, ...ms: Object3D[]) {
  for (const object of ms) { if (!object.parent) scene.add(object); object.visible = counter.enabled; counter.meshes.push(object); }
}
/**
 * A counter `len` long and `depth` deep, its top in `top`'s colour, standing at (x, z) and turned `ry` (its customers on
 * its +z side before the turn). Low: two boxes. High: a fish stall (props.ts).
 */
function counterModel({ len, depth, top, x, z, ry }: { len: number; depth: number; top: number; x: number; z: number; ry: number }) {
  const body = mesh({ geo: new BoxGeometry(len, 0.9, depth), material: 0xE8F1F6, x: 0, y: 0.45, z: 0, cast: true });
  const lid = mesh({ geo: new BoxGeometry(len + 0.1, 0.08, depth + 0.1), material: top, x: 0, y: 0.9, z: 0, cast: true });
  const [group, low, high] = quietly(() => [new Group(), new Group(), stall(len, depth, top).mesh()]);
  group.position.set(x, FY, z); group.rotation.y = ry;
  low.add(body, lid);
  group.add(low, high);
  detail(low, high);
  return group;
}
function dropPad(at: Vector3, icon: string) {
  const decal2 = decal(1.9, (context, width2, height2) => drawPad({ context, width: width2, height: height2, icon }));
  decal2.mesh.position.set(at.x, FY + 0.01, at.z);
  return decal2.mesh;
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
place(C1, counterModel({ len: 2.2, depth: 0.9, top: 0x5FA8C8, x: 3, z: 7.95, ry: 0 }), dropPad(C1.dropPos!, '🐟'));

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
place(SLED, counterModel({ len: 2.2, depth: 0.9, top: 0xF2B33D, x: WIN1.x, z: WIN1.z, ry: Math.PI / 2 }), dropPad(SLED.dropPos!, '🚗'));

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
place(TAKEOUT, counterModel({ len: KIOSK.len, depth: 0.8, top: 0xF2B33D, x: KIOSK.x, z: KIOSK.z, ry: Math.PI / 2 }));

export const COUNTERS = [C1, SLED, TAKEOUT];

/** Opens a counter: it starts taking customers, and its meshes show. Returns them for the pop-in. */
function open(counter: Counter) {
  counter.enabled = true;
  counter.meshes.forEach(object => { object.visible = true; });
  return counter.meshes;
}

/** Fine fillets: fish sells for more at both stage 1 counters. */
export function repriceFish() {
  C1.price = priced(FISH_PRICE.walk, boost('fillets'));
  SLED.price = priced(FISH_PRICE.sled, boost('fillets'));
}

/** The 'sled' unlock: opens the sled window in the fence. */
export function openSled() {
  gapLogs.forEach(object => { object.visible = false; });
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
  const { tex } = canvasTex(320, 150, (context, width2, height2) => {
    context.fillStyle = '#C0392B'; rr({ context, x: 4, y: 4, width: width2 - 8, height: height2 - 8, radius: 18 }); context.fill();
    context.strokeStyle = '#F2C14E'; context.lineWidth = 6; rr({ context, x: 12, y: 12, width: width2 - 24, height: height2 - 24, radius: 12 }); context.stroke();
    context.fillStyle = '#FFF4E6'; context.beginPath(); context.arc(62, height2 / 2, 38, 0, Math.PI * 2); context.fill();
    drawIcon({ context, icon: '🥡', x: 62, y: height2 / 2, size: 54 });
    // the two lines, each shrunk to fit beside the badge
    const line = ({ text, y, size, colour }: { text: string; y: number; size: number; colour: string }) => {
      context.font = `800 ${size}px ${FONT}`;
      const factor = Math.min(1, 186 / context.measureText(text).width);
      context.save(); context.translate(206, y); context.scale(factor, factor);
      context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = colour; context.fillText(text, 0, 0);
      context.restore();
    };
    line({ text: 'Sushi takeout', y: 58, size: 40, colour: '#FFF4E6' });
    line({ text: 'Coming soon', y: 102, size: 36, colour: '#F2C14E' });
  });
  // a board on two legs, stood on the counter and turned to the camera (the window's turned a quarter, to the road)
  const sign = new Group();
  sign.position.y = 0.94; sign.rotation.y = SIGN_TURN - stall.rotation.y;
  // (lit by itself, as the restaurant's signs are, so it reads in the restaurant's shade)
  const board = new Mesh(new PlaneGeometry(1.6, 0.75), new MeshBasicMaterial({ map: tex }));
  board.position.y = 0.6;
  const back = mesh({ geo: new BoxGeometry(1.66, 0.81, 0.04), material: 0x7A1F17, x: 0, y: 0.6, z: -0.025, cast: true });
  sign.add(board, back);
  for (const x of [-0.5, 0.5]) sign.add(mesh({ geo: new BoxGeometry(0.05, 0.25, 0.05), material: 0x5A3A22, x, y: 0.12, z: -0.03, cast: true }));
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
function newCustomer(counter: Counter, at: Vector3, want: number) {
  const isSled = counter.isSled;
  const group = isSled ? makeSled(pick(PARKAS), pick(PARKAS), crowd()) : new Person(pick(PARKAS), 'parka', crowd());
  group.position.copy(at); scene.add(group);
  const bt = canvasTex(128, 128, (context, width2, height2) => drawBubble({ context, width: width2, height: height2, count: want, left: 1, icon: counter.icon }));
  const sp = new Sprite(new SpriteMaterial({ map: bt.tex, depthTest: false }));
  sp.scale.set(0.8, 0.8, 1); sp.position.set(0, isSled ? 2.0 : 1.75, 0); sp.renderOrder = 5; sp.visible = false;
  group.add(sp);
  const mood = newMoodSprite(isSled ? 1.75 : 1.55);
  group.add(mood);
  const customer: Customer = {
    g: group, want, got: 0, h: isSled ? counter.faceH : -Math.PI / 2, speed: isSled ? 5 : 2.4, isSled,
    moving: false, arrived: false, queued: false, wait: 0, payT: 0, bubble: sp, bt, drawn: -1, mood, path: [], held: 0, stopped: false,
    out: null,
    hands: new Holder(isSled
      // on the seat behind the driver, whichever way the sled is facing
      ? i => { const point = group.position, j = i % 2; return V(point.x + (j - 0.5) * 0.36, 0.66 + Math.floor(i / 2) * 0.105, point.z - Math.cos(customer.h) * 0.52); }
      : i => carrySlot(customer, i), 12),
  };
  return customer;
}

function spawnCustomer(counter: Counter) {
  counter.queue.push(newCustomer(counter, counter.spawn(), randi(counter.want[0], counter.want[1])));
}

/** Now and then, a driver on the far lane going the other way: they drive on by without stopping at the counter. */
function passBy(counter: Counter, dt: number) {
  if (!counter.oncoming || (counter.passT -= dt) > 0) return;
  counter.passT = rand(6, 16);
  const [from, to] = counter.oncoming, customer = newCustomer(counter, from, 0);
  customer.h = Math.atan2(to.x - from.x, to.z - from.z);
  customer.path = [to.clone()]; leaving.push(customer);
}

/** Redraws the order bubble when the count or the patience ring has changed. */
function showOrder(counter: Counter, customer: Customer, left: number) {
  const key = (customer.want - customer.got) * 100 + patienceStep(left);
  if (key === customer.drawn) return;
  customer.drawn = key;
  drawBubble({ context: customer.bt.ctx, width: 128, height: 128, count: customer.want - customer.got, left, icon: counter.icon });
  customer.bt.tex.needsUpdate = true;
}

/** Bills for what a customer is holding fly onto the counter's cash stack. */
function pay(counter: Counter, customer: Customer) {
  const from = customer.g.position.clone(); from.y = 1;
  // (in stage 3, the kiosk's takings are Mr. Fugu's rent, all or most of them)
  const values = toTill(customer.hands.all().map(mesh2 => (mesh2.userData.value as number | undefined) ?? counter.price));
  values.forEach((value2, i) => {
    const second = newBill(value2); second.position.copy(from);
    if (counter.cash.hasRoom()) counter.cash.receive({ mesh: second, dur: 0.35 + i * 0.04, arc: 1.0 });
    else {
      // Cash stack is full: fold the value into the top bill instead.
      const top = counter.cash.items[counter.cash.items.length - 1];
      if (top) addBillValue(top, value2); else counter.cash.receive({ mesh: second, dur: 0.35, arc: 1.0 });
    }
  });
  if (values.length) { popText('+' + money(values.reduce((total, value2) => total + value2, 0)), counter.cashPos); till(counter.cashPos); glint(V(counter.cashPos.x, FY + 0.5, counter.cashPos.z)); }
}

function depart(counter: Counter, customer: Customer, stars?: number) {
  if (stars !== undefined) { frontReview(stars); popStars(stars, customer.g.position); review(stars, customer.g.position); }
  customer.bubble.visible = false; customer.mood.visible = false;
  customer.path = counter.exit(); leaving.push(customer);
}

// ---------- on the road ----------
/**
 * A driver sees this far up the road, and stops for anything this far either side of them: half a sled and half a
 * person, so someone on the centre line stops both lanes, and drivers in the other lane go by.
 */
const AHEAD = 4.2, LANE = 0.85;
/** Whether `o` is in the road ahead of `c`, driving towards `tgt`, within `reach`. */
function ahead({ customer, tgt, point, reach }: { customer: Customer; tgt: XZ; point: XZ; reach: number }) {
  const position2 = customer.g.position, dx = tgt.x - position2.x, dz = tgt.z - position2.z, distance = Math.hypot(dx, dz);
  const ox = point.x - position2.x, oz = point.z - position2.z, along = (ox * dx + oz * dz) / distance;
  return along > 0.3 && along < reach && Math.abs(ox * dz - oz * dx) / distance < LANE;
}
/** Every driver on the road: queuing, or on the way home. */
const drivers = () => leaving.concat(...COUNTERS.map(counter => counter.queue)).filter(customer => customer.isSled);

/**
 * Moves a customer towards `tgt`; returns true once there. Drivers stop for the player in the road ahead (on the
 * zebra crossing to her house, or anywhere else), and behind a driver who's stopped. Kept waiting by the player, a
 * driver beeps, then leans on the horn with an angry face, again and again, until the road's clear. If that doesn't
 * work, they get out and boop the player back onto the pavement.
 */
function drive(customer: Customer, tgt: XZ, dt: number) {
  if (customer.out) { getOut(customer, customer.out, dt); customer.stopped = true; customer.moving = false; return false; }
  const going = customer.isSled && Math.hypot(tgt.x - customer.g.position.x, tgt.z - customer.g.position.z) > 0.06;
  // (not the player down in the cellar, under the road)
  const byPlayer = going && !level.down && ahead({ customer, tgt, point: player.g.position, reach: AHEAD });
  customer.stopped = byPlayer || (going && drivers().some(customer2 => customer2 !== customer && customer2.stopped && ahead({ customer, tgt, point: customer2.g.position, reach: 2.8 })));
  if (!byPlayer) {
    if (customer.held) customer.mood.visible = false;
    customer.held = 0;
  } else {
    const was = customer.held;
    customer.held += dt;
    if (was < 0.6 && customer.held >= 0.6) honk({ at: customer.g.position });
    // past 2.5 seconds, a long angry blast every 2.2
    const blasts = (time: number) => (time < 2.5 ? 0 : 1 + Math.floor((time - 2.5) / 2.2));
    if (blasts(customer.held) > blasts(was)) honk({ at: customer.g.position, cross: true });
    customer.mood.visible = customer.held > 1.2;
    if (customer.mood.visible) customer.mood.material = moodMat(customer.held > 2.5 ? 'angry' : 'meh');
    if (customer.held >= BOOP_AT && !booping) customer.out = outOfSeat(customer);
  }
  if (customer.stopped) { customer.moving = false; return false; }
  return moveEnt(customer, tgt, dt);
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
function onSled(customer: Customer, x: number, z: number) {
  const point = customer.g.position, cs = Math.cos(customer.h), sn = Math.sin(customer.h);
  return V(point.x + x * cs + z * sn, 0, point.z - x * sn + z * cs);
}
const SEAT_Y = 0.28, SEAT_Z = 0.1;

function outOfSeat(customer: Customer): Out {
  booping = customer;
  const person = customer.g.children.find((object): object is Person => object instanceof Person)!;
  // out on the side the player's on
  const point = customer.g.position, position2 = player.g.position;
  const side = (position2.x - point.x) * Math.cos(customer.h) - (position2.z - point.z) * Math.sin(customer.h) < 0 ? -1 : 1;
  const walker: Walker = { g: new Object3D(), h: customer.h, speed: 3, moving: false };
  walker.g.position.copy(onSled(customer, 0, SEAT_Z));
  const roadX = Math.abs(point.x - ROAD1_X) < Math.abs(point.x - ROAD2_X) ? ROAD1_X : ROAD2_X;
  return { d: person, w: walker, step: 'out', t: 0, door: onSled(customer, side * 0.85, SEAT_Z), roadX };
}

/** Puts the driver where their walker is, on the ground (or at `y` on the sled), with their angry face over them. */
function standAt(customer: Customer, out2: Out, y = groundY({ point: out2.w.g.position }) - customer.g.position.y) {
  const point = customer.g.position, at = out2.w.g.position, dx = at.x - point.x, dz = at.z - point.z, cs = Math.cos(customer.h), sn = Math.sin(customer.h);
  out2.d.position.set(dx * cs - dz * sn, y, dx * sn + dz * cs);
  out2.d.rotation.y = out2.w.h - customer.h;
  customer.mood.position.set(out2.d.position.x, out2.d.position.y + 1.55 * out2.d.style.height, out2.d.position.z);
  customer.mood.visible = true; customer.mood.material = moodMat('angry');
}

/** A hop between the seat and the spot beside the sled, `k` 0 to 1 of the way out. */
function hopOut(customer: Customer, out2: Out, factor: number) {
  out2.w.g.position.lerpVectors(onSled(customer, 0, SEAT_Z), out2.door, factor);
  out2.d.scale.setScalar((0.85 + 0.15 * factor) * out2.d.style.height);
  const ground = groundY({ point: out2.door }) - customer.g.position.y;
  standAt(customer, out2, SEAT_Y + (ground - SEAT_Y) * factor + Math.sin(Math.PI * factor) * 0.25);
}

/**
 * Out of the sled, over to the player, a shove that hops them back onto the pavement on their side of the road,
 * back to the sled and in again. If the player gets off the road on their own first, the driver goes back.
 */
function getOut(customer: Customer, out2: Out, dt: number) {
  const position2 = player.g.position;
  out2.t += dt;
  if (out2.step === 'out') {
    hopOut(customer, out2, Math.min(1, out2.t / 0.3));
    if (out2.t >= 0.3) { out2.step = 'walk'; out2.t = 0; }
  } else if (out2.step === 'walk') {
    if (Math.abs(position2.x - out2.roadX) > ROAD_HALF + 0.2 || player.booped) { out2.step = 'back'; return; }
    const at = out2.w.g.position, distance = Math.max(0.01, Math.hypot(position2.x - at.x, position2.z - at.z));
    const near = moveEnt(out2.w, { x: position2.x + (at.x - position2.x) / distance * 0.55, z: position2.z + (at.z - position2.z) / distance * 0.55 }, dt);
    animPerson({ person: out2.d, moving: out2.w.moving, dt, carrying: false });
    standAt(customer, out2);
    if (near) { out2.step = 'shove'; out2.t = 0; out2.w.h = Math.atan2(position2.x - at.x, position2.z - at.z); standAt(customer, out2); }
  } else if (out2.step === 'shove') {
    // arms back, then out
    const factor = out2.t / 0.2;
    out2.d.arms.forEach(group => { group.rotation.x = factor < 1 ? 0.5 * factor : -1.6; });
    if (factor >= 1 && out2.t - dt < 0.2) {
      const side = Math.sign(position2.x - out2.roadX) || Math.sign(position2.x - out2.w.g.position.x) || -1;
      player.h = Math.atan2(out2.w.g.position.x - position2.x, out2.w.g.position.z - position2.z);
      hop({ x: out2.roadX + side * (ROAD_HALF + 0.5), z: position2.z });
      boop(position2);
      popText('Boop!', position2);
    }
    if (out2.t >= 0.55) { out2.step = 'back'; out2.t = 0; }
  } else if (out2.step === 'back') {
    const there = moveEnt(out2.w, out2.door, dt);
    animPerson({ person: out2.d, moving: out2.w.moving, dt, carrying: false });
    standAt(customer, out2);
    if (there) { out2.step = 'in'; out2.t = 0; }
  } else {
    hopOut(customer, out2, Math.max(0, 1 - out2.t / 0.3));
    if (out2.t >= 0.3) {
      out2.d.position.set(0, SEAT_Y, SEAT_Z); out2.d.rotation.y = 0;
      out2.d.legs.forEach(group => { group.rotation.x = 0; });
      out2.d.arms.forEach(group => { group.rotation.x = -1.1; });
      customer.mood.position.set(0, 1.75, 0); customer.mood.visible = false;
      customer.out = null; customer.held = 0; booping = null;
    }
  }
}

/** The heading from one spot to another: queuers face the one ahead of them. */
const facing = (from: XZ, to: XZ) => Math.atan2(to.x - from.x, to.z - from.z);

/** While a scene holds the world (Mr. Fugu's): those already on their way finish, but nobody new comes, nobody passes
 *  by on the road, and nobody waiting loses patience. */
export const calm = { on: false };

export function updCounter(counter: Counter, dt: number) {
  if (!counter.enabled) return;
  if (!calm.on) counter.spawnT -= dt;
  // marketing brings customers in faster and lets the queue grow longer
  if (counter.spawnT <= 0 && counter.queue.length < counter.maxQ + Math.floor(mods[counter.crowd] * counter.qPer)) {
    counter.spawnT = counter.spawnEvery * rand(.7, 1.3) / demand() / boost(counter.crowd);
    spawnCustomer(counter);
  }
  if (!calm.on) passBy(counter, dt);
  counter.queue.forEach((customer, i) => {
    customer.arrived = drive(customer, counter.slot(i), dt);
    if (customer.arrived) { customer.h = i === 0 || counter.isSled ? counter.faceH : facing(counter.slot(i), counter.slot(i - 1)); customer.queued = true; }
    if (customer.queued && !calm.on) customer.wait += dt;
    const left = 1 - customer.wait / counter.patience;
    customer.bubble.visible = i === 0 && customer.arrived && customer.got < customer.want;
    if (customer.bubble.visible) showOrder(counter, customer, left);
    if (customer.held) return; // held up on the road: drive() shows how they feel about it
    customer.mood.visible = i > 0 && customer.queued && left < 0.5;
    if (customer.mood.visible) customer.mood.material = moodMat(left < 0.25 ? 'angry' : 'meh');
  });
  // Out of patience: leave without the rest of the order, paying only for what they got.
  for (let i = counter.queue.length - 1; i >= 0; i--) {
    const customer = counter.queue[i];
    if (customer.wait >= counter.patience && customer.got < customer.want && customer.hands.incoming === 0) {
      counter.queue.splice(i, 1);
      pay(counter, customer);
      depart(counter, customer, 1);
    }
  }
  const customer2 = counter.queue[0];
  if (customer2 && customer2.arrived && customer2.got < customer2.want) {
    counter.serveT -= dt;
    if (counter.serveT <= 0 && counter.stock.items.length) {
      counter.serveT = 0.16;
      customer2.hands.receive({ mesh: counter.stock.take()!, dur: 0.3, arc: 0.6 });
      customer2.got++;
    }
  }
  if (customer2 && customer2.got >= customer2.want && customer2.hands.incoming === 0) {
    customer2.payT += dt;
    if (customer2.payT > 0.2) {
      pay(counter, customer2);
      counter.queue.shift();
      depart(counter, customer2, starsFor(1 - customer2.wait / counter.patience));
    }
  }
}

/**
 * Closes the stage 1 counters for good (the restaurant is replacing them). Whoever is queuing pays for what they're
 * holding and goes home without a review. Their meshes stay up, for the stage-up to take down.
 */
export function closeMarket() {
  for (const counter of [C1, SLED]) {
    counter.enabled = false;
    for (const customer of counter.queue.splice(0)) { pay(counter, customer); depart(counter, customer); }
  }
}

/** Takes what's left on the closed counters (landed fish and bills) to hand over to the restaurant. */
export function marketLeftovers() {
  return {
    fillets: [...C1.stock.items.splice(0), ...SLED.stock.items.splice(0)],
    bills: [...C1.cash.items.splice(0), ...SLED.cash.items.splice(0)],
  };
}

export function updLeaving(dt: number) {
  for (let i = leaving.length - 1; i >= 0; i--) {
    const customer = leaving[i];
    if (drive(customer, customer.path[0], dt)) customer.path.shift();
    if (!customer.path.length) {
      scene.remove(customer.g); customer.hands.clear(); customer.bt.tex.dispose(); customer.bubble.material.dispose();
      leaving.splice(i, 1);
    }
  }
}

/** Facing, walk animation and carried items for every customer. */
export function postCustomers(dt: number) {
  for (const customer of leaving.concat(...COUNTERS.map(counter => counter.queue))) {
    customer.g.rotation.y = customer.h;
    if (customer.g instanceof Person) { animPerson({ person: customer.g, moving: customer.moving, dt, carrying: customer.hands.count2 > 0 }); customer.hands.layout(customer.h); }
    else customer.hands.layout(0);
  }
}
