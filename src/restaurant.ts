// Floe Sushi (stage 2): the conveyor-belt sushi bar. Fish slices and bags of rice are dropped off at the kitchen
// line facing the dock; the prep cooks there toss one of each to a chef standing inside the bar, who makes a
// plate and puts it on the belt circling them. Well-dressed diners come in through the front gate, sit at the
// bar, take plates as they pass, and pay at the register on the way out. Chefs also pack boxes for the takeout
// kiosk. Plates for diners at the garden tables go on a serving counter out front instead, and the waiters
// (garden.ts) carry them over.
import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshPhongMaterial, Quaternion,
  Shape, ShapeGeometry, Sprite, SpriteMaterial, Vector3 as V3, type Object3D, type Path, type Vector3,
} from 'three';
import { drawBubble, patienceStep } from './bubble';
import { animPerson, moveEnt, Person, SUITS, type Walker } from './characters';
import { TAKEOUT } from './counters';
import { decal, drawPad } from './decals';
import { newFish } from './fishModel';
import { boost, PREMIUM, priced, SUSHI_PRICE } from './economy';
import { isHigh } from './graphics';
import { fly, Holder } from './holder';
import { addBillValue, billValue, newBill, newBox, newPlate, newRice } from './items';
import { detail, pack, quietly, rbox } from './kit';
import { steamer } from './fx';
import { inHall, pushOutOfBox, stage } from './layout';
import { beltSlat, chefBoard, kitchenLine, pleatToque, registerDesk, stool as roundStool, sushiBar } from './propsKitchen';
import { demand, starsFor } from './rating';
import { frontReview, toTill } from './front';
import { clink, review, till } from './sfx';
import { canvasTex, G, mat, mesh, painted, scene, type CanvasTex } from './render';
import { pile } from './stations';
import { popStars, popText } from './ui';
import { d2xz, FY, money, pick, rand, randi, V, type XZ } from './util';
import { crowd, DRESSES } from './wardrobe';
const CLOCKWISE = true;


// ---------- layout ----------
/** The bar is a stadium (two straights joined by half circles); R is the radius of the plate belt's centre line. */
const BAR = { x: 0, z: 9.0, L: 4.2, R: 1.25 };
/** The counter's inner edge (chefs stand inside it) and outer edge, its height and the belt's half-width. */
const BAR_IN = 0.7, BAR_OUT = 1.95, BAR_H = 0.85, BELT_HALF = 0.22;
/** Where diners sit, and where their empty plates stack, as distances from the bar's centre line. */
const SEAT_R = 2.45, LEDGE_R = 1.7;
/** The kitchen line along the north side, facing the dock: fish on its east half, rice on the west half. */
export const KITCHEN = { x: 0, z: 2.6, w: 12, d: 1.0, h: 0.8 };
export const FISH_DROP = V(2.6, FY, 1.05);
export const RICE_DROP = V(-2.6, FY, 1.05);
/** How near the chefs' pads things are dropped off, as at the stage 1 counters: up to the kitchen line's front. */
export const DROP_R = 1.0;
/** Where diners' bills land, by the gate; the register desk is behind it. */
// Between two of the south wall's posts, so that neither they nor the beam over them hides the cash from the camera.
export const REGISTER = V(5.0, 0, 13.7);
const DESK = { x: 6.5, z: 14.3, w: 1.2, d: 0.6 };
const STREET = V(0.5, 0, 34);
const GARDEN = V(0.4, 0, 18.6), GATE = V(0.2, 0, 15.6), ENTRANCE = V(0, 0, 14.0);
const HOME = [V(-0.4, 0, 18.6), V(-0.6, 0, 34)];
/** Plate slots around the belt, and seconds for the belt to move one slot along. */
export const SLOTS = 30;
const STEP = 1.0;
const PERIM = 4 * BAR.L + 2 * Math.PI * BAR.R;
const SP = PERIM / SLOTS;
const SLICE = 0.8, EAT = 1.5;
/** Seconds between diners coming in, before the rating and marketing bring them faster. */
export const SPAWN_EVERY = 3.5;
/** A bag of rice makes this many plates. */
export const PLATES_PER_BAG = 2;
/** Seconds a seated diner waits for plates, in total, before giving up. */
export const PATIENCE = 40;
/** Rice delivered with the restaurant, so the first plates can be made before there's money for more. */
export const STARTER_RICE = 6;

/** Point on the belt's centre line, `s` metres along it (from the north-west corner, clockwise seen from above). */
function barPoint(scale2: number) {
  const { x, z, L, R } = BAR;
  scale2 = ((scale2 % PERIM) + PERIM) % PERIM;
  if (scale2 < 2 * L) return V(x - L + scale2, 0, z - R);
  scale2 -= 2 * L;
  if (scale2 < Math.PI * R) { const angle = -Math.PI / 2 + scale2 / R; return V(x + L + R * Math.cos(angle), 0, z + R * Math.sin(angle)); }
  scale2 -= Math.PI * R;
  if (scale2 < 2 * L) return V(x + L - scale2, 0, z + R);
  const first = Math.PI / 2 + (scale2 - 2 * L) / R;
  return V(x - L + R * Math.cos(first), 0, z + R * Math.sin(first));
}

/** Index of the slot position nearest a point. */
export function slotNear(point: XZ) {
  let best = 0, bd = Infinity;
  for (let index = 0; index < SLOTS; index++) {
    const distance = d2xz(barPoint(index * SP), point);
    if (distance < bd) { bd = distance; best = index; }
  }
  return best;
}

const axisX = (x: number) => Math.min(BAR.x + BAR.L, Math.max(BAR.x - BAR.L, x));

/**
 * The serving counter out in the garden, against the front wall east of the gate: the chefs put the garden tables'
 * plates there, the way they pack boxes for the kiosk, and the waiters carry them over.
 */
export const PASS = { x: 5.2, z: 15.95, w: 1.7, d: 0.5, h: 0.9 };

// ---------- state ----------
export interface Seat {
  /** Where the diner sits (y raised onto the stool). */
  pos: Vector3;
  h: number;
  /** Slot position in front of the seat. */
  q: number;
  /** Spot on the counter where the diner's plates stack up. */
  ledge: Vector3;
  /** Walking route from the entrance (from the garden path, for a garden table). */
  via: Vector3[];
  diner: Diner | null;
  /** At a garden table: a waiter brings the plates instead of the belt. */
  garden?: boolean;
}

interface Chef {
  g: Person;
  q: number;
  board: Vector3;
  state: 'idle' | 'fetch' | 'slice' | 'ready';
  t: number;
  /** Fish and rice on their way to (or on) the board. */
  parts: Mesh[];
  landed: number;
  plate: Mesh | null;
}

/** A cook at the kitchen line, who tosses fish or rice to the chefs. */
interface Cook { g: Person; t: number }

export interface Diner extends Walker {
  g: Person;
  seat: Seat;
  state: 'walk' | 'wait' | 'eat' | 'leave';
  want: number;
  /** Prices of the plates eaten so far, paid on the way out. */
  bill: number[];
  /** Seconds spent waiting for plates. */
  wait: number;
  t: number;
  path: Vector3[];
  plate: Mesh | null;
  /** Empty plates stacked on the counter. */
  stack: Mesh[];
  /** Plates a waiter has set down, not started yet, and how many more are made for them and on the way. */
  served: Mesh[];
  coming: number;
  bubble: Sprite;
  bt: CanvasTex;
  drawn: number;
}

export const sushi = {
  /** The restaurant is open (stage 2). */
  built: false,
  premium: false,
  /** Plates riding the belt, by slot. */
  slots: Array<Mesh | null>(SLOTS).fill(null),
  /** Slots moved so far (mod SLOTS), and time into the current move. */
  offset: 0,
  t: 0,
  seats: [] as Seat[],
  chefs: [] as Chef[],
  cooks: [] as Cook[],
  diners: [] as Diner[],
  spawnT: 3,
  /** Alternates plates and takeout boxes, and the belt and the serving counter. */
  flip: false,
  passFlip: false,
  /** Plates' worth of rice left in the bag the chefs have open: a bag makes two. */
  portions: 0,
};

/** Fish slices waiting on the kitchen line's east half. */
export const fishTray = new Holder(i => {
  const j = i % 12;
  return V(FISH_DROP.x + ((j % 4) - 1.5) * 0.42, FY + KITCHEN.h + 0.04 + Math.floor(i / 12) * 0.085, KITCHEN.z + (Math.floor(j / 4) - 1) * 0.28);
}, 48);
/** Rice bags on the west half. */
export const ricePot = new Holder(i => {
  const j = i % 8;
  return V(RICE_DROP.x + ((j % 4) - 1.5) * 0.34, FY + KITCHEN.h + 0.04 + Math.floor(i / 8) * 0.085, KITCHEN.z + (Math.floor(j / 4) - 0.5) * 0.3);
}, 48);
/** Plates on the serving counter, five along it and stacking up, each for a diner at a garden table. */
export const servingPass = new Holder(i => V(PASS.x + ((i % 5) - 2) * 0.34, 0.02 + PASS.h + 0.035 + Math.floor(i / 5) * 0.05, PASS.z), 15);
export const register = new Holder(i => {
  const j = i % 6;
  return V(REGISTER.x + ((j % 2) - 0.5) * 0.44, FY + 0.03 + Math.floor(i / 6) * 0.065, REGISTER.z + (Math.floor(j / 2) - 1) * 0.28);
}, 90);

const pads = [
  decal(DROP_R * 2, (context, width, height) => drawPad({ context, width, height, icon: '🐟' })), decal(DROP_R * 2, (context, width, height) => drawPad({ context, width, height, icon: '🍚' })),
];
pads.forEach((decal2, i) => {
  const at = i ? RICE_DROP : FISH_DROP;
  decal2.mesh.position.set(at.x, FY + 0.01, at.z); decal2.mesh.visible = false;
});

/** How much more sushi sells for: Chef's specials, and the premium menu. */
export const sushiBoost = () => boost('specials') * (sushi.premium ? PREMIUM : 1);
/** What a plate made now sells for. */
export const platePrice = () => priced(SUSHI_PRICE.plate, sushiBoost());
/** Updates the takeout boxes' price to match. */
export const repriceSushi = () => { TAKEOUT.price = priced(SUSHI_PRICE.box, sushiBoost()); };
/** Which belt slot is passing position `q` right now. */
const slotAt = (other: number) => (((other - sushi.offset) % SLOTS) + SLOTS) % SLOTS;
function slotPos(j: number) {
  const vector = barPoint((j + sushi.offset + sushi.t / STEP) * SP);
  vector.y = FY + BAR_H + 0.03;
  return vector;
}

// ---------- furniture ----------
function stadium(point: Path, radius: number) {
  const { L } = BAR;
  point.moveTo(-L, -radius); point.lineTo(L, -radius);
  point.absarc(L, 0, radius, -Math.PI / 2, Math.PI / 2, !CLOCKWISE);
  point.lineTo(-L, radius);
  point.absarc(-L, 0, radius, Math.PI / 2, Math.PI * 1.5, !CLOCKWISE);
}
function ring(r0: number, r1: number) {
  const shape = new Shape(); stadium(shape, r1);
  const hole = new Shape(); stadium(hole, r0); shape.holes.push(hole);
  return shape;
}
function group(x: number, z: number) {
  const group2 = new Group(); group2.position.set(x, 0, z); group2.visible = false; scene.add(group2);
  return group2;
}

/**
 * Where the belt's centre line is `s` metres along (as barPoint, around the bar's middle), and which way it runs
 * there (a turn about the vertical), into `out`, without making anything: the belt's slats move every frame.
 */
function beltAt(scale2: number, out: { x: number; z: number; ry: number }) {
  const { L, R } = BAR;
  scale2 = ((scale2 % PERIM) + PERIM) % PERIM;
  let angle: number, cx = L;
  if (scale2 < 2 * L) { out.x = -L + scale2; out.z = -R; out.ry = 0; return; }
  scale2 -= 2 * L;
  if (scale2 < Math.PI * R) angle = -Math.PI / 2 + scale2 / R;
  else {
    scale2 -= Math.PI * R;
    if (scale2 < 2 * L) { out.x = L - scale2; out.z = R; out.ry = Math.PI; return; }
    angle = Math.PI / 2 + (scale2 - 2 * L) / R; cx = -L;
  }
  out.x = cx + R * Math.cos(angle); out.z = R * Math.sin(angle);
  // running clockwise seen from above: along (-sin a, cos a)
  out.ry = -Math.atan2(Math.cos(angle), -Math.sin(angle));
}

/** The belt's slats on High, a chain of them that runs round with the plates. */
const SLATS = Math.round(PERIM / 0.2);
let slats: InstancedMesh | null = null;

/** The bar with its belt. Low: a plain ring and a flat belt. High: the bar in detail (propsKitchen.ts), and the belt's slats. */
const bar = group(BAR.x, BAR.z);
{
  const counter = new Mesh(
    new ExtrudeGeometry(ring(BAR_IN, BAR_OUT), { depth: BAR_H, bevelEnabled: false, curveSegments: 18 }),
    [mat(0xE9D9C0), mat(0x7A3B2E)],
  );
  counter.rotation.x = -Math.PI / 2; counter.position.y = FY;
  counter.castShadow = counter.receiveShadow = true; bar.add(counter);
  const belt = new Mesh(new ShapeGeometry(ring(BAR.R - BELT_HALF, BAR.R + BELT_HALF), 18), mat(0x3C4C58));
  belt.rotation.x = -Math.PI / 2; belt.position.y = FY + BAR_H + 0.005; bar.add(belt);
  quietly(() => {
    const low = new Group(), high = new Group();
    low.add(counter, belt);
    high.add(sushiBar({ loser: BAR.L, rIn: BAR_IN, rOut: BAR_OUT, height: BAR_H, beltR: BAR.R, beltHalf: BELT_HALF, fy: FY }).mesh());
    slats = new InstancedMesh(pack(beltSlat(PERIM / SLATS - 0.03, BELT_HALF * 2).pieces), painted, SLATS);
    slats.position.y = FY + BAR_H + 0.008; slats.receiveShadow = true;
    // it moves its slats itself, every frame, so it's never left out for where they were when it was first drawn
    slats.frustumCulled = false;
    // none laid out until the restaurant opens (moveBelt)
    slats.count = 0;
    high.add(slats);
    bar.add(low, high);
    detail(low, high);
  });
}

const slat = { x: 0, z: 0, ry: 0 }, slatM = new Matrix4(), slatQ = new Quaternion(), slatP = new V3(), ONE = new V3(1, 1, 1), UP = new V3(0, 1, 0);
/** Moves the belt's slats on with the plates (High only: on Low the belt is flat). */
function moveBelt() {
  if (!slats || !isHigh()) return;
  slats.count = SLATS;
  const run = (sushi.offset + sushi.t / STEP) * SP, gap = PERIM / SLATS;
  for (let index = 0; index < SLATS; index++) {
    beltAt(run + index * gap, slat);
    slatM.compose(slatP.set(slat.x, 0, slat.z), slatQ.setFromAxisAngle(UP, slat.ry), ONE);
    slats.setMatrixAt(index, slatM);
  }
  slats.instanceMatrix.needsUpdate = true;
}

/** The kitchen line: a long steel counter with a glass case of fish in the middle, rice cookers and a whole tuna. */
// Low: plain blocks. High: steel doors and handles, a framed case on ice, rice cookers with their buttons (propsKitchen.ts).
const kitchen = group(KITCHEN.x, KITCHEN.z);
{
  const low: Object3D[] = [];
  low.push(mesh({ geo: new BoxGeometry(KITCHEN.w, KITCHEN.h, KITCHEN.d), material: 0xB8C4CC, x: 0, y: FY + KITCHEN.h / 2, z: 0, cast: true }));
  low.push(mesh({ geo: new BoxGeometry(KITCHEN.w + 0.06, 0.05, KITCHEN.d + 0.06), material: 0xE9EEF2, x: 0, y: FY + KITCHEN.h + 0.01, z: 0, cast: true }));
  const glass = new MeshPhongMaterial({ color: 0xCFEFFA, transparent: true, opacity: .35, shininess: 100 });
  low.push(mesh({ geo: new BoxGeometry(2.4, 0.42, 0.7), material: glass, x: 0, y: FY + KITCHEN.h + 0.25, z: 0 }));
  [0xFF8A5C, 0xD8394B, 0xFFD24A, 0xFF8A5C, 0xD8394B, 0xFFD24A].forEach((color2, i) => {
    low.push(mesh({ geo: new BoxGeometry(0.32, 0.06, 0.24), material: color2, x: -0.95 + i * 0.38, y: FY + KITCHEN.h + 0.07, z: 0 }));
  });
  for (const x of [-5.3, -4.4]) {
    low.push(mesh({ geo: new CylinderGeometry(0.38, 0.34, 0.5, 18), material: 0x9AA9B4, x, y: FY + KITCHEN.h + 0.27, z: 0, cast: true }));
    low.push(mesh({ geo: new CylinderGeometry(0.4, 0.4, 0.06, 18), material: 0x5B6B78, x, y: FY + KITCHEN.h + 0.55, z: 0 }));
  }
  low.push(mesh({ geo: new BoxGeometry(1.5, 0.05, 0.6), material: 0xE9D9C0, x: 4.9, y: FY + KITCHEN.h + 0.05, z: 0, cast: true }));
  // lying on its side on the board
  const tuna = newFish().g; tuna.position.set(5.0, FY + KITCHEN.h + 0.2, 0); tuna.rotation.x = Math.PI / 2; kitchen.add(tuna);
  quietly(() => {
    const lo = new Group(), hi = new Group(), { b, fine } = kitchenLine({ width: KITCHEN.w, depth: KITCHEN.d, height: KITCHEN.h, fy: FY });
    lo.add(...low);
    hi.add(b.mesh(), fine.mesh({ cast: false }), mesh({ geo: rbox({ width: 2.4, height: 0.42, depth: 0.7, radius: 0.03 }), material: glass, x: 0, y: FY + KITCHEN.h + 0.25, z: 0 }));
    kitchen.add(lo, hi);
    detail(lo, hi);
  });
  // steam from the rice cookers' vents (fx.ts, on High), while the restaurant's open
  for (const x of [-5.3, -4.4]) steamer(V(KITCHEN.x + x + 0.2, FY + KITCHEN.h + 0.66, KITCHEN.z - 0.06), () => stage.n === 2);
}

/** The register desk. */
const desk = group(DESK.x, DESK.z);
{
  const low = [
    mesh({ geo: new BoxGeometry(DESK.w, 0.8, DESK.d), material: 0x8E2B2B, x: 0, y: FY + 0.4, z: 0, cast: true }),
    mesh({ geo: new BoxGeometry(DESK.w + 0.04, 0.05, DESK.d + 0.04), material: 0xF2C14E, x: 0, y: FY + 0.82, z: 0, cast: true }),
    mesh({ geo: new BoxGeometry(0.4, 0.3, 0.3), material: 0x22303C, x: 0.2, y: FY + 1.0, z: 0, cast: true }),
  ];
  quietly(() => {
    const lo = new Group(), hi = registerDesk({ width: DESK.w, distance: DESK.d, fy: FY, tx: 0.2 }).mesh();
    lo.add(...low);
    desk.add(lo, hi);
    detail(lo, hi);
  });
}

/** High's stool and chef's board, shared by them all. */
const ROUND = quietly(() => ({ stool: pack(roundStool().pieces), board: pack(chefBoard().pieces) }));

function stool(x: number, z: number) {
  const group2 = new Group(); group2.position.set(x, FY, z);
  const leg = mesh({ geo: G.cyl, material: 0x2C3A47, x: 0, y: 0.23, z: 0, cast: true }); leg.scale.set(0.06, 0.46, 0.06); group2.add(leg);
  const top = mesh({ geo: G.cyl, material: 0xC0392B, x: 0, y: 0.49, z: 0, cast: true }); top.scale.set(0.22, 0.07, 0.22); group2.add(top);
  quietly(() => {
    const low = new Group(), high = mesh({ geo: ROUND.stool, material: painted, x: 0, y: 0, z: 0, cast: true });
    low.add(leg, top);
    group2.add(low, high);
    detail(low, high);
  });
  scene.add(group2);
  return group2;
}

// ---------- seats ----------
/** Stools along both sides of the bar; the restaurant opens with the middle ten. */
const SEAT_X = [-4.2, -3.15, -2.1, -1.05, 0, 1.05, 2.1, 3.15, 4.2];
const AISLE = 7.4, NORTH_WALK = 5.3;
/** The walkway between the bar's south seats and the entrance. */
const SOUTH_WALK = 12.9;
type SeatSpec = [x: number, side: -1 | 1];
const rows = (xs: number[]): SeatSpec[] => xs.flatMap((x): SeatSpec[] => [[x, 1], [x, -1]]);
const FIRST_SEATS = rows(SEAT_X.slice(2, 7));
const MORE_SEATS = rows([...SEAT_X.slice(0, 2), ...SEAT_X.slice(7)]);

/** A seat facing the bar (side -1 is the north row), its stool, and the way there from the entrance. */
function addSeat([x, side]: SeatSpec) {
  const z = BAR.z + side * SEAT_R, aisle = x < 0 ? -AISLE : AISLE;
  const via = side > 0 ? [V(x, 0, SOUTH_WALK)] : [V(aisle, 0, SOUTH_WALK), V(aisle, 0, NORTH_WALK), V(x, 0, NORTH_WALK)];
  sushi.seats.push({
    pos: V(x, FY + 0.25, z), h: side > 0 ? Math.PI : 0,
    q: slotNear({ x: axisX(x), z: BAR.z + side * BAR.R }),
    ledge: V(x, FY + BAR_H + 0.02, BAR.z + side * LEDGE_R),
    via, diner: null,
  });
  return stool(x, z);
}

// ---------- kitchen staff ----------
/** Chefs stand inside the bar; the first faces the kitchen line, the others the front. */
const CHEF_SPOTS = [{ x: 0, side: -1 }, { x: -2.4, side: 1 }, { x: 2.4, side: 1 }];

function addChef() {
  const { x, side } = CHEF_SPOTS[sushi.chefs.length];
  const person = new Person(0xF4F6F8, 'chef');
  person.position.set(x, FY, BAR.z); person.rotation.y = side < 0 ? Math.PI : 0;
  for (const arm of person.arms) arm.rotation.x = -0.9;
  const board = mesh({ geo: new BoxGeometry(0.5, 0.04, 0.22), material: 0xE9D9C0, x: 0, y: BAR_H + 0.02, z: 0.86, cast: true });
  person.add(board);
  quietly(() => {
    const high = mesh({ geo: ROUND.board, material: painted, x: 0, y: BAR_H + 0.02, z: 0.86, cast: true });
    person.add(high);
    detail(board, high);
  });
  pleatToque(person);
  scene.add(person);
  sushi.chefs.push({
    g: person, q: slotNear({ x, z: BAR.z + side * BAR.R }), board: V(x, FY + BAR_H + 0.07, BAR.z + side * 0.86),
    state: 'idle', t: 0, parts: [], landed: 0, plate: null,
  });
  return person;
}

/** The two cooks behind the kitchen line, one at the fish and one at the rice. */
function addCooks() {
  return [FISH_DROP, RICE_DROP].map(at => {
    const person = new Person(0xF4F6F8, 'chef');
    person.position.set(at.x, FY, KITCHEN.z + KITCHEN.d / 2 + 0.65); person.rotation.y = Math.PI;
    pleatToque(person);
    scene.add(person);
    sushi.cooks.push({ g: person, t: 0 });
    return person;
  });
}

function updCook(cook: Cook, dt: number) {
  cook.t = Math.max(0, cook.t - dt);
  // a throwing swing while tossing, otherwise hands over the counter
  cook.g.arms[1].rotation.x = cook.t > 0 ? -0.9 - Math.sin((1 - cook.t / 0.35) * Math.PI) * 1.6 : -0.9;
  cook.g.arms[0].rotation.x = -0.9;
}

/**
 * Boxes the kiosk could use: what the snowmobiles queuing there still want, plus a few in stock for the next one,
 * less what's there. Chefs pack boxes (every other order) only while it's short, so plates keep coming for diners.
 */
function boxesWanted() {
  if (!TAKEOUT.enabled || !TAKEOUT.stock.hasRoom()) return 0;
  return TAKEOUT.queue.reduce((total, customer) => total + customer.want - customer.got, 0) + 4 - TAKEOUT.stock.count2;
}

const seated = (diner2: Diner) => diner2.state === 'wait' || diner2.state === 'eat';
/** Plates a diner at a garden table still needs made: not eaten, not in front of them, not on their way. */
export const owed = (diner2: Diner) => diner2.want - diner2.bill.length - (diner2.plate ? 1 : 0) - diner2.served.length - diner2.coming;

/**
 * The garden diner a plate a chef has made should go to, if any: whoever has waited longest with nothing on the way.
 * When diners at the bar are short of plates too, the belt and the serving counter take turns (`share`); a plate
 * that's waiting for room on the belt goes to the garden whenever anyone there needs one.
 */
function gardenOrder({ share }: { share: boolean }) {
  if (!servingPass.hasRoom()) return null;
  const want = sushi.diners.filter(diner2 => diner2.seat.garden && seated(diner2) && owed(diner2) > 0);
  if (!want.length) return null;
  const barShort = sushi.diners.filter(diner2 => !diner2.seat.garden && diner2.state === 'wait').length > sushi.slots.filter(Boolean).length;
  if (share && barShort && !(sushi.passFlip = !sushi.passFlip)) return null;
  return want.sort((first, second) => +(first.coming > 0) - +(second.coming > 0) || second.wait - first.wait)[0];
}

/** Sends a chef's plate out to the serving counter for diner `d`. */
function toPass(chef: Chef, point: Mesh, diner2: Diner) {
  diner2.coming++; point.userData.diner = diner2;
  servingPass.receive({ mesh: point, dur: 1.0, arc: 2.6, cb: mesh2 => clink(mesh2.position) });
  chef.plate = null; chef.state = 'idle';
}

/** Gets a fish slice and a bag of rice tossed over when both are there, and slices them into a plate (or a box). */
function updChef(chef: Chef, dt: number) {
  if (chef.state === 'idle' && fishTray.items.length && (sushi.portions || ricePot.items.length)) {
    // a bag of rice makes two plates: the cooks only toss a new one when the open bag is used up
    chef.parts = [fishTray.take()!];
    if (!sushi.portions) { chef.parts.push(ricePot.take()!); sushi.portions = PLATES_PER_BAG; }
    sushi.portions--;
    chef.landed = 0; chef.state = 'fetch';
    sushi.cooks.forEach(cook => { cook.t = 0.35; });
    // the kitchen crew upgrade makes the toss and the slicing quicker
    const quick = boost('crew');
    chef.parts.forEach((mesh2, i) => fly({ object: mesh2, toFn: () => chef.board, dur: (0.75 + i * 0.08) / quick, arc: 2.2, done: () => {
      if (++chef.landed === chef.parts.length) { chef.state = 'slice'; chef.t = SLICE / quick; }
    } }));
  } else if (chef.state === 'slice') {
    chef.t -= dt;
    if (chef.t <= 0) {
      chef.parts.forEach(mesh2 => scene.remove(mesh2)); chef.parts = [];
      if (boxesWanted() > 0 && (sushi.flip = !sushi.flip)) {
        const second = newBox({ value: TAKEOUT.price, premium: sushi.premium });
        second.position.copy(chef.board);
        TAKEOUT.stock.receive({ mesh: second, dur: 1.0, arc: 2.6 });
        chef.state = 'idle';
      } else {
        const point = newPlate({ value: platePrice(), premium: sushi.premium }), diner2 = gardenOrder({ share: true });
        point.position.copy(chef.board);
        if (diner2) toPass(chef, point, diner2);
        else { scene.add(point); chef.plate = point; chef.state = 'ready'; }
      }
    }
  } else if (chef.state === 'ready') {
    // Onto the belt as soon as the slot passing in front is free, or out to the garden if it's wanted there first.
    const j = slotAt(chef.q), diner3 = gardenOrder({ share: false });
    if (diner3) toPass(chef, chef.plate!, diner3);
    else if (!sushi.slots[j]) {
      const mesh2 = chef.plate!;
      chef.plate = null; chef.state = 'idle';
      sushi.slots[j] = mesh2; mesh2.userData.flying = true;
      fly({ object: mesh2, toFn: () => slotPos(j), dur: 0.3, arc: 0.5, done: () => { mesh2.userData.flying = false; clink(mesh2.position); } });
    }
  }
  chef.g.arms[1].rotation.x = chef.state === 'slice' ? -0.9 - Math.abs(Math.sin(chef.t * 18)) * 0.7 : -0.9;
}

// ---------- diners ----------
function spawnDiner() {
  const free = sushi.seats.filter(seat2 => !seat2.diner);
  if (!free.length) return;
  const seat = pick(free);
  const who = crowd();
  const person = new Person(pick(who.woman ? DRESSES : SUITS), 'fancy', who);
  person.position.copy(STREET); scene.add(person);
  const want = randi(1, 3);
  const bt = canvasTex(128, 128, (context, width, height) => drawBubble({ context, width, height, count: want, left: 1, icon: 'sushi' }));
  const sp = new Sprite(new SpriteMaterial({ map: bt.tex, depthTest: false }));
  sp.scale.set(0.8, 0.8, 1); sp.position.set(0, 1.95, 0); sp.renderOrder = 5; sp.visible = false;
  person.add(sp);
  const diner2: Diner = {
    g: person, h: Math.PI, speed: 2.4, moving: false, seat, state: 'walk', want, bill: [], wait: 0, t: 0,
    path: [GARDEN.clone(), ...(seat.garden ? [] : [GATE.clone(), ENTRANCE.clone()]), ...seat.via.map(vector => vector.clone()), V(seat.pos.x, 0, seat.pos.z)],
    plate: null, stack: [], served: [], coming: 0, bubble: sp, bt, drawn: -1,
  };
  seat.diner = diner2;
  sushi.diners.push(diner2);
}

const ledgeAt = (diner2: Diner, i: number) => V(diner2.seat.ledge.x, diner2.seat.ledge.y + i * 0.04, diner2.seat.ledge.z);

function sit(diner2: Diner) {
  diner2.state = 'wait'; diner2.moving = false;
  diner2.g.position.copy(diner2.seat.pos); diner2.h = diner2.seat.h;
}

export function take(diner2: Diner, point: Mesh) {
  diner2.plate = point; diner2.state = 'eat'; diner2.t = EAT;
  const i = diner2.stack.length;
  fly({ object: point, toFn: () => ledgeAt(diner2, i), dur: 0.35, arc: 0.5 });
}

/** Done with a plate: it joins the stack of empties. Returns true if that was the last one and they've left. */
function finishPlate(diner2: Diner) {
  const point = diner2.plate!;
  diner2.plate = null;
  point.clear();
  diner2.bill.push(billValue(point));
  diner2.stack.push(point);
  if (diner2.bill.length < diner2.want) { diner2.state = 'wait'; return false; }
  leave(diner2, starsFor(1 - diner2.wait / PATIENCE));
  return true;
}

/** Bills for each plate fly from the diner to the register (in stage 3, only what Mr. Fugu's rent leaves of them). */
function payBills(all: number[], from: Vector3) {
  const values = toTill(all);
  if (!values.length) return;
  const at = from.clone(); at.y = 1.3;
  values.forEach((value, i) => {
    const second = newBill(value); second.position.copy(at);
    if (register.hasRoom()) register.receive({ mesh: second, dur: 0.6 + i * 0.05, arc: 1.6 });
    else {
      const top = register.items[register.items.length - 1];
      if (top) addBillValue(top, value); else register.receive({ mesh: second, dur: 0.6, arc: 1.6 });
    }
  });
  popText('+' + money(values.reduce((total, value) => total + value, 0)), REGISTER);
  till(REGISTER);
}

/** Pays for what was eaten, reviews the place and heads home. */
function leave(diner2: Diner, stars: number) {
  diner2.state = 'leave'; diner2.seat.diner = null; diner2.bubble.visible = false;
  if (diner2.bill.length) payBills(diner2.bill, diner2.g.position);
  frontReview(stars); popStars(stars, diner2.g.position); review(stars, diner2.g.position);
  diner2.stack.forEach(point => scene.remove(point));
  diner2.stack = []; diner2.bill = [];
  const out = diner2.seat.garden ? [] : [ENTRANCE.clone(), GATE.clone()];
  diner2.path = [...diner2.seat.via].reverse().map(vector => vector.clone()).concat([...out, ...HOME.map(vector => vector.clone())]);
}

function updDiner(diner2: Diner, dt: number) {
  const person = diner2.g;
  if (diner2.state === 'walk' || diner2.state === 'leave') {
    if (moveEnt(diner2, diner2.path[0], dt)) diner2.path.shift();
    person.position.y = inHall(person.position) ? FY : 0;
    person.rotation.y = diner2.h;
    animPerson({ person, moving: diner2.moving, dt, carrying: false });
    if (!diner2.path.length) {
      if (diner2.state === 'walk') sit(diner2);
      else { scene.remove(person); diner2.bt.tex.dispose(); diner2.bubble.material.dispose(); sushi.diners.splice(sushi.diners.indexOf(diner2), 1); }
    }
    return;
  }
  if (diner2.state === 'wait' && diner2.served.length) take(diner2, diner2.served.shift()!);
  if (diner2.state === 'wait') {
    // Once their plates are made, the wait's over as far as they're concerned: the waiter is only bringing them.
    if (!diner2.coming) diner2.wait += dt;
    if (diner2.wait >= PATIENCE) { leave(diner2, 1); return; }
    const left = 1 - diner2.wait / PATIENCE, key = (diner2.want - diner2.bill.length) * 100 + patienceStep(left);
    if (key !== diner2.drawn) {
      diner2.drawn = key;
      drawBubble({ context: diner2.bt.ctx, width: 128, height: 128, count: diner2.want - diner2.bill.length, left, icon: 'sushi' });
      diner2.bt.tex.needsUpdate = true;
    }
  } else {
    diner2.t -= dt;
    if (diner2.t <= 0 && finishPlate(diner2)) return;
  }
  // seated: legs forward, hands on the counter, or fork-to-mouth while eating
  person.rotation.y = diner2.h;
  diner2.bubble.visible = diner2.state === 'wait';
  for (const leg2 of person.legs) leg2.rotation.x = -1.45;
  person.arms[0].rotation.x = diner2.state === 'eat' ? -1.9 + Math.sin(diner2.t * 14) * 0.35 : -0.6;
  person.arms[1].rotation.x = -0.6;
}

// ---------- belt ----------
/** Moves the belt one slot; diners take plates passing in front of them. */
function stepBelt() {
  sushi.offset = (sushi.offset + 1) % SLOTS;
  for (const diner2 of sushi.diners) {
    if (diner2.state !== 'wait' || diner2.seat.garden) continue;
    const j = slotAt(diner2.seat.q), point = sushi.slots[j];
    if (point && !point.userData.flying) { sushi.slots[j] = null; take(diner2, point); }
  }
}

export function updRestaurant(dt: number) {
  if (!sushi.built) return;
  sushi.spawnT -= dt;
  if (sushi.spawnT <= 0) {
    sushi.spawnT = SPAWN_EVERY * rand(.7, 1.3) / demand() / boost('promo');
    spawnDiner();
  }
  sushi.t += dt;
  while (sushi.t >= STEP) { sushi.t -= STEP; stepBelt(); }
  sushi.slots.forEach((point, j) => { if (point && !point.userData.flying) point.position.copy(slotPos(j)); });
  moveBelt();
  sushi.cooks.forEach(cook => updCook(cook, dt));
  sushi.chefs.forEach(chef => updChef(chef, dt));
  [...sushi.diners].forEach(diner2 => updDiner(diner2, dt));
}

// ---------- opening, and upgrades ----------
/** The bar, kitchen line and register desk, for the stage-up to pop in. */
export const furniture = [kitchen, bar, desk];

/**
 * Opens the restaurant (stage 2): its furniture, ten seats, a chef and the two cooks at the kitchen line. A fresh
 * opening (not a reload) comes with a delivery of rice. Returns the staff and stools for the pop-in.
 */
export function openRestaurant({ silent }: { silent: boolean }): Object3D[] {
  sushi.built = true;
  furniture.forEach(group2 => { group2.visible = true; });
  pads.forEach(decal2 => { decal2.mesh.visible = true; });
  const built = [...FIRST_SEATS.map(addSeat), addChef(), ...addCooks()];
  if (!silent) {
    for (let i = 0; i < STARTER_RICE; i++) {
      const mesh2 = newRice(); mesh2.position.set(RICE_DROP.x, 6, KITCHEN.z);
      ricePot.receive({ mesh: mesh2, dur: 1.2 + i * 0.1, arc: 0.5 });
    }
  }
  return built;
}

/** Takes over what the stage 1 counters had left: fillets go to the fish tray (or the pile), cash to the register. */
export function handOver(left: { fillets: Mesh[]; bills: Mesh[] }) {
  for (const fillet of left.fillets) (fishTray.hasRoom() ? fishTray : pile).receive({ mesh: fillet, dur: 0.6, arc: 1.6 });
  for (const second of left.bills) register.receive({ mesh: second, dur: 0.7, arc: 1.6 });
}

/** The 'seats' unlock: eight more seats at the ends of the bar. Returns the stools for the pop-in. */
export const addSeats = (): Object3D[] => MORE_SEATS.map(addSeat);

/** The 'chef' and 'chef3' unlocks: another chef inside the bar. */
export const hireChef = () => addChef();

/** The 'premium' unlock: new plates and boxes are the premium menu. */
export function setPremium() {
  sushi.premium = true;
  repriceSushi();
}

// ---------- player ----------
/** Keeps the player out of the bar, the kitchen line and the register desk. */
export function collide(vector: Vector3) {
  if (!sushi.built) return;
  const ax = axisX(vector.x), dx = vector.x - ax, dz = vector.z - BAR.z, distance = Math.hypot(dx, dz), radius = BAR_OUT + 0.3;
  if (distance < radius) {
    if (distance < 1e-6) vector.z = BAR.z + radius;
    else { vector.x = ax + dx / distance * radius; vector.z = BAR.z + dz / distance * radius; }
  }
  pushOutOfBox({ point: vector, cx: KITCHEN.x, cz: KITCHEN.z, hx: KITCHEN.w / 2 + 0.3, hz: KITCHEN.d / 2 + 0.3 });
  pushOutOfBox({ point: vector, cx: DESK.x, cz: DESK.z, hx: DESK.w / 2 + 0.3, hz: DESK.d / 2 + 0.3 });
}

// ---------- saving ----------
/** For saving: fish and rice waiting for a chef, plates made, and cash owed (register plus diners' unpaid bills). */
export function sushiStock() {
  const parts = sushi.chefs.flatMap(chef => chef.parts);
  return {
    fish: fishTray.count2 + parts.filter(mesh2 => mesh2.userData.kind === 'fish').length,
    rice: ricePot.count2 + parts.filter(mesh2 => mesh2.userData.kind === 'rice').length,
    plates: sushi.slots.filter(Boolean).length + sushi.chefs.filter(chef => chef.plate).length + servingPass.count2 +
      sushi.diners.reduce((total, diner2) => total + (diner2.plate ? 1 : 0) + diner2.served.length, 0),
    cash: register.all().reduce((total, second) => total + billValue(second), 0) + sushi.diners.reduce((total, diner2) => total + diner2.bill.reduce((first, value) => first + value, 0), 0),
  };
}

/** Puts saved plates back on the belt, one per slot. Returns how many didn't fit. */
export function loadPlates(count2: number) {
  const factor = Math.min(count2, SLOTS);
  for (let j = 0; j < factor; j++) {
    const point = newPlate({ value: platePrice(), premium: sushi.premium });
    point.position.copy(slotPos(j)); scene.add(point);
    sushi.slots[j] = point;
  }
  return count2 - factor;
}
