// The Floe Sushi building for stage 2: its floor, posts and tiled roof ring, shoji and low walls, lanterns under
// the eaves, the red front gate and the garden before it, and the takeout kiosk's booth by the road.
// All scenery; the bar, kitchen line and register (things people use) are in restaurant.ts.
import {
  BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, PointLight, RepeatWrapping,
  type Object3D,
} from 'three';
import { at, Build, detail, quietly, rbox, seasonLayer } from './kit';
import { EAST_DOOR, FARM_DOOR, GATE_W, HALL_BOX, KIOSK_BOOTH, kioskBooth } from './layout';
import {
  beam, bracket, chochin, floorBoards, HALL, kerb as kerbRun, niwaki, norenRod, post as hallPost, roofSlope, roofTip,
  shoji as shojiPanels, signBoard, steppingStone, torii, toro, upturn,
} from './propsHall';
import { bake, canvasTex, FONT, G, mat, mesh, painted, rr, scene, type Part } from './render';
import { FY, rand, type XZ } from './util';
import { amount, shelter, type Swatch } from './season';
import { planks, TREE_MATS } from './world';

const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = HALL_BOX;
const MID = (Z0 + Z1) / 2;
/**
 * The takeout kiosk's counter, along the far side of its booth (off the east wall at its north end, clear of the path
 * to her house), and how long it is: the booth's depth inside its kerbs.
 */
export const KIOSK = { x: 12.2, z: (KIOSK_BOOTH.z0 + KIOSK_BOOTH.z1) / 2, len: KIOSK_BOOTH.z1 - KIOSK_BOOTH.z0 - 0.3 };

/** How high the stone kerb the walls stand on is. */
const KERB_H = 0.36;

/** A group at (x, z) that pops in about its own centre; `put` places things in it by world position. */
function piece(x: number, z: number) {
  const group = new Group(); group.position.set(x, 0, z); group.visible = false; scene.add(group);
  return group;
}
function put<Item extends Object3D>(group: Group, object: Item, x: number, y: number, z: number) {
  object.position.set(x - group.position.x, y, z - group.position.z); group.add(object);
  return object;
}
/**
 * Splits a piece into Low and High (graphics.ts): what's in it so far (except `keep`, which both show) moves into a
 * group shown on Low, and the group `build` makes, off the game's luck, is shown on High beside it. Both stay in the
 * piece, so it still pops in about its own centre. Unless `wrap`, the Low things stay where they are, each shown on
 * Low only.
 */
function hiLo(group: Group, build: () => Object3D, keep: Object3D[] = [], wrap = true) {
  const lows = group.children.filter(object => !keep.includes(object));
  const [low, high] = quietly(() => {
    const low = wrap ? new Group().add(...lows) : null;
    const high = build();
    if (low) group.add(low);
    group.add(high);
    return [low, high];
  });
  if (low) detail(low, high);
  else { lows.forEach(object => detail(object, null)); detail(null, high); }
}
/** Snow shows in winter and melts away in spring. */
const SNOWY: Swatch = [1, 0, 0, 0];

// ---------- textures ----------
const shoji = canvasTex(128, 128, (context, width, height) => {
  context.fillStyle = '#F7F1E3'; context.fillRect(0, 0, width, height); context.strokeStyle = '#5B3424'; context.lineWidth = 4;
  for (let i = 1; i < 4; i++) {
    context.beginPath(); context.moveTo(i * width / 4, 0); context.lineTo(i * width / 4, height); context.stroke();
    context.beginPath(); context.moveTo(0, i * height / 4); context.lineTo(width, i * height / 4); context.stroke();
  }
  context.lineWidth = 12; context.strokeRect(0, 0, width, height);
});
const roofTiles = canvasTex(128, 128, (context, width, height) => {
  context.fillStyle = '#3B4652'; context.fillRect(0, 0, width, height);
  for (let x = 0; x < width; x += 16) { context.fillStyle = x % 32 ? '#4A5866' : '#435160'; context.fillRect(x, 0, 12, height); }
  context.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < height; y += 32) context.fillRect(0, y, width, 3);
});
roofTiles.tex.wrapS = roofTiles.tex.wrapT = RepeatWrapping;
const roofMat = new MeshLambertMaterial({ map: roofTiles.tex });

/** A sign: light text on a coloured board with a gold rim. */
function signTex(width: number, height: number, bg: string, text: string, size: number) {
  return canvasTex(width, height, context => {
    context.fillStyle = bg; rr(context, 4, 4, width - 8, height - 8, 18); context.fill();
    context.strokeStyle = '#F2C14E'; context.lineWidth = 6; rr(context, 12, 12, width - 24, height - 24, 12); context.stroke();
    context.fillStyle = '#FFF4E6'; context.font = `800 ${size}px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillText(text, width / 2, height / 2 + 4);
  }).tex;
}

// ---------- glow ----------
/** Lantern materials, which light up as the stage-up turns day to dusk. */
export const glowMats: MeshLambertMaterial[] = [];
function glow(color: number, emissive: number) {
  const material = new MeshLambertMaterial({ color, emissive, emissiveIntensity: 0.12 });
  glowMats.push(material);
  return material;
}
const RED = glow(0xE0392B, 0xB0250F), PAPER = glow(0xFFF1D6, 0xFFC46A), STONE_LAMP = glow(0xFFE2A8, 0xFFB050);
/** High's shoji paper, which warms a little at dusk with the lanterns. */
const SHOJI_PAPER = quietly(() => glow(HALL.paper, 0x4A3010));
/** Warm lights over the bar and the gate, off until dusk. */
export const lamps = [new PointLight(0xFFB46A, 0, 13, 1.4), new PointLight(0xFFB46A, 0, 13, 1.4)];
lamps[0].position.set(0, 3.2, 9); lamps[1].position.set(0, 3.2, 16.8);

/** Paper lanterns at the given spots, baked into three meshes (red bodies, cream bodies, black caps). */
function lanterns(group: Group, at: [x: number, y: number, z: number, scale: number, red: boolean][]) {
  const bodies: [Part[], Part[]] = [[], []], caps: Part[] = [];
  for (const [x, y, z, scale2, red] of at) {
    const lx = x - group.position.x, lz = z - group.position.z;
    bodies[red ? 0 : 1].push({ geo: G.sphere, at: [lx, y, lz], scale: [0.22 * scale2, 0.29 * scale2, 0.22 * scale2] });
    for (const distance of [-1, 1]) caps.push({ geo: G.cyl, at: [lx, y + distance * 0.27 * scale2, lz], scale: [0.12 * scale2, 0.05 * scale2, 0.12 * scale2] });
  }
  bodies.forEach((part, i) => { if (part.length) group.add(mesh(bake(part), i ? PAPER : RED, 0, 0, 0, true)); });
  group.add(mesh(bake(caps), 0x1B2430));
}
/** High's paper lanterns at the same spots, in piece `g`'s frame: ribbed bodies, caps, hoops and tassels (propsHall.ts). */
function lanternsHigh(group: Group, to: Group, at: [x: number, y: number, z: number, scale: number, red: boolean][]) {
  const red = new Build(), cream = new Build(), trim = new Build();
  for (const [x, y, z, scale2, enabled] of at) chochin(enabled ? red : cream, trim, scale2, x - group.position.x, y, z - group.position.z, enabled);
  if (!red.empty) to.add(red.mesh(true, RED));
  if (!cream.empty) to.add(cream.mesh(true, PAPER));
  to.add(trim.mesh(false));
}

// ---------- the building ----------
/** High's shoji in piece `g`: paper (lit at dusk) and the wooden frames and lattice, two meshes for all its walls. */
function shojiHigh(group: Group, to: Group) {
  const paper = new Build(), wood = new Build();
  for (const shojiRun of shojiRuns) {
    if (shojiRun.g !== group) continue;
    shojiPanels(paper, wood, Math.max(shojiRun.w, shojiRun.d), shojiRun.h, Math.min(shojiRun.w, shojiRun.d), at(shojiRun.x - group.position.x, KERB_H, shojiRun.z - group.position.z, shojiRun.d > shojiRun.w ? Math.PI / 2 : 0));
  }
  to.add(paper.mesh(false, SHOJI_PAPER), wood.mesh());
}
/** Stone kerb runs (w, d, x, z in the piece's frame), for High. */
type Run = [width: number, depth: number, x: number, z: number];

/** Floorboards' tops, the same size whatever the floor's (5 by 4 over the restaurant's), and their sides. */
const boards = (width: number, distance: number) => new MeshLambertMaterial({ map: planks('#7A4A30', '#86533A', width * 5 / (X1 - X0), distance * 4 / (Z1 - Z0)) });
const BOARD_SIDE = mat(0x6B4130);
/** Every run of shoji, for High's version of each piece. */
const shojiRuns: { g: Group; w: number; h: number; d: number; x: number; z: number }[] = [];
/** A run of shoji wall `h` high in `g`, standing on the kerb. */
function shojiWall(group: Group, width: number, height: number, distance: number, x: number, z: number) {
  shojiRuns.push({ g: group, w: width, h: height, d: distance, x, z });
  const canvasTexture = shoji.tex.clone(); canvasTexture.wrapS = canvasTexture.wrapT = RepeatWrapping; canvasTexture.repeat.set(Math.max(width, distance) / 2, height / 2.4); canvasTexture.needsUpdate = true;
  put(group, mesh(new BoxGeometry(width, height, distance), new MeshLambertMaterial({ map: canvasTexture }), 0, 0, 0, true), x, KERB_H + height / 2, z);
}

const floor = piece(0, MID);
{
  const side = BOARD_SIDE;
  put(floor, new Mesh(new BoxGeometry(X1 - X0, 0.3, Z1 - Z0), [side, side, boards(X1 - X0, Z1 - Z0), side, side, side]), 0, 0, MID).receiveShadow = true;
  // a raised stone kerb round three sides, open at the gate, the farm door and into the kiosk's booth; walls stand on it
  const kerb: Part[] = [], runs: Run[] = [];
  const factorAt = (width: number, distance: number, x: number, z: number) => {
    kerb.push({ geo: G.box, at: [x, KERB_H / 2, z - MID], scale: [width, KERB_H, distance] });
    runs.push([width, distance, x, z - MID]);
  };
  const fw = X1 + 0.15 - GATE_W;
  factorAt(fw, 0.3, -(GATE_W + fw / 2), Z1); factorAt(fw, 0.3, GATE_W + fw / 2, Z1);
  factorAt(0.3, FARM_DOOR.z0 - Z0, X0, (Z0 + FARM_DOOR.z0) / 2); factorAt(0.3, Z1 - FARM_DOOR.z1, X0, (FARM_DOOR.z1 + Z1) / 2);
  factorAt(0.3, EAST_DOOR.z0 - KIOSK_BOOTH.z1, X1, (KIOSK_BOOTH.z1 + EAST_DOOR.z0) / 2); factorAt(0.3, Z1 - EAST_DOOR.z1, X1, (EAST_DOOR.z1 + Z1) / 2);
  // the north side meets the dock, so it only has kerb (and wall) beyond the dock's fences
  for (const scale2 of [-1, 1]) factorAt(X1 + 0.15 - 7.85, 0.3, scale2 * (7.85 + X1 + 0.15) / 2, Z0);
  floor.add(mesh(bake(kerb), 0x9AA4AC, 0, 0, 0, true));
  // the step out through the gate
  put(floor, mesh(new BoxGeometry(GATE_W * 2, 0.15, 0.9), 0x8E979E, 0, 0, 0, true), 0, 0.075, Z1 + 0.45);
  // High: real boards with gaps between them, and the kerb in dressed stone blocks under a capstone
  hiLo(floor, () => {
    const group = new Group(), stone = new Build();
    for (const [width, distance, x, z] of runs) kerbRun(stone, width, distance, KERB_H, x, z);
    stone.add(rbox(GATE_W * 2, 0.15, 0.9, 0.04), HALL.step, 0, 0.075, Z1 + 0.45 - MID);
    group.add(floorBoards(X1 - X0, Z1 - Z0, FY, 5, 4).mesh(false), stone.mesh());
    return group;
  });
}

const frame = piece(0, MID);
{
  const posts: Part[] = [], spots: [x: number, z: number][] = [];
  const post = (x: number, z: number) => {
    posts.push({ geo: G.cyl, at: [x, FY + 1.7, z - MID], scale: [0.16, 3.4, 0.16] });
    spots.push([x, z - MID]);
  };
  for (const x of [X0, -7.9, 7.9, X1]) post(x, Z0);
  for (let i = 0; i <= 6; i++) { const x = X0 + i * (X1 - X0) / 6; if (Math.abs(x) > GATE_W + 0.4) post(x, Z1); }
  for (const z of [5.0, 8.5, 12.0]) { post(X0, z); post(X1, z); }
  frame.add(mesh(bake(posts), 0x6B2E22, 0, 0, 0, true));
  const beams: Part[] = [
    { geo: G.box, at: [0, FY + 3.4, Z0 - MID], scale: [X1 - X0 + 0.3, 0.3, 0.24] },
    { geo: G.box, at: [0, FY + 3.4, Z1 - MID], scale: [X1 - X0 + 0.3, 0.3, 0.24] },
    { geo: G.box, at: [X0, FY + 3.4, 0], scale: [0.24, 0.3, Z1 - Z0 + 0.3] },
    { geo: G.box, at: [X1, FY + 3.4, 0], scale: [0.24, 0.3, Z1 - Z0 + 0.3] },
  ];
  frame.add(mesh(bake(beams), 0x4A2418, 0, 0, 0, true));
  // High: posts on base stones in black iron feet, capped where they meet the beams, with bracket arms under the
  // beams; the beams' ends stand proud past the corners
  hiLo(frame, () => {
    const second = new Build(), z0 = Z0 - MID, z1 = Z1 - MID, top = FY + 3.25;
    for (const [x, z] of spots) {
      second.addAll(hallPost(0.16, FY, KERB_H, top), at(x, 0, z));
      if (z === z0 || z === z1) second.addAll(bracket(0.75), at(x, top - 0.045, z));
      if (x === X0 || x === X1) second.addAll(bracket(0.75), at(x, top - 0.045, z, Math.PI / 2));
    }
    for (const z of [z0, z1]) second.addAll(beam(X1 - X0 + 0.3, 0.3, 0.24), at(0, FY + 3.4, z));
    for (const x of [X0, X1]) second.addAll(beam(Z1 - Z0 + 0.3, 0.3, 0.24), at(x, FY + 3.4, 0, Math.PI / 2));
    const group = new Group();
    group.add(second.mesh());
    return group;
  });
}

/**
 * Roof slopes, each with the stretch of ground where standing would put it between the player and the camera
 * (which looks in from the south-east, high up). They fade out while the player is there.
 */
type Slab = { s: Mesh; m: MeshLambertMaterial; near: (point: XZ) => boolean; hi: Fader[] };
/** A mesh on High that fades with a Low slope (or tip): the High roof's tiles, and its snow, which fades with winter too. */
type Fader = { s: Mesh; m: MeshLambertMaterial; snow?: boolean };
const slabs: Slab[] = [];
/** The roof's corner tips, and the two slopes each one joins. */
const tips: { t: Mesh; m: MeshLambertMaterial; of: [Slab, Slab]; hi: Fader[] }[] = [];
/**
 * High's tiled slope in place of Low slab `slab` in piece `g`: `len` along its length, `depth` down it, turned `ry` so
 * its eave faces out, its ridge from `ridge[0]` to `ridge[1]` along it, and its ends swept up by `lift`.
 */
function slopeHigh(to: Group, slab: Slab, len: number, depth: number, ry: number, ridge: [number, number], lift: number) {
  const holder = new Group();
  holder.position.copy(slab.s.position); holder.rotation.copy(slab.s.rotation);
  const snow = new Build(), tiles = roofSlope(len, depth, ridge, snow);
  const material = painted.clone(), sm = painted.clone();
  material.transparent = sm.transparent = true;
  const mesh2 = tiles.mesh(true, material), mesh3 = snow.mesh(false, sm);
  for (const mesh4 of [mesh2, mesh3]) { upturn(mesh4, len, depth, lift); mesh4.rotation.y = ry; holder.add(mesh4); }
  slab.hi.push({ s: mesh2, m: material }, { s: mesh3, m: sm, snow: true });
  to.add(holder);
}
/** The courtyard's inner edges, where the slopes' ridges run: west, east, north and south. */
const cosine = Math.cos(0.42), INNER = { x0: X0 + 0.1 + 1.5 * cosine, x1: X1 + 0.55 - 0.85 * cosine, z0: Z0 + 0.1 + 1.5 * cosine - MID, z1: Z1 + 0.55 - 0.85 * cosine - MID };
const roof = piece(0, MID);
/** The lanterns under the eaves. */
const hung: [number, number, number, number, boolean][] = [];
{
  // Tiled slopes round an open courtyard; the south and east ones are narrow.
  const slab = (width: number, distance: number, x: number, z: number, rx: number, rz: number, near: (point: XZ) => boolean) => {
    const material = roofMat.clone(); material.transparent = true;
    const mesh2 = mesh(new BoxGeometry(width, 0.14, distance), material, 0, 0, 0, true);
    mesh2.rotation.set(rx, 0, rz); put(roof, mesh2, x, FY + 3.85, z);
    slabs.push({ s: mesh2, m: material, near, hi: [] });
  };
  slab(22.6, 3.0, 0, Z0 + 0.1, -0.42, 0, point => point.z < 7.5 && point.z > -7.5 && point.x > -13);
  slab(22.6, 1.7, 0, Z1 + 0.55, 0.42, 0, point => point.z > 10 && point.x > -13);
  slab(3.0, 16.6, X0 + 0.1, MID, 0, 0.42, point => point.x < -6.5 && point.z > -1 && point.z < 18);
  slab(1.7, 16.6, X1 + 0.55, MID, 0, -0.42, point => point.x > 6 && point.z > -1 && point.z < 18);
  // upturned tips on the corners, each fading with the slopes it joins (north 0, south 1, west 2, east 3)
  for (const [x, z, first, second] of [[X0 - 1.1, Z0 - 1.1, 0, 2], [X1 + 1.1, Z0 - 1.1, 0, 3], [X0 - 1.1, Z1 + 1.1, 1, 2], [X1 + 1.1, Z1 + 1.1, 1, 3]]) {
    const material = new MeshLambertMaterial({ color: 0x2B333B, transparent: true });
    const mesh2 = mesh(G.cone, material, 0, 0, 0, true);
    mesh2.rotation.z = (x < 0 ? 1 : -1) * 0.7; mesh2.scale.set(0.16, 0.5, 0.16);
    put(roof, mesh2, x, FY + 3.55, z);
    tips.push({ t: mesh2, m: material, of: [slabs[first], slabs[second]], hi: [] });
  }
  // lanterns hung from the beams, red and cream in turn
  const at = hung;
  let i = 0;
  for (let x = X0 + 1.2; x <= X1 - 1.0; x += 2.2) { at.push([x, FY + 3.0, Z0, 0.8, i++ % 2 === 0]); at.push([x, FY + 3.0, Z1, 0.8, i % 2 === 0]); }
  for (let z = Z0 + 1.8; z <= Z1 - 1.0; z += 2.2) { at.push([X0, FY + 3.0, z, 0.8, i++ % 2 === 0]); at.push([X1, FY + 3.0, z, 0.8, i % 2 === 0]); }
  lanterns(roof, at);
  // High: the slopes in rows of round tiles under a capped ridge, their eaves sweeping up into curled corner tips,
  // with snow on them in winter; the lanterns ribbed, capped and tasselled. Low's slopes stay in the piece, so
  // whatever looks for them there still finds them
  hiLo(roof, () => {
    const group = new Group(), { x0, x1, z0, z1 } = INNER;
    slopeHigh(group, slabs[0], 22.6, 3.0, Math.PI, [-x1, -x0], 0.3);
    slopeHigh(group, slabs[1], 22.6, 1.7, 0, [x0, x1], 0.3);
    slopeHigh(group, slabs[2], 16.6, 3.0, -Math.PI / 2, [z0, z1], 0.3);
    slopeHigh(group, slabs[3], 16.6, 1.7, Math.PI / 2, [-z1, -z0], 0.3);
    const tip = roofTip();
    for (const tip2 of tips) {
      const material2 = painted.clone(); material2.transparent = true;
      const mesh3 = tip.mesh(true, material2);
      mesh3.position.copy(tip2.t.position);
      mesh3.rotation.y = Math.atan2(-Math.sign(mesh3.position.z), Math.sign(mesh3.position.x));
      group.add(mesh3);
      tip2.hi.push({ s: mesh3, m: material2 });
    }
    lanternsHigh(roof, group, hung);
    return group;
  }, [], false);
}

const walls = piece(0, MID);
{
  const wall = (width: number, height: number, distance: number, x: number, z: number) => shojiWall(walls, width, height, distance, x, z);
  // tall at the back (west), with the farm door; low elsewhere so the inside stays in view
  wall(0.18, 3.0, FARM_DOOR.z0 - Z0, X0, (Z0 + FARM_DOOR.z0) / 2);
  wall(0.18, 3.0, Z1 - FARM_DOOR.z1, X0, (FARM_DOOR.z1 + Z1) / 2);
  for (const scale3 of [-1, 1]) wall(X1 - 7.9, 0.75, 0.18, scale3 * (7.9 + X1) / 2, Z0);
  // the east wall: open to the takeout kiosk's booth at its north end, and a door for the path to her house
  const win = KIOSK_BOOTH.z1;
  wall(0.18, 0.75, EAST_DOOR.z0 - win, X1, (win + EAST_DOOR.z0) / 2);
  wall(0.18, 0.75, Z1 - EAST_DOOR.z1, X1, (EAST_DOOR.z1 + Z1) / 2);
  const fw = X1 - GATE_W - 0.4;
  for (const scale4 of [-1, 1]) wall(fw, 0.65, 0.18, scale4 * (GATE_W + 0.4 + fw / 2), Z1);
  // the farm door's frame
  const door: Part[] = [];
  for (const z of [FARM_DOOR.z0, FARM_DOOR.z1]) door.push({ geo: G.box, at: [X0, FY + 1.6, z - MID], scale: [0.26, 3.2, 0.16] });
  door.push({ geo: G.box, at: [X0, FY + 3.1, (FARM_DOOR.z0 + FARM_DOOR.z1) / 2 - MID], scale: [0.26, 0.2, FARM_DOOR.z1 - FARM_DOOR.z0 + 0.16] });
  walls.add(mesh(bake(door), 0x5B3424, 0, 0, 0, true));
  // High: the shoji in wooden frames with a real lattice, and the door's frame rounded, its lintel capped
  hiLo(walls, () => {
    const group = new Group(), build2 = new Build(), zm = (FARM_DOOR.z0 + FARM_DOOR.z1) / 2 - MID, dw = FARM_DOOR.z1 - FARM_DOOR.z0;
    shojiHigh(walls, group);
    for (const z of [FARM_DOOR.z0, FARM_DOOR.z1]) build2.add(rbox(0.26, 3.2, 0.16, 0.035), HALL.frame, X0, FY + 1.6, z - MID);
    build2.add(rbox(0.26, 0.2, dw + 0.16, 0.035), HALL.frame, X0, FY + 3.1, zm);
    build2.add(rbox(0.34, 0.06, dw + 0.5, 0.025), HALL.beam, X0, FY + 3.23, zm);
    group.add(build2.mesh());
    return group;
  });
}

// ---------- the gate ----------
const gate = piece(0, Z1 + 0.4);
{
  const z = Z1 + 0.4;
  const parts: Part[] = [];
  for (const scale5 of [-1, 1]) parts.push({ geo: G.cyl, at: [scale5 * (GATE_W + 0.15), FY + 2.0, 0], scale: [0.2, 4.0, 0.2] });
  parts.push({ geo: G.box, at: [0, FY + 4.05, 0], scale: [GATE_W * 2 + 2.0, 0.3, 0.42] });
  gate.add(mesh(bake(parts), 0xC0392B, 0, 0, 0, true));
  put(gate, mesh(new BoxGeometry(GATE_W * 2 + 1.0, 0.2, 0.3), 0x2B1A14, 0, 0, 0, true), 0, FY + 3.55, z);
  const sign = new Mesh(new PlaneGeometry(3.4, 0.85), new MeshBasicMaterial({ map: signTex(512, 128, '#8E2B2B', '鮨  Floe Sushi', 66), transparent: true }));
  put(gate, sign, 0, FY + 3.0, z + 0.22);
  const noren = canvasTex(256, 128, (context, width, height) => {
    for (let i = 0; i < 4; i++) { context.fillStyle = '#1F3A5F'; context.fillRect(i * 64 + 2, 0, 60, height); }
    context.fillStyle = '#F7F1E3'; context.font = `800 64px ${FONT}`; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillText('すし', width / 2, height / 2 + 6);
  });
  const cloth = put(gate, new Mesh(new PlaneGeometry(GATE_W * 2 - 0.2, 0.9), new MeshLambertMaterial({ map: noren.tex, transparent: true, side: DoubleSide })), 0, FY + 2.4, z);
  const big: [number, number, number, number, boolean][] = [[-(GATE_W + 0.95), FY + 2.4, z + 0.3, 2.1, true], [GATE_W + 0.95, FY + 2.4, z + 0.3, 2.1, true]];
  lanterns(gate, big);
  // High: a torii, its posts in black sleeves on base stones, the nuki wedged through them and the kasagi sweeping
  // up at its ends (snow on it in winter); a board behind the sign, a rod for the noren, and the big lanterns hung
  // from the kasagi on cords
  hiLo(gate, () => {
    const group = new Group(), snow = new Build(), build2 = torii((GATE_W + 0.15) * 2, FY, snow);
    build2.addAll(signBoard(3.25, 0.72), at(0, FY + 3.0, 0.22));
    build2.addAll(norenRod(GATE_W * 2 + 0.3), at(0, FY + 2.88, 0));
    for (const [x, y] of big) {
      build2.add(G.box, HALL.ink, x, y + 1.08, 0.3, null, [0.016, 0.9, 0.016]);
      build2.add(rbox(0.06, 0.06, 0.22, 0.02), HALL.ink, x, FY + 3.93, 0.25);
    }
    lanternsHigh(gate, group, big);
    group.add(build2.mesh(), seasonLayer(snow.mesh(false), SNOWY));
    return group;
  }, [sign, cloth]);
}

// ---------- the garden ----------
const GARDEN_Z = 18.4;
const garden = piece(0, GARDEN_Z);
{
  // two stone lanterns either side of a stepping-stone path down to the street
  for (const x of [-3.4, 3.4]) {
    const group = new Group(); put(garden, group, x, 0, 17.8);
    group.add(mesh(new BoxGeometry(0.7, 0.2, 0.7), 0x9AA4AC, 0, 0.1, 0, true));
    const point = mesh(G.cyl, 0xA7B0B8, 0, 0.6, 0, true); point.scale.set(0.16, 0.8, 0.16); group.add(point);
    group.add(mesh(new BoxGeometry(0.55, 0.42, 0.55), STONE_LAMP, 0, 1.2, 0, true));
    const mesh3 = mesh(G.cone, 0x8A949C, 0, 1.62, 0, true); mesh3.scale.set(0.62, 0.42, 0.62); mesh3.rotation.y = Math.PI / 4; group.add(mesh3);
  }
  const stones: Part[] = [];
  for (let i = 0; i < 8; i++) {
    stones.push({ geo: G.cyl, at: [rand(-0.3, 0.3), 0.04, Z1 + 1.4 + i * 0.95 - GARDEN_Z], rot: [0, rand(0, 3), 0], scale: [rand(.42, .55), 0.08, rand(.38, .5)] });
  }
  garden.add(mesh(bake(stones), 0xB9C2C9, 0, 0, 0, true));
  // little pines in the corners, dressed for the season like the big ones
  const pines: Part[] = [], snow: Part[] = [];
  for (const [x, z] of [[-8.4, 22.9], [8.6, 21.9], [-8.4, 16.8], [8.6, 17.0]]) {
    pines.push({ geo: G.cone, at: [x, 0.55, z - GARDEN_Z], scale: [0.55, 1.1, 0.55] });
    snow.push({ geo: G.cone, at: [x, 0.85, z - GARDEN_Z], scale: [0.34, 0.5, 0.34] });
  }
  garden.add(mesh(bake(pines), TREE_MATS[1], 0, 0, 0, true));
  garden.add(mesh(bake(snow), TREE_MATS[3]));
  // High: stone lanterns with all a tōrō's parts, their fireboxes lit; rounded stepping stones where the flat ones
  // lie; and the pines pruned into pads on crooked trunks, dressed for the season like the big ones
  hiLo(garden, () => {
    const group2 = new Group(), stone = new Build(), glowing = new Build(), cap = new Build();
    for (const x of [-3.4, 3.4]) {
      const matrix = at(x, 0, 17.8 - GARDEN_Z), lit = new Build(), sn = new Build();
      stone.addAll(toro(lit, sn), matrix);
      glowing.addAll(lit, matrix); cap.addAll(sn, matrix);
    }
    for (const stone2 of stones) steppingStone(stone, stone2.at[0], stone2.at[2], stone2.rot![1], stone2.scale![0], stone2.scale![2], 0xB9C2C9);
    const trunk = new Build(), pads = new Build(), drift = new Build();
    [[-8.4, 22.9], [8.6, 21.9], [-8.4, 16.8], [8.6, 17.0]].forEach(([x, z], i) => niwaki(trunk, pads, drift, x, z - GARDEN_Z, i * 1.9 + 0.4));
    const tm = TREE_MATS as MeshLambertMaterial[];
    group2.add(stone.mesh(), glowing.mesh(false, STONE_LAMP), seasonLayer(cap.mesh(false), SNOWY));
    group2.add(trunk.mesh(true, tm[0]), pads.mesh(true, tm[1]), drift.mesh(false, tm[3]));
    return group2;
  });
}

// ---------- the takeout kiosk's booth (its counter is the takeout window's, in counters.ts) ----------
const { x0: KX0, x1: KX1, z0: KZ0, z1: KZ1 } = KIOSK_BOOTH;
const kiosk = piece(11.4, KIOSK.z);
{
  // the restaurant's floorboards carry on through the east wall, and its kerb and low wall carry on round the booth's
  // north and south sides; the counter closes its far side
  const side = BOARD_SIDE, width = KX1 - KX0, distance = KZ1 - KZ0;
  put(kiosk, new Mesh(new BoxGeometry(width, 0.3, distance), [side, side, boards(width, distance), side, side, side]), (KX0 + KX1) / 2, 0, KIOSK.z).receiveShadow = true;
  const kerb: Part[] = [];
  const kx0 = KX0 - 0.15; // round the corner of the east wall's kerb
  for (const z of [KZ0, KZ1]) {
    kerb.push({ geo: G.box, at: [(kx0 + KX1) / 2 - kiosk.position.x, KERB_H / 2, z - KIOSK.z], scale: [KX1 - kx0, KERB_H, 0.3] });
    shojiWall(kiosk, KX1 - KX0 - 0.1, 0.75, 0.18, (KX0 + KX1 - 0.1) / 2, z);
  }
  kiosk.add(mesh(bake(kerb), 0x9AA4AC, 0, 0, 0, true));
  const material2 = roofMat.clone(); material2.transparent = true;
  const mesh4 = mesh(new BoxGeometry(3.0, 0.12, distance + 0.4), material2, 0, 0, 0, true); mesh4.rotation.z = -0.25;
  put(kiosk, mesh4, 11.4, FY + 2.7, KIOSK.z);
  slabs.push({ s: mesh4, m: material2, near: point2 => point2.x > 5.5 && point2.z > 1 && point2.z < 12, hi: [] });
  const posts: Part[] = [];
  for (const z of [KZ0, KZ1]) posts.push({ geo: G.cyl, at: [1.3, FY + 1.25, z - KIOSK.z], scale: [0.12, 2.5, 0.12] });
  kiosk.add(mesh(bake(posts), 0x6B2E22, 0, 0, 0, true));
  const sign = new Mesh(new PlaneGeometry(1.9, 0.5), new MeshBasicMaterial({ map: signTex(256, 72, '#C0392B', 'Takeout', 40) }));
  sign.rotation.y = Math.PI / 2; put(kiosk, sign, 12.75, FY + 2.25, KIOSK.z);
  // High: as the restaurant's, its boards, kerb, shoji, tiled roof and posts; a board behind the sign
  const roofSlab = slabs[slabs.length - 1];
  hiLo(kiosk, () => {
    const group2 = new Group(), build2 = new Build(), ox = kiosk.position.x;
    for (const z of [KZ0, KZ1]) kerbRun(build2, KX1 - kx0, 0.3, KERB_H, (kx0 + KX1) / 2 - ox, z - KIOSK.z);
    for (const z of [KZ0, KZ1]) build2.addAll(hallPost(0.12, FY, KERB_H, FY + 2.42), at(12.7 - ox, 0, z - KIOSK.z));
    build2.addAll(signBoard(1.8, 0.42), at(12.75 - ox, FY + 2.25, 0, Math.PI / 2));
    const boards = floorBoards(width, distance, FY, width * 5 / (X1 - X0), distance * 4 / (Z1 - Z0)).mesh(false);
    boards.position.x = (KX0 + KX1) / 2 - ox;
    group2.add(boards, build2.mesh());
    shojiHigh(kiosk, group2);
    slopeHigh(group2, roofSlab, distance + 0.4, 3.0, Math.PI / 2, [-(distance + 0.4) / 2, (distance + 0.4) / 2], 0.14);
    return group2;
  }, [sign]);
}

// No snow (or petals, or leaves) inside the restaurant, its courtyard included, or under the kiosk's roof.
shelter({ x0: X0 - 0.6, x1: X1 + 0.6, z0: Z0 - 0.6, z1: Z1 + 0.6, top: FY + 4.3, on: () => roof.visible });
shelter({ x0: 9.9, x1: 12.9, z0: KZ0 - 0.2, z1: KZ1 + 0.2, top: FY + 2.8, on: () => kiosk.visible });

/** The building, for the stage-up: shown, then popped in one by one. Lamps light up separately. */
export const hallPieces = [floor, frame, walls, roof, gate, garden];

/** The 'kiosk' unlock puts up the takeout kiosk's booth. Returns it for the pop-in. */
export function showKiosk() {
  kiosk.visible = true; kioskBooth.open = true;
  return [kiosk];
}

/** Fades the roof slopes that would hide the player's surroundings from the camera; `all` shows every one. */
export function updRoof(dt: number, point2: XZ, all: boolean) {
  if (!roof.visible) return;
  for (const slab2 of slabs) {
    const want = !all && slab2.near(point2) ? 0.12 : 1;
    slab2.m.opacity += (want - slab2.m.opacity) * Math.min(1, dt * 8);
    slab2.m.depthWrite = slab2.s.castShadow = slab2.m.opacity > 0.95;
    fade(slab2.hi, slab2.m.opacity);
  }
  for (const tip2 of tips) {
    tip2.m.opacity = Math.min(tip2.of[0].m.opacity, tip2.of[1].m.opacity);
    tip2.m.depthWrite = tip2.t.castShadow = tip2.m.opacity > 0.95;
    fade(tip2.hi, tip2.m.opacity);
  }
}
/**
 * Fades High's roof with its Low slope (it's hidden on Low, so this does nothing there); the snow fades with winter
 * too. Its tiles lie in layers that would add up to more than the Low slab's one face, so it fades a little further.
 */
function fade(hi: Fader[], object: number) {
  const winter = amount(SNOWY), oh = Math.pow(object, 1.5);
  for (const fader of hi) {
    const factor = fader.snow ? oh * winter : oh;
    fader.m.opacity = factor;
    fader.m.depthWrite = factor > 0.95;
    if (fader.snow) fader.s.visible = factor > 0.01;
    else fader.s.castShadow = factor > 0.95;
  }
}

/** Builds the restaurant's shell (stage 2). */
export function showHall() {
  hallPieces.forEach(group2 => { group2.visible = true; });
  lamps.forEach(pointLight => scene.add(pointLight));
}
