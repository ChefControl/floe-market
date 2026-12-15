// The crooner's look, worn over a Person: a heartbroken sushi chef, run out of his kitchen in his whites. A white
// double-breasted jacket down to his knees, the chefs' red neckerchief knotted at the front, their puffy toque, black
// hair poking out under it, and a bunch of wilting flowers in a paper cone in his other hand.
// Swapped in while the player stands in the rain outside her house.
import { CylinderGeometry, Matrix4, Mesh, Quaternion, SphereGeometry, Vector3, type BufferGeometry, type Object3D } from 'three';
import type { Person } from './characters';
import { isHigh, onQuality } from './graphics';
import { Build, K, quietly, rbox, shade, tube } from './kit';
import { C } from './palette';
import { addTurned } from './propsMachines';
import { G, mat } from './render';

/** The chefs' own colours (characters.ts): their whites, cloth buttons, neckerchief and hair. */
const SKIN = 0xE0A97F, WHITES = 0xF4F6F8, BUTTON = 0xB8C0C8, SCARF = 0xE5484D, HAIR = 0x1E1B1A;
/** The flowers' stems and leaves, and the tulips' lilac. */
const STEM = 0x4E7A3A, LILAC = 0xB07CC6;

/** A little heavier than the parka: the jacket is this much wider, and the arms sit this much further out. */
const BUILD = 1.1;
/** Head is a 0.2 sphere here; +z is the face. */
const HEAD = { y: 1.03, z: 0.05 };
/** The parka body's radius at height y (it tapers from 0.3 at y 0.3 to 0.22 at y 0.9), scaled to the jacket. */
const bodyR = (y: number) => (0.22 + (0.9 - y) / 0.6 * 0.08) * BUILD;
/** The jacket's front leans out going down by this much. */
const LEAN = Math.atan(0.08 * BUILD / 0.6);
/** The toque, a head chef's height (characters.ts toque(1)): its band's height, and where it starts. */
const TOQUE = { h: 0.18, y: 1.16 };

const [hairGeo, hemGeo] = quietly(() => [
  /** His hair, as the chefs wear it (characters.ts): over the top and the back, under the toque. */
  new SphereGeometry(0.216, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.46),
  /** A band round the jacket (its hems): the sides of a ten-sided drum, sized by its scale. */
  new CylinderGeometry(1, 1, 1, 10, 1, true),
]);

/** A flat piece on the jacket's front, `x` across from the middle, tilted to lie on it. */
function onFront({ second, geo, color, x, y, out = 0.004, rz = 0, scale = [1, 1, 1] }: { second: Build; geo: BufferGeometry; color: number; x: number; y: number; out?: number; rz?: number; scale?: [number, number, number] }) {
  const radius = bodyR(y), z = Math.sqrt(radius * radius - x * x) + out;
  addTurned({ build: second, geo, color, pos: [x, y, z], rot: [-LEAN, Math.asin(x / radius), rz], order: 'YXZ', scale });
}

/** Low's way of drawing him: each piece a mesh of its own, as it always has been, casting a shadow if `cast`. */
function apart({ second, cast }: { second: Build; cast: boolean }) {
  return second.pieces.map(({ geo, c, m }) => {
    const mesh2 = new Mesh(geo, mat(c));
    m.decompose(mesh2.position, mesh2.quaternion, mesh2.scale);
    mesh2.castShadow = cast;
    mesh2.receiveShadow = true;
    return mesh2;
  });
}

/** The bunch, built along its own +y from the end in his fist (0) out to the heads, then set in the hand. */
const STEM_LEN = 0.17, WRAP = { r: 0.075, h: 0.22, tip: -0.05 };
const up = new Vector3(0, 1, 0), turn = new Quaternion();
/** A piece of `geo` at `at`, its +y turned to `dir`, sized by `scale`. */
function along({ second, geo, color, at, dir, scale }: { second: Build; geo: BufferGeometry; color: number; at: Vector3; dir: Vector3; scale: [number, number, number] }) {
  second.pieces.push({ geo, c: color, m: new Matrix4().compose(at, turn.setFromUnitVectors(up, dir), new Vector3(...scale)) });
}

type Flower = 'rose' | 'daisy' | 'tulip';
/** Round the edge of the bunch, then the one in the middle. */
const BUNCH: Flower[] = ['rose', 'daisy', 'tulip', 'daisy', 'rose'];

/**
 * One flower's head, facing along its own +y, its base where the stem ends: a green cup under it, then on High its
 * petals, each a flattened ball tipped out from the middle (a rose's two rings cupped round a tight bud, a daisy's ring
 * laid open round its brown middle, a tulip's six standing up into a cup). Low draws each as one rounded shape.
 */
function bloom({ kind, hi }: { kind: Flower; hi: boolean }) {
  const build2 = new Build();
  build2.add({ geo: K.ball, color: STEM, x: 0, y: 0.004, z: 0, rot: null, scale: [0.018, 0.014, 0.018] });
  /** `n` petals `w` wide and `l` long, `r` out from the middle at height `y`, tipped `tilt` up from lying flat. */
  const ring = ({ count, color, radius, y, tilt, width, left, start = 0 }: { count: number; color: number; radius: number; y: number; tilt: number; width: number; left: number; start?: number }) => {
    for (let i = 0; i < count; i++) {
      const angle = start + i * Math.PI * 2 / count;
      addTurned({ build: build2, geo: K.ball, color, pos: [Math.sin(angle) * radius, y, Math.cos(angle) * radius], rot: [-tilt, angle, 0], order: 'YXZ', scale: [width, 0.006, left] });
    }
  };
  if (kind === 'rose') {
    if (!hi) { build2.add({ geo: K.ball, color: C.red, x: 0, y: 0.03, z: 0, rot: null, scale: [0.04, 0.032, 0.04] }); return build2; }
    build2.add({ geo: K.ball, color: shade(C.red, 0.78), x: 0, y: 0.034, z: 0, rot: null, scale: [0.02, 0.024, 0.02] });
    ring({ count: 5, color: shade(C.red, 0.9), radius: 0.018, y: 0.03, tilt: 1.15, width: 0.022, left: 0.028 });
    ring({ count: 5, color: C.red, radius: 0.032, y: 0.022, tilt: 0.65, width: 0.026, left: 0.034, start: Math.PI / 5 });
  } else if (kind === 'daisy') {
    if (!hi) {
      build2.add({ geo: K.ball, color: C.gold, x: 0, y: 0.012, z: 0, rot: null, scale: [0.05, 0.01, 0.05] });
      build2.add({ geo: K.dot, color: C.timber, x: 0, y: 0.02, z: 0, rot: null, scale: [0.018, 0.01, 0.018] });
      return build2;
    }
    ring({ count: 10, color: C.gold, radius: 0.034, y: 0.012, tilt: 0.2, width: 0.011, left: 0.026 });
    build2.add({ geo: K.dome, color: C.timber, x: 0, y: 0.012, z: 0, rot: null, scale: [0.02, 0.014, 0.02] });
  } else {
    if (!hi) { build2.add({ geo: K.ball, color: LILAC, x: 0, y: 0.035, z: 0, rot: null, scale: [0.028, 0.04, 0.028] }); return build2; }
    ring({ count: 3, color: shade(LILAC, 0.9), radius: 0.012, y: 0.035, tilt: 1.35, width: 0.022, left: 0.04 });
    ring({ count: 3, color: LILAC, radius: 0.018, y: 0.033, tilt: 1.25, width: 0.024, left: 0.042, start: Math.PI / 3 });
  }
  return build2;
}

/**
 * The bunch of flowers in the hand at the end of an arm, hanging down and a little forward: a paper cone gripped by
 * its tip, greenery in its mouth, and five stems fanning out of it, each with its flower on the end. High adds a red
 * ribbon round the cone and leaves round its mouth.
 */
function flowers({ second, hi }: { second: Build; hi: boolean }) {
  const bunch = new Build();
  // the cone, its tip in his fist and its mouth open toward the heads
  bunch.add({ geo: G.cone, color: C.paper, x: 0, y: WRAP.tip + WRAP.h / 2, z: 0, rot: [Math.PI, 0, 0], scale: [WRAP.r, WRAP.h, WRAP.r] });
  const mouth = WRAP.tip + WRAP.h;
  // greenery filling its mouth, that the stems come up through
  bunch.add({ geo: K.dome, color: STEM, x: 0, y: mouth - 0.005, z: 0, rot: null, scale: [WRAP.r * 0.92, 0.03, WRAP.r * 0.92] });
  BUNCH.forEach((kind, i) => {
    // four round the edge and one in the middle, each stem from inside the cone out past its mouth
    const angle = i * Math.PI / 2 + Math.PI / 4, factor = i < 4 ? 0.32 : 0;
    const dir = new Vector3(Math.sin(angle) * factor, 1, Math.cos(angle) * factor).normalize();
    const from = new Vector3(dir.x * 0.02, mouth - 0.08, dir.z * 0.02), to = from.clone().addScaledVector(dir, STEM_LEN);
    along({ second: bunch, geo: K.post, color: STEM, at: from.clone().lerp(to, 0.5), dir, scale: [0.009, STEM_LEN, 0.009] });
    bunch.addAll(bloom({ kind, hi }), new Matrix4().compose(to, turn.setFromUnitVectors(up, dir), new Vector3(1, 1, 1)));
    if (hi && i < 4) {
      const out = new Vector3(Math.sin(angle + Math.PI / 4), 1.2, Math.cos(angle + Math.PI / 4)).normalize();
      along({ second: bunch, geo: K.ball, color: STEM, at: new Vector3(out.x * 0.07, mouth + 0.01, out.z * 0.07), dir: out, scale: [0.018, 0.05, 0.008] });
    }
  });
  if (hi) bunch.add({ geo: K.post, color: C.red, x: 0, y: 0.06, z: 0, rot: null, scale: [0.042, 0.022, 0.042] });
  // in the fist (the hand's ball, below), hanging down and forward
  const hang = new Vector3(0, -0.72, 0.7).normalize();
  second.addAll(bunch, new Matrix4().compose(new Vector3(0, -0.32, 0.01), turn.setFromUnitVectors(up, hang), new Vector3(1, 1, 1)));
}

/**
 * The look in one detail or the other: High adds ears and a nose, the cloth buttons, the jacket's hems, the sleeves'
 * cuffs and the flowers' leaves, all baked into a few meshes. Hidden; returns its meshes.
 */
function build({ person, hi }: { person: Person; hi: boolean }) {
  const shell = new Build(), trim = new Build();
  // the head, with eyebrows raised in the middle, and black hair round the sides and poking out at the front
  trim.add({ geo: G.head, color: SKIN, x: 0, y: HEAD.y, z: HEAD.z });
  trim.add({ geo: hairGeo, color: HAIR, x: 0, y: HEAD.y, z: HEAD.z, rot: [-0.35, 0, 0] });
  for (const scale2 of [-1, 1]) trim.add({ geo: rbox({ width: 0.08, height: 0.024, depth: 0.02, radius: 0.009 }), color: HAIR, x: scale2 * 0.072, y: HEAD.y + 0.058, z: HEAD.z + 0.19, rot: [0, 0, scale2 * -0.3] });
  for (const x of [-0.12, -0.06, 0, 0.06, 0.12]) {
    trim.add({ geo: G.cone, color: HAIR, x, y: 1.135, z: 0.2 - Math.abs(x) * 0.35, rot: [Math.PI - 0.5, 0, -x * 2], scale: [0.03, 0.08, 0.025] });
  }
  if (hi) {
    for (const scale3 of [-1, 1]) trim.add({ geo: K.dot, color: SKIN, x: scale3 * 0.197, y: 1.02, z: 0.045, rot: null, scale: [0.032, 0.048, 0.038] });
    trim.add({ geo: K.dot, color: shade(SKIN, 0.93), x: 0, y: 1.008, z: 0.247, rot: null, scale: [0.03, 0.026, 0.026] });
  }

  // the toque: its band and the puff on top
  shell.add({ geo: G.cyl, color: WHITES, x: 0, y: TOQUE.y + TOQUE.h / 2, z: 0.03, rot: null, scale: [0.19, TOQUE.h, 0.19] });
  shell.add({ geo: G.sphere, color: WHITES, x: 0, y: TOQUE.y + TOQUE.h + 0.08, z: 0.03, rot: null, scale: [0.25, 0.16, 0.25] });

  // the jacket, rounded over at the shoulders and down to his knees, its front crossed over and buttoned double
  shell.add({ geo: G.body, color: WHITES, x: 0, y: 0.6, z: 0, rot: null, scale: [BUILD, 1, BUILD] });
  shell.add({ geo: K.dome, color: WHITES, x: 0, y: 0.9, z: 0, rot: null, scale: [0.22 * BUILD, 0.092, 0.22 * BUILD] });
  shell.add({ geo: tube({ top: 0.33, bottom: 0.37, height: 0.2, sides: 10, open: true }), color: WHITES, x: 0, y: 0.21, z: 0 });
  onFront({ second: trim, geo: rbox({ width: 0.012, height: 0.5, depth: 0.012, radius: 0.005 }), color: shade(WHITES, 0.88), x: 0.1, y: 0.6, out: 0.006 });
  // the neckerchief round his neck, knotted at the front, its ends hanging down
  trim.add({ geo: G.hood, color: SCARF, x: 0, y: 0.88, z: 0.02, rot: [Math.PI / 2, 0, 0], scale: 1.15 });
  onFront({ second: trim, geo: K.ball, color: SCARF, x: 0, y: 0.84, out: 0.03, rz: 0, scale: [0.04, 0.035, 0.03] });
  for (const scale4 of [-1, 1]) onFront({ second: trim, geo: G.cone, color: SCARF, x: scale4 * 0.03, y: 0.77, out: 0.02, rz: Math.PI + scale4 * 0.35, scale: [0.04, 0.12, 0.012] });
  if (hi) {
    for (const x of [-0.06, 0.06]) for (const y of [0.7, 0.6, 0.5]) onFront({ second: trim, geo: K.dot, color: BUTTON, x, y, out: 0.008, rz: 0, scale: [0.017, 0.017, 0.01] });
    const hem = 0.3 * BUILD + 0.006;
    shell.add({ geo: hemGeo, color: shade(WHITES, 0.92), x: 0, y: 0.325, z: 0, rot: null, scale: [hem, 0.04, hem] });
    shell.add({ geo: hemGeo, color: shade(WHITES, 0.92), x: 0, y: 0.12, z: 0, rot: null, scale: [0.373, 0.03, 0.373] });
  }

  const meshes: Object3D[] = hi ? [shell.mesh(), trim.mesh({ cast: false })] : [...apart({ second: shell, cast: true }), ...apart({ second: trim, cast: false })];
  person.body.add(...meshes);
  // white sleeves down to the hands; the flowers in the hand of the arm that isn't wiping his tears (rain.ts)
  person.arms.forEach((group, i) => {
    const arm = new Build();
    arm.add({ geo: K.ball, color: WHITES, x: 0, y: -0.005, z: 0, rot: null, scale: [0.07, 0.066, 0.07] });
    arm.add({ geo: tube({ top: 0.066, bottom: 0.058, height: 0.3, sides: 8, open: true }), color: WHITES, x: 0, y: -0.14, z: 0 });
    if (hi) arm.add({ geo: tube({ top: 0.063, bottom: 0.063, height: 0.03, sides: 8 }), color: shade(WHITES, 0.9), x: 0, y: -0.275, z: 0 });
    arm.add({ geo: K.ball, color: SKIN, x: 0, y: -0.315, z: 0.004, rot: null, scale: [0.05, 0.056, 0.05] });
    if (i) flowers({ second: arm, hi });
    const ms = hi ? [arm.mesh()] : apart({ second: arm, cast: true });
    group.add(...ms);
    meshes.push(...ms);
  });
  for (const meshe of meshes) meshe.visible = false;
  return meshes;
}

/** Builds the crooner's look onto `p`, hidden; returns a switch between it and their own clothes. */
export function singerLook(person: Person) {
  const side = person.arms.map(group => Math.sign(group.position.x));
  // (their body, head and arms, the hood and the rest of the season's clothes come off with p.disguised)
  const low = quietly(() => build({ person, hi: false })), high = quietly(() => build({ person, hi: true }));
  let wearing = false;
  const show = () => {
    const enabled = isHigh();
    for (const object of low) object.visible = wearing && !enabled;
    for (const object2 of high) object2.visible = wearing && enabled;
  };
  onQuality(show);

  /** Wears the crooner's look (true) or the player's own clothes (false). */
  return (on: boolean) => {
    wearing = on;
    show();
    person.disguised = on;
    person.wear();
    person.arms.forEach((group, i) => { group.position.x = side[i] * person.armSpread * (on ? BUILD : 1); });
  };
}
