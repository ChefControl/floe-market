// Draw calls for things that stand still. The scenery is made of many small meshes (Low's especially: every post,
// plank and lantern is its own), and a phone pays for each one it draws, twice if it casts a shadow. So whatever has
// stood still for a moment is drawn merged with its neighbours: one mesh per material in each patch of the map, made
// of copies of them where they stand, while they're left out of the drawing. Anything that moves, hides, changes
// material or is taken away drops back out at once and is drawn by itself again; what keeps doing that stays out.
// Nothing is changed but how many calls it takes: the same shapes, in the same materials, in the same places, casting
// the same shadows (a baked mesh's plainer shadow copy, kit.ts, goes along with it).
import {
  BufferAttribute, BufferGeometry, Color, FrontSide, Group, Material, Mesh, MeshLambertMaterial, type Object3D,
  type ShaderMaterial, Vector3,
} from 'three';
import { quietly } from './kit';
import { painted, type Placed as PlaceRecord, placementPass, scene as drawnScene } from './render';

/** Metres across a patch of the map: merged meshes are still left out where they're off screen, a patch at a time. */
const CELL = 12;
/** Seconds something has to stand still before it's merged; longer once it's been seen to move. */
const STILL = 1, SETTLED = 20;
/** Vertices merged a frame for things joining (things leaving are always taken out at once). */
const BUDGET = 40000;
/** Times out (fading over half a minute each) before something's left out (it keeps moving or blinking). */
const RESTLESS = 2;
/** What isn't merged is looked at in turns, one frame in this many (its own frame, a few frames apart from the rest):
 *  thousands of things stand about unmerged (the world up top, hidden while the player's in the cellar; what moves),
 *  and all that's lost is a few frames before something that's stood still a second is merged. What's merged is
 *  looked at every frame: it has to drop out the moment it moves or hides. That's cheap for what render.ts `place`
 *  walked: it shows, and it can only have moved if `place` worked out its world matrix since it was last looked at
 *  (`placed.movedAt`); only then are its 16 numbers compared. Anything `place` didn't walk is looked at the long way. */
const TURNS = 8;

type State = 'out' | 'joining' | 'in';
interface Member {
  o: Mesh; geo: BufferGeometry; mat: Material; cast: boolean; recv: boolean; ver: number; at: number[];
  /** Its material's colour, if it has one: as a hex, and the three numbers it was last seen as. */
  colour: number; r: number; g: number; b: number;
  still: number; moves: number; strikes: number; state: State; batch: Batch | null; mask: number;
  /** Its turn (of TURNS), and the seconds since it was last looked at. */
  turn: number; since: number;
  /** The `placePass` it was last looked at in, and `place`'s record of it (kept here once it's made: it's never
   *  replaced, and reading it off the mesh, of many kinds, is slow). */
  pass: number; placed: PlaceRecord | undefined;
}
interface Batch { key: string; mat: Material; cast: boolean; recv: boolean; members: Set<Member>; mesh: Mesh | null; now: boolean }

const members = new Set<Member>(), known = new WeakSet<Object3D>(), batches = new Map<string, Batch>(), dirty = new Set<Batch>();
const plain = Mesh.prototype, centre = new Vector3(), tint = new Color();
let root: Object3D, drawn: Group, last = 0, scan = 0, rebuilds = 0, frame = 0, turns = 0, looks = 0, lastPass = -1;
/** Whether it merges what render.ts `place` walks (in the game it does), so `place`'s marks hold. */
let walked = false;

/** Starts merging what stands still in `scene`, before each time it's drawn. */
export function batchStill(scene: Object3D) {
  root = scene;
  walked = scene === drawnScene;
  drawn = quietly(() => new Group());
  drawn.name = 'batches';
  drawn.userData.noBatch = true;
  scene.add(drawn);
  scene.onBeforeRender = sync;
}

/** A plain mesh, drawn the ordinary way, that nothing has said must be left alone. */
function fits(object: Object3D): object is Mesh {
  if (object.constructor !== Mesh) return false; // not instanced, skinned or anything else that draws its own way
  const mesh2 = object as Mesh, geometry2 = mesh2.geometry;
  if (Array.isArray(mesh2.material) || !mesh2.frustumCulled || mesh2.renderOrder) return false;
  // a shader of its own may work from the mesh's own coordinates (the sea's swell), which merging would move
  const mat = mesh2.material as Material;
  if ((mat as ShaderMaterial).isShaderMaterial || mat.onBeforeCompile !== Material.prototype.onBeforeCompile) return false;
  // the kit's baked meshes draw their own shape, and their shadow as a plainer copy after it (kit.ts baked)
  const copy: number | undefined = mesh2.userData.shadowFrom as number | undefined;
  if (mesh2.onBeforeRender !== plain.onBeforeRender || (copy === undefined && mesh2.onBeforeShadow !== plain.onBeforeShadow)) return false;
  if (geometry2.drawRange.start || geometry2.drawRange.count !== (copy ?? Infinity) || Object.keys(geometry2.morphAttributes).length) return false;
  for (let point: Object3D | null = object as Object3D; point; point = point.parent) if (point.userData.noBatch) return false;
  return true;
}
/**
 * A plain colour (render.ts' `mat`, one material a colour): merged with every other plain colour, each painted on as
 * vertex colours, which shade exactly like the material's colour (render.ts' `painted`).
 */
function plainColour(mat: Material) {
  if (!(mat instanceof MeshLambertMaterial) || mat.constructor !== MeshLambertMaterial || mat.vertexColors) return false;
  const left = mat as MeshLambertMaterial;
  return !left.map && !left.lightMap && !left.aoMap && !left.emissiveMap && !left.specularMap && !left.alphaMap && !left.envMap && !left.bumpMap
    && !left.normalMap && !left.displacementMap && left.emissive.getHex() === 0 && left.side === FrontSide && !left.flatShading
    && !left.wireframe && left.fog && left.depthTest && left.depthWrite && left.colorWrite && !left.polygonOffset && !left.alphaTest
    && left.onBeforeCompile === Material.prototype.onBeforeCompile;
}
const colourOf = (mat: Material) => (mat as MeshLambertMaterial).color?.getHex() ?? -1;
/** The attributes its material draws with, or null if one of them can't be merged. */
function attributes(member: Member) {
  const first = member.mat as Material & { map?: unknown; vertexColors?: boolean };
  const names = ['position', 'normal', ...(first.map ? ['uv'] : []), ...(first.vertexColors ? ['color'] : [])];
  for (const name2 of names) {
    const at = member.geo.attributes[name2];
    if (!at || 'isInterleavedBufferAttribute' in at) return null;
  }
  return names;
}

function discover() {
  root.traverse(object => {
    if (known.has(object) || !(object as Mesh).isMesh) return;
    known.add(object);
    if (!fits(object)) return;
    const member: Member = {
      o: object, geo: object.geometry, mat: object.material as Material, cast: object.castShadow, recv: object.receiveShadow, ver: -1, at: [], colour: 0, r: 0, g: 0, b: 0,
      still: 0, moves: 0, strikes: 0, state: 'out', batch: null, mask: object.layers.mask, turn: turns++ % TURNS, since: 0, pass: -1, placed: undefined,
    };
    snap(member);
    members.add(member);
  });
}
declare module 'three' {
  interface BufferGeometry {
    /** Its `version`, worked out once a look however many things share it: the look it was (`looks`), and what. */
    verAt?: number; verNow?: number;
  }
}
function version(geometry2: BufferGeometry) {
  if (geometry2.verAt === looks) return geometry2.verNow!;
  geometry2.verAt = looks;
  return geometry2.verNow = (geometry2.attributes.position as BufferAttribute).version
    + ((geometry2.attributes.normal as BufferAttribute | undefined)?.version ?? 0) + (geometry2.index?.version ?? 0);
}
function snap(member: Member) {
  const mesh2 = member.o, color2 = (mesh2.material as MeshLambertMaterial).color;
  member.geo = mesh2.geometry; member.mat = mesh2.material as Material; member.cast = mesh2.castShadow; member.recv = mesh2.receiveShadow;
  member.ver = version(member.geo); member.at = [...mesh2.matrixWorld.elements]; member.colour = colourOf(member.mat);
  if (color2) { member.r = color2.r; member.g = color2.g; member.b = color2.b; }
}
/** Whether its shape, material or colour has changed (its colour as a hex: a change too small to show isn't one). */
function changed(member: Member) {
  const mesh2 = member.o, color2 = (member.mat as MeshLambertMaterial).color;
  if (mesh2.geometry !== member.geo || mesh2.material !== member.mat || version(member.geo) !== member.ver) return true;
  if (!color2 || (color2.r === member.r && color2.g === member.g && color2.b === member.b)) return false;
  if (color2.getHex() !== member.colour) return true;
  member.r = color2.r; member.g = color2.g; member.b = color2.b;
  return false;
}
/** Whether it's been moved (its world matrix isn't what it was). */
function moved(member: Member) {
  const elements2 = member.o.matrixWorld.elements, at = member.at;
  for (let i = 0; i < 16; i++) if (elements2[i] !== at[i]) return true;
  return false;
}
/** Whether it's in the scene and showing: null when it's been taken out of the scene. */
function shown(object: Object3D) {
  let seen = object.visible, point = object;
  for (; point.parent; point = point.parent) seen &&= point.parent.visible;
  return point === root ? seen : null;
}

function leave(member: Member) {
  const second = member.batch;
  if (second) {
    second.members.delete(member);
    dirty.add(second);
    if (member.state === 'in') { second.now = true; member.o.layers.mask = member.mask; }
  }
  if (member.state !== 'out') member.strikes++;
  member.state = 'out'; member.batch = null;
}
function join(member: Member) {
  const names = attributes(member);
  if (!names) { member.strikes = Infinity; return; }
  const sphere = member.geo.boundingSphere ?? (member.geo.computeBoundingSphere(), member.geo.boundingSphere!);
  centre.copy(sphere.center).applyMatrix4(member.o.matrixWorld);
  const sig = names.map(label => { const bufferAttribute = member.geo.attributes[label]; return `${label}${bufferAttribute.itemSize}${bufferAttribute.array.constructor.name}${bufferAttribute.normalized}`; });
  const paint = plainColour(member.mat), key = `${paint ? 'paint' : member.mat.uuid}|${member.cast}|${member.recv}|${sig}|${Math.floor(centre.x / CELL)},${Math.floor(centre.z / CELL)}`;
  let second = batches.get(key);
  if (!second) batches.set(key, second = { key, mat: paint ? painted : member.mat, cast: member.cast, recv: member.recv, members: new Set(), mesh: null, now: false });
  second.members.add(member);
  member.batch = second; member.state = 'joining'; member.mask = member.o.layers.mask;
  dirty.add(second);
}

/** A copy of its shape where it stands, in the attributes its material uses; `own` of its indices are its own shape. */
interface Placed { g: BufferGeometry; own: number; copy: boolean }
function placed(member: Member): Placed {
  const geometry2 = new BufferGeometry(), count2 = member.geo.attributes.position.count;
  for (const first of attributes(member)!) geometry2.setAttribute(first, member.geo.attributes[first].clone());
  geometry2.setIndex(member.geo.index ? member.geo.index.clone() : new BufferAttribute(Uint32Array.from({ length: count2 }, (_, i) => i), 1));
  if (member.batch!.mat === painted && member.mat !== painted) {
    // its colour, a byte a channel (a colour from hex is a whole number of 255ths, so nothing's lost)
    tint.set(colourOf(member.mat));
    const count3 = geometry2.attributes.position.count, uint8Array = new Uint8Array(count3 * 3), radius = Math.round(tint.r * 255), gr = Math.round(tint.g * 255), second = Math.round(tint.b * 255);
    for (let i = 0; i < count3; i++) { uint8Array[i * 3] = radius; uint8Array[i * 3 + 1] = gr; uint8Array[i * 3 + 2] = second; }
    geometry2.setAttribute('color', new BufferAttribute(uint8Array, 3, true));
  }
  geometry2.applyMatrix4(member.o.matrixWorld);
  // turned inside out (scaled by a negative amount): wind its triangles the other way, as three.js would to draw it
  if (member.o.matrixWorld.determinant() < 0) {
    const ix = geometry2.index!;
    for (let i = 0; i + 2 < ix.count; i += 3) { const time = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, time); }
  }
  const copy: number | undefined = member.o.userData.shadowFrom as number | undefined;
  return { g: geometry2, own: copy ?? geometry2.index!.count, copy: copy !== undefined };
}
/**
 * The parts in one geometry: all their own shapes, then (if it casts) all their shadows, each part's plainer copy or,
 * without one, its shape again; drawn up to `own`, and only the shadows in the shadow pass (as kit.ts baked).
 */
function merge({ parts, cast }: { parts: Placed[]; cast: boolean }) {
  let verts = 0, own = 0, shadow = 0;
  for (const part of parts) { verts += part.g.attributes.position.count; own += part.own; if (cast) shadow += part.copy ? part.g.index!.count - part.own : part.own; }
  const geometry2 = new BufferGeometry();
  for (const [label, a0] of Object.entries(parts[0].g.attributes) as [string, BufferAttribute][]) {
    const Typed = a0.array.constructor as new (count2: number) => typeof a0.array, out = new Typed(verts * a0.itemSize);
    let at = 0;
    for (const point of parts) { const first = point.g.attributes[label].array; out.set(first, at); at += first.length; }
    geometry2.setAttribute(label, new BufferAttribute(out, a0.itemSize, a0.normalized));
  }
  const index = verts > 65535 ? new Uint32Array(own + shadow) : new Uint16Array(own + shadow);
  let base = 0, i = 0, j = own;
  for (const part2 of parts) {
    const ix = part2.g.index!.array;
    for (let index2 = 0; index2 < part2.own; index2++) index[i++] = ix[index2] + base;
    if (cast) for (let index3 = part2.copy ? part2.own : 0, end = part2.copy ? ix.length : part2.own; index3 < end; index3++) index[j++] = ix[index3] + base;
    base += part2.g.attributes.position.count;
  }
  geometry2.setIndex(new BufferAttribute(index, 1));
  return { g: geometry2, own, shadow };
}
/** Merges a batch's members afresh; returns how many vertices that took. */
function rebuild(second: Batch) {
  second.now = false;
  rebuilds++;
  if (second.mesh) { drawn.remove(second.mesh); second.mesh.geometry.dispose(); second.mesh = null; }
  if (!second.members.size) { batches.delete(second.key); return 0; }
  const parts = [...second.members].map(placed);
  const { g: geo, own, shadow } = merge({ parts, cast: second.cast });
  parts.forEach(point => point.g.dispose());
  const mesh = second.mesh = new Mesh(geo, second.mat);
  mesh.castShadow = shadow > 0; mesh.receiveShadow = second.recv; mesh.matrixAutoUpdate = false;
  if (second.cast) {
    geo.setDrawRange(0, own);
    mesh.onBeforeShadow = () => geo.setDrawRange(own, Infinity);
    mesh.onAfterShadow = () => geo.setDrawRange(0, own);
  }
  drawn.add(second.mesh);
  for (const member of second.members) { member.state = 'in'; member.o.layers.mask = 0; }
  return geo.attributes.position.count;
}

/** Each frame, before it's drawn (the world's matrices are up to date): who's still, who's moved, and the merging. */
function sync() {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  looks++;
  if ((scan -= dt) <= 0) { scan = 0.5; discover(); }
  frame = (frame + 1) % TURNS;
  // (`place`'s marks hold only if the scene's just been placed, as it always is before it's drawn, and is showing)
  const fast = walked && placementPass() !== lastPass && root.visible;
  lastPass = placementPass();
  quietly(() => {
    for (const member of members) {
      if (member.state === 'out' && member.turn !== frame) { member.since += dt; continue; }
      const step = dt + member.since, mesh2 = member.o;
      member.since = 0;
      member.strikes = Math.max(0, member.strikes - step / 30);
      // walked by `place` just now: it shows, and it's moved only if its world matrix was worked out since it was last
      // looked at (and comes out different: a false alarm costs the compare, never a merge). Not walked: it's hidden,
      // taken away, or in something that places itself its own way, so it's looked at the long way.
      let seen: boolean | null = true, move: boolean;
      const placed2 = fast ? member.placed ??= mesh2.placed : undefined;
      if (placed2 && placed2.walkedAt === placementPass()) move = changed(member) || (placed2.movedAt > member.pass && moved(member));
      else {
        seen = shown(mesh2);
        if (seen === null) { leave(member); members.delete(member); known.delete(mesh2); continue; }
        move = changed(member) || moved(member);
      }
      member.pass = placementPass();
      // (its shadow put out or back, as Low does the small things' in the cellar: into a batch that casts or doesn't,
      // as soon as it's looked at again, with no strike against it: it hasn't moved)
      if (!move && seen && (member.o.castShadow !== member.cast || member.o.receiveShadow !== member.recv)) {
        if (member.state !== 'out') { leave(member); member.strikes--; }
        snap(member);
        member.still = member.moves ? SETTLED : STILL;
        continue;
      }
      if (move || !seen || (member.mat as Material).transparent || !member.mat.visible) {
        if (member.state !== 'out') leave(member);
        if (move) { snap(member); member.moves++; }
        member.still = 0;
        continue;
      }
      if (member.state !== 'out' || (member.still += step) < (member.moves ? SETTLED : STILL) || member.strikes >= RESTLESS) continue;
      join(member);
    }
    let budget = BUDGET;
    for (const second of dirty) {
      if (!second.now && budget <= 0) continue;
      budget -= rebuild(second);
      dirty.delete(second);
    }
  });
}

/** How much is merged, and how often it's been merged afresh (for the tests). */
export function batchInfo() {
  const count2 = { out: 0, joining: 0, in: 0, restless: 0, batches: batches.size, rebuilds };
  for (const member of members) { count2[member.state]++; if (member.strikes >= RESTLESS) count2.restless++; }
  return count2;
}
