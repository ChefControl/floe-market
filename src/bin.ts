// The bins, beside the places things are picked up: walk up to one with your arms full and press E (or tap Toss, on a
// touch screen) to throw away everything you're carrying. Up in the world, steel kitchen bins that flip their lids open
// to take it all, with a clunk; down in the cellar's kitchen, old oil drums, open at the top.
import { BackSide, CylinderGeometry, FrontSide, Group, MeshLambertMaterial, TorusGeometry, type Vector3 } from 'three';
import { cellar, KITCHEN_BINS } from './cellar';
import { isTouch } from './hint';
import { fly } from './holder';
import { keyHeld } from './input';
import { level, pushOutOfBox, stage, type StageN, TERRACES } from './layout';
import { player } from './player';
import { G, mesh, scene } from './render';
import { toss as clunk } from './sfx';
import type { TipContent } from './ui';
import { d2xz, FY, V, type XZ } from './util';

interface Bin {
  at: Vector3;
  /** From which stage it's there, and whether it's down in the cellar. */
  stage: StageN;
  down: boolean;
  g: Group;
  /** The lid, hinged at the back, and how open it is (0 shut, 1 open), and for how long more it stays open. */
  lid: Group;
  open: number;
  hold: number;
}

/** How close to stand to a bin to use it. */
const NEAR = 1.1;

const part = ({ group, geo, color: color2, x, y, z, sx, sy, sz }: { group: Group; geo: Parameters<typeof mesh>[0]['geo']; color: number; x: number; y: number; z: number; sx: number; sy: number; sz: number }) => {
  const mesh2 = mesh({ geo, material: color2, x, y, z, cast: true }); mesh2.scale.set(sx, sy, sz); group.add(mesh2); return mesh2;
};
/** A lid hinged at the back edge, `d` deep, at height `y`: what goes in it is placed from the hinge, forward. */
function hinge(group: Group, y: number, distance: number) {
  const lid = new Group(); lid.position.set(0, y, -distance / 2); group.add(lid);
  return lid;
}

/** A restaurant's kitchen bin: brushed steel, a pedal at the front, a lid that flips up. */
function pedal(group: Group) {
  const STEEL = 0xB8C0C8;
  group.add(mesh({ geo: new CylinderGeometry(0.27, 0.25, 0.72, 16), material: STEEL, x: 0, y: 0.36, z: 0, cast: true }));
  part({ group, geo: G.cyl, color: 0x8A939C, x: 0, y: 0.06, z: 0, sx: 0.27, sy: 0.06, sz: 0.27 });
  part({ group, geo: G.box, color: 0x5A626A, x: 0, y: 0.05, z: 0.3, sx: 0.16, sy: 0.03, sz: 0.1 });
  const lid = hinge(group, 0.73, 0.54);
  part({ group: lid, geo: G.cyl, color: 0xD0D6DC, x: 0, y: 0.02, z: 0.27, sx: 0.28, sy: 0.04, sz: 0.28 });
  part({ group: lid, geo: G.cyl, color: 0x8A939C, x: 0, y: 0.05, z: 0.27, sx: 0.06, sy: 0.03, sz: 0.06 });
  return lid;
}
/** The cellar's: an old oil drum, rusty, with two ribs, open at the top (dark inside, rubbish at the bottom), its lid
 *  long gone to lean against it. (Nothing to flip open, so its `lid` is an empty hinge.) */
function drum(group: Group) {
  const RUST = 0x8E4A2E, right = 0.32, height = 0.9;
  group.add(mesh({ geo: new CylinderGeometry(right, right, height, 18, 1, true), material: new MeshLambertMaterial({ color: RUST, side: FrontSide }), x: 0, y: height / 2, z: 0, cast: true }));
  group.add(mesh({ geo: new CylinderGeometry(right - 0.01, right - 0.01, height - 0.02, 18, 1, true), material: new MeshLambertMaterial({ color: 0x24140E, side: BackSide }), x: 0, y: height / 2, z: 0 }));
  group.add(mesh({ geo: new CylinderGeometry(right - 0.01, right - 0.01, 0.02, 18), material: 0x1A0E0A, x: 0, y: 0.12, z: 0 }));
  // its rolled rim, and the ribs round it
  const rim = mesh({ geo: new TorusGeometry(right, 0.022, 5, 20), material: 0x6E3A24, x: 0, y: height, z: 0 }); rim.rotation.x = Math.PI / 2; group.add(rim);
  for (const y of [0.3, 0.6]) {
    const mesh2 = mesh({ geo: new TorusGeometry(right + 0.005, 0.02, 5, 18), material: 0x5E2E1C, x: 0, y, z: 0 }); mesh2.rotation.x = Math.PI / 2; group.add(mesh2);
  }
  part({ group, geo: G.box, color: 0xC9A23A, x: 0, y: 0.62, z: right, sx: 0.22, sy: 0.12, sz: 0.01 });
  // rubbish in the bottom: a crumpled paper, a fish bone, a chopstick
  part({ group, geo: G.sphere, color: 0xE8E4D8, x: -0.08, y: 0.17, z: 0.05, sx: 0.07, sy: 0.05, sz: 0.07 });
  part({ group, geo: G.box, color: 0xD9D2C0, x: 0.08, y: 0.15, z: -0.06, sx: 0.16, sy: 0.02, sz: 0.03 });
  part({ group, geo: G.box, color: 0xB08A5A, x: 0, y: 0.15, z: 0.1, sx: 0.02, sy: 0.02, sz: 0.22 }).rotation.y = 0.7;
  // the lid, leaning on its side
  const lid = part({ group, geo: G.cyl, color: 0x5E2E1C, x: right + 0.1, y: 0.3, z: 0.1, sx: 0.34, sy: 0.03, sz: 0.34 }); lid.rotation.set(0.15, 0, Math.PI / 2 - 0.25);
  return hinge(group, height, 0.64);
}

function bin({ at, stageN, down, make, turn }: { at: Vector3; stageN: StageN; down: boolean; make: (group: Group) => Group; turn: number }): Bin {
  const group = new Group(); group.position.copy(at); group.rotation.y = turn;
  const lid = make(group);
  (down ? cellar : scene).add(group);
  return { at, stage: stageN, down, g: group, lid, open: 0, hold: 0 };
}
/** Beside the places things are picked up: on the dock, the fish pile (behind it, by the water, just short of the
 *  pier's foot: out of the way to the counter and onto the pier, well away from Mr. Fugu's hatch, and none by the
 *  harpoon at the fishing spot); on the farm path (stage 2), the farmer's stack of rice and the patch; in the cellar's kitchen (stage
 *  3), old oil drums by the arena's door and the dumbwaiter's crate. Each far enough from its
 *  station that the station's own tip still shows there. */
export const BINS: Bin[] = [
  bin({ at: V(2.65, FY, -5.95), stageN: 1, down: false, make: pedal, turn: -0.4 }),
  bin({ at: V(-11.7, 0.06, -2.6), stageN: 2, down: false, make: pedal, turn: Math.PI / 2 }),
  // (the patch's: on the corner of the bottom terrace by the path, past the patch's last clump, so the path stays clear
  // to the fertilizer shed's yard)
  bin({ at: V(-12.65, TERRACES[0].top, 4.7), stageN: 2, down: false, make: pedal, turn: Math.PI / 2 }),
  ...KITCHEN_BINS.map((at, i) => bin({ at, stageN: 3, down: true, make: drum, turn: 0.6 + i })),
];

/** The bin the player's standing at, if any (on their level, and there in this stage). */
export const binAt = (point: XZ) => BINS.find(second => second.down === level.down && stage.n >= second.stage && d2xz(point, second.at) < NEAR * NEAR) ?? null;

// ---------- no picking straight back up ----------
// Each bin stands by a place things are picked up (the dock's right by the fish pile), so what's thrown away would come
// straight back into the player's arms: after a toss, nothing's picked up till the player's stepped out of the place's
// reach, and back in.
let tossed = false, inReach = false;
/** Whether the player, `inside` the reach of a place things are picked up, may pick up there: not since a toss, till
 *  they've been out of every such place's reach. */
export function mayPick({ inside }: { inside: boolean }) {
  if (inside) inReach = true;
  return inside && !tossed;
}

/** Throws everything the player's carrying into `b`. */
export function toss(second: Bin) {
  let i = 0;
  while (player.back.items.length) {
    const mesh2 = player.back.take()!;
    fly({ object: mesh2, toFn: () => V(second.at.x, second.at.y + 0.8, second.at.z), dur: 0.28 + i * 0.015, arc: 0.5, done: () => scene.remove(mesh2) });
    i++;
  }
  if (!i) return;
  tossed = true;
  player.back.layout(player.h);
  second.hold = 0.7;
  clunk(second.at);
}

const TIP: TipContent = { name: 'Bin', desc: isTouch() ? "Tap Toss to throw away what you're carrying" : "Press E to throw away what you're carrying" };
/** The bin's tip, when the player's at one with something in their arms. */
export const binTip = (point: XZ) => (player.back.count2 && binAt(point) ? TIP : null);

/** Keeps the player out of the bins up in the world (the cellar's is one of cellar.ts's boxes). */
export function collideBins(point: XZ) {
  for (const second of BINS) if (!second.down && stage.n >= second.stage) pushOutOfBox({ point, cx: second.at.x, cz: second.at.z, hx: 0.6, hz: 0.6 });
}

// ---------- every frame ----------
const btn = document.getElementById('toss')!;
const touch = isTouch();
btn.addEventListener('pointerdown', event => {
  event.preventDefault();
  const second = binAt(player.g.position);
  if (second) toss(second);
});
btn.addEventListener('contextmenu', event => event.preventDefault());
let wasE = false;

export function updBins(dt: number) {
  // (out of every place's reach since the last frame: free to pick up again)
  if (!inReach) tossed = false;
  inReach = false;
  for (const second of BINS) {
    second.g.visible = stage.n >= second.stage;
    second.hold = Math.max(0, second.hold - dt);
    second.open += ((second.hold > 0 ? 1 : 0) - second.open) * Math.min(1, dt * (second.hold > 0 ? 16 : 6));
    second.lid.rotation.x = -second.open * 1.7;
  }
  const at = player.held ? null : binAt(player.g.position), full = player.back.count2 > 0;
  btn.hidden = !(touch && at && full);
  // E pressed (not held: a held E is for buying, on a tile)
  const enabled = keyHeld('e');
  if (enabled && !wasE && at && full) toss(at);
  wasE = enabled;
}
