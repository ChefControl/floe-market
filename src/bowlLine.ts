// The bowl line (stage 3): the bowl slide, once it's bought, the hearth room's conveyor. The bowl counter by the east
// wall goes, and in its place stands the line's motor, a squat steel drive box with a red flywheel turning on its side and
// its drive belt down through a slot into the floor; the bowls the pot ladles out drop into a steel hopper over the
// line's start by the hearth's east end, and ride a stretch of belt into a hood in the floor; under the hearth room
// (and the motor) and the arena's wall, to come up out of a hood on the ringside of the soup square's north counter,
// by the east wall (where the sake barrels stood, now further up the wall), and climb a cleated ramp onto the counter's
// top, where they're slid into their places. Mama Moray's turn off under the floor before it, and go on under the
// square and the arena's wall, up through the slot in her counter (resto.ts). The game's numbers are the counter's
// still (fight.ts): the bowls it held wait in the hopper and on the line, a few of them on show.
import { Group, type Mesh, type Object3D, type Vector3 } from 'three';
import { bowlTable, cellar, CY, lineRamp, POT_TOP } from './cellar';
import { BAR, BAR_PLACES, COUNTER, MAMA_COUNTER, POT, RISE } from './cellarPlan';
import { currentFight, restoOpen } from './fight';
import { fly } from './holder';
import { newBowl } from './items';
import { apart, dice } from './kit';
import { KITCHEN, RESTO } from './layout';
import { G, mesh } from './render';
import { underBelt } from './underBelt';
import { V, type XZ } from './util';
const WITH_MUSHROOMS = true;


const STEEL = 0x5E676E, STEEL_DARK = 0x33393D, HOLE = 0x0B0C0D, BRASS = 0xB8923A, HOUSING = 0x7E8890, PAINT = 0x8E2B2B;
/** Where the line starts (under the hopper, by the hearth's east end), and how it gets to the soup square: south under
 *  the hearth room by the east wall (under the motor), west under it and north, then west under the arena's wall to
 *  the ramp's foot, and south up it, its top over the north counter. Mama's turn off there, under the floor: south
 *  under the square and the arena's wall into her hall, and across under her counter's slot. */
const START = { x: COUNTER.x + 0.2, z: KITCHEN.z0 + 0.4 }, WEST = KITCHEN.x0 + 0.3, RAMP = lineRamp.at;
const LINE: XZ[] = [
  START, { x: START.x, z: COUNTER.z }, { x: WEST, z: COUNTER.z }, { x: WEST, z: RAMP.z0 }, { x: RAMP.x, z: RAMP.z0 },
  { x: RAMP.x, z: RAMP.z1 },
];
const HALL = (RESTO.z0 + MAMA_COUNTER.z0) / 2;
const TO_MAMA: XZ[] = [{ x: RAMP.x, z: RAMP.z0 }, { x: RAMP.x, z: HALL }, { x: RISE.x, z: HALL }, { x: RISE.x, z: RISE.z }];
/** How far along the line its `i`-th point is, plus `off`. */
const along = (i: number, off = 0) => LINE.slice(1, i + 1).reduce((total, point, j) => total + Math.hypot(point.x - LINE[j].x, point.z - LINE[j].z), 0) + off;
/** Where Mama's turn off, under the floor; and the ramp: up out of its hood, climbing to the counter's top. */
const FORK = along(4);
const line = apart(() => underBelt(LINE, CY, {
  speed: 3,
  stretches: [
    { from: 0, to: 0.85, down: true },
    { from: along(4, RAMP.foot - RAMP.z0), to: along(5), up: true, rise: BAR.top - 0.075 },
  ],
}), dice(0xB0371E));
const toMama = apart(() => underBelt(TO_MAMA, CY, { speed: 3, stretches: [] }), dice(0xB03720));

/** The hopper over the line's start the pot's bowls are ladled into, and how high its mouth is. */
const HOPPER = V(START.x, CY + 0.62, START.z + 0.25), HOPPER_TOP = 0.24;
/** The bowls waiting in the hopper (a few of what the counter's numbers hold), the line's motor's flywheel, and the
 *  bowls in the air: from the pot into the hopper, and off the line up onto the stall's counter. */
let tableUp = true, waitBowls: Object3D[] = [], wheel: Group | null = null, flights: { b: Object3D; mush: boolean; busy: boolean }[] = [];

/** All of the line (shown once it's bought): its stretches, the hopper and the motor; centred on the motor, so it
 *  pops in from there. */
export const lineParts = apart(() => {
  const group2 = new Group(), inner = new Group();
  cellar.add(group2); group2.add(inner);
  group2.position.set(COUNTER.x, CY, COUNTER.z); inner.position.set(-COUNTER.x, -CY, -COUNTER.z);
  inner.add(line.group);
  const box = ({ object, color, x, y, z, sx, sy, sz, shadow = true }: { object: Object3D; color: number; x: number; y: number; z: number; sx: number; sy: number; sz: number; shadow?: boolean }) => {
    const mesh2 = mesh({ geo: G.box, material: color, x, y, z, cast: shadow }); mesh2.scale.set(sx, sy, sz); object.add(mesh2); return mesh2;
  };
  // the hopper: an open steel funnel on two legs over the belt, its sides leaning out to a brass rim, dark inside
  const group3 = new Group(); group3.position.copy(HOPPER); inner.add(group3);
  const LEAN = 0.35, winner = 0.56;
  for (const scale2 of [-1, 1]) {
    const first = box({ object: group3, color: STEEL, x: scale2 * (winner / 2 - 0.04), y: HOPPER_TOP / 2, z: 0, sx: 0.03, sy: HOPPER_TOP + 0.04, sz: winner }); first.rotation.z = -scale2 * LEAN;
    const second = box({ object: group3, color: STEEL, x: 0, y: HOPPER_TOP / 2, z: scale2 * (winner / 2 - 0.04), sx: winner, sy: HOPPER_TOP + 0.04, sz: 0.03 }); second.rotation.x = scale2 * LEAN;
    box({ object: group3, color: BRASS, x: scale2 * (winner / 2 + 0.005), y: HOPPER_TOP + 0.01, z: 0, sx: 0.03, sy: 0.02, sz: winner + 0.04, shadow: false });
    box({ object: group3, color: BRASS, x: 0, y: HOPPER_TOP + 0.01, z: scale2 * (winner / 2 + 0.005), sx: winner + 0.04, sy: 0.02, sz: 0.03, shadow: false });
    box({ object: group3, color: STEEL_DARK, x: scale2 * 0.2, y: -0.29, z: 0, sx: 0.04, sy: 0.6, sz: 0.04 });
  }
  box({ object: group3, color: HOLE, x: 0, y: 0.01, z: 0, sx: winner - 0.22, sy: 0.01, sz: winner - 0.22, shadow: false });
  waitBowls = [0, 1, 2].map(i => { const mesh2 = newBowl({ mush: false }); mesh2.scale.setScalar(0.78); mesh2.position.set((i - 1) * 0.15, 0.05 + (i % 2) * 0.04, (i % 2) * 0.1 - 0.05); mesh2.visible = false; group3.add(mesh2); return mesh2; });
  // the motor, where the counter was: on a plinth, a steel drive box, a vent along it and a brass maker's plate, a
  // lamp on top; a flywheel on its west side, its drive belt down through a slot into the floor to the line
  const group4 = new Group(); group2.add(group4);
  box({ object: group4, color: STEEL_DARK, x: 0, y: 0.04, z: 0, sx: 0.85, sy: 0.08, sz: 1.05 });
  box({ object: group4, color: HOUSING, x: 0.15, y: 0.37, z: 0, sx: 0.5, sy: 0.58, sz: 0.8 });
  box({ object: group4, color: STEEL_DARK, x: 0.15, y: 0.67, z: 0, sx: 0.54, sy: 0.04, sz: 0.84 });
  for (let i = 0; i < 4; i++) box({ object: group4, color: STEEL_DARK, x: -0.105, y: 0.3 + i * 0.07, z: 0.15, sx: 0.01, sy: 0.025, sz: 0.36, shadow: false });
  box({ object: group4, color: BRASS, x: -0.105, y: 0.42, z: -0.22, sx: 0.012, sy: 0.12, sz: 0.2, shadow: false });
  const lamp = mesh({ geo: G.sphere, material: 0x7CFF8A, x: 0.3, y: 0.73, z: 0.28, cast: false }); lamp.scale.setScalar(0.05); group4.add(lamp);
  // (the flywheel painted red, a brass rim and hub, so it reads turning)
  wheel = new Group(); wheel.position.set(-0.19, 0.42, -0.1); group4.add(wheel);
  const rim = mesh({ geo: G.cyl, material: BRASS, x: 0, y: 0, z: 0, cast: true }) as Mesh; rim.scale.set(0.36, 0.07, 0.36); rim.rotation.z = Math.PI / 2; wheel.add(rim);
  const face = mesh({ geo: G.cyl, material: PAINT, x: -0.01, y: 0, z: 0, cast: false }); face.scale.set(0.31, 0.06, 0.31); face.rotation.z = Math.PI / 2; wheel.add(face);
  const hub = mesh({ geo: G.cyl, material: BRASS, x: -0.045, y: 0, z: 0, cast: false }); hub.scale.set(0.08, 0.04, 0.08); hub.rotation.z = Math.PI / 2; wheel.add(hub);
  for (let i = 0; i < 3; i++) { const sp = box({ object: wheel, color: STEEL_DARK, x: -0.045, y: 0, z: 0, sx: 0.015, sy: 0.56, sz: 0.06, shadow: false }); sp.rotation.x = (i * Math.PI) / 3; }
  box({ object: group4, color: 0x1E2022, x: -0.17, y: 0.2, z: -0.12, sx: 0.05, sy: 0.42, sz: 0.07 });
  box({ object: group4, color: HOLE, x: -0.17, y: 0.085, z: -0.12, sx: 0.09, sy: 0.01, sz: 0.16, shadow: false });
  // the bowls in the air
  flights = [false, true].flatMap(mush => Array.from({ length: 6 }, () => {
    const mesh2 = newBowl({ mush }); mesh2.scale.setScalar(0.78); mesh2.visible = false; cellar.add(mesh2); return { b: mesh2, mush, busy: false };
  }));
  group2.visible = false;
  return group2;
}, dice(0xB0371F));

function hop({ mush, from, to, dur, done, arc = 0.3 }: { mush: boolean; from: Vector3; to: () => Vector3; dur: number; done?: () => void; arc?: number }) {
  const item = flights.find(flight => !flight.busy && flight.mush === mush);
  if (!item) { done?.(); return; }
  item.busy = true; item.b.position.copy(from); item.b.visible = true;
  fly({ object: item.b, toFn: to, dur, arc, done: () => { item.busy = false; item.b.visible = false; done?.(); } });
}
/** Where a bowl ladled out of the pot lands: in the hopper. */
export const hopperAt = () => V(HOPPER.x, HOPPER.y + 0.08, HOPPER.z);
/** The north counter's places nearest the ramp's top, for the stall's bowls to be slid into off it. */
const NEAR = BAR_PLACES.map((point, j) => ({ q: point, j })).filter(({ q }) => q.z < BAR.z0 + BAR.d)
  .sort((first, second) => Math.abs(first.q.x - RAMP.x) - Math.abs(second.q.x - RAMP.x)).slice(0, 4);
let nearI = 0;
/** A bowl for the stall: out of the hopper, along the line, up the ramp and slid along the counter's top. */
export function lineToStall(mush: boolean) {
  line.send(mush, undefined, enabled => {
    const point = NEAR[nearI++ % NEAR.length].q;
    hop({ mush: enabled, from: V(RAMP.x, CY + BAR.top + 0.045, RAMP.z1), to: () => V(point.x, CY + BAR.top + 0.045, point.z), dur: 0.25, done: undefined, arc: 0.04 });
  });
}
/** A bowl for Mama Moray's: ladled across from the pot into the hopper, along the line to where hers turn off, then
 *  on under the floor, `done` as it comes up under her counter's slot. */
export function lineToMama(done: () => void) {
  hop({ mush: false, from: V(POT.x + 0.4, CY + POT_TOP, POT.z), to: hopperAt, dur: 0.5, done: () => line.send(!WITH_MUSHROOMS, FORK, () => toMama.send(!WITH_MUSHROOMS, undefined, done)) });
}
/** The bowls on the line (for tests): all of them, or those going on to Mama's. */
export const lineShows = (mama = false) => (mama ? line.riding() - line.riding(line.length) + toMama.riding() : line.riding() + toMama.riding());
/** The line's belts (for tests): to the stall, and on to Mama's. */
export const belts = [line, toMama];
/** Whether the line's laid, and whether it takes bowls on to Mama's (once she's open). */
export const lineLaid = () => lineParts.visible;
export const mamaLeg = () => lineParts.visible && restoOpen();

/** Every frame, from ringKitchen.ts: the line shown once it's bought (the counter gone), its way on to Mama's once
 *  she's open; its flywheel turning, the hopper's bowls, and the bowls along it. */
export function updLine(dt: number) {
  lineParts.visible = currentFight().slide;
  // (and the ramp's in the way once it's there: cellar.ts)
  lineRamp.up = currentFight().slide;
  // (the counter's meshes hidden one by one, not its group: hidden, each drops out of the scenery's merged draws)
  if (bowlTable.g && tableUp !== !currentFight().slide) { tableUp = !currentFight().slide; bowlTable.g.traverse(object => { if ((object as Mesh).isMesh) object.visible = tableUp; }); }
  if (!currentFight().slide) return;
  if (wheel) wheel.rotation.x -= dt * 5;
  const count = Math.min(currentFight().counter.length, waitBowls.length);
  waitBowls.forEach((object, i) => { object.visible = i < count; });
  line.update(dt);
  toMama.update(dt);
}
