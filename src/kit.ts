// The kit for drawing things the way the people are drawn (characters.ts): low poly but rounded, painted rather than
// textured, many little shapes baked into one mesh, and packed small for a phone's memory. Scenery, props and the
// stage's sets are built with it, each as a High version beside the plainer Low one it replaces (graphics.ts).
import {
  Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, ExtrudeGeometry,
  type ExtrudeGeometryOptions, Float32BufferAttribute, IcosahedronGeometry, LatheGeometry, type Material, Matrix3, Matrix4,
  Mesh, MeshLambertMaterial, type Object3D, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { highBuilt, isHigh, onQuality } from './graphics';
import { painted } from './render';
import { amount, onBlend, type Swatch } from './season';

// ---------- colours ----------
/** `c` darker (k under 1) or lighter, for seams, edges and shadows. */
export function shade(color2: number, factor: number) {
  const ch = (scale2: number) => Math.min(255, Math.round(((color2 >> scale2) & 255) * factor));
  return ch(16) << 16 | ch(8) << 8 | ch(0);
}
/** `c` mixed `k` of the way toward `to`. */
export function mix(color2: number, to: number, factor: number) {
  const ch = (scale2: number) => Math.round(((color2 >> scale2) & 255) * (1 - factor) + ((to >> scale2) & 255) * factor);
  return ch(16) << 16 | ch(8) << 8 | ch(0);
}

// ---------- the game's luck ----------
// three.js names everything it makes with Math.random, which is the game's luck (the orders, the fish, the
// customers). Scenery is built with its own dice instead, so how the world looks never changes how the game plays.
/** A small seeded generator (mulberry32). */
export function dice(seed: number) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let time = Math.imul(seed ^ seed >>> 15, 1 | seed);
    time = time + Math.imul(time ^ time >>> 7, 61 | time) ^ time;
    return ((time ^ time >>> 14) >>> 0) / 4294967296;
  };
}
let scenery = dice(0x5CE4E);
/** Runs `f` with Math.random swapped for the scenery's own dice (or `d`), then puts the game's luck back. */
export function quietly<Item>(callback: () => Item, callback2: () => number = scenery): Item {
  const luck = Math.random;
  Math.random = callback2;
  try { return callback(); } finally { Math.random = luck; }
}
/** A number between a and b from the scenery's dice (use inside `quietly`, or anywhere: it never touches the luck). */
export const jitter = (first: number, second: number) => first + scenery() * (second - first);
/** Runs `f` with dice of its own, `d`, for the scenery's as well as the luck: for something built later than the rest
 *  (the cellar, cellar.ts), which then moves neither on for what's built after it. */
export function apart<Item>(callback: () => Item, callback2: () => number): Item {
  const theirs = scenery;
  scenery = callback2;
  try { return quietly(callback, callback2); } finally { scenery = theirs; }
}

// ---------- shapes ----------
const boxes = new Map<string, BufferGeometry>(), bevelled = new WeakMap<BufferGeometry, number[]>();
const corner = new Vector3(), e1 = new Vector3(), e2 = new Vector3();
/**
 * A box with its edges bevelled off, `r` in from each edge: a flat face each side, a flat strip along each edge and a
 * little triangle at each corner, 44 triangles in all. Shared by size. The six faces are BoxGeometry's own, shrunk in
 * (same order, texture coordinates and material groups, so a picture lies on it as on a plain box); the bevels go with
 * the first material, the sides'.
 */
export function rbox({ width, height: height2, depth: distance, radius: radius2 = 0.03 }: { width: number; height: number; depth: number; radius?: number }) {
  const key = `${width},${height2},${distance},${radius2}`;
  let geometry2 = boxes.get(key);
  if (geometry2) return geometry2;
  const half = [width / 2, height2 / 2, distance / 2], rr = Math.min(radius2, ...half) * 0.999;
  const box = new BoxGeometry(width, height2, distance);
  const position2 = box.attributes.position, normal2 = box.attributes.normal, UV = box.attributes.uv;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i < position2.count; i++) {
    for (let angle = 0; angle < 3; angle++) {
      const value = position2.getComponent(i, angle);
      pos.push(Math.abs(normal2.getComponent(i, angle)) > 0.5 ? value : value * (half[angle] - rr) / half[angle]);
    }
    nor.push(normal2.getX(i), normal2.getY(i), normal2.getZ(i));
    uv.push(UV.getX(i), UV.getY(i));
  }
  for (let index2 = 0; index2 < box.index!.count; index2++) index.push(box.index!.getX(index2));
  /** Adds a flat polygon (3 or 4 corners) facing `n`, wound to face it. */
  const poly = (pts: number[][], count2: number[]) => {
    const base = pos.length / 3;
    for (const pt of pts) { pos.push(...pt); nor.push(...count2); uv.push(0.5, 0.5); }
    e1.fromArray(pts[1]).sub(corner.fromArray(pts[0])); e2.fromArray(pts[2]).sub(corner);
    const flip = e1.cross(e2).dot(corner.fromArray(count2)) < 0;
    const tri = (first: number, second: number, color2: number) => index.push(base + first, ...(flip ? [base + color2, base + second] : [base + second, base + color2]));
    tri(0, 1, 2);
    if (pts.length === 4) tri(0, 2, 3);
  };
  const inner = half.map(x => x - rr), s2 = Math.SQRT1_2, s3 = 1 / Math.sqrt(3);
  // the strips along the edges: between the faces on axes a and b, running along the third
  for (const [first, second] of [[0, 1], [0, 2], [1, 2]]) {
    const color2 = 3 - first - second;
    for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
      const at = (va: number, vb: number, vc: number) => { const point = [0, 0, 0]; point[first] = va; point[second] = vb; point[color2] = vc; return point; };
      const count2 = [0, 0, 0]; count2[first] = sa * s2; count2[second] = sb * s2;
      poly([at(sa * half[first], sb * inner[second], -inner[color2]), at(sa * half[first], sb * inner[second], inner[color2]),
        at(sa * inner[first], sb * half[second], inner[color2]), at(sa * inner[first], sb * half[second], -inner[color2])], count2);
    }
  }
  // and the corners
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    poly([[sx * half[0], sy * inner[1], sz * inner[2]], [sx * inner[0], sy * half[1], sz * inner[2]], [sx * inner[0], sy * inner[1], sz * half[2]]],
      [sx * s3, sy * s3, sz * s3]);
  }
  geometry2 = new BufferGeometry();
  geometry2.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry2.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geometry2.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry2.setIndex(index);
  for (const grp of box.groups) geometry2.addGroup(grp.start, grp.count, grp.materialIndex);
  geometry2.addGroup(36, index.length - 36, 0);
  boxes.set(key, geometry2);
  // its shadow is a plain box, a little in from the bevels so they never shade themselves
  bevelled.set(geometry2, [width - rr * 1.2, height2 - rr * 1.2, distance - rr * 1.2]);
  return geometry2;
}
/** An eight-sided tapering post or log (`top` and `bottom` radii); `open` leaves its ends off where they're covered. */
export const tube = ({ top, bottom, height: height2, sides = 8, open = false }: { top: number; bottom: number; height: number; sides?: number; open?: boolean }) =>
  new CylinderGeometry(top, bottom, height2, sides, 1, open);
/** Unit shapes, sized by scale: a ball, a smaller-detail dot, a dome (the top half of a ball), a ring. */
const kitShapes = quietly(() => ({
  ball: new SphereGeometry(1, 7, 5),
  dot: new SphereGeometry(1, 6, 4),
  dome: new SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2),
  post: tube({ top: 1, bottom: 1, height: 1, sides: 8 }),
  ring: new TorusGeometry(1, 0.12, 5, 14),
}));

// ---------- baking ----------
/** One shape in one colour, moved into place by `m`. */
export interface Piece { geo: BufferGeometry; c: number; m: Matrix4 }

const nm = new Matrix3(), tint = new Color();
/** An attribute's x, y and z for each vertex in one flat array: its own array when it's kept that way already (as
 *  three.js' shapes keep theirs), read out one by one when it isn't. */
function xyz(bufferAttribute: BufferGeometry['attributes'][string]): ArrayLike<number> {
  if ((bufferAttribute as BufferAttribute).isBufferAttribute && bufferAttribute.itemSize === 3 && !bufferAttribute.normalized) return bufferAttribute.array;
  const out = new Float64Array(bufferAttribute.count * 3);
  for (let i = 0; i < bufferAttribute.count; i++) { out[i * 3] = bufferAttribute.getX(i); out[i * 3 + 1] = bufferAttribute.getY(i); out[i * 3 + 2] = bufferAttribute.getZ(i); }
  return out;
}
/**
 * Merges pieces into one geometry, each moved into place and painted its colour, writing straight into the finished
 * arrays. Packed small: no texture coordinates (it's painted, never textured), and colours and normals a byte each
 * rather than a float, 18 bytes a vertex instead of 44. Drawn with render.ts' `painted`. (Every game load bakes
 * thousands of pieces, so the moving's done here in the arrays, the sums just as Vector3's applyMatrix4, applyMatrix3
 * and normalize do them, to the same numbers.)
 */
export function pack(pieces: Piece[]) {
  let verts = 0, idx = 0;
  for (const piece of pieces) {
    const count2 = piece.geo.attributes.position.count;
    verts += count2; idx += piece.geo.index?.count ?? count2;
  }
  const pos = new Float32Array(verts * 3), nor = new Int8Array(verts * 3), col = new Uint8Array(verts * 3);
  const index = verts > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
  let at = 0, ia = 0;
  for (const point of pieces) {
    const position2 = point.geo.attributes.position, index2 = point.geo.index, ps = xyz(position2), ns = xyz(point.geo.attributes.normal);
    const elements2 = point.m.elements, elements3 = nm.getNormalMatrix(point.m).elements;
    tint.setHex(point.c);
    const radius2 = Math.round(tint.r * 255), gr = Math.round(tint.g * 255), second = Math.round(tint.b * 255);
    for (let i = 0; i < position2.count; i++, at++) {
      const j = i * 3, object = at * 3;
      const x = ps[j], y = ps[j + 1], z = ps[j + 2], width = 1 / (elements2[3] * x + elements2[7] * y + elements2[11] * z + elements2[15]);
      pos[object] = (elements2[0] * x + elements2[4] * y + elements2[8] * z + elements2[12]) * width;
      pos[object + 1] = (elements2[1] * x + elements2[5] * y + elements2[9] * z + elements2[13]) * width;
      pos[object + 2] = (elements2[2] * x + elements2[6] * y + elements2[10] * z + elements2[14]) * width;
      const first = ns[j], color2 = ns[j + 1], distance = ns[j + 2];
      const nx = elements3[0] * first + elements3[3] * color2 + elements3[6] * distance, ny = elements3[1] * first + elements3[4] * color2 + elements3[7] * distance, nz = elements3[2] * first + elements3[5] * color2 + elements3[8] * distance;
      const factor = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nor[object] = Math.round(nx * factor * 127); nor[object + 1] = Math.round(ny * factor * 127); nor[object + 2] = Math.round(nz * factor * 127);
      col[object] = radius2; col[object + 1] = gr; col[object + 2] = second;
    }
    const base = at - position2.count;
    if (index2) for (let index3 = 0, ix = index2.array; index3 < index2.count; index3++) index[ia++] = ix[index3] + base;
    else for (let index4 = 0; index4 < position2.count; index4++) index[ia++] = base + index4;
  }
  const geometry2 = new BufferGeometry();
  geometry2.setAttribute('position', new BufferAttribute(pos, 3));
  geometry2.setAttribute('normal', new BufferAttribute(nor, 3, true));
  geometry2.setAttribute('color', new BufferAttribute(col, 3, true));
  geometry2.setIndex(new BufferAttribute(index, 1));
  return geometry2;
}
/** How many indices `pack(pieces)` draws. */
pack.count = (pieces: Piece[]) => pieces.reduce((total, piece) => total + (piece.geo.index?.count ?? piece.geo.attributes.position.count), 0);

/**
 * Packs a merged geometry's normals and colours (floats, as three.js' mergeGeometries leaves them) into a byte a
 * channel, in place, as `pack` stores them: a third of the memory, and drawn the same with `painted`. It makes no new
 * geometry, so it never draws from the luck. Anything else is left as it is.
 */
export function compact(geometry2: BufferGeometry) {
  const normal2 = geometry2.attributes.normal, color2 = geometry2.attributes.color;
  if (!normal2 || !color2 || color2.itemSize !== 3 || !(normal2.array instanceof Float32Array) || !(color2.array instanceof Float32Array)) return;
  const ns = normal2.array, cs = color2.array, nor = new Int8Array(ns.length), col = new Uint8Array(cs.length);
  for (let i = 0; i < ns.length; i++) { nor[i] = Math.round(ns[i] * 127); col[i] = Math.round(cs[i] * 255); }
  geometry2.setAttribute('normal', new BufferAttribute(nor, 3, true));
  geometry2.setAttribute('color', new BufferAttribute(col, 3, true));
}

// ---------- shadows ----------
// The sun's shadow map is a couple of centimetres a pixel, blurred over a few, so a shadow never shows the bevels,
// the round of a ball or a stud on a lid. Each baked mesh carries a plainer copy of itself after its own triangles
// that only the shadow pass draws: every shape with fewer sides (always inside the real one, so nothing shades
// itself), and the smallest left out.
const SPECK = 0.07;
const plainer = new WeakMap<BufferGeometry, BufferGeometry | null>();
/** The plainer shape `geo` casts its shadow as (itself when it's plain already), made once. */
function plainShape(geo: BufferGeometry): BufferGeometry {
  let point = plainer.get(geo);
  if (point === undefined) plainer.set(geo, point = quietly(() => plainerShape(geo)));
  return point ?? geo;
}
/** Makes the shadow shapes of `geos` now, as building something with them would (what's built later than it once was,
 *  cellar.ts), so what's built in the meantime finds them made, as it did. */
export const shadowsOf = (...geos: BufferGeometry[]) => { geos.forEach(plainShape); };
function plainerShape(geo: BufferGeometry): BufferGeometry | null {
  const record = (geo as BufferGeometry & { parameters?: Record<string, never> }).parameters ?? {}, box = bevelled.get(geo);
  if (box) return new BoxGeometry(...box);
  if (geo instanceof SphereGeometry && record.widthSegments > 5) {
    return new SphereGeometry(record.radius, 5, Math.min(record.heightSegments, record.thetaLength < 2 ? 2 : 3), record.phiStart, record.phiLength, record.thetaStart, record.thetaLength);
  }
  if (geo instanceof CylinderGeometry && record.radialSegments > 6) {
    return new CylinderGeometry(record.radiusTop, record.radiusBottom, record.height, 6, 1, record.openEnded, record.thetaStart, record.thetaLength);
  }
  if (geo instanceof LatheGeometry && record.segments > 6) return new LatheGeometry(record.points, 6, record.phiStart, record.phiLength);
  if (geo instanceof TorusGeometry && (record.radialSegments > 3 || record.tubularSegments > 10)) {
    return new TorusGeometry(record.radius, record.tube, 3, Math.min(record.tubularSegments, 10), record.arc);
  }
  if (geo instanceof TubeGeometry && record.radialSegments > 4) {
    return new TubeGeometry(record.path, Math.max(2, Math.ceil(record.tubularSegments / 2)), record.radius, 4, record.closed);
  }
  if (geo instanceof IcosahedronGeometry && record.detail > 0) return new IcosahedronGeometry(record.radius, 0);
  const extrudeGeometryOptions = record.options as ExtrudeGeometryOptions | undefined;
  if (geo instanceof ExtrudeGeometry && extrudeGeometryOptions && !extrudeGeometryOptions.extrudePath && (extrudeGeometryOptions.bevelEnabled || (extrudeGeometryOptions.curveSegments ?? 12) > 6)) {
    // square-edged, through the middle of where its bevels were
    const bevel = extrudeGeometryOptions.bevelEnabled ? extrudeGeometryOptions.bevelThickness ?? 0.2 : 0;
    return new ExtrudeGeometry(record.shapes, { ...extrudeGeometryOptions, curveSegments: Math.min(extrudeGeometryOptions.curveSegments ?? 12, 6), bevelEnabled: false, depth: (extrudeGeometryOptions.depth ?? 1) + bevel })
      .translate(0, 0, -bevel / 2);
  }
  return null;
}
const sizes = new WeakMap<BufferGeometry, Vector3>(), span = new Vector3();
/** The pieces' shadow: each plainer, the specks left out. */
function shadowOf(pieces: Piece[]) {
  const out: Piece[] = [];
  for (const piece of pieces) {
    let size = sizes.get(piece.geo);
    if (!size) sizes.set(piece.geo, size = new Box3().setFromBufferAttribute(piece.geo.attributes.position as BufferAttribute).getSize(new Vector3()));
    const elements2 = piece.m.elements;
    span.set(size.x * Math.hypot(elements2[0], elements2[1], elements2[2]), size.y * Math.hypot(elements2[4], elements2[5], elements2[6]), size.z * Math.hypot(elements2[8], elements2[9], elements2[10]));
    if (Math.max(span.x, span.y, span.z) < SPECK) continue;
    out.push({ ...piece, geo: plainShape(piece.geo) });
  }
  return out;
}
/** One mesh of `pieces` (see `pack`), receiving shadows, and if `cast` casting them as its plainer copy. */
export function baked({ pieces, cast, material = painted }: { pieces: Piece[]; cast: boolean; material?: Material }) {
  if (!cast) {
    const mesh2 = new Mesh(pack(pieces), material);
    mesh2.receiveShadow = true;
    mesh2.userData.baked = true;
    return mesh2;
  }
  const geometry2 = pack([...pieces, ...shadowOf(pieces)]), own = pack.count(pieces);
  geometry2.setDrawRange(0, own);
  const mesh3 = new Mesh(geometry2, material);
  mesh3.castShadow = mesh3.receiveShadow = true;
  mesh3.userData.baked = true;
  mesh3.userData.shadowFrom = own; // where its shadow's copy starts (batch.ts keeps it when it merges this)
  mesh3.onBeforeShadow = () => geometry2.setDrawRange(own, Infinity);
  mesh3.onAfterShadow = () => geometry2.setDrawRange(0, own);
  return mesh3;
}

type V3 = [x: number, y: number, z: number];
const rotation = new Quaternion(), angles = new Euler(), p3 = new Vector3(), s3 = new Vector3();
/** Collects shapes to bake into one mesh: `add` as many as you like, then `mesh()`. */
export class Build {
  readonly pieces: Piece[] = [];
  /** `geo` painted `c`, at (x, y, z), turned by `rot` (Euler XYZ) and sized by `scale` (one number for all three). */
  add({ geo, color: color2, x, y, z, rot, scale }: { geo: BufferGeometry; color: number; x: number; y: number; z: number; rot?: V3 | null; scale?: V3 | number }) {
    const sc = typeof scale === 'number' ? [scale, scale, scale] as V3 : scale ?? [1, 1, 1];
    rotation.setFromEuler(angles.set(...(rot ?? [0, 0, 0])));
    this.pieces.push({ geo, c: color2, m: new Matrix4().compose(p3.set(x, y, z), rotation, s3.set(...sc)) });
    return this;
  }
  /** Adds another build's pieces, moved by `m` (a group of shapes placed as one). */
  addAll(build: Build, matrix: Matrix4) {
    for (const piece of build.pieces) this.pieces.push({ ...piece, m: matrix.clone().multiply(piece.m) });
    return this;
  }
  get empty() { return !this.pieces.length; }
  /** One mesh of everything added, receiving shadows, and casting them if `cast`. */
  mesh({ cast = true, material = painted }: { cast?: boolean; material?: MeshLambertMaterial } = {}) {
    return baked({ pieces: this.pieces, cast, material });
  }
}
/** A matrix placing things at (x, y, z), turned `ry` about the vertical. */
export const at = ({ x, y, z, ry = 0 }: { x: number; y: number; z: number; ry?: number }) =>
  new Matrix4().compose(p3.set(x, y, z), rotation.setFromEuler(angles.set(0, ry, 0)), s3.set(1, 1, 1));

// ---------- High and Low ----------
/**
 * Shows `high` on High graphics and `low` on Low (either may be left out), now and whenever the setting changes. The
 * two are usually groups under something that shows and hides itself (a counter that's open), which this leaves alone.
 */
export function detail(low: Object3D | null, high: Object3D | null) {
  if (high) letGo(high);
  const show = () => {
    const enabled = isHigh();
    if (low) low.visible = !enabled;
    if (high) high.visible = enabled;
  };
  show();
  onQuality(show);
}

/** What a High mesh holds on Potato, which never draws High (graphics.ts `highBuilt`): nothing (no corners at all, but
 *  a list of them, which batch.ts looks at). Made the first time it's needed, on dice of its own, so it takes nothing
 *  from the luck or the scenery's dice. */
let nothing: BufferGeometry | undefined;
/**
 * On Potato, lets go of the shapes `high` was built with, so a phone short of memory doesn't keep a world it'll never
 * draw. Only baked meshes give theirs up (the kit's, and the figures' merged ones, family.ts), since they never change
 * once made; the meshes and groups stay where they are, so anything that asks where a High piece is still gets an
 * answer. Their shadow's hooks go too: they hold the shape they swap the drawing of (`baked`, family.ts `castAs`), and
 * would keep it.
 */
export function letGo(high: Object3D) {
  if (highBuilt) return;
  nothing ??= quietly(() => new BufferGeometry().setAttribute('position', new Float32BufferAttribute([], 3)), dice(0x5907A70));
  high.traverse(object => {
    if (!(object instanceof Mesh && object.userData.baked)) return;
    object.geometry = nothing!;
    object.onBeforeShadow = Mesh.prototype.onBeforeShadow;
    object.onAfterShadow = Mesh.prototype.onAfterShadow;
  });
}

// ---------- the seasons ----------
/** The see-through copy of each material for each season's layer: shared, so the layers merge (batch.ts). */
const layers = new Map<Material, Map<string, MeshLambertMaterial>>();
/**
 * Fades a mesh in and out with the seasons: `k` is how much of it shows in each (snow caps in winter, fallen leaves in
 * autumn). It's drawn see-through while it fades, and hidden when it's gone.
 */
export function seasonLayer(mesh2: Mesh, swatch: Swatch) {
  const base = mesh2.material as MeshLambertMaterial, kinds = layers.get(base) ?? new Map<string, MeshLambertMaterial>();
  layers.set(base, kinds);
  let material = kinds.get(`${swatch}`);
  if (material) for (let i = 0; i < 4; i++) Math.random(); // the dice its own copy once took, so what's built after looks the same
  else kinds.set(`${swatch}`, material = base.clone());
  mesh2.material = material;
  const show = () => {
    const first = amount(swatch);
    mesh2.visible = first > 0.01;
    material.transparent = first < 0.99;
    material.opacity = first;
  };
  show();
  onBlend(show);
  return mesh2;
}

export { kitShapes as K };
