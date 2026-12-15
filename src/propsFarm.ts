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
export function stoneWall(height: number, distance: number, color: number, size = 0.62) {
  const build = new Build(), rows = Math.max(2, Math.round((height - 0.06) / 0.27)), rh = (height - 0.06) / rows;
  const count2 = Math.max(2, Math.round(distance / size)), sl = distance / count2;
  build.add(rbox(0.18, height - 0.03, distance, 0.03), shade(color, 0.78), -0.09, (height - 0.03) / 2, 0);
  for (let row = 0; row < rows; row++) {
    const off = row % 2 ? sl / 2 : 0;
    for (let index = 0; index <= count2; index++) {
      const z0 = Math.max(-distance / 2, -distance / 2 + index * sl - off), z1 = Math.min(distance / 2, -distance / 2 + (index + 1) * sl - off);
      if (z1 - z0 < 0.1) continue;
      build.add(K.dot, color, 0, rh * (row + 0.5), (z0 + z1) / 2, null, [0.07, rh * 0.56, (z1 - z0) / 2 * 0.97]);
    }
  }
  build.add(rbox(0.26, 0.07, distance, 0.03), shade(color, 1.08), -0.04, height - 0.035, 0);
  return build;
}

/** A flat stepping stone `sx` by `sz` across, its top 0.105 up: a smooth, rounded slab. */
export function steppingStone(sx: number, sz: number) {
  const color2 = 0xB9C2C9;
  return new Build().add(K.ball, color2, 0, 0.045, 0, null, [sx, 0.06, sz]);
}

/** A bamboo pipe `len` long along x, `r` thick: green, ringed with a node every 0.55, on a crossed stake. */
export function bambooPipe(len: number, radius: number, standH: number) {
  const build = new Build(), green = 0x7FA650;
  build.add(tube(radius, radius, len, 8), green, 0, 0, 0, [0, 0, Math.PI / 2]);
  for (let x = -len / 2 + 0.3; x < len / 2 - 0.1; x += 0.55) build.add(K.ring, shade(green, 0.82), x, 0, 0, [0, Math.PI / 2, 0], [radius * 1.02, radius * 1.02, 0.35]);
  // the cut ends, paler
  for (const scale2 of [-1, 1]) build.add(K.ring, 0xC9D98A, scale2 * len / 2, 0, 0, [0, Math.PI / 2, 0], [radius * 0.9, radius * 0.9, 0.3]);
  // a crossed stake under it, a third of the way along
  for (const scale3 of [-1, 1]) build.add(tube(0.025, 0.03, standH + 0.2, 6), 0x8A6A3A, -len / 6, -standH / 2 + 0.05, scale3 * 0.06, [scale3 * 0.35, 0, 0]);
  return build;
}

// ---------- the terraces ----------
/**
 * A terrace's earth step and its mud ridges, `w` wide, `top` high and `d` deep, with its stone face on the +x side:
 * the step rounded off, the ridges rounded like packed mud, and a little wooden sluice where the water spills over.
 */
export function terraceStep(width: number, top: number, distance: number) {
  const build = new Build(), earth = 0x8B6B47, mud = 0x7A5A3A;
  build.add(rbox(width, top, distance, 0.05), earth, 0, top / 2, 0);
  build.addAll(stoneWall(top + 0.14, distance + 0.2, 0x8E979E), at(width / 2 + 0.04, 0, 0));
  for (const scale2 of [-1, 1]) build.add(rbox(width, 0.16, 0.24, 0.07), mud, 0, top + 0.08, scale2 * distance / 2);
  build.add(rbox(0.24, 0.16, distance, 0.07), mud, -width / 2 + 0.12, top + 0.08, 0);
  // the sluice: a gate board between two posts over the spill, in the middle of the face
  for (const scale3 of [-1, 1]) build.add(rbox(0.08, 0.34, 0.08, 0.025), 0x5B3A26, width / 2 - 0.02, top + 0.1, scale3 * 0.49);
  build.add(rbox(0.04, 0.14, 0.9, 0.015), 0x7A5A3A, width / 2 - 0.02, top + 0.17, 0);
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
  build.add(rbox(winner + 0.04, 0.1, distance + 0.04, 0.03), 0x9AA4AC, 0, 0.05, 0);
  build.add(rbox(winner - 0.16, height, distance - 0.16, 0.02), shade(CREAM, 0.72), 0, height / 2, 0);
  const rows = 7, ph = (height - 0.2) / rows;
  for (let row = 0; row < rows; row++) {
    const y = 0.1 + ph * (row + 0.5);
    for (const scale2 of [-1, 1]) {
      build.add(rbox(winner - 0.1, ph - 0.025, 0.07, 0.02), CREAM, 0, y, scale2 * (distance / 2 - 0.035));
      build.add(rbox(0.07, ph - 0.025, distance - 0.1, 0.02), CREAM, scale2 * (winner / 2 - 0.035), y, 0);
    }
  }
  // the frame
  for (const [x, z] of [[-2.1, -1.5], [2.1, -1.5], [-2.1, 1.5], [2.1, 1.5]]) build.add(rbox(0.18, height, 0.18, 0.04), TIMBER, x, height / 2, z);
  for (const scale3 of [-1, 1]) {
    build.add(rbox(winner + 0.08, 0.14, 0.12, 0.03), TIMBER, 0, height - 0.07, scale3 * (distance / 2 + 0.01));
    build.add(rbox(0.12, 0.14, distance + 0.08, 0.03), TIMBER, scale3 * (winner / 2 + 0.01), height - 0.07, 0);
    build.add(rbox(winner, 0.1, 0.1, 0.03), TIMBER, 0, 0.15, scale3 * (distance / 2 + 0.01));
    build.add(rbox(0.1, 0.1, distance, 0.03), TIMBER, scale3 * (winner / 2 + 0.01), 0.15, 0);
    // a post in the middle of each long wall
    build.add(rbox(0.12, height - 0.2, 0.1, 0.03), TIMBER, -0.7, height / 2, scale3 * (distance / 2 + 0.01));
  }
  // the sliding door on the north side, where the dark panel is on Low: two boards in a frame, and a pull
  const dx = 0.8, dz = -distance / 2 - 0.03;
  build.add(rbox(1.04, 0.1, 0.08, 0.025), TIMBER, dx, 1.35, dz);
  for (const scale4 of [-1, 1]) build.add(rbox(0.08, 1.35, 0.08, 0.025), TIMBER, dx + scale4 * 0.5, 0.675, dz);
  for (const scale5 of [-1, 1]) {
    build.add(rbox(0.43, 1.24, 0.05, 0.02), 0x7A5A3A, dx + scale5 * 0.22, 0.68, dz - 0.01);
    for (const y of [0.4, 0.95]) build.add(rbox(0.43, 0.04, 0.02, 0.008), shade(0x7A5A3A, 0.8), dx + scale5 * 0.22, y, dz - 0.04);
  }
  build.add(K.dot, IRON, dx - 0.06, 0.7, dz - 0.05, null, [0.025, 0.06, 0.02]);
  // paper windows: one on the south wall, one on the east
  window(build, -0.15, 1.05, distance / 2 + 0.035, 0, 1.0);
  window(build, winner / 2 + 0.035, 1.05, 0.25, Math.PI / 2, 0.8);
  window(build, 1.25, 1.05, distance / 2 + 0.035, 0, 0.6);
  // the thatch: eaves first, then the tiers up to the top
  const rot: [number, number, number] = [0, Math.PI / 4, 0];
  const base = 1.9;
  build.add(facets(roofR(0.22) + 0.12, roofR(0) + 0.06, 0.24), shade(THATCH, 1.12), 0, base + 0.1, 0, rot, ROOF);
  build.add(facets(roofR(0) + 0.06, roofR(0) + 0.04, 0.04), shade(THATCH, 0.7), 0, base - 0.04, 0, rot, ROOF);
  TIERS.forEach((y0, i) => {
    const y1 = i + 1 < TIERS.length ? TIERS[i + 1] + 0.06 : 1.9;
    build.add(facets(roofR(y1), roofR(y0) + 0.1, y1 - y0), i % 2 ? shade(THATCH, 1.05) : THATCH, 0, base + (y0 + y1) / 2, 0, rot, ROOF);
    // the straw's cut ends, paler, along the tier's edge, and the shadow under it
    build.add(facets(roofR(y0 + 0.07) + 0.105, roofR(y0) + 0.105, 0.07), shade(THATCH, 1.14), 0, base + y0 + 0.035, 0, rot, ROOF);
    if (i) build.add(facets(roofR(y0 + 0.02) + 0.03, roofR(y0 - 0.05) + 0.02, 0.07), shade(THATCH, 0.72), 0, base + y0 - 0.015, 0, rot, ROOF);
  });
  // a knot of straw bound at the top
  build.add(K.dome, shade(THATCH, 0.85), 0, base + 1.84, 0, null, [0.15, 0.13, 0.13]);
  return build;
}
/** Snow on the thatch's upper tiers, for winter (on Low, the roof's cap turns white). */
export function farmhouseSnow() {
  const build = new Build(), rot: [number, number, number] = [0, Math.PI / 4, 0], base = 1.9;
  // a skin over each of the top two tiers, just proud of it and following its edge
  TIERS.slice(2).forEach((y0, i) => {
    const y1 = i ? 1.9 : TIERS[3] + 0.06;
    build.add(facets(roofR(y1) + 0.03, roofR(y0) + 0.14, y1 - y0), SNOW, 0, base + (y0 + y1) / 2 + 0.03, 0, rot, ROOF);
  });
  build.add(K.dome, SNOW, 0, base + 1.9, 0, null, [0.18, 0.1, 0.16]);
  return build;
}
/** A paper window `w` wide in the wall at (x, y, z), turned `ry`: a timber frame, white paper and a lattice. */
function window(build: Build, x: number, y: number, z: number, ry: number, width: number) {
  const height = 0.62, build2 = new Build(), dark = 0x4A2E1E;
  build2.add(rbox(width + 0.12, height + 0.12, 0.05, 0.02), TIMBER, 0, 0, 0);
  build2.add(rbox(width, height, 0.04, 0.01), 0xF4EBD6, 0, 0, 0.01);
  for (let i = 1; i < Math.round(width / 0.2); i++) build2.add(rbox(0.018, height, 0.03, 0.005), dark, -width / 2 + i * width / Math.round(width / 0.2), 0, 0.025);
  for (const dy of [-height / 6, height / 6]) build2.add(rbox(width, 0.018, 0.03, 0.005), dark, 0, dy, 0.025);
  build2.add(rbox(width + 0.2, 0.05, 0.1, 0.02), TIMBER, 0, -height / 2 - 0.08, 0.03);
  build.addAll(build2, at(x, y, z, ry));
}

/** The water wheel's posts and axle (they stand still while it turns), its middle at (0, `y`, 0), the axle along z. */
export function wheelStand(y: number) {
  const build = new Build();
  build.add(tube(0.06, 0.06, 1.0, 8), IRON, 0, y, 0, [Math.PI / 2, 0, 0]);
  for (const scale2 of [-1, 1]) {
    build.add(tube(0.06, 0.075, y + 0.05, 8), TIMBER, 0, (y + 0.05) / 2, scale2 * 0.45);
    build.add(rbox(0.18, 0.12, 0.16, 0.03), shade(TIMBER, 0.85), 0, y, scale2 * 0.45);
    build.add(K.dome, shade(TIMBER, 1.2), 0, y + 0.06, scale2 * 0.45, null, [0.08, 0.04, 0.07]);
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
    build.add(rim, wood, 0, 0, z, null, [1.02, 1.02, 1]);
    build.add(rim, wood, 0, 0, z, null, [0.8, 0.8, 1]);
    for (let i = 0; i < 4; i++) build.add(rbox(1.6, 0.07, 0.06, 0.02), shade(wood, 0.92), 0, 0, z, [0, 0, i / 4 * Math.PI + Math.PI / 8]);
  }
  for (let i = 0; i < 16; i++) {
    const angle = i / 16 * Math.PI * 2, cosine = Math.cos(angle), sine = Math.sin(angle);
    build.add(rbox(0.46, 0.045, 0.42, 0.015), blade, cosine, sine, 0, [0, 0, angle]);
    // the bucket: a lip turned back at the blade's end, with the sides closed
    const angle2 = angle + Math.PI / 2, lx = cosine * 1.21 + Math.cos(angle2) * 0.06, ly = sine * 1.21 + Math.sin(angle2) * 0.06;
    build.add(rbox(0.04, 0.13, 0.42, 0.012), shade(blade, 0.85), lx, ly, 0, [0, 0, angle]);
  }
  build.add(tube(0.16, 0.16, 0.5, 10), TIMBER, 0, 0, 0, [Math.PI / 2, 0, 0]);
  for (const z of [-0.2, 0.2]) build.add(K.ring, IRON, 0, 0, z, null, [0.165, 0.165, 0.3]);
  build.add(K.ring, IRON, 0, 0, 0, null, [0.165, 0.165, 0.3]);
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
    build.add(tube(0.05, 0.065, 1.6, 8), wood, scale2 * post, 0.8, 0);
    build.add(K.dome, shade(wood, 1.3), scale2 * post, 1.6, 0, null, [0.05, 0.03, 0.05]);
    // a strut braced against it
    build.add(tube(0.035, 0.04, 1.2, 6), shade(wood, 0.9), scale2 * (post + 0.18), 0.56, 0, [0, 0, scale2 * 0.33]);
    for (const y of [railY - 0.03, railY + 0.03]) build.add(K.ring, ROPE, scale2 * post, y, 0, [Math.PI / 2, 0, 0], [0.07, 0.07, 0.25]);
  }
  build.add(tube(0.045, 0.05, post * 2 + 0.2, 8), wood, 0, railY, 0, [0, 0, Math.PI / 2]);
  for (const x of xs) {
    // two bunches either side of the rail, spreading apart as they hang
    for (const scale3 of [-1, 1]) {
      build.add(tube(0.06, 0.1, 0.8, 7), scale3 > 0 ? gold : shade(gold, 0.93), x, railY - 0.43, scale3 * 0.09, [-scale3 * 0.2, 0, 0]);
      // the seed heads' ends, darker, at the bottom of each bunch
      build.add(K.dome, shade(gold, 0.8), x, railY - 0.82, scale3 * 0.17, [Math.PI - scale3 * 0.2, 0, 0], [0.095, 0.05, 0.095]);
    }
    // folded over the rail, and bound under it
    build.add(K.ball, shade(gold, 0.97), x, railY + 0.02, 0, null, [0.075, 0.05, 0.11]);
    build.add(K.ring, shade(gold, 0.7), x, railY - 0.1, 0, [Math.PI / 2, 0, 0], [0.13, 0.11, 0.3]);
  }
  return build;
}

// ---------- the ways ----------
/** A run of stone kerb `len` long (along z) and `h` high: rounded blocks about 0.9 long, end to end. */
export function kerb(len: number, width: number, height: number, color: number) {
  const build = new Build(), count2 = Math.max(1, Math.round(len / 0.9)), sl = len / count2;
  for (let i = 0; i < count2; i++) build.add(rbox(width, height, +(sl - 0.03).toFixed(3), 0.035), color, 0, height / 2, -len / 2 + sl * (i + 0.5));
  return build;
}
/** Pebbles along both banks of a stream `len` long (along x), `w` wide. */
export function pebbles(len: number, width: number) {
  const build = new Build();
  for (let x = -len / 2 + 0.3, i = 0; x < len / 2 - 0.2; x += 0.62, i++) {
    for (const scale2 of [-1, 1]) build.add(K.ball, i % 2 ? 0x9AA4AC : 0xB9C2C9, x + scale2 * 0.15, 0.02, scale2 * (width / 2 + 0.04), null, [0.09, 0.05, 0.07]);
  }
  return build;
}
/**
 * The bridge to the farm door, `w` long (along x) and `d` wide, its deck's top at `top`: boards laid across it on two
 * beams, and rounded rails `railY` up on posts at either end, with caps on the posts.
 */
export function bridge(width: number, distance: number, top: number, posts: number[], railY: number) {
  const build = new Build(), wood = 0xB0724A, rail = 0x8A5A3B;
  build.add(rbox(width - 0.04, 0.08, distance - 0.1, 0.02), shade(wood, 0.55), 0, top - 0.1, 0);
  for (const scale2 of [-1, 1]) build.add(rbox(width, 0.14, 0.12, 0.03), rail, 0, top - 0.09, scale2 * (distance / 2 - 0.06));
  const count2 = Math.round(width / 0.2), pw = width / count2;
  for (let i = 0; i < count2; i++) build.add(rbox(+(pw - 0.025).toFixed(3), 0.05, distance, 0.015), wood, -width / 2 + pw * (i + 0.5), top - 0.025, 0);
  for (const scale3 of [-1, 1]) {
    const z = scale3 * (distance / 2 - 0.04);
    build.add(tube(0.04, 0.04, width + 0.06, 8), rail, 0, railY, z, [0, 0, Math.PI / 2]);
    build.add(tube(0.025, 0.025, width, 6), rail, 0, top + 0.2, z, [0, 0, Math.PI / 2]);
    for (const x of posts) {
      build.add(tube(0.045, 0.05, railY - top + 0.04, 8), rail, x, (railY + top) / 2 + 0.02, z);
      build.add(K.ball, shade(rail, 1.15), x, railY + 0.07, z, null, [0.055, 0.05, 0.055]);
      build.add(K.dot, shade(rail, 1.15), x, railY + 0.13, z, null, 0.02);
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
  const lean = (into: Build, geo: BufferGeometry, first: number, radius: number, height: number, left: number, sx: number, sz: number) => {
    const one = new Build().add(geo, 0, 0, Math.cos(left) * height / 2, radius + Math.sin(left) * height / 2, [left, 0, 0], [sx, height, sz]);
    into.addAll(one, at(0, 0, 0, Math.PI / 2 - first));
  };
  for (let i = 0; i < 6; i++) {
    const angle = i / 6 * Math.PI * 2, radius = 0.09, left = 0.16, height = 0.66;
    lean(stalks, cone, angle, radius, height, left, 0.035, 0.035);
    // a leaf arching further out between them, bent the way it faces
    lean(stalks, blade, angle + Math.PI / 6, 0.12, 0.46, 0.5, 0.045, 0.014);
    // the seed heads hang off the stalk's tip, drooping further out and down
    const ty = Math.cos(left) * height, tz = radius + Math.sin(left) * height, one = new Build();
    for (let index = 0; index < 3; index++) one.add(K.dot, 0, 0, ty - index * index * 0.03, tz + 0.03 + index * 0.045, [0.5 + index * 0.45, 0, 0], [0.024, 0.052, 0.024]);
    heads.addAll(one, at(0, 0, 0, Math.PI / 2 - angle));
  }
  return { stalks: pack(stalks.pieces), heads: pack(heads.pieces) };
}

/** The pallet the farmer stacks bags on, its top 0.06 up: slats across three bearers. */
export function pallet(width: number, distance: number) {
  const build = new Build(), wood = 0x8A5A3B;
  for (const scale2 of [-1, 0, 1]) build.add(rbox(width, 0.035, 0.09, 0.012), shade(wood, 0.82), 0, 0.0175, scale2 * (distance / 2 - 0.045));
  for (let i = 0; i < 5; i++) build.add(rbox(0.13, 0.025, distance, 0.01), wood, -width / 2 + 0.065 + i * (width - 0.13) / 4, 0.0475, 0);
  return build;
}

// ---------- the shed's little drawings ----------
/** What's drawn on the shed's cloth, its sign and the labels on its sacks, in place of emoji. */
export type FarmIcon = 'sprig' | 'leaves' | 'fish' | 'spring';
/** Draws icon `kind` `s` pixels across with its middle at (x, y). */
export function farmIcon(context: CanvasRenderingContext2D, kind: FarmIcon, x: number, y: number, scale2: number) {
  context.save();
  context.translate(x, y);
  context.scale(scale2 / 64, scale2 / 64);
  context.lineCap = 'round'; context.lineJoin = 'round';
  ICONS[kind](context);
  context.restore();
}
/** A pointed leaf from (0, 0) to (0, -len), `w` wide, with a vein down its middle. */
function leaf(context: CanvasRenderingContext2D, len: number, width: number, fill: string, vein: string) {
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
      leaf(context, 20, 10, '#5E9B3E', '#3F7A34');
      context.restore();
    }
    context.save(); context.translate(12, -24); context.rotate(0.5); leaf(context, 14, 7, '#7DB84F', '#3F7A34'); context.restore();
  },
  /** Two fallen leaves, orange and brown (compost). */
  leaves(context) {
    context.save(); context.translate(-6, 20); context.rotate(-0.6); leaf(context, 40, 20, '#E0812E', '#9A4E1E'); context.restore();
    context.save(); context.translate(8, 22); context.rotate(0.5); leaf(context, 36, 18, '#B8642C', '#7A3A16'); context.restore();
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
