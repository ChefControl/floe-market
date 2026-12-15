// Stage 2's farm on High graphics (graphics.ts), built with the kit (kit.ts) the way the people are: terraces walled
// with rounded stones, a farmhouse of boards under a thick layered thatch, a water wheel with rims, blades and
// buckets, sheaves hung over their racks, and water that ripples in the same low-poly way as the sea (sea.ts). Also the
// little drawings on the fertilizer shed's cloth, sign and sacks. Each prop builds a `Build` around its own middle;
// the module that owns it puts it in place beside its Low version. Call these inside `quietly` (kit.ts), so building
// them never touches the game's luck.
import {
  type BufferGeometry, CylinderGeometry, MeshPhongMaterial, type MeshPhongMaterialParameters, PlaneGeometry, TorusGeometry,
} from 'three';
import { at, Build, jitter, K, pack, quietly, rbox, shade, tube } from './kit';

const ROPE = 0xC9A66B, IRON = 0x3C2A1C, SNOW = 0xFFFFFF;

// ---------- water ----------
/** Seconds of play, for the ripples (updRipples). */
const time = { value: 0 };
// The water's height at a point, in the vertex shader: three small ripples crossing, the shortest giving the facets
// their tilt. Shorter and lower than the sea's swell, since it's still water in a paddy or a channel.
const RIPPLE = /* glsl */`
float ripple(vec2 p, float t) {
  return sin(p.x * 2.3 + t * 1.2) * 0.4 + sin(p.y * 2.9 - t * 1.0 + p.x * 1.2) * 0.35
    + sin((p.x - p.y) * 5.7 + t * 1.8) * 0.25;
}`;

/**
 * Water that ripples gently, in the low-poly style of the sea: the material `p` describes (the pond's colours and how
 * see-through it is), drawn facet by facet, its surface rising and falling `amp` either side of its level. For a flat
 * sheet turned -90° about x, so its own z is up.
 */
export function rippleMaterial(meshPhongMaterialParameters: MeshPhongMaterialParameters, amp = 0.012) {
  const material = new MeshPhongMaterial({ ...meshPhongMaterialParameters, flatShading: true });
  const first = { value: amp };
  material.onBeforeCompile = scale2 => {
    scale2.uniforms.uTime = time;
    scale2.uniforms.uAmp = first;
    scale2.vertexShader = `uniform float uTime;\nuniform float uAmp;\n${RIPPLE}\n` + scale2.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.z += ripple((modelMatrix * vec4(position, 1.0)).xz, uTime) * uAmp;`);
    scale2.fragmentShader = scale2.fragmentShader.replace('#include <fog_fragment>', `
      // as on the sea, how far a facet tilts off level shades it, and the ones tilted toward the light glint
      vec3 tilt = normal - normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      gl_FragColor.rgb *= 1.0 + dot(tilt, vec3(1.1, 1.4, 0.7)) * 2.2;
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0), smoothstep(0.035, 0.055, dot(tilt, normalize(vec3(-0.5, 0.8, 0.4)))) * 0.4);
      #include <fog_fragment>`);
  };
  material.customProgramCacheKey = () => 'ripple';
  return material;
}

/** A sheet of water `w` by `d`, cut into small triangles nudged off the grid (like the sea's), its edges kept straight. */
export function rippleSheet(width: number, distance: number, cell = 0.4) {
  const nx = Math.max(1, Math.round(width / cell)), ny = Math.max(1, Math.round(distance / cell));
  const geometry = new PlaneGeometry(width, distance, nx, ny);
  const point = geometry.attributes.position, sx = width / nx, sy = distance / ny;
  for (let i = 0; i < point.count; i++) {
    const x = point.getX(i), y = point.getY(i);
    if (Math.abs(Math.abs(x) - width / 2) > 1e-3) point.setX(i, x + jitter(-0.3, 0.3) * sx);
    if (Math.abs(Math.abs(y) - distance / 2) > 1e-3) point.setY(i, y + jitter(-0.3, 0.3) * sy);
  }
  return geometry;
}

let clock = 0;
/** Moves the farm's water on (farm.ts' updFarm, every frame). */
export function updRipples(dt: number) {
  clock += dt;
  time.value = clock;
}

// ---------- stone ----------
/**
 * A wall of rounded stones (the terraces' faces, the hillside's), `h` tall and `d` long (along z), its foot at y 0,
 * facing +x with its stones' fronts 0.07 out from x 0: a dark core, rows of stones laid with every other row offset by
 * half a stone, like a castle's dry-stone wall, and flat capstones along the top.
 */
export function stoneWall({ height, distance, color, size = 0.62 }: { height: number; distance: number; color: number; size?: number }) {
  const build = new Build(), rows = Math.max(2, Math.round((height - 0.06) / 0.27)), rh = (height - 0.06) / rows;
  const count2 = Math.max(2, Math.round(distance / size)), sl = distance / count2;
  build.add({ geo: rbox({ width: 0.18, height: height - 0.03, depth: distance, radius: 0.03 }), color: shade(color, 0.78), x: -0.09, y: (height - 0.03) / 2, z: 0 });
  for (let row = 0; row < rows; row++) {
    const off = row % 2 ? sl / 2 : 0;
    for (let index = 0; index <= count2; index++) {
      const z0 = Math.max(-distance / 2, -distance / 2 + index * sl - off), z1 = Math.min(distance / 2, -distance / 2 + (index + 1) * sl - off);
      if (z1 - z0 < 0.1) continue;
      build.add({ geo: K.dot, color, x: 0, y: rh * (row + 0.5), z: (z0 + z1) / 2, rot: null, scale: [0.07, rh * 0.56, (z1 - z0) / 2 * 0.97] });
    }
  }
  build.add({ geo: rbox({ width: 0.26, height: 0.07, depth: distance, radius: 0.03 }), color: shade(color, 1.08), x: -0.04, y: height - 0.035, z: 0 });
  return build;
}

/** A flat stepping stone `sx` by `sz` across, its top 0.105 up: a smooth, rounded slab. */
export function steppingStone(sx: number, sz: number) {
  const color2 = 0xB9C2C9;
  return new Build().add({ geo: K.ball, color: color2, x: 0, y: 0.045, z: 0, rot: null, scale: [sx, 0.06, sz] });
}

/** A bamboo pipe `len` long along x, `r` thick: green, ringed with a node every 0.55, on a crossed stake. */
export function bambooPipe(len: number, radius: number, standH: number) {
  const build = new Build(), green = 0x7FA650;
  build.add({ geo: tube({ top: radius, bottom: radius, height: len, sides: 8 }), color: green, x: 0, y: 0, z: 0, rot: [0, 0, Math.PI / 2] });
  for (let x = -len / 2 + 0.3; x < len / 2 - 0.1; x += 0.55) build.add({ geo: K.ring, color: shade(green, 0.82), x, y: 0, z: 0, rot: [0, Math.PI / 2, 0], scale: [radius * 1.02, radius * 1.02, 0.35] });
  // the cut ends, paler
  for (const scale2 of [-1, 1]) build.add({ geo: K.ring, color: 0xC9D98A, x: scale2 * len / 2, y: 0, z: 0, rot: [0, Math.PI / 2, 0], scale: [radius * 0.9, radius * 0.9, 0.3] });
  // a crossed stake under it, a third of the way along
  for (const scale3 of [-1, 1]) build.add({ geo: tube({ top: 0.025, bottom: 0.03, height: standH + 0.2, sides: 6 }), color: 0x8A6A3A, x: -len / 6, y: -standH / 2 + 0.05, z: scale3 * 0.06, rot: [scale3 * 0.35, 0, 0] });
  return build;
}

// ---------- the terraces ----------
/**
 * A terrace's earth step and its mud ridges, `w` wide, `top` high and `d` deep, with its stone face on the +x side:
 * the step rounded off, the ridges rounded like packed mud, and a little wooden sluice where the water spills over.
 */
export function terraceStep(width: number, top: number, distance: number) {
  const build = new Build(), earth = 0x8B6B47, mud = 0x7A5A3A;
  build.add({ geo: rbox({ width, height: top, depth: distance, radius: 0.05 }), color: earth, x: 0, y: top / 2, z: 0 });
  build.addAll(stoneWall({ height: top + 0.14, distance: distance + 0.2, color: 0x8E979E }), at({ x: width / 2 + 0.04, y: 0, z: 0 }));
  for (const scale2 of [-1, 1]) build.add({ geo: rbox({ width, height: 0.16, depth: 0.24, radius: 0.07 }), color: mud, x: 0, y: top + 0.08, z: scale2 * distance / 2 });
  build.add({ geo: rbox({ width: 0.24, height: 0.16, depth: distance, radius: 0.07 }), color: mud, x: -width / 2 + 0.12, y: top + 0.08, z: 0 });
  // the sluice: a gate board between two posts over the spill, in the middle of the face
  for (const scale3 of [-1, 1]) build.add({ geo: rbox({ width: 0.08, height: 0.34, depth: 0.08, radius: 0.025 }), color: 0x5B3A26, x: width / 2 - 0.02, y: top + 0.1, z: scale3 * 0.49 });
  build.add({ geo: rbox({ width: 0.04, height: 0.14, depth: 0.9, radius: 0.015 }), color: 0x7A5A3A, x: width / 2 - 0.02, y: top + 0.17, z: 0 });
  return build;
}

// ---------- the farmhouse ----------
/** The thatch's colour, and the farmhouse's walls and timber. */
const THATCH = 0xB8894A, CREAM = 0xEDE2CB, TIMBER = 0x5B3A26;
/** A four-sided frustum with flat faces (a cylinder's smooth normals would round off a roof). */
function facets(top: number, bottom: number, height: number) {
  const geometry = new CylinderGeometry(top, bottom, height, 4, 1).toNonIndexed();
  geometry.computeVertexNormals();
  return geometry;
}
/** The roof's radius (to its corners, before it's squashed to the house's shape) `y` up the 1.9 tall pyramid. */
const roofR = (y: number) => 3.0 * (1 - y / 1.9);
const ROOF: [number, number, number] = [1.05, 1, 0.8];
/** Where each tier of the thatch starts, up from the eaves. */
const TIERS = [0.2, 0.68, 1.12, 1.5];
/**
 * The farmhouse, its middle at the origin: walls of cream boards in a dark timber frame (corner posts, a beam round
 * the top, a sill) on a stone plinth, the sliding door on the north side, and paper windows on the south and east;
 * then the thatch, the same pyramid as on Low but thick at the eaves and laid in tiers, each tier's edge standing
 * proud of the one under it, with a darker band in its shadow.
 */
export function farmhouse() {
  const build = new Build(), winner = 4.2, height = 1.9, distance = 3.0;
  build.add({ geo: rbox({ width: winner + 0.04, height: 0.1, depth: distance + 0.04, radius: 0.03 }), color: 0x9AA4AC, x: 0, y: 0.05, z: 0 });
  build.add({ geo: rbox({ width: winner - 0.16, height, depth: distance - 0.16, radius: 0.02 }), color: shade(CREAM, 0.72), x: 0, y: height / 2, z: 0 });
  const rows = 7, ph = (height - 0.2) / rows;
  for (let row = 0; row < rows; row++) {
    const y = 0.1 + ph * (row + 0.5);
    for (const scale2 of [-1, 1]) {
      build.add({ geo: rbox({ width: winner - 0.1, height: ph - 0.025, depth: 0.07, radius: 0.02 }), color: CREAM, x: 0, y, z: scale2 * (distance / 2 - 0.035) });
      build.add({ geo: rbox({ width: 0.07, height: ph - 0.025, depth: distance - 0.1, radius: 0.02 }), color: CREAM, x: scale2 * (winner / 2 - 0.035), y, z: 0 });
    }
  }
  // the frame
  for (const [x, z] of [[-2.1, -1.5], [2.1, -1.5], [-2.1, 1.5], [2.1, 1.5]]) build.add({ geo: rbox({ width: 0.18, height, depth: 0.18, radius: 0.04 }), color: TIMBER, x, y: height / 2, z });
  for (const scale3 of [-1, 1]) {
    build.add({ geo: rbox({ width: winner + 0.08, height: 0.14, depth: 0.12, radius: 0.03 }), color: TIMBER, x: 0, y: height - 0.07, z: scale3 * (distance / 2 + 0.01) });
    build.add({ geo: rbox({ width: 0.12, height: 0.14, depth: distance + 0.08, radius: 0.03 }), color: TIMBER, x: scale3 * (winner / 2 + 0.01), y: height - 0.07, z: 0 });
    build.add({ geo: rbox({ width: winner, height: 0.1, depth: 0.1, radius: 0.03 }), color: TIMBER, x: 0, y: 0.15, z: scale3 * (distance / 2 + 0.01) });
    build.add({ geo: rbox({ width: 0.1, height: 0.1, depth: distance, radius: 0.03 }), color: TIMBER, x: scale3 * (winner / 2 + 0.01), y: 0.15, z: 0 });
    // a post in the middle of each long wall
    build.add({ geo: rbox({ width: 0.12, height: height - 0.2, depth: 0.1, radius: 0.03 }), color: TIMBER, x: -0.7, y: height / 2, z: scale3 * (distance / 2 + 0.01) });
  }
  // the sliding door on the north side, where the dark panel is on Low: two boards in a frame, and a pull
  const dx = 0.8, dz = -distance / 2 - 0.03;
  build.add({ geo: rbox({ width: 1.04, height: 0.1, depth: 0.08, radius: 0.025 }), color: TIMBER, x: dx, y: 1.35, z: dz });
  for (const scale4 of [-1, 1]) build.add({ geo: rbox({ width: 0.08, height: 1.35, depth: 0.08, radius: 0.025 }), color: TIMBER, x: dx + scale4 * 0.5, y: 0.675, z: dz });
  for (const scale5 of [-1, 1]) {
    build.add({ geo: rbox({ width: 0.43, height: 1.24, depth: 0.05, radius: 0.02 }), color: 0x7A5A3A, x: dx + scale5 * 0.22, y: 0.68, z: dz - 0.01 });
    for (const y of [0.4, 0.95]) build.add({ geo: rbox({ width: 0.43, height: 0.04, depth: 0.02, radius: 0.008 }), color: shade(0x7A5A3A, 0.8), x: dx + scale5 * 0.22, y, z: dz - 0.04 });
  }
  build.add({ geo: K.dot, color: IRON, x: dx - 0.06, y: 0.7, z: dz - 0.05, rot: null, scale: [0.025, 0.06, 0.02] });
  // paper windows: one on the south wall, one on the east
  window({ build, x: -0.15, y: 1.05, z: distance / 2 + 0.035, ry: 0, width: 1.0 });
  window({ build, x: winner / 2 + 0.035, y: 1.05, z: 0.25, ry: Math.PI / 2, width: 0.8 });
  window({ build, x: 1.25, y: 1.05, z: distance / 2 + 0.035, ry: 0, width: 0.6 });
  // the thatch: eaves first, then the tiers up to the top
  const rot: [number, number, number] = [0, Math.PI / 4, 0];
  const base = 1.9;
  build.add({ geo: facets(roofR(0.22) + 0.12, roofR(0) + 0.06, 0.24), color: shade(THATCH, 1.12), x: 0, y: base + 0.1, z: 0, rot, scale: ROOF });
  build.add({ geo: facets(roofR(0) + 0.06, roofR(0) + 0.04, 0.04), color: shade(THATCH, 0.7), x: 0, y: base - 0.04, z: 0, rot, scale: ROOF });
  TIERS.forEach((y0, i) => {
    const y1 = i + 1 < TIERS.length ? TIERS[i + 1] + 0.06 : 1.9;
    build.add({ geo: facets(roofR(y1), roofR(y0) + 0.1, y1 - y0), color: i % 2 ? shade(THATCH, 1.05) : THATCH, x: 0, y: base + (y0 + y1) / 2, z: 0, rot, scale: ROOF });
    // the straw's cut ends, paler, along the tier's edge, and the shadow under it
    build.add({ geo: facets(roofR(y0 + 0.07) + 0.105, roofR(y0) + 0.105, 0.07), color: shade(THATCH, 1.14), x: 0, y: base + y0 + 0.035, z: 0, rot, scale: ROOF });
    if (i) build.add({ geo: facets(roofR(y0 + 0.02) + 0.03, roofR(y0 - 0.05) + 0.02, 0.07), color: shade(THATCH, 0.72), x: 0, y: base + y0 - 0.015, z: 0, rot, scale: ROOF });
  });
  // a knot of straw bound at the top
  build.add({ geo: K.dome, color: shade(THATCH, 0.85), x: 0, y: base + 1.84, z: 0, rot: null, scale: [0.15, 0.13, 0.13] });
  return build;
}
/** Snow on the thatch's upper tiers, for winter (on Low, the roof's cap turns white). */
export function farmhouseSnow() {
  const build = new Build(), rot: [number, number, number] = [0, Math.PI / 4, 0], base = 1.9;
  // a skin over each of the top two tiers, just proud of it and following its edge
  TIERS.slice(2).forEach((y0, i) => {
    const y1 = i ? 1.9 : TIERS[3] + 0.06;
    build.add({ geo: facets(roofR(y1) + 0.03, roofR(y0) + 0.14, y1 - y0), color: SNOW, x: 0, y: base + (y0 + y1) / 2 + 0.03, z: 0, rot, scale: ROOF });
  });
  build.add({ geo: K.dome, color: SNOW, x: 0, y: base + 1.9, z: 0, rot: null, scale: [0.18, 0.1, 0.16] });
  return build;
}
/** A paper window `w` wide in the wall at (x, y, z), turned `ry`: a timber frame, white paper and a lattice. */
function window({ build, x, y, z, ry, width }: { build: Build; x: number; y: number; z: number; ry: number; width: number }) {
  const height = 0.62, build2 = new Build(), dark = 0x4A2E1E;
  build2.add({ geo: rbox({ width: width + 0.12, height: height + 0.12, depth: 0.05, radius: 0.02 }), color: TIMBER, x: 0, y: 0, z: 0 });
  build2.add({ geo: rbox({ width, height, depth: 0.04, radius: 0.01 }), color: 0xF4EBD6, x: 0, y: 0, z: 0.01 });
  for (let i = 1; i < Math.round(width / 0.2); i++) build2.add({ geo: rbox({ width: 0.018, height, depth: 0.03, radius: 0.005 }), color: dark, x: -width / 2 + i * width / Math.round(width / 0.2), y: 0, z: 0.025 });
  for (const dy of [-height / 6, height / 6]) build2.add({ geo: rbox({ width, height: 0.018, depth: 0.03, radius: 0.005 }), color: dark, x: 0, y: dy, z: 0.025 });
  build2.add({ geo: rbox({ width: width + 0.2, height: 0.05, depth: 0.1, radius: 0.02 }), color: TIMBER, x: 0, y: -height / 2 - 0.08, z: 0.03 });
  build.addAll(build2, at({ x, y, z, ry }));
}

/** The water wheel's posts and axle (they stand still while it turns), its middle at (0, `y`, 0), the axle along z. */
export function wheelStand(y: number) {
  const build = new Build();
  build.add({ geo: tube({ top: 0.06, bottom: 0.06, height: 1.0, sides: 8 }), color: IRON, x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0] });
  for (const scale2 of [-1, 1]) {
    build.add({ geo: tube({ top: 0.06, bottom: 0.075, height: y + 0.05, sides: 8 }), color: TIMBER, x: 0, y: (y + 0.05) / 2, z: scale2 * 0.45 });
    build.add({ geo: rbox({ width: 0.18, height: 0.12, depth: 0.16, radius: 0.03 }), color: shade(TIMBER, 0.85), x: 0, y, z: scale2 * 0.45 });
    build.add({ geo: K.dome, color: shade(TIMBER, 1.2), x: 0, y: y + 0.06, z: scale2 * 0.45, rot: null, scale: [0.08, 0.04, 0.07] });
  }
  return build;
}
const rim = quietly(() => new TorusGeometry(1, 0.045, 5, 28));
/**
 * The water wheel, turning about its middle on the z axis: two rims tied by blades that stand out past them (as the
 * paddles do on Low), a little bucket on the end of each, eight spokes a side and an iron-banded hub.
 */
export function waterWheel() {
  const build = new Build(), wood = 0x6B4A2E, blade = 0x7A5A3A;
  for (const z of [-0.19, 0.19]) {
    build.add({ geo: rim, color: wood, x: 0, y: 0, z, rot: null, scale: [1.02, 1.02, 1] });
    build.add({ geo: rim, color: wood, x: 0, y: 0, z, rot: null, scale: [0.8, 0.8, 1] });
    for (let i = 0; i < 4; i++) build.add({ geo: rbox({ width: 1.6, height: 0.07, depth: 0.06, radius: 0.02 }), color: shade(wood, 0.92), x: 0, y: 0, z, rot: [0, 0, i / 4 * Math.PI + Math.PI / 8] });
  }
  for (let i = 0; i < 16; i++) {
    const angle = i / 16 * Math.PI * 2, cosine = Math.cos(angle), sine = Math.sin(angle);
    build.add({ geo: rbox({ width: 0.46, height: 0.045, depth: 0.42, radius: 0.015 }), color: blade, x: cosine, y: sine, z: 0, rot: [0, 0, angle] });
    // the bucket: a lip turned back at the blade's end, with the sides closed
    const angle2 = angle + Math.PI / 2, lx = cosine * 1.21 + Math.cos(angle2) * 0.06, ly = sine * 1.21 + Math.sin(angle2) * 0.06;
    build.add({ geo: rbox({ width: 0.04, height: 0.13, depth: 0.42, radius: 0.012 }), color: shade(blade, 0.85), x: lx, y: ly, z: 0, rot: [0, 0, angle] });
  }
  build.add({ geo: tube({ top: 0.16, bottom: 0.16, height: 0.5, sides: 10 }), color: TIMBER, x: 0, y: 0, z: 0, rot: [Math.PI / 2, 0, 0] });
  for (const z of [-0.2, 0.2]) build.add({ geo: K.ring, color: IRON, x: 0, y: 0, z, rot: null, scale: [0.165, 0.165, 0.3] });
  build.add({ geo: K.ring, color: IRON, x: 0, y: 0, z: 0, rot: null, scale: [0.165, 0.165, 0.3] });
  return build;
}

// ---------- drying racks ----------
/**
 * A drying rack, `len` long along x between two posts `post` from its middle, its rail `railY` up, with `n` sheaves of
 * rice hung over the rail, each the shape of the Low cone: two bunches either side of the rail, bound round the middle.
 */
export function dryingRack(post: number, railY: number, xs: number[]) {
  const build = new Build(), wood = 0x6B4A2E, gold = 0xE0B84A;
  for (const scale2 of [-1, 1]) {
    build.add({ geo: tube({ top: 0.05, bottom: 0.065, height: 1.6, sides: 8 }), color: wood, x: scale2 * post, y: 0.8, z: 0 });
    build.add({ geo: K.dome, color: shade(wood, 1.3), x: scale2 * post, y: 1.6, z: 0, rot: null, scale: [0.05, 0.03, 0.05] });
    // a strut braced against it
    build.add({ geo: tube({ top: 0.035, bottom: 0.04, height: 1.2, sides: 6 }), color: shade(wood, 0.9), x: scale2 * (post + 0.18), y: 0.56, z: 0, rot: [0, 0, scale2 * 0.33] });
    for (const y of [railY - 0.03, railY + 0.03]) build.add({ geo: K.ring, color: ROPE, x: scale2 * post, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.07, 0.07, 0.25] });
  }
  build.add({ geo: tube({ top: 0.045, bottom: 0.05, height: post * 2 + 0.2, sides: 8 }), color: wood, x: 0, y: railY, z: 0, rot: [0, 0, Math.PI / 2] });
  for (const x of xs) {
    // two bunches either side of the rail, spreading apart as they hang
    for (const scale3 of [-1, 1]) {
      build.add({ geo: tube({ top: 0.06, bottom: 0.1, height: 0.8, sides: 7 }), color: scale3 > 0 ? gold : shade(gold, 0.93), x, y: railY - 0.43, z: scale3 * 0.09, rot: [-scale3 * 0.2, 0, 0] });
      // the seed heads' ends, darker, at the bottom of each bunch
      build.add({ geo: K.dome, color: shade(gold, 0.8), x, y: railY - 0.82, z: scale3 * 0.17, rot: [Math.PI - scale3 * 0.2, 0, 0], scale: [0.095, 0.05, 0.095] });
    }
    // folded over the rail, and bound under it
    build.add({ geo: K.ball, color: shade(gold, 0.97), x, y: railY + 0.02, z: 0, rot: null, scale: [0.075, 0.05, 0.11] });
    build.add({ geo: K.ring, color: shade(gold, 0.7), x, y: railY - 0.1, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.13, 0.11, 0.3] });
  }
  return build;
}

// ---------- the ways ----------
/** A run of stone kerb `len` long (along z) and `h` high: rounded blocks about 0.9 long, end to end. */
export function kerb({ len, width, height, color }: { len: number; width: number; height: number; color: number }) {
  const build = new Build(), count2 = Math.max(1, Math.round(len / 0.9)), sl = len / count2;
  for (let i = 0; i < count2; i++) build.add({ geo: rbox({ width, height, depth: +(sl - 0.03).toFixed(3), radius: 0.035 }), color, x: 0, y: height / 2, z: -len / 2 + sl * (i + 0.5) });
  return build;
}
/** Pebbles along both banks of a stream `len` long (along x), `w` wide. */
export function pebbles(len: number, width: number) {
  const build = new Build();
  for (let x = -len / 2 + 0.3, i = 0; x < len / 2 - 0.2; x += 0.62, i++) {
    for (const scale2 of [-1, 1]) build.add({ geo: K.ball, color: i % 2 ? 0x9AA4AC : 0xB9C2C9, x: x + scale2 * 0.15, y: 0.02, z: scale2 * (width / 2 + 0.04), rot: null, scale: [0.09, 0.05, 0.07] });
  }
  return build;
}
/**
 * The bridge to the farm door, `w` long (along x) and `d` wide, its deck's top at `top`: boards laid across it on two
 * beams, and rounded rails `railY` up on posts at either end, with caps on the posts.
 */
export function bridge({ width, distance, top, posts, railY }: { width: number; distance: number; top: number; posts: number[]; railY: number }) {
  const build = new Build(), wood = 0xB0724A, rail = 0x8A5A3B;
  build.add({ geo: rbox({ width: width - 0.04, height: 0.08, depth: distance - 0.1, radius: 0.02 }), color: shade(wood, 0.55), x: 0, y: top - 0.1, z: 0 });
  for (const scale2 of [-1, 1]) build.add({ geo: rbox({ width, height: 0.14, depth: 0.12, radius: 0.03 }), color: rail, x: 0, y: top - 0.09, z: scale2 * (distance / 2 - 0.06) });
  const count2 = Math.round(width / 0.2), pw = width / count2;
  for (let i = 0; i < count2; i++) build.add({ geo: rbox({ width: +(pw - 0.025).toFixed(3), height: 0.05, depth: distance, radius: 0.015 }), color: wood, x: -width / 2 + pw * (i + 0.5), y: top - 0.025, z: 0 });
  for (const scale3 of [-1, 1]) {
    const z = scale3 * (distance / 2 - 0.04);
    build.add({ geo: tube({ top: 0.04, bottom: 0.04, height: width + 0.06, sides: 8 }), color: rail, x: 0, y: railY, z, rot: [0, 0, Math.PI / 2] });
    build.add({ geo: tube({ top: 0.025, bottom: 0.025, height: width, sides: 6 }), color: rail, x: 0, y: top + 0.2, z, rot: [0, 0, Math.PI / 2] });
    for (const x of posts) {
      build.add({ geo: tube({ top: 0.045, bottom: 0.05, height: railY - top + 0.04, sides: 8 }), color: rail, x, y: (railY + top) / 2 + 0.02, z });
      build.add({ geo: K.ball, color: shade(rail, 1.15), x, y: railY + 0.07, z, rot: null, scale: [0.055, 0.05, 0.055] });
      build.add({ geo: K.dot, color: shade(rail, 1.15), x, y: railY + 0.13, z, rot: null, scale: 0.02 });
    }
  }
  return build;
}

// ---------- the rice ----------
/**
 * One clump of rice on High, shared by every clump: twelve stalks in two rings, the inner taller, leaning out a little
 * (`stalks`), and their seed heads drooping off the tall ones' tips (`heads`, shown when ripe). Plain geometry, drawn
 * with the clump's own green, gold and grain materials like the Low one.
 */
export function riceClump(): { stalks: BufferGeometry; heads: BufferGeometry } {
  const stalks = new Build(), heads = new Build(), cone = new CylinderGeometry(0, 1, 1, 5), blade = new CylinderGeometry(0, 1, 1, 3);
  /** Adds `geo` standing at (0, 0, `r`), `h` tall, leaning `lean` out (to +z), then turns it all to face angle `a`. */
  const lean = ({ into, geo, first, radius, height, left, sx, sz }: { into: Build; geo: BufferGeometry; first: number; radius: number; height: number; left: number; sx: number; sz: number }) => {
    const one = new Build().add({ geo, color: 0, x: 0, y: Math.cos(left) * height / 2, z: radius + Math.sin(left) * height / 2, rot: [left, 0, 0], scale: [sx, height, sz] });
    into.addAll(one, at({ x: 0, y: 0, z: 0, ry: Math.PI / 2 - first }));
  };
  for (let i = 0; i < 6; i++) {
    const angle = i / 6 * Math.PI * 2, radius = 0.09, left = 0.16, height = 0.66;
    lean({ into: stalks, geo: cone, first: angle, radius, height, left, sx: 0.035, sz: 0.035 });
    // a leaf arching further out between them, bent the way it faces
    lean({ into: stalks, geo: blade, first: angle + Math.PI / 6, radius: 0.12, height: 0.46, left: 0.5, sx: 0.045, sz: 0.014 });
    // the seed heads hang off the stalk's tip, drooping further out and down
    const ty = Math.cos(left) * height, tz = radius + Math.sin(left) * height, one = new Build();
    for (let index = 0; index < 3; index++) one.add({ geo: K.dot, color: 0, x: 0, y: ty - index * index * 0.03, z: tz + 0.03 + index * 0.045, rot: [0.5 + index * 0.45, 0, 0], scale: [0.024, 0.052, 0.024] });
    heads.addAll(one, at({ x: 0, y: 0, z: 0, ry: Math.PI / 2 - angle }));
  }
  return { stalks: pack(stalks.pieces), heads: pack(heads.pieces) };
}

/** The pallet the farmer stacks bags on, its top 0.06 up: slats across three bearers. */
export function pallet(width: number, distance: number) {
  const build = new Build(), wood = 0x8A5A3B;
  for (const scale2 of [-1, 0, 1]) build.add({ geo: rbox({ width, height: 0.035, depth: 0.09, radius: 0.012 }), color: shade(wood, 0.82), x: 0, y: 0.0175, z: scale2 * (distance / 2 - 0.045) });
  for (let i = 0; i < 5; i++) build.add({ geo: rbox({ width: 0.13, height: 0.025, depth: distance, radius: 0.01 }), color: wood, x: -width / 2 + 0.065 + i * (width - 0.13) / 4, y: 0.0475, z: 0 });
  return build;
}

// ---------- the shed's little drawings ----------
/** What's drawn on the shed's cloth, its sign and the labels on its sacks, in place of emoji. */
export type FarmIcon = 'sprig' | 'leaves' | 'fish' | 'spring';
/** Draws icon `kind` `s` pixels across with its middle at (x, y). */
export function farmIcon({ context, kind, x, y, scale: scale2 }: { context: CanvasRenderingContext2D; kind: FarmIcon; x: number; y: number; scale: number }) {
  context.save();
  context.translate(x, y);
  context.scale(scale2 / 64, scale2 / 64);
  context.lineCap = 'round'; context.lineJoin = 'round';
  ICONS[kind](context);
  context.restore();
}
/** A pointed leaf from (0, 0) to (0, -len), `w` wide, with a vein down its middle. */
function leaf({ context, len, width, fill, vein }: { context: CanvasRenderingContext2D; len: number; width: number; fill: string; vein: string }) {
  context.fillStyle = fill;
  context.beginPath(); context.moveTo(0, 0);
  context.quadraticCurveTo(width, -len * 0.45, 0, -len);
  context.quadraticCurveTo(-width, -len * 0.45, 0, 0);
  context.fill();
  context.strokeStyle = vein; context.lineWidth = 2;
  context.beginPath(); context.moveTo(0, -2); context.lineTo(0, -len * 0.85); context.stroke();
}
// each drawn in a 64 by 64 box round the origin
const ICONS: Record<FarmIcon, (context: CanvasRenderingContext2D) => void> = {
  /** A sprig of green leaves on a curving stem (the fertilizer's sign). */
  sprig(context) {
    context.strokeStyle = '#3F7A34'; context.lineWidth = 4;
    context.beginPath(); context.moveTo(-14, 26); context.quadraticCurveTo(-6, 0, 12, -24); context.stroke();
    const at: [number, number, number][] = [[-11, 16, -1.1], [-7, 8, 0.7], [-2, -2, -0.9], [3, -9, 0.9], [9, -18, -0.5]];
    for (const [x, y, first] of at) {
      context.save(); context.translate(x, y); context.rotate(first);
      leaf({ context, len: 20, width: 10, fill: '#5E9B3E', vein: '#3F7A34' });
      context.restore();
    }
    context.save(); context.translate(12, -24); context.rotate(0.5); leaf({ context, len: 14, width: 7, fill: '#7DB84F', vein: '#3F7A34' }); context.restore();
  },
  /** Two fallen leaves, orange and brown (compost). */
  leaves(context) {
    context.save(); context.translate(-6, 20); context.rotate(-0.6); leaf({ context, len: 40, width: 20, fill: '#E0812E', vein: '#9A4E1E' }); context.restore();
    context.save(); context.translate(8, 22); context.rotate(0.5); leaf({ context, len: 36, width: 18, fill: '#B8642C', vein: '#7A3A16' }); context.restore();
    context.strokeStyle = '#7A3A16'; context.lineWidth = 3;
    context.beginPath(); context.moveTo(-6, 20); context.lineTo(-9, 26); context.moveTo(8, 22); context.lineTo(10, 28); context.stroke();
  },
  /** A fish, as the order bubbles draw it (fish meal). */
  fish(context) {
    context.fillStyle = '#355C9E';
    context.beginPath(); context.moveTo(-14, 0); context.lineTo(-28, -12); context.lineTo(-28, 12); context.closePath(); context.fill();
    context.beginPath(); context.ellipse(4, 0, 22, 12, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#E3EAF0'; context.beginPath(); context.ellipse(6, 4, 17, 6, 0, 0, Math.PI); context.fill();
    context.fillStyle = '#F2C14E'; context.beginPath(); context.moveTo(-2, -11); context.lineTo(8, -20); context.lineTo(12, -11); context.closePath(); context.fill();
    context.fillStyle = '#fff'; context.beginPath(); context.arc(17, -3, 3.5, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#1B2733'; context.beginPath(); context.arc(18, -3, 1.8, 0, Math.PI * 2); context.fill();
  },
  /** The hot spring's sign: a red bowl with three wisps of steam rising from it (spring minerals). */
  spring(context) {
    context.strokeStyle = '#C0392B'; context.lineWidth = 5;
    context.beginPath(); context.ellipse(0, 10, 24, 14, 0, 0.15, Math.PI - 0.15); context.stroke();
    context.beginPath(); context.moveTo(-24, 10); context.lineTo(-20, 10); context.moveTo(20, 10); context.lineTo(24, 10); context.stroke();
    for (const x of [-11, 0, 11]) {
      context.beginPath(); context.moveTo(x, 12);
      context.bezierCurveTo(x - 7, 4, x + 7, -4, x, -10);
      context.bezierCurveTo(x - 6, -15, x + 4, -20, x, -26);
      context.stroke();
    }
  },
};
