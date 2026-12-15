// The cellar under the dock (stage 3): Mr. Fugu's sumo ring and the stew kitchen that feeds its fans, in rooms side by
// side, with thin walls and doorways between them. The arena: a big clay dohyo under lanterns in the middle, crates and
// planks for stands along the back and west walls, the soup bar by the hearth room's door, the gong out on the floor
// south-west of the ring, and the cashier's window against the east wall. Down the middle, Mr. Fugu's office (his desk
// on a dais), the landing with the ladder up to the hatch in the dock, and the hearth room: the big pot, its ledge and
// the bowl counter. To the east the prep hall, where the dumbwaiter from the restaurant's kitchen comes down beside the
// racks and barrels, and behind its stone north wall the grow room, which nobody knows is there until the first boss is
// beaten. It's built CELLAR_Y under the dock, out of the camera's sight from up there, dug into the earth. Only the
// back walls along the very back of the cellar go up high, all to one height: every other wall is low, all to one
// height too, so the camera sees into every room, and the earth round the rooms comes up level with their tops.
// This module is the rooms and their furniture; where things are is cellarPlan.ts, and the kitchen's lines, the bouts
// and the swarm draw themselves (ringKitchen.ts, dohyo.ts, swarm.ts).
import {
  AdditiveBlending, BackSide, Box3, BoxGeometry, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, type InstancedMesh,
  type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, PointLight, type Side as Facing, TorusGeometry,
  TubeGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ARCH_HALF, ARCHES, AUDIENCE, AUDIENCE_CHAIRS, BAR, BAR_STOOLS, BOOTH_SEAT, BOOTH_TABLE, CHAT, DANCE, DANCERS, inBooth, LOUNGE, WALL_BOOTHS, BARRELS, BENCH, BIN_PADS, BINS, BAND, BANDSTAND, BOOTHS, CASHIER, COAT_SPOT, GUARDS, CLUB_DOOR, CLUB_WAY, DEN_BAR, DEN_TABLES, DESKS, FLAP, LEDGER, STAGE, CHUTE, chuteY, COUNTER, GONG, HEARTH, LIFTS, machineAt, MAX_MACHINES, POT, STORES, TEPPO, TUNNEL_D, TUNNEL_W, TUNNELS,
  BASINS, MAMA_COUNTER, STALL_DOOR, STALLS, STOOLS, TABLE_SEAT, TABLES,
} from './cellarPlan';
import { Fugu } from './fugu';
import { isHigh, isPotato, onQuality } from './graphics';
import { apart, Build, dice, K, quietly, rbox, shade, shadowsOf, tube } from './kit';
import { ARENA, CARDS, CELLAR_Y, type CellarRoom, CRAFT, DEN, DOORS, found, GROW, keepOnFloor, KITCHEN, LANDING, LIFT_ROOM, LOANS, LOO, OFFICE_ROOM, PREP, pushOutOfBox, RESTO, ROOMS, VIP, walkable, WING } from './layout';
import { FACE } from './icons/bosses';
import { type CanvasTex, canvasTex, copyGeo, type Draw, FONT, G, mat, mesh, MINCHO, OFF, paint, rr, scene, sun } from './render';
import { eachDrawing } from './levelCull';
import type { XZ } from './util';

export { cellarWay, roomAt } from './cellarPlan';

/** The cellar's floor height. */
export const CY = CELLAR_Y;
const compute = (x: number, y: number, z: number) => new Vector3(x, y, z);
type Rect = typeof ARENA;

// ---------- where everything is (x, z; the floor is CY) ----------
// the arena
/** The middle of the ring, the height of its top, and half the width of its top. */
export const RING = compute(-4.4, CY, -1.4);
export const RING_TOP = 0.6;
export const RING_HALF = 3.3;
/** How far the mound's clay slopes out past its top, each side. */
const RING_FOOT = 0.6;
/** The straw circle: inside it is in, past it is out. */
export const RING_R = 2.6;
// the landing
/** The ladder up to Mr. Fugu's hatch, by the middle of the landing's east wall, halfway between the office and the
 *  hearth room (the levels are never seen together, so it needn't stand right under the hatch), far enough out that the
 *  daylight round it (BEAM_R out from it) stays clear of the wall; where the player stands to climb up, at its foot; and
 *  where they land coming down, a step off that. */
const BEAM_R = 1.0;
export const LADDER = compute(LANDING.x1 - BEAM_R - 0.2, CY, (LANDING.z0 + LANDING.z1) / 2);
export const LADDER_PAD = { x: LADDER.x - 0.75, z: LADDER.z, r: 0.6 };
export const LADDER_FOOT = compute(LADDER_PAD.x - 0.9, CY, LADDER_PAD.z + 0.4);
/** The cellar's bins (bin.ts): an old oil drum in the hearth room, and one in the prep hall. */
export const KITCHEN_BINS = [compute(KITCHEN.x0 + 0.5, CY, KITCHEN.z1 - 0.5), compute(PREP.x1 - 0.55, CY, PREP.z1 - 0.55)];
// the office
/** Mr. Fugu's office: his desk, on its dais against the back wall, and his safe in the corner. */
export const OFFICE = compute((OFFICE_ROOM.x0 + OFFICE_ROOM.x1) / 2, CY, -7.9);
const DAIS = { x0: OFFICE.x - 1.8, x1: OFFICE.x + 1.8, z0: OFFICE_ROOM.z0, z1: OFFICE.z + 0.85, h: 0.18 };
export const VAULT = compute(OFFICE_ROOM.x1 - 0.75, CY, OFFICE_ROOM.z0 + 0.65);
/** The rest of the office's furniture: two chairs for visitors, the filing cabinet, the fish tank, a plant, and the
 *  coat rack by the door. */
const GUESTS = [{ x: OFFICE.x - 0.75, z: DAIS.z1 + 0.75 }, { x: OFFICE.x + 0.75, z: DAIS.z1 + 0.75 }];
const CABINET = { x: OFFICE_ROOM.x1 - 0.45, z: -7.3 }, TANK = { x: OFFICE_ROOM.x0 + 0.45, z: -8.4 };
const PLANT = { x: OFFICE_ROOM.x1 - 0.5, z: OFFICE_ROOM.z1 - 0.5 }, RACK = { x: 9.65, z: OFFICE_ROOM.z1 - 0.45 };
// the hearth room and the prep hall
/** The dumbwaiter's height, and where in it the trays go round (front and back, bottom and top): the bottom is its
 *  hatch, at chest height, just over the top of its chute (CHUTE.y0), so what tips off a tray there slides down it. */
export const LIFT_H = 4.6;
export const LIFT_LOOP = { front: 0.25, back: -0.25, bottom: 1.6, top: LIFT_H - 0.45 };
/** (Just over the pot's iron top, at 1.39, and under its rim: two faces at one height flicker.) */
export const POT_TOP = 1.43;
const SACKS = { x: PREP.x1 - 0.42, z: (BIN_PADS.rice.z + BIN_PADS.fish.z) / 2 };

// ---------- materials ----------
export const WOOD = 0x8A5A3B, WOOD_DARK = 0x5B3424;
const PILE = 0x4A3A30, STRAW = 0xD9C47E;
const IRON = 0x2E2E33, STEEL_DARK = 0x4B5257;
/** Glowing materials (lanterns, the hearth's fire, the hatch's daylight): lit only in the cellar's light. */
const glow = (color: number, emissive: number) => new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1 });
const LANTERN_RED = glow(0xE0392B, 0xB0250F), LANTERN_PAPER = glow(0xFFF1D6, 0xFFC46A);

const add = <Item extends Object3D>(parent: Object3D, object: Item) => { parent.add(object); return object; };
const box = ({ parent, color: color2, x, y, z, sx, sy, sz, cast = true }: { parent: Object3D; color: number | Material; x: number; y: number; z: number; sx: number; sy: number; sz: number; cast?: boolean }) => {
  const mesh2 = add(parent, mesh({ geo: G.box, material: color2, x, y, z, cast })); mesh2.scale.set(sx, sy, sz); return mesh2;
};
const log = ({ parent, color: color2, x, y, z, radius, height, cast = true }: { parent: Object3D; color: number; x: number; y: number; z: number; radius: number; height: number; cast?: boolean }) => {
  const mesh2 = add(parent, mesh({ geo: G.log, material: color2, x, y, z, cast })); mesh2.scale.set(radius, height, radius); return mesh2;
};

// The cellar's rooms and furniture are built the first time they're needed (stage 3 reached: buildCellar), not as the
// game loads: they were well over a third of its loading, for a stage most players never see, or not for hours.
/** What's built then, in order. */
const toBuild: (() => void)[] = [];
/** Puts off building `f` till then. */
const later = (callback: () => void) => { toBuild.push(callback); };
/** A texture that tiles, drawn the first time it's asked for. */
function tiling(width2: number, height: number, draw: Draw) {
  let canvasTex2: CanvasTex | null = null;
  return () => {
    if (!canvasTex2) { canvasTex2 = canvasTex(width2, height, draw); canvasTex2.tex.wrapS = canvasTex2.tex.wrapT = 1000; } // RepeatWrapping
    return canvasTex2;
  };
}

/** The whole cellar, hidden until stage 3. Everything in it is placed in world coordinates (y from CY). */
export const cellar = new Group();
cellar.visible = false;
// (it reaches up the ladder's shaft to the dock, so it's marked as the cellar's: hidden while the player's upstairs,
// levelCull.ts)
cellar.userData.below = true;
scene.add(cellar);
/** Parts that come with the venue's tiers, shown when they're bought: the bleachers (the Back-Alley Ring), the upper
 *  tier and the taiko drums (the Underground Arena), and the VIP boxes (the Grand Hall Below). And the grow room, with
 *  the doorway into it, found when the first boss is beaten (until then, `hidden`: the prep hall's tall back wall); and
 *  the Undertow, found once the doorman lets you in through the out-of-order stall (until then, `denHidden`: the earth
 *  over it). */
export const parts = {
  bleachers: new Group(), tier: new Group(), vip: new Group(), drums: new Group(), grow: new Group(), hidden: new Group(),
  // (the Undertow's made on dice of their own, so loading draws from the game's luck just what it did before it: see
  // BUILT_WITH)
  ...apart(() => ({ den: new Group(), denHidden: new Group() }), dice(0xDE4)),
};
Object.values(parts).forEach(group => { group.visible = false; cellar.add(group); });
parts.hidden.visible = parts.denHidden.visible = true;

// ---------- the rooms ----------
const earth = tiling(256, 256, (context, width2, height) => {
  context.fillStyle = '#6A5444'; context.fillRect(0, 0, width2, height);
  // blotches scattered by a fixed hash (no Math.random: that's the game's; and no steady step, which lines them up
  // in stripes)
  const hash = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 260; i++) {
    context.fillStyle = i % 2 ? 'rgba(40,28,20,.16)' : 'rgba(150,120,90,.10)';
    context.beginPath(); context.arc(hash(i) * width2, hash(i + 500) * height, 3 + hash(i + 1000) * 12, 0, Math.PI * 2); context.fill();
  }
});
/** A board floor, for the kitchen. */
const boards = tiling(256, 256, (context, width2, height) => {
  for (let i = 0; i < 8; i++) {
    context.fillStyle = ['#8A6244', '#93694A', '#80593D', '#8E6546'][i % 4]; context.fillRect(0, i * height / 8, width2, height / 8);
    context.fillStyle = 'rgba(40,24,14,.5)'; context.fillRect(0, i * height / 8, width2, 2);
    context.fillRect(((i * 97) % 200) + 20, i * height / 8, 2, height / 8);
  }
});
/** Stone flags, for the landing: grey slabs of a few sizes, in rows, with dark joints. */
const flags = tiling(256, 256, (context, width2, height) => {
  context.fillStyle = '#2E2A26'; context.fillRect(0, 0, width2, height);
  const hash = (i: number) => { const x = Math.sin(i * 91.17) * 43758.5453; return x - Math.floor(x); };
  const ROW = height / 4;
  for (let row2 = 0, i = 0; row2 < 4; row2++) {
    // each row's joints, staggered, wrapping round so the texture tiles
    let x = (row2 % 2) * 40;
    while (x < width2 + (row2 % 2) * 40) {
      const len = 52 + Math.floor(hash(i++) * 40), group = 90 + Math.floor(hash(i++) * 24);
      context.fillStyle = `rgb(${group + 4},${group - 2},${group - 12})`;
      for (const off of [0, -width2]) context.fillRect(x + off + 2, row2 * ROW + 2, len - 4, ROW - 4);
      context.fillStyle = 'rgba(255,255,255,.06)';
      for (const off of [0, -width2]) context.fillRect(x + off + 2, row2 * ROW + 2, len - 4, 3);
      x += len;
    }
  }
});
/** Dark basket-weave parquet, for Mr. Fugu's office: squares of four strips, each square turned from the last. */
const parquet = tiling(256, 256, (context, width2, height) => {
  context.fillStyle = '#2E180F'; context.fillRect(0, 0, width2, height);
  const state = 64, time = state / 4, tones = ['#5C3322', '#53301F', '#64392A', '#4E2C1D'];
  for (let gy = 0; gy < height / state; gy++) {
    for (let gx = 0; gx < width2 / state; gx++) {
      const across = (gx + gy) % 2 === 0;
      for (let index2 = 0; index2 < 4; index2++) {
        context.fillStyle = tones[(index2 + gx * 3 + gy) % 4];
        if (across) context.fillRect(gx * state + 1, gy * state + index2 * time + 1, state - 2, time - 2);
        else context.fillRect(gx * state + index2 * time + 1, gy * state + 1, time - 2, state - 2);
      }
    }
  }
});
/** Near-black boards, for the Undertow: narrow, polished, a cold sheen along them. */
const denBoards = tiling(256, 256, (context, width2, height) => {
  for (let i = 0; i < 12; i++) {
    context.fillStyle = ['#1C1D22', '#211F24', '#19191E', '#1F1E22'][i % 4]; context.fillRect(0, i * height / 12, width2, height / 12);
    context.fillStyle = 'rgba(0,0,0,.7)'; context.fillRect(0, i * height / 12, width2, 2);
    context.fillRect(((i * 97) % 200) + 20, i * height / 12, 2, height / 12);
    context.fillStyle = 'rgba(140,210,210,.06)'; context.fillRect(((i * 53) % 180) + 30, i * height / 12 + 6, 80, 3);
  }
});
/** Green and white checker tiles, for Mama Moray's restroom: grimy in the joints, a few cracked, one or two gone. */
const looTiles = tiling(256, 256, (context, width2, height) => {
  const count2 = 8, time = width2 / count2, hash = (i: number) => { const x = Math.sin(i * 51.37) * 43758.5453; return x - Math.floor(x); };
  for (let y = 0; y < count2; y++) for (let x = 0; x < count2; x++) {
    const i = y * count2 + x, gone = hash(i) > 0.965;
    context.fillStyle = gone ? '#6A5A48' : (x + y) % 2 ? '#2E8A7E' : '#EDEBE2';
    context.fillRect(x * time, y * time, time, time);
    if (!gone) { context.fillStyle = 'rgba(70,60,40,.10)'; context.fillRect(x * time + time * hash(i + 9) * 0.5, y * time + time * hash(i + 3) * 0.5, time * 0.5, time * 0.4); }
    // (a crack across it, now and then)
    if (!gone && hash(i + 40) > 0.86) {
      context.strokeStyle = 'rgba(40,34,28,.65)'; context.lineWidth = 1.5; context.beginPath();
      context.moveTo(x * time + time * hash(i + 1), y * time); context.lineTo(x * time + time * hash(i + 2), y * time + time * 0.5); context.lineTo(x * time + time * hash(i + 5), y * time + time); context.stroke();
    }
  }
  context.fillStyle = 'rgba(60,52,40,.55)';
  for (let index2 = 0; index2 <= count2; index2++) { context.fillRect(index2 * time - 1, 0, 2, height); context.fillRect(0, index2 * time - 1, width2, 2); }
});
const SIDE = mat(0x3A2C22);
/** A floor over `r`, out to the middle of its walls, of earth or boards, its texture repeating every 4 m. */
function floor({ radius, tex, pad = 0.3, parent = cellar }: { radius: Rect; tex: CanvasTex; pad?: number; parent?: Object3D }) {
  const width2 = radius.x1 - radius.x0 + pad * 2, distance2 = radius.z1 - radius.z0 + pad * 2;
  const canvasTexture = tex.tex.clone(); canvasTexture.repeat.set(width2 / 4, distance2 / 4); canvasTexture.needsUpdate = true;
  const mesh2 = add(parent, new Mesh(new BoxGeometry(width2, 0.4, distance2), [SIDE, SIDE, new MeshLambertMaterial({ map: canvasTexture }), SIDE, SIDE, SIDE]));
  mesh2.position.set((radius.x0 + radius.x1) / 2, CY - 0.2, (radius.z0 + radius.z1) / 2);
  mesh2.receiveShadow = true;
}
type Side = 'n' | 's' | 'e' | 'w';
/** Where along a room's side the doorways go through it, so its wall leaves them open. */
function gaps(radius: Rect, side: Side): [number, number][] {
  const on = (first2: number, second: number) => Math.abs(first2 - second) < 0.01;
  // (only along this room's own side: the arena's west wall is in line with the club's, south of it)
  const alongside = (time: (typeof DOORS)[number]) => side === 'n' || side === 's' ? time.x1 > radius.x0 && time.x0 < radius.x1 : time.z1 > radius.z0 && time.z0 < radius.z1;
  return DOORS.filter(time => alongside(time) && (side === 'n' ? on(time.z1, radius.z0) : side === 's' ? on(time.z0, radius.z1) : side === 'w' ? on(time.x1, radius.x0) : on(time.x0, radius.x1)))
    .map(time => (side === 'n' || side === 's' ? [time.x0 - 0.3, time.x1 + 0.3] : [time.z0 - 0.3, time.z1 + 0.3]) as [number, number])
    // (and the fans' tunnels, through the arena's back walls, and the lift room's trays, through the prep hall's east wall)
    .concat(radius === ARENA ? TUNNELS.filter(time => time.side === side).map(time => [time.at - TUNNEL_W / 2, time.at + TUNNEL_W / 2] as [number, number]) : [])
    .concat(radius === PREP && side === 'e' ? Object.values(LIFTS).map(point => [point.z - 0.4, point.z + 0.4] as [number, number]) : []);
}
/** The stretches of a side between its doorways. */
function spans(radius: Rect, side: Side): [number, number][] {
  const along = side === 'n' || side === 's';
  let first2 = (along ? radius.x0 : radius.z0) - 0.3;
  const out: [number, number][] = [];
  for (const [g0, g1] of gaps(radius, side).sort((x, y) => x[0] - y[0])) { if (g0 > first2) out.push([first2, g0]); first2 = g1; }
  const end = (along ? radius.x1 : radius.z1) + 0.3;
  if (end > first2) out.push([first2, end]);
  return out;
}
/** Where a side's wall stands: `off` outside the floor. */
const line = (radius: Rect, side: Side, off: number) =>
  side === 'n' ? radius.z0 - off : side === 's' ? radius.z1 + off : side === 'w' ? radius.x0 - off : radius.x1 + off;
// The walls' heights, one rule for the whole cellar: every wall round a room or between two is low (WALL, under a
// timber rail), so the camera sees into every room over the ones in front; only along the very back of the cellar,
// where there's nothing behind to hide, do the walls go up high, all to TALL under a timber cap: the dock's piles
// behind the arena (north and west) and the grow room, and Mr. Fugu's own wall behind the office. A doorway's frame
// stands FRAME_H, whatever wall it's in.
/** How high a low wall's boards stand (its rail on top), and a tall wall's top. */
export const WALL = 1.1;
const TALL = 6.4;
/** How high a doorway's frame stands. */
const FRAME_H = 2.0;
/** How far out from each room's floor its walls stand, side by side (where a room has none of its own on a side, it's
 *  a neighbour's, between the two: 0.3): the earth round the rooms is dug back to there. Kept by the walls as they go up. */
const reach = new Map<Rect, Partial<Record<Side, number>>>();
const stands = (radius: Rect, side: Side, off: number) => {
  const partial = reach.get(radius) ?? reach.set(radius, {}).get(radius)!;
  partial[side] = Math.max(partial[side] ?? 0, off);
};
/** A tall wall at the back of the cellar: the dock's piles going up into the dark, planks behind them, beams across, a
 *  timber cap along the top and a stone footing (none of it casting shadows: the sun's light doesn't reach down here,
 *  and the piles' would streak the floor). Only on the outer back walls, where it hides nothing. */
function tallWall(radius: Rect, side: 'n' | 'w', parent: Object3D = cellar) {
  stands(radius, side, 1.1);
  const at = (object: number) => line(radius, side, object);
  const along = (a0: number, a1: number) => ({ object, y, sx, sy, sz, color: color2, cast = false }: { object: number; y: number; sx: number; sy: number; sz: number; color: number; cast?: boolean }) =>
    side === 'n' ? box({ parent, color: color2, x: (a0 + a1) / 2, y: CY + y, z: at(object), sx, sy, sz, cast }) : box({ parent, color: color2, x: at(object), y: CY + y, z: (a0 + a1) / 2, sx: sz, sy, sz: sx, cast });
  for (const [a0, a1] of spans(radius, side)) {
    const len = a1 - a0, put = along(a0, a1);
    for (let angle = a0 + 0.3; angle <= a1; angle += 1.1) side === 'n' ? log({ parent, color: PILE, x: angle, y: CY + (TALL - 0.5) / 2, z: at(0.6), radius: 1.9, height: TALL + 0.1, cast: false }) : log({ parent, color: PILE, x: at(0.6), y: CY + (TALL - 0.5) / 2, z: angle, radius: 1.9, height: TALL + 0.1, cast: false });
    put({ object: 1.1, y: (TALL - 0.4) / 2, sx: len, sy: TALL, sz: 0.3, color: 0x2A201A });
    for (const y of [2.2, 4.6]) put({ object: 0.25, y, sx: len, sy: 0.22, sz: 0.18, color: WOOD_DARK, cast: true });
    put({ object: 0.3, y: 0.25, sx: len, sy: 0.5, sz: 0.5, color: 0x4E4A46, cast: true });
  }
  // (the cap runs the whole way along, over the fans' tunnels too)
  const [a0, a1] = side === 'n' ? [radius.x0 - 0.3, radius.x1 + 0.3] : [radius.z0 - 0.3, radius.z1 + 0.3];
  along(a0, a1)({ object: 0.75, y: TALL - 0.1, sx: a1 - a0, sy: 0.2, sz: 1.1, color: WOOD_DARK });
}
/** Mortared cellar stone: blocks in staggered courses, a few tones in a fixed order. */
const stone = tiling(256, 256, (context, width2, height) => {
  context.fillStyle = '#2E2925'; context.fillRect(0, 0, width2, height);
  const ROW = height / 6, tones = ['#6E665C', '#787064', '#645D54', '#817869', '#6A6358'];
  for (let row2 = 0; row2 < 6; row2++) {
    for (let i = 0, x = (row2 % 2) * -32; x < width2; i++, x += 64) {
      context.fillStyle = tones[(row2 * 3 + i) % tones.length]; rr({ context, x: x + 3, y: row2 * ROW + 3, width: 58, height: ROW - 6, radius: 6 }); context.fill();
      context.fillStyle = 'rgba(255,255,255,.07)'; context.fillRect(x + 7, row2 * ROW + 5, 50, 4);
      context.fillStyle = 'rgba(0,0,0,.16)'; context.fillRect(x + 7, row2 * ROW + ROW - 9, 50, 4);
    }
  }
});
/** The prep hall's back while the grow room behind it is a secret: not plank but mortared stone, a low wall like every
 *  other between rooms (as high, on the same line, under the same rail), with an iron gate in it in a doorway's frame,
 *  chained and padlocked, dark beyond; past it there's only earth. All of it comes down when the first boss is beaten,
 *  for the plank wall and the same gate swung open (built in parts.grow). */
function stoneWall() {
  const point = parts.hidden, z = line(PREP, 'n', 0.3), time = 0.3, x0 = PREP.x0 - 0.3, x1 = PREP.x1 + 0.3;
  stands(PREP, 'n', 0.3);
  const time2 = DOORS.find(distance2 => distance2.b === 'grow')!, gx = (time2.x0 + time2.x1) / 2, gw = time2.x1 - time2.x0 + 0.6;
  const edge = mat(0x3A3530);
  // the stone either side of the gate, each under its rail
  for (const [a0, a1] of [[x0, gx - gw / 2], [gx + gw / 2, x1]]) {
    const tex = stone().tex.clone(); tex.repeat.set((a1 - a0) / 2, WALL / 2); tex.needsUpdate = true;
    const mesh2 = add(point, new Mesh(new BoxGeometry(a1 - a0, WALL, time), [edge, edge, edge, edge, new MeshLambertMaterial({ map: tex }), edge]));
    mesh2.position.set((a0 + a1) / 2, CY + WALL / 2, z); mesh2.receiveShadow = true;
    box({ parent: point, color: WOOD_DARK, x: (a0 + a1) / 2, y: CY + WALL + 0.04, z, sx: a1 - a0 + 0.1, sy: 0.08, sz: time + 0.08 });
  }
  // a footing, and pilasters every few metres, up to the rail like a plank wall's posts
  box({ parent: point, color: 0x4E4A46, x: (x0 + x1) / 2, y: CY + 0.08, z: z + 0.02, sx: x1 - x0, sy: 0.16, sz: time + 0.12 });
  for (const x of [PREP.x0 + 0.2, PREP.x0 + 3.2, PREP.x0 + 6.0, PREP.x1 - 0.2]) box({ parent: point, color: 0x5E574E, x, y: CY + WALL / 2, z: z + 0.12, sx: 0.4, sy: WALL, sz: 0.14, cast: false });
  // the gate: a heavy timber frame, as high as a doorway's, dark beyond, iron bars and straps
  for (const scale2 of [-1, 1]) box({ parent: point, color: WOOD_DARK, x: gx + scale2 * (gw / 2 - 0.12), y: CY + FRAME_H / 2, z: z + 0.02, sx: 0.26, sy: FRAME_H, sz: time + 0.1 });
  box({ parent: point, color: WOOD_DARK, x: gx, y: CY + FRAME_H, z: z + 0.02, sx: gw + 0.2, sy: 0.2, sz: time + 0.12 });
  box({ parent: point, color: new MeshBasicMaterial({ color: 0x0A0908 }), x: gx, y: CY + (FRAME_H - 0.1) / 2, z: z - 0.2, sx: gw - 0.4, sy: FRAME_H - 0.1, sz: 0.1, cast: false });
  bars({ object: point, x: gx, z: z + 0.08, width: gw - 0.5, height: FRAME_H - 0.25, open: 0 });
  // the chain across where the leaves meet, and the padlock on it
  for (let i = 0; i < 8; i++) {
    const left = add(point, mesh({ geo: new TorusGeometry(0.05, 0.016, 5, 10), material: 0x8A8F96, x: gx - 0.3 + i * 0.086, y: CY + 1.2 - Math.sin((i / 7) * Math.PI) * 0.08, z: z + 0.14 }));
    left.rotation.y = i % 2 ? Math.PI / 2 : 0;
  }
  box({ parent: point, color: 0xC9A23A, x: gx, y: CY + 0.98, z: z + 0.17, sx: 0.22, sy: 0.22, sz: 0.08 });
  box({ parent: point, color: 0x1B1A1E, x: gx, y: CY + 0.95, z: z + 0.215, sx: 0.03, sy: 0.07, sz: 0.01, cast: false });
  const shackle = add(point, mesh({ geo: new TorusGeometry(0.075, 0.022, 6, 12, Math.PI), material: 0x9AA4AC, x: gx, y: CY + 1.09, z: z + 0.17 }));
  shackle.castShadow = true;
  for (const scale3 of [-1, 1]) lantern({ parent: point, x: gx + scale3 * (gw / 2 + 0.45), y: CY + 2.3, z: z + 0.35, red: false });
}
/** An iron gate's bars, `w` wide and `h` tall, centred on `x` (or, `open` > 0, its two leaves swung back that far into the
 *  room behind, hinged on the frame). */
function bars({ object, x, z, width: width2, height, open }: { object: Object3D; x: number; z: number; width: number; height: number; open: number }) {
  for (const scale2 of [-1, 1]) {
    const leaf = add(object, new Group()); leaf.position.set(x + scale2 * width2 / 2, CY, z); leaf.rotation.y = -scale2 * open;
    const count2 = 4, lw = width2 / 2;
    for (let i = 0; i < count2; i++) {
      const bx = -scale2 * (lw * (i + 0.5) / count2);
      add(leaf, mesh({ geo: G.box, material: IRON, x: bx, y: height / 2, z: 0, cast: true })).scale.set(0.045, height, 0.045);
      add(leaf, mesh({ geo: G.cone, material: IRON, x: bx, y: height + 0.06, z: 0 })).scale.set(0.05, 0.12, 0.05);
    }
    for (const y of [0.3, height * 0.55, height - 0.12]) add(leaf, mesh({ geo: G.box, material: IRON, x: -scale2 * lw / 2, y, z: 0.02, cast: true })).scale.set(lw, 0.07, 0.05);
  }
}
/** The office's back wall, his own and not the dock's piles: dark red wallpaper with a gold pattern over a dark wood
 *  wainscot, a cornice, a portrait of Mr. Fugu, the ring's ranking sheet, a clock, and brass wall lamps. */
function officeWall() {
  // (as high as the piles' wall beside it: its cornice tops out at TALL)
  const radius = OFFICE_ROOM, x0 = radius.x0 - 0.3, x1 = radius.x1 + 0.3, len = x1 - x0, mid = (x0 + x1) / 2, z = radius.z0 - 0.25, height = TALL - 0.11;
  stands(radius, 'n', 0.25);
  const paper = canvasTex(128, 128, (context, width2, height2) => {
    context.fillStyle = '#5A1E22'; context.fillRect(0, 0, width2, height2);
    context.strokeStyle = 'rgba(214,170,90,.55)'; context.lineWidth = 3;
    context.beginPath(); context.moveTo(width2 / 2, 8); context.lineTo(width2 - 8, height2 / 2); context.lineTo(width2 / 2, height2 - 8); context.lineTo(8, height2 / 2); context.closePath(); context.stroke();
    context.fillStyle = 'rgba(214,170,90,.55)'; context.beginPath(); context.arc(width2 / 2, height2 / 2, 7, 0, Math.PI * 2); context.fill();
  });
  paper.tex.wrapS = paper.tex.wrapT = 1000; paper.tex.repeat.set(len / 1.2, (height - 1.1) / 1.2);
  const edge = mat(0x3A1418);
  const back = add(cellar, new Mesh(new BoxGeometry(len, height - 1.1, 0.2), [edge, edge, edge, edge, new MeshLambertMaterial({ map: paper.tex }), edge]));
  back.position.set(mid, CY + 1.1 + (height - 1.1) / 2, z);
  // the wainscot, its panels, the rail over it, the skirting, and the cornice
  box({ parent: cellar, color: 0x3E2418, x: mid, y: CY + 0.55, z: z + 0.04, sx: len, sy: 1.1, sz: 0.24 });
  for (let x = x0 + 0.45; x < x1 - 0.2; x += 0.9) box({ parent: cellar, color: 0x4E2E1E, x, y: CY + 0.55, z: z + 0.17, sx: 0.7, sy: 0.75, sz: 0.02, cast: false });
  box({ parent: cellar, color: WOOD_DARK, x: mid, y: CY + 1.12, z: z + 0.16, sx: len, sy: 0.08, sz: 0.1, cast: false });
  box({ parent: cellar, color: 0x2A1810, x: mid, y: CY + 0.06, z: z + 0.17, sx: len, sy: 0.12, sz: 0.06, cast: false });
  // (its cap the piles' walls' own, as high and as deep, so the three run on as one along the top; a moulding under it)
  box({ parent: cellar, color: WOOD_DARK, x: mid, y: CY + TALL - 0.1, z: line(radius, 'n', 0.75), sx: len, sy: 0.2, sz: 1.1, cast: false });
  box({ parent: cellar, color: WOOD_DARK, x: mid, y: CY + TALL - 0.3, z: z + 0.14, sx: len, sy: 0.16, sz: 0.12, cast: false });
  // a timber post at each end, from the piles' planks either side out past its own face, so nothing shows behind it and
  // no face of the walls either side is flush with one of its own (two faces in one place flicker)
  const front = z + 0.32, rear = line(radius, 'n', 0.95);
  for (const x of [x0, x1]) box({ parent: cellar, color: PILE, x, y: CY + (TALL - 0.2) / 2, z: (front + rear) / 2, sx: 0.4, sy: TALL - 0.2, sz: front - rear, cast: false });
  /** A picture on the wall: a canvas in a gold frame. */
  const picture = ({ x, y, width: width2, height: height2, draw }: { x: number; y: number; width: number; height: number; draw: (context: CanvasRenderingContext2D, width3: number, height3: number) => void }) => {
    const canvasTex2 = canvasTex(Math.round(width2 * 160), Math.round(height2 * 160), draw), material2 = mat(0xC9A23A);
    box({ parent: cellar, color: material2, x, y: CY + y, z: z + 0.13, sx: width2 + 0.14, sy: height2 + 0.14, sz: 0.05, cast: false });
    add(cellar, new Mesh(new BoxGeometry(width2, height2, 0.02), [material2, material2, material2, material2, new MeshBasicMaterial({ map: canvasTex2.tex }), material2])).position.set(x, CY + y, z + 0.17);
  };
  // his portrait: a puffer fish in a gold chain, on green
  picture({ x: OFFICE.x, y: 2.65, width: 1.0, height: 1.25, draw: (context, width2, height2) => {
    context.fillStyle = '#2E4A3A'; context.fillRect(0, 0, width2, height2);
    context.fillStyle = '#E8B04A'; context.beginPath(); context.arc(width2 / 2, height2 * 0.48, width2 * 0.3, 0, Math.PI * 2); context.fill();
    context.strokeStyle = '#B8862E'; context.lineWidth = 4;
    for (let i = 0; i < 12; i++) { const angle = (i / 12) * Math.PI * 2; context.beginPath(); context.moveTo(width2 / 2 + Math.cos(angle) * width2 * 0.3, height2 * 0.48 + Math.sin(angle) * width2 * 0.3); context.lineTo(width2 / 2 + Math.cos(angle) * width2 * 0.38, height2 * 0.48 + Math.sin(angle) * width2 * 0.38); context.stroke(); }
    context.fillStyle = '#1B1A1E'; for (const scale2 of [-1, 1]) { context.beginPath(); context.arc(width2 / 2 + scale2 * width2 * 0.1, height2 * 0.43, 6, 0, Math.PI * 2); context.fill(); }
    context.strokeStyle = '#F2D06B'; context.lineWidth = 5; context.beginPath(); context.arc(width2 / 2, height2 * 0.62, width2 * 0.16, 0.15 * Math.PI, 0.85 * Math.PI); context.stroke();
  } });
  // the ring's ranking sheet (banzuke): columns of brushed names under a heading
  picture({ x: OFFICE.x + 2.4, y: 2.45, width: 1.5, height: 1.1, draw: (context, width2, height2) => {
    context.fillStyle = '#EFE3C4'; context.fillRect(0, 0, width2, height2);
    context.fillStyle = '#7A1E1E'; context.fillRect(width2 * 0.1, height2 * 0.07, width2 * 0.8, height2 * 0.12);
    context.strokeStyle = '#2A2420'; context.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const x = width2 * (0.12 + i * 0.095);
      context.beginPath(); context.moveTo(x, height2 * 0.28); context.lineTo(x, height2 * 0.92); context.stroke();
      for (let index2 = 0; index2 < 4; index2++) { context.fillStyle = '#2A2420'; context.fillRect(x + 4, height2 * (0.32 + index2 * 0.15), width2 * 0.05, 5 + ((i + index2) % 3) * 3); }
    }
  } });
  // a clock
  for (const [color2, radius2, y, distance2] of [[0xC9A23A, 0.36, 0.14, 0.05], [0xF4F1EA, 0.3, 0.17, 0.02]]) {
    const disc = add(cellar, mesh({ geo: G.cyl, material: color2, x: OFFICE.x - 2.3, y: CY + 2.7, z: z + y })); disc.scale.set(radius2, distance2, radius2); disc.rotation.x = Math.PI / 2;
  }
  box({ parent: cellar, color: 0x1B1A1E, x: OFFICE.x - 2.3, y: CY + 2.77, z: z + 0.19, sx: 0.03, sy: 0.18, sz: 0.01, cast: false });
  box({ parent: cellar, color: 0x1B1A1E, x: OFFICE.x - 2.24, y: CY + 2.7, z: z + 0.19, sx: 0.13, sy: 0.03, sz: 0.01, cast: false });
  // brass wall lamps, each a glowing shade on a bracket
  for (const x of [OFFICE.x - 1.0, OFFICE.x + 1.0]) {
    box({ parent: cellar, color: 0xB8862E, x, y: CY + 3.0, z: z + 0.2, sx: 0.06, sy: 0.06, sz: 0.3, cast: false });
    add(cellar, mesh({ geo: G.cone, material: LANTERN_PAPER, x, y: CY + 3.08, z: z + 0.38 })).scale.set(0.18, 0.22, 0.18);
  }
}
/** A thin plank wall, waist high so it never hides a room from the camera: boards on a stone sill, posts, and a rail
 *  along the top. Between two rooms it stands in the gap between their floors (`off` 0.3); round the outside, at the
 *  floor's edge. */
function wall({ radius, side, off = 0.1, parent = cellar }: { radius: Rect; side: Side; off?: number; parent?: Object3D }) {
  stands(radius, side, off);
  const along = side === 'n' || side === 's', at = line(radius, side, off);
  for (const [a0, a1] of spans(radius, side)) planks({ parent, along, at, a0, a1 });
}
/** A stretch of plank wall from `a0` to `a1` along x (`along`) or z, standing at `at`. */
function planks({ parent, along, at, a0, a1 }: { parent: Object3D; along: boolean; at: number; a0: number; a1: number }) {
  const mid = (a0 + a1) / 2, len = a1 - a0;
  const put = ({ y, left, height, time, color: color2 }: { y: number; left: number; height: number; time: number; color: number }) =>
    along ? box({ parent, color: color2, x: mid, y: CY + y, z: at, sx: left, sy: height, sz: time }) : box({ parent, color: color2, x: at, y: CY + y, z: mid, sx: time, sy: height, sz: left });
  put({ y: 0.08, left: len, height: 0.16, time: 0.22, color: 0x4E4A46 });
  put({ y: WALL / 2, left: len, height: WALL, time: 0.12, color: WOOD });
  put({ y: WALL + 0.04, left: len + 0.1, height: 0.08, time: 0.2, color: WOOD_DARK });
  const count2 = Math.max(1, Math.round(len / 1.8));
  for (let index2 = 0; index2 <= count2; index2++) {
    const first2 = a0 + (len * index2) / count2;
    along ? box({ parent, color: WOOD_DARK, x: first2, y: CY + WALL / 2, z: at, sx: 0.16, sy: WALL + 0.1, sz: 0.16 }) : box({ parent, color: WOOD_DARK, x: at, y: CY + WALL / 2, z: first2, sx: 0.16, sy: WALL + 0.1, sz: 0.16 });
  }
}
/** How high the Undertow's back walls stand: the club's behind the bar and the arches, Harry's office's behind his desk
 *  and his shelves, and Tommy's and Eddie's rooms' behind them (they hide nothing but earth: the rest are low like the cellar's
 *  others, so the camera sees in). */
const DEN_TALL = 2.9;
/** One of the Undertow's walls: dark panelling on a footing under an iron rail, tall along the very back (the club's
 *  north wall, the office's north and west ones, and the west ones of Tommy's and Eddie's rooms) and low everywhere else,
 *  iron posts along the low ones (the club's west and south walls low too, between it and the side rooms); along the
 *  club's front, a pink tube on its rail. */
function denWall(radius: Rect, side: Side) {
  const between = (radius === DEN && (side === 'w' || side === 's')) || (radius === LOANS && side === 's'), off = side === 'n' || between ? 0.3 : 0.1, along = side === 'n' || side === 's', at = line(radius, side, off);
  stands(radius, side, off);
  for (const [a0, a1] of spans(radius, side)) {
    const tall = side === 'n' || ((radius === LOANS || radius === VIP || radius === CARDS) && side === 'w'), height = tall ? DEN_TALL : WALL, mid = (a0 + a1) / 2, len = a1 - a0;
    const put = ({ y, left, hh, time, color: color2, cast = true }: { y: number; left: number; hh: number; time: number; color: number | Material; cast?: boolean }) =>
      along ? box({ parent: parts.den, color: color2, x: mid, y: CY + y, z: at, sx: left, sy: hh, sz: time, cast }) : box({ parent: parts.den, color: color2, x: at, y: CY + y, z: mid, sx: time, sy: hh, sz: left, cast });
    put({ y: 0.08, left: len, hh: 0.16, time: 0.22, color: 0x2A2F33 });
    put({ y: height / 2, left: len, hh: height, time: 0.12, color: 0x1A2024 });
    put({ y: height + 0.04, left: len + 0.1, hh: 0.08, time: 0.2, color: 0x262E33 });
    if (tall) put({ y: WALL, left: len, hh: 0.05, time: 0.16, color: 0x262E33 });
    else {
      const count2 = Math.max(1, Math.round(len / 1.8));
      for (let index2 = 0; index2 <= count2; index2++) {
        const first2 = a0 + (len * index2) / count2;
        along ? box({ parent: parts.den, color: 0x262E33, x: first2, y: CY + WALL / 2, z: at, sx: 0.1, sy: WALL + 0.1, sz: 0.16 }) : box({ parent: parts.den, color: 0x262E33, x: at, y: CY + WALL / 2, z: first2, sx: 0.16, sy: WALL + 0.1, sz: 0.1 });
      }
    }
    if (radius === DEN && side === 's') box({ parent: parts.den, color: glow(0xFFA8D0, 0xFF2E86), x: mid, y: CY + WALL + 0.1, z: at, sx: len - 0.5, sy: 0.035, sz: 0.035, cast: false });
    // (the club's own low walls, inside: warm wood panelling under a brass rail, framed in panels; and a little lamp on
    // every other post)
    if (radius === DEN && !tall) {
      const inward = side === 'w' ? 1 : -1, face = at + inward * 0.07;
      const panel = ({ first3, left, y, hh, time, color: color2 }: { first3: number; left: number; y: number; hh: number; time: number; color: number | Material }) =>
        along ? box({ parent: parts.den, color: color2, x: first3, y: CY + y, z: face + inward * time / 2, sx: left, sy: hh, sz: time, cast: false }) : box({ parent: parts.den, color: color2, x: face + inward * time / 2, y: CY + y, z: first3, sx: time, sy: hh, sz: left, cast: false });
      panel({ first3: mid, left: len - 0.1, y: 0.55, hh: 0.8, time: 0.02, color: 0x4A2A1E });
      panel({ first3: mid, left: len - 0.1, y: 0.97, hh: 0.04, time: 0.035, color: 0x9A7A3A });
      for (let angle = a0 + 0.3; angle < a1 - 0.2; angle += 0.6) panel({ first3: angle, left: 0.03, y: 0.55, hh: 0.78, time: 0.03, color: 0x2E1A12 });
      const count3 = Math.max(1, Math.round(len / 1.8));
      for (let index3 = 1; index3 < count3; index3 += 2) {
        const first3 = a0 + (len * index3) / count3, x = along ? first3 : at, z = along ? at : first3;
        add(parts.den, mesh({ geo: G.sphere, material: wallLamp(), x, y: CY + WALL + 0.2, z, cast: false })).scale.set(0.06, 0.08, 0.06);
        add(parts.den, mesh({ geo: G.cyl, material: 0x262E33, x, y: CY + WALL + 0.11, z, cast: false })).scale.set(0.02, 0.06, 0.02);
      }
    }
  }
}
/** The lamps on the club's low walls (made when it's built, not as the game loads). */
let wallLampMat: MeshLambertMaterial | null = null;
const wallLamp = () => (wallLampMat ??= glow(0xFFE2B0, 0xE0A040));
later(() => {
  // the ground under it all, so nothing shows the void past a floor's edge
  box({ parent: cellar, color: 0x2A201A, x: (LOANS.x0 + LIFT_ROOM.x1) / 2, y: CY - 0.3, z: (ARENA.z0 + DEN.z1) / 2, sx: LIFT_ROOM.x1 - LOANS.x0 + 4, sy: 0.5, sz: DEN.z1 - ARENA.z0 + 4, cast: false });
  // the rooms: floors, and their walls (tall at the very back, thin and low everywhere else)
  // (each room its own: packed earth round the ring and in the grow room, stone flags in the landing and the prep hall,
  // parquet in the office, boards in the hearth room)
  floor({ radius: ARENA, tex: earth() }); floor({ radius: LANDING, tex: flags() }); floor({ radius: OFFICE_ROOM, tex: parquet() }); floor({ radius: KITCHEN, tex: boards() }); floor({ radius: PREP, tex: flags() });
  tallWall(ARENA, 'n'); tallWall(ARENA, 'w'); wall({ radius: ARENA, side: 's' });
  officeWall(); wall({ radius: OFFICE_ROOM, side: 'w', off: 0.3 }); wall({ radius: OFFICE_ROOM, side: 'e', off: 0.3 });
  wall({ radius: LANDING, side: 'n', off: 0.3 }); wall({ radius: LANDING, side: 'w', off: 0.3 }); wall({ radius: LANDING, side: 'e', off: 0.3 });
  wall({ radius: KITCHEN, side: 'n', off: 0.3 }); wall({ radius: KITCHEN, side: 'w', off: 0.3 }); wall({ radius: KITCHEN, side: 'e', off: 0.3 }); wall({ radius: KITCHEN, side: 's', off: 0.3 });
  // the cookware shop, through the hearth room's south wall
  floor({ radius: CRAFT, tex: boards() }); wall({ radius: CRAFT, side: 'w', off: 0.3 }); wall({ radius: CRAFT, side: 'e', off: 0.3 }); wall({ radius: CRAFT, side: 's', off: 0.3 });
  wall({ radius: PREP, side: 'e', off: 0.3 }); wall({ radius: PREP, side: 's' });
  // the lift room behind the prep hall's east wall, where nobody goes: just the dumbwaiters
  floor({ radius: LIFT_ROOM, tex: flags() }); wall({ radius: LIFT_ROOM, side: 'n', off: 0.3 }); wall({ radius: LIFT_ROOM, side: 'e' }); wall({ radius: LIFT_ROOM, side: 's', off: 0.3 });
  // the prep hall's back: a stone wall with a locked gate the player walks past every day, until the gate opens on the
  // grow room behind
  stoneWall();
  wall({ radius: PREP, side: 'n', off: 0.3, parent: parts.grow });
  { // the gate, swung open into the grow room
    const time = DOORS.find(distance2 => distance2.b === 'grow')!;
    bars({ object: parts.grow, x: (time.x0 + time.x1) / 2, z: PREP.z0 - 0.4, width: time.x1 - time.x0 + 0.1, height: 1.75, open: Math.PI / 2 - 0.15 });
  }
  floor({ radius: GROW, tex: earth(), pad: 0.3, parent: parts.grow }); tallWall(GROW, 'n', parts.grow); wall({ radius: GROW, side: 'e', off: 0.1, parent: parts.grow });
  // Mama Moray's, through the arena's south wall (resto.ts dresses it): the front hall, back to back with the arena (its
  // own wall the arena's), and the cookware shop's west wall between them; the dining wing round behind the shop; and
  // the restroom, tiled, in the hall's far corner, off the wing. Boards as the hearth room's, its kitchen's.
  stands(RESTO, 'n', RESTO.z0 - line(ARENA, 's', 0.1));
  // (each floor out to the middle of the walls it shares and to the outer walls' faces, so they meet without overlapping)
  floor({ radius: { x0: RESTO.x0 + 0.2, x1: RESTO.x1, z0: ARENA.z1 + 0.6, z1: RESTO.z1 }, tex: boards() });
  floor({ radius: { x0: WING.x0, x1: WING.x1 - 0.2, z0: WING.z0, z1: WING.z1 - 0.2 }, tex: boards() });
  floor({ radius: { x0: LOO.x0 + 0.2, x1: LOO.x1, z0: LOO.z0, z1: LOO.z1 - 0.2 }, tex: looTiles() });
  wall({ radius: RESTO, side: 'w' }); wall({ radius: RESTO, side: 's', off: 0.3 }); wall({ radius: LOO, side: 'w' }); wall({ radius: LOO, side: 's' }); wall({ radius: WING, side: 'w', off: 0.3 }); wall({ radius: WING, side: 'e' }); wall({ radius: WING, side: 's' });
  // the Undertow, dug into the rock in front of the arena, through the restroom's west wall: until the doorman lets you
  // through his door there (southDoor.ts), only earth behind it (denHidden)
  // (the short way through the rock from the out-of-order stall to the club: boarded, and walled either side; its boards
  // run from the club's floor's edge to the restroom's, meeting each without overlapping it, or the two flicker)
  floor({ radius: { x0: DEN.x1 + 0.3, x1: LOO.x0 - 0.1, z0: CLUB_WAY.z0 - 0.1, z1: CLUB_WAY.z1 + 0.1 }, tex: denBoards(), pad: 0, parent: parts.den });
  for (const z of [CLUB_WAY.z0 - 0.1, CLUB_WAY.z1 + 0.1]) planks({ parent: parts.den, along: true, at: z, a0: CLUB_WAY.x0 + 0.1, a1: CLUB_WAY.x1 - 0.1 });
  floor({ radius: DEN, tex: denBoards(), pad: 0.3, parent: parts.den });
  for (const side of ['n', 'w', 'e', 's'] as const) denWall(DEN, side);
  // Harry's office, through the club's west wall (the club's wall between them)
  floor({ radius: LOANS, tex: parquet(), pad: 0.3, parent: parts.den });
  for (const side of ['n', 'w', 's'] as const) denWall(LOANS, side);
  // Tommy's card room, through the club's west wall south of the office (the club's wall and the office's between)
  floor({ radius: CARDS, tex: denBoards(), pad: 0.3, parent: parts.den });
  for (const side of ['w', 's'] as const) denWall(CARDS, side);
  // Eddie's room, through the club's south wall (the club's wall between them)
  floor({ radius: VIP, tex: parquet(), pad: 0.3, parent: parts.den });
  for (const side of ['w', 'e', 's'] as const) denWall(VIP, side);
  // ceiling beams over the arena's back
  for (let x = ARENA.x0 + 1; x <= ARENA.x1; x += 2.2) box({ parent: cellar, color: WOOD_DARK, x, y: CY + 6.3, z: ARENA.z0 + 0.7, sx: 0.25, sy: 0.3, sz: 2.4, cast: false });
  // the fans' tunnels: a doorway through the back wall, framed in timber with the wall carried on over it and a lantern
  // over it, into a low dark passage, roofed over so nobody's seen till they come out
  for (const time2 of TUNNELS) {
    const west = time2.side === 'w', edge = west ? ARENA.x0 : ARENA.z0;
    /** A box `o` out from the arena's wall (into the tunnel) and `a` along it. */
    const put = ({ object, y, first2, so, sy, sa, color: color2, cast = false }: { object: number; y: number; first2: number; so: number; sy: number; sa: number; color: number; cast?: boolean }) =>
      west ? box({ parent: cellar, color: color2, x: edge - object, y: CY + y, z: first2, sx: so, sy, sz: sa, cast }) : box({ parent: cellar, color: color2, x: first2, y: CY + y, z: edge - object, sx: sa, sy, sz: so, cast });
    const distance2 = TUNNEL_D, winner = TUNNEL_W;
    put({ object: distance2 / 2, y: 0.01, first2: time2.at, so: distance2, sy: 0.02, sa: winner + 0.4, color: 0x2A1A12 });
    for (const scale2 of [-1, 1]) put({ object: distance2 / 2 + 0.1, y: 1.3, first2: time2.at + scale2 * (winner / 2 + 0.15), so: distance2, sy: 2.6, sa: 0.3, color: 0x2A201A });
    put({ object: distance2 + 0.1, y: 1.3, first2: time2.at, so: 0.2, sy: 2.6, sa: winner + 0.6, color: 0x2A201A });
    put({ object: distance2 / 2 + 0.15, y: 2.7, first2: time2.at, so: distance2 + 0.1, sy: 0.2, sa: winner + 0.6, color: 0x2A201A });
    put({ object: 0.7, y: (FRAME_H + TALL - 0.2) / 2, first2: time2.at, so: 1.2, sy: TALL - 0.2 - FRAME_H, sa: winner + 0.1, color: 0x2A201A });
    for (const scale3 of [-1, 1]) put({ object: 0.05, y: FRAME_H / 2, first2: time2.at + scale3 * (winner / 2 + 0.05), so: 0.16, sy: FRAME_H, sa: 0.16, color: WOOD_DARK, cast: true });
    put({ object: 0.05, y: FRAME_H, first2: time2.at, so: 0.2, sy: 0.2, sa: winner + 0.4, color: WOOD_DARK, cast: true });
    west ? lantern({ parent: cellar, x: edge + 0.2, y: CY + 2.75, z: time2.at, red: true }) : lantern({ parent: cellar, x: time2.at, y: CY + 2.75, z: edge + 0.2, red: true });
  }
});

// ---------- the earth the cellar's dug into ----------
// Everything round the rooms is solid ground, so past a wall there's never an edge of the world: cut level with the low
// walls in front (just under their rails, so each shows as a rim round its room and the two never flicker), and banked
// up to the tall walls' caps behind them, with a rock face where the two meet. It's one mesh over the whole cellar and
// far out past it, with each room left open out to its walls' middles. As in the dungeons of a game seen from above,
// the rooms are the only lit places down here: a step out from a wall the ground turns to rough, broken rock with
// boulders lying about on it, and a few metres out it's gone into the dark, the same near-black as the cellar's murk,
// so there's no edge to see, only the lit rooms in the dark. The fans' tunnels run under the bank, which stays whole
// over them (no rock face cuts across one). While the grow room's a secret, its place is ground like the rest
// (parts.hidden), and it opens up when it's found; the same for the Undertow and its tunnel (parts.denHidden). Nothing
// in it moves: it's drawn as it is, with no shadows.
/** The earth's top: in front, under the low walls' rails, and behind the back walls, under their caps. */
export const GROUND = { cut: WALL + 0.06, bank: TALL - 0.02 };
/** The rock round the rooms: dark broken stone, cracked, with flat-topped chips catching the light, drawn wrapped round
 *  so it tiles. */
const dirt = tiling(256, 256, (context, width2, height) => {
  context.fillStyle = '#3B332C'; context.fillRect(0, 0, width2, height);
  const hash = (i: number) => { const x = Math.sin(i * 37.719) * 43758.5453; return x - Math.floor(x); };
  /** A shape drawn wrapped round the tile's edges, so it tiles without a seam. */
  const wrapped = (draw: (dx: number, dy: number) => void) => { for (const dx of [-width2, 0, width2]) for (const dy of [-height, 0, height]) draw(dx, dy); };
  for (let i = 0; i < 140; i++) {
    context.fillStyle = i % 3 ? 'rgba(18,13,10,.22)' : 'rgba(120,104,88,.12)';
    const x = hash(i) * width2, y = hash(i + 300) * height, radius = 6 + hash(i + 600) * 18;
    wrapped((dx, dy) => { context.beginPath(); context.ellipse(x + dx, y + dy, radius, radius * 0.6, hash(i + 700) * Math.PI, 0, Math.PI * 2); context.fill(); });
  }
  // cracks: short jagged dark lines
  context.strokeStyle = 'rgba(12,9,7,.55)'; context.lineWidth = 1.6;
  for (let i = 0; i < 26; i++) {
    const x = hash(i + 2000) * width2, y = hash(i + 2100) * height;
    wrapped((dx, dy) => {
      context.beginPath(); context.moveTo(x + dx, y + dy);
      for (let index2 = 0; index2 < 4; index2++) context.lineTo(x + dx + (hash(i * 7 + index2 + 2200) - 0.5) * 34 * (index2 + 1) / 2, y + dy + (hash(i * 7 + index2 + 2300) - 0.3) * 26 * (index2 + 1) / 2);
      context.stroke();
    });
  }
  // chips of stone: angular, lit on top, each with its shadow
  for (let i = 0; i < 44; i++) {
    const x = hash(i + 900) * width2, y = hash(i + 1200) * height, radius2 = 3 + hash(i + 1500) * 7, angle = hash(i + 1600) * Math.PI;
    const chip = (ox: number, oy: number) => { context.beginPath(); for (let index2 = 0; index2 < 5; index2++) { const angle2 = angle + (index2 / 5) * Math.PI * 2, rr2 = radius2 * (0.7 + hash(i * 5 + index2 + 1700) * 0.5); context.lineTo(ox + Math.cos(angle2) * rr2, oy + Math.sin(angle2) * rr2 * 0.7); } context.closePath(); context.fill(); };
    context.fillStyle = 'rgba(10,7,5,.5)'; wrapped((dx, dy) => chip(x + dx + 1.5, y + dy + 2.5));
    context.fillStyle = ['#5E564D', '#69604F', '#544C44'][i % 3]; wrapped((dx, dy) => chip(x + dx, y + dy));
  }
});
/** Where the dim light out in the earth comes from: overhead, a little from the camera's side, so the rock's facets
 *  catch it differently and read as broken stone in the dark. */
const SKY = new Vector3(0.3, 1, 0.5).normalize();
/** Draws that light into a mesh's colours (one face at a time; each corner's colour already its darkness): a face
 *  turned up to it at full, one turned away at a third. */
function bake(geometry2: BufferGeometry) {
  const point = geometry2.attributes.position, color2 = geometry2.attributes.color, vector = new Vector3(), second = new Vector3(), vector2 = new Vector3();
  for (let i = 0; i < point.count; i += 3) {
    vector.fromBufferAttribute(point, i + 1).sub(vector2.fromBufferAttribute(point, i));
    second.fromBufferAttribute(point, i + 2).sub(vector2);
    vector2.crossVectors(vector, second).normalize();
    const factor = 0.35 + 0.65 * Math.max(0, vector2.dot(SKY));
    for (let j = i; j < i + 3; j++) color2.setXYZ(j, color2.getX(j) * factor, color2.getY(j) * factor, color2.getZ(j) * factor);
  }
}
type Box = { x0: number; x1: number; z0: number; z1: number };
/** A room's hole in the earth: out to its walls' middles. */
const dug = (radius: Rect): Box => {
  const partial = reach.get(radius) ?? {};
  return { x0: radius.x0 - (partial.w ?? 0.3), x1: radius.x1 + (partial.e ?? 0.3), z0: radius.z0 - (partial.n ?? 0.3), z1: radius.z1 + (partial.s ?? 0.3) };
};
const within = (second: Box, x: number, z: number) => x > second.x0 && x < second.x1 && z > second.z0 && z < second.z1;
/** The earth's meshes, once it's built: round the rooms (near the Undertow, lit once it's found and dark till then), and
 *  the secret rooms' places while they're secrets; the crags, and the kerbs round the rooms, round the grow room, round
 *  the Undertow, and along the stall's back while it's a secret. */
export const ground = {} as Record<'open' | 'nearDen' | 'nearDenShut' | 'hidden' | 'denHidden' | 'rocks' | 'kerb' | 'growKerb' | 'denKerb' | 'shutKerb', Mesh>;
later(() => {
  // (both sides drawn: a rock face seen from behind, past a wall's end, still shows as rock; and no light of the rooms'
  // on it at all, so none ever seems to come through a wall: its light is drawn into it, a facet at a time, by `bake`)
  const EARTH = new MeshBasicMaterial({ map: dirt().tex, vertexColors: true, side: DoubleSide });
  const rooms = [...Object.values(ROOMS), LIFT_ROOM, CLUB_WAY], holes = rooms.map(dug);
  const grow = holes[rooms.indexOf(GROW)], den = [DEN, CLUB_WAY, LOANS, VIP, CARDS].map(radius => holes[rooms.indexOf(radius)]);
  const box2 = dug(ARENA), box4 = dug(OFFICE_ROOM);
  /** The secret rooms: their holes, what they're shown in once found, and what covers them till then. */
  const secrets = [{ holes: [grow], open: parts.grow, shut: parts.hidden }, { holes: den, open: parts.den, shut: parts.denHidden }];
  /** The fans' tunnels, from the arena's wall out past their far ends. */
  const bores: Box[] = TUNNELS.map(time => {
    const a0 = time.at - TUNNEL_W / 2 - 0.35, a1 = time.at + TUNNEL_W / 2 + 0.35, object = TUNNEL_D + 0.3;
    return time.side === 'w' ? { x0: ARENA.x0 - object, x1: box2.x0, z0: a0, z1: a1 } : { x0: a0, x1: a1, z0: ARENA.z0 - object, z1: box2.z0 };
  });
  /** Where it's banked up: behind the back walls (west of the arena, as far south as its wall goes; north of it, all the
   *  way along; and behind the office's own wall). */
  const banks: Box[] = [
    { x0: -Infinity, x1: box2.x0, z0: -Infinity, z1: ARENA.z1 + 0.3 }, { x0: -Infinity, x1: Infinity, z0: -Infinity, z1: box2.z0 },
    { x0: box4.x0, x1: box4.x1, z0: -Infinity, z1: box4.z0 },
  ];
  /** The earth's top at a point (from CY), or null where a room's dug out: banked up, or cut low everywhere else (`shut`:
   *  as it is while the Undertow's a secret, its place still ground). */
  const top = (x: number, z: number, shut = false) => holes.some(second => !(shut && den.includes(second)) && within(second, x, z)) ? null
    : banks.some(second => within(second, x, z)) ? GROUND.bank : GROUND.cut;
  /** Which secret room's place a point is in, if any (and in no other room's). */
  const secretAt = (x: number, z: number) =>
    secrets.find(secret2 => secret2.holes.some(second => within(second, x, z)) && !holes.some(second => !secret2.holes.includes(second) && within(second, x, z))) ?? null;
  const secret = (x: number, z: number) => secretAt(x, z) !== null;
  const bored = (x: number, z: number) => bores.some(second => within(second, x, z));
  const bb = holes.reduce((second, box5) => ({ x0: Math.min(second.x0, box5.x0), x1: Math.max(second.x1, box5.x1), z0: Math.min(second.z0, box5.z0), z1: Math.max(second.z1, box5.z1) }));
  /** How far a point is from a box (0 inside it), and from the nearest room, and from the nearest bank. */
  const off = (second: Box, x: number, z: number) => Math.hypot(Math.max(second.x0 - x, 0, x - second.x1), Math.max(second.z0 - z, 0, z - second.z1));
  const nearest = (bs: Box[], x: number, z: number) => { let distance2 = Infinity; for (const second of bs) distance2 = Math.min(distance2, off(second, x, z)); return distance2; };
  const fromRoom = (x: number, z: number) => nearest(holes, x, z);
  const fromBank = (x: number, z: number) => nearest(banks, x, z);
  /** `f` worked out once for each point it's asked about (the squares' corners are shared, four squares to one, and a
   *  quad paints each of its corners twice: done over, they made the ground most of the cellar's building time). */
  const once = (callback: (x: number, z: number) => number) => {
    const seen = new Map<number, Map<number, number>>();
    return (x: number, z: number) => {
      let row = seen.get(x);
      if (!row) seen.set(x, row = new Map<number, number>());
      let value = row.get(z);
      if (value === undefined) row.set(z, value = callback(x, z));
      return value;
    };
  };
  const ease = (first2: number, second: number, value: number) => { const time = Math.min(1, Math.max(0, (value - first2) / (second - first2))); return time * time * (3 - 2 * time); };
  /** Smooth noise from 0 to 1, on a fixed hash (never Math.random: that's the game's), in two sizes of lump. */
  const hash2 = (i: number, j: number) => { const sine = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return sine - Math.floor(sine); };
  const noise = (x: number, z: number) => {
    const i = Math.floor(x), j = Math.floor(z), progress = ease(0, 1, x - i), value = ease(0, 1, z - j);
    const first2 = hash2(i, j), second = hash2(i + 1, j), color2 = hash2(i, j + 1), distance2 = hash2(i + 1, j + 1);
    return first2 + (second - first2) * progress + (color2 - first2) * value + (first2 - second - color2 + distance2) * progress * value;
  };
  const lumps = (x: number, z: number) => noise(x / 1.6, z / 1.6) * 0.7 + noise(x / 0.55 + 40, z / 0.55) * 0.3;
  /** How much the cut ground's broken up at a point: flat at the walls (and at the bank's foot), rough a few steps out;
   *  and over the grow room's place while it's a secret, flat where it meets the walls round it, rough inside. */
  const rough = once((x, z) => ease(0.35, 2.5, fromRoom(x, z)) * ease(0.3, 1.2, fromBank(x, z)));
  const roughHidden = (x: number, z: number) => ease(0.35, 2.5, Math.max(0, ...holes.filter(second => within(second, x, z)).map(second => Math.min(x - second.x0, second.x1 - x, z - second.z0, second.z1 - z))));
  // (the rise in front of the rooms is the same whether the Undertow's found or not, so that once it is, nothing in
  // front of it stands up into the camera's sight of it; but the ground round it is only lit once it's found: near it,
  // the earth's drawn twice, lit in parts.den and dark in parts.denHidden)
  const lit = holes.filter(second => second !== grow), litShut = lit.filter(second => !den.includes(second));
  // On the camera's side, as in front of a dungeon's rooms seen from above, the rock rises toward the camera a step out
  // past the kerb, in a broken slope up to a ridge, with crags on it, so the bottom of the screen is rock in the dark
  // and never an empty black. None of it ever comes up into the camera's sight of a room: the camera looks down 15 in
  // 13 at the middle of the screen, and less steeply at a room off to one side (as far as 48° off in the widest
  // screen), never under about 0.85 in 1, so all of it stays under 0.7 in 1 up from the nearest room in front of it,
  // looking from any way the camera might.
  /** How steep it all rises, at most; and how far out in front it goes on rising. */
  const SLOPE = 0.7, FRONT = 10;
  const yaw = Math.atan2(-OFF.x, -OFF.z), FAN = [-48, -36, -24, -12, 0, 12, 24, 36, 48].map(first2 => yaw + first2 * Math.PI / 180);
  const seen = new Map<number, number>();
  /** How far a point is in front of the rooms, toward the camera: going from it away from the camera, straight or off
   *  to either side as far as the screen's edges, how far until a room (Infinity: none, it's not in front of one: no
   *  room within FRONT of it going about straight away from the camera). */
  const before = (x: number, z: number) => {
    const key = Math.round(x * 100) * 100003 + Math.round(z * 100);
    let time = seen.get(key);
    if (time === undefined) {
      const hit = (angle: number, most: number) => {
        const dx = Math.sin(angle), dz = Math.cos(angle);
        for (let distance2 = 0; distance2 < most; distance2 += 0.25) for (const second of lit) if (within(second, x + dx * distance2, z + dz * distance2)) return distance2;
        return Infinity;
      };
      time = Math.min(...FAN.slice(3, 6).map(first2 => hit(first2, FRONT)));
      if (time < Infinity) for (const first2 of FAN) time = Math.min(time, hit(first2, time));
      seen.set(key, time);
    }
    return time;
  };
  /** How much the rock's risen at a point: nothing for the first metre out, then a slope steepening, each lump its own,
   *  to a broken ridge 4 to 5 m up. */
  const rise = once((x, z) => {
    const time = before(x, z);
    if (time === Infinity) return 0;
    const up = Math.max(0, time - 1) * SLOPE * ease(1, 3, time) * (0.65 + 0.35 * lumps(x * 0.6 + 21, z * 0.6 - 7));
    return Math.min(up, 3.8 + 1.2 * lumps(x * 0.4 - 5, z * 0.4 + 13));
  });
  /** The ground's height at a corner, on its square's level: the cut ground lumpy, rising and dipping as it goes out, and
   *  rising toward the camera in front of the rooms. */
  const lift = ({ x, z, height, inGrow = false }: { x: number; z: number; height: number; inGrow?: boolean }) =>
    height === GROUND.cut ? height + (inGrow ? roughHidden(x, z) : rough(x, z)) * (lumps(x, z) - 0.32) * 1.1 + (inGrow ? 0 : rise(x, z)) : height;
  // not lit by the rooms at all (their lights stay inside their walls): just made out right by a wall, and gone into the
  // dark 4 m out, a little uneven; the grow room's place as dark as the rest while it's a secret. The rise in front of
  // the rooms never quite goes: its slope and ridge stay just made out, dark rock against the dark.
  const DARK = 4;
  const fromLit = (x: number, z: number, found: boolean) => nearest(found ? lit : litShut, x, z);
  const shading = (found: boolean) => once((x, z) => {
    const factor = 1 - ease(0, DARK, fromLit(x, z, found)), time = before(x, z);
    const near = factor * factor * (0.75 + 0.5 * lumps(x + 9, z - 4)) * 0.45;
    return time === Infinity ? near : Math.max(near, 0.2 * ease(1.5, 4, time) * (0.7 + 0.6 * lumps(x - 3, z + 8)));
  });
  const shadeShut = shading(false), shadeFound = shading(true);
  const shade = (x: number, z: number, found = false) => (found ? shadeFound : shadeShut)(x, z);
  // the squares' edges: every hole's, tunnel's and bank's; every half metre for the first few metres round the rooms
  // (for the ground's lumps and its fall into the dark), and for longer in front of them, toward the camera (for the
  // rise); then rings out to 42 m (as far as the camera ever sees from anywhere in the cellar, and more)
  const STEP = 0.5, NEAR = DARK + 1, RINGS = [12, 18, 25, 33, 42];
  const every = (a0: number, a1: number) => Array.from({ length: Math.floor((a1 - a0 + NEAR + FRONT) / STEP) + 1 }, (_, i) => Math.round((a0 - NEAR) / STEP) * STEP + i * STEP);
  const edges = (first2: number[]) => [...new Set(first2.filter(Number.isFinite).map(value => Math.round(value * 1000) / 1000))].sort((point, other) => point - other);
  const xs = edges([...holes, ...bores, ...banks].flatMap(second => [second.x0, second.x1]).concat(RINGS.flatMap(distance2 => [bb.x0 - distance2, bb.x1 + distance2]), every(bb.x0, bb.x1)));
  const zs = edges([...holes, ...bores, ...banks].flatMap(second => [second.z0, second.z1]).concat(RINGS.flatMap(distance2 => [bb.z0 - distance2, bb.z1 + distance2]), every(bb.z0, bb.z1)));
  /** A mesh's worth of quads, each corner's texture by where it is (3 m a tile) and shaded by how far out it is; lit
   *  facet by facet (the normals worked out from the quads once they're all in), like broken stone. */
  const sheet = ({ inGrow = false, denFound = false }: { inGrow?: boolean; denFound?: boolean } = {}) => {
    const pos: number[] = [], uv: number[] = [], col: number[] = [];
    const quad = (other: number[][], count2: number[]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const [x, y, z] = other[i], factor = shade(x, z, denFound);
        pos.push(x, y, z); col.push(factor, factor, factor);
        uv.push((count2[0] ? z : x) / 3, (count2[1] ? z : y) / 3);
      }
    };
    return {
      /** The top of a square, each corner at its height. */
      flat: ({ x0, x1, z0, z1, height }: { x0: number; x1: number; z0: number; z1: number; height: number }) =>
        quad([[x0, CY + lift({ x: x0, z: z0, height, inGrow }), z0], [x0, CY + lift({ x: x0, z: z1, height, inGrow }), z1], [x1, CY + lift({ x: x1, z: z1, height, inGrow }), z1], [x1, CY + lift({ x: x1, z: z0, height, inGrow }), z0]], [0, 1, 0]),
      /** A rock face across x = `at` (or z, `onX` false), from `a0` to `a1` along it, facing `s` (+1 or -1). */
      face: ({ onX, at, a0, a1, y0, y1, scale: scale2 }: { onX: boolean; at: number; a0: number; a1: number; y0: number; y1: number; scale: number }) => {
        const [point, other] = scale2 > 0 ? [a1, a0] : [a0, a1], vector = (first2: number, y: number) => onX ? [at, CY + y, first2] : [first2, CY + y, at];
        quad(onX ? [vector(point, y0), vector(other, y0), vector(other, y1), vector(point, y1)] : [vector(other, y0), vector(point, y0), vector(point, y1), vector(other, y1)], onX ? [scale2, 0, 0] : [0, 0, scale2]);
      },
      mesh: (parent: Object3D) => {
        const geometry2 = new BufferGeometry();
        geometry2.setAttribute('position', new Float32BufferAttribute(pos, 3));
        geometry2.setAttribute('uv', new Float32BufferAttribute(uv, 2)); geometry2.setAttribute('color', new Float32BufferAttribute(col, 3));
        bake(geometry2);
        return add(parent, new Mesh(geometry2, EARTH));
      },
    };
  };
  const hiddenSheets = new Map(secrets.map(secret2 => [secret2, sheet({ inGrow: true })]));
  /** The earth round the rooms: one sheet, but near the Undertow two, lit and dark (whichever's shown). */
  const far = sheet(), lit2 = sheet({ inGrow: false, denFound: true }), dark2 = sheet();
  const nearDen = (x: number, z: number) => nearest(den, x, z) < DARK + 0.5;
  const open = {
    flat: ({ x0, x1, z0, z1, height }: { x0: number; x1: number; z0: number; z1: number; height: number }) => {
      for (const sh of nearDen((x0 + x1) / 2, (z0 + z1) / 2) ? [lit2, dark2] : [far]) sh.flat({ x0, x1, z0, z1, height });
    },
    face: ({ onX, at, a0, a1, y0, y1, scale: scale2 }: { onX: boolean; at: number; a0: number; a1: number; y0: number; y1: number; scale: number }) => {
      const [x, z] = onX ? [at, (a0 + a1) / 2] : [(a0 + a1) / 2, at];
      for (const sh of nearDen(x, z) ? [lit2, dark2] : [far]) sh.face({ onX, at, a0, a1, y0, y1, scale: scale2 });
    },
  };
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2, height = top(x, z), scale2 = height === null ? secretAt(x, z) : null;
      if (height !== null) open.flat({ x0: xs[i], x1: xs[i + 1], z0: zs[j], z1: zs[j + 1], height });
      else if (scale2) hiddenSheets.get(scale2)!.flat({ x0: xs[i], x1: xs[i + 1], z0: zs[j], z1: zs[j + 1], height: GROUND.cut });
      // a rock face where it steps up or down to the square east of it, or south of it, facing the lower: the bank's
      // face down to the floor where a room's dug out in front of it (inside the back walls, but closing off their ends;
      // never across a tunnel)
      for (const [onX, x2, z2, at, a0, a1] of [[true, (xs[i + 1] + xs[i + 2]) / 2, z, xs[i + 1], zs[j], zs[j + 1]], [false, x, (zs[j + 1] + zs[j + 2]) / 2, zs[j + 1], xs[i], xs[i + 1]]] as const) {
        if (Number.isNaN(x2) || Number.isNaN(z2)) continue;
        const h2 = top(x2, z2);
        if (height !== null && h2 !== null) { if (height !== h2) open.face({ onX, at, a0, a1, y0: Math.min(height, h2), y1: Math.max(height, h2), scale: height > h2 ? 1 : -1 }); }
        else if (height === GROUND.bank && !bored(x, z)) open.face({ onX, at, a0, a1, y0: 0, y1: height, scale: 1 });
        else if (h2 === GROUND.bank && !bored(x2, z2)) open.face({ onX, at, a0, a1, y0: 0, y1: h2, scale: -1 });
      }
    }
  }
  // boulders lying about on the cut ground, a step or two out from the walls (never on one, nor in a tunnel), so its
  // edge in the dark is broken up: on a fixed scatter, each its own size and turn, sunk a little into the ground
  const stones: BufferGeometry[] = [];
  for (let x = bb.x0 - 4; x <= bb.x1 + 4; x += 0.9) {
    for (let z = bb.z0 - 4; z <= bb.z1 + 4; z += 0.9) {
      const radius = hash2(Math.round(x * 10), Math.round(z * 10)), px = x + (hash2(Math.round(z * 10), 7) - 0.5) * 0.6, pz = z + (radius - 0.5) * 0.6;
      const distance2 = fromRoom(px, pz);
      if (radius < 0.62 || distance2 < 0.75 || distance2 > 3.6 || top(px, pz) !== GROUND.cut || fromBank(px, pz) < 0.8 || secret(px, pz) || bored(px, pz)) continue;
      const size = 0.16 + hash2(Math.round(px * 10), Math.round(pz * 10)) * 0.32 * Math.min(1, distance2 / 2);
      const second = new IcosahedronGeometry(1, 0);
      second.scale(size * 1.25, size * 0.75, size); second.rotateY(radius * 9); second.translate(px, CY + lift({ x: px, z: pz, height: GROUND.cut }) + size * 0.35, pz);
      // (as dark as the ground it lies on)
      const factor = Math.min(1, shade(px, pz) * 1.3);
      second.setAttribute('color', new Float32BufferAttribute(new Array<number>(second.attributes.position.count * 3).fill(factor), 3));
      bake(second);
      stones.push(second);
    }
  }
  if (stones.length) {
    add(cellar, new Mesh(mergeGeometries(stones)!, new MeshBasicMaterial({ color: 0x5A5047, vertexColors: true })));
    stones.forEach(geometry2 => geometry2.dispose());
  }
  // crags on the rise in front of the rooms, standing up dark against the dark like the rock of a dungeon's edge in
  // the foreground of a game seen from above: on a fixed scatter, each its own size, lean and turn, the further out the
  // bigger, and never reaching the camera's sight of a room (the rise's rule, from the crag's near side)
  const crags: BufferGeometry[] = [];
  for (let x = bb.x0 - 2; x <= bb.x1 + FRONT; x += 1.5) {
    for (let z = bb.z0; z <= bb.z1 + FRONT; z += 1.5) {
      const radius2 = hash2(Math.round(x * 10) + 501, Math.round(z * 10) - 77), px = x + (hash2(Math.round(z * 10), 31) - 0.5) * 1.2, pz = z + (radius2 - 0.5) * 1.2;
      const time = before(px, pz);
      if (radius2 < 0.45 || time < 2.6 || time > FRONT || top(px, pz) !== GROUND.cut || bored(px, pz) || secret(px, pz)) continue;
      const width2 = 0.5 + hash2(Math.round(px * 10), Math.round(pz * 10)) * 0.5 + time * 0.06, base = lift({ x: px, z: pz, height: GROUND.cut });
      const height2 = Math.min(0.8 + radius2 * 2.4, SLOPE * (time - width2) - 0.2 - (base - GROUND.cut));
      if (height2 < 0.5) continue;
      const geometry2 = new IcosahedronGeometry(1, 1);
      const point = geometry2.attributes.position;
      for (let i = 0; i < point.count; i++) {
        // (each corner pushed in or out on the hash, the same where faces share it, so it stays whole)
        const factor2 = 0.8 + 0.4 * hash2(Math.round(point.getX(i) * 50) + Math.round(point.getZ(i) * 50) * 7 + Math.round(radius2 * 999), Math.round(point.getY(i) * 50));
        point.setXYZ(i, point.getX(i) * factor2, point.getY(i) * factor2, point.getZ(i) * factor2);
      }
      geometry2.scale(width2, height2 / 2, width2 * 0.8); geometry2.rotateZ((radius2 - 0.7) * 0.4); geometry2.rotateY(radius2 * 11); geometry2.translate(px, CY + base + height2 / 2 - 0.25, pz);
      const factor3 = 0.3 * ease(1.5, 4, time) * (0.8 + 0.5 * radius2);
      geometry2.setAttribute('color', new Float32BufferAttribute(new Array<number>(point.count * 3).fill(factor3), 3));
      bake(geometry2);
      crags.push(geometry2);
    }
  }
  const rocks = add(cellar, new Mesh(mergeGeometries(crags)!, new MeshBasicMaterial({ map: dirt().tex, vertexColors: true })));
  crags.forEach(geometry3 => geometry3.dispose());
  // the kerb: a course of rough-cut stone along the earth's edge just past each low wall's rail, the wall's top as seen
  // from above, each block its own length and a little its own height, lit like the rest out here but a good deal
  // lighter, so where every room stops reads at a glance (never along a bank, nor over a tunnel; round the grow room's
  // own walls only once it's found)
  // (and along the earth over the Undertow, while it's a secret)
  const kerbs = new Map<Object3D, BufferGeometry[]>([[cellar, []], [parts.grow, []], [parts.den, []], [parts.denHidden, []]]);
  for (const hole of holes) {
    const own = hole === grow ? parts.grow : den.includes(hole) ? parts.den : cellar;
    for (const side of ['n', 's', 'w', 'e'] as const) {
      const alongX = side === 'n' || side === 's', scale3 = side === 'n' || side === 'w' ? -1 : 1;
      const edge = side === 'n' ? hole.z0 : side === 's' ? hole.z1 : side === 'w' ? hole.x0 : hole.x1;
      // (the courses along x run on past the corners, to close them)
      const [a0, a1] = alongX ? [hole.x0 - 0.46, hole.x1 + 0.46] : [hole.z0, hole.z1];
      const o0 = edge + scale3 * 0.1, o1 = edge + scale3 * 0.46;
      for (let angle = a0, i = 0; angle < a1 - 0.15; i++) {
        const radius3 = hash2(Math.round(angle * 10) + i, Math.round(edge * 10) + 77), len = Math.min(a1 - angle, 0.5 + radius3 * 0.4), b0 = angle + 0.02, b1 = angle + len - 0.02;
        angle += len;
        const at = (progress: number, value: number) => alongX ? [progress, value] : [value, progress];
        const clear = (shut: boolean) => [at(b0, o0), at(b1, o0), at(b0, o1), at(b1, o1)].every(([x, z]) => top(x, z, shut) === GROUND.cut && !bored(x, z) && fromBank(x, z) >= 0.2);
        const into = clear(false) ? kerbs.get(own)! : own === cellar && clear(true) ? kerbs.get(parts.denHidden)! : null;
        if (!into) continue;
        const ht = 0.16 + radius3 * 0.06, [cx, cz] = at((b0 + b1) / 2, (o0 + o1) / 2);
        const boxGeometry = alongX ? new BoxGeometry(b1 - b0, ht, o1 - o0 - scale3 * 0.03 * radius3) : new BoxGeometry(o1 - o0, ht, b1 - b0);
        const geometry3 = boxGeometry.toNonIndexed(); boxGeometry.dispose();
        geometry3.translate(cx, CY + GROUND.cut + 0.02 + radius3 * 0.05 - ht / 2, cz);
        geometry3.setAttribute('color', new Float32BufferAttribute(new Array<number>(geometry3.attributes.position.count * 3).fill(0.7 + 0.25 * hash2(i, Math.round(edge * 10))), 3));
        bake(geometry3);
        into.push(geometry3);
      }
    }
  }
  const KERB = new MeshBasicMaterial({ color: 0x6E6458, vertexColors: true });
  const [kerb, growKerb, denKerb, shutKerb] = [...kerbs].map(([parent, gs]) => {
    const mesh2 = add(parent, new Mesh(mergeGeometries(gs)!, KERB));
    gs.forEach(geometry4 => geometry4.dispose());
    return mesh2;
  });
  const [hidden, denHidden] = secrets.map(secret2 => hiddenSheets.get(secret2)!.mesh(secret2.shut));
  Object.assign(ground, { open: far.mesh(cellar), nearDen: lit2.mesh(parts.den), nearDenShut: dark2.mesh(parts.denHidden), hidden, denHidden, rocks, kerb, growKerb, denKerb, shutKerb });
});

// the doorways: a timber frame in the wall, posts and a lintel
/** Whether a doorway's wall runs east-west (between rooms one behind the other), or north-south (side by side). */
const acrossX = (time: (typeof DOORS)[number]) => !Object.values(ROOMS).some(radius => Math.abs(radius.x1 - time.x0) < 0.01 || Math.abs(radius.x0 - time.x1) < 0.01);
later(() => {
  for (const time of DOORS) {
    // (the way into the club, the out-of-order stall's back, is the doorman's door: southDoor.ts; and Mama Moray's
    // hall opens wide into its dining wing, one room round the corner, with no frame)
    if (time.b === 'den' || (time.a === 'resto' && time.b === 'wing')) continue;
    const ax = acrossX(time), cx = (time.x0 + time.x1) / 2, cz = (time.z0 + time.z1) / 2, width2 = (ax ? time.x1 - time.x0 : time.z1 - time.z0) + 0.6;
    const group = time.b === 'grow' ? parts.grow : time.b === 'loans' || time.b === 'vip' || time.b === 'cards' ? parts.den : cellar;
    for (const scale2 of [-1, 1]) {
      ax ? box({ parent: group, color: WOOD_DARK, x: cx + scale2 * width2 / 2, y: CY + FRAME_H / 2, z: cz, sx: 0.2, sy: FRAME_H, sz: 0.22 }) : box({ parent: group, color: WOOD_DARK, x: cx, y: CY + FRAME_H / 2, z: cz + scale2 * width2 / 2, sx: 0.22, sy: FRAME_H, sz: 0.2 });
    }
    ax ? box({ parent: group, color: WOOD_DARK, x: cx, y: CY + FRAME_H, z: cz, sx: width2 + 0.3, sy: 0.2, sz: 0.26 }) : box({ parent: group, color: WOOD_DARK, x: cx, y: CY + FRAME_H, z: cz, sx: 0.26, sy: 0.2, sz: width2 + 0.3 });
  }
});
/**
 * A room's name on a plaque facing the camera, `w` wide: on the room's back wall (standing on a low one's rail, or high
 * on a tall one), so each room's name is on its own side of the wall it's on; and the office's over its door.
 */
function sign({ text, x, y, z, parent = cellar, width: width2 = 1.3 }: { text: string; x: number; y: number; z: number; parent?: Object3D; width?: number }) {
  const height = width2 * 0.3, tex = canvasTex(256, 77, (context, cw, ch) => {
    context.fillStyle = '#15181D'; rr({ context, x: 4, y: 4, width: cw - 8, height: ch - 8, radius: 16 }); context.fill();
    context.fillStyle = '#F2C14E'; context.font = '800 44px ' + FONT; context.textAlign = 'center'; context.textBaseline = 'middle';
    // (a long name's squeezed to fit)
    const factor = Math.min(1, (cw - 30) / context.measureText(text).width);
    context.save(); context.translate(cw / 2, ch / 2 + 3); context.scale(factor, 1); context.fillText(text, 0, 0); context.restore();
  });
  const edge = mat(0x15181D);
  const mesh2 = add(parent, new Mesh(new BoxGeometry(width2, height, 0.04), [edge, edge, edge, edge, new MeshBasicMaterial({ map: tex.tex }), edge]));
  mesh2.position.set(x, CY + y, z);
}
/** On a low wall along a room's back (`off` 0.3: between two rooms), standing on its rail; and just in front of a tall
 *  one's front beams. */
const onLow = (radius: Rect) => radius.z0 - 0.3 + 0.1, onTall = (radius: Rect) => radius.z0 - 0.1, onRail = WALL + 0.08 + 0.2;
const mid = (radius: Rect) => (radius.x0 + radius.x1) / 2;
const door = (to: CellarRoom) => DOORS.find(time => time.b === to)!;
later(() => {
  sign({ text: 'RING', x: mid(ARENA), y: 2.85, z: onTall(ARENA), parent: cellar, width: 2.2 });
  sign({ text: 'KITCHEN', x: KITCHEN.x1 - 0.95, y: onRail, z: onLow(KITCHEN) - 0.1 });
  // (the cookware shop's between its doorway and the bowl counter, over the crates of crockery: any further east and it
  // stands in front of the counter's bowls)
  sign({ text: 'COOKWARE', x: 8.45, y: onRail, z: onLow(CRAFT) - 0.1, parent: cellar, width: 1.6 });
  // (the prep hall's stands on the rail of its back wall, the stone one or the plank one after it: the two are as high)
  sign({ text: 'PREP', x: mid(PREP) - 1.5, y: onRail, z: onLow(PREP) - 0.1 });
  sign({ text: 'GROW ROOM', x: mid(GROW), y: 2.85, z: onTall(GROW), parent: parts.grow, width: 2.2 });
  sign({ text: 'OFFICE', x: (door('office').x0 + door('office').x1) / 2, y: FRAME_H + 0.3, z: LANDING.z0 - 0.15, parent: cellar, width: 1.15 });
  // (the Undertow's high on its back wall, over the bar's shelves)
  sign({ text: 'THE UNDERTOW', x: (DEN_BAR.x0 + DEN_BAR.x1) / 2, y: 2.3, z: onLow(DEN) + 0.06, parent: parts.den, width: 1.9 });
  sign({ text: 'LOANS', x: mid(LOANS) + 1.05, y: 2.45, z: onLow(LOANS) + 0.06, parent: parts.den, width: 1.2 });
});

// ---------- lanterns along the walls ----------
function lantern({ parent, x, y, z, red }: { parent: Object3D; x: number; y: number; z: number; red: boolean }) {
  const group = add(parent, new Group()); group.position.set(x, y, z);
  add(group, mesh({ geo: G.sphere, material: red ? LANTERN_RED : LANTERN_PAPER })).scale.set(0.24, 0.31, 0.24);
  for (const scale2 of [-1, 1]) add(group, mesh({ geo: G.cyl, material: 0x1B2430, x: 0, y: scale2 * 0.29, z: 0 })).scale.set(0.13, 0.05, 0.13);
  add(group, mesh({ geo: G.rope, material: 0x1B2430, x: 0, y: 0.6, z: 0 })).scale.y = 0.6;
}
later(() => {
  for (let x = ARENA.x0 + 1.5, i = 0; x <= ARENA.x1 - 1; x += 2.4, i++) lantern({ parent: cellar, x, y: CY + 3.6, z: ARENA.z0 + 0.1, red: i % 2 === 0 });
  for (let z = ARENA.z0 + 1.5, i = 0; z <= ARENA.z1 - 1; z += 2.4, i++) lantern({ parent: cellar, x: ARENA.x0 + 0.1, y: CY + 3.6, z, red: i % 2 === 1 });
});

// ---------- the ring: the back-alley pit ----------
// Mr. Fugu's ring is whatever was to hand at the dock: rice bales stacked two high and roped into a square, packed dirt
// tamped down on top (his name sprayed in a corner, a chalk puffer, the night's tallies), and the ring marked out by an
// old ship's hawser instead of straw, the two white lines they crouch behind chalked across the middle. Pallets make the
// steps east and west, where the wrestlers come up (and where the loser goes off). One green dish lamp hangs on its
// chain over the middle (the cellar's lamp over the ring, lights[0]), its light falling in a cone; a chain on steel pipes
// round its foot keeps the crowd back, open east and west, and a sign leans on it. Salt in a tin bucket and water in
// another, on the corners. (Built with the scenery's own dice: kit.ts.)
/** A point every 1/`n` of the way along a string hung from `a` to `b`, sagging `drop` in the middle. */
const sag = ({ vector, second, drop, count: count2 }: { vector: Vector3; second: Vector3; drop: number; count: number }) => Array.from({ length: count2 + 1 }, (_, i) => {
  const time = i / count2, point = vector.clone().lerp(second, time); point.y -= drop * 4 * time * (1 - time); return point;
});
/** The pallets up to the ring, east and west: each one's middle, out from the ring's edge, and how high its top is. */
export const PIT_STEPS = [{ out: 0.28, top: 0.42 }, { out: 0.74, top: 0.22 }];
/** Where the chain round the ring's foot stands, out from its middle, each side. */
const CORDON = RING_HALF + RING_FOOT + 0.15;
/** The dirt on the ring's top, `PIT_PX` pixels a metre. */
const PIT_PX = 512 / (RING_HALF * 2);
later(() => quietly(() => {
  const group = add(cellar, new Group()); group.position.copy(RING);
  const build = new Build(), thin = new Build();
  const right = RING_TOP;
  // the mound, and the bales round its sides, two rows, bound in rope
  build.add({ geo: rbox({ width: RING_HALF * 2 - 0.2, height: right - 0.02, depth: RING_HALF * 2 - 0.2, radius: 0.04 }), color: 0x4A3826, x: 0, y: (right - 0.02) / 2, z: 0 });
  const BALE_LEN = 2.15, baleGeo = new CylinderGeometry(0.15, 0.15, BALE_LEN, 10), band = new TorusGeometry(0.152, 0.022, 4, 12);
  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2, nx = Math.cos(angle), nz = Math.sin(angle), out = RING_HALF - 0.08;
    // (lying along the side: along z on the east and west, along x on the north and south)
    const alongZ = side % 2 === 0, rot: [number, number, number] = alongZ ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2];
    const bandRot: [number, number, number] = alongZ ? [0, 0, 0] : [0, Math.PI / 2, 0];
    for (const [row, alongs] of [[0, [-2.2, 0, 2.2]], [1, [-1.1, 1.1]]] as const) {
      alongs.forEach((along2, i) => {
        const x = nx * out - nz * along2, z = nz * out + nx * along2, y = 0.15 + row * 0.29;
        build.add({ geo: baleGeo, color: (i + row + side) % 2 ? STRAW : 0xC9AE68, x, y, z, rot });
        for (const factor of [-0.7, 0, 0.7]) build.add({ geo: band, color: 0x6E5530, x: x - nz * factor, y, z: z + nx * factor, rot: bandRot });
      });
    }
  }
  // the hawser: two strands twisted round each other, round the ring
  for (const ph of [0, Math.PI]) {
    const pts = Array.from({ length: 480 }, (_, i) => {
      const angle2 = (i / 480) * Math.PI * 2, tw = angle2 * 90 + ph;
      return compute(Math.cos(angle2) * (RING_R + 0.055 * Math.cos(tw)), right + 0.07 + 0.055 * Math.sin(tw), Math.sin(angle2) * (RING_R + 0.055 * Math.cos(tw)));
    });
    build.add({ geo: new TubeGeometry(new CatmullRomCurve3(pts, true), 720, 0.07, 6, true), color: ph ? 0x9C8050 : 0xB79A62, x: 0, y: 0, z: 0 });
  }
  // the chalk lines they crouch behind
  for (const scale2 of [-1, 1]) thin.add({ geo: rbox({ width: 0.08, height: 0.012, depth: 0.7, radius: 0.004 }), color: 0xEDE6D8, x: scale2 * 0.42, y: right + 0.008, z: 0 });
  // the pallets up to it, east and west: slats on bearers
  for (const scale3 of [-1, 1]) for (const { out, top } of PIT_STEPS) {
    const x = scale3 * (RING_HALF + out);
    build.add({ geo: rbox({ width: 0.42, height: top - 0.05, depth: 1.25, radius: 0.02 }), color: 0x6A4E32, x, y: (top - 0.05) / 2, z: 0 });
    for (let j = 0; j < 5; j++) build.add({ geo: rbox({ width: 0.44, height: 0.04, depth: 0.2, radius: 0.01 }), color: j % 2 ? 0x9A7A52 : 0xA88760, x, y: top - 0.02, z: -0.6 + j * 0.3 });
  }
  // salt in a tin bucket, water in another, on the corners: each under a rolled rim, filled to just under it (the salt
  // heaped), the tops a little over the bucket's own so the two never flicker
  const color2 = RING_HALF - 0.55, lip = new TorusGeometry(1, 0.1, 5, 16);
  build.add({ geo: tube({ top: 0.2, bottom: 0.17, height: 0.32, sides: 12 }), color: 0x8A9096, x: color2, y: right + 0.16, z: -color2 });
  thin.add({ geo: lip, color: 0x9AA0A6, x: color2, y: right + 0.32, z: -color2, rot: [Math.PI / 2, 0, 0], scale: 0.2 });
  thin.add({ geo: tube({ top: 0.185, bottom: 0.185, height: 0.02, sides: 12 }), color: 0xF4F1EA, x: color2, y: right + 0.322, z: -color2 });
  thin.add({ geo: K.dome, color: 0xF4F1EA, x: color2, y: right + 0.33, z: -color2, rot: null, scale: [0.15, 0.05, 0.15] });
  build.add({ geo: tube({ top: 0.21, bottom: 0.18, height: 0.3, sides: 12 }), color: 0x8A9096, x: -color2, y: right + 0.15, z: color2 });
  thin.add({ geo: lip, color: 0x9AA0A6, x: -color2, y: right + 0.3, z: color2, rot: [Math.PI / 2, 0, 0], scale: 0.21 });
  thin.add({ geo: tube({ top: 0.195, bottom: 0.195, height: 0.02, sides: 12 }), color: 0x3C6E8F, x: -color2, y: right + 0.302, z: color2 });
  build.add({ geo: tube({ top: 0.015, bottom: 0.015, height: 0.5, sides: 5 }), color: WOOD, x: -color2 + 0.1, y: right + 0.4, z: color2, rot: [0, 0, 0.5] });
  // the chain round its foot, on steel pipes, open east and west for the wrestlers
  const height = CORDON, posts: [number, number][] = [[-height, -1], [-height, -height], [0, -height], [height, -height], [height, -1], [height, 1], [height, height], [0, height], [-height, height], [-height, 1]];
  for (const [x, z] of posts) {
    build.add({ geo: tube({ top: 0.045, bottom: 0.045, height: 1, sides: 8 }), color: 0x6A6E72, x, y: 0.5, z });
    build.add({ geo: K.ball, color: 0x6A6E72, x, y: 1.0, z, rot: null, scale: 0.06 });
  }
  for (let i = 0; i < posts.length; i++) {
    const [x0, z0] = posts[i], [x1, z1] = posts[(i + 1) % posts.length];
    if (x0 === x1 && Math.abs(x0) === height && Math.abs(z0) === 1 && Math.abs(z1) === 1) continue; // (the gaps)
    const pts = Array.from({ length: 11 }, (_, factor) => { const time = factor / 10; return compute(x0 + (x1 - x0) * time, 0.95 - 0.25 * 4 * time * (1 - time), z0 + (z1 - z0) * time); });
    thin.add({ geo: new TubeGeometry(new CatmullRomCurve3(pts), 16, 0.022, 4), color: 0x9AA0A6, x: 0, y: 0, z: 0 });
  }
  // the dish lamp, on its chain, over the middle
  build.add({ geo: new ConeGeometry(0.75, 0.45, 24, 1, true), color: 0x3D5A45, x: 0, y: 5.75, z: 0 });
  build.add({ geo: tube({ top: 0.02, bottom: 0.02, height: 3.4, sides: 5 }), color: 0x555555, x: 0, y: 7.6, z: 0 });
  add(group, build.mesh({ cast: true })); add(group, thin.mesh({ cast: false }));
  add(group, mesh({ geo: G.sphere, material: LANTERN_PAPER, x: 0, y: 5.57, z: 0 })).scale.setScalar(0.16);
  // (the dish's inside, dark, so it reads as a dish from below the rim)
  add(group, mesh({ geo: new ConeGeometry(0.74, 0.44, 24, 1, true), material: new MeshLambertMaterial({ color: 0x24302A, side: BackSide }), x: 0, y: 5.75, z: 0 }));
  const beam = add(group, mesh({ geo: new ConeGeometry(3.3, 5.5, 32, 1, true), material: new MeshBasicMaterial({ color: 0xFFE2A0, transparent: true, opacity: 0.045, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }) }));
  beam.position.y = 5.55 - 2.75; beam.renderOrder = 2;
  // the dirt on top: Mr. Fugu's name sprayed in a corner, a chalk puffer in another, the tallies, scuffs and stones
  const dirt = canvasTex(512, 512, (cx, width2, height2) => {
    cx.fillStyle = '#7A5A3E'; cx.fillRect(0, 0, width2, height2);
    const radius = RING_R * PIT_PX, ring = cx.createRadialGradient(width2 / 2, height2 / 2, radius * 0.5, width2 / 2, height2 / 2, radius);
    ring.addColorStop(0, 'rgba(160,125,90,.25)'); ring.addColorStop(1, 'rgba(160,125,90,0)');
    cx.fillStyle = ring; cx.fillRect(0, 0, width2, height2);
    const rnd = (i: number) => { const x = Math.sin(i * 12.9898 + 0.7) * 43758.5453; return x - Math.floor(x); };
    cx.fillStyle = 'rgba(30,18,8,.25)';
    for (let i = 0; i < 60; i++) { cx.beginPath(); cx.ellipse(rnd(i * 3) * width2, rnd(i * 7) * height2, 6 + rnd(i) * 14, 4 + rnd(i + 1) * 8, rnd(i + 2) * 3, 0, Math.PI * 2); cx.fill(); }
    for (let i = 0; i < 1600; i++) { cx.fillStyle = i % 3 ? 'rgba(40,25,12,.18)' : 'rgba(220,190,150,.16)'; cx.fillRect(rnd(i + 0.5) * width2, rnd(i + 0.25) * height2, 2, 2); }
    cx.save(); cx.translate(width2 * 0.84, height2 * 0.84); cx.rotate(-0.5); cx.fillStyle = 'rgba(200,40,30,.75)'; cx.font = `800 46px ${MINCHO}`; cx.textAlign = 'center'; cx.fillText('河豚', 0, 0); cx.restore();
    cx.strokeStyle = 'rgba(240,235,225,.65)'; cx.lineWidth = 4; cx.beginPath(); cx.arc(width2 * 0.16, height2 * 0.16, 22, 0, Math.PI * 2); cx.stroke();
    for (let i = 0; i < 8; i++) { const angle2 = (i / 8) * Math.PI * 2; cx.beginPath(); cx.moveTo(width2 * 0.16 + Math.cos(angle2) * 22, height2 * 0.16 + Math.sin(angle2) * 22); cx.lineTo(width2 * 0.16 + Math.cos(angle2) * 31, height2 * 0.16 + Math.sin(angle2) * 31); cx.stroke(); }
    cx.strokeStyle = 'rgba(240,235,225,.5)'; cx.lineWidth = 3;
    for (let i = 0; i < 9; i++) { const x = width2 * 0.72 + (i % 5) * 9, y = height2 * 0.12 + Math.floor(i / 5) * 30; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + (i % 5 === 4 ? -36 : 0), y + 22); cx.stroke(); }
  });
  const top = add(group, new Mesh(new PlaneGeometry(RING_HALF * 2 - 0.24, RING_HALF * 2 - 0.24), new MeshLambertMaterial({ map: dirt.tex })));
  top.rotation.x = -Math.PI / 2; top.position.y = right + 0.002; top.receiveShadow = true;
  // a sign leaning on the chain, south, for the crowd
  const sign = canvasTex(256, 96, (cx, width2, height2) => {
    cx.fillStyle = '#B79363'; cx.fillRect(0, 0, width2, height2);
    cx.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < height2; y += 24) cx.fillRect(0, y, width2, 2);
    cx.fillStyle = '#B5281E'; cx.font = `800 40px ${FONT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('NO REFUNDS', width2 / 2, height2 / 2 + 4);
  });
  const board = add(group, new Mesh(new PlaneGeometry(1.3, 0.5), new MeshLambertMaterial({ map: sign.tex, side: DoubleSide })));
  board.position.set(1.6, 0.62, CORDON + 0.06); board.rotation.x = -0.25;
}));

// ---------- the stands: crates and planks, in tiers, with a straw mat along each ----------
/** A seat in the stands: where a fan sits (on the plank), which way they face, and which part it's in (swarm.ts). */
export interface Place { pos: Vector3; h: number; part: 'base' | 'bleachers' | 'tier' | 'vip' }
export const places: Place[] = [];
/** A stand's tiers: three when it's all built, the highest at the back wall, stepping down towards the ring. */
const TIERS = 3;
/** The seats: a long straw goza mat bound in black along each tier, as the crowds sat on in the timber huts of Edo
 *  sumo. */
const GOZA = 0xC8B47A, GOZA_EDGE = 0x24242A;
/** The same number for the same board, between 0 and 1 (not the luck). */
const seatHash = (i: number) => { const x = Math.sin(i * 12.9898 + 0.31) * 43758.5453; return x - Math.floor(x); };
/** A tier's top, `len` long along `along` at (cx, top, cz), `out` towards the ring: three boards, and a goza mat along
 *  them with a seat every `gap` from `first`. */
function benchTop({ object, along, cx, top, cz, len, out, first, gap, factor }: { object: Object3D; along: 'x' | 'z'; cx: number; top: number; cz: number; len: number; out: number; first: number; gap: number; factor: number }) {
  const ax = along === 'x', at = (progress: number, value: number): [number, number] => (ax ? [cx + progress, cz + value * out] : [cx + value * out, cz + progress]);
  for (let j = 0; j < 3; j++) {
    const [x, z] = at(0, -0.28 + j * 0.28);
    box({ parent: object, color: shade(WOOD, 0.88 + seatHash(factor + j) * 0.2), x, y: top + 0.01, z, sx: ax ? len : 0.27, sy: 0.02, sz: ax ? 0.27 : len, cast: false });
  }
  const [x, z] = at(0, 0);
  box({ parent: object, color: GOZA, x, y: top + 0.024, z, sx: ax ? len - 0.1 : 0.5, sy: 0.012, sz: ax ? 0.5 : len - 0.1, cast: false });
  for (const scale2 of [-1, 1]) { const [ex, ez] = at(0, scale2 * 0.245); box({ parent: object, color: GOZA_EDGE, x: ex, y: top + 0.026, z: ez, sx: ax ? len - 0.1 : 0.03, sy: 0.012, sz: ax ? 0.03 : len - 0.1, cast: false }); }
  // (the mat's weave, a faint line between seats)
  for (let progress = first + gap / 2; progress < len / 2 - 0.1; progress += gap) { const [wx, wz] = at(progress, 0); box({ parent: object, color: shade(GOZA, 0.86), x: wx, y: top + 0.031, z: wz, sx: ax ? 0.012 : 0.46, sy: 0.004, sz: ax ? 0.46 : 0.012, cast: false }); }
}
/** Builds `tiers` of a stand along one wall, from tier `from` (counted out from the wall), into `g`, with a seat
 *  every `gap` along each; or with no `g`, lays out the places only (they're there from the start, built or not). */
function stand({ group, part, along, a0, a1, wall, out, from, tiers, gap }: { group: Group | null; part: Place['part']; along: 'x' | 'z'; a0: number; a1: number; wall: number; out: number; from: number; tiers: number; gap: number }) {
  for (let i = from; i < from + tiers; i++) {
    const height = 0.3 + (TIERS - 1 - i) * 0.42, at = wall + out * (0.45 + i * 0.85), len = Math.abs(a1 - a0), mid = (a0 + a1) / 2;
    const [cx, cz] = along === 'x' ? [mid, at] : [at, mid];
    if (group) {
      box({ parent: group, color: i % 2 ? 0x6E4A33 : 0x7A5238, x: cx, y: CY + height / 2, z: cz, sx: along === 'x' ? len : 0.85, sy: height, sz: along === 'x' ? 0.85 : len });
      // the boards nailed over the crates: a seam along the top, and one along the face towards the ring
      box({ parent: group, color: WOOD_DARK, x: cx, y: CY + height + 0.002, z: cz, sx: along === 'x' ? len : 0.02, sy: 0.004, sz: along === 'x' ? 0.02 : len, cast: false });
      const [fx, fz] = along === 'x' ? [cx, cz + out * 0.426] : [cx + out * 0.426, cz];
      box({ parent: group, color: WOOD_DARK, x: fx, y: CY + height * 0.55, z: fz, sx: along === 'x' ? len : 0.02, sy: 0.02, sz: along === 'x' ? 0.02 : len, cast: false });
      benchTop({ object: group, along, cx, top: CY + height, cz, len, out, first: -len / 2 + 0.4, gap, factor: i * 7 + (along === 'x' ? 0 : 50) });
      // the crates' slats, on the face towards the ring
      for (let index2 = -len / 2 + 0.6; index2 < len / 2; index2 += 2.1) {
        const [bx, bz] = along === 'x' ? [cx + index2, cz + out * 0.43] : [cx + out * 0.43, cz + index2];
        box({ parent: group, color: WOOD_DARK, x: bx, y: CY + height / 2, z: bz, sx: along === 'x' ? 0.6 : 0.02, sy: height - 0.02, sz: along === 'x' ? 0.02 : 0.6, cast: false });
      }
    }
    const face = along === 'x' ? (out > 0 ? 0 : Math.PI) : (out > 0 ? Math.PI / 2 : -Math.PI / 2);
    for (let index3 = -len / 2 + 0.4, index4 = 0; index3 < len / 2 - 0.2; index3 += gap, index4++) {
      const [px, pz] = along === 'x' ? [cx + index3, cz] : [cx, cz + index3];
      if (!group) places.push({ pos: compute(px, CY + height, pz), h: face, part });

    }
  }
}
// the back stands (the two back tiers to start, the lowest, front one with the upper tier), and the west stands (the
// bleachers)
const BACK = { a0: RING.x - 5.6, a1: RING.x + 5.6, wall: ARENA.z0 + 0.1 };
const WEST = { a0: RING.z - 3.7, a1: RING.z + 3.7, wall: ARENA.x0 + 0.1 };
/** The stands' places (with no `base`), or the stands themselves: the back ones into `base`, the rest into the venue's
 *  parts. */
const seating = (base: Group | null) => {
  stand({ group: base, part: 'base', along: 'x', a0: BACK.a0, a1: BACK.a1, wall: BACK.wall, out: 1, from: 0, tiers: 2, gap: 0.62 });
  stand({ group: base && parts.bleachers, part: 'bleachers', along: 'z', a0: WEST.a0, a1: WEST.a1, wall: WEST.wall, out: 1, from: 0, tiers: 2, gap: 0.62 });
  stand({ group: base && parts.tier, part: 'tier', along: 'x', a0: BACK.a0, a1: BACK.a1, wall: BACK.wall, out: 1, from: 2, tiers: 1, gap: 0.62 });
  stand({ group: base && parts.tier, part: 'tier', along: 'z', a0: WEST.a0, a1: WEST.a1, wall: WEST.wall, out: 1, from: 2, tiers: 1, gap: 0.62 });
};
seating(null);
later(() => seating(add(cellar, new Group())));
// the VIP boxes: box seats (masu-seki) right by the ring, on its south side: a low platform hung with a stained canvas,
// split by rails into a box for each pair, a straw mat for each seat, and a bottle and two cups in every other box
const VIP_Z = RING.z + RING_HALF + RING_FOOT + 0.7;
later(() => {
  const height = 0.4, width2 = 7.2;
  box({ parent: parts.vip, color: WOOD_DARK, x: RING.x, y: CY + height / 2, z: VIP_Z, sx: width2, sy: height, sz: 0.9 });
  box({ parent: parts.vip, color: WOOD, x: RING.x, y: CY + height + 0.01, z: VIP_Z, sx: width2 - 0.04, sy: 0.02, sz: 0.86, cast: false });
  box({ parent: parts.vip, color: 0x5E5443, x: RING.x, y: CY + height * 0.55, z: VIP_Z + 0.455, sx: width2 - 0.1, sy: height * 0.6, sz: 0.02, cast: false });
  for (const scale2 of [-1, 1]) box({ parent: parts.vip, color: WOOD_DARK, x: RING.x, y: CY + height + 0.07, z: VIP_Z + scale2 * 0.42, sx: width2, sy: 0.14, sz: 0.06 });
  for (let j = 0; j <= 4; j++) box({ parent: parts.vip, color: WOOD_DARK, x: RING.x - width2 / 2 + j * 1.8, y: CY + height + 0.07, z: VIP_Z, sx: 0.06, sy: 0.14, sz: 0.9 });
  for (let j = 0; j < 4; j += 2) {
    const x = RING.x - 2.7 + j * 1.8;
    add(parts.vip, mesh({ geo: G.cyl, material: 0x3E2A1C, x, y: CY + height + 0.12, z: VIP_Z - 0.25 })).scale.set(0.06, 0.22, 0.06);
    for (const scale3 of [-1, 1]) add(parts.vip, mesh({ geo: G.cyl, material: 0x9A8A70, x: x + scale3 * 0.14, y: CY + height + 0.04, z: VIP_Z - 0.25 })).scale.set(0.035, 0.05, 0.035);
  }
});
for (let i = 0; i < 8; i++) places.push({ pos: compute(RING.x - 3.15 + i * 0.9, CY + 0.25, VIP_Z - 0.05), h: Math.PI, part: 'vip' });
later(() => {
  for (let i = 0; i < 8; i++) {
    box({ parent: parts.vip, color: GOZA, x: RING.x - 3.15 + i * 0.9, y: CY + 0.415, z: VIP_Z + 0.05, sx: 0.6, sy: 0.012, sz: 0.6, cast: false });
    for (const scale2 of [-1, 1]) box({ parent: parts.vip, color: GOZA_EDGE, x: RING.x - 3.15 + i * 0.9 + scale2 * 0.29, y: CY + 0.417, z: VIP_Z + 0.05, sx: 0.03, sy: 0.012, sz: 0.6, cast: false });
  }
});
/** Keeps a spectator's place hidden until it's built. */
export const placeBuilt = (place: Place) => place.part === 'base' || parts[place.part].visible;

// ---------- the arena: the soup square, the gong (out on the floor) and the cashier's window ----------
// The soup square, after the street-food counters of Pompeii: two counters of plastered clay at right angles, closing
// in the arena's corner by the hearth room's doorway (the walls are its other two sides), where the player stands to
// serve (like the sushi chefs inside their belt upstairs). Their tops are pale hinoki planks, two staggered rows of
// places on them, one for each bowl (ringKitchen.ts sets the bowls out); their sides painted
// like a temple fair's poster, inside and out, ochre panels framed in Pompeian red over a black dado: a wrestler in his
// stance, Mr. Fugu as a puffer in his shades, a steaming bowl. Boards on the floor inside; a bamboo pole at each
// corner, the ring's lanterns strung round three sides (none across the front, the camera's), and the square's name
// board over the back. At the west counter's south end, by the wall, a flap: a stretch of counter whose top lifts on a
// hinge, and the half-door under it swings back against the wall, when the player walks right up to it (updBarFlap).
/** A painting on a counter's side, `w` by `h` pixels: a panel for each of `panels`, side by side. */
type Panel = (options: { context: CanvasRenderingContext2D; x: number; y: number; width: number; height: number }) => void;
function fresco(width2: number, height: number, panels: Panel[]) {
  return canvasTex(width2, height, context => {
    context.fillStyle = '#9E2F22'; context.fillRect(0, 0, width2, height);
    context.fillStyle = '#1E1612'; context.fillRect(0, height * 0.82, width2, height * 0.18);
    context.fillStyle = '#E9D9B8'; context.fillRect(0, 0, width2, height * 0.07);
    context.fillStyle = '#C9A23A'; context.fillRect(0, height * 0.07, width2, 4); context.fillRect(0, height * 0.82 - 4, width2, 4);
    const count2 = panels.length, gap = width2 * 0.025, pw = (width2 - gap * (count2 + 1)) / count2, py = height * 0.11, ph = height * 0.69;
    panels.forEach((draw, i) => {
      const x = gap + i * (pw + gap);
      context.fillStyle = '#D9A441'; context.fillRect(x, py, pw, ph);
      context.strokeStyle = '#1E1612'; context.lineWidth = 4; context.strokeRect(x + 5, py + 5, pw - 10, ph - 10);
      // (each figure with a dark edge on its lower side, so it reads from the camera)
      context.save(); context.beginPath(); context.rect(x + 7, py + 7, pw - 14, ph - 14); context.clip();
      context.shadowColor = '#1E1612'; context.shadowOffsetX = 4; context.shadowOffsetY = 4;
      draw({ context, x, y: py, width: pw, height: ph });
      context.restore();
    });
    // chips and scuffs in the plaster
    for (let i = 0; i < 70; i++) {
      const sine = Math.sin(i * 12.9898) * 43758.5453, second = Math.sin(i * 78.233) * 43758.5453;
      context.fillStyle = i % 2 ? 'rgba(255,240,220,.12)' : 'rgba(0,0,0,.12)'; context.fillRect((sine - Math.floor(sine)) * width2, (second - Math.floor(second)) * height, 3, 2);
    }
  });
}
/** A wrestler squatting in his stance, hands on his knees. */
const rikishi: Panel = ({ context, x, y, width: width2, height }) => {
  const cx = x + width2 / 2, cy = y + height * 0.5, radius = height * 0.25, SKIN = '#E8B48A';
  context.fillStyle = SKIN; context.beginPath(); context.ellipse(cx, cy, radius * 1.05, radius, 0, 0, Math.PI * 2); context.fill();
  context.beginPath(); context.arc(cx, cy - radius * 1.05, radius * 0.42, 0, Math.PI * 2); context.fill();
  context.fillStyle = '#1E1612'; context.beginPath(); context.ellipse(cx, cy - radius * 1.5, radius * 0.16, radius * 0.1, 0, 0, Math.PI * 2); context.fill();
  context.fillRect(cx - radius * 0.15, cy - radius * 1.1, radius * 0.08, radius * 0.05); context.fillRect(cx + radius * 0.07, cy - radius * 1.1, radius * 0.08, radius * 0.05);
  context.fillStyle = '#2B3A67'; context.fillRect(cx - radius, cy + radius * 0.35, radius * 2, radius * 0.32);
  context.strokeStyle = SKIN; context.lineCap = 'round'; context.lineWidth = radius * 0.36;
  for (const scale2 of [-1, 1]) {
    context.beginPath(); context.moveTo(cx + scale2 * radius * 0.7, cy + radius * 0.7); context.lineTo(cx + scale2 * radius * 1.4, cy + radius * 0.95); context.lineTo(cx + scale2 * radius * 1.5, cy + radius * 1.35); context.stroke();
    context.beginPath(); context.moveTo(cx + scale2 * radius * 0.9, cy - radius * 0.4); context.lineTo(cx + scale2 * radius * 1.45, cy + radius * 0.25); context.stroke();
  }
};
/** Mr. Fugu as a puffer: spines out, in his shades and gold chain, grinning. */
const puffer: Panel = ({ context, x, y, width: width2, height }) => {
  const cx = x + width2 * 0.48, cy = y + height * 0.52, radius = height * 0.3, SKIN = '#F2D27A';
  context.fillStyle = SKIN;
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    context.beginPath(); context.moveTo(cx + Math.cos(angle) * radius * 0.9, cy + Math.sin(angle) * radius * 0.9);
    context.lineTo(cx + Math.cos(angle + 0.12) * radius * 1.3, cy + Math.sin(angle + 0.12) * radius * 1.3); context.lineTo(cx + Math.cos(angle + 0.3) * radius * 0.9, cy + Math.sin(angle + 0.3) * radius * 0.9); context.fill();
  }
  context.beginPath(); context.arc(cx, cy, radius, 0, Math.PI * 2); context.fill();
  context.fillStyle = '#F4ECD8'; context.beginPath(); context.ellipse(cx, cy + radius * 0.35, radius * 0.75, radius * 0.5, 0, 0, Math.PI); context.fill();
  context.fillStyle = SKIN; context.beginPath(); context.moveTo(cx + radius * 0.95, cy); context.lineTo(cx + radius * 1.55, cy - radius * 0.45); context.lineTo(cx + radius * 1.55, cy + radius * 0.45); context.fill();
  context.fillStyle = '#1E1612'; context.fillRect(cx - radius * 0.75, cy - radius * 0.35, radius * 0.6, radius * 0.22); context.fillRect(cx - radius * 0.2, cy - radius * 0.32, radius * 0.1, radius * 0.06);
  context.strokeStyle = '#1E1612'; context.lineWidth = 3; context.beginPath(); context.arc(cx - radius * 0.55, cy + radius * 0.15, radius * 0.18, 0.2, 2.6); context.stroke();
  context.fillStyle = '#C9A23A'; context.beginPath(); context.arc(cx - radius * 0.3, cy + radius * 0.62, radius * 0.12, 0, Math.PI * 2); context.fill();
};
/** A bowl of chanko, steaming, its name under it. */
const steaming: Panel = ({ context, x, y, width: width2, height }) => {
  const cx = x + width2 / 2, cy = y + height * 0.62, radius = height * 0.3;
  context.strokeStyle = 'rgba(80,60,50,.55)'; context.lineWidth = 5; context.lineCap = 'round';
  for (const dx of [-0.4, 0, 0.4]) {
    context.beginPath(); context.moveTo(cx + dx * radius, cy - radius * 0.55);
    context.bezierCurveTo(cx + dx * radius - 14, cy - radius * 0.9, cx + dx * radius + 14, cy - radius * 1.1, cx + dx * radius, cy - radius * 1.5); context.stroke();
  }
  context.fillStyle = '#C98A3E'; context.beginPath(); context.ellipse(cx, cy - radius * 0.3, radius * 1.15, radius * 0.28, 0, 0, Math.PI * 2); context.fill();
  context.fillStyle = '#A8322D'; context.beginPath(); context.moveTo(cx - radius * 1.2, cy - radius * 0.3); context.quadraticCurveTo(cx, cy + radius * 1.2, cx + radius * 1.2, cy - radius * 0.3); context.fill();
  context.fillStyle = '#6FAF4F'; context.fillRect(cx - radius * 0.5, cy - radius * 0.42, radius * 0.3, radius * 0.14);
  context.fillStyle = '#F4F1EA'; context.fillRect(cx + radius * 0.15, cy - radius * 0.45, radius * 0.25, radius * 0.2);
  context.fillStyle = '#1E1612'; context.font = `800 ${Math.round(height * 0.16)}px ${MINCHO}`; context.textAlign = 'center'; context.fillText('ちゃんこ', cx, y + height * 0.95);
};
/** A counter's top, `w` by `d` metres: pale hinoki planks along its length (along x, or z if `alongZ`), each a
 *  slightly different tone, with fine grain and thin dark seams, drawn at the same pixels a metre whatever its shape (so
 *  the planks are as wide on every counter). */
const TOP_PX = 256, PLANK = 0.13;
function woodTop({ width: width2, distance2, alongZ }: { width: number; distance2: number; alongZ: boolean }) {
  return canvasTex(Math.round(TOP_PX * width2), Math.round(TOP_PX * distance2), (context, cw, ch) => {
    // (drawn as if along x; turned for a counter along z)
    const loser = alongZ ? ch : cw, start = alongZ ? cw : ch, count2 = Math.ceil(start / (PLANK * TOP_PX)), pw = start / count2;
    const plank = ({ x, y, len, wid }: { x: number; y: number; len: number; wid: number }) => alongZ ? context.fillRect(y, x, wid, len) : context.fillRect(x, y, len, wid);
    const tones = ['#E2CDA6', '#DCC59C', '#E6D2AE', '#D8C096'];
    for (let i = 0; i < count2; i++) {
      context.fillStyle = tones[i % tones.length]; plank({ x: 0, y: i * pw, len: loser, wid: pw });
      // fine grain: long faint streaks along the plank
      for (let index2 = 0; index2 < 9; index2++) {
        const sine = Math.sin((i * 9 + index2) * 12.9898) * 43758.5453, item = sine - Math.floor(sine);
        context.fillStyle = index2 % 3 ? 'rgba(150,110,60,.10)' : 'rgba(255,245,225,.18)';
        plank({ x: 0, y: i * pw + 3 + item * (pw - 6), len: loser, wid: 1.5 });
      }
      // the seam between planks
      context.fillStyle = 'rgba(90,60,30,.45)'; plank({ x: 0, y: i * pw, len: loser, wid: 1.5 });
    }
  });
}
later(() => {
  const { x0, x1, z0, z1, d, top: TOP } = BAR, group = add(cellar, new Group()), plaster = mat(0xD9C3A0), rim = mat(0xC9A97A);
  const painted = (panels: Panel[], len: number) => new MeshLambertMaterial({ map: fresco(Math.round(330 * len), 300, panels).tex });
  /** A counter from (ax0, az0) to (ax1, az1), its sides' materials (+x, -x, +z, -z). */
  const counter = ({ ax0, ax1, az0, az1, sides }: { ax0: number; ax1: number; az0: number; az1: number; sides: Material[] }) => {
    const width2 = ax1 - ax0, dd = az1 - az0, cx = (ax0 + ax1) / 2, cz = (az0 + az1) / 2;
    const body = add(group, new Mesh(new BoxGeometry(width2, TOP - 0.06, dd), [sides[0], sides[1], plaster, plaster, sides[2], sides[3]]));
    body.position.set(cx, CY + (TOP - 0.06) / 2, cz); body.castShadow = true; body.receiveShadow = true;
    // (its top a little bigger all round)
    const tw = width2 + 0.08, td = dd + 0.08;
    const slab = add(group, new Mesh(new BoxGeometry(tw, 0.07, td), [rim, rim, new MeshLambertMaterial({ map: woodTop({ width: tw, distance2: td, alongZ: dd > width2 }).tex }), rim, rim, rim]));
    slab.position.set(cx, CY + TOP - 0.03, cz); slab.castShadow = true; slab.receiveShadow = true;
    box({ parent: group, color: 0x1E1612, x: cx, y: CY + 0.04, z: cz, sx: width2 + 0.04, sy: 0.08, sz: dd + 0.04 });
  };
  const front: Panel[] = [rikishi, puffer, steaming];
  // the north counter, from the corner to the hearth room's wall, and the west one, from it to the flap (each painted
  // inside, where the camera looks, and out, where the fans stand)
  const west = FLAP.z0 - z0 - d;
  counter({ ax0: x0, ax1: x1, az0: z0, az1: z0 + d, sides: [plaster, painted([steaming], d), painted(front, x1 - x0), painted(front, x1 - x0)] });
  counter({ ax0: x0, ax1: x0 + d, az0: z0 + d, az1: FLAP.z0, sides: [painted([puffer, rikishi, steaming], west), painted([steaming, puffer, rikishi], west), plaster, plaster] });
  // the flap, on to the wall: its top a lid hinged where it meets the counter, lifting from the wall end; under it, on
  // the arena's side, a painted half-door hinged at the wall, swinging out flat against it (the square's side open
  // under the lid, as behind any bar)
  {
    const loser = z1 - FLAP.z0, height = TOP - 0.1, lid = add(group, new Group());
    lid.position.set(x0 + d / 2, CY + TOP - 0.065, FLAP.z0);
    const tw = d + 0.08, slab = add(lid, new Mesh(new BoxGeometry(tw, 0.07, loser - 0.02), [rim, rim, new MeshLambertMaterial({ map: woodTop({ width: tw, distance2: loser, alongZ: true }).tex }), rim, rim, rim]));
    slab.position.set(0, 0.035, loser / 2 + 0.01); slab.castShadow = true;
    // (two iron straps over its hinge, and a ring to lift it by at its far end)
    for (const scale2 of [-1, 1]) box({ parent: lid, color: 0x2E2E33, x: scale2 * d * 0.3, y: 0.072, z: 0.09, sx: 0.05, sy: 0.01, sz: 0.16, cast: false });
    add(lid, mesh({ geo: new TorusGeometry(0.045, 0.01, 4, 12), material: 0x2E2E33, x: 0, y: 0.075, z: loser - 0.12 })).rotation.x = Math.PI / 2;
    flap.lid = lid;
    const door = add(group, new Group()); door.position.set(x0 + 0.025, CY, z1 - 0.03);
    const face = new MeshLambertMaterial({ map: fresco(Math.round(330 * loser), 300, [steaming]).tex });
    const panel = add(door, new Mesh(new BoxGeometry(0.04, height, loser - 0.06), [plaster, face, plaster, plaster, plaster, plaster]));
    panel.position.set(0, height / 2 + 0.02, -(loser - 0.06) / 2); panel.castShadow = true;
    // (its iron hinges, at the wall end)
    for (const y of [0.18, height - 0.15]) box({ parent: door, color: 0x2E2E33, x: 0, y, z: -0.04, sx: 0.05, sy: 0.05, sz: 0.08, cast: false });
    flap.door = door;
    moving.push(lid, door);
  }
  // boards on the floor inside, out to the walls
  const fz0 = z0 + d + 0.02, fz1 = ARENA.z1 + 0.06;
  for (let i = 0, x = x0 + d + 0.02; x < ARENA.x1 + 0.2; x += 0.24, i++) {
    // (thin, and under the drop-off's marker on them: ringKitchen.ts lays it at 0.012)
    box({ parent: group, color: i % 2 ? 0x7A5638 : 0x6E4C30, x: Math.min(x + 0.11, ARENA.x1 + 0.09), y: CY + 0.004, z: (fz0 + fz1) / 2, sx: 0.22, sy: 0.004, sz: fz1 - fz0, cast: false }).receiveShadow = true;
  }
  // a bamboo pole at each corner, in lengths with a knot at each joint (the south two against the south wall) (all of
  // it, to the name board, in barFrame: Pricier bowls swaps it for a look of its own, cellarLooks.ts)
  const POLE = 2.7, SEG = POLE / 3, vector = [compute(x0 + 0.08, 0, z0 + 0.08), compute(x1 - 0.14, 0, z0 + 0.08), compute(x1 - 0.14, 0, z1 - 0.12), compute(x0 + 0.08, 0, z1 - 0.12)];
  const group2 = add(group, barFrame);
  for (const point of vector) {
    for (let index2 = 0; index2 < 3; index2++) {
      add(group2, mesh({ geo: G.cyl, material: index2 % 2 ? 0x8FA552 : 0x7E9446, x: point.x, y: CY + (index2 + 0.5) * SEG, z: point.z, cast: true })).scale.set(0.06, SEG, 0.06);
      add(group2, mesh({ geo: G.cyl, material: 0x5E6E30, x: point.x, y: CY + (index2 + 1) * SEG, z: point.z })).scale.set(0.072, 0.04, 0.072);
    }
  }
  // the lanterns strung between them round the back three sides, red and paper by turns, and a crossbar along the back
  const tops = vector.map(vector2 => compute(vector2.x, CY + POLE - 0.1, vector2.z)), lit: Record<'red' | 'paper', BufferGeometry[]> = { red: [], paper: [] };
  for (const [i, j] of [[3, 0], [0, 1], [1, 2]]) {
    const along = sag({ vector: tops[i], second: tops[j], drop: 0.3, count: 10 });
    add(group2, mesh({ geo: new TubeGeometry(new CatmullRomCurve3(along), 20, 0.012, 4), material: 0x1A1614 }));
    for (let index3 = 2; index3 < 10; index3 += 2) {
      const vector2 = along[index3], ball = copyGeo(G.sphere);
      ball.scale(0.14, 0.18, 0.14); ball.translate(vector2.x, vector2.y - 0.22, vector2.z);
      lit[(index3 / 2 + i) % 2 ? 'red' : 'paper'].push(ball);
      for (const scale3 of [-1, 1]) add(group2, mesh({ geo: G.cyl, material: 0x1B2430, x: vector2.x, y: vector2.y - 0.22 + scale3 * 0.175, z: vector2.z })).scale.set(0.07, 0.03, 0.07);
    }
  }
  add(group2, new Mesh(mergeGeometries(lit.red)!, LANTERN_RED));
  add(group2, new Mesh(mergeGeometries(lit.paper)!, LANTERN_PAPER));
  lit.red.concat(lit.paper).forEach(second => second.dispose());
  const bar = add(group2, mesh({ geo: G.cyl, material: 0x7E9446, x: (x0 + x1) / 2, y: CY + POLE - 0.04, z: z0 + 0.08 }));
  bar.scale.set(0.05, x1 - x0 - 0.1, 0.05); bar.rotation.z = Math.PI / 2;
  // its name board, standing on the crossbar, facing the room
  const name = canvasTex(256, 96, (context, width2, height2) => {
    context.fillStyle = '#9E2F22'; context.fillRect(0, 0, width2, height2);
    context.fillStyle = 'rgba(80,50,20,.15)'; for (let i = 0; i < 6; i++) context.fillRect(0, (i + 0.5) * height2 / 6, width2, 2);
    context.fillStyle = '#F7EFE0'; context.font = `800 ${Math.round(height2 * 0.55)}px ${MINCHO}`; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText('ちゃんこ', width2 / 2, height2 / 2 + 2);
  });
  const edge = mat(WOOD_DARK);
  add(group2, new Mesh(new BoxGeometry(1.1, 0.41, 0.04), [edge, edge, edge, edge, new MeshBasicMaterial({ map: name.tex }), edge])).position.set((x0 + x1) / 2, CY + POLE + 0.2, z0 + 0.1);
  // a short indigo curtain in the doorway from the hearth room, a white crest on its middle strip, like the landing's
  const time = DOORS.find(object => object.a === 'kitchen' && object.b === 'arena')!, span = time.z1 - time.z0 + 0.6, cz = (time.z0 + time.z1) / 2, cx = (time.x0 + time.x1) / 2 - 0.06;
  for (let i = -1; i <= 1; i++) box({ parent: group, color: 0x2B3A67, x: cx, y: CY + FRAME_H - 0.35, z: cz + i * span / 3, sx: 0.02, sy: 0.5, sz: span / 3 - 0.04, cast: false }).receiveShadow = false;
  box({ parent: group, color: 0xF4F1EA, x: cx - 0.02, y: CY + FRAME_H - 0.32, z: cz, sx: 0.01, sy: 0.16, sz: 0.16, cast: false });
});
/** The soup square, for walking round: its two counters, a walker's width out all round (the walls are its other sides),
 *  and the flap (not there for the player while it's open). */
const BAR_BOXES: [number, number, number, number][] = (() => {
  const { x0, x1, z0, d } = BAR, winner = 0.22;
  return [
    [(x0 + x1) / 2, z0 + d / 2, (x1 - x0) / 2 + winner, d / 2 + winner],
    [x0 + d / 2, (z0 + FLAP.z0) / 2, d / 2 + winner, (FLAP.z0 - z0) / 2 + winner],
  ];
})();
const FLAP_BOX: [number, number, number, number] = [BAR.x0 + BAR.d / 2, (FLAP.z0 + FLAP.z1) / 2, BAR.d / 2 + 0.22, (FLAP.z1 - FLAP.z0) / 2];
/** The soup square's bamboo poles, the lanterns strung between them and its name board: shown till the first level
 *  of Pricier bowls, which dresses the square its own way (cellarLooks.ts); baked on its own, so it can go. (Made on dice
 *  of its own, so loading draws from the game's luck just what it did before it: see BUILT_WITH.) */
export const barFrame = apart(() => new Group(), dice(0xBA4F));
/** What moves in the cellar's furniture, left out of its baking: the flap's lid and door. */
const moving: Object3D[] = [];
/** The flap: how far open it is (0 shut, 1 open), and its lid and door (once built). */
const flap = { k: 0, lid: null as Object3D | null, door: null as Object3D | null };
/** How near the flap opens it: from the arena, a good way out (so it's found by walking past), and along the counter
 *  a little past its end; from inside the square, only right up at it (not whenever the player's serving). */
export const FLAP_REACH = { out: 1.6, in: 0.8, along: 0.8 };
/** Whether the player's near enough the flap, inside the square or out, or in it. */
const atFlap = (point: XZ) => point.x > FLAP_BOX[0] - BAR.d / 2 - FLAP_REACH.out && point.x < FLAP_BOX[0] + BAR.d / 2 + FLAP_REACH.in
  && point.z > FLAP.z0 - FLAP_REACH.along && point.z < FLAP.z1 + 0.3;
/** The flap, every frame: opening when the player (at `p`, down here) walks right up to it, quickly, and shutting after
 *  them when they step away, a little slower; its lid lifting from the wall end past upright, its door swinging back. */
export function updBarFlap(dt: number, point: XZ | null) {
  flap.k = point && atFlap(point) ? Math.min(1, flap.k + dt / 0.3) : Math.max(0, flap.k - dt / 0.45);
  const entry = flap.k * flap.k * (3 - 2 * flap.k);
  if (flap.lid) flap.lid.rotation.x = -entry * 1.75;
  if (flap.door) flap.door.rotation.y = entry * Math.PI / 2;
}
/** Whether the flap's open enough to walk through, and how far open it is (for tests). */
export const flapOpen = () => flap.k > 0.7;
export const flapK = () => flap.k;
/** Straw-wrapped sake barrels (komodaru), stacked against the east wall north of the landing's door, the way a shrine
 *  stacks the ones it's given (south of the door, by the soup bar, is the bowl line's ramp: bowlLine.ts). */
const KOMO = { x: ARENA.x1 - 0.35, z: -3.75 };
/** The bowl line's ramp up onto the soup square's north counter from the ringside, by the east wall (bowlLine.ts): its
 *  `x`, where the line turns south under the floor (`z0`), its hood's mouth on the floor (`foot`), and its top over the
 *  counter (`z1`); and whether it's laid (it's in the way once it is). */
export const lineRamp = { at: { x: ARENA.x1 - 0.4, z0: BAR.z0 - 2.25, foot: BAR.z0 - 1.75, z1: BAR.z0 + 0.15 }, up: false };
later(() => {
  // two wraps, each with its crest on the side facing the arena and the one facing the camera
  const wrap = (i: number) => canvasTex(256, 128, (context, width2, height) => {
    context.fillStyle = '#D2B878'; context.fillRect(0, 0, width2, height);
    for (let index2 = 0; index2 < 90; index2++) {
      const x = Math.sin((index2 + i * 90) * 12.9898) * 43758.5453;
      context.fillStyle = index2 % 3 ? 'rgba(130,95,40,.35)' : 'rgba(255,240,190,.4)'; context.fillRect((x - Math.floor(x)) * width2, 0, 1.4, height);
    }
    context.fillStyle = '#1A1614'; context.fillRect(0, 16, width2, 5); context.fillRect(0, height - 21, width2, 5);
    context.font = `800 36px ${MINCHO}`; context.textAlign = 'center'; context.textBaseline = 'middle';
    // (round the barrel from the south: west is three quarters of the way, and the south's at both edges)
    for (const x of [0, 0.75, 1]) {
      context.fillStyle = i ? '#B8352A' : '#1E2C55'; context.beginPath(); context.arc(width2 * x, height / 2, 30, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#F7EFE0'; context.fillText(i ? '酒' : '鰒', width2 * x, height / 2 + 2);
    }
  });
  const geos: BufferGeometry[][] = [[], []];
  let count2 = 0;
  for (const [row, y] of [[4, 0.3], [3, 0.9], [2, 1.5]]) {
    for (let index2 = 0; index2 < row; index2++) {
      const second = new CylinderGeometry(0.3, 0.3, 0.6, 14);
      second.translate(KOMO.x, CY + y, KOMO.z + (index2 - (row - 1) / 2) * 0.62);
      geos[count2++ % 2].push(second);
    }
  }
  geos.forEach((gs, i) => { add(cellar, mesh({ geo: mergeGeometries(gs)!, material: new MeshLambertMaterial({ map: wrap(i).tex }), x: 0, y: 0, z: 0, cast: true })); gs.forEach(geometry2 => geometry2.dispose()); });
});
/** The gong: a bronze disc hung in a black frame, its face to the near wall (gong.ts swings it, and lights it up when
 *  it's struck). */
export const gongDisc = new Group();
/** Its bronze (made with it, not as the cellar loads: a material's id takes numbers from the luck). */
let gongBronze: MeshLambertMaterial | null = null;
export function gongMaterial() { return gongBronze; }
later(() => {
  gongBronze = new MeshLambertMaterial({ color: 0xC9A23A, emissive: 0x5A3A0A });
  const group = add(cellar, new Group()); group.position.set(GONG.x, CY, GONG.z);
  for (const scale2 of [-1, 1]) box({ parent: group, color: 0x1B1A1E, x: scale2 * 0.85, y: 1.25, z: 0, sx: 0.12, sy: 2.5, sz: 0.12 });
  box({ parent: group, color: 0x1B1A1E, x: 0, y: 2.5, z: 0, sx: 1.95, sy: 0.14, sz: 0.16 });
  box({ parent: group, color: 0x8E2B2B, x: 0, y: 2.62, z: 0, sx: 2.1, sy: 0.08, sz: 0.22 });
  gongDisc.position.set(0, 2.38, 0);
  group.add(gongDisc);
  const disc = add(gongDisc, mesh({ geo: new CylinderGeometry(0.62, 0.62, 0.05, 24), material: gongBronze, x: 0, y: -0.95, z: 0, cast: true }));
  disc.rotation.x = Math.PI / 2;
  add(gongDisc, mesh({ geo: new TorusGeometry(0.62, 0.04, 6, 24), material: 0x8A6A1E, x: 0, y: -0.95, z: 0 }));
  add(gongDisc, mesh({ geo: G.cyl, material: 0xE0BE5A, x: 0, y: -0.95, z: 0.03 })).scale.set(0.2, 0.02, 0.2);
  for (const scale3 of [-1, 1]) add(gongDisc, mesh({ geo: G.rope, material: 0x3A2A20, x: scale3 * 0.3, y: -0.17, z: 0 })).scale.y = 0.32;
  // the mallet, leaning on the frame
  const group2 = add(group, new Group()); group2.position.set(1.05, 0.55, 0.1); group2.rotation.z = 0.25;
  add(group2, mesh({ geo: G.rope, material: WOOD, x: 0, y: 0, z: 0 })).scale.set(1.4, 1.1, 1.4);
  add(group2, mesh({ geo: G.sphere, material: 0xC0392B, x: 0, y: 0.58, z: 0 })).scale.setScalar(0.12);
});
/** The cashier's window, where the chips go: a cage window like a bookie's, its counter stacked with Fugu Chips. */
later(() => {
  const group = add(cellar, new Group()); group.position.set(CASHIER.x, CY, CASHIER.z); group.rotation.y = -Math.PI / 2;
  box({ parent: group, color: WOOD, x: 0, y: 0.5, z: 0, sx: 2.2, sy: 1, sz: 0.8 });
  box({ parent: group, color: 0x6B4130, x: 0, y: 1.02, z: 0.08, sx: 2.3, sy: 0.06, sz: 1.0 });
  for (let x = -1.05; x <= 1.06; x += 0.21) add(group, mesh({ geo: G.rope, material: 0x9AA4AC, x, y: 1.6, z: 0.38 })).scale.y = 1.1;
  box({ parent: group, color: 0x9AA4AC, x: 0, y: 2.15, z: 0.38, sx: 2.2, sy: 0.05, sz: 0.05 });
  box({ parent: group, color: 0x2A201A, x: 0, y: 1.6, z: -0.45, sx: 2.2, sy: 2.2, sz: 0.1, cast: false });
  // stacks of chips: red, stamped with a gold puffer
  for (let i = 0; i < 6; i++) {
    const height = 3 + ((i * 5) % 4);
    for (let index2 = 0; index2 < height; index2++) add(group, mesh({ geo: G.cyl, material: index2 % 2 ? 0xC0392B : 0xE8B04A, x: -0.7 + i * 0.28, y: 1.08 + index2 * 0.03, z: 0.25 })).scale.set(0.11, 0.028, 0.11);
  }
  const tex = canvasTex(256, 80, (context, width2, height2) => {
    context.fillStyle = '#15181D'; rr({ context, x: 4, y: 4, width: width2 - 8, height: height2 - 8, radius: 16 }); context.fill();
    context.fillStyle = '#F2C14E'; context.font = '800 44px ' + FONT; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText('CHIPS 🐡', width2 / 2, height2 / 2 + 3);
  });
  const edge = mat(0x15181D);
  add(group, new Mesh(new BoxGeometry(1.5, 0.46, 0.04), [edge, edge, edge, edge, new MeshBasicMaterial({ map: tex.tex }), edge])).position.set(0, 2.55, 0.3);
});

// ---------- the hearth room: the hearth and its pot, the ledge, the bowl counter ----------
later(() => {
  // a short indigo curtain (noren) in three strips hanging in the hearth room's doorway from the landing, with a white
  // crest on the middle one
  const time = door('kitchen'), span = time.x1 - time.x0 + 0.6, x = (time.x0 + time.x1) / 2, z = (time.z0 + time.z1) / 2 + 0.06;
  for (let i = -1; i <= 1; i++) {
    box({ parent: cellar, color: 0x2B3A67, x: x + i * span / 3, y: CY + FRAME_H - 0.35, z, sx: span / 3 - 0.04, sy: 0.5, sz: 0.02, cast: false }).receiveShadow = false;
  }
  box({ parent: cellar, color: 0xF4F1EA, x, y: CY + FRAME_H - 0.32, z: z + 0.02, sx: 0.16, sy: 0.16, sz: 0.01, cast: false });

  // the hearth: a long clay stove with a glowing fire-mouth under the pot, and a prep counter behind it
  const height = HEARTH, group = add(cellar, new Group()); group.position.set(height.x, CY, height.z);
  box({ parent: group, color: 0x9A5B3E, x: 0, y: height.h / 2, z: 0, sx: height.w, sy: height.h, sz: height.d });
  box({ parent: group, color: 0x5E3B2C, x: 0, y: height.h + 0.04, z: 0, sx: height.w + 0.12, sy: 0.08, sz: height.d + 0.12 });
  box({ parent: group, color: 0x7E4A33, x: 0, y: 0.06, z: 0, sx: height.w + 0.2, sy: 0.12, sz: height.d + 0.2 });
  // the ledge along its front, where each ingredient waits in its own tray
  box({ parent: group, color: 0x5E3B2C, x: 0, y: height.h * 0.75, z: height.d / 2 + 0.3, sx: height.w - 0.2, sy: 0.06, sz: 0.6 });
  for (const dx of [-0.7, 0, 0.7]) box({ parent: group, color: 0x3E2A20, x: dx, y: height.h * 0.75 + 0.04, z: height.d / 2 + 0.3, sx: 0.6, sy: 0.03, sz: 0.5, cast: false });
  const EMBER = glow(0xFF7A2A, 0xFF5A10);
  box({ parent: group, color: 0x1E1410, x: 0, y: 0.3, z: height.d / 2 + 0.005, sx: 0.62, sy: 0.36, sz: 0.02, cast: false });
  box({ parent: group, color: EMBER, x: 0, y: 0.2, z: height.d / 2 + 0.012, sx: 0.46, sy: 0.12, sz: 0.02, cast: false });
  for (const x of [-0.12, 0.1]) add(group, mesh({ geo: G.sphere, material: EMBER, x, y: 0.3, z: height.d / 2 + 0.02 })).scale.set(0.08, 0.13, 0.03);
  add(group, mesh({ geo: new TorusGeometry(0.72, 0.05, 6, 24), material: IRON, x: 0, y: height.h + 0.09, z: 0 })).rotation.x = Math.PI / 2;
  // the prep counter behind the hearth, against the wall: a board, a fish, cabbages and a knife
  const back = (KITCHEN.z0 - 0.3 + height.z - height.d / 2) / 2 - height.z;
  box({ parent: group, color: WOOD, x: 0, y: 0.45, z: back, sx: height.w, sy: 0.9, sz: 0.35 });
  box({ parent: group, color: 0xE6CFA0, x: -0.9, y: 0.92, z: back, sx: 0.7, sy: 0.04, sz: 0.3 });
  add(group, mesh({ geo: G.sphere, material: 0xE59A6B, x: -0.95, y: 0.98, z: back, cast: true })).scale.set(0.28, 0.07, 0.1);
  box({ parent: group, color: 0xC9CDD2, x: -0.55, y: 0.95, z: back + 0.05, sx: 0.26, sy: 0.01, sz: 0.05, cast: false });
  for (const x of [0.3, 0.6, 1.25]) add(group, mesh({ geo: G.sphere, material: 0x8FC46A, x, y: 1.02, z: back, cast: true })).scale.set(0.15, 0.13, 0.15);
});
/** The big iron pot of chanko on the hearth: stew to the brim, full of cabbage, tofu, carrot and fish, with a ladle in
 *  it (ringKitchen.ts adds the steam, and colours the stew by what's in it). */
export const potStew = new MeshLambertMaterial({ color: 0xC9803A });
export const potMesh = (() => {
  const group = add(cellar, new Group()); group.position.set(POT.x, CY, POT.z);
  const y = HEARTH.h + 0.08;
  // open, so the stew can sink inside it: an iron shell, its dark inside and a floor
  add(group, mesh({ geo: new CylinderGeometry(0.86, 0.66, 0.56, 20, 1, true), material: IRON, x: 0, y: y + 0.28, z: 0, cast: true }));
  add(group, mesh({ geo: new CylinderGeometry(0.82, 0.62, 0.56, 20, 1, true), material: new MeshLambertMaterial({ color: 0x1C1C20, side: BackSide }), x: 0, y: y + 0.28, z: 0 }));
  add(group, mesh({ geo: new CylinderGeometry(0.62, 0.62, 0.02, 20), material: 0x1C1C20, x: 0, y: y + 0.03, z: 0 }));
  add(group, mesh({ geo: new TorusGeometry(0.85, 0.06, 6, 24), material: 0x3E3E44, x: 0, y: y + 0.56, z: 0 })).rotation.x = Math.PI / 2;
  for (const scale2 of [-1, 1]) add(group, mesh({ geo: new TorusGeometry(0.12, 0.035, 5, 10), material: 0x3E3E44, x: scale2 * 0.92, y: y + 0.44, z: 0 })).rotation.y = Math.PI / 2;
  // the stew and what's in it, which rise and fall with the bowls waiting (ringKitchen moves this)
  const fill = add(group, new Group()); fill.name = 'potFill';
  add(fill, mesh({ geo: new CylinderGeometry(0.8, 0.8, 0.02, 20), material: potStew, x: 0, y: POT_TOP, z: 0 }));
  // what's in it, on a fixed scatter
  const bits: [number, number, number, number][] = [
    [0x8FC46A, 0.32, 0.05, 0.16], [0x8FC46A, 0.28, 0.05, 0.14], [0x8FC46A, 0.3, 0.05, 0.15], // cabbage
    [0xF4F1EA, 0.13, 0.11, 0.13], [0xF4F1EA, 0.13, 0.11, 0.13], [0xF4F1EA, 0.13, 0.11, 0.13], // tofu
    [0xE8833A, 0.1, 0.04, 0.1], [0xE8833A, 0.1, 0.04, 0.1], [0xE8833A, 0.1, 0.04, 0.1], // carrot
    [0xF2A68A, 0.18, 0.07, 0.12], [0xF2A68A, 0.18, 0.07, 0.12], // fish
  ];
  bits.forEach(([color2, sx, sy, sz], i) => {
    const angle = i * 2.4, radius = 0.18 + ((i * 0.37) % 0.45), tofu = color2 === 0xF4F1EA;
    const mesh2 = add(fill, mesh({ geo: tofu ? G.box : G.sphere, material: color2, x: Math.cos(angle) * radius, y: POT_TOP + 0.02, z: Math.sin(angle) * radius }));
    mesh2.scale.set(sx, sy, sz); mesh2.rotation.y = angle;
  });
  // the ladle, leaning on the rim
  const ladle = add(group, new Group()); ladle.position.set(0.55, POT_TOP + 0.05, -0.35); ladle.rotation.z = -0.6; ladle.name = 'potLadle';
  add(ladle, mesh({ geo: G.rope, material: WOOD, x: 0, y: 0.5, z: 0 })).scale.set(1.3, 1.1, 1.3);
  add(ladle, mesh({ geo: G.sphere, material: 0x9AA4AC, x: 0, y: -0.02, z: 0 })).scale.set(0.13, 0.07, 0.13);
  return group;
})();
/** The counter the bowls come out on, once it's made (and hidden for good once the bowl line's bought: bowlLine.ts). */
export const bowlTable: { g: Group | null } = { g: null };
later(() => {
  // the counter the bowls come out on: a low table against the east wall in the corner south of the prep hall's door, a
  // cloth along it for the bowls, and on a shelf underneath, the empty ones stacked
  const group = add(cellar, new Group()); group.position.set(COUNTER.x, CY, COUNTER.z);
  bowlTable.g = group;
  box({ parent: group, color: WOOD, x: 0, y: 0.76, z: 0, sx: 1.0, sy: 0.08, sz: 1.4 });
  for (const [x, z] of [[-0.42, -0.6], [0.42, -0.6], [-0.42, 0.6], [0.42, 0.6]]) box({ parent: group, color: WOOD_DARK, x, y: 0.36, z, sx: 0.09, sy: 0.72, sz: 0.09 });
  box({ parent: group, color: 0x2B3A67, x: 0.05, y: 0.81, z: 0, sx: 0.75, sy: 0.01, sz: 1.3, cast: false });
  box({ parent: group, color: WOOD, x: 0.05, y: 0.22, z: 0, sx: 0.8, sy: 0.05, sz: 1.2 });
  for (const z of [-0.3, 0.25]) {
    for (let i = 0; i < 4; i++) add(group, mesh({ geo: new CylinderGeometry(0.15, 0.09, 0.08, 12), material: 0xC0392B, x: 0.1, y: 0.29 + i * 0.07, z }));
  }
});

// ---------- the lift room: the two dumbwaiters, their wooden chutes, and the stores that feed the prep hall ----------
/** The lift room's woods: cedar boards in two tones, pale hinoki for the trays, bamboo, and straw rope; and the fish's
 *  crushed ice and salt. */
const CEDAR = 0xB98B5A, CEDAR_DARK = 0xA67A4C, HINOKI = 0xD9B98A, BAMBOO = 0xC9A86A, BAMBOO_DARK = 0xA88850;
const ROPE = 0xCDB56C, ICE = 0xD8EBF0, SALT = 0xF4F4EE;
/** A board hung on a store from a loop of straw rope, its line's character brushed on it in ink (米, 魚), and the
 *  maker's red seal in the corner. */
function inkBoard({ parent, ch, y, z }: { parent: Object3D; ch: string; y: number; z: number }) {
  const canvasTex2 = canvasTex(96, 128, (context, width2, height) => {
    context.fillStyle = '#E2C9A0'; context.fillRect(0, 0, width2, height);
    // the grain, down the board
    context.strokeStyle = 'rgba(140,96,56,.3)'; context.lineWidth = 2;
    for (const gx of [12, 30, 49, 67, 84]) { context.beginPath(); context.moveTo(gx, 0); context.bezierCurveTo(gx + 5, height * 0.35, gx - 5, height * 0.65, gx + 2, height); context.stroke(); }
    context.fillStyle = '#1B1612'; context.font = `900 72px ${MINCHO}`; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillText(ch, width2 / 2, height / 2 - 8);
    context.fillStyle = '#B23A2E'; context.fillRect(width2 - 28, height - 30, 16, 16);
  });
  const edge = mat(CEDAR_DARK);
  const second = add(parent, new Mesh(new BoxGeometry(0.22, 0.29, 0.025), [edge, edge, edge, edge, new MeshLambertMaterial({ map: canvasTex2.tex }), edge]));
  second.position.set(0, y, z);
  for (const scale2 of [-1, 1]) {
    const mesh2 = add(parent, mesh({ geo: G.rope, material: ROPE, x: scale2 * 0.05, y: y + 0.2, z: z - 0.005 })); mesh2.scale.set(0.6, 0.13, 0.6); mesh2.rotation.z = scale2 * 0.6;
  }
  add(parent, mesh({ geo: G.sphere, material: WOOD_DARK, x: 0, y: y + 0.26, z: z - 0.01 })).scale.setScalar(0.018);
}
/** The short trough at a store's foot, from its west side down into the tray by the wall, with the little gate that
 *  lets out what's taken from the tray (in the store's own space: `x` its west side, `y` where the trough leaves it). */
function spout(parent: Object3D, x: number, y: number) {
  const group = add(parent, new Group()); group.position.set(x - 0.1, y - 0.025, 0); group.rotation.z = 0.24;
  box({ parent: group, color: CEDAR_DARK, x: 0, y: 0, z: 0, sx: 0.22, sy: 0.02, sz: 0.16 });
  for (const scale2 of [-1, 1]) box({ parent: group, color: WOOD_DARK, x: 0, y: 0.03, z: scale2 * 0.08, sx: 0.22, sy: 0.07, sz: 0.015 });
  // (the gate: a board in two grooves, pulled up a crack, and its peg)
  for (const scale3 of [-1, 1]) box({ parent, color: WOOD_DARK, x: x - 0.02, y: y + 0.03, z: scale3 * 0.1, sx: 0.03, sy: 0.14, sz: 0.03 });
  box({ parent, color: CEDAR, x: x - 0.025, y: y + 0.06, z: 0, sx: 0.02, sy: 0.1, sz: 0.18 });
  add(parent, mesh({ geo: G.cyl, material: WOOD_DARK, x: x - 0.045, y: y + 0.09, z: 0 })).scale.set(0.015, 0.05, 0.015);
}
later(() => {
  // The dumbwaiters from the restaurant's kitchen upstairs, rice down one and fish down the other: tall timber shafts
  // up into the dark, open at the front (to the west) down to a hatch at chest height and boarded in below it, their
  // chains and the wheels they go round at the top and bottom (ringKitchen.ts sends their trays round, loaded on the
  // way down; at the hatch each tips over and drops its load onto its chute, down which it slides into the store by
  // the wall, and that keeps a tray at its foot full).
  for (const factor of ['rice', 'fish'] as const) {
    const group = add(cellar, new Group()); group.position.set(LIFTS[factor].x, CY, LIFTS[factor].z); group.rotation.y = -Math.PI / 2;
    const winner = 0.95, distance2 = 0.85, loser = LIFT_LOOP;
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box({ parent: group, color: WOOD_DARK, x: x * winner / 2, y: LIFT_H / 2, z: z * distance2 / 2, sx: 0.12, sy: LIFT_H, sz: 0.12 });
    for (let y = 0.4; y < LIFT_H; y += 1.4) {
      box({ parent: group, color: WOOD_DARK, x: 0, y, z: -distance2 / 2, sx: winner, sy: 0.1, sz: 0.1 });
      for (const scale2 of [-1, 1]) box({ parent: group, color: WOOD_DARK, x: scale2 * winner / 2, y, z: 0, sx: 0.1, sy: 0.1, sz: distance2 });
    }
    // (its back boarded dark, so the trays going round in front of it show)
    box({ parent: group, color: 0x2A1E17, x: 0, y: LIFT_H / 2, z: -distance2 / 2 + 0.02, sx: winner - 0.1, sy: LIFT_H, sz: 0.04, cast: false });
    box({ parent: group, color: WOOD_DARK, x: 0, y: LIFT_H + 0.05, z: 0, sx: winner + 0.2, sy: 0.14, sz: distance2 + 0.2 });
    // (the hatch's sill, which the chute's top end rests on, and boards across the front under it)
    const sill = CHUTE.y0 - 0.1;
    box({ parent: group, color: WOOD_DARK, x: 0, y: sill, z: distance2 / 2, sx: winner + 0.06, sy: 0.08, sz: 0.16 });
    for (let j = 0; j < Math.floor((sill - 0.06) / 0.19); j++) box({ parent: group, color: j % 2 ? CEDAR_DARK : CEDAR, x: 0, y: 0.14 + j * 0.19, z: distance2 / 2 - 0.01, sx: winner - 0.1, sy: 0.17, sz: 0.03 });
    for (const scale3 of [-1, 1]) {
      for (const z of [loser.front, loser.back]) add(group, mesh({ geo: G.rope, material: IRON, x: scale3 * 0.36, y: (loser.bottom + loser.top) / 2, z })).scale.set(1.2, loser.top - loser.bottom, 1.2);
      for (const y of [loser.bottom, loser.top]) {
        const wheel = add(group, mesh({ geo: new CylinderGeometry(0.27, 0.27, 0.05, 14), material: IRON, x: scale3 * 0.36, y, z: 0 })); wheel.rotation.z = Math.PI / 2;
      }
    }
    // a lamp on its front post, lighting the trays coming down
    lantern({ parent: group, x: winner / 2 + 0.05, y: 2.7, z: distance2 / 2 + 0.05, red: false });

    // its chute: a bed of three cedar planks on a dark board, side boards with a bamboo pole lashed along the top of
    // each in straw rope, and a stop across its top end; resting on the hatch's sill, and on two trestles down to its
    // lip over the store's mouth
    const z = LIFTS[factor].z, run = CHUTE.from - CHUTE.to, len = Math.hypot(run, CHUTE.y0 - CHUTE.y1);
    const ch = add(cellar, new Group());
    ch.position.set((CHUTE.from + CHUTE.to) / 2, CY + (CHUTE.y0 + CHUTE.y1) / 2, z); ch.rotation.z = Math.atan2(CHUTE.y0 - CHUTE.y1, run);
    // (in its own space: x along it, up the slope; y up off the bed's top; z across)
    box({ parent: ch, color: WOOD_DARK, x: 0, y: -0.045, z: 0, sx: len, sy: 0.03, sz: 0.46 });
    [-0.15, 0, 0.15].forEach((dz, i) => box({ parent: ch, color: i % 2 ? CEDAR_DARK : CEDAR, x: 0, y: -0.015, z: dz, sx: len, sy: 0.03, sz: 0.145 }));
    box({ parent: ch, color: WOOD_DARK, x: len / 2 - 0.02, y: 0.03, z: 0, sx: 0.04, sy: 0.12, sz: 0.44 });
    for (const scale4 of [-1, 1]) {
      box({ parent: ch, color: WOOD_DARK, x: 0, y: 0.03, z: scale4 * 0.235, sx: len, sy: 0.12, sz: 0.03 });
      const pole = add(ch, mesh({ geo: G.cyl, material: BAMBOO, x: 0, y: 0.115, z: scale4 * 0.235 })); pole.scale.set(0.028, len + 0.08, 0.028); pole.rotation.z = Math.PI / 2;
      for (let progress = -len / 2 + 0.22; progress < len / 2; progress += 0.4) {
        const node = add(ch, mesh({ geo: G.cyl, material: BAMBOO_DARK, x: progress, y: 0.115, z: scale4 * 0.235 })); node.scale.set(0.034, 0.025, 0.034); node.rotation.z = Math.PI / 2;
      }
      for (const progress2 of [-len / 2 + 0.12, 0.02, len / 2 - 0.14]) box({ parent: ch, color: ROPE, x: progress2, y: 0.07, z: scale4 * 0.235, sx: 0.04, sy: 0.15, sz: 0.06 });
    }
    for (const x of [CHUTE.to + 0.42, (CHUTE.from + CHUTE.to) / 2 + 0.2]) {
      const height = chuteY(x) - 0.07;
      for (const scale5 of [-1, 1]) {
        box({ parent: cellar, color: WOOD_DARK, x, y: CY + height / 2, z: z + scale5 * 0.2, sx: 0.07, sy: height, sz: 0.07 });
        box({ parent: cellar, color: ROPE, x, y: CY + height - 0.04, z: z + scale5 * 0.2, sx: 0.09, sy: 0.07, sz: 0.09 });
      }
      box({ parent: cellar, color: WOOD_DARK, x, y: CY + height - 0.03, z, sx: 0.08, sy: 0.06, sz: 0.52 });
      box({ parent: cellar, color: WOOD, x, y: CY + 0.28, z, sx: 0.04, sy: 0.05, sz: 0.4 });
    }

    // the store it slides into, by the wall: for rice, a cedar tub on two timbers, its staves banded with braided
    // bamboo, full of sacks; for fish, a slatted cedar crate standing in a tray of crushed ice and salt, the fish laid
    // on ice in it (ringKitchen.ts puts what's in each); and a board hung on its front, 米 or 魚
    const st = add(cellar, new Group()); st.position.set(STORES[factor].x, CY, z);
    if (factor === 'rice') {
      const R0 = 0.4, R1 = 0.44, Y0 = 0.1, height2 = 0.72, random2 = (y: number) => R0 + (R1 - R0) * (y - Y0) / height2;
      for (const scale6 of [-1, 1]) box({ parent: st, color: WOOD_DARK, x: scale6 * 0.24, y: Y0 / 2, z: 0, sx: 0.12, sy: Y0, sz: 0.9 });
      add(st, mesh({ geo: new CylinderGeometry(R1, R0, height2, 18, 1, true), material: CEDAR, x: 0, y: Y0 + height2 / 2, z: 0, cast: true }));
      add(st, mesh({ geo: new CylinderGeometry(R1 - 0.03, R0 - 0.03, height2, 18, 1, true), material: new MeshLambertMaterial({ color: 0x4A3424, side: BackSide }), x: 0, y: Y0 + height2 / 2, z: 0 }));
      add(st, mesh({ geo: new CylinderGeometry(R0, R0, 0.02, 18), material: CEDAR_DARK, x: 0, y: Y0 + 0.01, z: 0 }));
      add(st, mesh({ geo: new CylinderGeometry(random2(0.74) - 0.03, random2(0.74) - 0.03, 0.02, 18), material: 0x3A2A1E, x: 0, y: 0.74, z: 0 }));
      add(st, mesh({ geo: new TorusGeometry(R1 - 0.015, 0.02, 5, 24), material: CEDAR_DARK, x: 0, y: Y0 + height2, z: 0 })).rotation.x = Math.PI / 2;
      // (the staves' joints, on the tub's edges, leaning out with it)
      for (let j = 0; j < 18; j++) {
        const point = add(st, new Group()); point.rotation.y = j / 18 * Math.PI * 2;
        box({ parent: point, color: CEDAR_DARK, x: 0, y: Y0 + height2 / 2, z: (R0 + R1) / 2 + 0.004, sx: 0.014, sy: height2 - 0.02, sz: 0.012 }).rotation.x = Math.atan2(R1 - R0, height2);
      }
      for (const y of [0.22, 0.7]) {
        for (const dy of [-0.024, 0.024]) {
          add(st, mesh({ geo: new TorusGeometry(random2(y + dy) + 0.012, 0.02, 5, 24), material: dy < 0 ? BAMBOO : BAMBOO_DARK, x: 0, y: y + dy, z: 0 })).rotation.x = Math.PI / 2;
        }
      }
      inkBoard({ parent: st, ch: '米', y: 0.44, z: random2(0.44) + 0.03 });
      spout(st, -random2(0.76), 0.76);
    } else {
      // (the tray of ice and salt it stands in, lumps of both round its foot)
      for (const scale7 of [-1, 1]) {
        box({ parent: st, color: WOOD_DARK, x: scale7 * 0.47, y: 0.08, z: 0, sx: 0.03, sy: 0.16, sz: 0.96 });
        box({ parent: st, color: WOOD_DARK, x: 0, y: 0.08, z: scale7 * 0.47, sx: 0.96, sy: 0.16, sz: 0.03 });
      }
      box({ parent: st, color: ICE, x: 0, y: 0.06, z: 0, sx: 0.92, sy: 0.12, sz: 0.92, cast: false });
      for (let j = 0; j < 16; j++) {
        const side = j % 4, progress3 = -0.3 + Math.floor(j / 4) * 0.2, object = 0.42;
        const [x, zz] = side === 0 ? [progress3, object] : side === 1 ? [object, -progress3] : side === 2 ? [-progress3, -object] : [-object, progress3];
        add(st, mesh({ geo: G.sphere, material: j % 3 ? ICE : SALT, x, y: 0.12, z: zz })).scale.set(0.06 - (j % 2) * 0.015, 0.035, 0.05);
      }
      // (the crate: corner posts, four slats a side with the dark showing between them, a rail round its top, and a
      // bed of ice inside)
      const end2 = 0.76, Y0 = 0.13;
      box({ parent: st, color: 0x2A1E17, x: 0, y: Y0 + 0.32, z: 0, sx: end2 - 0.06, sy: 0.62, sz: end2 - 0.06, cast: false });
      for (const [x, zz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box({ parent: st, color: WOOD_DARK, x: x * (end2 / 2 - 0.02), y: Y0 + 0.335, z: zz * (end2 / 2 - 0.02), sx: 0.06, sy: 0.67, sz: 0.06 });
      for (let j = 0; j < 4; j++) {
        const y = Y0 + 0.075 + j * 0.16, color2 = j % 2 ? CEDAR_DARK : CEDAR;
        for (const scale8 of [-1, 1]) {
          box({ parent: st, color: color2, x: 0, y, z: scale8 * (end2 / 2 - 0.01), sx: end2 - 0.1, sy: 0.11, sz: 0.025 });
          box({ parent: st, color: color2, x: scale8 * (end2 / 2 - 0.01), y, z: 0, sx: 0.025, sy: 0.11, sz: end2 - 0.1 });
        }
      }
      for (const scale9 of [-1, 1]) {
        box({ parent: st, color: WOOD_DARK, x: 0, y: Y0 + 0.64, z: scale9 * (end2 / 2), sx: end2 + 0.02, sy: 0.05, sz: 0.04 });
        box({ parent: st, color: WOOD_DARK, x: scale9 * (end2 / 2), y: Y0 + 0.64, z: 0, sx: 0.04, sy: 0.05, sz: end2 + 0.02 });
      }
      box({ parent: st, color: ICE, x: 0, y: Y0 + 0.6, z: 0, sx: end2 - 0.08, sy: 0.04, sz: end2 - 0.08, cast: false });
      for (const [x, zz] of [[-0.26, -0.26], [0.26, -0.24], [0.25, 0.26], [-0.24, 0.25], [0, -0.28]]) {
        add(st, mesh({ geo: G.sphere, material: ICE, x, y: Y0 + 0.63, z: zz })).scale.set(0.07, 0.035, 0.06);
      }
      inkBoard({ parent: st, ch: '魚', y: 0.42, z: end2 / 2 + 0.03 });
      spout(st, -end2 / 2, 0.72);
    }

    // the tray at its foot, by the wall, that what's taken is handed over the wall from: a hinoki tray with a lip, on
    // short legs, lined with a straw mat for the rice and with bamboo leaves for the fish
    const tray = add(cellar, new Group()); tray.position.set(BINS[factor].x, CY, z);
    box({ parent: tray, color: HINOKI, x: 0, y: 0.575, z: 0, sx: 0.5, sy: 0.03, sz: 0.72 });
    for (const scale10 of [-1, 1]) {
      box({ parent: tray, color: CEDAR_DARK, x: scale10 * 0.235, y: 0.615, z: 0, sx: 0.03, sy: 0.07, sz: 0.72 });
      box({ parent: tray, color: CEDAR_DARK, x: 0, y: 0.615, z: scale10 * 0.345, sx: 0.5, sy: 0.07, sz: 0.03 });
      for (const time of [-1, 1]) box({ parent: tray, color: WOOD_DARK, x: scale10 * 0.18, y: 0.28, z: time * 0.28, sx: 0.05, sy: 0.56, sz: 0.05 });
      box({ parent: tray, color: WOOD_DARK, x: scale10 * 0.18, y: 0.14, z: 0, sx: 0.04, sy: 0.04, sz: 0.56 });
    }
    if (factor === 'rice') box({ parent: tray, color: STRAW, x: 0, y: 0.593, z: 0, sx: 0.42, sy: 0.006, sz: 0.64, cast: false });
    else for (const scale11 of [-1, 1]) add(tray, mesh({ geo: G.sphere, material: scale11 < 0 ? 0x3F7A3A : 0x4E8C45, x: scale11 * 0.1, y: 0.593, z: 0 })).scale.set(0.12, 0.004, 0.32);
  }
  // rice in tawara against the east wall, between the two trays' circles (in the corner, it was in the grow room's way):
  // straw bales lying on their sides, two and one on top, each bound with three straw ropes and capped at its ends
  const group2 = add(cellar, new Group()); group2.position.set(SACKS.x, CY, SACKS.z);
  const BALE = new CylinderGeometry(0.2, 0.2, 0.62, 12), BAND = new TorusGeometry(0.205, 0.022, 5, 14), CAP = new CylinderGeometry(0.17, 0.17, 0.04, 12);
  for (const [z, y] of [[-0.21, 0.2], [0.21, 0.2], [0, 0.54]]) {
    const second = add(group2, mesh({ geo: BALE, material: STRAW, x: 0, y, z, cast: true })); second.rotation.z = Math.PI / 2;
    for (const x of [-0.2, 0, 0.2]) add(group2, mesh({ geo: BAND, material: 0xA8894E, x, y, z })).rotation.y = Math.PI / 2;
    for (const x of [-0.32, 0.32]) add(group2, mesh({ geo: CAP, material: 0xB89A5C, x, y, z })).rotation.z = Math.PI / 2;
  }
  // a chalk board by the door, ruled into the three lines (rice, fish, mushrooms), each with its tally: standing on the
  // rail of the wall to the kitchen, facing into the hall, in a timber frame
  const chalk = canvasTex(256, 160, (cx, width2, height3) => {
    cx.fillStyle = '#23302A'; cx.fillRect(0, 0, width2, height3);
    cx.strokeStyle = 'rgba(236,232,220,.55)'; cx.lineWidth = 3;
    for (const y of [height3 / 3, (height3 * 2) / 3]) { cx.beginPath(); cx.moveTo(10, y); cx.lineTo(width2 - 10, y); cx.stroke(); }
    cx.beginPath(); cx.moveTo(62, 10); cx.lineTo(62, height3 - 10); cx.stroke();
    cx.fillStyle = 'rgba(240,236,226,.85)'; cx.font = `800 36px ${MINCHO}`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    ['米', '魚', '茸'].forEach((ch, i) => cx.fillText(ch, 32, (height3 / 3) * (i + 0.5) + 2));
    cx.strokeStyle = 'rgba(240,236,226,.75)'; cx.lineWidth = 3;
    [7, 5, 3].forEach((count2, i) => {
      const y = (height3 / 3) * (i + 0.5);
      for (let j = 0; j < count2; j++) {
        const x = 80 + Math.floor(j / 5) * 64 + (j % 5) * 11;
        cx.beginPath(); j % 5 === 4 ? (cx.moveTo(x - 50, y + 12), cx.lineTo(x + 6, y - 12)) : (cx.moveTo(x, y - 14), cx.lineTo(x, y + 14)); cx.stroke();
      }
    });
  });
  const bw = 0.9, bh = 0.56, bx = PREP.x0 - 0.3, by = CY + WALL + 0.08 + bh / 2 + 0.04, edge = mat(0x23302A);
  add(cellar, new Mesh(new BoxGeometry(0.04, bh, bw), [new MeshLambertMaterial({ map: chalk.tex }), edge, edge, edge, edge, edge])).position.set(bx, by, 2.6);
  for (const scale12 of [-1, 1]) {
    box({ parent: cellar, color: WOOD_DARK, x: bx, y: by + scale12 * (bh / 2 + 0.02), z: 2.6, sx: 0.06, sy: 0.04, sz: bw + 0.08, cast: false });
    box({ parent: cellar, color: WOOD_DARK, x: bx, y: by, z: 2.6 + scale12 * (bw / 2 + 0.02), sx: 0.06, sy: bh, sz: 0.04, cast: false });
  }
});

// ---------- the cookware shop: the shop counter, and a dōgu-ya's stock, as on Kappabashi street ----------
/** Where the shop's things stand, for walking round them (the way from its doorway to the counter's square is kept
 *  clear): a tansu chest by the counter; crates of crockery and a pallet of clay pots against the north wall, east of
 *  the doorway; shelves of bowls along the east wall; a showcase of food samples in the middle; and along the south
 *  wall, either side of its doorway to the dining wing, a crock of long spoons and ladles, then towers of bamboo
 *  steamers and stock pots. */
const TANSU = { x: CRAFT.x0 + 0.95, z: CRAFT.z0 + 0.25 }, CRATES = { x: 8.3, z: CRAFT.z0 + 0.42 }, DONABE = { x: 9.95, z: CRAFT.z0 + 0.4 };
const SHELF = { x: CRAFT.x1 - 0.45, z: 9.75 }, SHOWCASE = { x: 8.85, z: 10.05 };
const STEAMERS = { x: 7.7, z: CRAFT.z1 - 0.4 }, POTS = { x: 9.3, z: CRAFT.z1 - 0.4 }, CROCK = { x: CRAFT.x0 + 0.4, z: CRAFT.z1 - 0.3 };
/** The same picture on several faces, as one mesh: `geo` (facing +z) moved into place by each of `at`. */
function pictures(geo: BufferGeometry, map: CanvasTex['tex'], at: Matrix4[]) {
  return add(cellar, new Mesh(mergeGeometries(at.map(matrix => copyGeo(geo).applyMatrix4(matrix)))!, new MeshLambertMaterial({ map })));
}
const placed = ({ x, y, z, turn = 0 }: { x: number; y: number; z: number; turn?: number }) => new Matrix4().makeRotationY(turn).setPosition(x, y, z);
/** Hemp rope, black iron, glazes and the shop's metals. */
const HEMP = 0x8A6A44, BLACK_IRON = 0x1E1E22, PORCELAIN = 0xF2EEE6, INDIGO = 0x2B3A67, LACQUER_RED = 0xB0302A;
const ALUMINIUM = 0xC8CED2, POT_STEEL = 0xB8C4CC, COPPER = 0xB86B3A, CLAY_GLAZE = 0x4A3428;
/** The shop's see-through glass. */
const SHOP_GLASS = new MeshLambertMaterial({ color: 0xCFE8F0, transparent: true, opacity: 0.2, depthWrite: false });
later(() => {
  /** A bowl, a plate, a pot's body, a seiro's ring: shapes the stock is made of, sized by scale. */
  const BOWL = tube({ top: 1, bottom: 0.6, height: 0.6, sides: 12 }), PLATE = tube({ top: 1, bottom: 0.8, height: 0.1, sides: 14 }), POT_BODY = tube({ top: 1, bottom: 1, height: 1, sides: 16 }), CUP = tube({ top: 1, bottom: 0.75, height: 1, sides: 10 });
  // everything small in the shop baked into two meshes: what casts a shadow, and what's too small to
  const build = new Build(), build2 = new Build(), offsetY = CY;
  const stack = ({ x, y, z, count: count2, color: color2, radius = 0.1 }: { x: number; y: number; z: number; count: number; color: number | number[]; radius?: number }) => {
    for (let i = 0; i < count2; i++) build.add({ geo: BOWL, color: Array.isArray(color2) ? color2[i % color2.length] : color2, x, y: y + 0.035 + i * 0.035, z, rot: null, scale: [radius, 0.07, radius] });
  };
  const plates = ({ x, y, z, count: count2, color: color2, radius = 0.13 }: { x: number; y: number; z: number; count: number; color: number; radius?: number }) => {
    for (let i = 0; i < count2; i++) build.add({ geo: PLATE, color: color2, x, y: y + 0.008 + i * 0.016, z, rot: null, scale: [radius, 1, radius] });
  };

  // the shop counter, where everything down here is bought: a merchant's counter of dark wood, panelled on the side
  // you stand at, its top pale hinoki; on it a glass case of knives, the abacus, the ledger, and a hand bell
  const { w: winner, d: distance2 } = BENCH, TOP = 0.85, offsetX = BENCH.x, offsetZ = BENCH.z, FRONT = offsetX + winner / 2;
  build.add({ geo: G.box, color: 0x2A1810, x: offsetX, y: offsetY + 0.04, z: offsetZ, rot: null, scale: [winner - 0.08, 0.08, distance2 - 0.08] });
  build.add({ geo: rbox({ width: winner, height: TOP - 0.13, depth: distance2, radius: 0.02 }), color: 0x4A2416, x: offsetX, y: offsetY + 0.08 + (TOP - 0.13) / 2, z: offsetZ });
  for (const dz of [-0.8, 0, 0.8]) build2.add({ geo: rbox({ width: 0.012, height: TOP - 0.32, depth: 0.66, radius: 0.004 }), color: 0x5E3020, x: FRONT + 0.006, y: offsetY + 0.08 + (TOP - 0.13) / 2, z: offsetZ + dz });
  build.add({ geo: rbox({ width: winner + 0.08, height: 0.05, depth: distance2 + 0.08, radius: 0.015 }), color: HINOKI, x: offsetX, y: offsetY + TOP - 0.025, z: offsetZ });
  // (the case: a dark cloth with four knives laid on it, under glass in a chrome frame)
  const CZ = offsetZ - 0.45, CW = 0.5, CD = 0.95, CH = 0.24;
  build2.add({ geo: G.box, color: 0x1E1E22, x: offsetX, y: offsetY + TOP + 0.01, z: CZ, rot: null, scale: [CW - 0.04, 0.02, CD - 0.04] });
  for (let i = 0; i < 4; i++) {
    const z = CZ - 0.33 + i * 0.22, len = 0.22 + (i % 2) * 0.05;
    build2.add({ geo: G.box, color: 0xD5DEE5, x: offsetX + 0.06, y: offsetY + TOP + 0.024, z, rot: null, scale: [len, 0.006, 0.045 - (i % 2) * 0.012] });
    build2.add({ geo: G.box, color: i === 2 ? 0x2A1810 : 0x6A4A32, x: offsetX - 0.13 + (0.22 - len) / 2, y: offsetY + TOP + 0.03, z, rot: null, scale: [0.12, 0.02, 0.026] });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) build2.add({ geo: G.box, color: 0xD5DEE5, x: offsetX + sx * CW / 2, y: offsetY + TOP + CH / 2, z: CZ + sz * CD / 2, rot: null, scale: [0.02, CH, 0.02] });
  for (const scale2 of [-1, 1]) {
    build2.add({ geo: G.box, color: 0xD5DEE5, x: offsetX, y: offsetY + TOP + CH, z: CZ + scale2 * CD / 2, rot: null, scale: [CW, 0.02, 0.02] });
    build2.add({ geo: G.box, color: 0xD5DEE5, x: offsetX + scale2 * CW / 2, y: offsetY + TOP + CH, z: CZ, rot: null, scale: [0.02, 0.02, CD] });
  }
  add(cellar, mesh({ geo: G.box, material: SHOP_GLASS, x: offsetX, y: offsetY + TOP + CH / 2, z: CZ })).scale.set(CW, CH, CD);
  // (the abacus: a dark frame, its beam, and a row of beads on each rod)
  const AX = offsetX + 0.15, AZ = offsetZ + 0.3;
  for (const scale3 of [-1, 1]) {
    build2.add({ geo: G.box, color: 0x2A1810, x: AX + scale3 * 0.08, y: offsetY + TOP + 0.015, z: AZ, rot: null, scale: [0.02, 0.03, 0.46] });
    build2.add({ geo: G.box, color: 0x2A1810, x: AX, y: offsetY + TOP + 0.015, z: AZ + scale3 * 0.22, rot: null, scale: [0.17, 0.03, 0.02] });
  }
  build2.add({ geo: G.box, color: 0x2A1810, x: AX - 0.035, y: offsetY + TOP + 0.017, z: AZ, rot: null, scale: [0.012, 0.03, 0.44] });
  for (let i = 0; i < 9; i++) for (const dx of [-0.058, 0, 0.025, 0.05]) build2.add({ geo: K.dot, color: 0x6A2E1E, x: AX + dx, y: offsetY + TOP + 0.02, z: AZ - 0.18 + i * 0.045, rot: null, scale: [0.011, 0.012, 0.018] });
  // (the hand bell, brass on a wooden handle)
  build2.add({ geo: K.dome, color: 0xC9A23A, x: offsetX + 0.2, y: offsetY + TOP, z: offsetZ + 0.85, rot: null, scale: [0.05, 0.07, 0.05] });
  build2.add({ geo: G.cyl, color: 0x5A3418, x: offsetX + 0.2, y: offsetY + TOP + 0.1, z: offsetZ + 0.85, rot: null, scale: [0.012, 0.08, 0.012] });
  // the ledger (a merchant's daifukuchō), fat and string-bound, lying open-side up by the bell
  build.add({ geo: G.box, color: 0xEFE6CF, x: offsetX - 0.12, y: offsetY + TOP + 0.03, z: offsetZ + 0.78, rot: [0, 0.2, 0], scale: [0.2, 0.06, 0.28] });
  const ledger = canvasTex(64, 96, (context, width2, height) => {
    context.fillStyle = '#E6D6AE'; context.fillRect(0, 0, width2, height);
    context.fillStyle = '#1E1812'; context.font = `800 22px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle';
    ['大', '福', '帳'].forEach((key2, i) => context.fillText(key2, width2 / 2, 20 + i * 27));
  });
  const cover = add(cellar, new Mesh(new PlaneGeometry(0.18, 0.26), new MeshLambertMaterial({ map: ledger.tex })));
  cover.rotation.set(-Math.PI / 2, 0, 0.2); cover.position.set(offsetX - 0.12, offsetY + TOP + 0.061, offsetZ + 0.78);

  // on the wall behind it, the rails the shop hangs its wares on: up top a wok, a bamboo zaru and a frying pan; below,
  // a row of steel ladles and a copper tamagoyaki pan; and a paper notice pinned between
  const RX = CRAFT.x0 + 0.08, posts = [-1, 1].map(scale4 => offsetZ + scale4 * (distance2 / 2 + 0.12));
  for (const z of posts) build.add({ geo: G.box, color: WOOD_DARK, x: CRAFT.x0 + 0.02, y: offsetY + 1.2, z, rot: null, scale: [0.1, 2.4, 0.1] });
  for (const y of [1.45, 2.05]) {
    build.add({ geo: G.box, color: WOOD, x: RX, y: offsetY + y, z: offsetZ, rot: null, scale: [0.07, 0.1, distance2 + 0.4] });
    for (const z of posts) for (const dy of [-0.04, 0, 0.04]) build2.add({ geo: G.box, color: HEMP, x: RX - 0.03, y: offsetY + y + dy, z, rot: null, scale: [0.13, 0.025, 0.13] });
  }
  const peg = (y: number, z: number) => build2.add({ geo: G.cyl, color: WOOD_DARK, x: RX + 0.08, y: offsetY + y, z, rot: [0, 0, Math.PI / 2], scale: [0.015, 0.1, 0.015] });
  // (the wok, hung by its handle, the inside of its bowl to the room)
  peg(2.05, offsetZ - 0.8);
  build.add({ geo: K.dome, color: IRON, x: RX + 0.1, y: offsetY + 1.75, z: offsetZ - 0.8, rot: [0, 0, -Math.PI / 2], scale: [0.23, 0.08, 0.23] });
  build2.add({ geo: G.cyl, color: WOOD_DARK, x: RX + 0.12, y: offsetY + 2.02, z: offsetZ - 0.8, rot: null, scale: [0.016, 0.1, 0.016] });
  // (the zaru: a round bamboo sieve, its rim bound)
  peg(2.05, offsetZ - 0.25);
  build.add({ geo: G.cyl, color: BAMBOO, x: RX + 0.1, y: offsetY + 1.82, z: offsetZ - 0.25, rot: [0, 0, Math.PI / 2], scale: [0.18, 0.02, 0.18] });
  build2.add({ geo: K.ring, color: BAMBOO_DARK, x: RX + 0.11, y: offsetY + 1.82, z: offsetZ - 0.25, rot: [0, Math.PI / 2, 0], scale: [0.18, 0.18, 0.25] });
  // (the frying pan, handle up)
  peg(2.05, offsetZ + 0.85);
  build.add({ geo: G.cyl, color: STEEL_DARK, x: RX + 0.1, y: offsetY + 1.7, z: offsetZ + 0.85, rot: [0, 0, Math.PI / 2], scale: [0.16, 0.03, 0.16] });
  build2.add({ geo: G.box, color: WOOD_DARK, x: RX + 0.1, y: offsetY + 1.98, z: offsetZ + 0.85, rot: null, scale: [0.025, 0.26, 0.03] });
  // (the ladles, hung by their hooked handles, their bowls down)
  for (let i = 0; i < 5; i++) {
    const z = offsetZ - 1.0 + i * 0.19;
    peg(1.45, z);
    build2.add({ geo: G.cyl, color: POT_STEEL, x: RX + 0.11, y: offsetY + 1.27, z, rot: null, scale: [0.01, 0.34, 0.01] });
    build.add({ geo: K.ball, color: POT_STEEL, x: RX + 0.12, y: offsetY + 1.08, z, rot: null, scale: [0.055, 0.04, 0.055] });
  }
  // (the copper tamagoyaki pan, square, handle up)
  peg(1.45, offsetZ + 0.05);
  build.add({ geo: G.box, color: COPPER, x: RX + 0.1, y: offsetY + 1.15, z: offsetZ + 0.05, rot: null, scale: [0.03, 0.17, 0.16] });
  build2.add({ geo: G.box, color: WOOD_DARK, x: RX + 0.1, y: offsetY + 1.36, z: offsetZ + 0.05, rot: null, scale: [0.025, 0.2, 0.03] });
  // (the notice: 火の用心, mind the fire, brushed down a sheet with a red seal, on a board nailed across the rails)
  build.add({ geo: G.box, color: 0x9A7448, x: RX - 0.005, y: offsetY + 1.75, z: offsetZ + 0.3, rot: null, scale: [0.03, 0.6, 0.36] });
  const notice = canvasTex(64, 96, (context, width2, height) => {
    context.fillStyle = '#EFE6CF'; context.fillRect(0, 0, width2, height);
    context.fillStyle = 'rgba(120,90,50,.18)'; context.fillRect(0, height - 10, width2, 10);
    context.fillStyle = '#1E1812'; context.font = `800 19px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle';
    ['火', 'の', '用', '心'].forEach((key2, i) => context.fillText(key2, width2 / 2 - 4, 14 + i * 20));
    context.fillStyle = '#C0392B'; context.fillRect(width2 - 16, height - 22, 10, 10);
  });
  const sheet = add(cellar, new Mesh(new PlaneGeometry(0.22, 0.33), new MeshLambertMaterial({ map: notice.tex })));
  sheet.rotation.y = Math.PI / 2; sheet.position.set(RX + 0.012, offsetY + 1.75, offsetZ + 0.3);
  // a lamp over the counter
  lantern({ parent: cellar, x: BENCH.x + 0.5, y: CY + 2.6, z: BENCH.z, red: false });

  // the shop's noren in the doorway from the hearth room: indigo, in three strips, 道 and 具 (tools, for the kitchen)
  // on the outer two in white and a white ring on the middle one; and a red lantern hung by it
  const time = door('craft'), span = time.x1 - time.x0 + 0.6, x = (time.x0 + time.x1) / 2, z = (time.z0 + time.z1) / 2 + 0.06, ny = CY + FRAME_H - 0.27;
  for (let i = -1; i <= 1; i++) {
    const mesh2 = box({ parent: cellar, color: INDIGO, x: x + i * span / 3, y: ny, z, sx: span / 3 - 0.04, sy: 0.34, sz: 0.02, cast: false }); mesh2.receiveShadow = false;
  }
  add(cellar, mesh({ geo: new TorusGeometry(0.075, 0.02, 4, 16), material: PORCELAIN, x, y: ny, z: z + 0.015 }));
  for (const [i, factor] of [[-1, '道'], [1, '具']] as const) {
    const letter = canvasTex(64, 64, (context, width2, height) => {
      context.fillStyle = '#F4F1EA'; context.font = `800 46px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(factor, width2 / 2, height / 2 + 2);
    });
    const mesh3 = add(cellar, new Mesh(new PlaneGeometry(0.22, 0.22), new MeshLambertMaterial({ map: letter.tex, transparent: true })));
    mesh3.position.set(x + i * span / 3, ny, z + 0.012);
  }
  lantern({ parent: cellar, x: time.x1 + 0.6, y: CY + 2.2, z: CRAFT.z0 + 0.15, red: true });
  // (its back doorway's, from Mama Moray's dining wing, is hers: resto.ts)

  // a tansu chest in the corner by the counter, dark wood with black iron: a long drawer over two short ones over another
  // long one, iron pulls on round plates, corner plates, a lock plate, and a carrying ring on each end; a lucky cat on
  // it, waving the customers in
  const ch = add(cellar, new Group()); ch.position.set(TANSU.x, CY, TANSU.z);
  const TW = 0.9, TH = 0.66, TD = 0.42, front = TD / 2 + 0.006, ARC = new TorusGeometry(0.035, 0.008, 4, 10, Math.PI);
  box({ parent: ch, color: 0x3A1C12, x: 0, y: 0.03, z: 0, sx: TW - 0.06, sy: 0.06, sz: TD - 0.06 });
  box({ parent: ch, color: 0x5A2E1C, x: 0, y: 0.06 + TH / 2, z: 0, sx: TW, sy: TH, sz: TD });
  box({ parent: ch, color: 0x4A2416, x: 0, y: 0.08 + TH, z: 0, sx: TW + 0.04, sy: 0.04, sz: TD + 0.04 });
  for (const [dx, y, width2, pulls] of [[0, 0.58, 0.84, [-0.22, 0.22]], [-0.215, 0.38, 0.41, [0]], [0.215, 0.38, 0.41, [0]], [0, 0.17, 0.84, [-0.22, 0.22]]] as const) {
    box({ parent: ch, color: 0x6E3A24, x: dx, y, z: front, sx: width2, sy: 0.17, sz: 0.012 });
    for (const px of pulls) {
      const plate = add(ch, mesh({ geo: G.cyl, material: BLACK_IRON, x: dx + px, y, z: front + 0.008 })); plate.scale.set(0.03, 0.006, 0.03); plate.rotation.x = Math.PI / 2;
      add(ch, mesh({ geo: ARC, material: BLACK_IRON, x: dx + px, y: y + 0.005, z: front + 0.018 })).rotation.z = Math.PI;
    }
  }
  box({ parent: ch, color: BLACK_IRON, x: 0, y: 0.58, z: front + 0.008, sx: 0.1, sy: 0.09, sz: 0.008 });
  box({ parent: ch, color: 0xC9A23A, x: 0, y: 0.58, z: front + 0.013, sx: 0.02, sy: 0.035, sz: 0.004, cast: false });
  for (const sx of [-1, 1]) for (const y of [0.09, TH + 0.03]) box({ parent: ch, color: BLACK_IRON, x: sx * (TW / 2 - 0.035), y, z: front + 0.01, sx: 0.08, sy: 0.06, sz: 0.008 });
  for (const sx of [-1, 1]) add(ch, mesh({ geo: new TorusGeometry(0.06, 0.012, 4, 12), material: BLACK_IRON, x: sx * (TW / 2 + 0.012), y: 0.5, z: 0 })).rotation.y = Math.PI / 2;
  {
    // (the cat: white, sat up, a red collar with a gold bell, its left paw raised)
    const cx = TANSU.x + 0.22, cy = offsetY + 0.1 + TH, cz = TANSU.z + 0.05;
    build.add({ geo: K.ball, color: PORCELAIN, x: cx, y: cy + 0.11, z: cz, rot: null, scale: [0.1, 0.12, 0.09] });
    build.add({ geo: K.ball, color: PORCELAIN, x: cx, y: cy + 0.29, z: cz + 0.01, rot: null, scale: [0.095, 0.085, 0.085] });
    for (const scale4 of [-1, 1]) build2.add({ geo: G.cone, color: PORCELAIN, x: cx + scale4 * 0.06, y: cy + 0.37, z: cz, rot: [0, 0, -scale4 * 0.3], scale: [0.03, 0.06, 0.025] });
    for (const scale5 of [-1, 1]) build2.add({ geo: G.cone, color: 0xE07A7A, x: cx + scale5 * 0.058, y: cy + 0.365, z: cz + 0.012, rot: [0, 0, -scale5 * 0.3], scale: [0.017, 0.04, 0.01] });
    build2.add({ geo: K.ring, color: LACQUER_RED, x: cx, y: cy + 0.205, z: cz + 0.005, rot: [Math.PI / 2, 0, 0], scale: [0.075, 0.075, 0.3] });
    build2.add({ geo: K.dot, color: 0xE8C14A, x: cx, y: cy + 0.19, z: cz + 0.08, rot: null, scale: 0.022 });
    build2.add({ geo: K.ball, color: PORCELAIN, x: cx - 0.09, y: cy + 0.3, z: cz + 0.03, rot: null, scale: [0.035, 0.05, 0.035] });
    build2.add({ geo: K.ball, color: PORCELAIN, x: cx + 0.06, y: cy + 0.09, z: cz + 0.08, rot: null, scale: [0.03, 0.03, 0.035] });
    for (const scale6 of [-1, 1]) build2.add({ geo: K.dot, color: 0x1E1812, x: cx + scale6 * 0.035, y: cy + 0.3, z: cz + 0.083, rot: null, scale: [0.012, 0.006, 0.006] });
  }

  // crates of crockery against the north wall, two piles of them, each branded on its end with the potters' 器 in a
  // red ring and their marks; straw packing in the top ones, and bowls showing in it
  const brand = canvasTex(128, 48, (context, width3, height) => {
    context.fillStyle = '#B88A5C'; context.fillRect(0, 0, width3, height);
    context.fillStyle = 'rgba(70,40,20,.35)'; for (const y of [15, 31]) context.fillRect(0, y, width3, 2);
    context.strokeStyle = '#A32A1E'; context.lineWidth = 3; context.beginPath(); context.arc(width3 / 2, height / 2, 17, 0, Math.PI * 2); context.stroke();
    context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillStyle = '#A32A1E'; context.font = `800 26px ${FONT}`; context.fillText('器', width3 / 2, height / 2 + 1);
    context.fillStyle = '#2A1A12'; context.font = `800 15px ${FONT}`; context.fillText('有田', 22, height / 2 + 1); context.fillText('瀬戸', width3 - 22, height / 2 + 1);
  });
  const ends: Matrix4[] = [];
  const crate = ({ x, y, z, turn, top }: { x: number; y: number; z: number; turn: number; top: boolean }) => {
    const group = add(cellar, new Group()); group.position.set(x, CY + y, z); group.rotation.y = turn;
    box({ parent: group, color: 0xA87B50, x: 0, y: 0.1, z: 0, sx: 0.62, sy: 0.2, sz: 0.42 });
    box({ parent: group, color: 0x8C6440, x: 0, y: 0.1, z: -0.212, sx: 0.64, sy: 0.2, sz: 0.012, cast: false });
    box({ parent: group, color: top ? 0xC9B271 : 0x2A1E17, x: 0, y: 0.199, z: 0, sx: 0.56, sy: 0.004, sz: 0.36, cast: false });
    if (top) for (const [dx, dz, color2] of [[-0.16, -0.05, PORCELAIN], [0.04, 0.06, INDIGO], [0.19, -0.07, PORCELAIN]] as const) {
      add(group, mesh({ geo: BOWL, material: color2, x: dx, y: 0.2, z: dz })).scale.set(0.09, 0.05, 0.09);
    }
    ends.push(placed({ x, y: CY + y, z, turn }).multiply(placed({ x: 0, y: 0.1, z: 0.213 })));
  };
  for (const [y, turn, top] of [[0, 0, false], [0.2, 0.03, false], [0.4, -0.04, true]] as const) crate({ x: CRATES.x - 0.33, y, z: CRATES.z, turn, top });
  for (const [y, turn, top] of [[0, -0.02, false], [0.2, 0.08, true]] as const) crate({ x: CRATES.x + 0.34, y, z: CRATES.z + 0.01, turn, top });
  pictures(new PlaneGeometry(0.6, 0.19), brand.tex, ends);

  // under the shop's sign, a pallet of donabe: clay pots, dark brown glaze running cream round the lid, a knob on top,
  // and a price tag on a string
  build.add({ geo: G.box, color: WOOD_DARK, x: DONABE.x, y: offsetY + 0.04, z: DONABE.z, rot: null, scale: [1.0, 0.08, 0.5] });
  for (const [dx, scale7] of [[-0.27, 1], [0.27, 0.88]] as const) {
    const x = DONABE.x + dx, y = offsetY + 0.08;
    build.add({ geo: K.ball, color: CLAY_GLAZE, x, y: y + 0.13 * scale7, z: DONABE.z, rot: null, scale: [0.22 * scale7, 0.14 * scale7, 0.22 * scale7] });
    build.add({ geo: K.dome, color: 0x6E4A34, x, y: y + 0.19 * scale7, z: DONABE.z, rot: null, scale: [0.2 * scale7, 0.09 * scale7, 0.2 * scale7] });
    build2.add({ geo: K.ring, color: 0xD8C8A8, x, y: y + 0.195 * scale7, z: DONABE.z, rot: [Math.PI / 2, 0, 0], scale: [0.2 * scale7, 0.2 * scale7, 0.3] });
    build2.add({ geo: K.ball, color: 0xD8C8A8, x, y: y + 0.29 * scale7, z: DONABE.z, rot: null, scale: [0.035, 0.025, 0.035] });
    for (const entry of [-1, 1]) build2.add({ geo: G.box, color: CLAY_GLAZE, x: x + entry * 0.22 * scale7, y: y + 0.15 * scale7, z: DONABE.z, rot: null, scale: [0.05, 0.03, 0.08] });
    build2.add({ geo: G.box, color: 0xF4F1EA, x: x + 0.1 * scale7, y: y + 0.12 * scale7, z: DONABE.z + 0.22 * scale7, rot: [0, 0, 0.2], scale: [0.06, 0.035, 0.004] });
  }

  // shelves of crockery along the east wall: donburi, rice bowls in stacks, plates, teapots and sake flasks
  {
    const sx = SHELF.x, sz = SHELF.z, loser = 1.74, DEP = 0.44;
    for (const ex of [-1, 1]) for (const ez of [-1, 1]) build.add({ geo: G.box, color: WOOD_DARK, x: sx + ex * (DEP / 2 - 0.02), y: offsetY + 0.9, z: sz + ez * (loser / 2 - 0.02), rot: null, scale: [0.04, 1.8, 0.04] });
    const shelves = [0.12, 0.6, 1.08, 1.56];
    for (const y of shelves) build.add({ geo: G.box, color: WOOD, x: sx, y: offsetY + y, z: sz, rot: null, scale: [DEP, 0.03, loser] });
    build.add({ geo: G.box, color: shade(WOOD_DARK, 0.8), x: sx + DEP / 2 - 0.01, y: offsetY + 0.9, z: sz, rot: null, scale: [0.02, 1.7, loser - 0.04] });
    const on = (factor2: number) => offsetY + shelves[factor2] + 0.015;
    [-0.6, -0.2, 0.2, 0.6].forEach((dz, i) => stack({ x: sx - 0.03, y: on(0), z: sz + dz, count: 3, color: i % 2 ? 0x1E1E22 : LACQUER_RED, radius: 0.14 }));
    [-0.66, -0.33, 0, 0.33, 0.66].forEach((dz, i) => stack({ x: sx - 0.04, y: on(1), z: sz + dz, count: 4, color: [PORCELAIN, INDIGO, 0x8FB8A0][i % 3], radius: 0.1 }));
    for (const dz of [-0.55, 0.05]) plates({ x: sx - 0.02, y: on(2), z: sz + dz, count: 6, color: dz < 0 ? PORCELAIN : 0x8FB8A0, radius: 0.15 });
    for (const dz of [-0.25, 0.4, 0.68]) {
      const x = sx - 0.04, y = on(2), z = sz + dz;
      build.add({ geo: K.ball, color: dz > 0.5 ? 0x5A3A2A : 0x2E4A3A, x, y: y + 0.08, z, rot: null, scale: [0.09, 0.08, 0.09] });
      build2.add({ geo: K.dot, color: 0x1E1E22, x, y: y + 0.165, z, rot: null, scale: 0.02 });
      build2.add({ geo: G.cyl, color: dz > 0.5 ? 0x5A3A2A : 0x2E4A3A, x: x - 0.1, y: y + 0.1, z, rot: [0, 0, 0.9], scale: [0.015, 0.09, 0.015] });
      build2.add({ geo: G.cyl, color: WOOD_DARK, x, y: y + 0.09, z: z + 0.1, rot: [Math.PI / 2, 0, 0], scale: [0.012, 0.09, 0.012] });
    }
    for (let i = 0; i < 6; i++) {
      const x = sx - 0.05 + (i % 2) * 0.08, y = on(3), z = sz - 0.68 + i * 0.27;
      build.add({ geo: K.ball, color: i % 3 === 1 ? INDIGO : PORCELAIN, x, y: y + 0.08, z, rot: null, scale: [0.06, 0.08, 0.06] });
      build2.add({ geo: G.cyl, color: i % 3 === 1 ? INDIGO : PORCELAIN, x, y: y + 0.18, z, rot: null, scale: [0.022, 0.06, 0.022] });
    }
    // (a price card hung off each shelf's edge)
    for (const [factor2, dz] of [[0, -0.4], [1, 0.16], [2, -0.25], [3, 0.4]] as const) {
      build2.add({ geo: G.box, color: 0xF4F1EA, x: sx - DEP / 2 - 0.004, y: offsetY + shelves[factor2] - 0.035, z: sz + dz, rot: null, scale: [0.004, 0.05, 0.09] });
      build2.add({ geo: K.dot, color: 0xC0392B, x: sx - DEP / 2 - 0.007, y: offsetY + shelves[factor2] - 0.035, z: sz + dz - 0.025, rot: null, scale: 0.01 });
    }
  }

  // the showcase in the middle of the shop: a wooden cabinet with a glass case on it, and in the case, on white steps,
  // food samples (the wax and plastic dishes Kappabashi is known for): a bowl of ramen, a board of nigiri, an omurice,
  // a plate of tempura and a parfait, each with its price card
  {
    const x0 = SHOWCASE.x, z0 = SHOWCASE.z, loser2 = 1.7, DEP = 0.6, BASE = 0.7, GH = 0.36;
    build.add({ geo: G.box, color: 0x2A1810, x: x0, y: offsetY + 0.04, z: z0, rot: null, scale: [loser2 - 0.06, 0.08, DEP - 0.06] });
    build.add({ geo: rbox({ width: loser2, height: BASE - 0.08, depth: DEP, radius: 0.02 }), color: 0x4A2416, x: x0, y: offsetY + 0.08 + (BASE - 0.08) / 2, z: z0 });
    for (const dx of [-0.56, 0, 0.56]) build2.add({ geo: rbox({ width: 0.5, height: BASE - 0.26, depth: 0.012, radius: 0.004 }), color: 0x5E3020, x: x0 + dx, y: offsetY + 0.08 + (BASE - 0.08) / 2, z: z0 + DEP / 2 + 0.006 });
    build.add({ geo: rbox({ width: loser2 + 0.04, height: 0.03, depth: DEP + 0.04, radius: 0.01 }), color: HINOKI, x: x0, y: offsetY + BASE + 0.015, z: z0 });
    // (the white steps: a low front one, a higher back one)
    const state = offsetY + BASE + 0.03;
    build.add({ geo: G.box, color: 0xF4F4EE, x: x0, y: state + 0.02, z: z0 + 0.1, rot: null, scale: [loser2 - 0.08, 0.04, 0.3] });
    build.add({ geo: G.box, color: 0xF4F4EE, x: x0, y: state + 0.06, z: z0 - 0.14, rot: null, scale: [loser2 - 0.08, 0.12, 0.22] });
    const front = state + 0.04, back = state + 0.12;
    // (ramen: a red bowl, the broth, noodles, a halved egg, chashu, a slice of naruto and a sheet of nori)
    {
      const x = x0 - 0.6, z = z0 + 0.1, y = front;
      build.add({ geo: BOWL, color: LACQUER_RED, x, y: y + 0.045, z, rot: null, scale: [0.13, 0.09, 0.13] });
      build2.add({ geo: G.cyl, color: 0xC98A4A, x, y: y + 0.085, z, rot: null, scale: [0.115, 0.006, 0.115] });
      for (const [dx, dz] of [[-0.04, -0.03], [0, 0.03], [0.04, -0.02]]) build2.add({ geo: G.box, color: 0xF1D57A, x: x + dx, y: y + 0.09, z: z + dz, rot: [0, dx * 9, 0], scale: [0.09, 0.008, 0.012] });
      build2.add({ geo: K.ball, color: 0xF4F1EA, x: x + 0.05, y: y + 0.095, z: z + 0.045, rot: null, scale: [0.03, 0.015, 0.022] });
      build2.add({ geo: K.dot, color: 0xF2A33A, x: x + 0.05, y: y + 0.106, z: z + 0.045, rot: null, scale: [0.014, 0.006, 0.012] });
      build2.add({ geo: G.cyl, color: 0x9A5A3A, x: x - 0.05, y: y + 0.093, z: z + 0.04, rot: null, scale: [0.04, 0.008, 0.04] });
      build2.add({ geo: G.cyl, color: 0xF4EDE8, x: x - 0.03, y: y + 0.094, z: z - 0.06, rot: null, scale: [0.025, 0.006, 0.025] });
      build2.add({ geo: G.box, color: 0x1F3A2A, x: x + 0.02, y: y + 0.13, z: z - 0.1, rot: [0.25, 0, 0], scale: [0.07, 0.09, 0.004] });
    }
    // (nigiri on a little wooden board)
    {
      const x = x0 - 0.18, z = z0 - 0.14, y = back;
      build.add({ geo: G.box, color: HINOKI, x, y: y + 0.015, z, rot: null, scale: [0.34, 0.03, 0.14] });
      [0xFF8A5C, 0xD8394B, 0xFFD24A, 0xFF8A5C].forEach((color2, i) => {
        const dx = -0.12 + i * 0.08;
        build2.add({ geo: G.box, color: 0xF4F1EA, x: x + dx, y: y + 0.045, z, rot: null, scale: [0.05, 0.03, 0.08] });
        build2.add({ geo: G.box, color: color2, x: x + dx, y: y + 0.065, z, rot: null, scale: [0.058, 0.014, 0.09] });
      });
    }
    // (omurice: an oval plate, the egg, a line of ketchup)
    {
      const x = x0 + 0.12, z = z0 + 0.1, y = front;
      build.add({ geo: G.cyl, color: PORCELAIN, x, y: y + 0.006, z, rot: null, scale: [0.16, 0.012, 0.11] });
      build.add({ geo: K.ball, color: 0xF6D35A, x, y: y + 0.02, z, rot: null, scale: [0.11, 0.05, 0.065] });
      build2.add({ geo: G.box, color: 0xC0392B, x, y: y + 0.07, z, rot: [0, 0.3, 0], scale: [0.12, 0.006, 0.014] });
    }
    // (tempura: two prawns and a leaf on a plate)
    {
      const x = x0 + 0.5, z = z0 + 0.1, y = front;
      build.add({ geo: PLATE, color: 0x2B2B30, x, y: y + 0.006, z, rot: null, scale: [0.13, 1, 0.13] });
      for (const [dz, radius] of [[-0.03, 0.3], [0.04, -0.2]]) {
        build2.add({ geo: K.ball, color: 0xE3A84A, x, y: y + 0.035, z: z + dz, rot: [0, radius, 0], scale: [0.11, 0.028, 0.03] });
        build2.add({ geo: G.cone, color: 0xE0533A, x: x + 0.11 * Math.cos(radius), y: y + 0.04, z: z + dz - 0.11 * Math.sin(radius), rot: [0, radius, -Math.PI / 2], scale: [0.025, 0.04, 0.01] });
      }
      build2.add({ geo: K.ball, color: 0x6E9A4A, x: x - 0.06, y: y + 0.03, z: z - 0.05, rot: null, scale: [0.04, 0.008, 0.03] });
    }
    // (the parfait: a tall glass of layers, cream on top, a cherry and a wafer)
    {
      const x = x0 + 0.42, z = z0 - 0.14, y = back;
      [[0xF4E6C8, 0.05], [0xE89AA8, 0.05], [0x6E3A22, 0.04], [0xF4E6C8, 0.04]].reduce((at, [color2, height]) => {
        build.add({ geo: CUP, color: color2, x, y: at + height / 2, z, rot: null, scale: [0.05 + (at - y) * 0.15, height, 0.05 + (at - y) * 0.15] });
        return at + height;
      }, y);
      build2.add({ geo: K.dome, color: 0xFBF8F0, x, y: y + 0.18, z, rot: null, scale: [0.055, 0.05, 0.055] });
      build2.add({ geo: K.dot, color: 0xC0182B, x, y: y + 0.235, z, rot: null, scale: 0.018 });
      build2.add({ geo: G.box, color: 0xD9A25A, x: x + 0.03, y: y + 0.24, z: z - 0.01, rot: [0, 0, 0.3], scale: [0.012, 0.09, 0.03] });
    }
    // (the price cards along the front step)
    for (const dx of [-0.6, -0.18, 0.12, 0.42, 0.5]) build2.add({ geo: G.box, color: 0xFFFDF5, x: x0 + dx, y: front + 0.02, z: z0 + 0.235, rot: [-0.3, 0, 0], scale: [0.08, 0.04, 0.004] });
    // (the glass case on it, in a chrome frame)
    const gy = offsetY + BASE + 0.03;
    for (const ex of [-1, 1]) for (const ez of [-1, 1]) build2.add({ geo: G.box, color: 0xD5DEE5, x: x0 + ex * (loser2 / 2 - 0.01), y: gy + GH / 2, z: z0 + ez * (DEP / 2 - 0.01), rot: null, scale: [0.02, GH, 0.02] });
    for (const scale8 of [-1, 1]) {
      build2.add({ geo: G.box, color: 0xD5DEE5, x: x0, y: gy + GH, z: z0 + scale8 * (DEP / 2 - 0.01), rot: null, scale: [loser2, 0.02, 0.02] });
      build2.add({ geo: G.box, color: 0xD5DEE5, x: x0 + scale8 * (loser2 / 2 - 0.01), y: gy + GH, z: z0, rot: null, scale: [0.02, 0.02, DEP] });
    }
    add(cellar, mesh({ geo: G.box, material: SHOP_GLASS, x: x0, y: gy + GH / 2, z: z0 })).scale.set(loser2 - 0.02, GH, DEP - 0.02);
  }

  // along the south wall: two towers of bamboo steamers (seiro), lidded; stock pots, one on another, and a stack of
  // yukihira pans with their wooden handles; and a crock of long wooden spoons, ladles and cooking chopsticks
  for (const [dx, count2] of [[-0.3, 5], [0.3, 3]] as const) {
    const x = STEAMERS.x + dx, z = STEAMERS.z;
    for (let i = 0; i < count2; i++) {
      build.add({ geo: POT_BODY, color: BAMBOO, x, y: offsetY + 0.05 + i * 0.1, z, rot: null, scale: [0.22, 0.09, 0.22] });
      build2.add({ geo: K.ring, color: BAMBOO_DARK, x, y: offsetY + 0.095 + i * 0.1, z, rot: [Math.PI / 2, 0, 0], scale: [0.222, 0.222, 0.2] });
    }
    build.add({ geo: K.dome, color: BAMBOO, x, y: offsetY + count2 * 0.1, z, rot: null, scale: [0.22, 0.05, 0.22] });
    build2.add({ geo: G.cyl, color: BAMBOO_DARK, x, y: offsetY + count2 * 0.1 + 0.05, z, rot: null, scale: [0.04, 0.02, 0.04] });
  }
  {
    const x = POTS.x, z = POTS.z;
    const pot = ({ px, y, radius: radius2, height }: { px: number; y: number; radius: number; height: number }) => {
      build.add({ geo: POT_BODY, color: POT_STEEL, x: px, y: y + height / 2, z, rot: null, scale: [radius2, height, radius2] });
      build2.add({ geo: K.ring, color: shade(POT_STEEL, 0.85), x: px, y: y + height, z, rot: [Math.PI / 2, 0, 0], scale: [radius2, radius2, 0.2] });
      for (const entry2 of [-1, 1]) build2.add({ geo: G.box, color: shade(POT_STEEL, 0.8), x: px + entry2 * (radius2 + 0.02), y: y + height * 0.8, z, rot: null, scale: [0.04, 0.02, 0.08] });
      return y + height;
    };
    const lid = (px: number, y: number, radius2: number) => {
      build.add({ geo: K.dome, color: POT_STEEL, x: px, y, z, rot: null, scale: [radius2, 0.05, radius2] });
      build2.add({ geo: K.dot, color: 0x1E1E22, x: px, y: y + 0.055, z, rot: null, scale: [0.03, 0.015, 0.03] });
    };
    lid(x - 0.38, pot({ px: x - 0.38, y: offsetY, radius: 0.25, height: 0.42 }), 0.25);
    lid(x + 0.12, pot({ px: x + 0.12, y: pot({ px: x + 0.12, y: offsetY, radius: 0.2, height: 0.28 }), radius: 0.16, height: 0.22 }), 0.16);
    for (let i = 0; i < 3; i++) {
      const y = offsetY + 0.035 + i * 0.05, radius2 = 0.13 - i * 0.012, turn = 0.5 - i * 0.35;
      build.add({ geo: POT_BODY, color: ALUMINIUM, x: x + 0.52, y, z, rot: null, scale: [radius2, 0.06, radius2] });
      build2.add({ geo: G.cyl, color: WOOD, x: x + 0.52 + Math.sin(turn) * (radius2 + 0.09), y: y + 0.02, z: z + Math.cos(turn) * (radius2 + 0.09), rot: [Math.PI / 2, turn, 0], scale: [0.016, 0.18, 0.016] });
    }
  }
  {
    const x = CROCK.x, z = CROCK.z;
    build.add({ geo: tube({ top: 0.17, bottom: 0.14, height: 0.42, sides: 14 }), color: 0x6E3A22, x, y: offsetY + 0.21, z });
    build2.add({ geo: K.ring, color: 0xD8C8A8, x, y: offsetY + 0.36, z, rot: [Math.PI / 2, 0, 0], scale: [0.165, 0.165, 0.4] });
    // (standing in it, leaning out a little each: wooden spoons, a ladle, a spatula and a bundle of long chopsticks)
    for (const [dx, dz, lean, turn, factor3] of [
      [-0.06, -0.04, 0.12, 0.4, 'spoon'], [0.05, -0.05, 0.1, 2.2, 'spoon'], [0.04, 0.05, 0.16, -0.8, 'ladle'],
      [-0.05, 0.05, 0.14, 3.6, 'spatula'], [0, 0, 0.05, 1.2, 'sticks'],
    ] as const) {
      const ox = Math.sin(turn) * lean, oz = Math.cos(turn) * lean, len = factor3 === 'sticks' ? 0.62 : 0.56;
      const rot: [number, number, number] = [oz, 0, -ox];
      const tx = x + dx + ox * len, tz = z + dz + oz * len, ty = offsetY + 0.15 + len;
      if (factor3 === 'sticks') for (const entry2 of [-0.012, 0, 0.012]) build2.add({ geo: G.box, color: 0xD9B98A, x: x + dx + entry2 + ox * len / 2, y: offsetY + 0.15 + len / 2, z: z + dz + oz * len / 2, rot, scale: [0.008, len, 0.008] });
      else build2.add({ geo: G.cyl, color: factor3 === 'ladle' ? POT_STEEL : 0xC9A06A, x: x + dx + ox * len / 2, y: offsetY + 0.15 + len / 2, z: z + dz + oz * len / 2, rot, scale: [0.012, len, 0.012] });
      if (factor3 === 'spoon') build.add({ geo: K.ball, color: 0xC9A06A, x: tx, y: ty + 0.02, z: tz, rot, scale: [0.035, 0.06, 0.015] });
      if (factor3 === 'ladle') build.add({ geo: K.ball, color: POT_STEEL, x: tx, y: ty + 0.02, z: tz, rot, scale: [0.05, 0.035, 0.05] });
      if (factor3 === 'spatula') build.add({ geo: G.box, color: 0xC9A06A, x: tx, y: ty + 0.03, z: tz, rot, scale: [0.08, 0.1, 0.012] });
    }
  }

  add(cellar, build.mesh());
  add(cellar, build2.mesh({ cast: false }));
});

// ---------- the grow room: dark earth, damp walls, and glowing toadstools in the corners ----------
later(() => {
  const SPORE = glow(0x9CE6C8, 0x2E9C7A);
  for (const [x, z] of [[GROW.x0 + 0.4, GROW.z0 + 0.5], [GROW.x1 - 0.4, GROW.z0 + 0.5], [GROW.x1 - 0.4, GROW.z1 - 0.6], [GROW.x0 + 0.5, GROW.z1 - 2.2]]) {
    for (let i = 0; i < 4; i++) {
      const angle = i * 1.7, radius = 0.15 + i * 0.07;
      add(parts.grow, mesh({ geo: G.cyl, material: 0xE6DCC8, x: x + Math.cos(angle) * radius, y: CY + 0.08 + i * 0.03, z: z + Math.sin(angle) * radius })).scale.set(0.03, 0.16 + i * 0.05, 0.03);
      add(parts.grow, mesh({ geo: G.sphere, material: SPORE, x: x + Math.cos(angle) * radius, y: CY + 0.18 + i * 0.06, z: z + Math.sin(angle) * radius })).scale.set(0.09, 0.05, 0.09);
    }
  }
  // two water pipes down the back wall, either side of its sign: iron, flanged at the joints, coming out of the wall up
  // high and stopping over a bucket that catches what drips
  const z = GROW.z0 + 0.15;
  for (const x of [GROW.x0 + 1.2, GROW.x1 - 1.2]) {
    add(parts.grow, mesh({ geo: G.cyl, material: STEEL_DARK, x, y: CY + 2.2, z })).scale.set(0.05, 3.7, 0.05);
    add(parts.grow, mesh({ geo: G.cyl, material: STEEL_DARK, x, y: CY + 4.05, z: z - 0.25, cast: false })).rotation.x = Math.PI / 2;
    parts.grow.children[parts.grow.children.length - 1].scale.set(0.05, 0.5, 0.05);
    for (const y of [1.2, 2.4, 3.6]) add(parts.grow, mesh({ geo: G.cyl, material: IRON, x, y: CY + y, z, cast: false })).scale.set(0.075, 0.06, 0.075);
    add(parts.grow, mesh({ geo: G.sphere, material: STEEL_DARK, x, y: CY + 4.05, z, cast: false })).scale.setScalar(0.07);
    add(parts.grow, mesh({ geo: G.cyl, material: WOOD, x, y: CY + 0.13, z: z + 0.02, cast: true })).scale.set(0.16, 0.26, 0.16);
    add(parts.grow, mesh({ geo: G.cyl, material: 0x3E5A66, x, y: CY + 0.255, z: z + 0.02, cast: false })).scale.set(0.14, 0.01, 0.14);
  }
});

// ---------- the Undertow: the Family's club ----------
// A dark club dug out of the rock in front of the arena, after a gangster's bar in a city's undercity: near-black boards,
// iron and neon. The way in is the out-of-order stall in Mama Moray's restroom out front: its back is the doorman's
// door (southDoor.ts, doorway.ts). Laid out as a jazz club and a speakeasy are: along its back,
// under a tall dark wall, the long bar at the west end (its front lit by tubes of amber and pink, bottles lit from under
// their shelves in front of a gilt-framed mirror, lamps hung low along it, the club's name over it), then three pointed
// iron arches hung with red velvet, iron columns between them with teal lamps at their tops, and the bandstand across
// them, the dance floor in front of it and the audience's little lamp-lit tables fanned round that; red leather booths
// along the west and south walls; and at the back, behind a brass rail, a green-carpeted lounge. Through a doorway in
// the west wall, Hammerhead Harry
// has an office of his own, a bookkeeper's back room: his desk, filing cabinets and shelves of ledgers, a safe, his
// bookkeeper's corner, and a board of IOUs pinned up behind him. Through another doorway in it, south of the office,
// Three-Card Tommy has a card room of his own: sat behind a half-moon card table by a green-shaded lamp, a folding screen
// behind him and his card on an easel by it. Round the room: a high table by the bar, a round table in the lounge,
// barrels in its corner, a bill on an easel inside the doors, the low walls panelled in warm wood with little lamps along
// their tops, and a pink tube along the front wall. (The barman and the regulars: regulars.ts; the band: band.ts; the
// locals who fill the place: crowd.ts.)
/** The club's stools (for walking round). */
const DEN_STOOLS: XZ[] = [];
later(() => {
  /** The club's neon and lamps: teal, pink, amber and green tubes. */
  const TEAL = glow(0xA8F7F0, 0x2FC9C0), PINK = glow(0xFFA8D0, 0xFF2E86), AMBER = glow(0xFFE2A8, 0xFFA43A), GREEN = glow(0xA8FFBA, 0x2EE070);
  /** A lamp's warm glow: the booths' and the audience's table lamps, and the lamps on the low walls. */
  const BOOTH_LAMP = glow(0xFFD8B0, 0xE08A3A);
  /** Red velvet, in folds, cut to a pointed arch (for the curtains in the arches). */
  const velvet = canvasTex(128, 192, (context, width2, height) => {
    const spring = height * (1 - 1.5 / 2.55);
    context.beginPath(); context.moveTo(0, height); context.lineTo(0, spring);
    context.quadraticCurveTo(0, spring * 0.25, width2 / 2, 0); context.quadraticCurveTo(width2, spring * 0.25, width2, spring); context.lineTo(width2, height); context.closePath();
    context.clip();
    const canvasGradient = context.createLinearGradient(0, 0, width2, 0);
    for (let i = 0; i <= 8; i++) canvasGradient.addColorStop(i / 8, i % 2 ? '#5A0F1C' : '#8E1E2E');
    context.fillStyle = canvasGradient; context.fillRect(0, 0, width2, height);
    const top = context.createLinearGradient(0, 0, 0, height);
    top.addColorStop(0, 'rgba(10,0,4,.55)'); top.addColorStop(0.4, 'rgba(10,0,4,0)'); top.addColorStop(1, 'rgba(10,0,4,.35)');
    context.fillStyle = top; context.fillRect(0, 0, width2, height);
  });
  /** The bill on the easel inside the doors. */
  const tonight = canvasTex(184, 264, (context, width2, height) => {
    context.fillStyle = '#1A1218'; context.fillRect(0, 0, width2, height);
    context.strokeStyle = '#C9A23A'; context.lineWidth = 4; context.strokeRect(8, 8, width2 - 16, height - 16);
    context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillStyle = '#F2E2B0'; context.font = `800 18px ${FONT}`; context.fillText('TONIGHT', width2 / 2, 38);
    context.fillStyle = '#FF7AB8'; context.font = `800 34px ${FONT}`; context.fillText('VELVET', width2 / 2, 96);
    context.fillStyle = '#F2E2B0'; context.font = `800 16px ${FONT}`; context.fillText('& THE', width2 / 2, 134);
    context.font = `800 28px ${FONT}`; context.fillText('LOW TIDE', width2 / 2, 166);
    context.fillStyle = '#C9A23A'; context.font = `800 14px ${FONT}`; context.fillText('NO COVER · NO QUESTIONS', width2 / 2, 226);
  });
  /** The band's name on the front of the bass drum. */
  const drumHead = canvasTex(128, 128, (context, width2) => {
    context.fillStyle = '#F2EEE2'; context.beginPath(); context.arc(width2 / 2, width2 / 2, width2 / 2, 0, Math.PI * 2); context.fill();
    context.strokeStyle = '#8E1E2E'; context.lineWidth = 5; context.beginPath(); context.arc(width2 / 2, width2 / 2, width2 / 2 - 9, 0, Math.PI * 2); context.stroke();
    context.fillStyle = '#8E1E2E'; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.font = `800 15px ${FONT}`; context.fillText('THE', width2 / 2, width2 / 2 - 22);
    context.font = `800 26px ${FONT}`; context.fillText('LOW', width2 / 2, width2 / 2 + 2); context.fillText('TIDE', width2 / 2, width2 / 2 + 28);
  });
  /** VIP, in pink neon, over the door of Eddie's room. */
  const vipSign = canvasTex(160, 64, (context, width2, height) => {
    context.fillStyle = 'rgba(20,10,16,.85)'; rr({ context, x: 4, y: 4, width: width2 - 8, height: height - 8, radius: 10 }); context.fill();
    context.font = `800 40px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.shadowColor = '#FF2E86'; context.shadowBlur = 14; context.fillStyle = '#FFB0D6'; context.fillText('VIP', width2 / 2, height / 2 + 2); context.fillText('VIP', width2 / 2, height / 2 + 2);
  });
  /** A champagne bottle's gold foil. */
  const GOLD_FOIL = glow(0xE8C46A, 0x5A4010);
  /** Eddie's chalkboard of the card: the five bosses down it, and the odds he's giving on each. */
  const theCard = canvasTex(192, 128, (context, width2, height) => {
    context.fillStyle = '#5A3A22'; context.fillRect(0, 0, width2, height);
    context.fillStyle = '#1F2A24'; context.fillRect(7, 7, width2 - 14, height - 14);
    context.fillStyle = '#E8E4D8'; context.font = `800 17px ${FONT}`; context.textAlign = 'center'; context.fillText('THE CARD', width2 / 2, 26);
    context.font = `600 14px ${FONT}`;
    [`${FACE.octopus} 2-1`, `${FACE.crab} 3-1`, `${FACE.catfish} 4-1`, `${FACE.shark} 6-1`, `${FACE.puffer} 10-1`].forEach((text2, i) => { context.textAlign = 'left'; context.fillText(text2, 22 + (i % 2) * 82, 50 + Math.floor(i / 2) * 24); });
    context.strokeStyle = 'rgba(232,228,216,.5)'; context.lineWidth = 2; context.beginPath(); context.moveTo(20, 33); context.lineTo(width2 - 20, 33); context.stroke();
  });
  /** Harry's board: cork, with IOUs pinned all over it. */
  const iouBoard = canvasTex(192, 112, (context, width2, height) => {
    context.fillStyle = '#6A4A2A'; context.fillRect(0, 0, width2, height);
    context.fillStyle = '#B88A55'; context.fillRect(6, 6, width2 - 12, height - 12);
    const hash = (i: number) => { const x = Math.sin(i * 45.7) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < 14; i++) {
      const x = 14 + hash(i) * (width2 - 54), y = 12 + hash(i + 20) * (height - 44);
      context.save(); context.translate(x + 18, y + 13); context.rotate((hash(i + 40) - 0.5) * 0.5);
      context.fillStyle = i % 3 ? '#F4F1EA' : '#E8DDB8'; context.fillRect(-18, -13, 36, 26);
      context.fillStyle = '#4A3A30'; context.font = `700 9px ${FONT}`; context.textAlign = 'center'; context.fillText('IOU', 0, -2);
      context.fillStyle = '#9B2F2A'; context.font = `700 8px ${FONT}`; context.fillText(`🐡${(1 + Math.floor(hash(i + 60) * 9)) * 10}`, 0, 9);
      context.fillStyle = '#C0392B'; context.beginPath(); context.arc(0, -10, 2.4, 0, Math.PI * 2); context.fill();
      context.restore();
    }
  });
  /** Tommy's card, on the easel by his table. */
  const ladySign = canvasTex(128, 80, (context, width2, height) => {
    context.fillStyle = '#C9A877'; context.fillRect(0, 0, width2, height);
    context.fillStyle = '#2A1E18'; context.font = `800 18px ${FONT}`; context.textAlign = 'center'; context.fillText('FIND', width2 / 2, 28); context.fillText('THE LADY', width2 / 2, 52);
    context.fillStyle = '#B23A2E'; context.font = '16px serif'; context.fillText('♥', width2 / 2, 72);
  });
  /** The panels of Tommy's screen: lacquer red in a gold border, a suit on each. */
  const screenPanels = ['♠', '♥', '♣'].map(suit => canvasTex(64, 192, (context, width2, height) => {
    context.fillStyle = '#5A0F1C'; context.fillRect(0, 0, width2, height);
    context.strokeStyle = '#C9A23A'; context.lineWidth = 3; context.strokeRect(5, 5, width2 - 10, height - 10);
    context.lineWidth = 1.5; context.strokeRect(10, 10, width2 - 20, height - 20);
    context.fillStyle = '#E2BC5C'; context.font = '40px serif'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(suit, width2 / 2, height * 0.42);
    context.font = '14px serif'; context.fillText(suit, width2 / 2, height * 0.16); context.fillText(suit, width2 / 2, height * 0.72);
  }).tex);
  const point = parts.den, BRASS = 0xC9A23A, LEATHER = 0x6B1E22, IRONS = 0x262E33, PIPE = 0x3A454C, MAHOGANY = 0x5A2618;
  const face = line(DEN, 'n', 0.3) + 0.07;
  // a brass plate by the way in from the restroom: members only
  box({ parent: point, color: BRASS, x: DEN.x1 - 0.12, y: CY + 1.55, z: CLUB_DOOR.z0 - 0.45, sx: 0.02, sy: 0.14, sz: 0.32, cast: false });
  // ---- the club's back wall: the columns and the three arches, each with its curtain ----
  const cols = [ARCHES[0] - ARCH_HALF, ...ARCHES.map(x => x + ARCH_HALF)];
  for (const x of cols) {
    box({ parent: point, color: IRONS, x, y: CY + DEN_TALL / 2, z: face + 0.05, sx: 0.18, sy: DEN_TALL, sz: 0.1 });
    box({ parent: point, color: IRONS, x, y: CY + 0.15, z: face + 0.08, sx: 0.26, sy: 0.3, sz: 0.16 });
    const ring = add(point, mesh({ geo: new TorusGeometry(0.15, 0.028, 6, 18), material: IRONS, x, y: CY + 2.3, z: face + 0.11 })); ring.castShadow = false;
    add(point, mesh({ geo: new CylinderGeometry(0.12, 0.12, 0.03, 16), material: TEAL, x, y: CY + 2.3, z: face + 0.11 })).rotation.x = Math.PI / 2;
    box({ parent: point, color: TEAL, x, y: CY + 1.65, z: face + 0.115, sx: 0.035, sy: 0.9, sz: 0.035, cast: false });
  }
  /** One side of a pointed arch, from its spring `w` out from the middle (straight up from there) round to its point,
   *  as a tube: an arc of a circle twice as wide as the arch, as a Gothic arch's are, squashed to rise from y0 to y1. */
  const archSide = ({ x, scale: scale2, width: width2, y0, y1, radius }: { x: number; scale: number; width: number; y0: number; y1: number; radius: number }) => {
    const end = Math.PI / 3, pts = Array.from({ length: 8 }, (_, i) => {
      const angle = end * i / 7;
      return new Vector3(x + scale2 * (width2 - 2 * width2 * (1 - Math.cos(angle))), CY + y0 + (y1 - y0) * Math.sin(angle) / Math.sin(end), face + 0.12);
    });
    add(point, mesh({ geo: new TubeGeometry(new CatmullRomCurve3(pts), 16, radius, 6), material: IRONS }));
  };
  const curtain = new MeshLambertMaterial({ map: velvet.tex, alphaTest: 0.5 });
  for (const x of ARCHES) {
    for (const scale2 of [-1, 1]) { archSide({ x, scale: scale2, width: ARCH_HALF - 0.09, y0: 1.5, y1: 2.6, radius: 0.04 }); archSide({ x, scale: scale2, width: ARCH_HALF - 0.25, y0: 1.5, y1: 2.38, radius: 0.018 }); }
    const rose = add(point, mesh({ geo: new TorusGeometry(0.07, 0.014, 5, 14), material: IRONS, x, y: CY + 2.24, z: face + 0.12 })); rose.castShadow = false;
    add(point, new Mesh(new PlaneGeometry(2 * (ARCH_HALF - 0.09), 2.55), curtain)).position.set(x, CY + 1.275, face + 0.02);
  }
  // ---- the bar ----
  // its counter, lit down its front by tubes of amber and pink, a brass rail along its top edge and another at its foot
  const end2 = DEN_BAR, bw = end2.x1 - end2.x0, bx = (end2.x0 + end2.x1) / 2, bz = end2.front - end2.d / 2;
  box({ parent: point, color: 0x221816, x: bx, y: CY + (end2.h - 0.06) / 2, z: bz, sx: bw, sy: end2.h - 0.06, sz: end2.d });
  box({ parent: point, color: 0x2C2522, x: bx, y: CY + end2.h - 0.03, z: bz + 0.03, sx: bw + 0.1, sy: 0.06, sz: end2.d + 0.12 });
  box({ parent: point, color: BRASS, x: bx, y: CY + end2.h - 0.03, z: end2.front + 0.095, sx: bw + 0.1, sy: 0.03, sz: 0.02, cast: false });
  box({ parent: point, color: BRASS, x: bx, y: CY + 0.15, z: end2.front + 0.16, sx: bw - 0.1, sy: 0.03, sz: 0.03, cast: false });
  const tubes = Math.round(bw / 0.42);
  for (let i = 0; i < tubes; i++) box({ parent: point, color: i % 3 === 1 ? PINK : AMBER, x: end2.x0 + (i + 0.5) * bw / tubes, y: CY + end2.h / 2, z: end2.front + 0.015, sx: 0.035, sy: end2.h - 0.3, sz: 0.035, cast: false });
  // a duckboard behind it for the barman to stand on (regulars.ts), so he's seen over his counter
  box({ parent: point, color: 0x1E1614, x: bx, y: CY + 0.11, z: (face + end2.front - end2.d) / 2 + 0.1, sx: bw - 0.1, sy: 0.22, sz: end2.front - end2.d - face - 0.25 });
  // behind it, against the wall: a cabinet, shelves of bottles with slanted green tubes among them, the club's name
  // over them (sign(), with the rooms'), and pipes along the top of the wall, one coming down to the counter
  box({ parent: point, color: 0x1E1614, x: bx, y: CY + 0.45, z: face + 0.14, sx: bw, sy: 0.9, sz: 0.28 });
  // (a back-bar mirror behind the bottles, in a gilt frame, and the shelves lit from under, so the bottles glow)
  box({ parent: point, color: new MeshLambertMaterial({ color: 0x5A6A78, emissive: 0x1A2430 }), x: bx, y: CY + 1.55, z: face + 0.012, sx: bw - 0.5, sy: 0.95, sz: 0.01, cast: false });
  for (const y of [1.06, 2.04]) box({ parent: point, color: BRASS, x: bx, y: CY + y, z: face + 0.02, sx: bw - 0.4, sy: 0.035, sz: 0.02, cast: false });
  for (const x of [end2.x0 + 0.2, end2.x1 - 0.2]) box({ parent: point, color: BRASS, x, y: CY + 1.55, z: face + 0.02, sx: 0.035, sy: 1.0, sz: 0.02, cast: false });
  const SHELF_GLOW = glow(0xFFD9A0, 0xE08A2A);
  const BOTTLES = [0x7A3B1E, 0x2E6A4A, 0xC9A23A, 0x8E2B26, 0x6FA8B8, 0x3E2418, 0xD9C27A];
  const per = Math.round((bw - 0.3) / 0.19);
  for (const [j, y] of [1.2, 1.62].entries()) {
    box({ parent: point, color: 0x2C2522, x: bx, y: CY + y, z: face + 0.12, sx: bw, sy: 0.04, sz: 0.24 });
    box({ parent: point, color: SHELF_GLOW, x: bx, y: CY + y - 0.025, z: face + 0.235, sx: bw - 0.1, sy: 0.012, sz: 0.012, cast: false });
    for (let i = 0; i < per; i++) {
      const x = end2.x0 + 0.15 + (i + (j % 2) * 0.5) * (bw - 0.3) / per;
      add(point, mesh({ geo: G.cyl, material: BOTTLES[(i * 3 + j) % BOTTLES.length], x, y: CY + y + 0.13, z: face + 0.12, cast: false })).scale.set(0.035, 0.22, 0.035);
      add(point, mesh({ geo: G.cyl, material: BOTTLES[(i * 3 + j) % BOTTLES.length], x, y: CY + y + 0.28, z: face + 0.12, cast: false })).scale.set(0.012, 0.08, 0.012);
    }
  }
  for (let i = 0; i < 4; i++) box({ parent: point, color: GREEN, x: end2.x0 + 0.5 + i * (bw - 1) / 3, y: CY + 1.42, z: face + 0.02, sx: 0.03, sy: 0.5, sz: 0.03, cast: false }).rotation.z = i % 2 ? 0.45 : -0.45;
  for (const [y, radius] of [[2.68, 0.05], [2.8, 0.035]] as const) {
    const pipe = add(point, mesh({ geo: G.cyl, material: PIPE, x: bx, y: CY + y, z: face + 0.1 })); pipe.scale.set(radius, bw + 0.3, radius); pipe.rotation.z = Math.PI / 2;
  }
  const drop = end2.x1 - 0.2;
  add(point, mesh({ geo: G.cyl, material: PIPE, x: drop, y: CY + (end2.h + 2.68) / 2, z: face + 0.1 })).scale.set(0.05, 2.68 - end2.h, 0.05);
  add(point, mesh({ geo: new CylinderGeometry(0.07, 0.07, 0.03, 14), material: 0xE8E0CC, x: drop, y: CY + 1.9, z: face + 0.16, cast: false })).rotation.x = Math.PI / 2;
  // the bar's stools, and a lamp hung over its west end
  const stool = (x: number, z: number, height = 0.72) => {
    add(point, mesh({ geo: new CylinderGeometry(0.18, 0.18, 0.03, 14), material: IRONS, x, y: CY + 0.04, z, cast: false }));
    add(point, mesh({ geo: G.cyl, material: IRONS, x, y: CY + height / 2, z })).scale.set(0.03, height, 0.03);
    add(point, mesh({ geo: new CylinderGeometry(0.17, 0.15, 0.07, 14), material: LEATHER, x, y: CY + height + 0.035, z }));
    DEN_STOOLS.push({ x, z });
  };
  for (const point2 of BAR_STOOLS) stool(point2.x, point2.z, 0.78);
  // (lamps hung low along it)
  for (let x = end2.x0 + 0.6; x < end2.x1 - 0.3; x += 1.35) {
    add(point, mesh({ geo: G.rope, material: 0x1B1A1E, x, y: CY + 2.55, z: end2.front - 0.25 })).scale.y = 0.6;
    add(point, mesh({ geo: new CylinderGeometry(0.06, 0.2, 0.16, 14, 1, true), material: IRONS, x, y: CY + 2.2, z: end2.front - 0.25 }));
    add(point, mesh({ geo: G.sphere, material: AMBER, x, y: CY + 2.13, z: end2.front - 0.25 })).scale.setScalar(0.06);
  }
  // ---- the booths round the walls: a high-backed red leather bench either side of a dark table running out from the
  // wall, buttons along their backs, a lamp on the table, and a little brass lamp on the wall over it (the first is the regulars', Doc Murk's) ----
  for (const second of WALL_BOOTHS) {
    const group = add(point, new Group()); group.position.set(second.x, CY, second.z); group.rotation.y = second.into;
    box({ parent: group, color: MAHOGANY, x: 0, y: 0.72, z: BOOTH_TABLE, sx: 0.55, sy: 0.05, sz: 0.95 });
    box({ parent: group, color: IRONS, x: 0, y: 0.36, z: BOOTH_TABLE + 0.1, sx: 0.08, sy: 0.72, sz: 0.08 });
    box({ parent: group, color: IRONS, x: 0, y: 0.02, z: BOOTH_TABLE + 0.1, sx: 0.4, sy: 0.04, sz: 0.3, cast: false });
    for (const sd of [-1, 1]) {
      const x = sd * BOOTH_SEAT;
      box({ parent: group, color: WOOD_DARK, x, y: 0.2, z: 0.5, sx: 0.48, sy: 0.4, sz: 0.98 });
      box({ parent: group, color: LEATHER, x, y: 0.45, z: 0.5, sx: 0.46, sy: 0.12, sz: 0.96 });
      box({ parent: group, color: LEATHER, x: x + sd * 0.25, y: 0.85, z: 0.5, sx: 0.14, sy: 0.9, sz: 1.0 });
      for (let index2 = 0.15; index2 < 0.95; index2 += 0.27) add(group, mesh({ geo: G.sphere, material: 0x4A1216, x: x + sd * 0.18, y: 1.1, z: index2 })).scale.setScalar(0.022);
    }
    add(group, mesh({ geo: new CylinderGeometry(0.045, 0.06, 0.02, 10), material: BRASS, x: 0, y: 0.755, z: BOOTH_TABLE + 0.2, cast: false }));
    add(group, mesh({ geo: G.cyl, material: BRASS, x: 0, y: 0.83, z: BOOTH_TABLE + 0.2, cast: false })).scale.set(0.008, 0.15, 0.008);
    add(group, mesh({ geo: new CylinderGeometry(0.045, 0.085, 0.1, 12, 1, true), material: BOOTH_LAMP, x: 0, y: 0.93, z: BOOTH_TABLE + 0.2, cast: false }));
    add(group, mesh({ geo: G.sphere, material: BOOTH_LAMP, x: 0, y: 1.22, z: 0.06, cast: false })).scale.set(0.06, 0.08, 0.04);
    box({ parent: group, color: BRASS, x: 0, y: 1.22, z: 0.03, sx: 0.12, sy: 0.03, sz: 0.04, cast: false });
  }
  /** A curved banquette round the back of a round table at (0, 0) in `g`, facing +z. */
  const banquette = (object: Object3D) => {
    for (let i = 0; i < 7; i++) {
      const angle = Math.PI * (0.15 + 0.7 * i / 6), radius2 = 0.95, seat = add(object, new Group());
      seat.position.set(-Math.cos(angle) * radius2, 0, -Math.sin(angle) * radius2); seat.rotation.y = Math.PI / 2 - angle;
      box({ parent: seat, color: WOOD_DARK, x: 0, y: 0.2, z: 0, sx: 0.5, sy: 0.4, sz: 0.46 });
      box({ parent: seat, color: LEATHER, x: 0, y: 0.45, z: 0.02, sx: 0.5, sy: 0.12, sz: 0.44 });
      box({ parent: seat, color: LEATHER, x: 0, y: 0.85, z: -0.22, sx: 0.5, sy: 0.8, sz: 0.14 });
    }
  };
  /** A little round table on a pedestal at (0, 0) in `g`, its top `h` up. */
  const pedestal = (object: Object3D, radius2: number, height: number) => {
    add(object, mesh({ geo: new CylinderGeometry(0.24, 0.28, 0.04, 14), material: IRONS, x: 0, y: 0.02, z: 0, cast: false }));
    add(object, mesh({ geo: G.cyl, material: IRONS, x: 0, y: height / 2, z: 0 })).scale.set(0.05, height, 0.05);
    add(object, mesh({ geo: new CylinderGeometry(radius2, radius2, 0.05, 22), material: MAHOGANY, x: 0, y: height, z: 0 }));
  };
  // ---- Slick Eddie's room, through the club's south wall ----
  // over its doorway on the club's side, two brass posts with a velvet rope looped from each to the wall, and over it on
  // the room's, VIP in pink neon; inside, a red carpet with a gold edge, and at its far end his banquette round his
  // table (on it his telephone, the fight card, a stack of chips and a carnation in a glass), his chalkboard of the card
  // on the wall over him, his two bodyguards either side of him (guards.ts); a champagne bucket on a stand by the
  // table, and in the corners by the door a brass standard lamp and a potted palm
  {
    const eddie2 = DESKS.eddie, EB = BOOTHS.eddie, time = DOORS.find(distance2 => distance2.b === 'vip')!, wallZ = line(DEN, 's', 0.3);
    for (const x of [time.x0 - 0.3, time.x1 + 0.3]) {
      const z = wallZ - 0.45;
      add(point, mesh({ geo: new CylinderGeometry(0.11, 0.13, 0.03, 14), material: BRASS, x, y: CY + 0.015, z, cast: false }));
      add(point, mesh({ geo: G.cyl, material: BRASS, x, y: CY + 0.45, z })).scale.set(0.025, 0.9, 0.025);
      add(point, mesh({ geo: G.sphere, material: BRASS, x, y: CY + 0.92, z, cast: false })).scale.setScalar(0.045);
      const rope = new CatmullRomCurve3([compute(x, CY + 0.86, z), compute(x, CY + 0.66, (z + wallZ) / 2), compute(x, CY + 0.84, wallZ - 0.08)]);
      add(point, mesh({ geo: new TubeGeometry(rope, 10, 0.02, 6, false), material: 0x8E1E2E, x: 0, y: 0, z: 0, cast: false }));
    }
    const neon = add(point, new Mesh(new PlaneGeometry(0.9, 0.36), new MeshBasicMaterial({ map: vipSign.tex, transparent: true })));
    neon.position.set((time.x0 + time.x1) / 2, CY + FRAME_H + 0.32, wallZ + 0.1);
    box({ parent: point, color: 0x6A1A1E, x: (VIP.x0 + VIP.x1) / 2, y: CY + 0.012, z: (VIP.z0 + VIP.z1) / 2, sx: VIP.x1 - VIP.x0 - 0.5, sy: 0.02, sz: VIP.z1 - VIP.z0 - 0.5, cast: false });
    box({ parent: point, color: 0xB8862E, x: (VIP.x0 + VIP.x1) / 2, y: CY + 0.01, z: (VIP.z0 + VIP.z1) / 2, sx: VIP.x1 - VIP.x0 - 0.35, sy: 0.02, sz: VIP.z1 - VIP.z0 - 0.35, cast: false });
    // (his table and banquette, turned to face the door)
    const group2 = add(point, new Group()); group2.position.set(eddie2.x, CY, eddie2.z); group2.rotation.y = EB.face;
    banquette(group2); pedestal(group2, eddie2.r, eddie2.h);
    const top = eddie2.h + 0.025;
    box({ parent: group2, color: 0x1B1A1E, x: -0.22, y: top + 0.05, z: -0.1, sx: 0.22, sy: 0.1, sz: 0.16 });
    box({ parent: group2, color: 0x1B1A1E, x: -0.22, y: top + 0.13, z: -0.1, sx: 0.28, sy: 0.05, sz: 0.07 }).rotation.y = 0.15;
    box({ parent: group2, color: 0xEFE3C4, x: 0.1, y: top + 0.005, z: 0.12, sx: 0.3, sy: 0.01, sz: 0.2, cast: false }).rotation.y = -0.25;
    for (let i = 0; i < 5; i++) add(group2, mesh({ geo: G.cyl, material: i % 2 ? 0xC0392B : 0xF4F1EA, x: 0.24, y: top + 0.012 + i * 0.022, z: -0.14 })).scale.set(0.055, 0.02, 0.055);
    add(group2, mesh({ geo: new CylinderGeometry(0.03, 0.025, 0.12, 10), material: glow(0xD8EEF2, 0x203038), x: -0.02, y: top + 0.06, z: -0.22 }));
    add(group2, mesh({ geo: G.cyl, material: 0x2E6A2E, x: -0.02, y: top + 0.17, z: -0.22 })).scale.set(0.005, 0.12, 0.005);
    add(group2, mesh({ geo: G.sphere, material: 0xC8323A, x: -0.02, y: top + 0.24, z: -0.22 })).scale.setScalar(0.03);
    const west = line(VIP, 'w', 0.1) + 0.07;
    const chalk = add(point, new Mesh(new PlaneGeometry(0.9, 0.6), new MeshLambertMaterial({ map: theCard.tex })));
    chalk.position.set(west + 0.06, CY + 1.72, eddie2.z); chalk.rotation.y = Math.PI / 2;
    // (the champagne: a silver bucket on a stand, a bottle's neck up out of the ice)
    const bx = eddie2.x + 0.25, bz = eddie2.z + eddie2.r + 0.55;
    add(point, mesh({ geo: G.cyl, material: 0x8A8F96, x: bx, y: CY + 0.32, z: bz })).scale.set(0.02, 0.64, 0.02);
    add(point, mesh({ geo: new CylinderGeometry(0.16, 0.18, 0.02, 12), material: 0x8A8F96, x: bx, y: CY + 0.01, z: bz, cast: false }));
    add(point, mesh({ geo: new CylinderGeometry(0.13, 0.1, 0.2, 14), material: new MeshLambertMaterial({ color: 0xC9CDD2, emissive: 0x2A2C30 }), x: bx, y: CY + 0.74, z: bz }));
    add(point, mesh({ geo: new CylinderGeometry(0.045, 0.05, 0.16, 10), material: 0x1E4A2A, x: bx + 0.02, y: CY + 0.88, z: bz, cast: false })).rotation.z = -0.2;
    add(point, mesh({ geo: new CylinderGeometry(0.022, 0.03, 0.06, 8), material: GOLD_FOIL, x: bx + 0.04, y: CY + 0.98, z: bz, cast: false })).rotation.z = -0.2;
    // (the lamp, and the palm)
    const lx = VIP.x1 - 0.35, lz = VIP.z0 + 0.35;
    add(point, mesh({ geo: new CylinderGeometry(0.14, 0.16, 0.04, 14), material: BRASS, x: lx, y: CY + 0.02, z: lz, cast: false }));
    add(point, mesh({ geo: G.cyl, material: BRASS, x: lx, y: CY + 0.8, z: lz })).scale.set(0.016, 1.6, 0.016);
    add(point, mesh({ geo: new CylinderGeometry(0.12, 0.2, 0.22, 16, 1, true), material: glow(0xF2C79A, 0x8A4A1A), x: lx, y: CY + 1.66, z: lz }));
    const px = VIP.x1 - 0.42, pz = VIP.z1 - 0.42;
    add(point, mesh({ geo: new CylinderGeometry(0.2, 0.15, 0.36, 12), material: 0x5A2618, x: px, y: CY + 0.18, z: pz }));
    for (let i = 0; i < 6; i++) {
      const angle = i / 6 * Math.PI * 2, frond = box({ parent: point, color: 0x3E7A3E, x: px + Math.sin(angle) * 0.18, y: CY + 0.95, z: pz + Math.cos(angle) * 0.18, sx: 0.12, sy: 0.02, sz: 0.5, cast: false });
      frond.rotation.set(Math.cos(angle) * 0.5, angle, 0);
    }
    add(point, mesh({ geo: G.cyl, material: 0x6E4A2A, x: px, y: CY + 0.6, z: pz })).scale.set(0.035, 0.7, 0.035);
  }
  // ---- the bandstand across the middle and east arches: dark boards up on a plinth, a pink neon line along its lip and
  // its step, footlights along its front; the singer's half-round out from the middle of it, with a spot's beam down
  // onto her and its pool on the boards, and her microphone; and on it the band's grand piano at the west end (its lid
  // up towards the room), the drum kit at the back (THE LOW TIDE on its bass drum) and the vibes beside it (band.ts has
  // the band, and the horns and the bass they hold) ----
  {
    const end3 = BANDSTAND, state = STAGE, top = CY + end3.h, width2 = end3.x1 - end3.x0, distance2 = end3.z1 - end3.z0, mx = (end3.x0 + end3.x1) / 2, mz = (end3.z0 + end3.z1) / 2;
    box({ parent: point, color: 0x231A18, x: mx, y: CY + end3.h / 2, z: mz, sx: width2, sy: end3.h, sz: distance2 });
    box({ parent: point, color: 0x4A2E22, x: mx, y: top + 0.01, z: mz, sx: width2 - 0.06, sy: 0.02, sz: distance2 - 0.06, cast: false });
    for (let x = end3.x0 + 0.3; x < end3.x1 - 0.1; x += 0.5) box({ parent: point, color: 0x3A241C, x, y: top + 0.021, z: mz, sx: 0.015, sy: 0.003, sz: distance2 - 0.08, cast: false });
    box({ parent: point, color: 0x2E211E, x: mx, y: CY + end3.h / 4, z: end3.z1 + 0.15, sx: width2, sy: end3.h / 2, sz: 0.3 });
    box({ parent: point, color: PINK, x: mx, y: top - 0.02, z: end3.z1 + 0.012, sx: width2, sy: 0.025, sz: 0.02, cast: false });
    box({ parent: point, color: PINK, x: mx, y: CY + end3.h / 2 - 0.02, z: end3.z1 + 0.312, sx: width2, sy: 0.022, sz: 0.02, cast: false });
    add(point, mesh({ geo: new CylinderGeometry(state.r, state.r + 0.03, state.h, 32, 1, false, -Math.PI / 2, Math.PI), material: 0x231A18, x: state.x, y: CY + state.h / 2, z: state.z }));
    add(point, mesh({ geo: new CylinderGeometry(state.r - 0.04, state.r - 0.04, 0.02, 32, 1, false, -Math.PI / 2, Math.PI), material: 0x4A2E22, x: state.x, y: top + 0.01, z: state.z, cast: false }));
    const lip = add(point, mesh({ geo: new TorusGeometry(state.r + 0.012, 0.022, 6, 32, Math.PI), material: PINK, x: state.x, y: top - 0.02, z: state.z, cast: false })); lip.rotation.x = Math.PI / 2;
    const bulb = glow(0xFFE8B8, 0xE0A040);
    for (let i = 0; i < 7; i++) {
      const angle2 = -1.2 + 2.4 * i / 6;
      add(point, mesh({ geo: G.sphere, material: bulb, x: state.x + Math.sin(angle2) * (state.r - 0.1), y: top + 0.02, z: state.z + Math.cos(angle2) * (state.r - 0.1), cast: false })).scale.set(0.045, 0.03, 0.045);
    }
    for (let x = end3.x0 + 0.3; x < end3.x1 - 0.1; x += 0.45) {
      if (Math.abs(x - state.x) < state.r + 0.1) continue;
      add(point, mesh({ geo: G.sphere, material: bulb, x, y: top + 0.02, z: end3.z1 - 0.08, cast: false })).scale.set(0.045, 0.03, 0.045);
    }
    const light = { color: 0xFFD2EA, transparent: true, blending: AdditiveBlending, depthWrite: false };
    const sing = { x: state.x, z: state.z + 0.3 };
    const pool = add(point, new Mesh(new CircleGeometry(0.55, 32), new MeshBasicMaterial({ ...light, opacity: 0.22 })));
    pool.position.set(sing.x, top + 0.025, sing.z); pool.rotation.x = -Math.PI / 2;
    const beam = add(point, mesh({ geo: new CylinderGeometry(0.1, 0.55, 2.9, 24, 1, true), material: new MeshBasicMaterial({ ...light, opacity: 0.05, side: DoubleSide }), x: sing.x, y: top + 1.45, z: sing.z, cast: false }));
    beam.renderOrder = 2;
    const mic = { x: state.x + 0.32, z: state.z + 0.62 };
    add(point, mesh({ geo: new CylinderGeometry(0.11, 0.11, 0.02, 12), material: IRONS, x: mic.x, y: top + 0.01, z: mic.z, cast: false }));
    add(point, mesh({ geo: G.cyl, material: 0xB9C2C9, x: mic.x, y: top + 0.55, z: mic.z })).scale.set(0.012, 1.1, 0.012);
    add(point, mesh({ geo: G.sphere, material: 0x2A2A2E, x: mic.x, y: top + 1.13, z: mic.z })).scale.set(0.045, 0.06, 0.045);

    // (the grand: the turtle at its keys at the west end, facing east, its case running east from them, its lid propped
    // up on the side towards the room)
    const PIANO = 0x141216, P0 = BAND.piano, pg = add(point, new Group()); pg.position.set(P0.x, top, P0.z);
    const keysX = 0.3, len = 1.05, wide = 0.74, cy = 0.78;
    box({ parent: pg, color: PIANO, x: keysX + 0.35, y: cy, z: 0, sx: 0.7, sy: 0.24, sz: wide });
    const tail = add(pg, mesh({ geo: new CylinderGeometry(wide / 2, wide / 2, 0.24, 24), material: PIANO, x: keysX + 0.7, y: cy, z: 0 })); tail.scale.x = (len - 0.7) / (wide / 2);
    box({ parent: pg, color: 0x0C0A0E, x: keysX + 0.62, y: cy + 0.125, z: 0, sx: len - 0.12, sy: 0.01, sz: wide - 0.06, cast: false });
    for (const [x, z] of [[keysX + 0.08, -wide / 2 + 0.06], [keysX + 0.08, wide / 2 - 0.06], [keysX + len - 0.15, 0]]) {
      add(pg, mesh({ geo: G.cyl, material: PIANO, x, y: (cy - 0.12) / 2, z })).scale.set(0.035, cy - 0.12, 0.035);
      add(pg, mesh({ geo: G.sphere, material: BRASS, x, y: 0.02, z, cast: false })).scale.setScalar(0.03);
    }
    box({ parent: pg, color: PIANO, x: keysX - 0.06, y: cy - 0.07, z: 0, sx: 0.14, sy: 0.1, sz: wide });
    box({ parent: pg, color: 0xF4F1EA, x: keysX - 0.08, y: cy - 0.01, z: 0, sx: 0.12, sy: 0.025, sz: wide - 0.08, cast: false });
    for (let index3 = 0; index3 < 15; index3++) if (![2, 6, 9, 13].includes(index3 % 14)) box({ parent: pg, color: 0x111114, x: keysX - 0.05, y: cy + 0.01, z: -wide / 2 + 0.08 + index3 * (wide - 0.16) / 14, sx: 0.07, sy: 0.02, sz: 0.022, cast: false });
    box({ parent: pg, color: PIANO, x: keysX + 0.06, y: cy + 0.2, z: 0, sx: 0.02, sy: 0.18, sz: wide * 0.6 }).rotation.z = 0.2;
    const lid = add(pg, new Group()); lid.position.set(keysX + 0.05, cy + 0.13, -wide / 2); lid.rotation.x = -0.6;
    box({ parent: lid, color: PIANO, x: len / 2 - 0.02, y: 0.01, z: wide / 2, sx: len - 0.05, sy: 0.02, sz: wide });
    const prop = add(pg, mesh({ geo: G.cyl, material: 0x2A2420, x: keysX + 0.6, y: cy + 0.32, z: wide / 2 - 0.2 })); prop.scale.set(0.012, 0.42, 0.012); prop.rotation.x = 0.45;
    // (his bench)
    box({ parent: pg, color: PIANO, x: 0, y: 0.44, z: 0, sx: 0.32, sy: 0.06, sz: 0.6 });
    for (const scale3 of [-1, 1]) box({ parent: pg, color: PIANO, x: 0, y: 0.21, z: scale3 * 0.24, sx: 0.26, sy: 0.42, sz: 0.04, cast: false });

    // (the drums, the octopus behind them on his stool, facing out a little turned)
    const D0 = BAND.drums, dg = add(point, new Group()); dg.position.set(D0.x, top, D0.z); dg.rotation.y = D0.face;
    const SHELL = 0x7A1E2E, CHROME = 0xC9CDD2, CYMBAL = 0xD9B45A;
    add(dg, mesh({ geo: new CylinderGeometry(0.17, 0.2, 0.04, 14), material: IRONS, x: 0, y: 0.47, z: 0 }));
    add(dg, mesh({ geo: G.cyl, material: IRONS, x: 0, y: 0.23, z: 0 })).scale.set(0.03, 0.46, 0.03);
    const kick = add(dg, mesh({ geo: new CylinderGeometry(0.27, 0.27, 0.32, 24), material: SHELL, x: 0.05, y: 0.28, z: 0.6 })); kick.rotation.x = Math.PI / 2;
    for (const z of [0.44, 0.76]) { const hoop = add(dg, mesh({ geo: new TorusGeometry(0.27, 0.015, 5, 24), material: CHROME, x: 0.05, y: 0.28, z, cast: false })); hoop.rotation.y = 0; }
    const head = add(dg, new Mesh(new CircleGeometry(0.26, 24), new MeshLambertMaterial({ map: drumHead.tex })));
    head.position.set(0.05, 0.28, 0.765);
    const drum = ({ x, y, z, radius: radius2, height, tilt = 0 }: { x: number; y: number; z: number; radius: number; height: number; tilt?: number }) => {
      const group3 = add(dg, new Group()); group3.position.set(x, y, z); group3.rotation.x = tilt;
      add(group3, mesh({ geo: new CylinderGeometry(radius2, radius2, height, 20), material: SHELL, x: 0, y: 0, z: 0 }));
      add(group3, mesh({ geo: new CylinderGeometry(radius2 - 0.01, radius2 - 0.01, 0.01, 20), material: 0xEDE6D6, x: 0, y: height / 2 + 0.003, z: 0, cast: false }));
      const rim = add(group3, mesh({ geo: new TorusGeometry(radius2, 0.012, 5, 20), material: CHROME, x: 0, y: height / 2, z: 0, cast: false })); rim.rotation.x = Math.PI / 2;
    };
    drum({ x: -0.24, y: 0.6, z: 0.36, radius: 0.17, height: 0.13, tilt: 0.15 });
    add(dg, mesh({ geo: G.cyl, material: CHROME, x: -0.24, y: 0.27, z: 0.36 })).scale.set(0.012, 0.54, 0.012);
    drum({ x: 0.12, y: 0.72, z: 0.5, radius: 0.12, height: 0.16, tilt: 0.35 });
    drum({ x: 0.4, y: 0.42, z: 0.34, radius: 0.19, height: 0.34 });
    const cymbal = ({ x, z, height, radius: radius2, tilt }: { x: number; z: number; height: number; radius: number; tilt: number }) => {
      add(dg, mesh({ geo: G.cyl, material: CHROME, x, y: height / 2, z })).scale.set(0.012, height, 0.012);
      add(dg, mesh({ geo: new CylinderGeometry(0.1, 0.13, 0.02, 12), material: IRONS, x, y: 0.01, z, cast: false }));
      const mesh2 = add(dg, mesh({ geo: new CylinderGeometry(radius2 * 0.15, radius2, 0.02, 24), material: CYMBAL, x, y: height + 0.01, z })); mesh2.rotation.x = tilt;
      return mesh2;
    };
    cymbal({ x: -0.5, z: 0.3, height: 0.88, radius: 0.17, tilt: 0 });
    add(dg, mesh({ geo: new CylinderGeometry(0.025, 0.17, 0.015, 24), material: CYMBAL, x: -0.5, y: 0.86, z: 0.3, cast: false }));
    cymbal({ x: 0.55, z: 0.62, height: 1.02, radius: 0.25, tilt: -0.2 });

    // (the vibes beside the drums: two rows of gold bars along a dark frame, a tube hung under each, the naturals on the
    // octopus's side)
    const V0 = BAND.vibes, vg = add(point, new Group()); vg.position.set(V0.x, top, V0.z); vg.rotation.y = V0.face;
    const VLEN = 0.95, vy = 0.82;
    for (const scale4 of [-1, 1]) {
      box({ parent: vg, color: IRONS, x: 0, y: vy / 2, z: scale4 * (VLEN / 2 + 0.03), sx: 0.42, sy: 0.03, sz: 0.04 });
      box({ parent: vg, color: IRONS, x: -0.15, y: vy / 2, z: scale4 * (VLEN / 2 + 0.03), sx: 0.03, sy: vy, sz: 0.04 });
      box({ parent: vg, color: IRONS, x: 0.15, y: vy / 2, z: scale4 * (VLEN / 2 + 0.03), sx: 0.03, sy: vy, sz: 0.04 });
      box({ parent: vg, color: IRONS, x: scale4 * 0.13, y: vy - 0.03, z: 0, sx: 0.025, sy: 0.025, sz: VLEN + 0.06, cast: false });
    }
    const BAR_GOLD = glow(0xE8C46A, 0x3A2A08);
    for (const [row, count2, x, up] of [[0, 11, -0.09, 0], [1, 8, 0.12, 0.025]] as const) {
      for (let i = 0; i < count2; i++) {
        const factor = i / (count2 - 1), z = -VLEN / 2 + 0.04 + factor * (VLEN - 0.08), long = 0.2 - 0.08 * factor;
        box({ parent: vg, color: BAR_GOLD, x, y: vy + up, z, sx: long, sy: 0.018, sz: 0.05 - row * 0.008 });
        add(vg, mesh({ geo: G.cyl, material: CHROME, x, y: vy - 0.06 - (0.32 - 0.18 * factor) / 2, z, cast: false })).scale.set(0.017, 0.32 - 0.18 * factor, 0.017);
      }
    }
  }
  // ---- Hammerhead Harry's office, through the club's west wall: a bookkeeper's back room ----
  // a dark green carpet; his desk side on to the door (its drawers towards him, a panel with a brass trim towards you),
  // on it his cash box, his ledger open, a pile of IOUs, a banker's lamp and an adding machine, and a green-shaded lamp
  // hung low over it; behind him, on the tall west wall, his board of IOUs and a clock; along the back wall the filing
  // cabinets, ledgers in rows on two shelves over them, and the safe in the corner; his bookkeeper's little desk in the
  // south-west corner, piled with ledgers, an adding machine with its paper curling down to the floor; a hat stand and
  // a water cooler by the door, a potted kelp in the corner; and over the door, on the club's side, his name in gold on
  // frosted glass
  const loser = LOANS, lwest = line(loser, 'w', 0.1) + 0.07, harry2 = DESKS.harry, hx = harry2.x, hz = harry2.z, pieces = LEDGER;
  box({ parent: point, color: 0x1F3A2E, x: (loser.x0 + loser.x1) / 2, y: CY + 0.012, z: (loser.z0 + loser.z1) / 2, sx: loser.x1 - loser.x0 - 0.35, sy: 0.02, sz: loser.z1 - loser.z0 - 0.35, cast: false });
  box({ parent: point, color: 0x2E5A44, x: (loser.x0 + loser.x1) / 2, y: CY + 0.014, z: (loser.z0 + loser.z1) / 2, sx: loser.x1 - loser.x0 - 0.55, sy: 0.02, sz: loser.z1 - loser.z0 - 0.55, cast: false });
  box({ parent: point, color: MAHOGANY, x: hx, y: CY + harry2.h, z: hz, sx: harry2.w, sy: 0.06, sz: harry2.d });
  for (const scale5 of [-1, 1]) {
    box({ parent: point, color: 0x6E3220, x: hx, y: CY + harry2.h / 2 - 0.02, z: hz + scale5 * (harry2.d / 2 - 0.22), sx: harry2.w - 0.06, sy: harry2.h - 0.04, sz: 0.42 });
    for (const y of [0.2, 0.42, 0.62]) box({ parent: point, color: BRASS, x: hx - harry2.w / 2 + 0.02, y: CY + y, z: hz + scale5 * (harry2.d / 2 - 0.22), sx: 0.02, sy: 0.03, sz: 0.14, cast: false });
  }
  box({ parent: point, color: 0x6E3220, x: hx + harry2.w / 2 - 0.04, y: CY + 0.5, z: hz, sx: 0.05, sy: 0.5, sz: harry2.d - 0.86 });
  box({ parent: point, color: BRASS, x: hx + harry2.w / 2 - 0.01, y: CY + harry2.h - 0.05, z: hz, sx: 0.02, sy: 0.03, sz: harry2.d - 0.1, cast: false });
  const ht = CY + harry2.h + 0.03;
  box({ parent: point, color: 0x3A4650, x: hx - 0.05, y: ht + 0.07, z: hz - 0.3, sx: 0.24, sy: 0.14, sz: 0.34 });
  box({ parent: point, color: BRASS, x: hx + 0.07, y: ht + 0.1, z: hz - 0.3, sx: 0.01, sy: 0.04, sz: 0.06, cast: false });
  box({ parent: point, color: 0x7A1E1E, x: hx, y: ht + 0.015, z: hz + 0.05, sx: 0.22, sy: 0.03, sz: 0.3 }).rotation.y = 0.1;
  box({ parent: point, color: 0xF4F1EA, x: hx + 0.01, y: ht + 0.033, z: hz + 0.05, sx: 0.2, sy: 0.006, sz: 0.28, cast: false }).rotation.y = 0.1;
  for (let i = 0; i < 6; i++) box({ parent: point, color: i % 2 ? 0xF4F1EA : 0xE8DDB8, x: hx + 0.12 - (i % 3) * 0.06, y: ht + 0.004 + i * 0.006, z: hz + 0.42 + (i % 2) * 0.05, sx: 0.13, sy: 0.005, sz: 0.18, cast: false }).rotation.y = (i * 0.9) % 1 - 0.5;
  box({ parent: point, color: 0x2A2A2E, x: hx - 0.15, y: ht + 0.04, z: hz + 0.45, sx: 0.2, sy: 0.08, sz: 0.22 });
  // (the banker's lamp at the desk's far corner, out from between him and whoever's across the desk: a round brass
  // foot, its stem, and the green shade lying flat along the desk, the curve up)
  add(point, mesh({ geo: new CylinderGeometry(0.075, 0.085, 0.025, 16), material: BRASS, x: hx - 0.2, y: ht + 0.012, z: hz - 0.52 }));
  add(point, mesh({ geo: G.cyl, material: BRASS, x: hx - 0.2, y: ht + 0.13, z: hz - 0.52 })).scale.set(0.012, 0.22, 0.012);
  const shade = add(point, mesh({ geo: new CylinderGeometry(0.1, 0.1, 0.3, 10, 1, false, 0, Math.PI), material: glow(0x2F7A4A, 0x1E5A34), x: hx - 0.16, y: ht + 0.24, z: hz - 0.52 }));
  shade.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'ZYX');
  // the lamp hung over the desk: a cord down from the dark, a green enamel shade, its bulb glowing under it
  add(point, mesh({ geo: G.cyl, material: 0x15181D, x: hx, y: CY + 2.6, z: hz, cast: false })).scale.set(0.01, 0.7, 0.01);
  add(point, mesh({ geo: new ConeGeometry(0.26, 0.2, 16, 1, true), material: glow(0x2F7A4A, 0x14402A), x: hx, y: CY + 2.18, z: hz }));
  add(point, mesh({ geo: G.sphere, material: AMBER, x: hx, y: CY + 2.1, z: hz, cast: false })).scale.setScalar(0.06);
  const board = add(point, new Mesh(new PlaneGeometry(1.25, 0.73), new MeshLambertMaterial({ map: iouBoard.tex })));
  board.position.set(lwest + 0.02, CY + 1.85, hz); board.rotation.y = Math.PI / 2;
  // the clock over the bookkeeper's corner: a white face in a dark rim, its hands at ten to five
  const clock = add(point, new Group()); clock.position.set(lwest + 0.03, CY + 2.15, pieces.clerk.z - 0.2); clock.rotation.y = Math.PI / 2;
  add(clock, mesh({ geo: new CylinderGeometry(0.17, 0.17, 0.04, 20), material: 0x23282C, x: 0, y: 0, z: 0 })).rotation.x = Math.PI / 2;
  add(clock, mesh({ geo: new CylinderGeometry(0.145, 0.145, 0.045, 20), material: 0xF2EEE2, x: 0, y: 0, z: 0.002, cast: false })).rotation.x = Math.PI / 2;
  for (const [len, angle3] of [[0.1, -1.05], [0.07, 0.5]]) { const hand = box({ parent: clock, color: 0x15181D, x: Math.sin(angle3) * len / 2, y: Math.cos(angle3) * len / 2, z: 0.028, sx: 0.012, sy: len, sz: 0.006, cast: false }); hand.rotation.z = -angle3; }
  // the filing cabinets along the back wall, each with its four drawers, and two shelves of ledgers over them
  const files2 = pieces.files, fw = 0.52, fx1 = files2.x + (files2.n - 1) * (fw + 0.06);
  for (let i = 0; i < files2.n; i++) {
    const x = files2.x + i * (fw + 0.06);
    box({ parent: point, color: 0x4A4F55, x, y: CY + 0.62, z: files2.z, sx: fw, sy: 1.24, sz: 0.5 });
    for (let index4 = 0; index4 < 4; index4++) {
      box({ parent: point, color: 0x3A3F45, x, y: CY + 0.17 + index4 * 0.29, z: files2.z + 0.251, sx: fw - 0.06, sy: 0.012, sz: 0.004, cast: false });
      box({ parent: point, color: 0x8A9098, x, y: CY + 0.3 + index4 * 0.29, z: files2.z + 0.26, sx: 0.12, sy: 0.02, sz: 0.02, cast: false });
    }
  }
  const SPINES = [0x7A1E1E, 0x1F3A5A, 0x2E4A2A, 0x5A3A1E, 0x3A2A4A, 0x6A5A2A];
  for (const [j, y] of [1.5, 1.95].entries()) {
    box({ parent: point, color: WOOD_DARK, x: (files2.x + fx1) / 2, y: CY + y, z: face + 0.13, sx: fx1 - files2.x + fw + 0.2, sy: 0.04, sz: 0.26 });
    for (let x = files2.x - fw / 2 + 0.03, index5 = j * 3; x < fx1 + fw / 2 - 0.05; index5++) {
      const width3 = 0.05 + (index5 * 7 % 3) * 0.01, hh = 0.26 + (index5 * 5 % 4) * 0.015;
      box({ parent: point, color: SPINES[index5 % SPINES.length], x: x + width3 / 2, y: CY + y + 0.02 + hh / 2, z: face + 0.13, sx: width3 - 0.005, sy: hh, sz: 0.2, cast: false });
      x += width3 + (index5 % 7 === 6 ? 0.08 : 0);
    }
  }
  // the safe: squat and dark green, its brass dial and handle towards the room
  const safe2 = pieces.safe;
  box({ parent: point, color: 0x2C3A34, x: safe2.x, y: CY + 0.42, z: safe2.z, sx: 0.62, sy: 0.84, sz: 0.6 });
  box({ parent: point, color: 0x24302B, x: safe2.x, y: CY + 0.42, z: safe2.z + 0.31, sx: 0.5, sy: 0.72, sz: 0.02 });
  add(point, mesh({ geo: new CylinderGeometry(0.07, 0.07, 0.03, 16), material: BRASS, x: safe2.x + 0.08, y: CY + 0.52, z: safe2.z + 0.33 })).rotation.x = Math.PI / 2;
  box({ parent: point, color: BRASS, x: safe2.x - 0.14, y: CY + 0.36, z: safe2.z + 0.33, sx: 0.12, sy: 0.03, sz: 0.03, cast: false });
  // the bookkeeper's desk: ledgers piled up on it, one open, an adding machine with its paper tape curling to the floor
  const desk2 = pieces.desk, ct = CY + desk2.h;
  box({ parent: point, color: 0x5A3A26, x: desk2.x, y: ct, z: desk2.z, sx: desk2.w, sy: 0.05, sz: desk2.d });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box({ parent: point, color: 0x3A2618, x: desk2.x + sx * (desk2.w / 2 - 0.04), y: CY + desk2.h / 2, z: desk2.z + sz * (desk2.d / 2 - 0.04), sx: 0.05, sy: desk2.h, sz: 0.05 });
  for (let i = 0; i < 5; i++) box({ parent: point, color: SPINES[(i + 2) % SPINES.length], x: desk2.x - 0.05 + (i % 2) * 0.03, y: ct + 0.04 + i * 0.045, z: desk2.z - desk2.d / 2 + 0.2, sx: 0.28, sy: 0.04, sz: 0.22 }).rotation.y = (i % 3 - 1) * 0.12;
  box({ parent: point, color: 0xF4F1EA, x: desk2.x - 0.02, y: ct + 0.035, z: desk2.z + 0.05, sx: 0.26, sy: 0.01, sz: 0.34, cast: false });
  box({ parent: point, color: 0x2A2A2E, x: desk2.x + 0.05, y: ct + 0.06, z: desk2.z + 0.3, sx: 0.2, sy: 0.08, sz: 0.2 });
  box({ parent: point, color: 0xF4F1EA, x: desk2.x + desk2.w / 2 + 0.01, y: CY + (desk2.h + 0.04) / 2, z: desk2.z + 0.3, sx: 0.005, sy: desk2.h + 0.04, sz: 0.05, cast: false });
  box({ parent: point, color: 0xF4F1EA, x: desk2.x + desk2.w / 2 + 0.14, y: CY + 0.004, z: desk2.z + 0.3, sx: 0.26, sy: 0.005, sz: 0.05, cast: false }).rotation.y = 0.3;
  // the hat stand by the door, a fedora on it
  const stand = add(point, new Group()); stand.position.set(pieces.hats.x, CY, pieces.hats.z);
  add(stand, mesh({ geo: G.cyl, material: WOOD_DARK, x: 0, y: 0.9, z: 0, cast: true })).scale.set(0.035, 1.8, 0.035);
  for (let i = 0; i < 3; i++) box({ parent: stand, color: WOOD_DARK, x: 0, y: 0.03, z: 0, sx: 0.44, sy: 0.04, sz: 0.05 }).rotation.y = i * Math.PI / 3;
  add(stand, mesh({ geo: new CylinderGeometry(0.26, 0.26, 0.02, 16), material: 0x2E2B33, x: 0.03, y: 1.84, z: 0, cast: true })).rotation.z = -0.2;
  add(stand, mesh({ geo: new CylinderGeometry(0.14, 0.16, 0.13, 14), material: 0x2E2B33, x: 0.03, y: 1.91, z: 0, cast: true })).rotation.z = -0.2;
  // the water cooler: a pale cabinet, a blue bottle upside down on it, paper cones in a holder
  const cooler2 = pieces.cooler;
  box({ parent: point, color: 0xD8D8D0, x: cooler2.x, y: CY + 0.45, z: cooler2.z, sx: 0.3, sy: 0.9, sz: 0.3 });
  add(point, mesh({ geo: G.cyl, material: new MeshLambertMaterial({ color: 0x7AB8E0, transparent: true, opacity: 0.75 }), x: cooler2.x, y: CY + 1.1, z: cooler2.z })).scale.set(0.13, 0.36, 0.13);
  add(point, mesh({ geo: G.sphere, material: new MeshLambertMaterial({ color: 0x7AB8E0, transparent: true, opacity: 0.75 }), x: cooler2.x, y: CY + 0.95, z: cooler2.z, cast: false })).scale.set(0.13, 0.08, 0.13);
  box({ parent: point, color: 0xF4F1EA, x: cooler2.x - 0.16, y: CY + 0.7, z: cooler2.z, sx: 0.02, sy: 0.2, sz: 0.06, cast: false });
  // the potted kelp, tall ribbons of it up out of a clay pot
  const Kp = pieces.kelp;
  add(point, mesh({ geo: new CylinderGeometry(0.2, 0.15, 0.36, 12), material: 0x9A5A3A, x: Kp.x, y: CY + 0.18, z: Kp.z }));
  for (let i = 0; i < 6; i++) {
    const angle4 = i / 6 * Math.PI * 2, leaf = box({ parent: point, color: 0x3A7A3A, x: Kp.x + Math.sin(angle4) * 0.07, y: CY + 0.36 + 0.5, z: Kp.z + Math.cos(angle4) * 0.07, sx: 0.07, sy: 1.0 - (i % 3) * 0.15, sz: 0.015, cast: false });
    leaf.rotation.set(Math.cos(angle4) * 0.18, angle4, Math.sin(angle4) * 0.18);
  }
  // over the doors of the office and the card room, on the club's side: frosted glass, the name in gold
  for (const [to, name] of [['loans', 'H. HAMMERHEAD · LOANS'], ['cards', 'THREE-CARD TOMMY']] as const) {
    const time2 = DOORS.find(distance3 => distance3.b === to)!, plate = canvasTex(256, 64, (context, width4, height) => {
      context.fillStyle = '#B9C6C2'; context.fillRect(0, 0, width4, height);
      context.fillStyle = 'rgba(255,255,255,.25)'; context.fillRect(0, 0, width4, height / 2);
      context.fillStyle = '#C9A23A'; context.font = `800 22px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle';
      context.fillText(name, width4 / 2, height / 2 + 1);
    });
    const glass = add(point, new Mesh(new PlaneGeometry(1.3, 0.32), new MeshLambertMaterial({ map: plate.tex })));
    glass.position.set(line(DEN, 'w', 0.3) + 0.12, CY + FRAME_H + 0.32, (time2.z0 + time2.z1) / 2); glass.rotation.y = Math.PI / 2;
  }
  // ---- Three-Card Tommy's card room, through the club's west wall ----
  // a round green rug; a half-moon card table, its straight edge his (his three cards on it: monteTable.ts),
  // green baize inside a padded rail round its curved edge, a tray of chips and a deck at his elbows, on three turned legs;
  // his bentwood chair; a folding screen behind him, a suit on each panel; a green-shaded lamp leant over the table; and
  // his card on an easel by it
  // (all of it turned as he sits, facing the door: built round his table's middle, its x along his front and its z out
  // towards you)
  const tommy2 = DESKS.tommy, TB = BOOTHS.tommy, right = tommy2.w / 2, back = -tommy2.d / 2, him = -Math.hypot(TB.x - tommy2.x, TB.z - tommy2.z);
  const group3 = add(point, new Group()); group3.position.set(tommy2.x, 0, tommy2.z); group3.rotation.y = TB.face;
  const half = ({ radius: radius2, height, open = false }: { radius: number; height: number; open?: boolean }) => new CylinderGeometry(radius2, radius2, height, 24, 1, open, -Math.PI / 2, Math.PI);
  add(group3, mesh({ geo: new CylinderGeometry(1.08, 1.08, 0.02, 32), material: 0x1E3A2C, x: 0, y: CY + 0.014, z: -0.2, cast: false }));
  add(group3, mesh({ geo: new CylinderGeometry(1.15, 1.15, 0.018, 32), material: 0xB8862E, x: 0, y: CY + 0.012, z: -0.2, cast: false }));
  add(group3, mesh({ geo: half({ radius: right, height: 0.05 }), material: MAHOGANY, x: 0, y: CY + tommy2.h - 0.025, z: back }));
  add(group3, mesh({ geo: half({ radius: right - 0.03, height: 0.1, open: true }), material: MAHOGANY, x: 0, y: CY + tommy2.h - 0.1, z: back }));
  box({ parent: group3, color: MAHOGANY, x: 0, y: CY + tommy2.h - 0.07, z: back + 0.012, sx: tommy2.w - 0.02, sy: 0.1, sz: 0.025 });
  add(group3, mesh({ geo: half({ radius: right - 0.06, height: 0.012 }), material: 0x1F6A3A, x: 0, y: CY + tommy2.h + 0.003, z: back, cast: false }));
  const rail = add(group3, mesh({ geo: new TorusGeometry(right - 0.035, 0.035, 6, 24, Math.PI), material: LEATHER, x: 0, y: CY + tommy2.h + 0.012, z: back })); rail.rotation.x = Math.PI / 2;
  for (const [dx, dz] of [[-right + 0.14, 0.1], [right - 0.14, 0.1], [0, right - 0.14]]) add(group3, mesh({ geo: G.cyl, material: MAHOGANY, x: dx, y: CY + (tommy2.h - 0.1) / 2, z: back + dz })).scale.set(0.03, tommy2.h - 0.1, 0.03);
  box({ parent: group3, color: 0x2A1E18, x: 0.36, y: CY + tommy2.h + 0.018, z: back + 0.13, sx: 0.26, sy: 0.03, sz: 0.1, cast: false });
  [0xB23A2E, 0x2E5AA8, 0xEDE6D2, 0x1B1A1E].forEach((color2, i) => {
    const factor2 = 3 - (i % 2);
    add(group3, mesh({ geo: new CylinderGeometry(0.026, 0.026, 0.012 * factor2, 12), material: color2, x: 0.27 + i * 0.06, y: CY + tommy2.h + 0.033 + 0.006 * factor2, z: back + 0.13, cast: false }));
  });
  box({ parent: group3, color: 0x8E2B26, x: -0.38, y: CY + tommy2.h + 0.022, z: back + 0.15, sx: 0.09, sy: 0.03, sz: 0.13, cast: false }).rotation.y = 0.3;
  // (his chair: a round seat on four legs, a hoop for its back)
  add(group3, mesh({ geo: new CylinderGeometry(0.2, 0.19, 0.04, 16), material: MAHOGANY, x: 0, y: CY + 0.47, z: him }));
  for (const angle5 of [0.8, 2.35, 3.95, 5.5]) add(group3, mesh({ geo: G.cyl, material: MAHOGANY, x: Math.sin(angle5) * 0.14, y: CY + 0.23, z: him + Math.cos(angle5) * 0.14, cast: false })).scale.set(0.018, 0.46, 0.018);
  for (const scale6 of [-1, 1]) add(group3, mesh({ geo: G.cyl, material: MAHOGANY, x: scale6 * 0.16, y: CY + 0.66, z: him - 0.17, cast: false })).scale.set(0.016, 0.38, 0.016);
  add(group3, mesh({ geo: new TorusGeometry(0.16, 0.018, 6, 16, Math.PI), material: MAHOGANY, x: 0, y: CY + 0.85, z: him - 0.17 }));
  // (the screen: three panels hinged together, the outer two folded forward round him)
  const screen = add(group3, new Group()); screen.position.set(0, CY, him - 0.62);
  screenPanels.forEach((tex, i) => {
    const scale7 = i - 1, hinge = add(screen, new Group()), PW = 0.55;
    hinge.position.x = scale7 * PW / 2; hinge.rotation.y = -scale7 * 0.5;
    const x = scale7 * PW / 2;
    box({ parent: hinge, color: MAHOGANY, x, y: 0.9, z: 0, sx: PW, sy: 1.7, sz: 0.04 });
    const face = add(hinge, new Mesh(new PlaneGeometry(PW - 0.06, 1.62), new MeshLambertMaterial({ map: tex })));
    face.position.set(x, 0.9, 0.022);
    for (const fx of [-0.2, 0.2]) box({ parent: hinge, color: MAHOGANY, x: x + fx, y: 0.03, z: 0, sx: 0.06, sy: 0.06, sz: 0.1, cast: false });
  });
  // (the lamp: a brass standard lamp by the screen's end, its green enamel shade leant out over the table, its bulb
  // glowing under it; not hung over the table, where it'd hide him from the camera up high)
  const lx = -0.95, lz = him - 0.1;
  add(group3, mesh({ geo: new CylinderGeometry(0.15, 0.17, 0.04, 14), material: BRASS, x: lx, y: CY + 0.02, z: lz, cast: false }));
  add(group3, mesh({ geo: G.cyl, material: BRASS, x: lx, y: CY + 0.8, z: lz })).scale.set(0.016, 1.6, 0.016);
  const arm = add(group3, mesh({ geo: G.cyl, material: BRASS, x: lx + 0.14, y: CY + 1.62, z: lz + 0.05, cast: false })); arm.scale.set(0.012, 0.32, 0.012); arm.rotation.set(0.3, 0, -1.1);
  add(group3, mesh({ geo: new ConeGeometry(0.2, 0.16, 16, 1, true), material: glow(0x2F7A4A, 0x14402A), x: lx + 0.29, y: CY + 1.62, z: lz + 0.1 }));
  add(group3, mesh({ geo: G.sphere, material: AMBER, x: lx + 0.29, y: CY + 1.56, z: lz + 0.1, cast: false })).scale.setScalar(0.05);
  // (the easel, on the far side from the door: two legs splayed in front, one behind, his card on its ledge)
  const easel = add(group3, new Group()); easel.position.set(-right - 0.4, CY, 0.15); easel.rotation.y = 0.5;
  for (const scale7 of [-1, 1]) { const leg = add(easel, mesh({ geo: G.cyl, material: MAHOGANY, x: scale7 * 0.17, y: 0.42, z: 0.04, cast: false })); leg.scale.set(0.014, 0.86, 0.014); leg.rotation.set(-0.12, 0, -scale7 * 0.12); }
  const hind = add(easel, mesh({ geo: G.cyl, material: MAHOGANY, x: 0, y: 0.38, z: -0.12, cast: false })); hind.scale.set(0.014, 0.8, 0.014); hind.rotation.x = 0.35;
  box({ parent: easel, color: MAHOGANY, x: 0, y: 0.47, z: 0.07, sx: 0.46, sy: 0.025, sz: 0.05, cast: false });
  const card = add(easel, new Mesh(new PlaneGeometry(0.42, 0.26), new MeshLambertMaterial({ map: ladySign.tex })));
  card.position.set(0, 0.62, 0.05); card.rotation.x = -0.12;
  // (the Family, each at his place: undertow.ts)
  // ---- round the room ----
  // a red rug under the audience, from the foot of the bandstand to the lounge's rail; and the lounge carpeted in green,
  // from the rail to the front wall
  const rugX0 = BANDSTAND.x0 - 0.8, rugX1 = DEN.x1 - 0.5, rugZ0 = BANDSTAND.z1 + 0.3, rugZ1 = LOUNGE.z - 0.25;
  box({ parent: point, color: 0x1E3A2E, x: (DEN.x0 + DEN.x1) / 2, y: CY + 0.012, z: (LOUNGE.z + DEN.z1) / 2, sx: DEN.x1 - DEN.x0 - 0.3, sy: 0.02, sz: DEN.z1 - LOUNGE.z - 0.2, cast: false });
  box({ parent: point, color: 0xB8862E, x: (DEN.x0 + DEN.x1) / 2, y: CY + 0.01, z: (LOUNGE.z + DEN.z1) / 2, sx: DEN.x1 - DEN.x0 - 0.15, sy: 0.02, sz: DEN.z1 - LOUNGE.z - 0.05, cast: false });
  box({ parent: point, color: 0x6A1A1E, x: (rugX0 + rugX1) / 2, y: CY + 0.012, z: (rugZ0 + rugZ1) / 2, sx: rugX1 - rugX0, sy: 0.02, sz: rugZ1 - rugZ0, cast: false });
  box({ parent: point, color: 0xB8862E, x: (rugX0 + rugX1) / 2, y: CY + 0.01, z: (rugZ0 + rugZ1) / 2, sx: rugX1 - rugX0 + 0.15, sy: 0.02, sz: rugZ1 - rugZ0 + 0.15, cast: false });
  // round iron tables, each on a pedestal with an iron rim round its dark top
  const ironTable = (at: XZ, radius2 = 0.38, height = 0.76) => {
    add(point, mesh({ geo: new CylinderGeometry(0.24, 0.28, 0.04, 14), material: IRONS, x: at.x, y: CY + 0.02, z: at.z, cast: false }));
    add(point, mesh({ geo: G.cyl, material: IRONS, x: at.x, y: CY + height / 2, z: at.z })).scale.set(0.045, height, 0.045);
    add(point, mesh({ geo: new CylinderGeometry(radius2, radius2, 0.04, 20), material: 0x1E2226, x: at.x, y: CY + height, z: at.z }));
    const rim = add(point, mesh({ geo: new TorusGeometry(radius2, 0.018, 5, 24), material: IRONS, x: at.x, y: CY + height + 0.01, z: at.z })); rim.rotation.x = Math.PI / 2;
  };
  const distance3 = DEN_TABLES;
  // the audience's little tables in front of the bandstand, each with a lamp (a pink-shaded glow), a couple of drinks and
  // two café chairs, bentwood, turned in towards the stage
  const LAMP = glow(0xFFC8DC, 0xC0406E), DRINK = glow(0xE8A83A, 0x5A3200), BENTWOOD = 0x3A2418;
  AUDIENCE.forEach((time3, index6) => {
    ironTable(time3, time3.r, time3.h);
    add(point, mesh({ geo: new CylinderGeometry(0.04, 0.05, 0.02, 10), material: BRASS, x: time3.x, y: CY + time3.h + 0.03, z: time3.z, cast: false }));
    add(point, mesh({ geo: G.cyl, material: BRASS, x: time3.x, y: CY + time3.h + 0.1, z: time3.z, cast: false })).scale.set(0.008, 0.14, 0.008);
    add(point, mesh({ geo: new CylinderGeometry(0.035, 0.07, 0.08, 12, 1, true), material: LAMP, x: time3.x, y: CY + time3.h + 0.19, z: time3.z, cast: false }));
    for (const scale8 of [-1, 1]) if (index6 % 3 !== 1 || scale8 > 0) add(point, mesh({ geo: new CylinderGeometry(0.03, 0.025, 0.08, 10), material: DRINK, x: time3.x + scale8 * 0.14, y: CY + time3.h + 0.06, z: time3.z + 0.1, cast: false }));
  });
  for (const color2 of AUDIENCE_CHAIRS) {
    const group4 = add(point, new Group()); group4.position.set(color2.x, CY, color2.z); group4.rotation.y = color2.face;
    add(group4, mesh({ geo: new CylinderGeometry(0.19, 0.19, 0.04, 14), material: BENTWOOD, x: 0, y: 0.45, z: 0 }));
    for (const [x, z] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) add(group4, mesh({ geo: G.cyl, material: BENTWOOD, x, y: 0.22, z })).scale.set(0.014, 0.45, 0.014);
    const back = add(group4, mesh({ geo: new TorusGeometry(0.16, 0.016, 5, 14, Math.PI), material: BENTWOOD, x: 0, y: 0.66, z: -0.17 })); back.scale.set(1, 1.2, 1);
    for (const x of [-0.16, 0.16]) add(group4, mesh({ geo: G.cyl, material: BENTWOOD, x, y: 0.56, z: -0.17 })).scale.set(0.014, 0.22, 0.014);
  }
  // the high table by the bar's west end, where two stand and talk
  ironTable(CHAT, 0.3, 1.05);
  // the dance floor in front of the bandstand: a half-round of honey-coloured parquet laid in strips, a brass edge
  add(point, mesh({ geo: new CylinderGeometry(DANCE.r, DANCE.r, 0.012, 40, 1, false, -Math.PI / 2, Math.PI), material: 0x8A6440, x: DANCE.x, y: CY + 0.028, z: DANCE.z, cast: false }));
  for (let index6 = -DANCE.r + 0.3; index6 < DANCE.r; index6 += 0.3) {
    const half = Math.sqrt(DANCE.r * DANCE.r - index6 * index6);
    box({ parent: point, color: 0x6E4E32, x: DANCE.x + index6, y: CY + 0.035, z: DANCE.z + half / 2, sx: 0.012, sy: 0.002, sz: half - 0.05, cast: false });
  }
  const danceRim = add(point, mesh({ geo: new TorusGeometry(DANCE.r, 0.022, 5, 40, Math.PI), material: BRASS, x: DANCE.x, y: CY + 0.034, z: DANCE.z, cast: false })); danceRim.rotation.x = Math.PI / 2;
  // the lounge's rail: brass, on posts, across the room from the west end (open by Tommy's door) to the east wall, with
  // two ways through, a lamp on the post either side of each
  const ends = [LOUNGE.x0, ...LOUNGE.gaps.flat()], RAIL_LAMP = glow(0xFFE2B0, 0xE0A040);
  for (let index7 = 0; index7 + 1 < ends.length; index7 += 2) {
    const first2 = ends[index7], second2 = ends[index7 + 1], count3 = Math.max(1, Math.round((second2 - first2) / 0.55));
    for (let i = 0; i <= count3; i++) {
      const x = first2 + (second2 - first2) * i / count3;
      add(point, mesh({ geo: G.cyl, material: BRASS, x, y: CY + 0.45, z: LOUNGE.z })).scale.set(0.022, 0.9, 0.022);
      if (i === 0 || i === count3) add(point, mesh({ geo: G.sphere, material: RAIL_LAMP, x, y: CY + 0.98, z: LOUNGE.z, cast: false })).scale.setScalar(0.06);
    }
    for (const [y, radius2] of [[0.9, 0.028], [0.5, 0.016]]) {
      const bar = add(point, mesh({ geo: G.cyl, material: BRASS, x: (first2 + second2) / 2, y: CY + y, z: LOUNGE.z })); bar.scale.set(radius2, second2 - first2, radius2); bar.rotation.z = Math.PI / 2;
    }
    box({ parent: point, color: 0x2A1A14, x: (first2 + second2) / 2, y: CY + 0.03, z: LOUNGE.z, sx: second2 - first2, sy: 0.06, sz: 0.12, cast: false });
  }
  // a poster on an easel inside the doors: who's on tonight
  const poster = add(point, new Group()); poster.position.set(DEN.x1 - 0.45, CY, CLUB_DOOR.z0 - 0.55); poster.rotation.y = -Math.PI / 2 - 0.35;
  for (const sx of [-1, 1]) { const leg = add(poster, mesh({ geo: G.cyl, material: WOOD_DARK, x: sx * 0.2, y: 0.7, z: -0.05 })); leg.scale.set(0.015, 1.45, 0.015); leg.rotation.z = -sx * 0.08; }
  const prop = add(poster, mesh({ geo: G.cyl, material: WOOD_DARK, x: 0, y: 0.62, z: -0.3 })); prop.scale.set(0.015, 1.3, 0.015); prop.rotation.x = -0.25;
  box({ parent: poster, color: BRASS, x: 0, y: 1.0, z: 0.0, sx: 0.5, sy: 0.7, sz: 0.02 });
  const bill = add(poster, new Mesh(new PlaneGeometry(0.46, 0.66), new MeshLambertMaterial({ map: tonight.tex })));
  bill.position.set(0, 1.0, 0.012);
  // the round table just inside the lounge's rail, a stool either side
  ironTable(distance3.rail);
  stool(distance3.rail.x - 0.62, distance3.rail.z); stool(distance3.rail.x + 0.62, distance3.rail.z);
  // barrels in the corner, standing in a pair, iron hoops round them
  for (const dz of [-0.36, 0.36]) {
    const z = BARRELS.z + dz;
    add(point, mesh({ geo: new CylinderGeometry(0.27, 0.27, 0.85, 14), material: 0x5A3A26, x: BARRELS.x, y: CY + 0.425, z }));
    for (const y of [0.12, 0.42, 0.72]) add(point, mesh({ geo: new CylinderGeometry(0.285, 0.285, 0.035, 14), material: IRONS, x: BARRELS.x, y: CY + y, z, cast: false }));
  }
});

// ---------- the teppo post, where the sparring partner slaps ----------
later(() => { log({ parent: cellar, color: 0x7A5236, x: TEPPO.x, y: CY + 1.3, z: TEPPO.z, radius: 2.2, height: 2.6 }); });

// ---------- Mr. Fugu's office ----------
/** Mr. Fugu, behind his desk (dohyo.ts puffs him up when the crowd roars). */
export const boss = new Fugu();
/** The fish in his tank: little ones, each its own colour, up and down the glass at their own depth and pace. */
export const tankFish = new Group();
const FISH = [0xE8833A, 0xF2C14E, 0x4FA3D9, 0xE85A6A, 0xF4F1EA, 0xE8833A].map((color2, i) => {
  const group = add(tankFish, new Group());
  add(group, mesh({ geo: G.sphere, material: color2 })).scale.set(0.028, 0.038, 0.07);
  const tail = add(group, new Group()); tail.position.z = -0.065;
  const fin = add(tail, mesh({ geo: G.cone, material: color2, x: 0, y: 0, z: -0.025 })); fin.scale.set(0.006, 0.05, 0.045); fin.rotation.x = Math.PI / 2;
  group.userData = { tail, x: -0.13 + (i % 3) * 0.13, y: 1.06 + i * 0.075, pace: 0.45 + (i % 4) * 0.12, phase: i * 1.7 };
  return group;
});
let swimT = 0;
/** The tank's fish swimming the length of it and back, wagging their tails, turning at the ends. */
export function swimTank(dt: number) {
  swimT += dt;
  for (const group of FISH) {
    const progress = group.userData as { tail: Object3D; x: number; y: number; pace: number; phase: number }, angle = swimT * progress.pace + progress.phase, dz = Math.cos(angle);
    group.position.set(progress.x, progress.y + Math.sin(angle * 2.3) * 0.02, Math.sin(angle) * 0.55);
    group.rotation.y += ((dz >= 0 ? 0 : Math.PI) - group.rotation.y) * Math.min(1, dt * 6);
    progress.tail.rotation.y = Math.sin(swimT * 11 + progress.phase) * 0.5;
  }
}
later(() => {
  // the dais the desk stands on, carpeted red
  const distance2 = DAIS, dw = distance2.x1 - distance2.x0, dd = distance2.z1 - distance2.z0;
  box({ parent: cellar, color: 0x4A2A1C, x: (distance2.x0 + distance2.x1) / 2, y: CY + distance2.h / 2, z: (distance2.z0 + distance2.z1) / 2, sx: dw, sy: distance2.h, sz: dd });
  box({ parent: cellar, color: 0x8E2B2B, x: (distance2.x0 + distance2.x1) / 2, y: CY + distance2.h + 0.005, z: (distance2.z0 + distance2.z1) / 2 + 0.05, sx: dw - 0.2, sy: 0.01, sz: dd - 0.1, cast: false });
  // the desk: a mahogany top, two pedestals of drawers with brass pulls, a front panel with a gold trim
  const group = add(cellar, new Group()); group.position.set(OFFICE.x, CY + distance2.h, OFFICE.z);
  const MAHOGANY = 0x5A2618, DESK = 0x6E3220, BRASS = 0xC9A23A;
  box({ parent: group, color: MAHOGANY, x: 0, y: 0.8, z: 0, sx: 2.5, sy: 0.08, sz: 0.9 });
  for (const scale2 of [-1, 1]) {
    box({ parent: group, color: DESK, x: scale2 * 0.85, y: 0.38, z: 0, sx: 0.7, sy: 0.76, sz: 0.8 });
    for (const y of [0.18, 0.42, 0.64]) box({ parent: group, color: BRASS, x: scale2 * 0.85, y, z: 0.41, sx: 0.18, sy: 0.03, sz: 0.02, cast: false });
  }
  box({ parent: group, color: DESK, x: 0, y: 0.5, z: 0.36, sx: 1.0, sy: 0.5, sz: 0.06 });
  box({ parent: group, color: BRASS, x: 0, y: 0.74, z: 0.4, sx: 2.4, sy: 0.03, sz: 0.02, cast: false });
  // on it: a green banker's lamp, bricks of cash, gold coins, a black telephone, and the ledger
  box({ parent: group, color: BRASS, x: -0.85, y: 0.86, z: -0.2, sx: 0.2, sy: 0.04, sz: 0.14 });
  add(group, mesh({ geo: G.rope, material: BRASS, x: -0.85, y: 1.0, z: -0.2 })).scale.set(1.2, 0.3, 1.2);
  const shade = add(group, mesh({ geo: new CylinderGeometry(0.12, 0.12, 0.34, 10, 1, false, 0, Math.PI), material: glow(0x2F7A4A, 0x1E5A34), x: -0.85, y: 1.16, z: -0.2 }));
  shade.rotation.set(0, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    box({ parent: group, color: 0x5E9C5A, x: 0.35 + (i % 3) * 0.24, y: 0.88 + Math.floor(i / 3) * 0.07, z: -0.15, sx: 0.22, sy: 0.07, sz: 0.12 });
    box({ parent: group, color: 0xF4F1EA, x: 0.35 + (i % 3) * 0.24, y: 0.88 + Math.floor(i / 3) * 0.07, z: -0.15, sx: 0.05, sy: 0.075, sz: 0.125, cast: false });
  }
  for (let i = 0; i < 4; i++) add(group, mesh({ geo: G.cyl, material: 0xF2C14E, x: 0.95, y: 0.86 + i * 0.025, z: 0.15 })).scale.set(0.07, 0.02, 0.07);
  box({ parent: group, color: 0x1B1A1E, x: -0.35, y: 0.89, z: -0.25, sx: 0.26, sy: 0.1, sz: 0.18 });
  const handset = box({ parent: group, color: 0x1B1A1E, x: -0.35, y: 0.97, z: -0.25, sx: 0.32, sy: 0.05, sz: 0.07 }); handset.rotation.y = 0.1;
  box({ parent: group, color: 0x7A1E1E, x: -0.1, y: 0.86, z: 0.15, sx: 0.36, sy: 0.04, sz: 0.26 });
  box({ parent: group, color: 0xEFE3C4, x: -0.1, y: 0.885, z: 0.15, sx: 0.32, sy: 0.01, sz: 0.22, cast: false });
  // his chair: tall and red, a throne of a desk chair
  const group2 = add(cellar, new Group()); group2.position.set(OFFICE.x, CY + distance2.h, OFFICE.z - 1.35);
  const LEATHER = 0x6B1E22;
  box({ parent: group2, color: LEATHER, x: 0, y: 0.45, z: 0, sx: 0.8, sy: 0.14, sz: 0.6 });
  box({ parent: group2, color: LEATHER, x: 0, y: 1.05, z: -0.24, sx: 0.86, sy: 1.2, sz: 0.14 });
  for (const scale3 of [-1, 1]) box({ parent: group2, color: LEATHER, x: scale3 * 0.42, y: 0.65, z: 0, sx: 0.12, sy: 0.3, sz: 0.5 });
  add(group2, mesh({ geo: G.cyl, material: 0x2A2A2E, x: 0, y: 0.2, z: 0 })).scale.set(0.06, 0.4, 0.06);
  for (let i = 0; i < 5; i++) {
    const leg = box({ parent: group2, color: 0x2A2A2E, x: Math.cos(i * 1.257) * 0.2, y: 0.04, z: Math.sin(i * 1.257) * 0.2, sx: 0.4, sy: 0.04, sz: 0.05 }); leg.rotation.y = -i * 1.257;
  }
  for (let x = -0.33; x <= 0.34; x += 0.165) add(group2, mesh({ geo: G.sphere, material: BRASS, x, y: 1.62, z: -0.16 })).scale.setScalar(0.03);
  // and him, standing behind the desk in front of it, a size bigger than the people who work for him
  boss.position.set(OFFICE.x, CY + distance2.h, OFFICE.z - 0.8);
  boss.scale.setScalar(1.15);
  cellar.add(boss);

  // his safe: black iron, a gold wheel and a dial, turned a little to the room
  const safe = add(cellar, new Group()); safe.position.copy(VAULT); safe.rotation.y = -0.45;
  // (the body stops short of the iron bands, so their tops aren't level with its own)
  box({ parent: safe, color: 0x2E3238, x: 0, y: 0.7, z: 0, sx: 1.1, sy: 1.32, sz: 1.0 });
  box({ parent: safe, color: 0x3A3F46, x: 0, y: 0.7, z: 0.505, sx: 0.94, sy: 1.24, sz: 0.02, cast: false });
  add(safe, mesh({ geo: new TorusGeometry(0.2, 0.035, 6, 16), material: BRASS, x: 0.1, y: 0.7, z: 0.53 }));
  for (let i = 0; i < 4; i++) { const spoke = box({ parent: safe, color: BRASS, x: 0.1, y: 0.7, z: 0.53, sx: 0.4, sy: 0.03, sz: 0.02, cast: false }); spoke.rotation.z = i * Math.PI / 4; }
  const dial = add(safe, mesh({ geo: G.cyl, material: 0xE8E4D8, x: -0.28, y: 0.95, z: 0.53 })); dial.scale.set(0.09, 0.03, 0.09); dial.rotation.x = Math.PI / 2;
  for (const y of [0.05, 1.36]) box({ parent: safe, color: 0x1E2024, x: 0, y, z: 0, sx: 1.14, sy: 0.08, sz: 1.04 });

  // the visitors' chairs, facing the desk, on the rug from the door (in the middle of the wall, facing the desk)
  const door = DOORS.find(time => time.b === 'office')!;
  box({ parent: cellar, color: 0xC9A23A, x: (door.x0 + door.x1) / 2, y: CY + 0.01, z: (DAIS.z1 + OFFICE_ROOM.z1) / 2, sx: 3.0, sy: 0.02, sz: OFFICE_ROOM.z1 - DAIS.z1 - 0.2, cast: false });
  box({ parent: cellar, color: 0x8E2B2B, x: (door.x0 + door.x1) / 2, y: CY + 0.02, z: (DAIS.z1 + OFFICE_ROOM.z1) / 2, sx: 2.8, sy: 0.02, sz: OFFICE_ROOM.z1 - DAIS.z1 - 0.4, cast: false });
  for (const at of GUESTS) {
    const ch = add(cellar, new Group()); ch.position.set(at.x, CY, at.z); ch.rotation.y = Math.PI;
    for (const [x, z] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]]) box({ parent: ch, color: WOOD_DARK, x, y: 0.22, z, sx: 0.06, sy: 0.44, sz: 0.06 });
    box({ parent: ch, color: 0xA8322D, x: 0, y: 0.47, z: 0, sx: 0.52, sy: 0.08, sz: 0.5 });
    box({ parent: ch, color: WOOD_DARK, x: 0, y: 0.8, z: -0.23, sx: 0.52, sy: 0.6, sz: 0.06 });
  }
  // the filing cabinet, with a lucky cat on it, waving
  const cab = add(cellar, new Group()); cab.position.set(CABINET.x, CY, CABINET.z);
  box({ parent: cab, color: 0x5B4636, x: 0, y: 0.7, z: 0, sx: 0.6, sy: 1.4, sz: 0.8 });
  for (const y of [0.35, 0.8, 1.2]) box({ parent: cab, color: BRASS, x: -0.31, y, z: 0, sx: 0.02, sy: 0.05, sz: 0.22, cast: false });
  add(cab, mesh({ geo: G.sphere, material: 0xF4F1EA, x: 0, y: 1.55, z: 0 })).scale.set(0.15, 0.16, 0.13);
  add(cab, mesh({ geo: G.sphere, material: 0xF4F1EA, x: 0, y: 1.76, z: 0 })).scale.setScalar(0.12);
  for (const scale4 of [-1, 1]) add(cab, mesh({ geo: G.cone, material: 0xF4F1EA, x: 0, y: 1.86, z: scale4 * 0.07 })).scale.set(0.04, 0.07, 0.04);
  add(cab, mesh({ geo: G.sphere, material: 0xF4F1EA, x: -0.02, y: 1.8, z: 0.14 })).scale.set(0.05, 0.08, 0.05);
  add(cab, mesh({ geo: G.cyl, material: 0xC0392B, x: 0, y: 1.66, z: 0 })).scale.set(0.12, 0.02, 0.12);
  add(cab, mesh({ geo: G.cyl, material: 0xF2C14E, x: -0.12, y: 1.55, z: 0 })).scale.set(0.06, 0.02, 0.06);
  // a fish tank on a cabinet against the west wall, with a little puffer in it
  const tank = add(cellar, new Group()); tank.position.set(TANK.x, CY, TANK.z);
  box({ parent: tank, color: 0x3E2418, x: 0, y: 0.42, z: 0, sx: 0.6, sy: 0.84, sz: 1.5 });
  box({ parent: tank, color: 0xC9B98E, x: 0, y: 0.9, z: 0, sx: 0.5, sy: 0.08, sz: 1.4, cast: false });
  const glass = add(tank, mesh({ geo: G.box, material: new MeshLambertMaterial({ color: 0x7FC4E8, emissive: 0x1E4A66, transparent: true, opacity: 0.45, depthWrite: false }), x: 0, y: 1.2, z: 0 }));
  glass.scale.set(0.52, 0.66, 1.42); glass.renderOrder = 1;
  box({ parent: tank, color: 0x1B1A1E, x: 0, y: 1.55, z: 0, sx: 0.56, sy: 0.05, sz: 1.46, cast: false });
  // a weed or two, and the little puffer on the sand (the swimmers are tankFish, below)
  add(tank, mesh({ geo: G.sphere, material: 0xEBD38E, x: 0.05, y: 1.04, z: 0.3 })).scale.setScalar(0.07);
  for (const [z, height] of [[0.45, 0.25], [0.55, 0.18], [-0.5, 0.22]]) add(tank, mesh({ geo: G.cone, material: 0x5E9C5A, x: 0.08, y: 0.94 + height / 2, z })).scale.set(0.04, height, 0.04);
  tankFish.position.copy(tank.position);
  cellar.add(tankFish);
  // a plant in the corner, and the coat rack by the door with his spare hat
  const plant = add(cellar, new Group()); plant.position.set(PLANT.x, CY, PLANT.z);
  add(plant, mesh({ geo: new CylinderGeometry(0.28, 0.22, 0.5, 12), material: 0x8E4A2E, x: 0, y: 0.25, z: 0, cast: true }));
  for (const [x, y, z, radius] of [[0, 0.8, 0, 0.32], [0.15, 1.05, 0.05, 0.24], [-0.12, 1.0, -0.08, 0.22], [0, 1.25, 0, 0.18]]) {
    add(plant, mesh({ geo: G.sphere, material: 0x3E7A3E, x, y, z, cast: true })).scale.setScalar(radius);
  }
  const rack = add(cellar, new Group()); rack.position.set(RACK.x, CY, RACK.z);
  add(rack, mesh({ geo: G.cyl, material: WOOD_DARK, x: 0, y: 0.9, z: 0, cast: true })).scale.set(0.04, 1.8, 0.04);
  for (let i = 0; i < 3; i++) { const foot = box({ parent: rack, color: WOOD_DARK, x: 0, y: 0.03, z: 0, sx: 0.5, sy: 0.04, sz: 0.05 }); foot.rotation.y = i * Math.PI / 3; }
  // his spare, not another of the fedora he's wearing: a straw boater with a navy band, the same size (fugu.ts' brim, at
  // his 1.15), hung on the top of the pole
  const spare = add(rack, new Group()); spare.position.set(0.06, 1.84, 0); spare.rotation.set(0.12, 0, -0.2);
  add(spare, mesh({ geo: new CylinderGeometry(0.425, 0.425, 0.028, 20), material: STRAW, x: 0, y: 0, z: 0, cast: true }));
  add(spare, mesh({ geo: new TorusGeometry(0.425, 0.016, 5, 24), material: 0xC9AE62 })).rotation.x = Math.PI / 2;
  add(spare, mesh({ geo: new CylinderGeometry(0.25, 0.26, 0.17, 18), material: STRAW, x: 0, y: 0.095, z: 0, cast: true }));
  add(spare, mesh({ geo: new CylinderGeometry(0.265, 0.265, 0.06, 18), material: 0x1F3A5F, x: 0, y: 0.045, z: 0 }));
  add(rack, mesh({ geo: G.box, material: 0xC49A5A, x: -0.1, y: 1.35, z: 0, cast: true })).scale.set(0.12, 0.7, 0.3);
});

// ---------- the ladder up to the dock, in the daylight coming down through the hatch ----------
later(() => {
  const group = add(cellar, new Group()); group.position.copy(LADDER); group.rotation.y = Math.PI / 2;
  for (const scale2 of [-1, 1]) box({ parent: group, color: WOOD, x: scale2 * 0.3, y: 3.4, z: 0, sx: 0.08, sy: 6.8, sz: 0.08 });
  for (let y = 0.35; y < 6.6; y += 0.42) box({ parent: group, color: WOOD, x: 0, y, z: 0, sx: 0.6, sy: 0.05, sz: 0.06 });
  const beam = add(group, mesh({ geo: new ConeGeometry(BEAM_R, 7.2, 20, 1, true), material: new MeshBasicMaterial({ color: 0xBFE3FF, transparent: true, opacity: 0.09, blending: AdditiveBlending, depthWrite: false }) }));
  beam.position.y = 3.6;
  beam.renderOrder = 2;
});

// ---------- the drummers' drums (the Underground Arena's) ----------
export const DRUMS = [compute(-9.9, CY, RING.z - 2.6), compute(-9.9, CY, RING.z + 2.6)];
later(() => {
  for (const at of DRUMS) {
    const group = add(parts.drums, new Group()); group.position.set(at.x, CY, at.z);
    const mesh2 = add(group, mesh({ geo: new CylinderGeometry(0.42, 0.42, 0.55, 16), material: 0x7A3B2E, x: 0, y: 0.75, z: 0, cast: true }));
    mesh2.rotation.z = Math.PI / 2;
    for (const scale2 of [-1, 1]) add(group, mesh({ geo: new CylinderGeometry(0.43, 0.43, 0.02, 16), material: 0xF2E6CC, x: scale2 * 0.28, y: 0.75, z: 0 })).rotation.z = Math.PI / 2;
    box({ parent: group, color: WOOD_DARK, x: 0, y: 0.3, z: 0, sx: 0.5, sy: 0.6, sz: 0.5 });
  }
});

/** Puts up the venue's tier `t` (0 to 3), and everything below it: the stands it adds, and its decorations. */
export function showVenue(time: number) {
  parts.bleachers.visible = time >= 1;
  parts.tier.visible = parts.drums.visible = time >= 2;
  parts.vip.visible = time >= 3;
}
/** Whether the doorman's door, the out-of-order stall's back in the restroom's west wall, is shut (southDoor.ts opens and
 *  shuts it): shut, it's in the way. */
export const southDoor = { shut: true };
/** Whether the out-of-order stall's taped across (resto.ts keeps it): taped, its door's in the way. */
export const stallTape = { up: true };
/** The Undertow's found: the earth behind the restroom's west wall is gone, and through it the Family's club.
 *  (Its lamps' light is there all along, dark till then, as the grow room's is.) */
export function showDen(on = true) {
  parts.den.visible = on;
  parts.denHidden.visible = !on;
  found.den = on;
  lights[9].intensity = on ? DEN_GLOW[0] : 0;
  lights[10].intensity = on ? DEN_GLOW[1] : 0;
  lights[11].intensity = on ? DEN_GLOW[2] : 0;
  lights[12].intensity = on ? DEN_GLOW[3] : 0;
}
/** The grow room is found: the prep hall's stone wall comes down, its gate open, and there it is. */
export function showGrowRoom(on = true) {
  parts.grow.visible = on;
  parts.hidden.visible = !on;
  found.grow = on;
  lights[7].intensity = on ? GROW_GLOW : 0;
}

// ---------- light ----------
/** The cellar's lights: the lamp over the ring, two lanterns' worth of warm light over the stands, the hearth's fire
 *  (lighting the hearth room), the hatch's daylight (the landing), the office's lamp, the dumbwaiter's lamp in the prep
 *  hall, (once it's found) the grow room's sickly glow, the cookware shop's lamp, (once it's found) the Undertow's
 *  cold light over the room and its bar's warm glow. */
export const lights = [
  new PointLight(0xFFD7A0, 16, 15, 1.2), new PointLight(0xFF9A5A, 9, 10, 1.5), new PointLight(0xFF9A5A, 9, 10, 1.5),
  new PointLight(0xFF9A4A, 8, 8, 1.5), new PointLight(0xCFE8FF, 10, 7, 1.4), new PointLight(0xFFC77A, 8, 9, 1.4),
  new PointLight(0xFFD08A, 8, 9, 1.4), new PointLight(0x9CE6C8, 9, 11, 1.4), new PointLight(0xFFC98A, 7, 8, 1.4),
  // (the Undertow's, on dice of their own, as its parts are: the club's teal over the room, the bar's amber, Harry's
  // lamp's warm light over his desk, and a low rosy one in Eddie's room)
  ...apart(() => [new PointLight(0xB8E6DE, 12, 13, 1.3), new PointLight(0xFFA27A, 7, 8, 1.4), new PointLight(0xFFD9A0, 7, 7, 1.4), new PointLight(0xFFC4A8, 7, 7, 1.4)], dice(0xDE11)),
  // (and Mama Moray's warm light over her hall and its wing, on dice of its own too)
  ...apart(() => [new PointLight(0xFFC080, 8, 11, 1.4)], dice(0x4E572)),
];
lights[0].position.set(RING.x, CY + 5.35, RING.z);
lights[1].position.set(RING.x, CY + 3.4, ARENA.z0 + 1.5);
lights[2].position.set(ARENA.x0 + 1.5, CY + 3.4, RING.z + 1);
lights[3].position.set(HEARTH.x, CY + 1.1, HEARTH.z + 1.3);
lights[4].position.set(LADDER.x - 1.2, CY + 4, LADDER.z + 0.8);
lights[5].position.set(OFFICE.x + 1.5, CY + 3.4, OFFICE.z + 1.2);
lights[6].position.set((PREP.x0 + PREP.x1) / 2 + 1, CY + 3.2, (PREP.z0 + PREP.z1) / 2);
lights[7].position.set((GROW.x0 + GROW.x1) / 2, CY + 3.0, (GROW.z0 + GROW.z1) / 2);
lights[8].position.set(BENCH.x + 2.2, CY + 2.8, BENCH.z);
lights[9].position.set((DEN.x0 + DEN.x1) / 2 + 1, CY + 3.0, DEN.z0 + 3.2);
lights[10].position.set(DEN_BAR.x0 + 1.5, CY + 2.3, DEN.z0 + 3.4);
lights[11].position.set(DESKS.harry.x + 0.6, CY + 2.3, DESKS.harry.z + 0.5);
lights[12].position.set(DESKS.eddie.x + 1.0, CY + 2.3, DESKS.eddie.z);
lights[13].position.set(RESTO.x1 - 1.0, CY + 2.7, RESTO.z1 + 0.3);
const GROW_GLOW = lights[7].intensity, DEN_GLOW = [lights[9].intensity, lights[10].intensity, lights[11].intensity, lights[12].intensity];
lights[7].intensity = lights[9].intensity = lights[10].intensity = lights[11].intensity = lights[12].intensity = 0;
lights.forEach(pointLight => { pointLight.visible = false; scene.add(pointLight); });
/** The cellar's sky: near-black brown, warm low light, as stage.ts's day and dusk are for the world above. */
export const CELLAR_SKY = { bg: new Color(0x1B1512), sky: 0xFFD7A8, grd: 0x4A3428, hemi: 0.4, sun: 0xFFC98F, sunI: 0.34 };

/** Shows the cellar (stage 3), building it first if it's not built yet. */
export function showCellar() { buildCellar(); cellar.visible = true; }
/** The cellar's lights on while the player's down there, off above (each light costs every material in the scene). */
// (the grow room's glow is there all along, dark till it's found: lighting a new light mid-bout would recompile every
// material in the scene)
export function cellarLights(on: boolean) { lit = on; showLamps(); }

// ---------- Low: four lamps for fourteen ----------
// Every light is worked out for every pixel of everything drawn, so on Low (graphics.ts) the cellar is lit by four
// lamps standing in for the four of its own nearest where the camera looks, each with that lamp's colour, strength,
// reach and place; High has all fourteen. A lamp that's no longer among the four fades out before its stand-in takes
// the next one, which fades in, so nothing pops as the player goes from room to room. (Switching between them
// recompiles the materials once, as the lights' count changes.)
const STAND_INS = 4, SWAP = 0.3;
/** How many stand-ins light the cellar: two on Potato. */
const standing = () => (isPotato() ? 2 : STAND_INS);
/** The stand-ins (on dice of their own, as the Undertow's lamps are). */
export const standIns = apart(() => Array.from({ length: STAND_INS }, () => new PointLight(0xFFFFFF, 0)), dice(0x1A4B5));
/** Which lamp each stands in for (-1: none), and how far faded in. */
const holds = standIns.map(() => ({ i: -1, k: 0 }));
standIns.forEach(pointLight => { pointLight.visible = false; scene.add(pointLight); });
let lit = false;
function showLamps() {
  const low = !isHigh();
  lights.forEach(pointLight => { pointLight.visible = lit && !low; });
  standIns.forEach((pointLight, index2) => { pointLight.visible = lit && low && index2 < standing(); });
}
onQuality(showLamps);
/** On Low, the four lit lamps nearest `at` (where the camera looks; two on Potato), every frame the player's down there. */
export function updLamps(at: XZ, dt: number) {
  sweepPeriodically(dt);
  if (isHigh() || !lit) return;
  // (the ones that light the spot most, their strength falling off over their reach, and a little light still from
  // those it's out of reach of, nearest first; the lamps held now count a fifth more, so two about as bright there
  // don't swap back and forth)
  const held = new Set(holds.map(hold => hold.i));
  const lit_ = lights.map((pointLight, i) => {
    if (pointLight.intensity <= 0) return -1;
    const distance2 = Math.hypot(pointLight.position.x - at.x, pointLight.position.z - at.z), factor = Math.max(0, 1 - distance2 / (pointLight.distance || 20));
    return (pointLight.intensity * factor * factor + 0.01 / (1 + distance2)) * (held.has(i) ? 1.2 : 1);
  });
  const want = lit_.map((_, i) => i).filter(i => lit_[i] >= 0).sort((first2, second) => lit_[second] - lit_[first2]).slice(0, standing());
  // (all of them at once the first time: just come down, or just switched to Low)
  const first = holds.every(hold => hold.i < 0);
  for (const [count2, height] of holds.entries()) {
    // (a stand-in not shown, on Potato, holds nothing: it'd take the lamp the one shown is waiting for)
    if (count2 >= standing()) { height.i = -1; height.k = 0; standIns[count2].intensity = 0; continue; }
    if (height.i >= 0 && want.includes(height.i)) height.k = Math.min(1, height.k + dt / SWAP);
    else if ((height.k = Math.max(0, height.k - dt / SWAP)) === 0) {
      height.i = want.find(i => !holds.some(hold => hold.i === i)) ?? -1;
      if (first) height.k = 1;
    }
    const pointLight = standIns[count2], left = lights[height.i];
    if (!left) { pointLight.intensity = 0; continue; }
    pointLight.color.copy(left.color); pointLight.distance = left.distance; pointLight.decay = left.decay; pointLight.position.copy(left.position); pointLight.intensity = left.intensity * height.k;
  }
}
onQuality(() => { for (const hold of holds) { hold.i = -1; hold.k = 0; } });
// (each time the cellar's drawn, round where the camera looks)
eachDrawing(dt => updLamps(sun.target.position, dt));

// ---------- Low: the small things cast no shadows ----------
// Every shadow is the thing drawn again, so on Low only the big things down here cast one: the walls, the ring, the
// stands, the counters, the machines, people. What's small (under half a metre every way) or thin like a rod (a rail,
// a chair's leg, a rope) casts none. (The furniture baked into one mesh keeps its shadow whole: it's one thing to
// draw either way. Figures merged into a few meshes, family.ts, leave theirs out themselves.)
const SMALL = 0.5, ROD = 0.08, box3 = new Box3(), dims = new Vector3();
let sweepT = 0;
/** Small or rod-thin, where it stands. */
function slight(mesh2: Mesh) {
  const geometry2 = mesh2.geometry;
  if (!geometry2.boundingBox) geometry2.computeBoundingBox();
  const vector3Tuple = box3.copy(geometry2.boundingBox!).applyMatrix4(mesh2.matrixWorld).getSize(dims).toArray().sort((first2, second) => first2 - second);
  return vector3Tuple[2] < SMALL || vector3Tuple[1] < ROD;
}
/** Puts each small thing's shadow out (Low) or back (High). */
function sweepShadows() {
  const low = !isHigh();
  cellar.updateMatrixWorld();
  cellar.traverse(object => {
    // (someone drawn as one, characters.ts: their arms and legs are as slight as ever, so they cast with the body's alone;
    // asked by name, as importing people here would make their shapes as the cellar loads, on its luck)
    if ('limbShadows' in object) (object as { limbShadows: boolean }).limbShadows = !low;
    const mesh2 = object as Mesh;
    if (!mesh2.isMesh || (mesh2 as unknown as InstancedMesh).isInstancedMesh || mesh2.onBeforeShadow !== Mesh.prototype.onBeforeShadow) return;
    if (low && mesh2.castShadow && slight(mesh2)) { mesh2.castShadow = false; mesh2.userData.slight = true; }
    else if (!low && mesh2.userData.slight) { mesh2.castShadow = true; delete mesh2.userData.slight; }
  });
}
onQuality(sweepShadows);
/** On Low, now and then, for what's come into the cellar since (bowls, the machines bought). Not on Potato, which casts
 *  no shadows: the sweep when it changes to Low catches up. */
function sweepPeriodically(dt: number) {
  if (isHigh() || isPotato() || (sweepT -= dt) > 0) return;
  sweepT = 2;
  sweepShadows();
}

// ---------- walking ----------
/** What a walker can't walk through down here, as boxes (centre and half-sizes, a walker's width included): the ring,
 *  the stands, the soup bar, the sake barrels, the gong and the cashier's window, the hearth and the counter, the
 *  dumbwaiter and its bins, the machines built so far, the teppo post, the office's furniture, and what the venue's
 *  tiers add. (The rooms' walls are where the floor ends: layout.ts.) */
export function cellarBoxes({ machines = { rice: 0, fish: 0, mush: 0 }, player = false }: { machines?: Record<'rice' | 'fish' | 'mush', number>; player?: boolean } = {}) {
  const visible2 = parts.tier.visible;
  const boxes: [cx: number, cz: number, hx: number, hz: number][] = [
    [RING.x, RING.z, RING_HALF + RING_FOOT + 0.2, RING_HALF + RING_FOOT + 0.2],
    [(BACK.a0 + BACK.a1) / 2, BACK.wall + (visible2 ? 1.5 : 1.1), (BACK.a1 - BACK.a0) / 2 + 0.2, visible2 ? 1.65 : 1.2],
    ...BAR_BOXES,
    // (the flap's shut to everyone but the player, and to them till it's open)
    ...(player && flapOpen() ? [] : [FLAP_BOX]),
    [GONG.x, GONG.z, 1.15, 0.45],
    [CASHIER.x, CASHIER.z, 0.65, 1.3],
    [TEPPO.x, TEPPO.z, 0.5, 0.5],
    [KOMO.x, KOMO.z, 0.5, 1.45],
    // (the bowl line's ramp, hood to top, once it's laid)
    ...(lineRamp.up ? [[lineRamp.at.x, (lineRamp.at.foot - 0.65 + BAR.z0) / 2, 0.38, (BAR.z0 - lineRamp.at.foot + 0.65) / 2] as [number, number, number, number]] : []),
    // the hearth room: the hearth and the counter behind it, and the bowl counter
    [HEARTH.x, (KITCHEN.z0 + HEARTH.z + HEARTH.d / 2 + 0.6) / 2, HEARTH.w / 2 + 0.3, (HEARTH.z + HEARTH.d / 2 + 0.6 - KITCHEN.z0) / 2 + 0.3],
    [COUNTER.x, COUNTER.z, 0.75, 0.95],
    // the prep hall: the sacks (what comes down the dumbwaiters is all behind the east wall)
    [SACKS.x, SACKS.z, 0.45, 0.6],
    ...KITCHEN_BINS.map((vector): [number, number, number, number] => [vector.x, vector.z, 0.65, 0.65]),
    // the cookware shop: the counter, the tansu, the crates of crockery, the clay pots, the shelves, the showcase, the
    // steamers, the stock pots and the crock
    [BENCH.x, BENCH.z, BENCH.w / 2 + 0.1, BENCH.d / 2 + 0.1],
    [TANSU.x, TANSU.z, 0.7, 0.5],
    [CRATES.x, CRATES.z, 0.95, 0.45],
    [DONABE.x, DONABE.z, 0.85, 0.5],
    [SHELF.x, SHELF.z, 0.4, 0.95],
    [SHOWCASE.x, SHOWCASE.z, 1.15, 0.45],
    [STEAMERS.x, STEAMERS.z, 0.75, 0.4],
    [POTS.x, POTS.z, 0.85, 0.45],
    [CROCK.x, CROCK.z, 0.45, 0.45],
    // Mama Moray's (resto.ts): her counter and her behind it, the stools along its front, the tables and their stools,
    // the restroom's basins and its stalls (the first shut; the second's front either side of its door, its south side
    // and its toilet), and the out-of-order stall's tape till the doorman's let you in
    [(MAMA_COUNTER.x0 + MAMA_COUNTER.x1) / 2, (RESTO.z0 + MAMA_COUNTER.z1) / 2, (MAMA_COUNTER.x1 - MAMA_COUNTER.x0) / 2 + 0.2, (MAMA_COUNTER.z1 - RESTO.z0) / 2 + 0.2],
    [(STOOLS[0].x + STOOLS[STOOLS.length - 1].x) / 2, STOOLS[0].z, (STOOLS[STOOLS.length - 1].x - STOOLS[0].x) / 2 + 0.35, 0.35],
    ...TABLES.map((point): [number, number, number, number] => [point.x, point.z, TABLE_SEAT + 0.35, 0.6]),
    [RESTO.x0 + 0.42, RESTO.z0 + 0.3, 0.4, 0.3],
    ...BASINS.map((point): [number, number, number, number] => [point.x, point.z, 0.4, 0.35]),
    [(LOO.x0 + STALLS.x) / 2, (STALLS.a.z0 + STALLS.a.z1) / 2, (STALLS.x - LOO.x0) / 2 + 0.15, (STALLS.a.z1 - STALLS.a.z0) / 2 + 0.15],
    [STALLS.x, (STALLS.b.z0 + STALL_DOOR.z0) / 2, 0.15, (STALL_DOOR.z0 - STALLS.b.z0) / 2 + 0.1],
    [STALLS.x, (STALL_DOOR.z1 + STALLS.b.z1) / 2, 0.15, (STALLS.b.z1 - STALL_DOOR.z1) / 2 + 0.1],
    [(LOO.x0 + STALLS.x) / 2, STALLS.b.z1, (STALLS.x - LOO.x0) / 2 + 0.15, 0.15],
    [LOO.x0 + 0.62, STALLS.b.z1 - 0.23, 0.35, 0.25],
    ...(!stallTape.up ? [] : [[STALLS.x, (STALL_DOOR.z0 + STALL_DOOR.z1) / 2, 0.15, (STALL_DOOR.z1 - STALL_DOOR.z0) / 2] as [number, number, number, number]]),
    // the office: the dais and the desk, the safe, the visitors' chairs, the cabinet, the fish tank, the plant and the rack
    [(DAIS.x0 + DAIS.x1) / 2, (DAIS.z0 + DAIS.z1) / 2, (DAIS.x1 - DAIS.x0) / 2 + 0.3, (DAIS.z1 - DAIS.z0) / 2 + 0.3],
    [VAULT.x, VAULT.z, 0.9, 0.85],
    ...GUESTS.map((group): [number, number, number, number] => [group.x, group.z, 0.5, 0.5]),
    [CABINET.x, CABINET.z, 0.6, 0.7],
    [TANK.x, TANK.z, 0.6, 1.05],
    [PLANT.x, PLANT.z, 0.55, 0.55],
    [RACK.x, RACK.z, 0.4, 0.4],
  ];
  // the Undertow, once it's found: the booths under the arches from the wall to the front of their tables, Eddie's room
  // (his banquette and table, his bodyguards, the champagne, the lamp and the palm), Harry's office, Tommy's card room (his
  // table, him behind it, his screen, his easel), the bar, the stools, the tables, the stage and the barrels; and the
  // doorman's door, the out-of-order stall's back, while it's shut
  if (found.den) {
    const eddie2 = DESKS.eddie, harry2 = DESKS.harry, tommy2 = DESKS.tommy;
    /** A box from z0 to z1, `hx` either side of x. */
    const along = ({ x, hx, z0, z1 }: { x: number; hx: number; z0: number; z1: number }): [number, number, number, number] => [x, (z0 + z1) / 2, hx, (z1 - z0) / 2];
    const BS = BANDSTAND;
    boxes.push([(BS.x0 + BS.x1) / 2, (DEN.z0 + BS.z1 + 0.3) / 2, (BS.x1 - BS.x0) / 2 + 0.15, (BS.z1 + 0.3 - DEN.z0) / 2 + 0.15]);
    // (the booths round the walls, each all the way out to its benches' ends; the lounge's rail, a run at a time)
    for (const second of WALL_BOOTHS) {
      const color2 = inBooth(second, 0, 0.5), wide = Math.abs(Math.sin(second.into)) > 0.5;
      boxes.push([color2.x, color2.z, wide ? 0.62 : 1.0, wide ? 1.0 : 0.62]);
    }
    const ends = [LOUNGE.x0, ...LOUNGE.gaps.flat()];
    for (let index2 = 0; index2 + 1 < ends.length; index2 += 2) boxes.push([(ends[index2] + ends[index2 + 1]) / 2, LOUNGE.z, (ends[index2 + 1] - ends[index2]) / 2 + 0.05, 0.1]);
    boxes.push([(VIP.x0 + eddie2.x + eddie2.r + 0.2) / 2, eddie2.z, (eddie2.x + eddie2.r + 0.2 - VIP.x0) / 2, 1.15]);
    for (const group of GUARDS) boxes.push([group.x, group.z, 0.32, 0.32]);
    boxes.push([eddie2.x + 0.25, eddie2.z + eddie2.r + 0.55, 0.25, 0.25], [VIP.x1 - 0.35, VIP.z0 + 0.35, 0.3, 0.3], [VIP.x1 - 0.42, VIP.z1 - 0.42, 0.4, 0.4]);
    // (Harry's office: his desk and him behind it, the cabinets and the safe along the back wall, his bookkeeper's desk
    // and him, the hat stand, the water cooler and the kelp)
    const pieces = LEDGER, fx1 = pieces.files.x + (pieces.files.n - 1) * 0.58 + 0.26;
    boxes.push([harry2.x, harry2.z, harry2.w / 2 + 0.2, harry2.d / 2 + 0.2], along({ x: LOANS.x0 + 0.5, hx: 0.55, z0: harry2.z - harry2.d / 2 - 0.1, z1: harry2.z + harry2.d / 2 + 0.1 }));
    boxes.push([(LOANS.x0 + fx1) / 2, LOANS.z0 + 0.28, (fx1 - LOANS.x0) / 2 + 0.2, 0.48]);
    boxes.push(along({ x: (LOANS.x0 + pieces.desk.x + pieces.desk.w / 2) / 2, hx: (pieces.desk.x + pieces.desk.w / 2 - LOANS.x0) / 2 + 0.2, z0: pieces.desk.z - pieces.desk.d / 2 - 0.2, z1: LOANS.z1 }));
    boxes.push([pieces.hats.x, pieces.hats.z, 0.32, 0.32], [pieces.cooler.x, pieces.cooler.z, 0.36, 0.36], [pieces.kelp.x, pieces.kelp.z, 0.4, 0.4]);
    // (Tommy's, turned as he sits: a box from his table's middle `x0` to `x1` along his front and `z0` to `z1` out from it)
    const turned = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }): [number, number, number, number] => {
      const face2 = BOOTHS.tommy.face, cosine = Math.cos(face2), sn = Math.sin(face2), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      const hx = Math.abs(cosine) * (x1 - x0) / 2 + Math.abs(sn) * (z1 - z0) / 2, hz = Math.abs(sn) * (x1 - x0) / 2 + Math.abs(cosine) * (z1 - z0) / 2;
      return [tommy2.x + mx * cosine + mz * sn, tommy2.z - mx * sn + mz * cosine, hx, hz];
    };
    const him = Math.hypot(BOOTHS.tommy.x - tommy2.x, BOOTHS.tommy.z - tommy2.z);
    boxes.push(turned({ x0: -tommy2.w / 2 - 0.2, x1: tommy2.w / 2 + 0.2, z0: -him - 0.75, z1: tommy2.d / 2 + 0.2 }), turned({ x0: -tommy2.w / 2 - 0.7, x1: -tommy2.w / 2 - 0.1, z0: -0.15, z1: 0.45 }));
    const end2 = DEN_BAR;
    boxes.push([(end2.x0 + end2.x1) / 2, (DEN.z0 + end2.front) / 2, (end2.x1 - end2.x0) / 2 + 0.25, (end2.front - DEN.z0) / 2 + 0.2]);
    for (const point of DEN_STOOLS) boxes.push([point.x, point.z, 0.38, 0.38]);
    for (const time of Object.values(DEN_TABLES)) boxes.push([time.x, time.z, 0.6, 0.6]);
    boxes.push([COAT_SPOT.x, COAT_SPOT.z, 0.3, 0.3]);
    for (const time2 of AUDIENCE) boxes.push([time2.x, time2.z, time2.r + 0.08, time2.r + 0.08]);
    for (const color3 of AUDIENCE_CHAIRS) boxes.push([color3.x, color3.z, 0.22, 0.22]);
    boxes.push([CHAT.x, CHAT.z, 0.3, 0.3], [CHAT.a.x, CHAT.a.z, 0.22, 0.22], [CHAT.b.x, CHAT.b.z, 0.22, 0.22]);
    for (const point2 of DANCERS) boxes.push([point2.x, point2.z, 0.5, 0.5]);
    boxes.push([STAGE.x, STAGE.z + STAGE.r / 2, STAGE.r + 0.15, STAGE.r / 2 + 0.15], [BARRELS.x, BARRELS.z, 0.5, 0.85]);
    if (southDoor.shut) boxes.push(along({ x: CLUB_DOOR.x, hx: 0.2, z0: CLUB_DOOR.z0, z1: CLUB_DOOR.z1 }));
  }
  for (const factor of ['rice', 'fish', 'mush'] as const) {
    if (factor === 'mush' && !found.grow) continue;
    for (let i = 0; i < Math.min(MAX_MACHINES, machines[factor]); i++) {
      const point3 = machineAt(factor, i);
      boxes.push(factor === 'mush' ? [point3.x, point3.z, 1.25, 0.65] : [point3.x, point3.z, 0.5, 0.5]);
    }
  }
  if (parts.bleachers.visible) boxes.push([WEST.wall + (visible2 ? 1.5 : 1.1), (WEST.a0 + WEST.a1) / 2, visible2 ? 1.65 : 1.2, (WEST.a1 - WEST.a0) / 2 + 0.2]);
  if (parts.vip.visible) boxes.push([RING.x, VIP_Z + 0.05, 3.75, 0.5]);
  if (parts.drums.visible) for (const vector of DRUMS) boxes.push([vector.x, vector.z, 0.6, 0.6]);
  return boxes;
}
/** Keeps the player out of everything in the cellar they can't walk through: out by the nearest side that's clear of
 *  every box and still on the floor, or the nearest corner where two boxes' sides meet. (Pushed out of each box in
 *  turn, two that touch, or one against a wall, would bounce them back and forth between, a frame each; and in a pocket
 *  where three meet, every way straight out can be shut, but its corner, so it's tried too: report 29, where the way
 *  out from between the bandstand and Velvet's stage was its far end, 4 m off.) */
export function collideCellar(point: XZ, machines?: Record<'rice' | 'fish' | 'mush', number>) {
  const boxes = cellarBoxes({ machines, player: true }), floors = walkable();
  const inside = ({ x, z, coordinates: [cx, cz, hx, hz], entry = 1e-6 }: { x: number; z: number; coordinates: (typeof boxes)[number]; entry?: number }) => Math.abs(x - cx) < hx - entry && Math.abs(z - cz) < hz - entry;
  const blocked = (x: number, z: number) => boxes.some(boxe => inside({ x, z, coordinates: boxe }));
  if (!blocked(point.x, point.z)) return;
  const hits = boxes.filter(boxe => inside({ x: point.x, z: point.z, coordinates: boxe, entry: 0 }));
  let bx = 0, bz = 0, bd = Infinity;
  /** Takes (x, z) if it's nearer than the best so far, clear of every box and on the floor. */
  const tryAt = (x: number, z: number) => {
    const distance2 = (x - point.x) ** 2 + (z - point.z) ** 2;
    if (distance2 >= bd || blocked(x, z)) return;
    const other = { x, z }; keepOnFloor(other, floors);
    if (other.x === x && other.z === z) { bd = distance2; bx = x; bz = z; }
  };
  // (straight out of each box it's in, by each side; then each corner of one box's side and another's front or back,
  // always further than either side alone, so only taken when they're both shut)
  for (const [cx, cz, hx, hz] of hits) { tryAt(cx - hx, point.z); tryAt(cx + hx, point.z); tryAt(point.x, cz - hz); tryAt(point.x, cz + hz); }
  for (const hit2 of hits) for (const second of hits) for (let step = -1; step <= 1; step += 2) for (let time = -1; time <= 1; time += 2) tryAt(hit2[0] + step * hit2[2], second[1] + time * second[3]);
  if (bd < Infinity) { point.x = bx; point.z = bz; return; }
  for (const [cx, cz, hx, hz] of boxes) pushOutOfBox({ point, cx, cz, hx, hz });
}

// ---------- one mesh for the furniture ----------
/** The vertex-coloured material the furniture's baked with, by side. */
const bakedMats = new Map<Facing, MeshLambertMaterial>();
const bakedMat = (side: Facing) => bakedMats.get(side) ?? bakedMats.set(side, new MeshLambertMaterial({ vertexColors: true, side })).get(side)!;
/** The baked furniture's shading by the floor, as if light couldn't quite reach in under things (ambient occlusion,
 *  baked once into its vertex colours, so it costs nothing to draw): darkest, `low` of its colour, where it meets the
 *  floor, up to its full colour `up` metres over it; and its undersides a shade darker still. The floor itself, and
 *  whatever lies flat on it, as it is. */
const AO = { low: 0.6, up: 0.55, under: 0.85 };
function occlude(geometry2: BufferGeometry, lift: number) {
  const pos = geometry2.attributes.position, nor = geometry2.attributes.normal, col = geometry2.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const height = pos.getY(i) + lift, ny = nor.getY(i);
    if (ny > 0.7 && height < 0.04) continue;
    const factor = Math.min(1, Math.max(0, height / AO.up)), item = (AO.low + (1 - AO.low) * factor * factor * (3 - 2 * factor)) * (ny < -0.5 ? AO.under : 1);
    col.setXYZ(i, col.getX(i) * item, col.getY(i) * item, col.getZ(i) * item);
  }
}
/** Whether a mesh is plain furniture: one flat colour, nothing drawn on it, not glowing, not see-through. */
const plain = (material2: Material | Material[]): material2 is MeshLambertMaterial => !Array.isArray(material2) && material2 instanceof MeshLambertMaterial
  && !material2.map && !material2.transparent && material2.opacity === 1 && !material2.vertexColors && material2.emissive.getHex() === 0;
/**
 * Bakes the still furniture under `root` into a few meshes: every plain one that's shown is merged, its colour as a
 * vertex colour, into one mesh per side and shadow setting, in `root`'s own space (so a part popping in still pops).
 * What moves or changes (`keep`) is left as it is. The cellar has nearly two thousand meshes, and a phone can't draw
 * that many one by one with a boss's crowd on the floor.
 */
function bakeStill(root: Object3D, keep: Set<Object3D>) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert(), m4 = new Matrix4(), lift = root.matrixWorld.elements[13] - CY;
  const bins = new Map<string, BufferGeometry[]>(), baked: Mesh[] = [];
  const walk = (object: Object3D) => {
    for (const object2 of object.children) {
      if (keep.has(object2) || !object2.visible) continue;
      const mesh2 = object2 as Mesh;
      if (!mesh2.isMesh || (mesh2 as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || object2.children.length || !plain(mesh2.material)) { walk(object2); continue; }
      const geometry2 = mesh2.geometry.index ? mesh2.geometry.toNonIndexed() : copyGeo(mesh2.geometry);
      for (const key2 of Object.keys(geometry2.attributes)) if (key2 !== 'position' && key2 !== 'normal') geometry2.deleteAttribute(key2);
      m4.multiplyMatrices(toRoot, mesh2.matrixWorld);
      geometry2.applyMatrix4(m4);
      // (mirrored, its triangles turn inside out: turned back)
      if (m4.determinant() < 0) {
        for (const bufferAttribute of [geometry2.attributes.position, geometry2.attributes.normal]) {
          for (let i = 0; i < bufferAttribute.count; i += 3) for (let j = 0; j < bufferAttribute.itemSize; j++) { const time = bufferAttribute.array[(i + 1) * bufferAttribute.itemSize + j]; bufferAttribute.array[(i + 1) * bufferAttribute.itemSize + j] = bufferAttribute.array[(i + 2) * bufferAttribute.itemSize + j]; bufferAttribute.array[(i + 2) * bufferAttribute.itemSize + j] = time; }
        }
      }
      paint(geometry2, mesh2.material.color.getHex());
      occlude(geometry2, lift);
      const key = `${+mesh2.castShadow}${+mesh2.receiveShadow}${mesh2.material.side}`;
      (bins.get(key) ?? bins.set(key, []).get(key)!).push(geometry2);
      baked.push(mesh2);
    }
  };
  walk(root);
  for (const mesh2 of baked) mesh2.removeFromParent();
  for (const [key, geos] of bins) {
    const mesh3 = new Mesh(mergeGeometries(geos)!, bakedMat(Number(key[2]) as Facing));
    mesh3.castShadow = key[0] === '1'; mesh3.receiveShadow = key[1] === '1';
    root.add(mesh3);
    geos.forEach(geometry2 => geometry2.dispose());
  }
}

/**
 * Merges the still meshes under `root` (but not `keep`) that share a material and aren't plain furniture (bakeStill has
 * those): each material's lot into one mesh, in `root`'s own space, so a room full of lamps of a few kinds is drawn as a
 * few meshes rather than one per lamp.
 */
function bakeAlike(root: Object3D, keep: Set<Object3D>) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert(), m4 = new Matrix4();
  const bins = new Map<string, Mesh[]>();
  const walk = (object: Object3D) => {
    for (const object2 of object.children) {
      if (keep.has(object2) || !object2.visible) continue;
      const mesh2 = object2 as Mesh;
      if (!mesh2.isMesh || (mesh2 as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || object2.children.length) { walk(object2); continue; }
      const mat = mesh2.material;
      if (Array.isArray(mat) || plain(mat) || (mat as MeshLambertMaterial).vertexColors) continue;
      const key = `${mat.uuid}${+mesh2.castShadow}${+mesh2.receiveShadow}${mesh2.renderOrder}`;
      (bins.get(key) ?? bins.set(key, []).get(key)!).push(mesh2);
    }
  };
  walk(root);
  for (const ms of bins.values()) {
    if (ms.length < 2) continue;
    const uv = ms.every(mesh2 => mesh2.geometry.attributes.uv);
    const geos = ms.map(mesh2 => {
      const geometry2 = mesh2.geometry.index ? mesh2.geometry.toNonIndexed() : copyGeo(mesh2.geometry);
      for (const key2 of Object.keys(geometry2.attributes)) if (key2 !== 'position' && key2 !== 'normal' && !(uv && key2 === 'uv')) geometry2.deleteAttribute(key2);
      m4.multiplyMatrices(toRoot, mesh2.matrixWorld);
      geometry2.applyMatrix4(m4);
      if (m4.determinant() < 0) {
        for (const bufferAttribute of [geometry2.attributes.position, geometry2.attributes.normal]) {
          for (let i = 0; i < bufferAttribute.count; i += 3) for (let j = 0; j < bufferAttribute.itemSize; j++) { const time = bufferAttribute.array[(i + 1) * bufferAttribute.itemSize + j]; bufferAttribute.array[(i + 1) * bufferAttribute.itemSize + j] = bufferAttribute.array[(i + 2) * bufferAttribute.itemSize + j]; bufferAttribute.array[(i + 2) * bufferAttribute.itemSize + j] = time; }
        }
      }
      return geometry2;
    });
    const merged = mergeGeometries(geos);
    geos.forEach(geometry2 => geometry2.dispose());
    if (!merged) continue;
    const mesh2 = new Mesh(merged, ms[0].material);
    mesh2.castShadow = ms[0].castShadow; mesh2.receiveShadow = ms[0].receiveShadow; mesh2.renderOrder = ms[0].renderOrder;
    for (const mesh3 of ms) mesh3.removeFromParent();
    root.add(mesh2);
  }
}

// ---------- building it ----------
// Built as the game loaded, the cellar drew 16616 numbers from the game's luck (with the 2052 the clay ring before this
// one took) and 376 from the scenery's dice. Loading still draws them all, so everything after is as it was: what it
// makes now that's shared with what's built after it, up in the world, as building it made it then (its plain colours,
// and the shadows of the kit's shapes it used first), so that's found made, as it was, rather than made and drawn for;
// and the rest of the numbers, BUILT_WITH.
/** What building the cellar drew that loading doesn't otherwise, from the luck and from the scenery's dice. */
const BUILT_WITH = { luck: 15536, scenery: 364 };
/** Every colour the cellar's plain furniture is (render.ts' mat), in the order building it first uses them. */
const ITS_COLOURS = [
  0x2A201A, 0x4A3A30, 0x5B3424, 0x4E4A46, 0x8A5A3B, 0x3A1418, 0x3E2418, 0x4E2E1E, 0x2A1810, 0xC9A23A, 0xF4F1EA,
  0x1B1A1E, 0xB8862E, 0x3A3530, 0x5E574E, 0x2E2E33, 0x8A8F96, 0x9AA4AC, 0x1B2430, 0x2A1A12, 0x15181D, 0x9C6644,
  0x8E2B2B, 0x2B3A67, 0xF2C14E, 0xC0392B, 0xD9C3A0, 0xC9A97A, 0x1E1612, 0x6E4C30, 0x7A5638, 0x7E9446, 0x5E6E30,
  0x8FA552, 0x1A1614, 0x8A6A1E, 0xE0BE5A, 0x3A2A20, 0x6B4130, 0xE8B04A, 0x9A5B3E, 0x5E3B2C, 0x7E4A33, 0x3E2A20,
  0x1E1410, 0xE6CFA0, 0xE59A6B, 0xC9CDD2, 0x8FC46A, 0x2A1E17, 0xB98B5A, 0xA67A4C, 0xC9A86A, 0xA88850, 0xCDB56C,
  0x3A2A1E, 0xD9B98A, 0xD9C47E, 0xD8EBF0, 0xF4F4EE, 0x3F7A3A, 0x4E8C45, 0xA8894E, 0xB89A5C, 0x23302A, 0xF2EEE6,
  0x3A1C12, 0x5A2E1C, 0x4A2416, 0x6E3A24, 0x1E1E22, 0xA87B50, 0x8C6440, 0xC9B271, 0xE6DCC8, 0x4B5257, 0x3E5A66,
  0x7A5236, 0x4A2A1C, 0x5A2618, 0x6E3220, 0x5E9C5A, 0x7A1E1E, 0xEFE3C4, 0x6B1E22, 0x2A2A2E, 0x2E3238, 0x3A3F46,
  0xE8E4D8, 0x1E2024, 0xA8322D, 0x5B4636, 0xC9B98E, 0xEBD38E, 0x8E4A2E, 0x3E7A3E, 0xC9AE62, 0x1F3A5F, 0xC49A5A,
  0x7A3B2E, 0xF2E6CC,
];
for (const color2 of ITS_COLOURS) mat(color2);
shadowsOf(K.ball, K.dome, G.cyl);
for (let i = 0; i < BUILT_WITH.luck; i++) Math.random();
quietly(() => { for (let i = 0; i < BUILT_WITH.scenery; i++) Math.random(); });
let built = false;
/**
 * Builds the cellar's rooms and furniture, the first time it's called: on dice of its own, off the game's luck and the
 * scenery's (how it looks never depends on what they throw: they only name what three.js makes). What the cellar's
 * other modules put in it as they loaded (the kitchen's lines and bowls, the bins, the gong's pads) is left as it is.
 */
export function buildCellar() {
  if (built) return;
  built = true;
  const theirs = [cellar, ...Object.values(parts)].flatMap(group => group.children);
  apart(() => {
    for (const callback of toBuild) callback();
    // (the gong's disc swings, the pot's stew changes colour, Mr. Fugu puffs up, the soup square's flap lifts, the bowl
    // counter goes once the bowl line's in; and the venue's parts, the grow room and the Undertow come and go, so each
    // is baked on its own)
    bakeStill(cellar, new Set<Object3D>([gongDisc, potMesh, boss, tankFish, barFrame, bowlTable.g!, ...Object.values(parts), ...theirs, ...moving]));
    for (const group of [...Object.values(parts), barFrame]) bakeStill(group, new Set(theirs));
    // (and the Undertow's lamps and glows, each kind merged into one: there are dozens of them)
    bakeAlike(parts.den, new Set(theirs));
  }, dice(0xCE11A));
}
