// Static scenery: ground, water, the dock, fences, roads, trees. Some of it belongs to one stage only: stage 2
// shrinks the dock to its north half, takes down the south fence and moves the road east of the restaurant.
import {
  BoxGeometry, Float32BufferAttribute, Group, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry,
  RepeatWrapping, type Vector3,
} from 'three';
import { roadOn } from './backdrop';
import { apart, at as atXZ, Build, detail, dice, jitter, quietly, seasonLayer } from './kit';
import { BAY, HOUSE_PATH_Z, PIER, QUAY } from './layout';
import {
  bollard, deckBoards, fenceLog, FLOES, lifeRing, logSnow, piling, pilingSnow, ropeCoil, scatter,
} from './props';
import { bake, canvasTex, G, mat, mesh, scene, type Part } from './render';
import { bush, pineTier, pineTrunk, road as roadProp } from './propsWorld';
import { cloudShadows, foamRing, foamStrip, seaGeometry, seaMaterial, updSea } from './sea';
import { amount, FLOE_SIZE, onBlend, PAL, seasonal, type Swatch } from './season';
export { FLOE_SIZE };
import { FY, rand } from './util';

/** Snow caps show in winter and melt away in spring; leaves lie in autumn, petals in spring. */
const SNOWY: Swatch = [1, 0, 0, 0], FALLEN: Swatch = [0, 0, 0, 1], PETALS: Swatch = [0, 1, 0, 0];
/** Adds what's drawn only on High (graphics.ts) to `to`, built off the game's luck, with its Low version (if any). */
function high(to: Object3D, build: () => Object3D, low?: Object3D | null) {
  const object = quietly(build);
  to.add(object);
  detail(low ?? null, object);
  return object;
}

// ---------- textures ----------
export function planks({ first, second, rx, ry }: { first: string; second: string; rx: number; ry: number }) {
  const canvasTex2 = canvasTex(256, 256, (context, width) => {
    for (let i = 0; i < 8; i++) {
      context.fillStyle = i % 2 ? first : second; context.fillRect(0, i * 32, width, 32);
      context.fillStyle = 'rgba(95,52,30,.35)'; context.fillRect(0, i * 32, width, 2);
      context.fillRect((i * 97 + 40) % 256, i * 32, 2, 32);
    }
  });
  canvasTex2.tex.wrapS = canvasTex2.tex.wrapT = RepeatWrapping;
  canvasTex2.tex.repeat.set(rx, ry);
  return canvasTex2.tex;
}

const waterTex = canvasTex(4, 256, (context, width, height) => {
  const canvasGradient = context.createLinearGradient(0, 0, 0, height);
  canvasGradient.addColorStop(0, '#1E8FC0'); canvasGradient.addColorStop(.75, '#36BEDB'); canvasGradient.addColorStop(1, '#86E3F0');
  context.fillStyle = canvasGradient; context.fillRect(0, 0, width, height);
});

// ---------- ground and water ----------
// Snow in winter, grass the rest of the year (season.ts), never quite even: worn patches and tufts in a tile that
// repeats every GROUND_TILE metres, and over that, broad drifts of lighter and darker ground (a few metres across, the
// same every visit) so the tile's repeat doesn't show from afar.
const ground = mesh({ geo: new PlaneGeometry(220, 220, 55, 55), material: seasonal(PAL.ground) });
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; scene.add(ground);
/** How far the ground's tile of patches and tufts runs before it repeats (metres). */
const GROUND_TILE = 11;
apart(() => {
  const roll = dice(0x6A0D);
  const angle = canvasTex(256, 256, (context, width, height) => {
    context.fillStyle = '#fff'; context.fillRect(0, 0, width, height);
    // (each mark drawn again across the edges it runs over, so the tile meets itself)
    const wrap = ({ x, y, radius, callback }: { x: number; y: number; radius: number; callback: (x: number, y: number) => void }) => {
      for (const dx of [-width, 0, width]) for (const dy of [-height, 0, height]) if (x + dx > -radius && x + dx < width + radius && y + dy > -radius && y + dy < height + radius) callback(x + dx, y + dy);
    };
    for (let i = 0; i < 70; i++) {
      const x = roll() * width, y = roll() * height, radius = 8 + roll() * 26, first = 0.025 + roll() * 0.04;
      wrap({ x, y, radius, callback: (px, py) => {
        const canvasGradient = context.createRadialGradient(px, py, 0, px, py, radius);
        canvasGradient.addColorStop(0, `rgba(70,62,40,${first})`); canvasGradient.addColorStop(1, 'rgba(70,62,40,0)');
        context.fillStyle = canvasGradient; context.beginPath(); context.arc(px, py, radius, 0, Math.PI * 2); context.fill();
      } });
    }
    // tufts: short strokes leaning this way and that
    context.lineCap = 'round';
    for (let i = 0; i < 420; i++) {
      const x = roll() * width, y = roll() * height, left = 2 + roll() * 4, lean = (roll() - 0.5) * 1.2;
      context.strokeStyle = `rgba(40,58,30,${0.05 + roll() * 0.08})`; context.lineWidth = 1 + roll();
      wrap({ x, y, radius: 6, callback: (px, py) => { context.beginPath(); context.moveTo(px, py); context.lineTo(px + Math.sin(lean) * left, py - Math.cos(lean) * left); context.stroke(); } });
    }
  });
  angle.tex.wrapS = angle.tex.wrapT = RepeatWrapping;
  angle.tex.repeat.set(220 / GROUND_TILE, 220 / GROUND_TILE);
  angle.tex.anisotropy = 4;
  const material2 = ground.material as MeshLambertMaterial;
  material2.map = angle.tex;
  material2.vertexColors = true;
  // the broad drifts: a coarse grid of heights, smoothed, as how light or dark the ground is at each corner
  const geo = ground.geometry, pos = geo.attributes.position, count2 = 12, grid = Array.from({ length: (count2 + 1) ** 2 }, () => roll());
  const at = (i: number, j: number) => grid[Math.min(count2, i) * (count2 + 1) + Math.min(count2, j)];
  const col: number[] = [];
  for (let index = 0; index < pos.count; index++) {
    const progress = (pos.getX(index) / 220 + 0.5) * count2, width = (pos.getY(index) / 220 + 0.5) * count2, i = Math.floor(progress), j = Math.floor(width);
    const fu = progress - i, fw = width - j, su = fu * fu * (3 - 2 * fu), sw = fw * fw * (3 - 2 * fw);
    const factor = (at(i, j) * (1 - su) + at(i + 1, j) * su) * (1 - sw) + (at(i, j + 1) * (1 - su) + at(i + 1, j + 1) * su) * sw;
    const second = 0.93 + factor * 0.07;
    col.push(second, second, second * 0.985);
  }
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
}, dice(0x6A0E));

// The bay runs from far west of the farm to just past the dock's east edge; the roads stay on land. It goes on west and
// out to sea well past what the game's camera sees (layout.ts BAY), so the casino yacht sailing in from out at sea
// (casino.ts) never shows its edge; its colour runs from the shore out to deep water over the first SHADE metres, as
// it always has, wherever it ends (pinned).
/** The bay as it always was. */
const SEA = { ...BAY.sea, x1: BAY.x1, z1: BAY.shore }, SHADE = 34;
/** A piece of the bay from z0 to z1 (north to south), its colour pinned to where it lies: deep beyond SHADE. */
function pinned(planeGeometry: PlaneGeometry, z0: number, z1: number) {
  const point = planeGeometry.attributes.position, uv = planeGeometry.attributes.uv, cz = (z0 + z1) / 2;
  // (lying flat, its own y runs north: the shore's at v 0)
  for (let i = 0; i < point.count; i++) uv.setY(i, (SEA.z1 - (cz - point.getY(i))) / SHADE);
  return planeGeometry;
}
// Low: a flat sea with a strip of foam along the shore and down the dock's side.
const flatSea = quietly(() => new Group());
scene.add(flatSea);
const bayW = SEA.x1 - BAY.x0, bayD = SEA.z1 - BAY.z0;
const water = new Mesh(pinned(new PlaneGeometry(bayW, bayD), BAY.z0, SEA.z1), new MeshLambertMaterial({ map: waterTex.tex }));
water.rotation.x = -Math.PI / 2; water.position.set((BAY.x0 + SEA.x1) / 2, 0.01, (BAY.z0 + SEA.z1) / 2); water.receiveShadow = true; flatSea.add(water);
const foamMat = new MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: .75 });
const foam = new Mesh(new PlaneGeometry(bayW, 0.35), foamMat);
foam.rotation.x = -Math.PI / 2; foam.position.set((BAY.x0 + SEA.x1) / 2, 0.02, -6.62); flatSea.add(foam);
const sideFoam = new Mesh(new PlaneGeometry(0.35, bayD), foamMat);
sideFoam.rotation.x = -Math.PI / 2; sideFoam.position.set(SEA.x1, 0.02, (BAY.z0 + SEA.z1) / 2); flatSea.add(sideFoam);
// High: the sea rolls, its facets glinting; foam laps the shore and the dock's side; clouds' shadows drift over it all.
/** The level the sea rolls about on High: high enough that its troughs stay over the ground under it. */
const SEA_Y = 0.045;
/** A rolling piece of the bay from (x0, z0) to (x1, z1) (the bay as it always was is pinned as it's made). */
function rolling({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) {
  const planeGeometry = seaGeometry(x1 - x0, z1 - z0), sea = new Mesh(z0 === SEA.z0 && x0 === SEA.x0 ? planeGeometry : pinned(planeGeometry, z0, z1), seaMaterial(waterTex.tex));
  sea.rotation.x = -Math.PI / 2; sea.position.set((x0 + x1) / 2, SEA_Y, (z0 + z1) / 2); sea.receiveShadow = true;
  return sea;
}
high(scene, () => {
  const group = new Group();
  group.add(rolling({ x0: SEA.x0, x1: SEA.x1, z0: SEA.z0, z1: SEA.z1 }));
  // (the rest of the bay on dice of its own, so nothing built after it changes: west of it, and out to sea beyond both)
  group.add(...apart(() => [rolling({ x0: BAY.x0, x1: SEA.x0, z0: SEA.z0, z1: SEA.z1 }), rolling({ x0: BAY.x0, x1: SEA.x1, z0: BAY.z0, z1: SEA.z0 })], dice(0xBA7)));
  for (const lap of [0, 0.32]) {
    const shore = foamStrip(bayW, 0.3, lap); shore.position.set((BAY.x0 + SEA.x1) / 2, SEA_Y + 0.07 + lap * 0.02, -6.62);
    shore.rotation.z = Math.PI; // its wobbling edge out to sea
    const side = foamStrip(bayD, 0.3, lap); side.position.set(SEA.x1, SEA_Y + 0.07 + lap * 0.02, (BAY.z0 + SEA.z1) / 2);
    side.rotation.z = -Math.PI / 2;
    group.add(shore, side);
  }
  group.add(cloudShadows(FY + 0.013));
  return group;
}, flatSea);

// Low: flat white discs. High: slabs of ice with rounded edges and snow on top, rocking on the swell in a ring of foam.
const floes: { m: Mesh; hi: Group; ph: number; sx: number; sz: number }[] = [];
for (let i = 0; i < 9; i++) {
  const mesh2 = mesh({ geo: G.cyl, material: 0xFFFFFF, x: rand(-20, 5), y: 0.03, z: rand(-30, -16) });
  mesh2.scale.set(rand(.5, 1.4), 0.12, rand(.4, 1.1));
  scene.add(mesh2);
  const item = { m: mesh2, hi: quietly(() => new Group()), ph: rand(0, 6), sx: mesh2.scale.x, sz: mesh2.scale.z };
  high(scene, () => {
    // the outer group shows on High, the inner one melts away with the seasons
    const group = new Group();
    group.position.copy(mesh2.position);
    group.rotation.y = jitter(0, 6);
    const ice = FLOES[i % FLOES.length].mesh({ cast: false });
    ice.scale.set(item.sx, 1, item.sz);
    const ring = foamRing(Math.max(item.sx, item.sz) * 1.05); ring.position.y = 0.03;
    item.hi.add(ice, ring);
    group.add(item.hi);
    return group;
  }, mesh2);
  floes.push(item);
}
// the floes melt away by summer and start to form again in autumn (season.ts FLOE_SIZE)
onBlend(() => {
  const factor = amount(FLOE_SIZE);
  for (const floe of floes) {
    floe.m.scale.x = floe.sx * factor; floe.m.scale.z = floe.sz * factor; floe.m.visible = factor > 0.01;
    floe.hi.scale.set(factor, 1, factor); floe.hi.visible = factor > 0.01;
  }
});
/** Floes bob on the water (and on High rock with the swell, the foam round them breathing); `at` is where the camera looks. */
export function updFloes(time: number, at: Vector3) {
  for (const floe of floes) {
    const bob = Math.sin(time * 1.3 + floe.ph);
    floe.m.position.y = 0.03 + bob * 0.03;
    floe.hi.position.y = SEA_Y + 0.03 + bob * 0.03;
    floe.hi.rotation.x = Math.sin(time * 0.9 + floe.ph * 2) * 0.05;
    floe.hi.rotation.z = Math.cos(time * 1.1 + floe.ph) * 0.05;
  }
  updSea(time, at);
}

// ---------- dock ----------
// Low: a box with planks painted on top, on round posts. High: real boards with gaps between them, leaves on them in
// autumn and petals in spring; rounded pilings lashed with rope, snow-capped in winter, in rings of foam; iron
// bollards, a coil of rope and a life ring along the water's edge.
const deckSide = mat(0x9C6644);
function deck({ width, distance, z, rx, ry }: { width: number; distance: number; z: number; rx: number; ry: number }) {
  const group = quietly(() => new Group()); group.position.z = z; scene.add(group);
  const top = new MeshLambertMaterial({ map: planks({ first: '#C3875D', second: '#CF946A', rx, ry }) });
  const mesh3 = new Mesh(new BoxGeometry(width, 0.3, distance), [deckSide, deckSide, top, deckSide, deckSide, deckSide]);
  mesh3.receiveShadow = true; group.add(mesh3);
  high(group, () => {
    const hi = new Group();
    hi.add(deckBoards({ width, distance, top: FY, rx, ry }).mesh({ cast: false }));
    hi.add(seasonLayer(scatter({ width: width - 0.5, distance: distance - 0.5, y: FY + 0.004, count: Math.round(width * distance / 1.1), colors: [0xE0812E, 0xC2562B, 0xF2B640, 0xB8642C] }).mesh({ cast: false }), FALLEN));
    hi.add(seasonLayer(scatter({ width: width - 0.5, distance: distance - 0.5, y: FY + 0.004, count: Math.round(width * distance / 1.6), colors: [0xFF9EC4, 0xFFB7D3, 0xF78FB3] }).mesh({ cast: false }), PETALS));
    return hi;
  }, mesh3);
  return group;
}
/** The stage 1 dock, and the stage 2 dock (its north half; the restaurant takes the rest). Only one shows at a time. */
const deck1 = deck({ width: 16, distance: 14.5, z: 0.75, rx: 4, ry: 4 });
const deck2 = deck({ width: 16, distance: 8, z: -2.5, rx: 4, ry: 2 });
deck2.visible = false;
const posts = quietly(() => new Group());
scene.add(posts);
for (let x = -7.5; x <= 7.5; x += 2.5) {
  const point = mesh({ geo: G.cyl, material: 0x8A5A3B, x, y: -0.1, z: -6.65, cast: true });
  point.scale.set(0.18, 0.6, 0.18); posts.add(point);
}
high(scene, () => {
  const group = new Group(), wood = new Build(), snow = new Build(), PH = 0.52;
  for (let x = -7.5; x <= 7.5; x += 2.5) {
    wood.addAll(piling(PH), atXZ({ x, y: -0.3, z: -6.65 }));
    snow.addAll(pilingSnow(PH), atXZ({ x, y: -0.3, z: -6.65 }));
    const ring = foamRing(0.32); ring.position.set(x, SEA_Y + 0.05, -6.65); group.add(ring);
  }
  group.add(wood.mesh(), seasonLayer(snow.mesh({ cast: false }), SNOWY));
  const deco = new Build();
  for (const x of [-2.6, 5.3, 6.9]) deco.addAll(bollard(), atXZ({ x, y: FY, z: -6.38 }));
  deco.addAll(ropeCoil(), atXZ({ x: 4.85, y: FY, z: -6.0 }));
  deco.addAll(lifeRing(), atXZ({ x: 7.6, y: FY + 0.62, z: -4.6, ry: Math.PI / 2 }));
  group.add(deco.mesh());
  return group;
}, posts);

// ---------- the pier ----------
// An upside-down L of the dock's own boards, the same size, out over the water a step up from the dock (layout.ts
// PIER): its stem north from the dock's edge, its first two rows a ramp, and its arm west along the water. Low: boxes with the dock's planks painted on, on round posts. High: the dock's boards, with leaves
// in autumn and petals in spring; rounded pilings lashed with rope, snow-capped in winter, in rings of foam; and two
// bollards along the arm's far edge.
{
  const { x0, x1, edge, ramp, row, arm } = PIER, winner = x1 - x0, SLAB = 0.15;
  /** A stretch of it, `w` by `d` (`d / row` rows of boards), its top's middle at (x, y, z), tilted `tilt` up to the north. */
  const stretch = ({ x, z, width, distance, y, tilt, leaves }: { x: number; z: number; width: number; distance: number; y: number; tilt: number; leaves: boolean }) => {
    const group = quietly(() => new Group());
    group.position.set(x, y, z); group.rotation.x = tilt;
    scene.add(group);
    const rx = width / 4, ry = Math.round(distance / row) / 8;
    const top = new MeshLambertMaterial({ map: planks({ first: '#C3875D', second: '#CF946A', rx, ry }) });
    const mesh3 = new Mesh(new BoxGeometry(width, SLAB, distance), [deckSide, deckSide, top, deckSide, deckSide, deckSide]);
    mesh3.position.y = -SLAB / 2; mesh3.receiveShadow = true; group.add(mesh3);
    high(group, () => {
      const hi = new Group();
      // the clouds' shadows pass over it as over the dock (their sheet over the dock lies under its boards)
      hi.add(deckBoards({ width, distance, top: 0, rx, ry }).mesh({ cast: false }), cloudShadows(0.013, { w: width, d: distance }));
      if (leaves) {
        hi.add(seasonLayer(scatter({ width: width - 0.3, distance: distance - 0.3, y: 0.004, count: Math.round(width * distance / 1.1), colors: [0xE0812E, 0xC2562B, 0xF2B640, 0xB8642C] }).mesh({ cast: false }), FALLEN));
        hi.add(seasonLayer(scatter({ width: width - 0.3, distance: distance - 0.3, y: 0.004, count: Math.round(width * distance / 1.6), colors: [0xFF9EC4, 0xFFB7D3, 0xF78FB3] }).mesh({ cast: false }), PETALS));
      }
      return hi;
    }, mesh3);
  };
  const cx = (x0 + x1) / 2, rise = PIER.y - FY, stem = edge - ramp - arm.z1;
  stretch({ x: cx, z: edge - ramp / 2, width: winner, distance: Math.hypot(ramp, rise), y: (FY + PIER.y) / 2, tilt: Math.atan2(rise, ramp), leaves: false });
  stretch({ x: cx, z: edge - ramp - stem / 2, width: winner, distance: stem, y: PIER.y, tilt: 0, leaves: true });
  stretch({ x: (arm.x0 + x1) / 2, z: (arm.z1 + arm.z0) / 2, width: x1 - arm.x0, distance: arm.z1 - arm.z0, y: PIER.y, tilt: 0, leaves: true });
  // its pilings: down both sides of the stem, round the arm's corners and along it
  const out = 0.05, at: [number, number][] = [
    [x0 - out, -8.0], [x1 + out, -8.0], [x0 - out, -10.3], [x1 + out, -10.3],
    [x1 + out, arm.z0 - out], [2.5, arm.z0 - out], [arm.x0 - out, arm.z0 - out], [1.9, arm.z1 + out], [arm.x0 - out, arm.z1 + out],
  ];
  const posts = quietly(() => new Group());
  scene.add(posts);
  for (const [x, z] of at) {
    const mesh3 = mesh({ geo: G.cyl, material: 0x8A5A3B, x, y: -0.1 + rise, z, cast: true });
    mesh3.scale.set(0.18, 0.6, 0.18); posts.add(mesh3);
  }
  high(scene, () => {
    const group = new Group(), wood = new Build(), snow = new Build(), PH = 0.52 + rise;
    for (const [x, z] of at) {
      wood.addAll(piling(PH), atXZ({ x, y: -0.3, z }));
      snow.addAll(pilingSnow(PH), atXZ({ x, y: -0.3, z }));
      const ring = foamRing(0.32); ring.position.set(x, SEA_Y + 0.05, z); group.add(ring);
    }
    group.add(wood.mesh(), seasonLayer(snow.mesh({ cast: false }), SNOWY));
    const deco = new Build();
    for (const x of [0.95, 3.4]) deco.addAll(bollard(), atXZ({ x, y: PIER.y, z: arm.z0 + 0.13 }));
    group.add(deco.mesh());
    return group;
  }, posts);
}

// ---------- fences ----------
// Low: plain logs. High: rounded logs, their end grain on top (snow on it in winter), lashed together with rope.
/** Fence logs that get removed when the sled window opens. */
export const gapLogs: Object3D[] = [];
/** Fence logs at the north end of the west fence that make way for the casino harbor's quay. */
export const quayLogs: Object3D[] = [];
/** Fence south of the restaurant's line: gone in stage 2. Logs stand on the deck, so the group shrinks into it. */
const fence1 = new Group();
scene.add(fence1);
// The logs that stay put are baked into one mesh for the whole fence and one for fence1 (two draw calls, not ~80).
const logs: Part[] = [], logs1: Part[] = [];
/** Each log on High, in order along its stretch of fence, and which mesh it's baked into ('gap' ones stand alone). */
const hiLogs: { x: number; z: number; h: number; into: Part[] | Object3D; along: 'x' | 'z' }[] = [];
function log({ x, z, into, along }: { x: number; z: number; into: Part[] | null; along: 'x' | 'z' }) {
  const height = rand(.78, .98);
  const at: Part['at'] = [x, FY + height / 2 - 0.05, z];
  if (into) { into.push({ geo: G.log, at, scale: [1, height, 1] }); hiLogs.push({ x, z, h: height, into, along }); return null; }
  const group = quietly(() => new Group()); scene.add(group);
  const left = mesh({ geo: G.log, material: 0xB0724A, x: at[0], y: at[1], z: at[2], cast: true });
  left.scale.y = height; group.add(left);
  hiLogs.push({ x, z, h: height, into: group, along });
  return group;
}
for (let z = -6.2; z <= 8; z += 0.5) {
  if (z > QUAY.z0 && z < QUAY.z1 + 0.15) quayLogs.push(log({ x: -7.85, z, into: null, along: 'z' })!);
  else log({ x: -7.85, z, into: z > 1.3 ? logs1 : logs, along: 'z' });
}
for (let x = -7.35; x <= 7.9; x += 0.5) {
  if (x > 1.7 && x < 4.3) continue;
  log({ x, z: 7.85, into: logs1, along: 'x' });
}
for (let z = -6.2; z < 7.6; z += 0.5) {
  if (Math.abs(z - HOUSE_PATH_Z) < 0.5) continue; // the gap for the path to her house
  const gap = z > -2.3 && z < 0.3;
  const group = log({ x: 7.85, z, into: gap ? null : z > 1.3 ? logs1 : logs, along: 'z' });
  if (group) gapLogs.push(group);
}
const lowFence = mesh({ geo: bake(logs), material: 0xB0724A, x: 0, y: 0, z: 0, cast: true }), lowFence1 = mesh({ geo: bake(logs1), material: 0xB0724A, x: 0, y: 0, z: 0, cast: true });
scene.add(lowFence);
fence1.add(lowFence1);
{
  // lashed to the next log along, if it's in the same mesh and right beside it
  const wood = new Map<Part[] | Object3D, Build>(), snow = new Map<Part[] | Object3D, Build>();
  hiLogs.forEach((hiLog, i) => {
    const count2 = hiLogs[i + 1], next = count2 && count2.into === hiLog.into && count2.along === hiLog.along && Math.hypot(count2.x - hiLog.x, count2.z - hiLog.z) < 0.6;
    const matrix = atXZ({ x: hiLog.x, y: FY - 0.05, z: hiLog.z });
    if (!wood.has(hiLog.into)) { wood.set(hiLog.into, new Build()); snow.set(hiLog.into, new Build()); }
    quietly(() => {
      wood.get(hiLog.into)!.addAll(fenceLog(hiLog.h, next ? 0.5 : 0, hiLog.along), matrix);
      snow.get(hiLog.into)!.addAll(logSnow(hiLog.h), matrix);
    });
  });
  const lowOf = (into: Part[] | Object3D) => into === logs ? lowFence : into === logs1 ? lowFence1 : (into as Object3D).children[0];
  const parentOf = (into: Part[] | Object3D) => into === logs ? scene : into === logs1 ? fence1 : into as Object3D;
  for (const [into, second] of wood) {
    high(parentOf(into), () => {
      const group2 = new Group();
      group2.add(second.mesh(), seasonLayer(snow.get(into)!.mesh({ cast: false }), SNOWY));
      return group2;
    }, lowOf(into));
  }
}

// ---------- roads ----------
const dashGeo = new PlaneGeometry(0.12, 0.9), dashMat = new MeshBasicMaterial({ color: 0xE8EEF2 });
/**
 * A road running north-south at `x`, with its centre line. Grouped at its own x so it can pop in sideways.
 * Low: a flat strip with dashes painted on. High: rounded asphalt with kerbs and edge lines, broken where the path to
 * her house crosses, and snow ploughed up against the kerbs in winter.
 */
function road(x: number) {
  const group2 = new Group(); group2.position.x = x; scene.add(group2);
  const mesh4 = mesh({ geo: new PlaneGeometry(ROAD_HALF * 2, 130), material: 0x6B7785 });
  mesh4.rotation.x = -Math.PI / 2; group2.add(mesh4);
  const dashes: Part[] = [];
  for (let z = -64; z < 64; z += 2.2) dashes.push({ geo: dashGeo, at: [0, 0.01, z], rot: [-Math.PI / 2, 0, 0] });
  const lines = new Mesh(bake(dashes), dashMat);
  group2.add(lines);
  const low = quietly(() => new Group());
  low.add(mesh4, lines); group2.add(low);
  high(group2, () => {
    const hi = new Group(), { road: tar, snow } = roadProp(130, ROAD_HALF, [HOUSE_PATH_Z]);
    hi.add(tar.mesh({ cast: false }), seasonLayer(snow.mesh({ cast: false }), SNOWY));
    return hi;
  }, low);
  return group2;
}
/** The road past the sled window, and in stage 2 the one past the takeout kiosk, east of the restaurant. */
export const ROAD1_X = 9.75, ROAD2_X = 14.2;
/** How far a road runs either side of its centre line: a lane each way. */
export const ROAD_HALF = 1.3;
const road1 = road(ROAD1_X);
const road2 = road(ROAD2_X);
road2.visible = false;
// past its two ends, each carries on, bends east and joins the road behind the hills (backdrop.ts)
road1.add(roadOn(ROAD1_X));
road2.add(roadOn(ROAD2_X));

// ---------- trees and snow ----------
// Trees are baked into a few big meshes per stage (one per material), which is far cheaper to draw than
// hundreds of little ones. Each group sits at ground level, so scaling it vertically grows or sinks its trees.
const TIERS: [radius: number, height: number, y: number][] = [[0.75, 0.9, 0.75], [0.58, 0.8, 1.3], [0.4, 0.7, 1.8]];
/**
 * Trunks, the needles' two shades, the snow on them and the snow mounds. The needles turn in autumn, the snow turns
 * to blossom in spring, leaves in summer and gold in autumn, and the mounds are bushes out of winter.
 */
export const TREE_MATS: Material[] = [
  mat(0x7A5236), seasonal(PAL.pine), seasonal(PAL.pine2), seasonal(PAL.drift), seasonal(PAL.bush),
];
type Batch = Part[][];
const newBatch = (): Batch => TREE_MATS.map(() => []);

function addTree({ batch, x, z, scale: scale2, radius = rand(0, 6) }: { batch: Batch; x: number; z: number; scale: number; radius?: number }) {
  batch[0].push({ geo: G.cyl, at: [x, 0.25 * scale2, z], scale: [.12 * scale2, .5 * scale2, .12 * scale2] });
  TIERS.forEach(([rad, height, y], i) => {
    batch[1 + i % 2].push({ geo: G.cone, at: [x, y * scale2, z], rot: [0, radius, 0], scale: [rad * scale2, height * scale2, rad * scale2] });
    batch[3].push({ geo: G.cone, at: [x, (y + height * .28) * scale2, z], rot: [0, radius, 0], scale: [rad * .62 * scale2, height * .46 * scale2, rad * .62 * scale2] });
  });
}
function addMound(batch: Batch, x: number, z: number) {
  batch[4].push({ geo: G.sphere, at: [x, 0, z], scale: [rand(.6, 1.6), rand(.25, .5), rand(.6, 1.4)] });
}
/**
 * A batch's trees (and mounds) baked into one mesh per material. On High they're the same trees from the same parts,
 * rounder: tiers in drooping tufts with the snow lying on them, trunks that flare into roots, and the mounds as bushes.
 */
/** How big a patch of High trees is baked together (metres each way). */
const TREE_PATCH = 14;
function batchGroup(batch: Batch) {
  const group2 = new Group();
  batch.forEach((parts, i) => {
    if (!parts.length) return;
    const mesh4 = mesh({ geo: bake(parts), material: TREE_MATS[i], x: 0, y: 0, z: 0, cast: i < 3 });
    group2.add(mesh4);
  });
  const low = quietly(() => new Group());
  // (a batch the luck left with no trees has nothing to move, and three.js logs an error for an empty add)
  if (group2.children.length) low.add(...group2.children);
  group2.add(low);
  high(group2, () => {
    // baked in patches of ground, so the ones off screen (and outside the sun's shadow) aren't drawn at all
    const hi = new Group(), patches = new Map<string, { trunks: Build; needles: Build[]; drift: Build; bushes: Build }>();
    const patch = (part: Part) => {
      const key = `${Math.floor(part.at[0] / TREE_PATCH)},${Math.floor(part.at[2] / TREE_PATCH)}`;
      let time2 = patches.get(key);
      if (!time2) patches.set(key, time2 = { trunks: new Build(), needles: [new Build(), new Build()], drift: new Build(), bushes: new Build() });
      return time2;
    };
    for (const part of batch[0]) pineTrunk(patch(part).trunks, part);
    for (const i of [1, 2]) for (const part2 of batch[i]) { const time2 = patch(part2); pineTier({ needles: time2.needles[i - 1], drift: time2.drift, part: part2, stagger: i === 2 }); }
    for (const part3 of batch[4]) bush(patch(part3).bushes, part3);
    for (const { trunks, needles, drift, bushes } of patches.values()) {
      if (!trunks.empty) hi.add(trunks.mesh());
      needles.forEach((build2, i) => { if (!build2.empty) hi.add(build2.mesh({ cast: true, material: TREE_MATS[1 + i] as MeshLambertMaterial })); });
      if (!drift.empty) hi.add(drift.mesh({ cast: false, material: TREE_MATS[3] as MeshLambertMaterial }));
      if (!bushes.empty) hi.add(bushes.mesh({ cast: false, material: TREE_MATS[4] as MeshLambertMaterial }));
    }
    return hi;
  }, low);
  return group2;
}

/** Snowy pines at the given spots (x, z, size, and optionally which way they're turned), baked into one group. */
export function treeGroup(spots: [x: number, z: number, scale: number, radius?: number][]) {
  const batch = newBatch();
  for (const [x, z, scale2, radius] of spots) addTree({ batch, x, z, scale: scale2, radius });
  return batchGroup(batch);
}

/** Neither stage has trees on the path to her house or round her yard. */
const housePath = (x: number, z: number) => x > 8.2 && z > HOUSE_PATH_Z - 4 && z < HOUSE_PATH_Z + 4.5;
/** Neither stage has trees on the casino harbor's quay along the shore. */
const quay = (x: number, z: number) => x > QUAY.x0 - 1.5 && x < -7 && z < QUAY.z1 + 1.2;
/** Stage 1 keeps trees off the deck, the road, the customers' path and the water. */
function treeOK1(x: number, z: number) {
  if (x > -8.8 && x < 8.8 && z > -7.2 && z < 8.8) return false;
  if (quay(x, z)) return false;
  if (x > 8.2 && x < 11.4) return false;
  if (housePath(x, z)) return false;
  if (x > -5 && x < 8.6 && z > 8.4 && z < 20) return false;
  return z > -6.2;
}
/** Stage 2 also keeps them off the restaurant, its garden, the kiosk's road, the diners' path and the farm. */
function treeOK2(x: number, z: number) {
  if (x > -8.8 && x < 8.8 && z > -7.2 && z < 2) return false;
  if (quay(x, z)) return false;
  if (housePath(x, z)) return false;
  if (x > -11.6 && x < 13.2 && z > 0.5 && z < 23.4) return false;
  if (x > 12.6 && x < 15.8) return false;
  if (x > -3 && x < 3 && z > 20 && z < 46) return false;
  if (x > -40 && x < -10.2 && z > -7 && z < 13.4) return false;
  return z > -6.2;
}

const both = newBatch(), only1 = newBatch(), only2 = newBatch();
/** Where the trees stand, and in which stages (the paddle beach, beach.ts, keeps the player out of those on its sand). */
export const treeSpots: { x: number; z: number; one: boolean; two: boolean }[] = [];
for (let i = 0, placed = 0; i < 900 && placed < 96; i++) {
  const x = rand(-44, 34), z = rand(-8, 40);
  const enabled = treeOK1(x, z), enabled2 = treeOK2(x, z);
  if (!enabled && !enabled2) continue;
  addTree({ batch: enabled && enabled2 ? both : enabled ? only1 : only2, x, z, scale: rand(.8, 1.3) });
  treeSpots.push({ x, z, one: enabled, two: enabled2 });
  placed++;
}
for (let i = 0; i < 40; i++) {
  const x = rand(-36, 30), z = rand(-6, 34);
  const first = treeOK1(x, z), enabled3 = treeOK2(x, z);
  if (first || enabled3) addMound(first && enabled3 ? both : first ? only1 : only2, x, z);
}
const trees1 = batchGroup(only1), trees2 = batchGroup(only2);
scene.add(batchGroup(both), trees1, trees2);
trees2.visible = false;

// ---------- stages ----------
/** What stage 2 removes (in the order they go) and adds, for the stage-up; the decks swap separately. */
export const stage1Only = { fence: fence1, road: road1, trees: trees1 };
export const stage2Only = { road: road2, trees: trees2 };

/** Swaps the stage 1 dock for the stage 2 one. */
export function swapDecks() {
  deck1.visible = false;
  deck2.visible = true;
}

/** The casino harbor's gap in the west fence, onto its quay. */
export const openQuayGap = () => quayLogs.forEach(object => { object.visible = false; });

/** Back to a full fence on the east side: the sled window's gap closes in stage 2. */
export const closeGap = () => gapLogs.forEach(object => { object.visible = true; });
