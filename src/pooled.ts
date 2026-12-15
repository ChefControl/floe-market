// Things that come and go by the hundred (the items carried and stacked, the Fugu Chips, the whole fish) drawn a call
// for each kind of piece rather than one each. A phone pays for every mesh it draws, twice if it casts a shadow, and
// these can't be merged as the scenery is (batch.ts): they keep moving, and most change their shape for the graphics
// as they're drawn (items.ts `looks`). So each stays an ordinary object to the game (the holders, the flights, the
// counters and the save move it, hide it and take it away as before), but isn't drawn itself: just before each frame
// is drawn, the world's matrices worked out, every piece of one that's showing is copied into an instanced mesh for
// its shape and material, one for all the pieces alike. The same shapes, in the same materials (a copy of each: three.js
// keys a material's shader on whether it's instanced), in the same places, casting and taking the same shadows.
//
// A piece that draws its own way (a cutting plane, see-through, a draw order, several materials, a shadow of its own,
// turned inside out) is drawn by itself while it does, and goes back into its pool after. One taken out of what it's
// part of (a plate's sushi, eaten) is let go of: it draws itself again, wherever it's put. One put in later is pooled.
//
// Each piece remembers which pool it's in, and what that turned on, so it's looked up again only when one of those
// changes. Each pool remembers which piece it drew in each place, and when, and sends up only the places whose piece
// has changed or moved since it was put there (`place`'s marks, render.ts): a stack that stands still costs nothing
// to send. So a pooled piece's world matrix is never set by hand: `place` works it out.
import {
  Box3, type BufferGeometry, type Camera, DynamicDrawUsage, Group, InstancedMesh, Material, Mesh, Object3D, type Scene,
  type ShaderMaterial, Sphere, type WebGLRenderer,
} from 'three';
import { dice, quietly } from './kit';
import { type Placed, placementPass, scene as drawnScene } from './render';

/** Instances a pool makes room for at first; it doubles when it fills. */
const ROOM = 16;
/** Frames something can be in a group that's out of the scene before it's let go: it draws itself from then on, if
 *  that group's ever put back (it's pooled again once it's put somewhere itself). */
const STRAY = 600;

/** A pool: its mesh, how many it draws this frame, the material its own is a copy of, the piece it drew in each place
 *  and the `placePass` it was put there in, and the first and last places changed this frame. */
interface Pool { mesh: InstancedMesh; n: number; src: Material; who: Mesh[]; at: number[]; lo: number; hi: number }
/** A mesh in something drawn pooled, its pool (null: it draws itself), and what that was worked out from: its shape,
 *  material, shadows, draw order, the material's see-through, showing and cutting planes, its own shadow, the shape's
 *  draw range; whether it was turned inside out, and the `placePass` its world matrix was worked out in then. */
interface Piece {
  m: Mesh; pool: Pool | null; geo?: BufferGeometry; mat?: Material | Material[]; cast: boolean; recv: boolean; order: number;
  clear: boolean; seen: boolean; cuts: number; shadow?: Mesh['onBeforeShadow']; from?: unknown; start: number; count: number;
  flipped: boolean; moved: number;
  /** What `place` keeps on it (render.ts), once it's made: kept here, as it's read every frame, and reading it off
   *  the mesh, of many kinds, is slow. */
  placed: Placed | undefined;
}
/** Something drawn pooled: its pieces, and what `place` keeps on it, as a piece's. */
interface Item { o: Object3D; pieces: Piece[]; placed: Placed | undefined }

const items = new WeakMap<Object3D, Item>(), live = new Set<Item>(), strays = new Map<Item, number>();
/** Each piece's layers when it draws itself (as they were when it was first pooled). */
const masks = new WeakMap<Mesh, number>();
/** Things something's been put into or taken out of since they were last looked at, and what's in each one's watched
 *  for that (the thing it's in). */
const changed = new Set<Object3D>(), watched = new WeakMap<Object3D, Object3D>();
/** The pools: by shape, then material, then whether they cast (2) and take (1) shadows. */
const pools = new Map<BufferGeometry, Map<Material, Pool[]>>(), used = new Set<Pool>();
/** Each material's copy for the pools. */
const copies = new Map<Material, Material>();
/** (pools are made as they're first needed, while playing: on dice of their own, so they take nothing from the luck) */
const own = dice(0x9001ED);
const plain = Mesh.prototype;
let root: Object3D | null = null, drawn: Group, walked = false, lastPass = -1;

/**
 * Draws `o` (and everything in it now) pooled, from now on, and leaves it out of the merging (batch.ts: its pools draw
 * it, standing still or not). For things made over and over that move about; returns it.
 */
export function pooled<Item2 extends Object3D>(object: Item2): Item2 {
  if (items.has(object)) return object;
  const it: Item = { o: object, pieces: [], placed: undefined };
  items.set(object, it);
  it.pieces = piecesOf(object).map(newPiece);
  object.userData.noBatch = true;
  object.addEventListener('added', () => live.add(it));
  object.addEventListener('removed', () => { live.delete(it); strays.delete(it); });
  if (object.parent) live.add(it);
  return object;
}

/** The meshes in `o` now (not those of anything pooled itself that's put in it: that draws them), its own and
 *  everything in it watched for what's put in or taken out. */
function piecesOf(object: Object3D, object2: Object3D = object, list: Mesh[] = []) {
  if (object2 !== object && items.has(object2)) return list;
  if (watched.get(object2) !== object) {
    if (!watched.has(object2)) {
      object2.addEventListener('childadded', heard);
      object2.addEventListener('childremoved', heard);
    }
    watched.set(object2, object);
  }
  if ((object2 as Mesh).isMesh) {
    if (!masks.has(object2 as Mesh)) masks.set(object2 as Mesh, object2.layers.mask);
    list.push(object2 as Mesh);
  }
  for (const object3 of object2.children) piecesOf(object, object3, list);
  return list;
}
function heard(this: Object3D) {
  const object = watched.get(this);
  if (!object || !root) return;
  // (one taken out of it earlier, and changed since: no longer its)
  let point: Object3D | null = this.parent;
  while (point && point !== object) point = point.parent;
  if (this === object || point) changed.add(object); else watched.delete(this);
}
const newPiece = (mesh2: Mesh): Piece => ({
  m: mesh2, pool: null, cast: false, recv: false, order: 0, clear: false, seen: false, cuts: 0, start: 0, count: 0,
  flipped: false, moved: NaN, placed: undefined,
});
/** Draws a piece itself again, as it did before it was pooled. */
const letGo = (mesh2: Mesh) => { mesh2.layers.mask = masks.get(mesh2)!; };

/** Starts drawing what's pooled in `scene`, each time it's drawn (after whatever it does before that already). */
export function drawPooled(scene: Scene) {
  root = scene;
  walked = scene === drawnScene;
  drawn = quietly(() => new Group(), own);
  drawn.name = 'pooled';
  drawn.matrixAutoUpdate = false;
  scene.add(drawn);
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (...[renderer, scene2, camera, ...rest]) {
    before.call(this, renderer, scene2, camera, ...rest);
    fill(renderer, scene2, camera);
  };
}

/** Whether `o` and everything it's in are showing (1) or not (0), in the scene that's drawn; -1 in a group that's out
 *  of it. */
function inView(object: Object3D) {
  let point = object, seen = object.visible;
  for (; point.parent; point = point.parent) seen &&= point.parent.visible;
  return point !== root ? -1 : seen ? 1 : 0;
}
/** Whether piece `m` and everything it's in, up to the thing it's part of, `o`, are showing (and it's still in `o`). */
function showing(object: Object3D, object2: Object3D) {
  let point: Object3D | null = object;
  for (; point && point !== object2; point = point.parent) if (!point.visible) return false;
  return point === object2;
}

/** How many times a piece's pool has been looked up (for the tests). */
export const lookups = { n: 0 };

/** The pool piece `c` is drawn in as it is now, or null if it has to draw itself. `still`: its world matrix hasn't been
 *  worked out since it was last looked at. (A shape's morphs, and a material's being a shader or changing its own, are
 *  looked at only when its shape or material changes: they're set as it's made.) */
function poolFor({ piece, still }: { piece: Piece; still: boolean }) {
  const mesh2 = piece.m, mat = mesh2.material as Material, geometry2 = mesh2.geometry, drawRange2 = geometry2.drawRange;
  if (geometry2 !== piece.geo || mesh2.material !== piece.mat || mesh2.castShadow !== piece.cast || mesh2.receiveShadow !== piece.recv || mesh2.renderOrder !== piece.order
    || mat.transparent !== piece.clear || mat.visible !== piece.seen || (mat.clippingPlanes?.length ?? 0) !== piece.cuts
    || mesh2.onBeforeShadow !== piece.shadow || mesh2.userData.shadowFrom !== piece.from || drawRange2.start !== piece.start || drawRange2.count !== piece.count) {
    piece.geo = geometry2; piece.mat = mesh2.material; piece.cast = mesh2.castShadow; piece.recv = mesh2.receiveShadow; piece.order = mesh2.renderOrder;
    piece.clear = mat.transparent; piece.seen = mat.visible; piece.cuts = mat.clippingPlanes?.length ?? 0;
    piece.shadow = mesh2.onBeforeShadow; piece.from = mesh2.userData.shadowFrom; piece.start = drawRange2.start; piece.count = drawRange2.count;
    piece.pool = poolOf(mesh2);
    still = false;
  }
  if (!piece.pool) return null;
  // turned inside out (scaled by a negative amount): three.js winds a mesh's triangles the other way, but not an instance's
  if (!still) {
    const elements2 = mesh2.matrixWorld.elements;
    piece.flipped = elements2[0] * (elements2[5] * elements2[10] - elements2[6] * elements2[9]) - elements2[4] * (elements2[1] * elements2[10] - elements2[2] * elements2[9]) + elements2[8] * (elements2[1] * elements2[6] - elements2[2] * elements2[5]) < 0;
  }
  return piece.flipped ? null : piece.pool;
}

/** The pool `m` is drawn in as it is now, but for which way it's turned, or null if it has to draw itself. */
function poolOf(mesh2: Mesh) {
  lookups.n++;
  const mat = mesh2.material as Material, geometry2 = mesh2.geometry;
  if (Array.isArray(mesh2.material) || mesh2.constructor !== Mesh || mesh2.renderOrder) return null;
  if (mat.transparent || !mat.visible || mat.clippingPlanes?.length || (mat as ShaderMaterial).isShaderMaterial
    || mat.onBeforeCompile !== Material.prototype.onBeforeCompile) return null;
  if (mesh2.onBeforeShadow !== plain.onBeforeShadow || mesh2.userData.shadowFrom !== undefined) return null;
  if (geometry2.drawRange.start || geometry2.drawRange.count !== Infinity || Object.keys(geometry2.morphAttributes).length) return null;
  let byMat = pools.get(geometry2);
  if (!byMat) pools.set(geometry2, byMat = new Map<Material, Pool[]>());
  let four = byMat.get(mat);
  if (!four) byMat.set(mat, four = []);
  const factor = (mesh2.castShadow ? 2 : 0) + (mesh2.receiveShadow ? 1 : 0);
  return four[factor] ??= newPool({ geometry: geometry2, mat, cast: mesh2.castShadow, recv: mesh2.receiveShadow, room: ROOM });
}

function newPool({ geometry: geometry2, mat, cast, recv, room }: { geometry: BufferGeometry; mat: Material; cast: boolean; recv: boolean; room: number }): Pool {
  const mesh = quietly(() => {
    let copy = copies.get(mat);
    if (!copy) copies.set(mat, copy = mat.clone());
    return new InstancedMesh(geometry2, copy, room);
  }, own);
  mesh.name = 'pooled';
  mesh.castShadow = cast; mesh.receiveShadow = recv;
  mesh.matrixAutoUpdate = false;
  // drawn wherever its instances are, so never culled; and no bounds (levelCull.ts never hides it for them, and
  // three.js never works them out over every instance: it sorts it by its middle)
  mesh.frustumCulled = false;
  mesh.boundingBox = new Box3(); mesh.boundingSphere = new Sphere();
  // (only the places changed are sent up; three.js forgets which once it's sent them, but not when it sends the
  // whole thing as it's first drawn)
  const first = mesh.instanceMatrix;
  first.setUsage(DynamicDrawUsage);
  first.onUpload(() => first.clearUpdateRanges());
  mesh.raycast = () => {};
  mesh.count = 0; mesh.visible = false;
  drawn.add(mesh);
  return { mesh, n: 0, src: mat, who: [], at: [], lo: Infinity, hi: -1 };
}

/** Makes `p` twice the room, keeping what's in it (sent up whole, as a new mesh is). */
function grow(point: Pool) {
  const old = point.mesh, { mesh } = newPool({ geometry: old.geometry, mat: point.src, cast: old.castShadow, recv: old.receiveShadow, room: old.instanceMatrix.count * 2 });
  mesh.instanceMatrix.array.set(old.instanceMatrix.array);
  drawn.remove(old);
  old.dispose();
  point.mesh = mesh;
}

/** Each frame, before it's drawn (the world's matrices are up to date): every showing piece into its pool. */
function fill(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  for (const point of used) point.n = 0;
  // what's been put in or taken out: looked at again. A piece taken out draws itself (one put in something else
  // that's pooled, and showing, goes back into a pool below, as it's drawn)
  for (const object of changed) {
    const it = items.get(object)!, was = new Map(it.pieces.map(piece => [piece.m, piece])), now = piecesOf(object).map(mesh2 => {
      const piece = was.get(mesh2);
      was.delete(mesh2);
      return piece ?? newPiece(mesh2);
    });
    for (const mesh2 of was.keys()) {
      letGo(mesh2);
      if (watched.get(mesh2) === object) watched.delete(mesh2);
    }
    it.pieces = now;
  }
  changed.clear();
  // walked by `place` just now: it, and everything it's in, is showing (`place` walks only what is, and the scene's
  // just been placed, as it always is before it's drawn; so nothing done before it's drawn, after that, may hide
  // something pooled or take it out). Not walked: it's hidden, taken away, or in something that places itself its own
  // way, so it's looked at the long way.
  const fast = walked && placementPass() !== lastPass && root!.visible;
  lastPass = placementPass();
  for (const it of live) {
    const object2 = it.o, placed2 = fast ? it.placed ??= object2.placed : undefined;
    const value = placed2 && placed2.walkedAt === placementPass() ? 1 : inView(object2);
    if (value < 0) {
      // (in a group that's out of the scene: let go of after a while, so a group thrown away isn't kept for good)
      const count2 = (strays.get(it) ?? 0) + 1;
      if (count2 < STRAY) strays.set(it, count2);
      else { strays.delete(it); live.delete(it); for (const piece of it.pieces) letGo(piece.m); }
      continue;
    }
    if (strays.size) strays.delete(it);
    if (!value) continue;
    for (const piece2 of it.pieces) {
      const mesh3 = piece2.m, placed3 = fast ? piece2.placed ??= mesh3.placed : undefined, marked = placed3 !== undefined && placed3.walkedAt === placementPass();
      if (!marked && !showing(mesh3, object2)) continue;
      // (what it does as it's drawn: its look for the graphics, items.ts, and anything put on top of that)
      if (mesh3.onBeforeRender !== plain.onBeforeRender) mesh3.onBeforeRender(renderer, scene, camera, mesh3.geometry, mesh3.material as Material, null!);
      // (its world matrix not worked out since it was last looked at: `place`'s marks hold only for what it walked)
      const pool2 = poolFor({ piece: piece2, still: marked && placed3.movedAt === piece2.moved });
      piece2.moved = marked ? placed3.movedAt : NaN;
      if (!pool2) { letGo(mesh3); continue; }
      mesh3.layers.mask = 0;
      if (pool2.n === pool2.mesh.instanceMatrix.count) grow(pool2);
      // the same piece in the same place as when it was last put there, and not moved since: it's there already
      const factor = pool2.n++;
      used.add(pool2);
      if (marked && pool2.who[factor] === mesh3 && placed3.movedAt <= pool2.at[factor]) continue;
      pool2.mesh.instanceMatrix.array.set(mesh3.matrixWorld.elements, factor * 16);
      pool2.who[factor] = mesh3; pool2.at[factor] = marked ? placementPass() : -Infinity;
      if (factor < pool2.lo) pool2.lo = factor;
      if (factor > pool2.hi) pool2.hi = factor;
    }
  }
  for (const pool3 of used) {
    const mesh = pool3.mesh, first = mesh.instanceMatrix;
    mesh.count = pool3.n; mesh.visible = pool3.n > 0;
    // (three.js clears what's to be sent once it's sent it: one not sent yet, the pool not drawn since, is widened)
    if (pool3.hi >= pool3.lo) {
      const radius = first.updateRanges[0], start = pool3.lo * 16, end = (pool3.hi + 1) * 16;
      if (radius) { const was = radius.start + radius.count; radius.start = Math.min(radius.start, start); radius.count = Math.max(was, end) - radius.start; }
      else first.addUpdateRange(start, end - start);
      first.needsUpdate = true;
    }
    pool3.lo = Infinity; pool3.hi = -1;
    // (what was in the places not drawn now isn't kept: what's thrown away goes)
    pool3.who.length = pool3.at.length = pool3.n;
    if (!pool3.n) used.delete(pool3);
  }
}

/** Each pool: its shape, the material it copies, its shadows and how many it drew last time (for the tests). */
export function poolsNow() {
  const out: { geo: BufferGeometry; mat: Material; cast: boolean; recv: boolean; n: number; mesh: InstancedMesh }[] = [];
  for (const [geo, byMat] of pools) {
    for (const [mat, four] of byMat) {
      for (const point of four) if (point) out.push({ geo, mat, cast: point.mesh.castShadow, recv: point.mesh.receiveShadow, n: point.mesh.count, mesh: point.mesh });
    }
  }
  return out;
}
