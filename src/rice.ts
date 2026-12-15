// Rice for the sushi (stage 2). The restaurant opens with a small patch of it on the bottom terrace, west of the
// restaurant, which the player harvests by wading through and carries to the kitchen line. Later the whole terrace
// is planted, then the ones above it, a farmer harvests them, and a rice porter carries it in through the farm door.
import { BoxGeometry, Group, Mesh, type Vector3 } from 'three';
import { animPerson, moveEnt, Person, type Walker } from './characters';
import { carrySlot, Holder } from './holder';
import { newRice } from './items';
import { FARM_DOOR, groundY, HALL_BOX, PATH_X, TERRACE_Z, TERRACES } from './layout';
import { boost } from './economy';
import { isHigh, onQuality } from './graphics';
import { detail, quietly } from './kit';
import { pallet as palletHigh, riceClump } from './propsFarm';
import { bake, G, mat, mesh, scene, type Part } from './render';
import { PLATES_PER_BAG, RICE_DROP, ricePot, SPAWN_EVERY } from './restaurant';
import { swish } from './sfx';
import { d2xz, rand, V, type XZ } from './util';

// ---------- terraces ----------
/**
 * Seconds from sprout to ripe on a planted terrace. A terrace (18 clumps) grows 0.6 bags a second: a bit less than the
 * diners at 18 seats with two chefs eat, so each step of the restaurant (more seats, another chef) needs another terrace.
 * Rice fertilizer, from the shed that opens with the takeout kiosk, makes it ripen faster.
 */
const GROW = 30;
const CELL = 1.3, COLS = 3, ROWS = 6;
/** Where clump (row, column) of terrace `i` grows. Rows run north to south, columns west to east. */
function spot(i: number, radius: number, factor: number) {
  const time = TERRACES[i], cx = (time.x0 + time.x1) / 2, cz = (TERRACE_Z.z0 + TERRACE_Z.z1) / 2;
  return { x: cx + (factor - 1) * CELL, z: cz + (radius - (ROWS - 1) / 2) * CELL, y: time.top };
}
/** The patch the restaurant opens with: the bottom terrace's six clumps nearest the path and the farm door. */
const PATCH = [3, 4, 5].flatMap(radius => [1, 2].map(factor => spot(0, radius, factor)));
/** The middle of the patch. */
export const PATCH_AT = { x: (PATCH[0].x + PATCH[1].x) / 2, z: PATCH[2].z };
/**
 * Seconds for the patch to ripen. Its six bags make twelve plates: just what the first customers eat in that time
 * with a five-star rating (which brings them in 1.4 times as fast), one every SPAWN_EVERY / 1.4 seconds, eating two
 * plates each on average. It doesn't speed up with upgrades, so it keeps up with the restaurant as it opens and no
 * more: more customers need the rest of the terrace.
 */
const PATCH_GROW = PATCH.length * PLATES_PER_BAG / (2 * 1.4 / SPAWN_EVERY);
/** Where harvested bags are stacked for the rice porter: on the path, north of the bridge. */
const PX = (PATH_X.x0 + PATH_X.x1) / 2;
const STACK = { x: PX, z: -0.6, y: 0.06 };
/** Where the player can pick bags up off that stack. */
export const STACK_AT = { x: STACK.x, z: STACK.z };

interface Cell {
  x: number;
  z: number;
  /** 0 = just planted, 1 = ripe. */
  grow: number;
  g: Group;
  stalks: Mesh;
  heads: Mesh;
  /** A farmer is on the way to harvest it. */
  taken: boolean;
  /** Part of the starting patch, growing at its own fixed pace until the terrace is planted. */
  fixed: boolean;
}

/** Planted terraces (by index) and their rice. */
export const field = { built: false, planted: [] as number[], cells: [] as Cell[] };
/** Harvested bags waiting on the path for the rice porter. */
export const fieldStack = new Holder(i => {
  const j = i % 4;
  return V(STACK.x + ((j % 2) - 0.5) * 0.34, STACK.y + 0.06 + Math.floor(i / 4) * 0.085, STACK.z + (Math.floor(j / 2) - 0.5) * 0.28);
}, 40);
/** The pallet under the stack, hidden until there's a farmer: a plain board on Low, slats on bearers on High. */
const pallet = quietly(() => new Group());
{
  const low = mesh({ geo: new BoxGeometry(0.8, 0.06, 0.7), material: 0x8A5A3B, x: STACK.x, y: STACK.y + 0.03, z: STACK.z, cast: true });
  const high = quietly(() => palletHigh(0.8, 0.7).mesh());
  high.position.set(STACK.x, STACK.y, STACK.z);
  pallet.add(low, high);
  detail(low, high);
}
pallet.visible = false;
scene.add(pallet);

// One clump of rice: six stalks and their seed heads, each baked into a single geometry all clumps share.
const STALKS: Part[] = [], HEADS: Part[] = [];
for (let i = 0; i < 6; i++) {
  const angle = i / 6 * Math.PI * 2, radius = 0.17;
  STALKS.push({ geo: G.cone, at: [Math.cos(angle) * radius, 0.32, Math.sin(angle) * radius], rot: [-Math.sin(angle) * 0.15, 0, Math.cos(angle) * 0.15], scale: [0.05, 0.64, 0.05] });
  HEADS.push({ geo: G.sphere, at: [Math.cos(angle) * radius * 1.3, 0.62, Math.sin(angle) * radius * 1.3], scale: [0.05, 0.09, 0.05] });
}
const stalksGeo = bake(STALKS), headsGeo = bake(HEADS);
/** On High, every clump draws a finer shape instead (propsFarm.ts), with the same materials. */
const HIGH = quietly(riceClump);
function shape(cell2: Cell) {
  const enabled = isHigh();
  cell2.stalks.geometry = enabled ? HIGH.stalks : stalksGeo;
  cell2.heads.geometry = enabled ? HIGH.heads : headsGeo;
}
onQuality(() => field.cells.forEach(shape));
const green = mat(0x5E9B3E), gold = mat(0xE0B84A), grain = mat(0xF2C14E);
const ripe = (cell2: Cell) => cell2.grow >= 1;

function setGrowth(cell2: Cell, grow: number) {
  cell2.grow = grow;
  cell2.g.scale.y = 0.25 + 0.75 * Math.min(1, grow);
  cell2.stalks.material = ripe(cell2) ? gold : green;
  cell2.heads.visible = ripe(cell2);
}

function plant({ options: { x, z, y }, grow, fixed = false }: { options: { x: number; z: number; y: number }; grow: number; fixed?: boolean }) {
  const group = new Group(); group.position.set(x, y, z); group.rotation.y = rand(0, 6);
  const stalks = mesh({ geo: stalksGeo, material: green, x: 0, y: 0, z: 0, cast: true }), heads = mesh({ geo: headsGeo, material: grain });
  group.add(stalks, heads);
  scene.add(group);
  const cell2: Cell = { x, z, grow: 0, g: group, stalks, heads, taken: false, fixed };
  shape(cell2);
  setGrowth(cell2, grow);
  field.cells.push(cell2);
  return group;
}

/** Plants the starting patch (with the restaurant). Returns the clumps for the pop-in. */
export function plantPatch() {
  field.built = true;
  return PATCH.map((at, i) => plant({ options: at, grow: (i % 4) / 4, fixed: true }));
}

/**
 * Plants a terrace (the 'paddy', 'plot2' and 'plot3' unlocks): a 3×6 patch of rice at staggered growth. On the
 * bottom terrace that's the rest of it round the starting patch, which then grows with the rest. Returns the
 * clumps for the pop-in.
 */
export function plantTerrace(i: number) {
  field.built = true;
  field.planted.push(i);
  const out: Group[] = [];
  for (let row = 0; row < ROWS; row++) for (let index = 0; index < COLS; index++) {
    const at = spot(i, row, index), had = field.cells.find(cell2 => cell2.x === at.x && cell2.z === at.z);
    if (had) had.fixed = false;
    else out.push(plant({ options: at, grow: ((row * COLS + index) % 4) / 4 }));
  }
  return out;
}

/** Ripe rice the player can reach from `p`. */
const reachable = (point: XZ, cell2: Cell) => ripe(cell2) && !cell2.taken && d2xz(point, cell2) <= 0.9 * 0.9;
export const ripeNear = (point: XZ) => field.cells.some(cell2 => reachable(point, cell2));

let harvestT = 0;
/** The player harvests ripe rice within reach into their arms (if they may `take` any now: bin.ts mayPick). */
export function harvestNear({ point, arms, dt, take = true }: { point: XZ; arms: Holder; dt: number; take?: boolean }) {
  harvestT -= dt;
  for (const cell2 of field.cells) {
    if (!take || harvestT > 0 || !arms.hasRoom()) break;
    if (!reachable(point, cell2)) continue;
    harvest(cell2, arms);
    harvestT = 0.12;
  }
  if (harvestT < 0) harvestT = 0;
}

function harvest(cell2: Cell, to: Holder) {
  setGrowth(cell2, 0);
  swish(cell2);
  const mesh2 = newRice(); mesh2.position.set(cell2.x, cell2.g.position.y + 0.4, cell2.z);
  to.receive({ mesh: mesh2, dur: 0.3, arc: 0.8 });
}

/** Stands a walker on the ground (or terrace) under them. */
function ground(walker: Walker) { walker.g.position.y = groundY({ point: walker.g.position }); }

// ---------- farmer ----------
interface Farmer extends Walker {
  g: Person;
  state: 'seek' | 'go' | 'cut';
  t: number;
  cell: Cell | null;
}
let farmer: Farmer | null = null;
export function riceFarmer() { return farmer; }
/** Where the farmer waits when nothing's ripe: the south end of the path. */
export const FARM_HOME = V(PX, 0, TERRACE_Z.z1 + 0.8);

/** How far the farmer's sickle reaches from where they stand: the clump they came for and its neighbours. */
const SWEEP = 1.5;

export function hireFarmer() {
  const person = new Person(0x7A9E3B, 'farmer');
  person.position.copy(FARM_HOME); scene.add(person);
  pallet.visible = true; // the farmer stacks what they harvest on it
  farmer = { g: person, h: 0, speed: 2.6, moving: false, state: 'seek', t: 0, cell: null };
  ground(farmer);
  return person;
}

/** The kitchen crew upgrade speeds up the farm's workers too (up to twice as fast on their feet). */
const pace = (base: number) => base * Math.min(2, boost('crew'));

function updFarmer(farmer2: Farmer, dt: number) {
  farmer2.speed = pace(2.6);
  if (farmer2.state === 'seek') {
    let best: Cell | null = null, bd = Infinity;
    for (const cell2 of field.cells) {
      if (!ripe(cell2) || cell2.taken) continue;
      const distance = d2xz(farmer2.g.position, cell2);
      if (distance < bd) { bd = distance; best = cell2; }
    }
    if (best) { best.taken = true; farmer2.cell = best; farmer2.state = 'go'; }
    else moveEnt(farmer2, FARM_HOME, dt);
  } else if (farmer2.state === 'go') {
    if (moveEnt(farmer2, { x: farmer2.cell!.x, z: farmer2.cell!.z + 0.55 }, dt)) { farmer2.state = 'cut'; farmer2.t = 0.5 / boost('crew'); farmer2.h = Math.PI; }
  } else {
    farmer2.t -= dt;
    if (farmer2.t <= 0 && fieldStack.hasRoom()) {
      farmer2.cell!.taken = false;
      harvest(farmer2.cell!, fieldStack);
      // one sweep of the sickle takes the ripe clumps round them too, so fertilized terraces don't outgrow the farmer
      for (const cell3 of field.cells) if (fieldStack.hasRoom() && ripe(cell3) && !cell3.taken && d2xz(farmer2.g.position, cell3) <= SWEEP * SWEEP) harvest(cell3, fieldStack);
      farmer2.cell = null; farmer2.state = 'seek';
    }
  }
  ground(farmer2);
  farmer2.g.rotation.y = farmer2.h;
  animPerson({ person: farmer2.g, moving: farmer2.moving, dt, carrying: false });
  if (farmer2.state === 'cut') farmer2.g.arms[1].rotation.x = -0.6 - Math.abs(Math.sin(farmer2.t * 16)) * 0.9;
}

// ---------- rice porter ----------
interface Porter extends Walker {
  g: Person;
  back: Holder;
  state: 'toStack' | 'load' | 'toPot' | 'unload';
  t: number;
  /** Time spent at the stack without picking anything up. */
  wait: number;
  path: Vector3[];
}
let porter: Porter | null = null;
export function ricePorter() { return porter; }
/** Where someone stands to load at the stack (the porter there, the runners lending a hand a step north of them). */
export const stackStand = (i = 0) => V(STACK_STAND.x, 0, STACK_STAND.z - 0.6 * i);
/** Bags the porter carries a trip. */
const PORTER_LOAD = 18;
const STACK_STAND = V(STACK.x, 0, STACK.z - 0.85);
const DOOR_Z = (FARM_DOOR.z0 + FARM_DOOR.z1) / 2;
/** From the stack, over the bridge and in through the farm door, then round the kitchen line to the rice. */
export const TO_POT = [V(PX, 0, DOOR_Z), V(HALL_BOX.x0 + 0.6, 0, DOOR_Z), V(-6.8, 0, 1.45), V(RICE_DROP.x, 0, RICE_DROP.z - 0.1)];
const TO_STACK = TO_POT.slice(0, -1).reverse().concat(STACK_STAND);

export function hireRicePorter() {
  const person = new Person(0x4E7FBF);
  person.position.copy(STACK_STAND); scene.add(person);
  const point: Porter = {
    g: person, h: 0, speed: 3.3, moving: false, state: 'load', t: 0, wait: 0, path: [],
    back: new Holder(i => carrySlot(point, i), PORTER_LOAD),
  };
  porter = point;
  ground(point);
  return person;
}

function updPorter(point: Porter, dt: number) {
  point.speed = pace(3.3);
  if (point.state === 'toStack' || point.state === 'toPot') {
    if (moveEnt(point, point.path[0], dt)) point.path.shift();
    if (!point.path.length) { point.state = point.state === 'toStack' ? 'load' : 'unload'; point.wait = 0; }
  } else if (point.state === 'load') {
    point.h = 0; point.t -= dt; point.wait += dt;
    if (point.t <= 0 && point.back.hasRoom() && fieldStack.items.length) {
      point.t = 0.08 / boost('crew'); point.back.receive({ mesh: fieldStack.take()!, dur: 0.25, arc: 0.7 }); point.wait = 0;
    }
    if (!point.back.hasRoom() || (point.back.count2 > 0 && point.wait > 1.2 && !fieldStack.items.length)) {
      point.state = 'toPot'; point.path = TO_POT.slice();
    }
  } else {
    point.h = 0; point.t -= dt;
    if (point.t <= 0 && point.back.items.length && ricePot.hasRoom()) {
      point.t = 0.08 / boost('crew'); ricePot.receive({ mesh: point.back.take()!, dur: 0.25, arc: 0.8 });
    }
    if (point.back.count2 === 0) { point.state = 'toStack'; point.path = TO_STACK.slice(); }
  }
  ground(point);
  point.g.rotation.y = point.h;
  animPerson({ person: point.g, moving: point.moving, dt, carrying: point.back.count2 > 0 });
  point.back.layout(point.h);
}

export function updRice(dt: number) {
  // Each terrace grows a set amount: planting more of them is how the restaurant gets more rice, until they're all
  // planted and fertilizer is the way to more.
  const fed = boost('fertilizer');
  for (const cell2 of field.cells) if (!ripe(cell2)) setGrowth(cell2, cell2.grow + dt * (cell2.fixed ? 1 / PATCH_GROW : fed / GROW));
  if (farmer) updFarmer(farmer, dt);
  if (porter) updPorter(porter, dt);
}

/** For saving: bags harvested and not yet in the rice pot (the stack, and the porter's load). */
export const riceInField = () => fieldStack.count2 + (porter ? porter.back.count2 : 0);
