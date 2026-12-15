import { createFarm } from './ecs/terraces';
import {itemHandle} from './holder';
import { bindWalker } from './actorView';
import { gameSession, gameWorld } from './ecs/session';
import { project } from './ecs/project';
import { Farm, Crop, ClaimedBy, Farmer as FarmerState, PorterTrip } from './ecs/farm';
import { TransferTimer, actorShirt, backpack } from './ecs/crew';
import type { Entity } from './vendor/koota/index';
// Rice for the sushi (stage 2). The restaurant opens with a small patch of it on the bottom terrace, west of the
// restaurant, which the player harvests by wading through and carries to the kitchen line. Later the whole terrace
// is planted, then the ones above it, a farmer harvests them, and a rice porter carries it in through the farm door.
import { BoxGeometry, Group, Mesh } from 'three';
import { animPerson, Person, type Walker } from './characters';
import { carrySlot, Holder } from './holder';
import { newRice } from './items';
import { isHigh, onQuality } from './graphics';
import { detail, quietly } from './kit';
import { pallet as palletHigh, riceClump } from './propsFarm';
import { bake, G, mat, mesh, scene, type Part } from './render';
import { ricePot } from './restaurant';
import { swish } from './sfx';
import { rand, V, type XZ } from './util';

// The farm decides which crop or pack receives a transfer. Only its rendering depends on a model.
const models = new Map<Entity, Cell>();
const farmRules = createFarm(gameSession(), {
  get stack() { return fieldStack.entity; },
  get pot() { return ricePot.entity; },
}, {
  grown(plot) {
    const cell = models.get(plot);
    if (cell) setGrowth(cell, cell.grow);
  },
  harvested(plot, item) { showPlayerHarvest(plot, item, fieldStack); },
  moved(item, to) {
    const holder = to === ricePot.entity ? ricePot : porter?.back;
    if (holder?.entity === to) holder.drawArrival(item);
  },
});
const { patch: PATCH, stack: STACK, home, stand, toPot } = farmRules.map;
export const PATCH_AT = { x: (PATCH[0].x + PATCH[1].x) / 2, z: PATCH[2].z };
/** Where the player can pick bags up off that stack. */
export const STACK_AT = { x: STACK.x, z: STACK.z };

interface Cell {
  y: number;
  entity: Entity;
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
const farm = gameWorld().get(Farm)!;
export const field = project({ cells: [] as Cell[] }, farm);
/** Harvested bags waiting on the path for the rice porter. */
export const fieldStack = new Holder(i => {
  const j = i % 4;
  return V(STACK.x + ((j % 2) - 0.5) * 0.34, STACK.y + 0.06 + Math.floor(i / 4) * 0.085, STACK.z + (Math.floor(j / 2) - 0.5) * 0.28);
}, 40);
/** The pallet under the stack, hidden until there's a farmer: a plain board on Low, slats on bearers on High. */
const pallet = quietly(() => new Group());
{
  const low = mesh(new BoxGeometry(0.8, 0.06, 0.7), 0x8A5A3B, STACK.x, STACK.y + 0.03, STACK.z, true);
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
  const a = i / 6 * Math.PI * 2, r = 0.17;
  STALKS.push({ geo: G.cone, at: [Math.cos(a) * r, 0.32, Math.sin(a) * r], rot: [-Math.sin(a) * 0.15, 0, Math.cos(a) * 0.15], scale: [0.05, 0.64, 0.05] });
  HEADS.push({ geo: G.sphere, at: [Math.cos(a) * r * 1.3, 0.62, Math.sin(a) * r * 1.3], scale: [0.05, 0.09, 0.05] });
}
const stalksGeo = bake(STALKS), headsGeo = bake(HEADS);
/** On High, every clump draws a finer shape instead (propsFarm.ts), with the same materials. */
const HIGH = quietly(riceClump);
function shape(c: Cell) {
  const h = isHigh();
  c.stalks.geometry = h ? HIGH.stalks : stalksGeo;
  c.heads.geometry = h ? HIGH.heads : headsGeo;
}
onQuality(() => field.cells.forEach(shape));
const green = mat(0x5E9B3E), gold = mat(0xE0B84A), grain = mat(0xF2C14E);
const ripe = (c: Cell) => c.grow >= 1;

function setGrowth(c: Cell, grow: number) {
  c.g.scale.y = 0.25 + 0.75 * Math.min(1, grow);
  c.stalks.material = ripe(c) ? gold : green;
  c.heads.visible = ripe(c);
}

function plant(entity: Entity) {
  const crop = entity.get(Crop)!;
  const { x, z, y, grow } = crop;
  const g = new Group(); g.position.set(x, y, z); g.rotation.y = rand(0, 6);
  const stalks = mesh(stalksGeo, green, 0, 0, 0, true), heads = mesh(headsGeo, grain);
  g.add(stalks, heads);
  scene.add(g);
  const c: Cell = project({ entity, g, stalks, heads, get taken() { return entity.targetFor(ClaimedBy) !== undefined; } }, crop);
  shape(c);
  setGrowth(c, grow);
  models.set(entity, c);
  field.cells.push(c);
  return g;
}

/** Plants the starting patch (with the restaurant). Returns the clumps for the pop-in. */
export function plantPatch() {
  return farmRules.plantPatch().map(plant);
}

/** The starting patch stays in place as the rest of its terrace is planted. */
export function plantTerrace(i: number) {
  return farmRules.plantTerrace(i).map(plant);
}

export function showPlayerHarvest(plot: Entity, item: Entity, arms: Holder) {
  const cell = models.get(plot);
  if (cell) showHarvest(cell, arms, item);
}
function showHarvest(c:Cell,to:Holder,item:Entity) {
  setGrowth(c, 0);
  swish(c);
  const s = newRice(); s.position.set(c.x, c.y + 0.4, c.z);
  itemHandle(s,item); to.drawArrival(item);
}

// ---------- farmer ----------
interface Farmer extends Walker {
  entity: Entity;
  g: Person;
  state: 'seek' | 'go' | 'cut';
  t: number;
  cell: Cell | null;
}
export let farmer: Farmer | null = null;
/** Where the farmer waits when nothing's ripe: the south end of the path. */
export const FARM_HOME = V(home.x, 0, home.z);

export function hireFarmer() {
  const entity = farmRules.hireFarmer();
  const g = new Person(0x7A9E3B, 'farmer');
  g.position.copy(FARM_HOME); scene.add(g);
  pallet.visible = true; // the farmer stacks what they harvest on it
  farmer = project({ entity, g, h: 0, speed: 2.6, moving: false, cell: null as Cell | null }, entity.get(FarmerState)!);
  bindWalker(farmer, entity);
  return g;
}

function updFarmer(f: Farmer, dt: number) {
  const target = f.entity.get(FarmerState)!.target;
  f.cell = target === null ? null : models.get(target) ?? null;
  f.g.rotation.y = f.h;
  animPerson(f.g, f.moving, dt, false);
  if (f.state === 'cut') f.g.arms[1].rotation.x = -0.6 - Math.abs(Math.sin(f.t * 16)) * 0.9;
}

// ---------- rice porter ----------
interface Porter extends Walker {
  entity: Entity;
  g: Person;
  back: Holder;
  state: 'toStack' | 'load' | 'toPot' | 'unload';
  t: number;
  /** Time spent at the stack without picking anything up. */
  wait: number;
  path: XZ[];
}
export let porter: Porter | null = null;
/** Where someone stands to load at the stack (the porter there, the runners lending a hand a step north of them). */
export const stackStand = (i = 0) => V(stand.x, 0, stand.z - 0.6 * i);
export const TO_POT = toPot.map(({x,z}) => V(x,0,z));

export function hireRicePorter() {
  const entity = farmRules.hirePorter();
  const g = new Person(actorShirt(entity));
  scene.add(g);
  const p: Porter = project(project({
    entity, g, h: 0, speed: 3.3, moving: false,
    back: new Holder(i => carrySlot(p, i), 0, backpack(entity)),
  }, entity.get(PorterTrip)!), entity.get(TransferTimer)!);
  bindWalker(p, entity);
  porter = p;
  return g;
}

function updPorter(p: Porter, dt: number) {
  p.g.rotation.y = p.h;
  animPerson(p.g, p.moving, dt, p.back.n > 0);
  p.back.layout(p.h);
}

export function updRice(dt: number) {
  farmRules.rice(dt);
  if (farmer) updFarmer(farmer, dt);
  if (porter) updPorter(porter, dt);
}

/** For saving: bags harvested and not yet in the rice pot (the stack, and the porter's load). */
export const riceInField = () => fieldStack.n + (porter ? porter.back.n : 0);
