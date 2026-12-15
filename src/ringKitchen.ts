// The cellar's kitchen, drawn (stage 3): fight.ts runs it, and this shows it as it is each frame. The prep hall's
// drying racks and salt barrels (and the steam baskets and smokehouses they're swapped for), the grow room's beds and
// glowing shelves, each with what's in it, wet rice drying white and fish going brown; the ledge in front of the hearth
// with what's waiting to go in; the pot, its stew the colour of what's in it, steaming as it cooks; the bowls on the
// counter and in the soup square's counters, steaming while there are any; the dumbwaiter's trays going round;
// the hires at their work, carrying what they carry; and a bubble over the pot when it waits on something (🌾? 🐟?
// 🍄?), or over the bar when fans wait at it with nothing to eat, like the cooks upstairs.
import { CanvasTexture, Color, Group, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, Sprite, SpriteMaterial, Vector3 } from 'three';
import { cellar, CY, LIFT_LOOP, parts, POT_TOP, potMesh, potStew } from './cellar';
import { BAR, BAR_PLACES, BAR_PAD, BIN_PADS, BINS, CHUTE, chuteY, COUNTER, COUNTER_PAD, HEARTH, type Ing, LEDGE, LIFTS, machineAt, machinePad, MAX_MACHINES, MOTOR_AT, POT, POT_PAD, STORES } from './cellarPlan';
import { decal, drawPad } from './decals';
import { animPerson, belowGround, Person } from './characters';
import { COUNTER_CAP, currentFight, inPot, POT_CAP, poured, slid, sold, type Machine, mach, potWaits, type Role, STALL_CAP, type Worker } from './fight';
import { fly } from './holder';
import { newBowl, newCuredFish, newMushroom, newReadyRice, newRice, newFillet } from './items';
import { Build, K, quietly, rbox, tube } from './kit';
import { hopperAt, lineParts, lineShows, lineToStall, updLine } from './bowlLine';
import { ctx2d, FONT, G, mesh } from './render';
import { fanAt, heading, turnedAt } from './swarm';
import { V, type XZ } from './util';

const add = <Item extends Object3D>(object: Object3D, object2: Item) => { object.add(object2); return object2; };
const box = ({ object, color: color2, x, y, z, sx, sy, sz, cast = true }: { object: Object3D; color: number | MeshLambertMaterial; x: number; y: number; z: number; sx: number; sy: number; sz: number; cast?: boolean }) => {
  const mesh2 = add(object, mesh({ geo: G.box, material: color2, x, y, z, cast })); mesh2.scale.set(sx, sy, sz); return mesh2;
};
const WOOD = 0x8A5A3B, WOOD_DARK = 0x5B3424, BAMBOO = 0xC9A86A, IRON = 0x2E2E33;
const glow = (color: number, emissive: number) => new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1 });

// ---------- the machines ----------
/** One machine in its slot: both its looks (built and upgraded), and the meshes for what's in it, placed for each. */
interface Slot { k: Ing; i: number; g: Group; looks: [Group, Group]; items: Object3D[]; spots: [Vector3[], Vector3[]]; steam: Mesh[] }
/** Where in a machine its items sit, and how many (as many as it holds): the first look's, then the upgraded one's. */
function spotsFor(ing: Ing): [Vector3[], Vector3[]] {
  const ring = ({ count, radius, y, a0 = 0 }: { count: number; radius: number; y: number; a0?: number }) => Array.from({ length: count }, (_, j) => V(Math.sin(a0 + j / count * Math.PI * 2) * radius, y, Math.cos(a0 + j / count * Math.PI * 2) * radius));
  if (ing === 'rice') {
    // two rows of three mounds in the rack's top zaru; ten rice balls on the top steamer, seven round, three in the middle
    return [[0, 1, 2, 3, 4, 5].map(j => V(-0.24 + (j % 3) * 0.24, 1.36, -0.09 + Math.floor(j / 3) * 0.18)), [...ring({ count: 7, radius: 0.24, y: 1.17 }), ...ring({ count: 3, radius: 0.09, y: 1.17, a0: 0.5 })]];
  }
  if (ing === 'fish') {
    // six slices laid in the salt, round the barrel's dome; ten hanging in the smokehouse's front, two staggered rows
    return [ring({ count: 6, radius: 0.22, y: 1.11, a0: 0.3 }), Array.from({ length: 10 }, (_, j) => j < 5 ? V(-0.38 + j * 0.19, 1.0, 0.52) : V(-0.29 + (j - 5) * 0.19, 0.74, 0.54))];
  }
  return [[0, 1, 2, 3, 4, 5].map(j => V(-0.8 + j * 0.32, 0.36, j % 2 ? -0.18 : 0.18)),
    [...[0, 1, 2, 3, 4].map(j => V(-0.8 + j * 0.4, 0.42, 0.05)), ...[0, 1, 2, 3].map(j => V(-0.6 + j * 0.4, 1.02, 0))]];
}
/** One look of a machine, baked into a single mesh (shared by every slot of the line). */
const shape = (draw: (build: Build) => void) => { const build = new Build(); draw(build); return build; };
const looksOnce = new Map<string, Build>();
const look = (key: string, draw: (build: Build) => void) => { let build = looksOnce.get(key); if (!build) looksOnce.set(key, build = shape(draw)); return build.mesh({ cast: true }); };
const BAMBOO_DARK = 0xA88850, HOOP = 0x3A3A40, SALT = 0xF4F4EE, WATER = 0x5E9EC0;
/** A drying rack (where the washed rice drains and dries): an open timber shelf, three tiers of zaru (the shallow bamboo
 *  baskets a kitchen drains and dries food in) heaped with washed rice, a fourth open to the air on top, and a drip
 *  trough at its foot. Steam baskets: three banded bamboo steamers on an iron brazier, the lid off beside them. */
function riceLooks(group: Group): [Group, Group] {
  const first = add(group, new Group()), second = add(group, new Group());
  /** A zaru, oval to fit the shelf, its woven floor (two tones, ringed), its rim bound in darker cane. */
  const zaru = ({ build, y, width: width2, distance }: { build: Build; y: number; width: number; distance: number }) => {
    build.add({ geo: tube({ top: width2, bottom: width2 * 0.9, height: 0.05, sides: 18 }), color: BAMBOO, x: 0, y: y + 0.025, z: 0, rot: null, scale: [1, 1, distance / width2] });
    for (const factor of [0.75, 0.45]) build.add({ geo: K.ring, color: BAMBOO_DARK, x: 0, y: y + 0.052, z: 0, rot: [Math.PI / 2, 0, 0], scale: [width2 * factor, distance * factor, 0.05] });
    build.add({ geo: K.ring, color: BAMBOO_DARK, x: 0, y: y + 0.05, z: 0, rot: [Math.PI / 2, 0, 0], scale: [width2, distance, 0.35] });
  };
  // (built off the game's luck, kit.ts' quietly, as new scenery is)
  add(first, look('rack', build => quietly(() => {
    // the frame: four square posts, rails front and back and across the ends at each tier, the top rails a little
    // proud, and slats across each tier for the basket to sit on
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) build.add({ geo: rbox({ width: 0.06, height: 1.3, depth: 0.06, radius: 0.012 }), color: WOOD_DARK, x: x * 0.41, y: 0.65, z: z * 0.25 });
    for (const y of [0.32, 0.68, 1.04, 1.28]) {
      for (const z of [-0.25, 0.25]) build.add({ geo: rbox({ width: 0.88, height: 0.045, depth: 0.04, radius: 0.01 }), color: WOOD_DARK, x: 0, y, z });
      for (const x of [-0.41, 0.41]) build.add({ geo: rbox({ width: 0.04, height: 0.045, depth: 0.54, radius: 0.01 }), color: WOOD_DARK, x, y, z: 0 });
      for (let j = 0; j < 4; j++) build.add({ geo: rbox({ width: 0.03, height: 0.02, depth: 0.5, radius: 0.006 }), color: BAMBOO_DARK, x: -0.27 + j * 0.18, y: y + 0.03, z: 0 });
    }
    // three tiers of zaru, each heaped with washed rice
    for (const y of [0.34, 0.7, 1.06]) {
      zaru({ build, y, width: 0.37, distance: 0.235 });
      build.add({ geo: K.dome, color: 0xF2EEE2, x: 0, y: y + 0.05, z: 0, rot: null, scale: [0.3, 0.06, 0.19] });
    }
    // on top, one more, open to the air: the rice in it is what's drying now (the machine's own mounds)
    zaru({ build, y: 1.3, width: 0.42, distance: 0.27 });
    // the drip trough at its foot, with the water that's run off
    build.add({ geo: rbox({ width: 0.8, height: 0.1, depth: 0.46, radius: 0.02 }), color: WOOD, x: 0, y: 0.05, z: 0 });
    build.add({ geo: rbox({ width: 0.72, height: 0.01, depth: 0.38, radius: 0.003 }), color: WATER, x: 0, y: 0.1, z: 0 });
    // a cloth hung over the top rail at the end, for wiping down
    build.add({ geo: rbox({ width: 0.02, height: 0.32, depth: 0.22, radius: 0.005 }), color: 0xE8E2D4, x: 0.435, y: 1.13, z: 0.02 });
  })));
  add(second, look('steam', build => {
    build.add({ geo: rbox({ width: 0.8, height: 0.5, depth: 0.6, radius: 0.05 }), color: IRON, x: 0, y: 0.25, z: 0 });
    for (const x of [-0.3, 0.3]) for (const z of [-0.22, 0.22]) build.add({ geo: K.post, color: IRON, x, y: 0.02, z, rot: null, scale: [0.05, 0.04, 0.05] });
    for (let y = 0; y < 3; y++) {
      build.add({ geo: tube({ top: 0.36, bottom: 0.36, height: 0.17, sides: 14 }), color: y % 2 ? 0xB8955A : BAMBOO, x: 0, y: 0.6 + y * 0.18, z: 0 });
      build.add({ geo: K.ring, color: BAMBOO_DARK, x: 0, y: 0.6 + y * 0.18 + 0.07, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.365, 0.365, 0.2] });
    }
    build.add({ geo: tube({ top: 0.35, bottom: 0.35, height: 0.01, sides: 14 }), color: 0xD9BE84, x: 0, y: 1.11, z: 0 });
    // the lid, set down on its edge against the brazier
    build.add({ geo: tube({ top: 0.37, bottom: 0.37, height: 0.05, sides: 14 }), color: BAMBOO_DARK, x: 0.48, y: 0.42, z: 0.05, rot: [0, 0, 1.35] });
  }));
  box({ object: second, color: glow(0xFF7A2A, 0xFF5A10), x: 0, y: 0.22, z: 0.31, sx: 0.4, sy: 0.12, sz: 0.02, cast: false });
  return [first, second];
}
/** A salt barrel: banded staves, a heap of salt to the brim with the fish tails-up in it, the lid leaning against it
 *  and a scoop in the salt. A smokehouse: a little plank hut with a chimney, fish hanging under its eave. */
function fishLooks(group: Group): [Group, Group] {
  const first = add(group, new Group()), second = add(group, new Group());
  add(first, look('barrel', build => {
    build.add({ geo: tube({ top: 0.42, bottom: 0.38, height: 0.96, sides: 16 }), color: WOOD, x: 0, y: 0.48, z: 0 });
    // the staves' joints, round it
    for (let j = 0; j < 12; j++) {
      const angle = j / 12 * Math.PI * 2;
      build.add({ geo: rbox({ width: 0.012, height: 0.94, depth: 0.02, radius: 0.004 }), color: WOOD_DARK, x: Math.sin(angle) * 0.405, y: 0.48, z: Math.cos(angle) * 0.405, rot: [0, angle, 0] });
    }
    for (const y of [0.14, 0.48, 0.82]) build.add({ geo: K.ring, color: HOOP, x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.42 - (0.82 - y) * 0.04, 0.42 - (0.82 - y) * 0.04, 0.3] });
    // salt heaped over the brim
    build.add({ geo: tube({ top: 0.39, bottom: 0.39, height: 0.03, sides: 16 }), color: SALT, x: 0, y: 0.96, z: 0 });
    build.add({ geo: K.dome, color: SALT, x: 0, y: 0.96, z: 0, rot: null, scale: [0.37, 0.16, 0.37] });
    // the lid, leaning against its side (towards the wall), and a wooden scoop stuck in the salt
    build.add({ geo: tube({ top: 0.4, bottom: 0.4, height: 0.04, sides: 16 }), color: WOOD_DARK, x: 0.02, y: 0.42, z: -0.52, rot: [1.35, 0, 0] });
    build.add({ geo: rbox({ width: 0.05, height: 0.3, depth: 0.02, radius: 0.008 }), color: WOOD_DARK, x: 0.06, y: 1.18, z: -0.06, rot: [0.35, 0, 0.2] });
    build.add({ geo: K.dome, color: WOOD, x: 0.02, y: 1.03, z: -0.1, rot: [Math.PI, 0, 0], scale: [0.07, 0.05, 0.07] });
  }));
  add(second, look('smoke', build => {
    build.add({ geo: rbox({ width: 0.86, height: 1.2, depth: 0.7, radius: 0.03 }), color: 0x6B4130, x: 0, y: 0.6, z: -0.05 });
    for (let j = 0; j < 5; j++) build.add({ geo: rbox({ width: 0.87, height: 0.012, depth: 0.71, radius: 0.004 }), color: 0x4E2F22, x: 0, y: 0.18 + j * 0.24, z: -0.05 });
    build.add({ geo: rbox({ width: 1.0, height: 0.08, depth: 0.95, radius: 0.02 }), color: WOOD_DARK, x: 0, y: 1.25, z: 0.05 });
    build.add({ geo: rbox({ width: 0.5, height: 0.7, depth: 0.02, radius: 0.005 }), color: 0x3A2A20, x: 0, y: 0.6, z: 0.31 });
    build.add({ geo: rbox({ width: 0.18, height: 0.6, depth: 0.18, radius: 0.02 }), color: 0x4E4A46, x: 0.3, y: 1.55, z: -0.2 });
    build.add({ geo: rbox({ width: 0.95, height: 0.04, depth: 0.04, radius: 0.01 }), color: WOOD_DARK, x: 0, y: 1.08, z: 0.5 });
  }));
  return [first, second];
}
/** A mushroom bed: a raised box of dark soil with logs in it. Glowing shelves: two shelves of soil under a soft glow. */
function mushLooks(group: Group): [Group, Group] {
  const first = add(group, new Group()), second = add(group, new Group());
  box({ object: first, color: WOOD_DARK, x: 0, y: 0.15, z: 0, sx: 2.2, sy: 0.3, sz: 1.0 });
  box({ object: first, color: 0x2A1E16, x: 0, y: 0.31, z: 0, sx: 2.05, sy: 0.02, sz: 0.86, cast: false });
  for (const x of [-0.6, 0.2]) { const left = add(first, mesh({ geo: G.log, material: 0x6B4A2E, x, y: 0.38, z: 0, cast: true })); left.scale.set(0.8, 0.9, 0.8); left.rotation.z = Math.PI / 2; }
  const GLOW = glow(0x8FE0C0, 0x2E9C7A);
  for (const y of [0.35, 0.95]) {
    box({ object: second, color: WOOD_DARK, x: 0, y: y - 0.03, z: 0, sx: 2.2, sy: 0.06, sz: 0.8 });
    box({ object: second, color: 0x2A1E16, x: 0, y: y + 0.01, z: 0, sx: 2.1, sy: 0.02, sz: 0.7, cast: false });
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box({ object: second, color: WOOD_DARK, x: x * 1.05, y: 0.65, z: z * 0.35, sx: 0.06, sy: 1.3, sz: 0.06 });
  box({ object: second, color: GLOW, x: 0, y: 1.32, z: 0, sx: 2.0, sy: 0.04, sz: 0.1, cast: false });
  return [first, second];
}
const LOOKS = { rice: riceLooks, fish: fishLooks, mush: mushLooks };
const RAW: Record<Ing, Color> = { rice: new Color(0xC8B48A), fish: new Color(0xD8394B), mush: new Color(0x8C6542) };
const DONE: Record<Ing, Color> = { rice: new Color(0xFFFBEF), fish: new Color(0xB8743E), mush: new Color(0x8C6542) };
/** A slice of fish, the market's own fillet as it comes down from upstairs, laid in the salt and hung in the
 *  smokehouse: fresh until it's cured, then the cured one (both in a group, shown in turn). */
function fishSlice() {
  const group = new Group();
  group.add(newFillet(), newCuredFish());
  return group;
}
/** An item in a machine: a mound of rice, a slice of fish, a mushroom cap; each with its own material, to colour as it goes. */
function itemMesh(ing: Ing): Object3D {
  const group = ing === 'rice' ? mesh({ geo: K.dome, material: new MeshLambertMaterial({ color: RAW.rice }) }) : ing === 'fish' ? fishSlice() : mesh({ geo: G.cone, material: new MeshLambertMaterial({ color: RAW.mush }) });
  return group;
}
/** Steam and smoke: soft white puffs. */
const smoke = new MeshLambertMaterial({ color: 0xF4F1EA, transparent: true, opacity: 0.22, depthWrite: false });
const slots: Slot[] = [];
for (const factor of ['rice', 'fish', 'mush'] as const) {
  for (let i = 0; i < MAX_MACHINES; i++) {
    const at = machineAt(factor, i), group = add(factor === 'mush' ? parts.grow : cellar, new Group());
    group.position.set(at.x, CY, at.z);
    // racks face south into the hall, barrels and smokehouses north, beds south
    if (factor === 'fish') group.rotation.y = Math.PI;
    const looks = LOOKS[factor](group), spots = spotsFor(factor);
    const items = Array.from({ length: 10 }, () => add(group, itemMesh(factor)));
    const steam = factor === 'mush' ? [] : Array.from({ length: 3 }, (_, j) => { const mesh2 = add(group, mesh({ geo: G.sphere, material: smoke, x: 0, y: 1.3, z: 0 })); mesh2.userData.t = j / 3; return mesh2; });
    group.visible = false;
    slots.push({ k: factor, i, g: group, looks, items, spots, steam });
  }
}

// ---------- where to stand ----------
// A round marker on the floor at every station, so each is easy to find: what the dumbwaiter hands out, each rack 🌾,
// barrel 🐟 and bed 🍄 (shown with its machine), the pot and the bowl counter 🍲, the soup square's floor 🏮. A little
// smaller than the ground that counts as standing there, so the markers along a line don't run into each other.
const MARK = 0.9;
function marker(at: XZ, icon: string, parent: Object3D = cellar) {
  const decal2 = decal(MARK, (context, width2, height2) => drawPad({ context, width: width2, height: height2, icon }));
  decal2.mesh.position.set(at.x, CY + 0.012, at.z);
  parent.add(decal2.mesh);
  return decal2.mesh;
}
for (const factor2 of ['rice', 'fish'] as const) marker(BIN_PADS[factor2], factor2 === 'rice' ? '🍚' : '🐟');
marker(POT_PAD, '🍲').name = 'potPad'; marker(BAR_PAD, '🏮');
/** The counter's spot, to pick its bowls up at: gone once the bowl line's in, in its place (bowlLine.ts). */
const counterPad = marker(COUNTER_PAD, '🍲');
const MARK_ICON: Record<Ing, string> = { rice: '🌾', fish: '🐟', mush: '🍄' };
// (a marker by each of the grow room's beds; one for all the racks, and one for all the barrels, which moves along the
// row as it grows: cellarPlan.ts's machinePad)
const machineMarks = (['rice', 'fish', 'mush'] as const).flatMap(factor3 => Array.from({ length: factor3 === 'mush' ? MAX_MACHINES : 1 }, (_, i) => {
  const mesh2 = marker(machinePad(factor3, i), MARK_ICON[factor3], factor3 === 'mush' ? parts.grow : cellar);
  mesh2.visible = false;
  return { k: factor3, i, m: mesh2 };
}));

function drawSlot(slot2: Slot, dt: number) {
  const fight = currentFight().lines[slot2.k], machine: Machine | undefined = fight.m[slot2.i];
  slot2.g.visible = slot2.i < fight.n;
  if (!slot2.g.visible || !machine) return;
  const up = fight.up;
  slot2.looks[0].visible = !up; slot2.looks[1].visible = !!up;
  const spots = slot2.spots[up], cap = mach(slot2.k).cap;
  slot2.items.forEach((it, j) => {
    let point = -1;
    if (slot2.k === 'mush') point = j < machine.ready ? 1 : j === machine.ready && j < cap ? machine.p : -1;
    else if (j < machine.items.length) point = machine.items[j];
    it.visible = point >= 0 && j < spots.length;
    if (!it.visible) return;
    it.position.copy(spots[j]);
    if (slot2.k === 'fish') { it.children[0].visible = point < 1; it.children[1].visible = point >= 1; }
    else ((it as Mesh).material as MeshLambertMaterial).color.lerpColors(RAW[slot2.k], DONE[slot2.k], Math.min(1, point));
    // (a ready one sits up a little bigger, to be seen from across the room)
    const factor3 = slot2.k === 'mush' ? 0.3 + 0.7 * point : point >= 1 ? 1.25 : 1;
    if (slot2.k === 'rice') it.scale.set(0.1 * factor3, (slot2.looks[1].visible ? 0.08 : 0.06) * factor3, 0.1 * factor3);
    else if (slot2.k === 'fish') {
      // laid flat round the salt, lengthways, leaning down its slope; hung face on along the smokehouse's front
      it.scale.setScalar(0.55 * factor3);
      if (up) it.rotation.set(Math.PI / 2, 0, 0, 'YXZ');
      else it.rotation.set(-0.35, Math.atan2(spots[j].x, spots[j].z), 0, 'YXZ');
    }
    else it.scale.set(0.15 * factor3, 0.1 * factor3, 0.15 * factor3);
  });
  // the steamers and the smokehouse puff while something's in them
  const busy = up && machine.items.some(item => item < 1);
  for (const st of slot2.steam) {
    st.visible = !!busy;
    if (!busy) continue;
    st.userData.t = (st.userData.t + dt * 0.4) % 1;
    const progress = st.userData.t as number;
    st.position.set(Math.sin(progress * 6 + st.id) * 0.12 + (slot2.k === 'fish' ? 0.3 : 0), (slot2.k === 'fish' ? 1.8 : 1.2) + progress * 1.2, Math.cos(progress * 5) * 0.1 - (slot2.k === 'fish' ? 0.2 : 0));
    st.scale.setScalar(0.1 + progress * 0.25);
  }
}

// ---------- the ledge, the counter and the soup bar ----------
const MAKE: Record<Ing, () => Mesh> = { rice: newReadyRice, fish: newCuredFish, mush: newMushroom };
/** How each ingredient's laid out in its tray on the ledge, square to it: so many across, so many deep, layer on layer
 *  (`w`, `d` and `h` apart), lying the long way (`turn`) or not. Fish fillets are two piles of four, laid along the tray. */
const TRAY: Record<Ing, { across: number; deep: number; w: number; d: number; h: number; turn: number }> = {
  rice: { across: 2, deep: 2, w: 0.25, d: 0.22, h: 0.09, turn: 0 },
  fish: { across: 2, deep: 1, w: 0.33, d: 0, h: 0.08, turn: Math.PI / 2 },
  mush: { across: 4, deep: 2, w: 0.13, d: 0.18, h: 0.08, turn: 0 },
};
/** The top of the ledge's trays, and the middle of them front to back (cellar.ts lays them in front of the hearth). */
const TRAY_TOP = HEARTH.h * 0.75 + 0.055, TRAY_Z = HEARTH.z + HEARTH.d / 2 + 0.3;
/** The ledge's things a shade darker than anywhere else: they sit right under the hearth's lamp, and lit full by it,
 *  they glared. A darker copy of each material (made once, off the game's luck), put back on after the item changes its
 *  look for the graphics (items.ts) as well. */
const dimmed = new Map<Material, Material>(), dark = new Set<Material>();
function dimOne(mesh2: Mesh) {
  const was = mesh2.material as Material;
  if (Array.isArray(mesh2.material) || dark.has(was)) return;
  let material2 = dimmed.get(was);
  if (!material2) { material2 = quietly(() => was.clone()); (material2 as MeshLambertMaterial).color?.multiplyScalar(0.45); dimmed.set(was, material2); dark.add(material2); }
  mesh2.material = material2;
}
const dim = (object: Object3D) => object.traverse(object2 => {
  const mesh2 = object2 as Mesh;
  if (!mesh2.isMesh) return;
  dimOne(mesh2);
  const wear = mesh2.onBeforeRender;
  mesh2.onBeforeRender = function (...first) { wear.apply(this, first); dimOne(mesh2); };
});
/** What's on the ledge: up to eight of each, in its own tray, the bottom layer filled first. */
const ledge = Object.fromEntries((['rice', 'fish', 'mush'] as const).map(factor3 => [factor3, Array.from({ length: 8 }, (_, j) => {
  const mesh2 = add(cellar, MAKE[factor3]()), time = TRAY[factor3], count = time.across * time.deep, i = j % count;
  dim(mesh2);
  const col = i % time.across, row = Math.floor(i / time.across), half = 0.045;
  mesh2.position.set(LEDGE[factor3].x + (col - (time.across - 1) / 2) * time.w, CY + TRAY_TOP + half + Math.floor(j / count) * time.h, TRAY_Z + (row - (time.deep - 1) / 2) * time.d);
  mesh2.rotation.y = time.turn;
  mesh2.visible = false;
  return mesh2;
})])) as Record<Ing, Mesh[]>;
/** Bowls set out somewhere: a grid of them, plain and mushroom, `cap` of each, `scale` their size, shown as the line
 *  says. */
function bowlRows(cap: number, at: (j: number) => Vector3, scale = 1) {
  return [false, true].map(mush => Array.from({ length: cap }, (_, j) => {
    const second = add(cellar, newBowl({ mush })); second.position.copy(at(j)); second.scale.setScalar(scale); second.visible = false; return second;
  }));
}
const counterBowls = bowlRows(COUNTER_CAP, j => V(COUNTER.x - 0.25 + (j % 3) * 0.3, CY + 0.85 + Math.floor(j / 12) * 0.11, COUNTER.z - 0.55 + (Math.floor(j / 3) % 4) * 0.33));
/** The bowls out on the soup square: each in its place on the counters' tops, in the order they're filled (standing
 *  on the top: a bowl's half its height, at this size, over it). */
const ON_TOP = 0.045;
const barBowls = bowlRows(STALL_CAP, j => V(BAR_PLACES[j].x, CY + BAR.top + ON_TOP, BAR_PLACES[j].z), 0.78);
/** Steam off the bowls out on the square: a wisp over each of a few of them, spread along the line. */
const barSteam = Array.from({ length: 3 }, (_, j) => { const mesh2 = add(cellar, mesh({ geo: G.sphere, material: smoke, x: BAR.x, y: CY + BAR.top, z: BAR.z })); mesh2.userData.t = j / 3; return mesh2; });
function drawBarSteam(dt: number) {
  const count = currentFight().stall.length;
  barSteam.forEach((mesh2, j) => {
    // (the j-th wisp over the bowl a third of the way further along those out)
    const over = BAR_PLACES[Math.floor(((j + 0.5) / barSteam.length) * count)];
    mesh2.visible = count > j;
    if (!mesh2.visible) return;
    mesh2.userData.t = (mesh2.userData.t + dt * 0.3) % 1;
    const progress = mesh2.userData.t as number;
    mesh2.position.set(over.x + Math.sin(progress * 6 + mesh2.id) * 0.06, CY + BAR.top + 0.12 + progress * 0.8, over.z + Math.cos(progress * 5 + mesh2.id) * 0.06);
    mesh2.scale.setScalar(0.05 + progress * 0.15);
  });
}
/** Bowls ladled out of the pot (fight.ts' `poured`) and still flying to the counter: the newest of its line, hidden
 *  there until they land. */
let seen = -1, inAir = 0;
function serveBowls() {
  const count = currentFight().counter.length;
  if (seen < 0 || poured.n < seen) seen = poured.n; // (a game just loaded, or a new cellar: nothing in the air)
  const fresh = Math.min(poured.n - seen, count);
  for (let time = 0; time < fresh; time++) {
    const j = count - fresh + time, fight = currentFight().counter[j], slot = counterBowls[fight ? 1 : 0][j];
    if (!slot) continue;
    const second = add(cellar, newBowl({ mush: fight }));
    second.position.set(POT.x + (j % 3 - 1) * 0.2, CY + POT_TOP + 0.1, POT.z);
    second.name = 'potFlight';
    inAir++;
    // (into the bowl line's hopper, once it's in: bowlLine.ts)
    fly({ object: second, toFn: currentFight().slide ? hopperAt : () => slot.position, dur: 0.5, arc: 1.1, done: () => { cellar.remove(second); inAir = Math.max(0, inAir - 1); } });
  }
  seen = poured.n;
  inAir = Math.min(inAir, count);
  showBowls(counterBowls, currentFight().slide ? [] : currentFight().counter.slice(0, count - inAir));
}
// ---------- the bowl slide ----------
/** The bowl slide (once it's bought) is the hearth room's bowl line (bowlLine.ts), in place of the counter: the bowls
 *  it sends (fight.ts' `slid`) ride it from the hopper by the hearth, under the floor, up along the soup square's north
 *  counter, and up onto it. */
export const slideParts = lineParts;
/** The bowls on the line, for tests. */
export const slideShows = () => lineShows();
let slidSeen = -1, dropT = 0;
function drawSlide(dt: number) {
  if (slidSeen < 0 || slid.n < slidSeen) slidSeen = slid.n; // (a game just loaded: nothing on it)
  const fresh = Math.min(slid.n - slidSeen, currentFight().stall.length);
  slidSeen = slid.n;
  // (more go along it a second, at its best, than there's room to draw: one in a while is shown setting off)
  dropT -= dt;
  if (fresh && dropT <= 0) { dropT = 0.3; lineToStall(currentFight().stall[currentFight().stall.length - 1]); }
  updLine(dt);
}

/** The bowls out on the soup square, each in its own place on the counters: a mushroom bowl or a plain one, and whether
 *  it's sold (waiting there for the fan who bought it, on their way to the bar). When the fan gets there, the bowl
 *  nearest them hops into their hands. (A boss's big crowd is drawn a figure for a few fans: each who comes takes the
 *  bowls nobody else is coming for.) */
const onBar: ({ mush: boolean; sold: boolean } | null)[] = Array<null>(STALL_CAP).fill(null);
let soldSeen = -1;
function drawBar() {
  const kept = onBar.filter(second => second && !second.sold).length;
  if (soldSeen < 0 || sold.n < soldSeen) soldSeen = sold.n; // (a game just loaded: nothing's owed)
  let bought = sold.n - soldSeen;
  soldSeen = sold.n;
  // bowls gone from the stall: the ones bought wait for their fan (the oldest out first, as the stall sells them);
  // any other way (a game loaded), they just go
  let gone = kept - currentFight().stall.length;
  for (let j = 0; j < onBar.length && gone > 0; j++) {
    const second = onBar[j];
    if (!second || second.sold) continue;
    if (bought > 0 && currentFight().bout.phase === 'prep') { second.sold = true; bought--; } else onBar[j] = null;
    gone--;
  }
  // and bowls put out on the stall go in the first free places, in the order they were put out
  for (let index = Math.min(kept, currentFight().stall.length); index < currentFight().stall.length; index++) {
    const j = onBar.indexOf(null);
    if (j < 0) break;
    onBar[j] = { mush: currentFight().stall[index], sold: false };
  }
  // the fans just at the bar: each takes the sold bowl nearest them, and any no one else is coming for
  const owed = () => onBar.reduce((total, second2) => total + (second2?.sold ? 1 : 0), 0);
  const here = turnedAt();
  for (let i = 0; i < here.length; i++) {
    const point = here[i], spare = Math.max(1, Math.ceil((owed() - heading()) / (here.length - i)));
    for (let step = 0; step < spare; step++) {
      let best = -1, bd = Infinity;
      onBar.forEach((second2, j) => { if (second2?.sold) { const distance = Math.hypot(BAR_PLACES[j].x - point.x, BAR_PLACES[j].z - point.z); if (distance < bd) { bd = distance; best = j; } } });
      if (best < 0) break;
      hop({ mush: onBar[best]!.mush, offset: best, key: point.key, wait: step * 0.07 });
      onBar[best] = null;
    }
  }
  // (once the stall shuts, anything still waiting is cleared away)
  if (currentFight().bout.phase !== 'prep') onBar.forEach((second2, j) => { if (second2?.sold) onBar[j] = null; });
  barBowls.forEach(mesh2 => mesh2.forEach(mesh3 => { mesh3.visible = false; }));
  onBar.forEach((second2, j) => { if (second2) barBowls[second2.mush ? 1 : 0][j].visible = true; });
}
/** A bowl hopping from its place on the counter into fan `key`'s hands, `wait` seconds from now. */
function hop({ mush, offset: j, key, wait }: { mush: boolean; offset: number; key: number; wait: number }) {
  const second = add(cellar, newBowl({ mush })), to = V(0, 0, 0);
  second.position.copy(barBowls[0][j].position); second.scale.setScalar(0.78);
  const hands = () => { const point = fanAt(key); if (point) to.set(point.x, CY + 0.85, point.z); return to; };
  hands();
  fly({ object: second, toFn: hands, dur: 0.32 + wait, arc: 0.45, done: () => cellar.remove(second) });
}
function showBowls(rows: Mesh[][], line: boolean[]) {
  rows.forEach(mesh2 => mesh2.forEach(second => { second.visible = false; }));
  line.forEach((enabled, j) => { const second = rows[enabled ? 1 : 0][j]; if (second) second.visible = true; });
}

// ---------- the pot ----------
const SOUP: Record<Ing, [number, number, number]> = { rice: [239, 230, 207], fish: [233, 138, 107], mush: [140, 101, 66] };
const steam = Array.from({ length: 6 }, (_, j) => { const mesh2 = add(cellar, mesh({ geo: G.sphere, material: smoke, x: POT.x, y: CY + POT_TOP, z: POT.z })); mesh2.userData.t = j / 6; mesh2.name = 'potSteam'; return mesh2; });
/** The stew: the bowls in the pot, cooked and not yet ladled out; empty once they're all out, brimming when it's full. */
const potFill = potMesh.getObjectByName('potFill')!;
/** Where the stew stands with none left: on the pot's floor, so the last bowl's worth sinks away rather than vanishing. */
const POT_LOW = HEARTH.h + 0.115;
/** How high the stew's drawn (0 to 1): up at once as a batch goes in, down no faster than this a second. */
let stewK = 0;
const STEW_FALL = 0.3;
/** The tally tag hung on the pot's front, saying how many bowls are in it (unlit, so the fire can't wash it out). */
const tallyCv = document.createElement('canvas'); tallyCv.width = 192; tallyCv.height = 96;
const tallyTex = new CanvasTexture(tallyCv);
const tally = add(potMesh, new Mesh(new PlaneGeometry(0.62, 0.31), new MeshBasicMaterial({ map: tallyTex, transparent: true })));
tally.position.set(0, HEARTH.h + 0.48, 0.93); tally.rotation.x = -0.25; tally.name = 'potTally';
const cord = add(potMesh, mesh({ geo: G.box, material: 0x3E3E44, x: 0, y: HEARTH.h + 0.67, z: 0.89 })); cord.scale.set(0.02, 0.1, 0.02); cord.name = 'potCord';
let tallyN = -1;
function drawTally(count: number) {
  tally.visible = cord.visible = count > 0;
  if (count === tallyN) return;
  tallyN = count;
  const context = ctx2d(tallyCv);
  context.clearRect(0, 0, 192, 96);
  context.fillStyle = '#3A2616'; context.beginPath(); context.roundRect(4, 4, 184, 88, 16); context.fill();
  context.fillStyle = '#5C3C22'; context.beginPath(); context.roundRect(10, 10, 172, 76, 12); context.fill();
  context.textAlign = 'center'; context.textBaseline = 'middle';
  context.font = '800 46px ' + FONT; context.fillText('🍲', 58, 50);
  context.fillStyle = '#FFF4DF'; context.font = '900 50px ' + FONT; context.fillText(String(count), 128, 52);
  tallyTex.needsUpdate = true;
}
function drawPot(dt: number) {
  const ready = currentFight().pot.length;
  stewK = Math.max(Math.min(1, ready / POT_CAP), stewK - STEW_FALL * dt);
  potFill.visible = stewK > 0.002;
  const y = POT_LOW + (POT_TOP - POT_LOW) * stewK;
  // the pot narrows towards its foot, so the stew does too
  const radius = 0.66 + 0.2 * (y - HEARTH.h - 0.08) / 0.56 - 0.05;
  potFill.position.y = y - POT_TOP; potFill.scale.set(Math.min(1, radius / 0.8), 1, Math.min(1, radius / 0.8));
  drawTally(ready);
  const ks = inPot();
  const mix = [0, 1, 2].map(i => ks.reduce((total, ing) => total + SOUP[ing][i] / 255 / ks.length, 0));
  potStew.color.setRGB(mix[0], mix[1], mix[2]);
  // steaming for a while after each batch
  const hot = currentFight().cooked.length > 0 && currentFight().t - currentFight().cooked[currentFight().cooked.length - 1] < 3;
  for (const mesh2 of steam) {
    mesh2.visible = hot;
    if (!hot) continue;
    mesh2.userData.t = (mesh2.userData.t + dt * 0.35) % 1;
    const progress = mesh2.userData.t as number;
    mesh2.position.set(POT.x + Math.sin(progress * 7 + mesh2.id) * 0.3, CY + POT_TOP + progress * 1.9, POT.z + Math.cos(progress * 5 + mesh2.id) * 0.3);
    mesh2.scale.setScalar(0.18 + progress * 0.45);
  }
}

// ---------- the dumbwaiter ----------
// Each dumbwaiter's trays go round and round a loop: down the front, across the bottom, up the back and across the
// top, loaded with a sack of rice (or a fish) as they come over the top. At the bottom of the front, its hatch, each
// tips over a quarter turn towards the hall and drops its load onto the chute under the hatch, then rights itself on
// its way round; the load slides down the chute, faster as it goes, and off its lip into the store by the wall. (It
// never stops: what comes down is endless, and the stores and their trays never empty or fill.)
const LL = LIFT_LOOP, DOWN = LL.top - LL.bottom, ACROSS = LL.front - LL.back, LOOP = 2 * (DOWN + ACROSS), TRAYS = 4;
/** How much of the loop the tip takes, after it reaches the bottom: over, the drop, and back. */
const TIP = 0.5;
function loopAt(scale2: number) {
  scale2 = ((scale2 % LOOP) + LOOP) % LOOP;
  if (scale2 < DOWN) return { y: LL.top - scale2, d: LL.front };
  if (scale2 < DOWN + ACROSS) return { y: LL.bottom, d: LL.front - (scale2 - DOWN) };
  if (scale2 < 2 * DOWN + ACROSS) return { y: LL.bottom + (scale2 - DOWN - ACROSS), d: LL.back };
  return { y: LL.top, d: LL.back + (scale2 - 2 * DOWN - ACROSS) };
}
const MAKE_RAW = { rice: newRice, fish: newFillet };
const trays = (['rice', 'fish'] as const).flatMap(factor3 => Array.from({ length: TRAYS }, (_, i) => {
  const group2 = add(cellar, new Group());
  // (a plank tray with a lip at the back, pivoting on its front edge, the hall's side)
  const pan = add(group2, new Group());
  add(pan, mesh({ geo: G.box, material: 0xD9B98A, x: 0.2, y: 0, z: 0, cast: true })).scale.set(0.4, 0.05, 0.62);
  add(pan, mesh({ geo: G.box, material: 0xB8955A, x: 0.39, y: 0.04, z: 0, cast: false })).scale.set(0.03, 0.06, 0.62);
  const load = add(pan, MAKE_RAW[factor3]()); load.position.set(0.2, 0.07, 0);
  return { k: factor3, g: group2, pan, s: (i * LOOP) / TRAYS, load, dropped: false };
}));
// what's in each store and on each tray by the wall: a little heap in each, laid flat, always there
for (const factor3 of ['rice', 'fish'] as const) {
  // (on the tray, two side by side and two on them, lengthways along the wall, clear of the store's trough)
  const tray: [number, number, number, number][] = [[-0.02, 0.64, -0.15, 0.15], [-0.02, 0.64, 0.15, -0.1], [-0.04, 0.7, -0.08, 0.3], [-0.04, 0.7, 0.1, -0.25]];
  // (in the store: the rice's sacks heaped in the tub, over its brim; the fish laid on the crate's ice, side by side)
  const store: [number, number, number, number][] = factor3 === 'rice'
    ? [[-0.12, 0.79, -0.08, 0.4], [0.13, 0.79, -0.05, 1.5], [-0.05, 0.79, 0.14, 2.6], [-0.03, 0.83, 0.02, 3.7]]
    : [[-0.17, 0.8, -0.05, 1.67], [0.17, 0.8, 0.06, 1.45], [-0.05, 0.84, 0.02, 1.8]];
  for (const [at, heap, turn] of [[BINS[factor3], tray, Math.PI / 2], [STORES[factor3], store, 0]] as const) {
    for (const [x, y, z, ry] of heap) {
      const mesh2 = add(cellar, MAKE_RAW[factor3]());
      mesh2.position.set(at.x + x, CY + y, at.z + z); mesh2.rotation.y = turn + ry;
    }
  }
}
function drawLift(dt: number) {
  for (const tray2 of trays) {
    tray2.s = (tray2.s + dt * 0.55) % LOOP;
    const at = loopAt(tray2.s), lift = LIFTS[tray2.k];
    // (the shaft's front faces west, into the hall; the tray pivots on its west edge, and tips its back up)
    tray2.g.position.set(lift.x - at.d - 0.2, CY + at.y, lift.z);
    const tip = tray2.s - DOWN;
    const over = tip >= 0 && tip < TIP ? Math.sin((tip / TIP) * Math.PI) : 0;
    tray2.pan.rotation.z = over * (Math.PI / 2);
    // the load rides down and tips off onto the chute's top end, a hop down; the tray comes back up empty
    if (tray2.s < DOWN) { tray2.load.visible = true; tray2.dropped = false; }
    else if (!tray2.dropped && tip > TIP * 0.3) {
      tray2.dropped = true; tray2.load.visible = false;
      const mesh3 = add(cellar, MAKE_RAW[tray2.k]());
      tray2.load.getWorldPosition(mesh3.position); mesh3.rotation.set(0, 0, SLOPE);
      const x = CHUTE.from - 0.15, onto = V(x, CY + chuteY(x) + LIE, LIFTS[tray2.k].z);
      const factor4 = tray2.k;
      fly({ object: mesh3, toFn: () => onto, dur: 0.2, arc: 0.06, done: () => sliding.push({ m: mesh3, k: factor4, v: 0.25 }) });
    }
  }
  // the chutes: what's on them slides down, picking up speed, and drops off the lip into the store
  for (let i = sliding.length - 1; i >= 0; i--) {
    const it = sliding[i], object = it.m;
    it.v = Math.min(SLIDE_MAX, it.v + SLIDE_PULL * dt);
    object.position.x -= dt * it.v * Math.cos(SLOPE);
    object.position.y = CY + chuteY(object.position.x) + LIE;
    if (object.position.x <= CHUTE.to) {
      sliding.splice(i, 1);
      const into = V(STORES[it.k].x, CY + 0.76, object.position.z);
      fly({ object, toFn: () => into, dur: 0.22, arc: 0.04, done: () => cellar.remove(object) });
    }
  }
}
/** The chutes' slope, and how high off a chute's bed what slides down it lies (its middle). */
const SLOPE = Math.atan2(CHUTE.y0 - CHUTE.y1, CHUTE.from - CHUTE.to), LIE = 0.045;
/** How fast what's on a chute picks up speed down it (gravity, less the boards' rub), the most it gets to, and
 *  what's sliding. */
const SLIDE_PULL = 2.2, SLIDE_MAX = 1.8;
const sliding: { m: Object3D; k: 'rice' | 'fish'; v: number }[] = [];

// ---------- the crew ----------
/** How each hire looks. */
const DRESS: Record<Role, () => Person> = {
  washer: () => { const person = belowGround(new Person(0xD8B65A)); person.headband(0xFFFFFF); return person; },
  salter: () => { const person = belowGround(new Person(0xC9774F)); person.headband(0x2B3A67); return person; },
  picker: () => belowGround(new Person(0x7FA35B, 'farmer')),
  cook: () => belowGround(new Person(0xF4F6F8, 'chef')),
  attendant: () => { const person = belowGround(new Person(0x8E6BB5)); person.headband(0xFFFFFF); return person; },
};
interface Hand { p: Person; key: string; load: Mesh[] }
const hands = new Map<Role, Hand>();
/** The cellar crew's clothes for the level bought, worn by every hire in place of their own (cellarLooks.ts), if any. */
let uniform: ((role: Role) => Person) | null = null;
/** Dresses every hire in what `make` makes (null: their own clothes again), there and then, where they stand: the hires
 *  as they now look, for the spotlight. */
export function dressCrew(make: ((role: Role) => Person) | null): Object3D[] {
  uniform = make;
  return [...hands].map(([role, hand]) => {
    const person = add(cellar, make ? make(role) : DRESS[role]());
    person.position.copy(hand.p.position); person.rotation.copy(hand.p.rotation);
    hand.p.removeFromParent();
    // (what they carry goes with the old clothes: it's put in the new ones' arms next frame)
    hand.p = person; hand.key = ''; hand.load = [];
    return person;
  });
}
/** What a hire's carrying, as meshes in their arms: up to eight of it. */
function loadFor(worker: Worker): [string, () => Mesh, number] {
  const carry2 = worker.carry;
  if (!carry2) return ['', newRice, 0];
  if (carry2.k === 'bowl') return ['bowl' + carry2.bowls.length, () => newBowl({ mush: carry2.bowls[0] }), Math.min(8, carry2.bowls.length)];
  const make = carry2.ready ? MAKE[carry2.k] : carry2.k === 'rice' ? newRice : newFillet;
  return [`${carry2.k}${carry2.ready}${carry2.n}`, make, Math.min(8, carry2.n)];
}
/** A hire as drawn: made the first time they're wanted, where they stand. */
function handOf(worker: Worker) {
  const role = worker.role as Role;
  let hand = hands.get(role);
  if (!hand) {
    const person = add(cellar, uniform ? uniform(role) : DRESS[role]());
    person.position.set(worker.x, CY, worker.z);
    hand = { p: person, key: '', load: [] };
    hands.set(role, hand);
  }
  return hand;
}
function drawCrew(dt: number) {
  for (const worker of currentFight().crew) {
    if (worker.role === 'you') continue;
    const hand = handOf(worker), person = hand.p;
    person.position.set(worker.x, CY, worker.z);
    if (worker.moving) person.rotation.y = worker.h;
    else if (worker.cooking > 0) person.rotation.y = Math.PI;
    const [key, make, count] = loadFor(worker);
    if (key !== hand.key) {
      hand.key = key;
      hand.load.forEach(mesh3 => person.remove(mesh3));
      hand.load = Array.from({ length: count }, (_, j) => { const mesh3 = add(person, make()); mesh3.position.set(0, 0.5 + j * 0.085, 0.42); return mesh3; });
    }
    animPerson({ person, moving: worker.moving, dt, carrying: count > 0 });
    if (worker.cooking > 0) person.arms[1].rotation.x = -1.4 + Math.sin(currentFight().t * 8) * 0.4;
    // (the attendant at the bowl line's motor: facing its flywheel, a hand on its rim, the other now and then on the
    // box, easing it along)
    if (worker.role === 'attendant' && currentFight().slide && !worker.moving && Math.hypot(worker.x - MOTOR_AT.x, worker.z - MOTOR_AT.z) < 0.3) {
      person.rotation.y = Math.PI / 2;
      person.arms[1].rotation.x = -1.25 + Math.sin(currentFight().t * 5) * 0.22;
      person.arms[0].rotation.x = -0.7 - Math.max(0, Math.sin(currentFight().t * 0.9)) * 0.6;
    }
  }
}
/** The Person for a hire, if they're in (for tests and pointing at them). */
export const crewPerson = (role: Role) => hands.get(role)?.p ?? null;
/** What a cellar upgrade's just built, as drawn, for its moment on camera (ring.ts): a line's newest machine (or, `all`,
 *  every one it has: an upgrade swaps them all), or a new hire, there at once where they start. */
export function built(what: { line: Ing; all?: boolean } | { role: Role }): Object3D[] {
  if ('role' in what) {
    const fight = currentFight().crew.find(worker => worker.role === what.role);
    return fight ? [handOf(fight).p] : [];
  }
  const fight2 = currentFight().lines[what.line].n;
  return slots.filter(slot2 => slot2.k === what.line && (what.all ? slot2.i < fight2 : slot2.i === fight2 - 1)).map(slot2 => slot2.g);
}

// ---------- bubbles ----------
/** A white speech bubble with `text` in it (an emoji and a question mark). */
function bubble(text: string) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const context = ctx2d(cv);
  context.fillStyle = '#fff'; context.beginPath(); context.arc(64, 58, 52, 0, 7); context.fill();
  context.beginPath(); context.moveTo(52, 104); context.lineTo(64, 124); context.lineTo(76, 104); context.fill();
  context.font = '800 46px ' + FONT; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = '#173042';
  context.fillText(text, 64, 60);
  const sprite = new Sprite(new SpriteMaterial({ map: new CanvasTexture(cv), depthTest: false }));
  sprite.renderOrder = 5; sprite.visible = false; sprite.scale.setScalar(0.8);
  cellar.add(sprite);
  return sprite;
}
const potAsks: Record<Ing, Sprite> = { rice: bubble('🌾?'), fish: bubble('🐟?'), mush: bubble('🍄?') };
const barAsk = bubble('🍲?');
/** Seconds the pot has waited on what it's waiting on, and the bar stood empty with fans at it. */
let waitT = 0, dryT = 0;
const SHOW_AFTER = 1.5;
function drawBubbles(dt: number) {
  const want = potWaits();
  waitT = want ? waitT + dt : 0;
  for (const [ing, sprite] of Object.entries(potAsks) as [Ing, Sprite][]) {
    sprite.visible = ing === want && waitT > SHOW_AFTER;
    sprite.position.set(POT.x, CY + 2.6, POT.z);
  }
  const rushNow = currentFight().rush;
const hungry = currentFight().bout.phase === 'prep' && (rushNow ? !rushNow.done : currentFight().queue.length > 0) && !currentFight().stall.length;
  dryT = hungry ? dryT + dt : 0;
  // (over the square's middle, by its name board)
  barAsk.visible = dryT > SHOW_AFTER;
  barAsk.position.set(BAR.x, CY + 3.3, BAR.z);
}
/** The pot as drawn, for tests: how high the stew stands (0 empty, 1 brimming), the number on its tag (0: none up),
 *  and how many bowls have landed on the counter (the rest still in the air). */
export const potShows = () => ({
  stew: potFill.visible ? (potFill.position.y + POT_TOP - POT_LOW) / (POT_TOP - POT_LOW) : 0,
  tag: tally.visible ? tallyN : 0,
  landed: currentFight().counter.length - inAir,
});
/** The bowls out on the soup square, for tests: the ones for sale, and the ones sold and waiting for their fan. */
export const barShows = () => ({ out: onBar.filter(second => second && !second.sold).length, waiting: onBar.filter(second => second?.sold).length });
/** Which bubbles are up, for tests: the pot's ask, and whether the bar's asking. */
export const bubbles = () => ({ pot: (Object.keys(potAsks) as Ing[]).find(ing => potAsks[ing].visible) ?? null, bar: barAsk.visible });

// ---------- every frame ----------
export function updRingKitchen(dt: number) {
  for (const slot2 of slots) drawSlot(slot2, dt);
  for (const mk of machineMarks) {
    const fight = currentFight().lines[mk.k].n, at = machinePad(mk.k, mk.i, fight);
    mk.m.visible = mk.i < fight;
    mk.m.position.x = at.x; mk.m.position.z = at.z;
  }
  for (const factor4 of ['rice', 'fish', 'mush'] as const) ledge[factor4].forEach((mesh3, j) => { mesh3.visible = j < currentFight().pantry[factor4]; });
  counterPad.visible = !currentFight().slide;
  serveBowls();
  drawSlide(dt);
  drawBar();
  drawBarSteam(dt);
  drawPot(dt);
  drawLift(dt);
  drawCrew(dt);
  drawBubbles(dt);
}
/** Where a ready ingredient lands on the ledge, and the `j`-th bowl out on the soup square (in its place), for things
 *  flying there. */
export const ledgeAt = (ing: Ing) => V(LEDGE[ing].x, CY + TRAY_TOP + 0.1, TRAY_Z);
export const barAt = (j: number) => { const point = BAR_PLACES[Math.max(0, Math.min(j, STALL_CAP - 1))]; return V(point.x, CY + BAR.top + 0.1, point.z); };
export const counterAt = () => V(COUNTER.x, CY + 0.9, COUNTER.z);
export const machineSpot = (ing: Ing, i: number) => { const point = machineAt(ing, i); return V(point.x, CY + 0.9, point.z); };
