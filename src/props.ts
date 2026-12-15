// The market's props on High graphics (graphics.ts), built with the kit (kit.ts) the way the people are: rounded
// boards and posts, little details (rope lashings, end grain, crushed ice, a bell), painted and baked. Each one
// builds a `Build` around its own middle; the module that owns the prop puts it in place beside its Low version.
// Call these inside `quietly` (kit.ts), so building them never touches the game's luck.
import { ExtrudeGeometry, Shape, TorusGeometry } from 'three';
import { Build, jitter, K, quietly, rbox, shade, tube } from './kit';
import { C } from './palette';

export const WOOD = { deck: C.deck, deck2: C.deck2, dark: C.timber, log: C.log, post: C.post, end: C.endGrain };
const ROPE = C.rope, IRON = C.iron, SNOW = C.snow;

// ---------- the dock ----------
/**
 * A deck of boards `w` wide (along x) and `d` deep, its top at `top`, laid out exactly like the painted deck on Low
 * (world.ts planks): rows of boards in two alternating shades, one joint per row in each 4 m stretch, in the same
 * places. The boards are real, with rounded edges and thin gaps over a dark frame.
 */
export function deckBoards(width: number, distance: number, top: number, rx: number, ry: number) {
  const build = new Build(), rows = 8 * ry, rw = distance / rows, span = width / rx, height = 0.08;
  build.add(rbox(width, 0.2, distance, 0.02), WOOD.dark, 0, top - height - 0.08, 0);
  for (let row = 0; row < rows; row++) {
    // the painted texture's rows run from the far (-z) edge, and its joint in row i sits (i * 97 + 40) / 256 of the way along
    const z = -distance / 2 + rw * (row + 0.5), i = row % 8, joint = (i * 97 + 40) % 256 / 256 * span;
    const cuts = [-width / 2];
    for (let x = -width / 2 + joint; x < width / 2 - 0.05; x += span) if (x > -width / 2 + 0.05) cuts.push(x);
    cuts.push(width / 2);
    for (let index = 0; index + 1 < cuts.length; index++) {
      const len = +(cuts[index + 1] - cuts[index] - 0.03).toFixed(3);
      build.add(rbox(len, height, +(rw - 0.03).toFixed(3), 0.02), i % 2 ? WOOD.deck : WOOD.deck2, (cuts[index] + cuts[index + 1]) / 2, top - height / 2, z);
    }
  }
  return build;
}

/** A piling standing in the water, `h` above it: a rounded log, its end grain on top, lashed with rope. */
export function piling(height: number) {
  const build = new Build();
  build.add(tube(0.17, 0.19, height, 8), WOOD.post, 0, height / 2, 0);
  build.add(K.dome, WOOD.end, 0, height, 0, null, [0.17, 0.05, 0.17]);
  for (const y of [height - 0.18, height - 0.27]) build.add(K.ring, ROPE, 0, y, 0, [Math.PI / 2, 0, 0], [0.185, 0.185, 0.3]);
  return build;
}
/** Snow on top of a piling, for winter. */
export const pilingSnow = (height: number) => new Build().add(K.dome, SNOW, 0, height + 0.02, 0, null, [0.2, 0.09, 0.2]);

/** An iron mooring bollard: a short post with a mushroom top. */
export function bollard() {
  return new Build()
    .add(tube(0.08, 0.1, 0.24, 8), IRON, 0, 0.12, 0)
    .add(K.ball, IRON, 0, 0.26, 0, null, [0.13, 0.06, 0.13])
    .add(tube(0.14, 0.14, 0.03, 8), shade(IRON, 0.8), 0, 0.015, 0);
}
/** A coil of rope lying on the deck. */
export function ropeCoil() {
  const build = new Build();
  for (let i = 0; i < 3; i++) build.add(K.ring, shade(ROPE, 1 - i * 0.05), 0, 0.03 + i * 0.045, 0, [Math.PI / 2, 0, 0], [0.24 - i * 0.03, 0.24 - i * 0.03, 0.35]);
  return build;
}
const buoyArc = quietly(() => new TorusGeometry(0.26, 0.07, 6, 4, Math.PI / 2));
/** A life ring, red and white, standing on edge (in the x-y plane). */
export function lifeRing() {
  const build = new Build();
  for (let i = 0; i < 4; i++) build.add(buoyArc, i % 2 ? 0xFFFFFF : C.tomato, 0, 0, 0, [0, 0, i * Math.PI / 2]);
  return build;
}

/**
 * A fence log `h` tall standing on the ground: rounded on top, its end grain showing, lashed to the next with rope.
 * `toNext` is the gap to the next log along the fence (in the direction `along`, x or z), or 0 for the last one.
 */
export function fenceLog(height: number, toNext: number, along: 'x' | 'z') {
  const build = new Build(), radius = 0.15;
  build.add(tube(radius * 0.93, radius * 1.08, height, 8, true), shade(WOOD.log, jitter(0.92, 1.06)), 0, height / 2, 0);
  build.add(K.dome, WOOD.end, 0, height, 0, null, [radius * 0.93, 0.07, radius * 0.93]);
  for (const y of [0.32, 0.62]) {
    build.add(K.ring, ROPE, 0, y, 0, [Math.PI / 2, 0, 0], [radius * 1.02, radius * 1.02, 0.25]);
    if (toNext) {
      const rot: [number, number, number] = along === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
      const off = toNext / 2;
      build.add(K.post, ROPE, along === 'x' ? off : 0, y, along === 'z' ? off : 0, rot, [0.022, toNext - radius * 1.6, 0.022]);
    }
  }
  return build;
}
/** Snow on a fence log's top. */
export const logSnow = (height: number) => new Build().add(K.dome, SNOW, 0, height + 0.02, 0, null, [0.16, 0.08, 0.16]);

// ---------- ice ----------
/** Three shapes of ice floe, each about 1 across: a slab with rounded edges, and a cushion of snow on top. */
export const FLOES = quietly(() => [0, 1, 2].map(() => {
  const shape = new Shape(), count = 7 + Math.floor(jitter(0, 3));
  for (let i = 0; i < count; i++) {
    const angle = i / count * Math.PI * 2 + jitter(-0.2, 0.2), radius = jitter(0.78, 1.0);
    if (i) shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius); else shape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  const slab = new ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.07, bevelSegments: 1, curveSegments: 1 });
  slab.rotateX(-Math.PI / 2);
  const build = new Build().add(slab, 0xD8EEF6, 0, -0.06, 0);
  build.add(K.dome, 0xF7FBFD, jitter(-0.15, 0.15), 0.1, jitter(-0.15, 0.15), [0, jitter(0, 3), 0], [0.62, 0.12, 0.5]);
  return build;
}));

// ---------- the counters ----------
/**
 * A fish stall's counter `len` long (along x), its customers on the +z side: a white body with slats and a band of
 * colour down the front, a plinth, a rounded top in `top`'s colour (its surface 0.94 up, where the stock sits), mounds of
 * crushed ice at the ends and a brass bell.
 */
export function stall(len: number, depth: number, topC: number) {
  const build = new Build(), body = C.enamel, y0 = 0.04;
  build.add(rbox(len - 0.06, 0.1, depth - 0.06, 0.03), 0xB8C6CF, 0, y0 + 0.05, 0);
  build.add(rbox(len, 0.76, depth, 0.05), body, 0, y0 + 0.1 + 0.38, 0);
  const count = Math.max(3, Math.round(len / 0.32)), sw = len / count;
  for (let i = 0; i < count; i++) {
    build.add(rbox(+(sw - 0.04).toFixed(3), 0.5, 0.04, 0.015), i % 2 ? 0xDDE9F0 : 0xF2F7FA, -len / 2 + sw * (i + 0.5), y0 + 0.42, depth / 2 + 0.01);
  }
  build.add(rbox(len + 0.02, 0.09, 0.05, 0.02), topC, 0, y0 + 0.74, depth / 2 + 0.015);
  build.add(rbox(len + 0.1, 0.08, depth + 0.1, 0.035), topC, 0, 0.9, 0);
  build.add(rbox(len + 0.12, 0.025, 0.05, 0.012), shade(topC, 1.15), 0, 0.93, depth / 2 + 0.04);
  for (const scale of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      build.add(K.dot, i % 3 ? 0xF4FAFD : 0xD5ECF5, scale * (len / 2 - 0.16 + jitter(-0.1, 0.08)), 0.95 + jitter(0, 0.03),
        jitter(-depth / 2 + 0.12, depth / 2 - 0.12), [jitter(0, 3), jitter(0, 3), 0], [jitter(0.05, 0.08), 0.035, jitter(0.05, 0.08)]);
    }
  }
  // the bell on the customers' corner
  build.add(tube(0.05, 0.05, 0.015, 10), 0x7A5A2A, len / 2 - 0.12, 0.95, depth / 2 - 0.12);
  build.add(K.dome, C.gold, len / 2 - 0.12, 0.955, depth / 2 - 0.12, null, [0.045, 0.05, 0.045]);
  build.add(K.dot, C.gold, len / 2 - 0.12, 1.01, depth / 2 - 0.12, null, 0.012);
  return build;
}

/**
 * The frame round the price board (`w` by `h`, its middle at 0, `y`), its posts `post` apart down to the ground, and a
 * little red roof over it, so it reads as the market's sign.
 */
export function signFrame(width: number, height: number, y: number, post: number) {
  const build = new Build(), wood = C.frame, time = 0.07;
  for (const scale of [-1, 1]) {
    build.add(rbox(width + time * 2, time, 0.1, 0.025), wood, 0, y + scale * (height / 2 + time / 2), 0);
    build.add(rbox(time, height, 0.1, 0.025), wood, scale * (width / 2 + time / 2), y, 0);
    build.add(tube(0.05, 0.06, y + height / 2 + 0.1, 8), wood, scale * post / 2, (y + height / 2 + 0.1) / 2, -0.06);
    build.add(rbox(0.16, 0.08, 0.16, 0.025), shade(wood, 0.8), scale * post / 2, 0.04, -0.06);
  }
  const ry = y + height / 2 + time + 0.08, pitch = 0.42;
  for (const scale2 of [-1, 1]) {
    build.add(rbox(width + 0.5, 0.05, 0.3, 0.02), C.red, 0, ry + 0.05, scale2 * 0.12, [scale2 * pitch, 0, 0]);
  }
  build.add(tube(0.035, 0.035, width + 0.52, 8), shade(C.red, 0.75), 0, ry + 0.115, 0, [0, 0, Math.PI / 2]);
  for (const scale3 of [-1, 1]) build.add(K.dot, C.gold, scale3 * (width / 2 + 0.26), ry + 0.115, 0, null, 0.05);
  return build;
}
/** Snow on the sign's roof, for winter. */
export function signSnow(width: number, height: number, y: number) {
  const build = new Build(), ry = y + height / 2 + 0.07 + 0.08;
  for (const scale of [-1, 1]) build.add(rbox(width + 0.44, 0.04, 0.26, 0.02), SNOW, 0, ry + 0.09, scale * 0.115, [scale * 0.42, 0, 0]);
  return build;
}

/** The chopping bench (its top `y` up): rounded legs on little feet, rails, a towel over the side, and a rope bucket handle. */
export function bench(y: number) {
  const build = new Build(), wood = C.post, dark = C.bark;
  build.add(rbox(1.4, 0.1, 1.0, 0.035), wood, 0, y, 0);
  for (const [dx, dz] of [[-0.6, -0.42], [0.6, -0.42], [-0.6, 0.42], [0.6, 0.42]]) {
    build.add(tube(0.045, 0.055, y - 0.05, 8), dark, dx, (y - 0.05) / 2, dz);
    build.add(K.dome, shade(dark, 0.8), dx, 0, dz, null, [0.07, 0.03, 0.07]);
  }
  for (const scale of [-1, 1]) build.add(rbox(1.2, 0.05, 0.05, 0.018), dark, 0, 0.16, scale * 0.42);
  for (const scale2 of [-1, 1]) build.add(rbox(0.05, 0.05, 0.8, 0.018), dark, scale2 * 0.6, 0.16, 0);
  // a striped towel over the front edge
  build.add(rbox(0.32, 0.012, 0.18, 0.005), C.paper, 0.38, y + 0.056, 0.42);
  build.add(rbox(0.32, 0.22, 0.012, 0.005), C.paper, 0.38, y - 0.06, 0.51);
  for (const dy of [-0.13, -0.05]) build.add(rbox(0.322, 0.025, 0.014, 0.005), C.tomato, 0.38, y + dy, 0.511);
  return build;
}

/** The ice tray the fish slices are piled on: a steel tray with a lip, crushed ice round the edges. */
export function iceTray(width: number) {
  const build = new Build(), steel = C.steel;
  build.add(rbox(width, 0.04, width, 0.015), steel, 0, 0.02, 0);
  for (const scale of [-1, 1]) {
    build.add(rbox(width, 0.08, 0.04, 0.015), shade(steel, 1.1), 0, 0.05, scale * (width / 2 - 0.02));
    build.add(rbox(0.04, 0.08, width, 0.015), shade(steel, 1.1), scale * (width / 2 - 0.02), 0.05, 0);
  }
  for (let i = 0; i < 28; i++) {
    const side = i % 4, time = jitter(-width / 2 + 0.1, width / 2 - 0.1), entry = width / 2 - jitter(0.07, 0.13);
    const x = side < 2 ? time : (side === 2 ? entry : -entry), z = side < 2 ? (side ? entry : -entry) : time;
    build.add(K.dot, i % 3 ? 0xF4FAFD : 0xD5ECF5, x, 0.045, z, [jitter(0, 3), jitter(0, 3), 0], [jitter(0.04, 0.07), 0.03, jitter(0.04, 0.07)]);
  }
  return build;
}

/** Leaves (or petals) scattered over a `w` by `d` patch, `n` of them in `colors`, lying flat just over `y`. */
export function scatter(width: number, distance: number, y: number, count: number, colors: number[], skip?: (x: number, z: number) => boolean) {
  const build = new Build();
  for (let i = 0; i < count; i++) {
    const x = jitter(-width / 2, width / 2), z = jitter(-distance / 2, distance / 2);
    if (skip?.(x, z)) continue;
    build.add(K.dot, colors[i % colors.length], x, y, z, [0, jitter(0, 6), 0], [jitter(0.1, 0.15), 0.008, jitter(0.055, 0.08)]);
  }
  return build;
}
