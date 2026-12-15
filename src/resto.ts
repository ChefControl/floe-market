// Mama Moray's Honest Chanko (stage 3): the Family's chanko restaurant out front, through the arena's south doorway.
// What the pot can't hold, once the ledge is stocked, goes to her (fight.ts, toResto): the bowls ride the hearth
// room's bowl line (bowlLine.ts; she gets none till it's bought) past the stall, under the arena's wall, and come up
// through a slot in her counter, and loop round it, and the fans on its stools take them as they pass; she keeps the till, and pays a cut of
// each bowl (the Family keeps the rest). The fans eat at the counter and at tables down the hall and its dining wing,
// each table's nabe on its burner, as many of them in as there's been chanko lately.
//
// It starts a wreck, and is put right level by level of Fix up the arena (stageOf, lookOf, dress): at 0 and 1 toppled
// tables, rubble, gaps in the floor, cobwebs and a torn curtain, shut; from 2 to 4 being cleared, still shut: the
// rubble stacked, a broom and a bucket, then the floor patched and the tables up, then the stools; at 5 patched and
// open, Mama at her till ("Open for business, dear."), and only then does she take her cut. She opens with the bowl
// slide (beating the second boss opens it), however fixed up the arena, and her place is dressed to match
// (fight.ts's restoLevel: 5 at least once she's open, 4 at most till then); then its looks: at 6 a back-street joint, plank walls,
// paper lanterns and a plain counter; at 7 Mama's touch, framed sumo photos and the family's portrait, red lanterns strung
// along the walls and checked cloths on the tables; at 8 the Family's front, dark panelling with a thin gold line, slim
// purple banners with a gold fish, a lacquered board and a dark counter. Shut or open, its hall's always walkable, to
// the restroom. Each level's close-up waits for the arena's (spotlight.ts, spotBusy). Its sound is restoSound.ts.
//
// Its restroom, off the wing, has two stalls: the first's in use, the second's out of order at every level, taped
// across, its toilet taped up, a bare bulb over it on a wire; and its back is the doorman's door into the Undertow
// (southDoor.ts, which tears the tape and flickers the bulb). Once the second boss is beaten, a pink light leaks under
// it. Everything's made on dice of its own (never the game's luck), the first time stage 3's dressed.
import {
  AdditiveBlending, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, type Material, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, type Object3D, PlaneGeometry, RepeatWrapping, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { cellar, CY, lights, stallTape, WALL } from './cellar';
import {
  BASINS, CLUB_DOOR, MAMA, MAMA_COUNTER as kitShapes, RISE, STALL_DOOR, STALLS, STOOLS, TABLE_SEAT, TABLES, TILL,
} from './cellarPlan';
import { belowGround, crowdModel, type Person } from './characters';
import { stallDoor } from './doorway';
import { flatten, type Hood, mama, settle } from './family';
import { currentFight, on, restoLevel } from './fight';
import { apart, dice } from './kit';
import { lineShows, lineToMama, mamaLeg } from './bowlLine';
import { contactShadows, type Smudge } from './contact';
import { ARENA, CRAFT, DOORS, level, LOO, RESTO, stage, WING } from './layout';
import { player } from './player';
import { popIn } from './pop';
import { updRestoSound } from './restoSound';
import { spotBusy, spotlight } from './spotlight';
import { staging } from './stageView';
import { canvasTex, FONT, G, MINCHO, mesh } from './render';
import { bubble } from './speech';
import { popText } from './ui';
import { crowdStyle } from './wardrobe';

/** Everything here: in the cellar from the start, empty till stage 3's first dressed. */
export const resto = apart(() => new Group(), dice(0x4E570));
cellar.add(resto);

const compute = (x: number, y: number, z: number) => new Vector3(x, y, z);
const lam = (color: number, emissive = 0) => new MeshLambertMaterial({ color, emissive });
const add = <Item extends Object3D>(object: Object3D, object2: Item) => { object.add(object2); return object2; };
/** A box `sx` by `sy` by `sz` with its middle at (x, y, z), y up from the cellar's floor. */
function box(object: Object3D, model: number | Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, cast = true) {
  const mesh2 = add(object, mesh(G.box, model, x, CY + y, z, cast)); mesh2.scale.set(sx, sy, sz); return mesh2;
}
/** A round thing `r` in radius and `h` high, its middle at (x, y, z). */
function cyl(object: Object3D, model: number | Material, x: number, y: number, z: number, radius: number, height: number, cast = true) {
  const mesh2 = add(object, mesh(G.cyl, model, x, CY + y, z, cast)); mesh2.scale.set(radius, height, radius); return mesh2;
}
function ball(object: Object3D, model: number | Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) {
  const mesh2 = add(object, mesh(G.sphere, model, x, CY + y, z)); mesh2.scale.set(sx, sy, sz); return mesh2;
}
/** A picture `w` by `h` facing +z (turned `ry`), its middle at (x, y, z), as `draw` paints it. */
function sign(object: Object3D, x: number, y: number, z: number, width: number, height: number, ry: number, draw: (context: CanvasRenderingContext2D, width2: number, height2: number) => void, px = 220) {
  const material2 = new MeshLambertMaterial({ map: canvasTex(Math.round(width * px), Math.round(height * px), draw).tex, side: DoubleSide });
  const mesh2 = add(object, new Mesh(new PlaneGeometry(width, height), material2));
  mesh2.position.set(x, CY + y, z); mesh2.rotation.y = ry; mesh2.receiveShadow = true;
  return mesh2;
}
/** A flat sheet of `m`, `w` by `h`, facing +z (turned `ry`), its middle at (x, y, z). */
function plane(object: Object3D, material2: Material, x: number, y: number, z: number, width: number, height: number, ry = 0) {
  const mesh2 = add(object, new Mesh(new PlaneGeometry(width, height), material2));
  mesh2.position.set(x, CY + y, z); mesh2.rotation.y = ry; mesh2.receiveShadow = true;
  return mesh2;
}
/** A texture drawn once, repeating `rx` by `ry` times where it's laid. */
function repeat(px: number, draw: (context: CanvasRenderingContext2D, width: number, height: number) => void) {
  const tex2 = canvasTex(px, px, draw).tex;
  return (rx: number, ry: number) => { const canvasTexture = tex2.clone(); canvasTexture.wrapS = canvasTexture.wrapT = RepeatWrapping; canvasTexture.repeat.set(rx, ry); canvasTexture.needsUpdate = true; return canvasTexture; };
}
/** A paper lantern hung at (x, y, z): white, or red. */
function lantern(object: Object3D, material2: Material, x: number, y: number, z: number, cord = 0.4) {
  ball(object, material2, x, y, z, 0.15, 0.2, 0.15);
  for (const scale2 of [-1, 1]) cyl(object, 0x1B1A1E, x, y + scale2 * 0.19, z, 0.07, 0.035, false);
  cyl(object, 0x1B1A1E, x, y + 0.2 + cord / 2, z, 0.008, cord, false);
}
/** A string hung from `a` to `b`, sagging `drop` in the middle: a point every 1/`n` of the way. */
const sag = (vector: Vector3, second: Vector3, drop: number, count: number) => Array.from({ length: count + 1 }, (_, i) => {
  const time = i / count, vector2 = vector.clone().lerp(second, time); vector2.y -= drop * 4 * time * (1 - time); return vector2;
});
const wire = (object: Object3D, pts: Vector3[], radius: number, color2: number) => add(object, mesh(new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 2, radius, 4), color2));

// ---------- what it's made of ----------
const matrix = {
  wood: lam(0x7A4E32), woodDark: lam(0x4A2C1E), top: lam(0x9A6A44), steel: lam(0x8A9096), steelDark: lam(0x4A5056),
  clay: lam(0x3B2A20), claySoft: lam(0x6A4A34), stew: lam(0xC9803A), tofu: lam(0xF4F0E6), cabbage: lam(0x7FB850),
  carrot: lam(0xE07A2A), tuna: lam(0x8A4A2A), mush: lam(0xD8C4A0), bowl: lam(0xEDE6D8), iron: lam(0x2E2E33),
  porcelain: lam(0xF2F0EA), teal: lam(0x2A7068), tape: lam(0xE8C43A, 0x3A2A00), brass: lam(0xC9A23A, 0x2A1A00),
  flame: new MeshLambertMaterial({ color: 0x8AC0FF, emissive: 0x3A7AFF }),
  paper: new MeshLambertMaterial({ color: 0xFFF1D6, emissive: 0xFFC46A, emissiveIntensity: 0.9 }),
  red: new MeshLambertMaterial({ color: 0xE0392B, emissive: 0xB0250F }),
  steam: new MeshLambertMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.2, depthWrite: false }),
  lacquer: lam(0x22140F), purple: lam(0x5B2A86), gold: lam(0xD2AA4A, 0x3A2A00),
};
/** The belt's steel slats, across it. */
const slats = repeat(64, (context, width, height) => {
  context.fillStyle = '#9AA0A6'; context.fillRect(0, 0, width, height);
  for (let x = 0; x < width; x += 16) { context.fillStyle = '#5A6066'; context.fillRect(x, 0, 3, height); context.fillStyle = 'rgba(255,255,255,.25)'; context.fillRect(x + 4, 0, 2, height); }
});
/** Red and white gingham, for the tables at level 3. */
const gingham = repeat(64, (context, width, height) => {
  context.fillStyle = '#F4EFE6'; context.fillRect(0, 0, width, height);
  context.fillStyle = 'rgba(190,40,40,.55)'; for (let i = 0; i < 4; i++) { context.fillRect(i * 16, 0, 8, height); context.fillRect(0, i * 16, width, 8); }
});
/** Dark panelling, a panel a tile, framed in a thin gold line. */
const panelling = repeat(128, (context, width, height) => {
  context.fillStyle = '#3E2016'; context.fillRect(0, 0, width, height);
  for (let i = 0; i < 18; i++) { context.fillStyle = i % 2 ? 'rgba(20,8,4,.2)' : 'rgba(120,60,30,.1)'; context.fillRect((i * 37) % width, 0, 2, height); }
  context.strokeStyle = '#D2AA4A'; context.lineWidth = 3; context.strokeRect(12, 14, width - 24, height - 28);
});
/** Caution tape: yellow, black bands across it, the word along it. */
const tapeMat = () => new MeshLambertMaterial({
  side: DoubleSide, emissive: 0x2A2000,
  map: canvasTex(256, 24, (context, width, height) => {
    context.fillStyle = '#F2C81E'; context.fillRect(0, 0, width, height);
    context.fillStyle = '#1A1A1A'; context.font = `800 16px ${FONT}`; context.textBaseline = 'middle';
    for (let x = 6; x < width; x += 92) context.fillText('CAUTION', x, height / 2 + 1);
  }).tex,
});

// ---------- the pieces ----------
/** A nabe on a burner, its broth with what goes in the cellar's: tofu, cabbage, carrot, cured tuna, mushrooms. */
function nabe(object: Object3D, x: number, y: number, z: number, scale2 = 1) {
  const group = add(object, new Group()); group.position.set(x, CY + y, z); group.scale.setScalar(scale2);
  const second = (material2: Material, bx: number, by: number, bz: number, sx: number, sy: number, sz: number) => { const mesh2 = add(group, mesh(G.box, material2, bx, by, bz)); mesh2.scale.set(sx, sy, sz); return mesh2; };
  const makeColor = (material2: Material, cx: number, cy: number, cz: number, radius: number, height: number) => { const mesh2 = add(group, mesh(G.cyl, material2, cx, cy, cz, true)); mesh2.scale.set(radius, height, radius); return mesh2; };
  second(matrix.iron, 0, 0.045, 0, 0.42, 0.09, 0.42);
  const flame = add(group, mesh(new TorusGeometry(0.13, 0.018, 6, 20), matrix.flame, 0, 0.1, 0)); flame.rotation.x = Math.PI / 2;
  makeColor(matrix.clay, 0, 0.2, 0, 0.25, 0.18);
  const rim = add(group, mesh(new TorusGeometry(0.25, 0.025, 6, 24), matrix.claySoft, 0, 0.29, 0)); rim.rotation.x = Math.PI / 2;
  makeColor(matrix.stew, 0, 0.28, 0, 0.23, 0.01);
  for (const [material2, bx, bz, radius] of [[matrix.tofu, 0.1, 0.05, 0.07], [matrix.tofu, -0.08, 0.1, 0.07], [matrix.cabbage, -0.12, -0.06, 0.09], [matrix.cabbage, 0.04, -0.13, 0.08],
    [matrix.carrot, 0.13, -0.08, 0.05], [matrix.tuna, -0.02, 0.02, 0.09], [matrix.mush, 0.08, 0.14, 0.06], [matrix.mush, -0.15, 0.06, 0.05]] as const) second(material2, bx, 0.295, bz, radius, 0.035, radius * 0.8).rotation.y = bx * 9;
  return group;
}
/** A bowl of chanko on its little plate, at its foot's middle (for the belt). */
function bowlModel() {
  const group = new Group();
  const plate = add(group, mesh(G.cyl, matrix.bowl, 0, 0.008, 0)); plate.scale.set(0.1, 0.016, 0.1);
  const second = add(group, mesh(new CylinderGeometry(0.08, 0.05, 0.07, 12), matrix.bowl, 0, 0.05, 0, true));
  second.castShadow = true;
  const mesh2 = add(group, mesh(G.cyl, matrix.stew, 0, 0.083, 0)); mesh2.scale.set(0.07, 0.005, 0.07);
  const tofu = add(group, mesh(G.box, matrix.tofu, 0.02, 0.088, 0.01)); tofu.scale.set(0.035, 0.02, 0.035);
  const leaf = add(group, mesh(G.box, matrix.cabbage, -0.025, 0.088, -0.01)); leaf.scale.set(0.04, 0.012, 0.03);
  return group;
}
/** A stool, its top `h` up. */
function stool(object: Object3D, x: number, z: number, height: number) { cyl(object, matrix.woodDark, x, height, z, 0.17, 0.05); cyl(object, matrix.iron, x, height / 2, z, 0.03, height); }

// ---------- the belt ----------
/** The belt's path: up out of the slot in the counter's top (from under the floor), onto the loop, then round it (west
 *  along its back, along its front, and back up its east end to where it came on), and its length along the way. */
const TOP = kitShapes.h + 0.065, LX0 = kitShapes.x0 + 0.2, LX1 = kitShapes.x1 - 0.2, LZ0 = kitShapes.z0 + 0.2, LZ1 = kitShapes.z1 - 0.2;
const MOUTH = compute(RISE.x, CY + TOP - 0.3, RISE.z), FOOT = compute(RISE.x, CY + TOP, LZ0);
const LOOP = [FOOT, compute(LX0, CY + TOP, LZ0), compute(LX0, CY + TOP, LZ1), compute(LX1, CY + TOP, LZ1), compute(LX1, CY + TOP, LZ0), FOOT];
const CHUTE = MOUTH.distanceTo(FOOT);
const LAP = LOOP.slice(1).reduce((total, vector, i) => total + vector.distanceTo(LOOP[i]), 0);
/** Where a bowl `d` along the belt is: down the chute, then round and round. */
function along(distance: number, out: Vector3) {
  if (distance < CHUTE) return out.copy(MOUTH).lerp(FOOT, distance / CHUTE);
  let radius = (distance - CHUTE) % LAP;
  for (let i = 1; i < LOOP.length; i++) {
    const left = LOOP[i].distanceTo(LOOP[i - 1]);
    if (radius <= left) return out.copy(LOOP[i - 1]).lerp(LOOP[i], radius / left);
    radius -= left;
  }
  return out.copy(FOOT);
}
/** How fast the belt runs (metres a second), how close the bowls ride, and how many laps one goes round before someone
 *  at a table's had it sent over. */
const BELT_V = 0.32, GAP = 0.34, LAPS = 2;

// ---------- the diners ----------
interface Seat { x: number; z: number; face: number; top: number; counter: boolean }
const SEATS: Seat[] = [
  ...STOOLS.map(point => ({ x: point.x, z: point.z, face: Math.PI, top: 0.65, counter: true })),
  ...TABLES.flatMap(point => [
    { x: point.x - TABLE_SEAT, z: point.z, face: Math.PI / 2, top: 0.48, counter: false },
    { x: point.x + TABLE_SEAT, z: point.z, face: -Math.PI / 2, top: 0.48, counter: false },
  ]),
];
/** The order the seats fill in: a couple at the counter, then the hall's table, then down the wing, the rest after. */
const ORDER = [1, 3, 5, 6, 0, 2, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
interface Diner { p: Person; seat: Seat; eat: number; t: number }

interface Built {
  diners: Diner[]; mama: Hood; bowls: { o: Group; d: number }[]; looks: Group[];
  board: Mesh; boards: [Material, Material]; counter: Mesh; counters: [Material, Material];
  stallB: Group; tapeWhole: Group; tapeTorn: Group; bulb: Mesh; bulbOn: Material; bulbOff: Material; leak: Mesh;
  
  tables: { g: Group; set: Group }[]; stools: Group; noren: Mesh; norens: Material[]; shopNoren: Mesh; shopNorens: Material[]; ruin: Ruin;
  says: ReturnType<typeof bubble>; opened: boolean;
  /** Where its close-up looks: the middle of the hall and its wing. */
  middle: Object3D;
}
/** What she says as she opens. */
export const OPENING = 'Open for business, dear.';
let built: Built | null = null;

function build(): Built {
  const base = add(resto, new Group()), still = add(base, new Group());
  const looks = [0, 1, 2].map(() => { const group = add(resto, new Group()); group.visible = false; return group; });
  const [, l2, l3] = looks;

  // ---- the front door, from the arena: a noren across it, a red lantern either side ----
  const DOOR = { x0: -1.9, x1: -0.7 }, DX = (DOOR.x0 + DOOR.x1) / 2;
  // (three of it: torn while it's a ruin, patched with a paper OPEN sign as it reopens, then whole)
  const norenOf = (torn: boolean, open: boolean) => (context: CanvasRenderingContext2D, width: number, height: number) => {
    const count = 3, sw = width / count;
    for (let i = 0; i < count; i++) {
      context.fillStyle = '#23305A';
      if (!torn) { context.fillRect(i * sw + 3, 0, sw - 6, height); continue; }
      // a ragged hem, one strip half gone
      const end = i === 1 ? height * 0.45 : height * (0.78 + 0.08 * i);
      context.beginPath(); context.moveTo(i * sw + 3, 0); context.lineTo(i * sw + sw - 3, 0);
      for (let index = 0; index <= 6; index++) context.lineTo(i * sw + sw - 3 - index * (sw - 6) / 6, end - ((index * 7 + i * 3) % 5) * height * 0.035);
      context.closePath(); context.fill();
    }
    context.fillStyle = '#1A2444'; context.fillRect(0, 0, width, height * 0.14);
    context.fillStyle = torn ? '#9A9488' : '#F2EEE2'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.font = `800 ${Math.round(height * 0.4)}px ${MINCHO}`;
    context.fillText('ちゃんこ', width / 2, height * 0.6);
    if (open) {
      context.save(); context.translate(width * 0.72, height * 0.72); context.rotate(-0.12);
      context.fillStyle = '#F4EEDC'; context.fillRect(-width * 0.16, -height * 0.13, width * 0.32, height * 0.26);
      context.fillStyle = '#B0202E'; context.font = `800 ${Math.round(height * 0.16)}px ${FONT}`; context.fillText('OPEN', 0, 2);
      context.restore();
    }
  };
  const NW = DOOR.x1 - DOOR.x0 + 0.1;
  const noren = sign(base, DX, 1.68, RESTO.z0 - 0.02, NW, 0.62, 0, norenOf(false, false));
  const norens = [norenOf(true, false), norenOf(true, true), null].map(callback => callback ? new MeshLambertMaterial({ map: canvasTex(Math.round(NW * 220), Math.round(0.62 * 220), callback).tex, side: DoubleSide, alphaTest: 0.5 }) : noren.material as Material);
  for (const x of [DOOR.x0 - 0.35, DOOR.x1 + 0.35]) lantern(base, matrix.red, x, 1.75, RESTO.z0 + 0.12, 0.25);
  // ---- the cookware shop's back door, from the dining wing: a long noren, the shop's own (道具, tools), on the wing's
  // side of its lintel; in rags, faded and torn, while she's shut, and whole once she's open ----
  const SD = DOORS.find(distance => distance.a === 'wing' && distance.b === 'craft')!, SW = SD.x1 - SD.x0 + 0.5, SH = 1.4;
  const shopNorenOf = (torn: boolean) => (context: CanvasRenderingContext2D, width: number, height: number) => {
    const count = 3, sw = width / count;
    for (let i = 0; i < count; i++) {
      context.fillStyle = torn ? '#3B4363' : '#23305A';
      if (!torn) { context.fillRect(i * sw + 3, 0, sw - 6, height); continue; }
      // a ragged hem, each strip torn off at its own length, the middle one shortest
      const end = height * [0.82, 0.5, 0.68][i];
      context.beginPath(); context.moveTo(i * sw + 3, 0); context.lineTo(i * sw + sw - 3, 0);
      for (let index = 0; index <= 7; index++) context.lineTo(i * sw + sw - 3 - index * (sw - 6) / 7, end - ((index * 5 + i * 3) % 4) * height * 0.04);
      context.closePath(); context.fill();
    }
    context.fillStyle = torn ? '#2A3048' : '#1A2444'; context.fillRect(0, 0, width, height * 0.08);
    if (torn) {
      // a hole worn through the first strip, and a stain down the last
      context.clearRect(sw * 0.35, height * 0.5, sw * 0.25, height * 0.08);
      context.fillStyle = 'rgba(40, 30, 20, 0.45)'; context.fillRect(sw * 2.3, height * 0.15, sw * 0.35, height * 0.35);
    }
    context.fillStyle = torn ? '#8E8A80' : '#F4F1EA'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.font = `800 ${Math.round(sw * 0.62)}px ${FONT}`;
    context.fillText('道', sw / 2, height * 0.3); context.fillText('具', sw * 2.5, height * 0.3);
    context.lineWidth = sw * 0.07; context.strokeStyle = context.fillStyle; context.beginPath(); context.arc(width / 2, height * 0.24, sw * 0.17, 0, Math.PI * 2); context.stroke();
  };
  const shopNorens = [true, false].map(enabled => new MeshLambertMaterial({ map: canvasTex(Math.round(SW * 160), Math.round(SH * 160), shopNorenOf(enabled)).tex, side: DoubleSide, alphaTest: 0.5 }));
  const shopNoren = plane(base, shopNorens[0], (SD.x0 + SD.x1) / 2, 1.93 - SH / 2, (SD.z0 + SD.z1) / 2 + 0.15, SW, SH);
  // ---- the back wall behind Mama: a panel over the arena's low wall, the name board on it ----
  const BACK = { x0: kitShapes.x0 - 0.1, x1: RISE.x - 0.32 }, BZ = ARENA.z1 + 0.1;
  box(still, matrix.wood, (BACK.x0 + BACK.x1) / 2, WALL + 0.4, BZ, BACK.x1 - BACK.x0, 0.8, 0.1);
  box(still, matrix.woodDark, (BACK.x0 + BACK.x1) / 2, WALL + 0.83, BZ, BACK.x1 - BACK.x0 + 0.06, 0.06, 0.16);
  const nameBoard = (lacquer: boolean) => (context: CanvasRenderingContext2D, width: number, height: number) => {
    context.fillStyle = lacquer ? '#1A0E0A' : '#5A3422'; context.fillRect(0, 0, width, height);
    context.strokeStyle = lacquer ? '#D2AA4A' : '#C9A23A'; context.lineWidth = lacquer ? 5 : 9; context.strokeRect(8, 8, width - 16, height - 16);
    context.fillStyle = lacquer ? '#E8C46A' : '#F2E2B0'; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.font = `800 ${Math.round(height * 0.4)}px ${FONT}`; context.fillText('HONEST CHANKO', width / 2, height * 0.44);
    context.fillStyle = lacquer ? '#C9A23A' : '#E0B860'; context.font = `700 ${Math.round(height * 0.15)}px ${FONT}`; context.fillText("MAMA MORAY'S · SINCE YESTERDAY", width / 2, height * 0.79);
  };
  const BW = 1.65, board = sign(base, (kitShapes.x0 + RISE.x - 0.32) / 2, WALL + 0.42, BZ + 0.066, BW, 0.48, 0, nameBoard(false), 300);
  const boards: [Material, Material] = [board.material as Material, new MeshLambertMaterial({ map: canvasTex(Math.round(BW * 300), 144, nameBoard(true)).tex })];
  // the menu: a chalkboard on its stand in the corner by the door
  const menu = sign(base, RESTO.x0 + 0.42, 0.62, RESTO.z0 + 0.35, 0.6, 0.78, 0.55, (context, width, height) => {
    context.fillStyle = '#1F2A24'; context.fillRect(0, 0, width, height); context.strokeStyle = '#6A4630'; context.lineWidth = 12; context.strokeRect(0, 0, width, height);
    context.fillStyle = '#E8E4D8'; context.textAlign = 'center'; context.font = `800 ${Math.round(height * 0.13)}px ${FONT}`; context.fillText('MENU', width / 2, height * 0.2);
    context.font = `600 ${Math.round(height * 0.085)}px ${FONT}`; ['Chanko', 'Chanko', 'Big chanko', 'Ask Mama'].forEach((text2, i) => context.fillText(text2, width / 2, height * (0.4 + i * 0.15)));
  });
  menu.rotation.x = -0.12;
  for (const scale2 of [-1, 1]) { const leg = box(still, matrix.woodDark, RESTO.x0 + 0.42 + scale2 * 0.26 * Math.cos(0.55), 0.5, RESTO.z0 + 0.3 - scale2 * 0.26 * Math.sin(0.55), 0.04, 1.0, 0.04); leg.rotation.x = 0.12; }

  // ---- the counter, the belt round its top, and the slot the belt comes up through ----
  const counter = box(base, matrix.wood, (kitShapes.x0 + kitShapes.x1) / 2, kitShapes.h / 2, (kitShapes.z0 + kitShapes.z1) / 2, kitShapes.x1 - kitShapes.x0, kitShapes.h, kitShapes.z1 - kitShapes.z0);
  const counters: [Material, Material] = [matrix.wood, matrix.lacquer];
  box(still, matrix.top, (kitShapes.x0 + kitShapes.x1) / 2, kitShapes.h + 0.02, (kitShapes.z0 + kitShapes.z1) / 2, kitShapes.x1 - kitShapes.x0 + 0.12, 0.04, kitShapes.z1 - kitShapes.z0 + 0.12);
  // (a foot rail along its front, for the stools)
  box(still, matrix.brass, (kitShapes.x0 + kitShapes.x1) / 2, 0.22, kitShapes.z1 + 0.09, kitShapes.x1 - kitShapes.x0 - 0.2, 0.03, 0.03, false);
  const belt = new MeshLambertMaterial({ map: slats(12, 1) });
  const run = (vector: Vector3, second: Vector3) => {
    const mid = vector.clone().lerp(second, 0.5), len = vector.distanceTo(second), alongX = Math.abs(second.x - vector.x) > Math.abs(second.z - vector.z);
    const mesh2 = box(still, belt, mid.x, mid.y - CY - 0.02, mid.z, alongX ? len + 0.26 : 0.26, 0.03, alongX ? 0.26 : len + 0.26, false);
    for (const scale3 of [-1, 1]) box(still, matrix.steelDark, mid.x + (alongX ? 0 : scale3 * 0.15), mid.y - CY, mid.z + (alongX ? scale3 * 0.15 : 0), alongX ? len + 0.3 : 0.025, 0.05, alongX ? 0.025 : len + 0.3, false);
    return mesh2;
  };
  for (let i = 1; i < LOOP.length - 1; i++) run(LOOP[i - 1], LOOP[i]);
  // the slot in the counter's top the bowls come up through, a steel rim round it
  box(still, 0x0B0C0D, RISE.x, kitShapes.h + 0.045, RISE.z, 0.24, 0.01, 0.26, false);
  for (const scale3 of [-1, 1]) { box(still, matrix.steel, RISE.x + scale3 * 0.14, kitShapes.h + 0.05, RISE.z, 0.03, 0.02, 0.32, false); box(still, matrix.steel, RISE.x, kitShapes.h + 0.05, RISE.z + scale3 * 0.15, 0.31, 0.02, 0.03, false); }
  // on the counter's inside: her till, a stack of clean bowls, a pot of her own
  box(still, matrix.brass, TILL.x, kitShapes.h + 0.16, TILL.z, 0.34, 0.24, 0.26);
  box(still, matrix.brass, TILL.x, kitShapes.h + 0.31, TILL.z - 0.03, 0.3, 0.06, 0.18).rotation.x = -0.4;
  const NOTES = lam(0x7AA65E);
  for (let i = 0; i < 5; i++) { const mesh2 = box(still, NOTES, TILL.x - 0.08 + i * 0.04, kitShapes.h + 0.3 + (i % 2) * 0.02, TILL.z + 0.1, 0.06, 0.012, 0.12, false); mesh2.rotation.set(0.5, 0, (i - 2) * 0.2); }
  for (let i = 0; i < 6; i++) cyl(still, matrix.bowl, LX0 + 0.45, kitShapes.h + 0.07 + i * 0.045, TILL.z, 0.08 - i * 0.002, 0.05);
  nabe(base, LX1 - 0.55, kitShapes.h + 0.04, TILL.z, 0.6);
  // Mama Moray, behind her counter
  const mm = mama(); mm.position.set(MAMA.x, CY, MAMA.z); settle(mm); base.add(mm);
  // stools along the front
  const stools = add(base, new Group());
  for (const point of STOOLS) stool(stools, point.x, point.z, 0.62);

  // ---- the tables: each its own, with what's set out on it (a nabe and two bowls) ----
  const tables = TABLES.map(point2 => {
    const group = add(base, new Group()), set = add(group, new Group());
    cyl(group, matrix.woodDark, point2.x, 0.36, point2.z, 0.06, 0.72); cyl(group, matrix.woodDark, point2.x, 0.02, point2.z, 0.24, 0.04);
    cyl(group, matrix.top, point2.x, 0.73, point2.z, 0.42, 0.04);
    nabe(set, point2.x, 0.75, point2.z, 0.72);
    for (const scale4 of [-1, 1]) {
      stool(group, point2.x + scale4 * TABLE_SEAT, point2.z, 0.45);
      const second = bowlModel(); second.position.set(point2.x + scale4 * 0.27, CY + 0.75, point2.z + 0.06); set.add(second);
    }
    // (a paper lantern over each)
    lantern(base, matrix.paper, point2.x, 2.25, point2.z, 0.5);
    return { g: group, set };
  });
  for (const x of [0.4, 2.4]) lantern(base, matrix.paper, x, 2.35, (kitShapes.z0 + kitShapes.z1) / 2, 0.5);

  // ---- the restroom ----
  buildLoo(base, still);
  const stallB = add(base, new Group()); stallB.position.set(STALLS.x, CY, STALL_DOOR.z0);
  {
    const winner = STALL_DOOR.z1 - STALL_DOOR.z0;
    const mesh3 = add(stallB, mesh(G.box, matrix.teal, 0, 0.8, winner / 2, true)); mesh3.scale.set(0.04, 1.25, winner - 0.02);
    // (the group's at the floor already: its pieces' heights are its own)
    const oo = sign(stallB, 0.025, 1.12 - CY, winner / 2, 0.7, 0.26, Math.PI / 2, (context, width, height) => {
      context.fillStyle = '#F2EEE2'; context.fillRect(0, 0, width, height);
      context.fillStyle = '#B0202E'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.font = `800 ${Math.round(height * 0.5)}px ${FONT}`; context.fillText('OUT OF ORDER', width / 2, height / 2 + 2);
    });
    (oo.material as MeshLambertMaterial).emissive.setHex(0x404040);
    box(stallB, matrix.steel, 0.04, 0.95 - CY, winner - 0.08, 0.04, 0.12, 0.03, false);
  }
  const material2 = tapeMat(), tapeWhole = add(base, new Group()), tapeTorn = add(base, new Group());
  {
    const x = STALLS.x + 0.06, z0 = STALLS.b.z0 + 0.05, z1 = STALLS.b.z1 - 0.05, len = Math.hypot(z1 - z0, 0.6);
    for (const scale4 of [-1, 1]) {
      const strip = add(tapeWhole, new Mesh(new PlaneGeometry(len, 0.07), material2));
      strip.position.set(x + (scale4 + 1) * 0.004, CY + 0.95, (z0 + z1) / 2); strip.rotation.set(0, -Math.PI / 2, scale4 * Math.atan2(0.6, z1 - z0));
    }
    // torn away: a length hanging off the front's north end, and a scrap off its south end
    const hang = add(tapeTorn, new Mesh(new PlaneGeometry(0.9, 0.07), material2));
    hang.position.set(x, CY + 0.78, z0 + 0.08); hang.rotation.set(0, -Math.PI / 2, 1.35);
    const scrap = add(tapeTorn, new Mesh(new PlaneGeometry(0.3, 0.07), material2));
    scrap.position.set(x, CY + 1.12, z1 - 0.08); scrap.rotation.set(0, -Math.PI / 2, -1.1);
  }
  // the bare bulb over the out-of-order stall, on its wire
  const bulbOn = new MeshLambertMaterial({ color: 0xFFF2C0, emissive: 0xFFD27A }), bulbOff = lam(0x6A6450);
  const BX = (LOO.x0 + STALLS.x) / 2, BZ2 = (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2;
  cyl(still, 0x1B1A1E, BX, 2.75, BZ2, 0.008, 0.7, false);
  cyl(still, 0x2A2A2E, BX, 2.38, BZ2, 0.025, 0.05, false);
  const bulb = ball(base, bulbOn, BX, 2.29, BZ2, 0.055, 0.07, 0.055);
  // a pink light leaking out under the stall's back, once there's something behind it
  const leak = add(base, new Mesh(new PlaneGeometry(0.16, CLUB_DOOR.z1 - CLUB_DOOR.z0 - 0.1), new MeshBasicMaterial({ color: 0xFF5FA8, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false })));
  leak.rotation.x = -Math.PI / 2; leak.position.set(CLUB_DOOR.x + 0.14, CY + 0.014, BZ2); leak.visible = false;

  // ---- level 3, Mama's touch: photos, red lanterns strung along the walls, checked cloths ----
  const photo = (object: Object3D, x: number, y: number, z: number, ry: number, width: number, height: number, kind: number) => sign(object, x, y, z, width, height, ry, (context, cw, ch) => {
    context.fillStyle = '#2A1A10'; context.fillRect(0, 0, cw, ch);
    context.fillStyle = kind === 2 ? '#C8B48C' : '#B8B0A0'; context.fillRect(cw * 0.1, ch * 0.08, cw * 0.8, ch * 0.84);
    context.fillStyle = 'rgba(40,30,20,.75)';
    if (kind === 2) {
      // the family's portrait: Mama in the middle, two of hers either side
      for (const [px, radius] of [[0.5, 0.17], [0.25, 0.12], [0.75, 0.12]]) { context.beginPath(); context.ellipse(cw * px, ch * 0.42, cw * radius * 0.6, ch * radius, 0, 0, Math.PI * 2); context.fill(); context.fillRect(cw * (px - radius * 0.8), ch * 0.55, cw * radius * 1.6, ch * 0.32); }
    } else {
      // two wrestlers locked at the middle of a ring
      context.beginPath(); context.arc(cw * 0.5, ch * 0.78, cw * 0.36, Math.PI, 0); context.fill();
      for (const scale5 of [-1, 1]) { context.beginPath(); context.ellipse(cw * (0.5 + scale5 * 0.13), ch * 0.5, cw * 0.14, ch * 0.2, scale5 * 0.4, 0, Math.PI * 2); context.fill(); context.beginPath(); context.arc(cw * (0.5 + scale5 * 0.2), ch * 0.27, cw * 0.06, 0, Math.PI * 2); context.fill(); }
    }
  }, 160);
  photo(l2, kitShapes.x0 - 0.05, WALL + 0.4, BZ + 0.066, 0, 0.26, 0.34, 0);
  photo(l2, RISE.x - 0.47, WALL + 0.4, BZ + 0.066, 0, 0.22, 0.3, 1);
  photo(l2, RESTO.x0 - 0.02, 0.72, 9.9, Math.PI / 2, 0.6, 0.42, 2);
  for (const [i, x] of [4.6, 7.6, 8.6, 9.8].entries()) photo(l2, x, 0.72, WING.z0 - 0.222, 0, 0.36, 0.3, i % 2);
  const strings: [Vector3, Vector3][] = [[compute(CRAFT.x0 - 0.2, CY + 1.85, WING.z0 - 0.28), compute(WING.x1 - 0.1, CY + 1.85, WING.z0 - 0.28)], [compute(RESTO.x0 - 0.1, CY + 1.85, RESTO.z0 + 0.2), compute(RESTO.x0 - 0.1, CY + 1.85, RESTO.z1 - 0.1)]];
  for (const [vector, second] of strings) {
    for (const vector2 of [vector, second]) cyl(l2, matrix.woodDark, vector2.x, (vector2.y - CY + WALL) / 2, vector2.z, 0.025, vector2.y - CY - WALL + 0.1, false);
    const pts = sag(vector, second, 0.18, 12);
    wire(l2, pts, 0.008, 0x1B1A1E);
    for (let i = 1; i < 12; i += 1.5) { const vector3 = sag(vector, second, 0.18, 24)[Math.round(i * 2)]; lantern(l2, matrix.red, vector3.x, vector3.y - CY - 0.24, vector3.z, 0.05); }
  }
  for (const point2 of TABLES) { const mesh4 = cyl(l2, new MeshLambertMaterial({ map: gingham(3, 1) }), point2.x, 0.735, point2.z, 0.47, 0.06); mesh4.castShadow = false; }

  // ---- level 6, the Family's front: dark panelling, purple banners, the lacquered board and counter, the curtain ----
  const panel = (x0: number, x1: number, z0: number, z1: number) => {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = alongX ? x1 - x0 : z1 - z0;
    plane(l3, new MeshLambertMaterial({ map: panelling(Math.max(1, Math.round(len / 1.2)), 1) }), (x0 + x1) / 2, (WALL - 0.16) / 2 + 0.16, (z0 + z1) / 2, len, WALL - 0.16, alongX ? 0 : Math.PI / 2);
  };
  panel(RESTO.x0, DOOR.x0 - 0.1, BZ + 0.075, BZ + 0.075); panel(DOOR.x1 + 0.1, RISE.x - 0.32, BZ + 0.075, BZ + 0.075);
  panel(RESTO.x0 - 0.032, RESTO.x0 - 0.032, RESTO.z0, RESTO.z1);
  // (either side of the doorway to the cookware shop)
  panel(CRAFT.x0 - 0.2, 5.6, WING.z0 - 0.233, WING.z0 - 0.233); panel(7.0, WING.x1, WING.z0 - 0.233, WING.z0 - 0.233);
  plane(l3, new MeshLambertMaterial({ map: panelling(3, 1) }), (BACK.x0 + BACK.x1) / 2, WALL + 0.4, BZ + 0.058, BACK.x1 - BACK.x0, 0.8);
  const fishBanner = new MeshLambertMaterial({
    side: DoubleSide, map: canvasTex(48, 192, (context, width, height) => {
      context.fillStyle = '#5B2A86'; context.fillRect(0, 0, width, height);
      context.fillStyle = '#D2AA4A'; context.fillRect(0, 0, width, 10); context.fillRect(0, height - 8, width, 8); context.fillRect(4, 10, 2, height - 18); context.fillRect(width - 6, 10, 2, height - 18);
      context.beginPath(); context.ellipse(width / 2, height * 0.5, width * 0.24, height * 0.13, 0, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.moveTo(width / 2, height * 0.62); context.lineTo(width * 0.3, height * 0.72); context.lineTo(width * 0.7, height * 0.72); context.fill();
    }).tex,
  });
  const banner = (x: number, z: number, ry: number, off: [number, number]) => {
    cyl(l3, matrix.woodDark, x, (WALL + 2.35) / 2, z, 0.025, 2.35 - WALL, false);
    box(l3, matrix.gold, x + off[0] / 2, 2.3, z + off[1] / 2, Math.abs(off[0]) + 0.03, 0.03, Math.abs(off[1]) + 0.03, false);
    const mesh5 = add(l3, new Mesh(new PlaneGeometry(0.3, 0.95), fishBanner)); mesh5.position.set(x + off[0], CY + 1.8, z + off[1]); mesh5.rotation.y = ry;
  };
  for (const x of [5.0, 7.2, 9.4]) banner(x, WING.z0 - 0.3, 0, [0, 0.16]);
  for (const z of [8.7, 11.0]) banner(RESTO.x0 - 0.1, z, Math.PI / 2, [0.16, 0]);
  box(l3, matrix.gold, (kitShapes.x0 + kitShapes.x1) / 2, kitShapes.h - 0.06, kitShapes.z1 + 0.005, kitShapes.x1 - kitShapes.x0, 0.02, 0.01, false);
  box(l3, matrix.gold, (BACK.x0 + BACK.x1) / 2, WALL + 0.06, BZ + 0.06, BACK.x1 - BACK.x0, 0.015, 0.01, false);

  // ---- the diners: your fans, in from the arena, as many as there's been chanko lately ----
  const diners = ORDER.slice(0, 14).map((si, i): Diner => {
    const person = belowGround(crowdModel(crowdStyle(300_000 + i), i % 2 ? 'hooligan' : 'yakuza'));
    person.restyle(0xFF6B4A, person.style);
    const seat = SEATS[si];
    person.position.set(seat.x, CY + seat.top - 0.3, seat.z); person.rotation.y = seat.face;
    for (const left of person.legs) left.rotation.x = -1.45;
    person.visible = false; base.add(person);
    return { p: person, seat, eat: seat.counter ? 0 : 1e9, t: i * 0.7 };
  });

  // the bowls riding the belt
  const bowls = Array.from({ length: 16 }, () => { const group = bowlModel(); group.visible = false; base.add(group); return { o: group, d: -1 }; });
  flatten(still);
  const ruin = buildRuin(base);
  // what she says, over her
  const says = bubble(base, 2.2); says.sprite.position.set(MAMA.x, CY + 2.35, MAMA.z);
  const middle = add(base, new Group()); middle.position.set(3.2, CY, 12.0);
  return { middle, says, opened: false, diners, mama: mm, bowls, looks, board, boards, counter, counters, stallB, tapeWhole, tapeTorn, bulb, bulbOn, bulbOff, leak, tables, stools, noren, norens, shopNoren, shopNorens, ruin };
}

// ---------- before it opens (Fix up the arena 0 to 2) ----------
/** What's out front before Mama Moray's opens, and as it does, by Fix up the arena's level: at 0 a wreck (its tables
 *  and stools knocked over where they stood, broken planks along the walls, boards up out of the floor, cobwebs in the
 *  corners, the restroom's floor cracked); at 1 being cleared (the tables stood back up, the rubble in neat stacks by
 *  the walls, a broom and a bucket, new pale boards in the floor and nailed over the walls, tape round the broken
 *  tables); at 2 open on a shoestring (crates for a couple of tables, bare bulbs on wires, the new boards and the tape
 *  still there). Dust sheets cover her counter till it opens. Nothing of it on the walkways or in front of a door. */
interface Ruin { wreck: Group; clearing: Group; patched: Group; mended: Group; closed: Group; crates: number[] }
/** The tables that are crates when it reopens. */
const CRATES = [3, 5, 7];
function buildRuin(base: Object3D): Ruin {
  const [wreck, clearing, patched, mended, closed] = [0, 0, 0, 0, 0].map(() => { const group = add(base, new Group()); group.visible = false; return group; });
  const PLANK = lam(0xB89A72), PLASTER = lam(0x9C968A), PALE = lam(0xD2B088), SHEET = lam(0xD4CFC4), HOLE = lam(0x140D08), CRATE = lam(0xA27848);
  const floor = (object: Object3D, material2: Material, x: number, z: number, width: number, distance: number, ry = 0) => {
    const mesh2 = add(object, new Mesh(new PlaneGeometry(width, distance), material2)); mesh2.rotation.set(-Math.PI / 2, 0, ry); mesh2.position.set(x, CY + 0.022, z); mesh2.receiveShadow = true; return mesh2;
  };
  // the tables and stools knocked over where they stood, and the counter's stools; each on the floor, a soft shadow
  // under it (contact.ts)
  const smudges: Record<'wreck' | 'clearing' | 'patched', Smudge[]> = { wreck: [], clearing: [], patched: [] };
  TABLES.forEach((point, i) => {
    // (its top down on one edge, the other propped on its pedestal, fallen under it)
    const scale2 = i % 2 ? 1 : -1;
    const top = cyl(wreck, matrix.top, point.x + 0.1 * scale2, 0.2, point.z, 0.42, 0.04); top.rotation.z = 0.45 * scale2;
    const leg = cyl(wreck, matrix.woodDark, point.x + 0.42 * scale2, 0.06, point.z + 0.05, 0.06, 0.6); leg.rotation.x = Math.PI / 2;
    smudges.wreck.push({ x: point.x + 0.12 * scale2, z: point.z, rx: 0.55, rz: 0.48 });
    for (const factor of [-1, 1]) {
      // (a stool on its side: its seat's rim and its little foot on the floor, the leg sloping between, turned any which
      // way)
      const st = add(wreck, new Group()), yaw = i * 1.7 + factor * 0.9, TIP = 0.2;
      st.position.set(point.x + factor * TABLE_SEAT, CY + 0.15, point.z + (factor === scale2 ? 0.15 : -0.1)); st.rotation.order = 'YXZ'; st.rotation.set(Math.PI / 2 - TIP, yaw, 0);
      cyl(st, matrix.woodDark, 0, 0.2 - CY, 0, 0.19, 0.07); cyl(st, matrix.iron, 0, -CY, 0, 0.03, 0.4); cyl(st, matrix.iron, 0, -0.2 - CY, 0, 0.11, 0.02);
      smudges.wreck.push({ x: st.position.x, z: st.position.z, rx: 0.18, rz: 0.32, ry: yaw });
    }
  });
  for (const [i, point] of STOOLS.entries()) if (i % 2 === 0) {
    const st = cyl(wreck, matrix.woodDark, point.x + 0.1, 0.17, point.z, 0.17, 0.05); st.rotation.x = 1.4;
    smudges.wreck.push({ x: point.x + 0.1, z: point.z, rx: 0.22, rz: 0.12 });
  }
  // broken planks and rubble along the walls, at 0; stacked neat at 1
  const WALLS = [
    { x: RESTO.x0 + 0.3, z: 10.1, ry: Math.PI / 2 }, { x: RESTO.x0 + 0.3, z: 11.1, ry: Math.PI / 2 }, { x: -2.2, z: RESTO.z1 - 0.3, ry: 0 },
    { x: 2.2, z: WING.z1 - 0.3, ry: 0 }, { x: 4.8, z: WING.z1 - 0.3, ry: 0 }, { x: 7.6, z: WING.z1 - 0.3, ry: 0 }, { x: 9.9, z: WING.z1 - 0.3, ry: 0 },
    { x: WING.x1 - 0.3, z: 13.0, ry: Math.PI / 2 }, { x: WING.x1 - 0.3, z: 14.9, ry: Math.PI / 2 },
  ];
  // (twice what a real plank is, so it reads at the game's distance)
  WALLS.forEach((width, i) => {
    const ax = Math.cos(width.ry), az = -Math.sin(width.ry);
    for (let index = 0; index < 5; index++) {
      const mesh2 = box(wreck, index % 2 ? PLANK : matrix.woodDark, width.x + ax * (index - 2) * 0.2, 0.05 + (index % 3) * 0.05, width.z + az * (index - 2) * 0.2, 0.9 - index * 0.09, 0.07, 0.14);
      mesh2.rotation.set((index % 2) * 0.15, width.ry + (index - 2) * 0.55 + i, 0);
    }
    for (let index2 = 0; index2 < 3; index2++) box(wreck, PLASTER, width.x + ax * (index2 - 1) * 0.3 + 0.1, 0.07, width.z + az * (index2 - 1) * 0.3 + 0.1, 0.22 - index2 * 0.04, 0.14 - index2 * 0.03, 0.18).rotation.y = i + index2;
    smudges.wreck.push({ x: width.x, z: width.z, rx: 0.65, rz: 0.4, ry: width.ry });
  });
  for (const width of [WALLS[1], WALLS[4], WALLS[8]]) {
    for (let index = 0; index < 5; index++) box(clearing, index % 2 ? PLANK : matrix.woodDark, width.x, 0.04 + index * 0.07, width.z, 0.9, 0.07, 0.14).rotation.y = width.ry + Math.PI / 2 + (index % 2) * 0.06;
    smudges.clearing.push({ x: width.x, z: width.z, rx: 0.2, rz: 0.55, ry: width.ry });
  }
  // a broom against the wing's east wall, a bucket by it
  const broom = add(clearing, new Group()); broom.position.set(WING.x1 - 0.2, CY, 12.8); broom.rotation.z = 0.22;
  cyl(broom, 0xB89A6A, 0, 0.6 - CY, 0, 0.018, 1.2, false); box(broom, 0xC9A060, 0, 0.06 - CY, 0, 0.08, 0.12, 0.26);
  cyl(clearing, matrix.steelDark, WING.x1 - 0.32, 0.13, 13.25, 0.13, 0.26); cyl(clearing, 0x2A3A44, WING.x1 - 0.32, 0.25, 13.25, 0.11, 0.01, false);
  smudges.clearing.push({ x: WING.x1 - 0.32, z: 13.25, rx: 0.22 });
  // boards up out of the floor at 0 (dark gaps), new pale ones in their place from 1
  const GAPS = [{ x: -1.6, z: 10.95 }, { x: 5.6, z: 14.25 }, { x: 8.1, z: 13.95 }, { x: 3.7, z: 15.45 }];
  for (const group of GAPS) { floor(wreck, HOLE, group.x, group.z, 1.1, 0.16); floor(mended, PALE, group.x, group.z, 1.1, 0.16); floor(mended, PALE, group.x + 0.1, group.z + 0.17, 0.8, 0.15); }
  // and pale boards nailed over the walls' broken stretches
  for (const [x, z, ry] of [[RESTO.x0 + 0.04, 9.6, Math.PI / 2], [6.3, WING.z1 - 0.04, 0], [WING.x1 - 0.04, 14.0, Math.PI / 2]] as const) {
    for (const factor of [0, 1]) { const second = box(mended, PALE, x, 0.55 + factor * 0.28, z, 0.75, 0.1, 0.03, false); second.rotation.set(0, ry, (factor ? -1 : 1) * 0.18); }
  }
  // tape round the broken tables (1 and 2), and the crates in place of some (2)
  TABLES.forEach((point2, i) => {
    if (i % 3 === 1) for (const first of [0.7, -0.7]) { const tp = box(mended, matrix.tape, point2.x, 0.757, point2.z, 0.78, 0.006, 0.06, false); tp.rotation.y = first; }
    if (CRATES.includes(i)) {
      box(patched, CRATE, point2.x, 0.3, point2.z, 0.62, 0.6, 0.62);
      for (const factor2 of [-1, 0, 1]) box(patched, matrix.woodDark, point2.x, 0.15 + (factor2 + 1) * 0.2, point2.z + 0.315, 0.64, 0.025, 0.01, false);
      for (const sd of [-1, 1]) stool(patched, point2.x + sd * TABLE_SEAT, point2.z, 0.4);
      smudges.patched.push({ x: point2.x, z: point2.z, rx: 0.48 });
    }
  });
  for (const [factor2, group2] of [['wreck', wreck], ['clearing', clearing], ['patched', patched]] as const) group2.add(contactShadows(smudges[factor2], CY + 0.03));
  // cobwebs in the corners
  const web = new MeshLambertMaterial({
    side: DoubleSide, transparent: true, depthWrite: false, map: canvasTex(128, 128, (context, width2) => {
      // (fanned out from its top middle, where the corner is)
      context.strokeStyle = 'rgba(240,240,236,.85)'; context.lineWidth = 3;
      const fan = (time: number, other: number): [number, number] => [width2 / 2 + Math.cos(time) * other, Math.sin(time) * other];
      for (let angle = 0; angle <= 8; angle++) { const angle2 = angle / 8 * Math.PI; context.beginPath(); context.moveTo(width2 / 2, 0); context.lineTo(...fan(angle2, width2)); context.stroke(); }
      for (let row = 14; row < width2 * 0.7; row += 14) { context.beginPath(); for (let first = 0; first <= 8; first++) { const angle3 = first / 8 * Math.PI, other = row + ((first * 7) % 5); if (first) context.lineTo(...fan(angle3, other)); else context.moveTo(...fan(angle3, other)); } context.stroke(); }
    }).tex,
  });
  for (const [x, z, ry] of [[RESTO.x0, RESTO.z1, Math.PI * 0.75], [WING.x1, WING.z1, -Math.PI * 0.75], [WING.x1, WING.z0, -Math.PI * 0.25], [WING.x0, WING.z1, Math.PI * 0.75]] as const) {
    const mesh2 = add(wreck, new Mesh(new PlaneGeometry(1.3, 0.9), web)); mesh2.position.set(x + Math.sin(ry) * 0.45, CY + WALL - 0.4, z + Math.cos(ry) * 0.45); mesh2.rotation.y = ry;
  }
  // the restroom's floor cracked, a few tiles gone
  for (const [x, z, first] of [[-1.9, 13.3, 0.4], [-0.6, 14.6, -0.7], [-1.4, 15.6, 1.1]] as const) box(wreck, 0x2A2420, x, 0.02, z, 0.7, 0.005, 0.02, false).rotation.y = first;
  for (const [x, z] of [[-1.15, 13.9], [-0.25, 15.3]] as const) floor(wreck, HOLE, x, z, 0.24, 0.24);
  // bare bulbs on wires as it reopens
  const BULB = new MeshLambertMaterial({ color: 0xFFF2C0, emissive: 0xFFD27A });
  for (const [x, z] of [[-1.0, 10.7], [1.8, 10.8], [3.6, 13.3], [6.3, 14.2], [8.8, 13.3], [5.0, 15.3]] as const) {
    cyl(patched, 0x1B1A1E, x, 2.6, z, 0.008, 0.7, false); ball(patched, BULB, x, 2.22, z, 0.06, 0.08, 0.06);
  }
  // dust sheets over her counter while it's shut
  box(closed, SHEET, (kitShapes.x0 + kitShapes.x1) / 2, kitShapes.h + 0.06, (kitShapes.z0 + kitShapes.z1) / 2, kitShapes.x1 - kitShapes.x0 + 0.16, 0.1, kitShapes.z1 - kitShapes.z0 + 0.16);
  for (const [x, width2] of [[kitShapes.x0 + 0.9, 1.6], [kitShapes.x1 - 0.8, 1.4]] as const) { const mesh3 = box(closed, SHEET, x, kitShapes.h - 0.28, kitShapes.z1 + 0.1, width2, 0.62, 0.03); mesh3.rotation.x = 0.06; }
  return { wreck, clearing, patched, mended, closed, crates: CRATES };
}

/** The restroom: a tiled face along its north wall, a mirror and two basins on it, the WC sign by its door; the two
 *  stalls along its west wall, the first shut (someone's feet under it), the second out of order. */
function buildLoo(base: Object3D, still: Object3D) {
  const tiles = repeat(128, (context, width, height) => {
    context.fillStyle = '#E8E6DE'; context.fillRect(0, 0, width, height);
    context.fillStyle = 'rgba(70,80,70,.35)'; for (let index = 0; index <= 4; index++) { context.fillRect(index * width / 4 - 1, 0, 2, height); context.fillRect(0, index * height / 4 - 1, width, 2); }
    context.strokeStyle = 'rgba(40,40,30,.5)'; context.lineWidth = 1.5; context.beginPath(); context.moveTo(width * 0.6, height * 0.25); context.lineTo(width * 0.68, height * 0.42); context.lineTo(width * 0.62, height * 0.5); context.stroke();
    context.fillStyle = '#2E8A7E'; context.fillRect(0, height - 10, width, 10);
  });
  const FACE = LOO.z0 - 0.17, height = 1.75;
  const face = add(still, new Mesh(new PlaneGeometry(LOO.x1 - LOO.x0, height), new MeshLambertMaterial({ map: tiles((LOO.x1 - LOO.x0) / 1.0, height / 1.0) })));
  face.position.set((LOO.x0 + LOO.x1) / 2, CY + height / 2, FACE); face.receiveShadow = true;
  box(still, 0xE8E6DE, (LOO.x0 + LOO.x1) / 2, height / 2, FACE - 0.045, LOO.x1 - LOO.x0, height, 0.08);
  box(still, 0x2E8A7E, (LOO.x0 + LOO.x1) / 2, height + 0.02, FACE - 0.03, LOO.x1 - LOO.x0 + 0.04, 0.04, 0.14);
  // the mirror, over the basins
  const mx = (BASINS[0].x + BASINS[1].x) / 2;
  box(still, 0x8A8F94, mx, 1.38, FACE + 0.015, 1.42, 0.58, 0.02, false);
  add(base, mesh(new PlaneGeometry(1.34, 0.5), new MeshLambertMaterial({ color: 0xA8C8D0, emissive: 0x1A2A30 }), mx, CY + 1.38, FACE + 0.03));
  for (const point of BASINS) {
    box(still, matrix.porcelain, point.x, 0.82, point.z, 0.5, 0.12, 0.36);
    cyl(still, matrix.porcelain, point.x, 0.4, point.z - 0.04, 0.07, 0.8);
    box(still, matrix.steel, point.x, 0.94, point.z - 0.12, 0.03, 0.12, 0.03, false);
  }
  // the WC sign, on the wing's side by the door
  sign(base, WING.x0 - 0.222, 0.78, LOO.z0 + 0.8, 0.36, 0.36, Math.PI / 2, (context, width, height2) => {
    context.fillStyle = '#2E7A78'; context.fillRect(0, 0, width, height2); context.fillStyle = '#F2EEE2'; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.font = `800 ${Math.round(height2 * 0.42)}px ${FONT}`; context.fillText('WC', width / 2, height2 / 2 + 3);
  });
  // the stalls: their partitions, out from the west wall to their fronts, a gap under each
  const SX = STALLS.x, PH = 1.3, PY = 0.15 + PH / 2, mid = (LOO.x0 + SX) / 2, deep = SX - LOO.x0;
  for (const z of [STALLS.a.z1 + 0.015, STALLS.b.z1]) box(still, matrix.teal, mid, PY, z, deep, PH, 0.04);
  // the first's front, its door shut; a pair of shoes under it
  box(still, matrix.teal, SX, PY, (STALLS.a.z0 + STALLS.a.z1) / 2, 0.04, PH, STALLS.a.z1 - STALLS.a.z0);
  box(still, matrix.steel, SX + 0.03, 0.95, (STALLS.a.z0 + STALLS.a.z1) / 2 + 0.3, 0.03, 0.1, 0.03, false);
  for (const dz of [-0.09, 0.09]) box(still, 0x1A1A1E, SX - 0.22, 0.04, (STALLS.a.z0 + STALLS.a.z1) / 2 + dz, 0.24, 0.07, 0.11);
  // the second's front, either side of its door
  for (const [z0, z1] of [[STALLS.b.z0, STALL_DOOR.z0], [STALL_DOOR.z1, STALLS.b.z1]]) box(still, matrix.teal, SX, PY, (z0 + z1) / 2, 0.04, PH, z1 - z0);
  // (a cardboard sign stuck on crooked, on the second's front)
  const card = sign(base, SX + 0.03, 1.15, (STALL_DOOR.z1 + STALLS.b.z1) / 2, 0.42, 0.3, Math.PI / 2, (context, width, height2) => {
    context.fillStyle = '#C8A472'; context.fillRect(0, 0, width, height2);
    context.fillStyle = '#2A1A10'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.font = `800 ${Math.round(height2 * 0.26)}px ${FONT}`;
    context.fillText('OUT OF', width / 2, height2 * 0.34); context.fillText('ORDER!!', width / 2, height2 * 0.68);
  });
  card.rotation.z = 0.18; (card.material as MeshLambertMaterial).emissive.setHex(0x302418);
  // the toilets: the first's against the wall, the second's against its south side, taped across
  const toilet = (x: number, z: number, ry: number, taped: boolean) => {
    const group = add(base, new Group()); group.position.set(x, CY, z); group.rotation.y = ry;
    const bowl = add(group, mesh(G.cyl, matrix.porcelain, 0, 0.21, 0.05, true)); bowl.scale.set(0.18, 0.42, 0.22);
    add(group, mesh(G.cyl, 0xE8E4DA, 0, 0.43, 0.05)).scale.set(0.19, 0.03, 0.23);
    const tank = add(group, mesh(G.box, matrix.porcelain, 0, 0.62, -0.17, true)); tank.scale.set(0.4, 0.4, 0.16);
    if (taped) for (const scale2 of [-1, 1]) { const mesh2 = add(group, mesh(G.box, matrix.tape, 0, 0.455, 0.05)); mesh2.scale.set(0.5, 0.012, 0.06); mesh2.rotation.y = scale2 * 0.7; }
  };
  toilet(LOO.x0 + 0.32, (STALLS.a.z0 + STALLS.a.z1) / 2, Math.PI / 2, false);
  toilet(LOO.x0 + 0.62, STALLS.b.z1 - 0.25, Math.PI, true);
}

// ---------- keeping it in step ----------
let made = false, time = 0;
/** Bowls waiting to come down the chute, chips taken at the till since the last pop over it, how busy it's been lately
 *  (bowls, wearing off), and the look it's dressed in (-1: not yet). */
let due = 0, sending = 0, sendT = 0, chips = 0, chipsT = 0, busy = 0, dressed = -1;
on.resto = (bowls, got) => {
  // (a bowl down the belt for every few sold: ladled across from the pot onto it, under the floor to her counter)
  sending = Math.min(sending + bowls / 4, 12);
  chips += got;
  busy += bowls;
};
/** Where it is, for Fix up the arena's level: 0 a wreck (levels 0 and 1), 1 being cleared (2 to 4, a bit more each
 *  level: the rubble stacked, then the floor patched and the tables stood up, then the stools), 2 open on a shoestring
 *  (5, Mama's in: fight.ts' RESTO_OPENS), 3 on its looks; and that look: 0 the back-street joint (6), 1 Mama's touch
 *  (7), 2 the Family's front (8). */
const stageOf = (count: number) => (count >= 6 ? 3 : count >= 5 ? 2 : count >= 2 ? 1 : 0);
const lookOf = (count: number) => (count >= 8 ? 2 : count >= 7 ? 1 : 0);
/** Her light's brightness, as made (none while it's a wreck, a little as it's cleared). */
let LIGHT = -1;
const tmp = compute(0, 0, 0);

/** How it is, as drawn, for tests: how far it's come (stageOf), whether Mama's in, what she's saying, the diners in,
 *  the wreck, whether the bowl line's way on to her is laid, and the bowls on it for her. */
export const restoShows = () => built && ({
  stage: stageOf(dressed), mama: built.mama.visible, says: built.says.text, diners: built.diners.filter(diner => diner.p.visible).length,
  wreck: built.ruin.wreck.visible, belt: mamaLeg(), under: lineShows(true),
});
/** Dresses it for Fix up the arena's level `n`: from a wreck to the Family's front. `up`: bought just now (not just
 *  loaded), so what's new pops in. */
function dress(second: Built, count: number, up: boolean) {
  const st = stageOf(count), look = lookOf(count), ruin2 = second.ruin;
  const lit: Object3D[] = [];
  const show = (object: Object3D, on: boolean) => { if (on && !object.visible && up) lit.push(object); object.visible = on; };
  // (being cleared, a step a level: the rubble stacked; then the floor patched and the tables up; then the stools)
  const cleared = st === 1 ? count - 1 : st > 1 ? 3 : 0;
  show(ruin2.wreck, st === 0); show(ruin2.clearing, st === 1); show(ruin2.patched, st === 2); show(ruin2.mended, cleared >= 2 && st <= 2); ruin2.closed.visible = st < 2;
  second.tables.forEach((table, i) => { show(table.g, cleared >= 2 && !(st === 2 && ruin2.crates.includes(i))); table.set.visible = st >= 3; });
  show(second.stools, cleared >= 3);
  second.mama.visible = st >= 2;
  second.noren.material = second.norens[st < 2 ? 0 : st === 2 ? 1 : 2];
  second.shopNoren.material = second.shopNorens[st < 2 ? 0 : 1];
  second.board.rotation.z = st < 2 ? 0.1 : 0;
  // (the lanterns dark till it opens; her light out while it's a wreck, a little more light in each step it's cleared)
  matrix.paper.emissiveIntensity = st < 2 ? 0 : 0.9; matrix.red.emissiveIntensity = st < 2 ? 0 : 1;
  matrix.paper.color.setHex(st < 2 ? 0x6E675A : 0xFFF1D6); matrix.red.color.setHex(st < 2 ? 0x5A2620 : 0xE0392B);
  if (LIGHT < 0) LIGHT = lights[13].intensity;
  lights[13].intensity = st === 0 ? 0 : st === 1 ? LIGHT * (0.15 + 0.15 * cleared) : LIGHT;
  second.looks.forEach((group, i) => { show(group, st >= 3 && i <= look); });
  second.board.material = second.boards[st >= 3 && look >= 2 ? 1 : 0];
  second.counter.material = second.counters[st >= 3 && look >= 2 ? 1 : 0];
  // (and the moment she opens, with the bowl line in to bring her bowls: a word from her)
  if (st >= 2 && !up) second.opened = true;
  if (up && st === 2 && !second.opened) { second.opened = true; second.says.say(OPENING); }
  // its own close-up, once the arena's is over (two goes, the arena first: cellarLooks.ts)
  if (lit.length) spotNext = { on: [second.middle], t: 0, seen: false };
}
/** The close-up waiting on the arena's: what changed. */
let spotNext: { on: Object3D[]; t: number; seen: boolean } | null = null;
/** Not with a boss in, nor while a scene has the player (as for the arena's). */
const free = () => !currentFight().rush && !player.held && !staging();

/** Mama Moray's, every frame (stage 3): the belt and its bowls, the diners, Mama, the stall's tape and bulb, and the
 *  look. */
export function updResto(dt: number) {
  if (stage.n !== 3) return;
  if (!made) { made = true; built = apart(build, dice(0x4E571)); }
  const second = built!;
  time += dt;
  // how far it's come, as the arena's been fixed up
  const lv = restoLevel();
  if (lv !== dressed) { dress(second, lv, dressed >= 0 && lv > dressed); dressed = lv; }
  // the bowls onto the bowl line, a few a second (her word, too, once it's in for her)
  if (stageOf(dressed) >= 2 && !second.opened && currentFight().slide) { second.opened = true; second.says.say(OPENING); }
  sendT -= dt;
  if (sending >= 1 && sendT <= 0) { sending -= 1; sendT = 0.35; lineToMama(() => { due += 1; }); }
  // the bowls up out of the slot and round the counter: one in as there's room behind the last
  busy *= Math.exp(-dt / 90);
  const last = Math.min(...second.bowls.filter(bowl2 => bowl2.d >= 0).map(width => width.d), Infinity);
  if (due >= 1 && last > GAP) { const free = second.bowls.find(bowl2 => bowl2.d < 0); if (free) { free.d = 0; free.o.visible = true; } due -= 1; }
  due = Math.min(due, 8);
  for (const bowl2 of second.bowls) {
    if (bowl2.d < 0) continue;
    const was = bowl2.d;
    bowl2.d += BELT_V * dt;
    bowl2.o.position.copy(along(bowl2.d, tmp));
    // someone at the counter takes it as it passes (along its front), if they've finished their last
    if (bowl2.d > CHUTE) {
      const at = (distance: number) => along(distance, compute(0, 0, 0));
      const p0 = at(was), p1 = at(bowl2.d);
      const taker = Math.abs(p1.z - LZ1) < 0.01 && second.diners.find(diner => diner.p.visible && diner.seat.counter && diner.eat <= 0 && Math.abs(diner.seat.x - p1.x) < 0.12 && Math.sign(diner.seat.x - p0.x) !== Math.sign(diner.seat.x - p1.x));
      if (taker) { taker.eat = 9; bowl2.d = -1; bowl2.o.visible = false; continue; }
    }
    if (bowl2.d > CHUTE + LAP * LAPS) { bowl2.d = -1; bowl2.o.visible = false; }
  }
  // the diners, once it's open: as many in as it's been busy (a couple of regulars always), eating
  const count = stageOf(restoLevel()) < 2 ? 0 : Math.min(second.diners.length, 2 + Math.round(busy / 8));
  second.diners.forEach((diner, i) => {
    const want = i < count;
    if (want !== diner.p.visible) { diner.p.visible = want; if (want) popIn(diner.p); }
    if (!want) return;
    if (!diner.p.upToDate) { diner.p.redress(); for (const left of diner.p.legs) left.rotation.x = -1.45; }
    diner.t += dt; diner.eat -= dt;
    const eating = diner.eat > 0 && (!diner.seat.counter || diner.eat < 8.5);
    diner.p.arms[0].rotation.x = eating ? -1.9 + Math.sin(diner.t * 9) * 0.3 : -0.7;
    diner.p.arms[1].rotation.x = -0.7;
    diner.p.body.scale.y = 1 + Math.sin(diner.t * 2.4) * 0.012;
  });
  // Mama: breathing, an eye on whoever's at her counter
  const pp = player.g.position;
  second.mama.watch = level.down && Math.abs(pp.x - MAMA.x) < 3 && pp.z > RESTO.z0 && pp.z < RESTO.z1 + 0.5 ? pp : null;
  second.mama.update(dt);
  second.says.upd(dt);
  updRestoSound(dt, stageOf(restoLevel()) >= 2, Math.min(1, busy / 60));
  if (spotNext) {
    spotNext.t += dt;
    if (spotBusy()) spotNext.seen = true;
    else if (spotNext.seen || spotNext.t > 1) { if (free()) spotlight(spotNext.on, { close: 0.72, when: free }); spotNext = null; }
  }
  // chips over the till, a second's worth at a time
  chipsT -= dt;
  if (chipsT <= 0) {
    chipsT = 1;
    if (chips > 0 && level.down) popText(`+🐡 ${chips < 10 ? chips.toFixed(1).replace(/\.0$/, '') : Math.round(chips)}`, { x: TILL.x, y: CY + kitShapes.h + 0.6, z: TILL.z });
    chips = 0;
  }
  // the out-of-order stall: taped across till the scene tears it (its door swung wide then), its bulb flickering when
  // southDoor.ts says, and the pink light under its back once the second boss is beaten (not while it's open)
  const torn = currentFight().den.way || stallDoor.torn;
  second.tapeWhole.visible = !torn; second.tapeTorn.visible = torn;
  stallTape.up = !torn;
  const swing = torn ? 1.25 : 0.55;
  second.stallB.rotation.y += (swing - second.stallB.rotation.y) * Math.min(1, dt * 5);
  const lit = stallDoor.flicker <= 0 || Math.floor(time * 14) % 3 === 0 || Math.sin(time * 61) > 0.6;
  second.bulb.material = lit ? second.bulbOn : second.bulbOff;
  second.leak.visible = currentFight().beaten >= 2 && stallDoor.open < 0.5;
  (second.leak.material as MeshBasicMaterial).opacity = 0.3 + 0.12 * Math.sin(time * 2.1);
}
