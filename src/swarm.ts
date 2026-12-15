// The fans in the arena (stage 3). While a bout's fans buy their soup they crowd the floor round the soup bar, and each
// one who eats steps up to a free spot at it for their bowl, turns your orange there and goes to sit on the champion's
// side: on the stands' benches first, then on the floor round the ring. When the bout's about to start, the ones who
// didn't eat give up and go home. On a boss night his whole crowd floods the floor in his purple, and the ones still
// his sit down on his side. They turn up out of sight, deep in one of the tunnels behind the arena's back walls, and
// after the result they go home the same way. They walk round the ring, the stands and the bar, never through them,
// each at their own pace, and each acts on their own: they look about while they queue, sit, stand up for the charge,
// and cheer in bursts, the side that's ahead the most.
//
// They're meant to pass for the game's people, so they're made the same way, from the same wardrobe, and walk, sit and
// cheer as people do. But there can be 500 of them, and a Person is six draw calls of its own, so the swarm is drawn in
// batches: a dozen looks, each one's body, arms and legs an instanced mesh (below). If frames run slow while it's
// out, it stops casting shadows, and on Low it casts none; their shadows are a plainer copy of them (withShadow).
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, InstancedMesh, Matrix4, type MeshLambertMaterial, Quaternion, Sprite, SpriteMaterial, Vector3 } from 'three';
import { CY, cellarBoxes, lineRamp, parts, placeBuilt, places, RING } from './cellar';
import { BAR, BAR_PAD, BAR_SPOTS, FLOOR, fromBar, GONG_PAD, nearBar, TUNNELS, WATCH } from './cellarPlan';
import { crowdModel, PARKAS, SHIRT } from './characters';
import { bossOf, currentFight, finish, REACH } from './fight';
import { isHigh, onQuality } from './graphics';
import { dice, quietly } from './kit';
import { ARENA, inUndertow, level, pushOutOfBox } from './layout';
import { player } from './player';
import { camera, ctx2d, FONT, painted, rr, scene } from './render';
import { CHAMP } from './rikishi';
import { LEAST_WORDS } from './speech';
import { crowdStyle } from './wardrobe';
import type { XZ } from './util';
import { viewSize } from './viewSize';

/** The most figures the arena's drawn with (a bigger crowd is drawn one figure for every two fans: Fukure's 1,000),
 *  and fewer still if it doesn't seat that many a comfortable step apart (room()). */
export const MAX_FANS = 520;
/** Their colours: a boss's crowd's purple, and yours. */
export const BOSS_COLOR = new Color(0x7A4FB0), OURS = new Color(0xFF6B4A);

// ---------- the figures ----------
// Each look is a crowd member made like the game's people (characters.ts), the low life who come down to see a fight:
// yakuza in sharp suits and hooligans in tracksuits, with eyes, hair, hats and all (the same all year: the seasons
// don't reach the cellar). Their body, and an arm and a leg as each hangs from its pivot. Each
// of those is split into the shirt (made in a colour nobody wears, to find it, then white, so each fan's colour can
// tint it) and the rest, and each piece is one instanced mesh for every fan with that look (an arm or a leg twice a
// fan), so arms and legs swing as a walker's do, and the swarm is a few dozen draw calls however big it gets. They're
// made the first time the swarm's drawn, in the graphics' detail (High or Low), and made again if that changes.
const LOOKS = 12, PER = Math.ceil(MAX_FANS / LOOKS * 1.5);
type Part = 'body' | 'arm' | 'leg';
interface Piece { im: InstancedMesh; shirt: boolean }
interface Look { parts: Record<Part, Piece[]>; armAt: Vector3[]; legAt: Vector3[]; height: number }
let looks: Look[] | null = null;
/** Every instanced mesh, for counting and shadows. */
const allMeshes = () => (looks ?? []).flatMap(left => [...left.parts.body, ...left.parts.arm, ...left.parts.leg]).map(piece => piece.im);
/** A baked geometry's shirt (its SHIRT-coloured triangles, made white) and the rest. */
function split(geometry2: BufferGeometry): [BufferGeometry | null, BufferGeometry | null] {
  const flat = geometry2.index ? geometry2.toNonIndexed() : geometry2, pos = flat.attributes.position, col = flat.attributes.color;
  const out: [number[], number[]][] = [[[], []], [[], []]];
  const shirt = new Color(SHIRT), near = (first2: number, second: number) => Math.abs(first2 - second) < 0.01;
  for (let time = 0; time < pos.count; time += 3) {
    const isShirt = near(col.getX(time), shirt.r) && near(col.getY(time), shirt.g) && near(col.getZ(time), shirt.b);
    const object = out[isShirt ? 0 : 1];
    for (let index2 = time; index2 < time + 3; index2++) {
      object[0].push(pos.getX(index2), pos.getY(index2), pos.getZ(index2));
      if (isShirt) object[1].push(1, 1, 1); else object[1].push(col.getX(index2), col.getY(index2), col.getZ(index2));
    }
  }
  return out.map(([point, color2]) => {
    if (!point.length) return null;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(point, 3));
    geo.setAttribute('color', new Float32BufferAttribute(color2, 3));
    geo.computeVertexNormals();
    return geo;
  }) as [BufferGeometry | null, BufferGeometry | null];
}
/** A grid the shadows' copies are snapped to: a fan's shadow is a few pixels of the shadow map, and smaller than this
 *  shows nothing in it. */
const SNAP = 0.04;
/** `g` (unindexed) with a plainer copy of itself after its own triangles, drawn only in the shadow pass (as kit.ts' baked
 *  meshes are): its corners snapped to a 4 cm grid, and the triangles that fold away to nothing left out (the eyes,
 *  the buttons, the round of a sleeve's ends). */
function withShadow(geometry2: BufferGeometry) {
  const pos = geometry2.attributes.position, col = geometry2.attributes.color, nor = geometry2.attributes.normal, count2 = pos.count;
  const snap = (value: number) => Math.round(value / SNAP) * SNAP;
  const point: number[] = [];
  for (let time = 0; time < count2; time += 3) {
    const value = [0, 1, 2].map(i => [snap(pos.getX(time + i)), snap(pos.getY(time + i)), snap(pos.getZ(time + i))]);
    const same = (first2: number[], second: number[]) => first2[0] === second[0] && first2[1] === second[1] && first2[2] === second[2];
    if (same(value[0], value[1]) || same(value[1], value[2]) || same(value[0], value[2])) continue;
    point.push(...value[0], ...value[1], ...value[2]);
  }
  const model = point.length / 3, out = new BufferGeometry();
  const all = (first2: { array: ArrayLike<number> }, extra: number[]) => { const values2 = new Float32Array(count2 * 3 + model * 3); values2.set(first2.array as Float32Array); values2.set(extra, count2 * 3); return values2; };
  out.setAttribute('position', new Float32BufferAttribute(all(pos, point), 3));
  out.setAttribute('color', new Float32BufferAttribute(all(col, new Array<number>(model * 3).fill(0)), 3));
  out.setAttribute('normal', new Float32BufferAttribute(all(nor, new Array<number>(model * 3).fill(0)), 3));
  out.setDrawRange(0, count2);
  geometry2.dispose();
  return out;
}
/** The fans' own copies of `painted`, one for those whose shirts are coloured each and one for the rest: three.js keys a
 *  material's shader on whether what it draws is instanced (and coloured each), so sharing `painted` with the cellar's
 *  plain meshes had it look the shader up again at every switch, dozens of times a frame. Made the first time the
 *  fans are, on dice of their own (off the luck, and off the scenery's dice). */
let fanPaint: { plain: MeshLambertMaterial; shirts: MeshLambertMaterial } | null = null;
function makeLooks() {
  fanPaint ??= quietly(() => ({ plain: painted.clone(), shirts: painted.clone() }), dice(0xFA45));
  looks = Array.from({ length: LOOKS }, (_, factor) => {
    const person = crowdModel(crowdStyle(100_000 + factor), factor % 2 ? 'hooligan' : 'yakuza'), second = person.baked();
    const halves = (geometry2: BufferGeometry) => split(geometry2).map((x, i) => [x, i === 0] as const).filter((x): x is [BufferGeometry, boolean] => !!x[0]);
    const pieces = (geos: BufferGeometry[], per: number) => geos.flatMap(geometry2 => halves(geometry2).map(height2 => [...height2, !second.body.includes(geometry2) || geometry2 === second.casts] as const)).map(([geometry2, shirt, casts]) => {
      const im = new InstancedMesh(casts ? withShadow(geometry2) : geometry2, shirt ? fanPaint!.shirts : fanPaint!.plain, PER * per);
      // (on Low, none of them casts a shadow: hundreds of fans drawn again, for a few pixels each)
      im.count = 0; im.castShadow = casts && shadows && isHigh(); im.receiveShadow = false; im.frustumCulled = false;
      im.userData.casts = casts;
      im.userData.below = true; // (only ever in the cellar: hidden while the player's upstairs, levelCull.ts)
      if (casts) {
        const own = im.geometry.drawRange.count;
        im.userData.shadowFrom = own; // (where its shadow's copy starts, as kit.ts has it)
        im.onBeforeShadow = () => im.geometry.setDrawRange(own, Infinity);
        im.onAfterShadow = () => im.geometry.setDrawRange(0, own);
      }
      if (shirt) im.setColorAt(0, OURS);
      scene.add(im);
      return { im, shirt };
    });
    return {
      parts: { body: pieces(second.body, 1), arm: pieces([second.arm], 2), leg: pieces([second.leg], 2) },
      armAt: person.arms.map(group => group.position.clone()), legAt: person.legs.map(group => group.position.clone()), height: person.style.height,
    };
  });
}
// the graphics changing (High or Low): the looks are made again, in the new detail, the next time the swarm's drawn.
// (Low and Potato look the same: nothing to make again between them.)
let madeHigh = isHigh();
onQuality(() => {
  if (isHigh() === madeHigh) return;
  madeHigh = isHigh();
  for (const im of allMeshes()) { scene.remove(im); im.geometry.dispose(); im.dispose(); }
  looks = null;
});


// ---------- where they stand ----------
/** How far from the soup square's counters the crowd stands round it: no nearer than a step back from where they buy
 *  (BAR_SPOTS), and on its north side, off the floor along the south wall (FLOOR), no further out than a couple of rows. */
const CROWD = { r0: 0.85, r1: 1.45 };
/** The closest the waiting crowd stands, and the fans sit on the floor round the ring (the benches' own spacing): any
 *  closer and they stand in each other. */
const STAND_GAP = 0.55, SEAT_GAP = 0.6;
/** Spots on the floor for up to `n` fans, packed to fit but never closer than STAND_GAP (so there may be fewer), nearest
 *  the square first: round it, then out across the floor. */
const spotCache = new Map<string, { x: number; z: number }[]>();
function spots(count2: number) {
  const size = count2 <= 60 ? 60 : count2 <= 150 ? 150 : MAX_FANS;
  const key = `${size}|${+lineRamp.up}`;
  let out = spotCache.get(key);
  if (out) return out;
  // (none in the square, or anything else's footprint, or on the gong's pad: the player rings it from there)
  const { boxes } = navMap(), z0 = Math.min(FLOOR.z0, BAR.z0 - CROWD.r1), width2 = FLOOR.x1 - FLOOR.x0, height2 = FLOOR.z1 - z0;
  const fits = (point: XZ) => {
    const distance = fromBar(point);
    return !inBox(point, boxes, 0.15) && distance > CROWD.r0 && (point.z >= FLOOR.z0 || distance < CROWD.r1)
      && Math.hypot(point.x - GONG_PAD.x, point.z - GONG_PAD.z) > GONG_PAD.r + 0.2;
  };
  // (packed a little closer each time until they all fit: the square takes a bite out of the floor)
  for (let gap = Math.max(STAND_GAP, Math.min(0.9, Math.sqrt(width2 * height2 / size / 0.87) * 0.95)); ; gap *= 0.97) {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    out = [];
    for (let row = 0, z = z0 + gap / 2; z <= FLOOR.z1; row++, z += gap * 0.87) {
      for (let x = FLOOR.x0 + gap / 2 + (row % 2 ? gap / 2 : 0); x <= FLOOR.x1; x += gap) {
        const other = { x: x + (rnd() - 0.5) * gap * 0.3, z: z + (rnd() - 0.5) * gap * 0.3 };
        if (fits(other)) out.push(other);
      }
    }
    if (out.length >= size || gap * 0.97 < STAND_GAP) break;
  }
  out.sort((first2, second) => fromBar(first2) - fromBar(second));
  spotCache.set(key, out);
  return out;
}

// ---------- the way round the arena ----------
// A small map of the way round the arena's furniture: the corners of everything in it (the ring, the stands, the square,
// the gong, the cashier's window, ...), a little out from them, and which of them can see which. A fan's way from where
// they are to where they're going is the shortest along it. Remade when the furniture changes (a new tier).
type Box = [number, number, number, number];
const OUT = 0.4, CLEAR = 0.3, NEAR = 0.05;
let nav: { key: string; boxes: Box[]; nodes: XZ[]; sees: boolean[][] } | null = null;
const venueKey = () => `${+parts.bleachers.visible}${+parts.tier.visible}${+parts.vip.visible}${+parts.drums.visible}${+lineRamp.up}`;
const inArena = (point: XZ) => point.x > ARENA.x0 + 0.2 && point.x < ARENA.x1 - 0.2 && point.z > ARENA.z0 + 0.2 && point.z < ARENA.z1 - 0.2;
function inBox(point: XZ, boxes: Box[], model: number) {
  return boxes.some(([cx, cz, hx, hz]) => Math.abs(point.x - cx) < hx + model && Math.abs(point.z - cz) < hz + model);
}
/** Whether the straight way from p to q passes clear of every box, `m` out from it (Liang–Barsky clipping). */
function clear({ point, point2, boxes, model = CLEAR }: { point: XZ; point2: XZ; boxes: Box[]; model?: number }) {
  return !boxes.some(([cx, cz, hx, hz]) => {
    const x0 = cx - hx - model, x1 = cx + hx + model, z0 = cz - hz - model, z1 = cz + hz + model;
    let t0 = 0, t1 = 1;
    const dx = point2.x - point.x, dz = point2.z - point.z;
    for (const [pp, qq] of [[-dx, point.x - x0], [dx, x1 - point.x], [-dz, point.z - z0], [dz, z1 - point.z]]) {
      if (pp === 0) { if (qq <= 0) return false; continue; }
      const radius = qq / pp;
      if (pp < 0) { if (radius > t1) return false; if (radius > t0) t0 = radius; } else { if (radius < t0) return false; if (radius < t1) t1 = radius; }
    }
    return t0 < t1;
  });
}
function navMap() {
  const key = venueKey();
  if (nav?.key === key) return nav;
  // (only what's in the arena: the furniture of the other rooms is behind its walls)
  // (the soup square's counters among them: its inside, the player's, is closed in by them and the wall)
  const boxes = cellarBoxes().filter(([cx, cz, hx, hz]) => cx + hx > ARENA.x0 && cx - hx < ARENA.x1 && cz + hz > ARENA.z0 && cz - hz < ARENA.z1) as Box[];
  const nodes: XZ[] = [];
  for (const [cx, cz, hx, hz] of boxes) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const other = { x: cx + sx * (hx + OUT), z: cz + sz * (hz + OUT) };
      if (inArena(other) && !inBox(other, boxes, CLEAR)) nodes.push(other);
    }
  }
  const sees = nodes.map(point => nodes.map(second => point !== second && clear({ point, point2: second, boxes })));
  nav = { key, boxes, nodes, sees };
  return nav;
}
/** The way from `a` to `b` round the furniture: the corners to pass, and `b`. */
function wayAround({ point, second, first = true }: { point: XZ; second: XZ; first?: boolean }): XZ[] {
  const { boxes, nodes, sees } = navMap();
  // (caught in something's footprint: out of it first, the shortest way)
  if (first && inBox(point, boxes, NEAR)) {
    const out = { ...point };
    for (const [cx, cz, hx, hz] of boxes) pushOutOfBox({ point: out, cx, cz, hx: hx + NEAR * 2, hz: hz + NEAR * 2 });
    return [out, ...wayAround({ point: out, second, first: false })];
  }
  if (clear({ point, point2: second, boxes })) return [second];
  const count2 = nodes.length, dist = new Array<number>(count2).fill(Infinity), prev = new Array<number>(count2).fill(-1), done = new Array<boolean>(count2).fill(false);
  // (the first and last legs can run closer to things: a fan may be standing nearer one than the map's corners are)
  for (let i = 0; i < count2; i++) if (clear({ point, point2: nodes[i], boxes, model: NEAR })) dist[i] = Math.hypot(nodes[i].x - point.x, nodes[i].z - point.z);
  let best = -1, bestD = Infinity;
  for (;;) {
    let progress = -1;
    for (let i = 0; i < count2; i++) if (!done[i] && dist[i] < Infinity && (progress < 0 || dist[i] < dist[progress])) progress = i;
    if (progress < 0 || dist[progress] >= bestD) break;
    done[progress] = true;
    if (clear({ point: nodes[progress], point2: second, boxes, model: NEAR })) { const distance = dist[progress] + Math.hypot(second.x - nodes[progress].x, second.z - nodes[progress].z); if (distance < bestD) { bestD = distance; best = progress; } }
    for (let index2 = 0; index2 < count2; index2++) {
      if (done[index2] || !sees[progress][index2]) continue;
      const distance2 = dist[progress] + Math.hypot(nodes[index2].x - nodes[progress].x, nodes[index2].z - nodes[progress].z);
      if (distance2 < dist[index2]) { dist[index2] = distance2; prev[index2] = progress; }
    }
  }
  if (best < 0) return [second];
  const way: XZ[] = [second];
  for (let index3 = best; index3 >= 0; index3 = prev[index3]) way.unshift(nodes[index3]);
  return way;
}

// ---------- where they sit ----------
/** A seat: where they sit (y up from the floor: a bench's plank), which way they face, and where they step up to it
 *  from (a bench's is in front of the stand, on the floor). */
interface Seat { x: number; z: number; y: number; face: number; from: XZ }
/** Seats for `n` fans (or as many as there's room for): the built benches, then as much of the floor round the ring as
 *  it takes (wherever isn't furniture, the floor round the bar or a pad, packed to fit but never closer than SEAT_GAP,
 *  the nearest the ring). In the order the champion's
 *  fans take them from the front, and his opponent's from the back: the benches east of the ring, the floor (east to
 *  west), then the benches west of the ring, so each side fills its own benches first. */
const seatCache = new Map<string, Seat[]>();
function seatsFor(count2: number) {
  const key = `${count2}|${venueKey()}`;
  let out = seatCache.get(key);
  if (out) return out;
  const { boxes } = navMap(), pads = [BAR_PAD, GONG_PAD, WATCH];
  const facing = (x: number, z: number) => Math.atan2(RING.x - x, RING.z - z);
  const benches: Seat[] = places.filter(placeBuilt).map(pl => {
    // step out from the stand, the way the seat faces, to the floor in front of it (or from behind a chair by the ring)
    const step = (dir: number) => {
      const at = { x: pl.pos.x, z: pl.pos.z };
      for (let index2 = 0; index2 < 40 && inBox(at, boxes, CLEAR); index2++) { at.x += Math.sin(pl.h) * 0.1 * dir; at.z += Math.cos(pl.h) * 0.1 * dir; }
      return at;
    };
    const ahead = step(1), from = inBox(ahead, boxes, CLEAR) || !inArena(ahead) ? step(-1) : ahead;
    return { x: pl.pos.x, z: pl.pos.z, y: pl.pos.y - CY, face: pl.h, from };
  });
  const free = (x: number, z: number) => !inBox({ x, z }, boxes, CLEAR + 0.05)
    && !(x > FLOOR.x0 - 0.3 && x < FLOOR.x1 + 0.3 && z > FLOOR.z0 - 0.3) && fromBar({ x, z }) > CROWD.r1 + 0.45
    && !pads.some(pad => Math.hypot(x - pad.x, z - pad.z) < pad.r + 0.35);
  let floor: Seat[] = [];
  const want = count2 - benches.length;
  for (let gap = 0.9; want > 0 && gap >= SEAT_GAP - 1e-9; gap -= 0.05) {
    floor = [];
    for (let row = 0, z = ARENA.z0 + 0.5; z <= ARENA.z1 - 0.5; row++, z += gap * 0.87) {
      for (let x = ARENA.x0 + 0.5 + (row % 2 ? gap / 2 : 0); x <= ARENA.x1 - 0.5; x += gap) {
        if (free(x, z)) floor.push({ x, z, y: 0, face: facing(x, z), from: { x, z } });
      }
    }
    if (floor.length >= want) break;
  }
  floor.sort((seat2, second) => Math.hypot(seat2.x - RING.x, seat2.z - RING.z) - Math.hypot(second.x - RING.x, second.z - RING.z));
  const east = (seat2: Seat, second: Seat) => second.x - seat2.x;
  const chosen = floor.slice(0, Math.max(0, count2 - benches.length)).sort(east);
  out = [...benches.filter(second => second.x >= RING.x).sort(east), ...chosen, ...benches.filter(second => second.x < RING.x).sort(east)];
  if (!out.length) out.push({ x: RING.x, z: RING.z + 5, y: 0, face: Math.PI, from: { x: RING.x, z: RING.z + 5 } });
  seatCache.set(key, out);
  return out;
}

/** How many fans the arena seats, benches and floor: a bigger crowd is drawn with fewer figures, each for a few. */
const room = () => seatsFor(MAX_FANS).length;

// ---------- who's out there ----------
/** A fan: where they are (and how high: up on a bench), where they're going (a seat, or a spot on the floor, or the way
 *  out) and the way there, their shirt, a delay before they set off, and what makes them themselves: their pace, their
 *  bounce, when they look about and cheer. */
interface Fan {
  x: number; z: number; y: number; h: number; way: XZ[]; seat: Seat | null; spot: XZ; routed: boolean; out: boolean;
  c: Color; t: number; key: number; speed: number; beat: number; ph: number; react: number;
  /** Fed and not at the bar yet: the spot at it where they get their bowl, on the way to their seat (they turn your
   *  colour there). And when a fan still queuing is due at the bar (the fight's clock), to hurry if they'd be late. */
  via: XZ | null; due: number;
  /** Their look, how far through a stride they are, and how far they're sat down (0 standing, 1 sitting). */
  look: number; step: number; sit: number;
}
/** The fans out now, by who they are: a local bout's (its number and the order they came in) or a boss's crowd's. */
const fans = new Map<number, Fan>();
const PALETTE = PARKAS.map(color2 => new Color(color2));
/** How many figures a crowd of `n` is drawn with: one each, or one for every two past what the arena holds. */
export const figures = (count2: number) => (count2 > MAX_FANS ? Math.ceil(count2 / 2) : count2);
/** A fan's own numbers, fixed by who they are (no Math.random: that's the game's). */
const hash = (factor: number, i: number) => { const sine = Math.sin(factor * 12.9898 + i * 78.233) * 43758.5453; return sine - Math.floor(sine); };
/** The tunnel a fan comes in by and goes home by (cellarPlan.ts). */
const tunnelOf = (factor: number) => TUNNELS[Math.floor(hash(factor, 10) * TUNNELS.length)];
/** Who should be out, where, and in what colour: in the preparation, the ones who've eaten go and sit on the
 *  champion's side and the rest wait round the bar; once the fans sit down, a boss's sit on the other side, and a
 *  local's hungry ones go home. */
function sync() {
  const right = currentFight().rush, bout2 = currentFight().bout, prep = bout2.phase === 'prep';
  const want = new Map<number, { c: Color; seat: Seat | null; spot: XZ; due: number }>();
  // (`at` is their place on the floor: a local's queue moves up as the ones ahead are served, a boss's crowd stays put)
  // (the seats and spots for a crowd of `n`, looked up once for them all: each lookup builds its key)
  let seats: Seat[] = [], floor: XZ[] = [];
  const crowdOf = (count2: number) => { seats = seatsFor(count2); floor = spots(count2); };
  const place = ({ key, index: i, mine, theirsAt, color: color2, at = theirsAt, due = -1 }: { key: number; index: number; mine: boolean; theirsAt: number; color: Color; at?: number; due?: number }) => {
    let seat: Seat | null;
    if (right) {
      // (a boss's crowd: each fan has a seat of their own, the champion's from the front and his from the back; in the
      // preparation the ones still his wait on the floor round the bar, and when that's full, sit early in theirs)
      seat = !mine && prep && at < floor.length ? null : seats[Math.min(i, seats.length - 1)];
    } else seat = mine ? seats[Math.min(i, seats.length - 1)] : prep ? null : seats[Math.max(0, seats.length - 1 - theirsAt)];
    want.set(key, { c: color2, seat, spot: seat ?? floor[Math.min(at, floor.length - 1)], due });
  };
  if (right) {
    const count2 = Math.min(figures(right.n), room()), ours = Math.min(count2, Math.round(right.turned * count2 / right.n));
    if (count2 > 0) crowdOf(count2);
    for (let i = 0; i < count2; i++) place({ key: -1 - (bout2.n * 10000 + i), index: i, mine: i < ours, theirsAt: i - ours, color: i < ours ? OURS : BOSS_COLOR, at: i });
  } else {
    const count3 = Math.max(bout2.crowd, bout2.came), out = prep ? bout2.came : bout2.fed;
    if (out > 0) crowdOf(count3);
    for (let i = 0; i < out; i++) {
      const mine = i < bout2.fed;
      const due = mine ? -1 : (currentFight().queue[i - bout2.fed] ?? -1) + REACH;
      place({ key: bout2.n * 10000 + i, index: i, mine, theirsAt: i - bout2.fed, color: mine ? OURS : PALETTE[(i * 7) % PALETTE.length], at: i - bout2.fed, due });
    }
  }
  // the last bout's fans go home
  for (const [factor, fan2] of fans) {
    if (want.has(factor)) continue;
    // (at a walk: no longer due anywhere, so nothing hurries them)
    if (!fan2.out) { fan2.out = true; fan2.due = -1; fan2.via = null; go({ fan2, seat: null, spot: tunnelOf(factor).deep, delay: hash(factor, 1) * 1.2 }); }
    else if (fan2.routed && !fan2.way.length) fans.delete(factor);
  }
  for (const [factor2, width2] of want) {
    let fan3 = fans.get(factor2);
    if (!fan3) {
      fan3 = {
        ...from(factor2), y: 0, way: [], seat: null, spot: tunnelOf(factor2).deep, routed: true, out: false, c: width2.c, t: 0, key: factor2, via: null, due: -1,
        speed: 0.8 + hash(factor2, 3) * 0.45, beat: 6 + hash(factor2, 4) * 5, ph: hash(factor2, 5) * 6.28, react: hash(factor2, 6) * 0.6,
        look: Math.floor(hash(factor2, 9) * LOOKS), step: 0, sit: 0,
      };
      fans.set(factor2, fan3);
      go({ fan2: fan3, seat: width2.seat, spot: width2.spot, delay: right ? (Math.abs(factor2) % 60) * 0.03 + hash(factor2, 7) * 0.4 : hash(factor2, 7) * 0.3 });
    }
    fan3.due = width2.due;
    // (fed while the bar's open: up to a spot at it for their bowl, still in their own colour; then to their seat)
    const served = width2.c === OURS && fan3.c !== OURS;
    if (served && prep && !fan3.via) fan3.via = spotAtBar(fan3);
    if (!served || !prep) { fan3.c = width2.c; fan3.via = null; }
    if (width2.seat !== fan3.seat || width2.spot !== fan3.spot) go({ fan2: fan3, seat: width2.seat, spot: width2.spot, delay: width2.seat && !fan3.seat ? hash(factor2, 8) * 0.5 : 0 });
  }
}
/** Where round the bar a fan just served steps up for their bowl: the spot they make for (each fan has their own), or
 *  if someone's already heading there, the next free one round from it (with more served at once than there are spots,
 *  the next of those the fewest are heading for). So they come up to it from all round, not all at the one nearest the
 *  front of the crowd. */
function spotAtBar(fan2: Fan) {
  const busy = new Map<XZ, number>(), count2 = BAR_SPOTS.length, first = Math.floor(hash(fan2.key, 14) * count2);
  for (const fan3 of fans.values()) if (fan3.via) busy.set(fan3.via, (busy.get(fan3.via) ?? 0) + 1);
  let best = BAR_SPOTS[first];
  for (let j = 1; j < count2; j++) {
    const point = BAR_SPOTS[(first + j) % count2];
    if ((busy.get(point) ?? 0) < (busy.get(best) ?? 0)) best = point;
  }
  return best;
}
/** Where a fan turns up: deep in their tunnel, out of sight, a little to one side or the other, facing the way in. */
function from(factor: number) {
  const time = tunnelOf(factor), across = (hash(factor, 2) - 0.5) * 0.8, back = hash(factor, 11) * 1.2;
  return time.side === 'w'
    ? { x: time.deep.x - back, z: time.deep.z + across, h: Math.PI / 2 }
    : { x: time.deep.x + across, z: time.deep.z - back, h: 0 };
}
/** Sends a fan off to a seat (or a spot on the floor), after `delay` seconds; the way's worked out when they set off. */
function go({ fan2, seat, spot, delay }: { fan2: Fan; seat: Seat | null; spot: XZ; delay: number }) {
  fan2.seat = seat; fan2.spot = spot; fan2.routed = false; fan2.way = [];
  fan2.t = Math.min(fan2.t, -delay);
}
/** How far a fan has still to go after the next corner. */
function wayLeft(fan2: Fan) {
  let count2 = 0;
  for (let i = 1; i < fan2.way.length; i++) count2 += Math.hypot(fan2.way[i].x - fan2.way[i - 1].x, fan2.way[i].z - fan2.way[i - 1].z);
  return count2;
}
/** Works out a fan's way: down off their bench if they're up on one, round the furniture, and up onto their seat. */
function route(fan2: Fan) {
  const start = { x: fan2.x, z: fan2.z }, way: XZ[] = [];
  // (up on a bench, they first step down in front of it)
  if (fan2.y > 0.05) { const { boxes } = navMap(), distance = { ...start }; for (let index2 = 0; index2 < 40 && inBox(distance, boxes, CLEAR); index2++) distance.z += distance.z < RING.z ? 0.1 : -0.1; way.push(distance); start.x = distance.x; start.z = distance.z; }
  // (in their tunnel, they come out through its doorway first; going home, they go in through it)
  // (spreading out a little either side of it, so they don't all file through one spot)
  const time = tunnelOf(fan2.key), to = fan2.seat ? fan2.seat.from : fan2.spot, across = (hash(fan2.key, 12) - 0.5) * 0.9, inward = hash(fan2.key, 13) * 0.8;
  const mouth = time.side === 'w' ? { x: time.mouth.x + inward, z: time.mouth.z + across } : { x: time.mouth.x + across, z: time.mouth.z + inward };
  if (!inArena(start)) { way.push(mouth); start.x = mouth.x; start.z = mouth.z; }
  if (fan2.via) { way.push(...wayAround({ point: start, second: fan2.via })); start.x = fan2.via.x; start.z = fan2.via.z; }
  if (inArena(to)) way.push(...wayAround({ point: start, second: to }));
  else way.push(...wayAround({ point: start, second: mouth }), { ...to });
  if (fan2.seat && (fan2.seat.from.x !== fan2.seat.x || fan2.seat.from.z !== fan2.seat.z)) way.push({ x: fan2.seat.x, z: fan2.seat.z });
  fan2.way = way; fan2.routed = true;
}

// ---------- every frame ----------
const m4 = new Matrix4(), limb = new Matrix4(), out = new Matrix4(), rotation = new Quaternion(), pos = new Vector3(), scl = new Vector3(), up = new Vector3(0, 1, 0);
/** Ways worked out a frame at most, so a boss's whole crowd setting off at once doesn't stall one. */
const ROUTES_A_FRAME = 200;
/** Frame times while the swarm's big, to see whether it should drop its shadows. */
let slow = 0, shadows = true;
/** How far a seated fan's legs come up in front of them, as a diner's do (ads.ts), and how fast they sit and stand. */
const SIT_LEGS = -1.45, SIT_RATE = 5;
/** How fast fans walk home (before the bar's open, they walk in at the same pace), and the fastest a local fan late
 *  for the bar runs (metres a second): one due there sooner than that gets there late, served on the way. */
const HOME_PACE = 2.6, RUN = 6;
/** Where the fans who got their bowl this frame were when they did (for tests). */
const turned: (XZ & { key: number })[] = [];
export const turnedAt = () => turned;
/** Where fan `key` is now, if they're out. */
export const fanAt = (key: number): XZ | undefined => fans.get(key);
/** How many fans are on their way to the bar for a bowl they've bought. */
export const heading = () => { let count2 = 0; for (const fan2 of fans.values()) if (fan2.via && !fan2.out) count2++; return count2; };
/** A scene's own shot (southDoor.ts): the fans standing where it's filmed kept out of it (they're still there, just not
 *  drawn), and the crowd's shouting hushed, while it plays. */
export const shot = { hide: null as ((x: number, z: number) => boolean) | null, quiet: false };

export function updSwarm(dt: number) {
  turned.length = 0;
  sync();
  const on = level.down;
  if (on && fans.size && !looks) makeLooks();
  const right = currentFight().rush, bout2 = currentFight().bout, counts = Array<number>(LOOKS).fill(0);
  // (a boss's crowd floods in, and everyone hurries to their seats when the bout's about to start)
  const pace = bout2.phase === 'sit' ? 5 : right || bout2.phase !== 'prep' ? 4.2 : 2.6;
  // who's on their feet: everyone for the charge, then the side that's ahead the most (and the winners after)
  const charge = bout2.phase === 'fight' && bout2.t < 1.6, ahead = bout2.phase === 'fight' ? bout2.tug >= 0 : bout2.win;
  let routes = 0;
  for (const fan2 of fans.values()) {
    fan2.t += dt;
    if (fan2.t > 0 && !fan2.routed && routes < ROUTES_A_FRAME) { route(fan2); routes++; }
    let moving = false;
    if (fan2.t > 0 && fan2.way.length) {
      const point = fan2.way[0], dx = point.x - fan2.x, dz = point.z - fan2.z, distance = Math.hypot(dx, dz);
      // (going home, they walk: nobody's due anywhere. A boss's crowd is all round the bar by the time his bell starts:
      // anyone running late hurries)
      let value = (fan2.out ? HOME_PACE : pace) * fan2.speed * dt;
      if (fan2.out) { /* (at a walk) */ } else if (right && right.walk > 0 && !fan2.seat) value = Math.max(value, (distance + wayLeft(fan2)) / Math.max(dt, right.walk) * dt);
      // (and so does a local fan who'd get to the bar after they're due at it, or one with their bowl waiting: at a run,
      // never faster, however late)
      else if (!right && !fan2.seat && fan2.due > 0) value = Math.max(value, Math.min(RUN * dt, (distance + wayLeft(fan2)) / Math.max(dt, fan2.due - currentFight().t) * dt));
      else if (fan2.via) value = Math.max(value, 3.2 * fan2.speed * dt);
      // (the last step onto a bench climbs it)
      const last = fan2.way.length === 1, ty = last && fan2.seat ? fan2.seat.y : 0;
      if (distance > 1e-6) fan2.h = Math.atan2(dx, dz);
      if (distance <= value) {
        fan2.x = point.x; fan2.z = point.z; fan2.y = ty; fan2.way.shift();
        // (at the bar: they've got their bowl, and they're yours)
        if (fan2.via && point.x === fan2.via.x && point.z === fan2.via.z) { fan2.via = null; fan2.c = OURS; turned.push({ x: fan2.x, z: fan2.z, key: fan2.key }); }
      } else {
        fan2.x += dx / distance * value; fan2.z += dz / distance * value; fan2.y += (ty - fan2.y) * Math.min(1, value / distance);
      }
      moving = true;
      // (a stride the length a walker's is, whatever their pace)
      fan2.step += value * 11 / 1.5;
    } else fan2.step = 0;
    const sat = !moving && fan2.routed && !!fan2.seat && !fan2.out;
    const mine = fan2.c === OURS, onFeet = sat && (bout2.phase === 'fight' || bout2.phase === 'pay') && (
      (charge && bout2.t > fan2.react) || Math.sin(currentFight().t * (0.7 + fan2.beat * 0.05) + fan2.ph * 5) > (mine === ahead ? -0.3 : 0.75));
    const cheer = onFeet && Math.sin(currentFight().t * fan2.beat * 0.35 + fan2.ph) > -0.6;
    fan2.sit += Math.sign((sat && !onFeet ? 1 : 0) - fan2.sit) * Math.min(Math.abs((sat && !onFeet ? 1 : 0) - fan2.sit), dt * SIT_RATE);
    // how they hold themselves: walking's bob, the queue's shuffle and looking about, sitting still, jumping up
    let bounce = 0, turn: number;
    if (moving) { bounce = Math.abs(Math.sin(fan2.step)) * 0.04; turn = fan2.h; }
    else if (fan2.seat && sat) {
      bounce = onFeet ? Math.abs(Math.sin(currentFight().t * fan2.beat + fan2.ph)) * 0.14 : 0;
      turn = fan2.seat.face + Math.sin(currentFight().t * 0.5 + fan2.ph * 3) * 0.3 * Math.max(0, Math.sin(currentFight().t * 0.21 + fan2.ph));
    } else {
      const look = Math.sin(currentFight().t * 0.4 * fan2.speed + fan2.ph * 2);
      bounce = right ? Math.abs(Math.sin(currentFight().t * fan2.beat * 0.8 + fan2.ph)) * 0.07 : Math.max(0, Math.sin(currentFight().t * 1.3 + fan2.ph)) * 0.03;
      // (towards the nearest of the square's counters)
      const at = nearBar(fan2);
      turn = Math.atan2(at.x - fan2.x, at.z - fan2.z) + (look > 0.6 ? (look - 0.6) * 2.2 : 0) * (fan2.ph > 3.14 ? 1 : -1);
    }
    if (!looks || shot.hide?.(fan2.x, fan2.z)) continue;
    const arms = cheer || (!fan2.seat && right && Math.sin(currentFight().t * 0.8 + fan2.ph * 4) > 0.3);
    // a look with room for them (a crowd's looks are uneven, so one can fill up)
    let look2 = fan2.look;
    for (let index2 = 0; index2 < LOOKS && counts[look2] >= PER; index2++) look2 = (look2 + 1) % LOOKS;
    if (counts[look2] >= PER) continue;
    const look3 = looks[look2], j = counts[look2]++, height2 = look3.height;
    // (sat down, the hips come down onto the seat)
    pos.set(fan2.x, CY + fan2.y + bounce - 0.3 * height2 * fan2.sit + 0.02 * fan2.sit, fan2.z);
    rotation.setFromAxisAngle(up, turn);
    m4.compose(pos, rotation, scl.setScalar(height2));
    for (const piece of look3.parts.body) { piece.im.setMatrixAt(j, m4); if (piece.shirt) piece.im.setColorAt(j, fan2.c); }
    const swing = Math.sin(fan2.step);
    for (let side = 0; side < 2; side++) {
      const scale2 = side ? 1 : -1;
      // arms: swinging with the stride, up in the air cheering (waving), or on the knees sat down
      const first2 = arms ? -2.7 + Math.sin(currentFight().t * fan2.beat * 0.9 + fan2.ph + side * 1.3) * 0.25 : moving ? -scale2 * swing * 0.5 : -0.35 * fan2.sit;
      out.multiplyMatrices(m4, limb.makeRotationX(first2).setPosition(look3.armAt[side]));
      for (const piece2 of look3.parts.arm) { piece2.im.setMatrixAt(j * 2 + side, out); if (piece2.shirt) piece2.im.setColorAt(j * 2 + side, fan2.c); }
      const left = moving ? scale2 * swing * 0.7 : SIT_LEGS * fan2.sit;
      out.multiplyMatrices(m4, limb.makeRotationX(left).setPosition(look3.legAt[side]));
      for (const piece3 of look3.parts.leg) { piece3.im.setMatrixAt(j * 2 + side, out); if (piece3.shirt) piece3.im.setColorAt(j * 2 + side, fan2.c); }
    }
  }
  looks?.forEach((look4, index3) => {
    for (const [part, count2] of [['body', 1], ['arm', 2], ['leg', 2]] as const) {
      for (const piece4 of look4.parts[part]) {
        piece4.im.count = on ? counts[index3] * count2 : 0;
        piece4.im.instanceMatrix.needsUpdate = true;
        if (piece4.im.instanceColor) piece4.im.instanceColor.needsUpdate = true;
      }
    }
  });
  talk(dt);
  // the shadow fallback: a big swarm on a slow device stops casting shadows (and casts them again once it's gone)
  if (fans.size > 150 && on) {
    slow = dt > 1 / 45 ? slow + dt : Math.max(0, slow - dt * 0.5);
    if (slow > 2 && shadows) setShadows(false);
  } else if (!fans.size && !shadows) { slow = 0; setShadows(true); }
}
function setShadows(on: boolean) {
  shadows = on;
  allMeshes().forEach(im => { im.castShadow = on && !!im.userData.casts && isHigh(); });
}
// ---------- what they say ----------
// Now and then someone in the crowd shouts something, in a speech bubble over their head that goes where they go: the
// crowd at an empty bar wants its chanko, the ones who've eaten are happy with it, a boss's crowd talks him up, both
// sides shout through the fight, and the hungry grumble on their way out.
const LINES: Record<string, string[]> = {
  hungry: ["Where's the chanko??", 'Oi! Soup!', "I'm starving here!", 'Hurry up, chef!', 'Chanko! Chanko!', 'Is this a soup bar or what?'],
  queue: ['Smells good...', "What's in the pot?", 'Two bowls, quick!', 'Move up!', 'Chanko time!'],
  fed: ["Now THAT's chanko!", 'Mm, the good stuff', `${CHAMP}! ${CHAMP}!`, 'Worth the wait'],
  turned: ['Free soup? I switch sides!', `Forget {boss}, I'm with ${CHAMP}`, 'This chanko slaps'],
  boss: ['{boss} will flatten him!', '{boss}! {boss}!', "Your guy's a pushover", 'Bet it all on {boss}'],
  sit: ['Here we go!', "My money's on the big guy", 'Sit down in front!'],
  ours: ['Push him out!', `${CHAMP.toUpperCase()}!`, 'Get him!', 'Throw him!'],
  theirs: ['{boss}!!', 'Come on, {boss}!', 'Crush him!'],
  won: ['Told ya!', 'What a fight!', `${CHAMP}! ${CHAMP}!`],
  lost: ['Rigged!', 'Ugh, my money...', 'Next time...'],
  leaving: ['No chanko, no show', "I'm off", 'Waste of a night'],
};
/** What a fan would say now, by where they are and whose side they're on. */
function lineFor(fan2: Fan): string {
  const right = currentFight().rush, bout2 = currentFight().bout, mine = fan2.c === OURS;
  if (fan2.out) return bout2.phase === 'sit' ? 'leaving' : 'won';
  if (bout2.phase === 'prep') {
    if (fan2.seat && !fan2.via && mine) return right ? 'turned' : 'fed';
    if (right && right.walk > 0) return 'boss';
    return !currentFight().stall.length ? 'hungry' : right && rnd() < 0.4 ? 'boss' : 'queue';
  }
  if (bout2.phase === 'sit') return 'sit';
  if (bout2.phase === 'fight') return mine ? 'ours' : 'theirs';
  return mine === bout2.win ? 'won' : 'lost';
}
/** The crowd's own dice (Math.random is the game's luck). */
let talkSeed = 11;
const rnd = () => (talkSeed = (talkSeed * 16807) % 2147483647) / 2147483647;
interface Speech { s: Sprite; c: HTMLCanvasElement; tex: CanvasTexture; fan: Fan | null; t: number; text: string }
/** A few bubbles, handed out in turn, each with its own canvas. */
const speech: Speech[] = Array.from({ length: 4 }, () => {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 160;
  const tex = new CanvasTexture(canvas);
  const sprite = new Sprite(new SpriteMaterial({ map: tex, depthTest: false }));
  sprite.renderOrder = 5; sprite.visible = false;
  scene.add(sprite);
  return { s: sprite, c: canvas, tex, fan: null, t: 0, text: '' };
});
/** Seconds a bubble stays up, and until the next one. */
const SAY_FOR = 2.4;
/** The least a bubble's ever drawn on screen, in CSS px high: its words no smaller than any other bubble's (speech.ts),
 *  44 px of its 160. */
const LEAST_PX = LEAST_WORDS * 160 / 44;
const bubbleAt = new Vector3(), ahead = new Vector3();
/** Whether a fan's in the view: only one you can see says anything (their bubble's drawn over everything, walls too). */
const inView = (fan2: Fan) => {
  bubbleAt.set(fan2.x, CY + fan2.y + 1.3 - 0.3 * fan2.sit, fan2.z).project(camera);
  return bubbleAt.z < 1 && Math.abs(bubbleAt.x) <= 1 && Math.abs(bubbleAt.y) <= 1;
};
let nextSay = 1;
function draw(sp: Speech, text: string) {
  const context = ctx2d(sp.c), width2 = sp.c.width, height2 = sp.c.height;
  context.clearRect(0, 0, width2, height2);
  context.font = `800 44px ${FONT}`;
  const bw = Math.min(width2 - 8, context.measureText(text).width + 52), x = (width2 - bw) / 2;
  context.fillStyle = '#fff';
  rr({ context, x, y: 6, width: bw, height: 112, radius: 40 }); context.fill();
  context.beginPath(); context.moveTo(width2 / 2 - 16, 116); context.lineTo(width2 / 2, 148); context.lineTo(width2 / 2 + 16, 116); context.fill();
  context.fillStyle = '#173042'; context.textAlign = 'center'; context.textBaseline = 'middle';
  context.fillText(text, width2 / 2, 64, width2 - 40);
  sp.tex.needsUpdate = true;
  sp.text = text;
}
function talk(dt: number) {
  // (none heard in the Undertow: its walls are between, though a bubble's drawn over everything; and none in a grand
  // win's finish, its scene: they'd be over the pair)
  const on = level.down && fans.size > 0 && !inUndertow(player.g.position) && !shot.quiet && !finish();
  nextSay -= dt;
  const rushNow = currentFight().rush;
if (on && nextSay <= 0) {
    // busier when the crowd's bigger, and in the fight
    nextSay = (currentFight().bout.phase === 'fight' ? 0.5 : 1) * (0.6 + rnd() * 0.9) * (fans.size > 60 ? 0.7 : 1);
    const free = speech.find(sp => !sp.fan), all = [...fans.values()].filter(fan2 => fan2.t > 0 && !speech.some(sp => sp.fan === fan2) && inView(fan2));
    if (free && all.length) {
      const fan2 = all[Math.floor(rnd() * all.length)], boss = rushNow ? bossOf(rushNow.boss).name : 'the local';
      // (never the same thing twice on screen at once)
      const lines = LINES[lineFor(fan2)].map(label => label.split('{boss}').join(boss)).filter(label => !speech.some(sp => sp.fan && sp.text === label));
      if (lines.length) { draw(free, lines[Math.floor(rnd() * lines.length)]); free.fan = fan2; free.t = 0; }
    }
  }
  const up: { x: number; y: number; hx: number; hy: number }[] = [];
  // (which way the camera looks, worked out for the first bubble up: it's the same for them all)
  let aimed = false;
  for (const sp of speech) {
    const fan3 = sp.fan;
    if (fan3 && (!on || sp.t >= SAY_FOR || !fans.has(fan3.key) || !inView(fan3))) sp.fan = null;
    sp.s.visible = !!sp.fan;
    if (!sp.fan || !fan3) continue;
    sp.t += dt;
    // (popping up, and over their head wherever they go)
    const factor = Math.min(1, sp.t / 0.15);
    sp.s.position.set(fan3.x, CY + fan3.y + 2.2 - 0.3 * fan3.sit, fan3.z);
    if (!aimed) { camera.getWorldDirection(ahead); aimed = true; }
    const depth = Math.max(0.1, bubbleAt.copy(sp.s.position).sub(camera.position).dot(ahead));
    const viewH = 2 * depth * Math.tan(camera.fov * Math.PI / 360), height2 = Math.max(0.9, LEAST_PX * viewH / viewSize.h), width2 = height2 * 2.9 / 0.9;
    sp.s.scale.set(width2 * factor, height2 * factor, 1);
    // (and, that big, kept on screen: a fan at the edge of the view has theirs at the edge; and
    // stacked over one already up rather than on it)
    bubbleAt.copy(sp.s.position).project(camera);
    const hx = width2 / (viewH * camera.aspect), hy = height2 / viewH, keep = (value: number, model: number) => Math.min(1 - model, Math.max(model - 1, value));
    const x = keep(bubbleAt.x, hx);
    let y = keep(bubbleAt.y, hy);
    for (let i = 0, moves = 0; i < up.length && moves < 8; i++) {
      const object = up[i];
      if (Math.abs(x - object.x) >= hx + object.hx || Math.abs(y - object.y) >= hy + object.hy) continue;
      y = object.y + object.hy + hy <= 1 ? object.y + object.hy + hy : object.y - object.hy - hy;
      i = -1; moves++;
    }
    up.push({ x, y, hx, hy });
    if (x !== bubbleAt.x || y !== bubbleAt.y) sp.s.position.copy(bubbleAt.set(x, y, bubbleAt.z).unproject(camera));
  }
}
/** What the crowd's saying now, for tests. */
export const said = () => speech.filter(sp => sp.fan).map(sp => sp.text);

/** How many fans are out (not going home), how many in your colour, how many sitting down (and how many of those up on
 *  a bench), and whether they cast shadows (for tests). */
export const swarm = () => {
  const all = [...fans.values()].filter(fan2 => !fan2.out), sat = all.filter(fan2 => fan2.seat && fan2.routed && !fan2.way.length);
  return { n: all.length, ours: all.filter(fan2 => fan2.c === OURS).length, seated: sat.length, benched: sat.filter(fan2 => fan2.y > 0.05).length, shadows };
};
/** How many fans are in the hall now: coming in, there, or on their way home (for the crowd's sound, ring.ts). */
export const inHall = () => fans.size;
/** Where each fan is, by who they are, and whether they're going home (for tests). */
export const whereabouts = () => [...fans.values()].map(fan2 => ({ key: fan2.key, x: fan2.x, z: fan2.z, out: fan2.out }));
/** Every fan's way, for tests: where they are and the corners they'll pass. */
export const ways = () => [...fans.values()].map(fan2 => [{ x: fan2.x, z: fan2.z }, ...fan2.way]);
