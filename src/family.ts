// The Family's three in the Undertow (stage 3), built like Mr. Fugu (fugu.ts): his legs, a coat over the body, lapels and
// a collar, arms, and a sea creature for a head, from the same plain shapes in flat colours. Slick Eddie, a moray eel in
// a purple suit and a small pork-pie hat, fixes fights; Hammerhead Harry, a hammerhead in pinstripes and a fedora, lends
// chips; Three-Card Tommy, a catfish in tweed and a flat cap with the queen tucked in its band, runs the monte. As on
// their rap sheets (the Undertow Files). Each stands at his booth, breathes, turns his head to whoever's in front of
// him, and bobs his head to his words as he talks (chatter.ts).
import { BufferGeometry, CylinderGeometry, DoubleSide, Group, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, RepeatWrapping, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { apart, compact, detail, dice, quietly } from './kit';
import { castsWhenSeen } from './levelCull';
import { canvasTex, copyGeo, G, mesh, paint, painted } from './render';
import type { XZ } from './util';

export type Host = 'eddie' | 'harry' | 'tommy';

const GOLD = 0xF2C14E, SHADES = 0x15181D, TROUSERS = 0x24242C, SHOES = 0x15151A;
/** High's finer things' colours: a trouser's crease (a shade lighter) and cuff, a shoe's sole, a pocket square. */
const CREASE = 0x34343F, CUFF = 0x2C2C36, SOLE = 0x0A0A0C, POCKET = 0xF2EEE2;
/** The coat's front, `y` up: how far out of his middle (it's a cone, 0.3 round at the hem to 0.22 at the top, made a
 *  little deeper). */
const coatAt = (y: number) => (0.3 - (y - 0.3) / 0.6 * 0.08) * 1.05;
/** The dice High's finer pieces and each version's shapes are made on (flatten, below): their own, off the game's luck. */
const shapeDice = dice(0x5AD0F), fineDice = dice(0xF1AE);
/** High's finer pieces' materials, their own (render.ts' shared ones are made when they always were). */
const fineMats = new Map<number, MeshLambertMaterial>();
const [cuffGeo, hemGeo, trouserGeo, cuffRingGeo] = apart(() => [
  new TorusGeometry(0.058, 0.011, 5, 12), new TorusGeometry(0.3, 0.012, 4, 24),
  // (a trouser leg, round, as wide as Low's block at the hip and narrowing a little to the cuff, and the cuff's turn-up)
  new CylinderGeometry(0.072, 0.064, 0.3, 10), new TorusGeometry(0.064, 0.012, 4, 14),
], dice(0xC0FF));
/** The top half of a ball, for eyelids. */
const lidGeo = new SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const chainGeo = new TorusGeometry(0.11, 0.012, 4, 12, Math.PI);
const frownGeo = new TorusGeometry(0.07, 0.013, 5, 12, Math.PI);
const browGeo = new TorusGeometry(0.034, 0.0065, 5, 12, Math.PI * 0.7);
const brimGeo = new CylinderGeometry(0.37, 0.37, 0.025, 16);
const crownGeo = new CylinderGeometry(0.2, 0.23, 0.2, 14);
const bandGeo = new CylinderGeometry(0.233, 0.233, 0.05, 14);

/** Adds `m` to `parent` and hands back `m`. */
const put = <Item extends Object3D>(parent: Object3D, model: Item) => { parent.add(model); return model; };
/** A cloth: a canvas drawing repeated over the coat. */
function cloth(draw: (context: CanvasRenderingContext2D, width: number, height2: number) => void, rx: number, ry: number) {
  const tex2 = canvasTex(64, 64, draw).tex;
  tex2.wrapS = tex2.wrapT = RepeatWrapping; tex2.repeat.set(rx, ry);
  return new MeshLambertMaterial({ map: tex2 });
}
const PINSTRIPE = cloth((context, width, height2) => { context.fillStyle = '#2C3446'; context.fillRect(0, 0, width, height2); context.fillStyle = '#5E6880'; for (let x = 4; x < width; x += 16) context.fillRect(x, 0, 2, height2); }, 5, 2);
const TWEED = cloth((context, width, height2) => {
  context.fillStyle = '#6B5236'; context.fillRect(0, 0, width, height2); context.fillStyle = '#7F6545';
  for (let i = 0; i < width; i += 16) { context.fillRect(i, 0, 3, height2); context.fillRect(0, i, width, 3); }
  context.fillStyle = '#5A4430'; for (let i = 8; i < width; i += 16) { context.fillRect(i, 0, 1, height2); context.fillRect(0, i, width, 1); }
}, 4, 2);
/** The queen of hearts, on Tommy's cap and among his three cards. */
export const QUEEN = canvasTex(64, 90, (context, width) => {
  context.fillStyle = '#F5F0E2'; context.fillRect(0, 0, width, 90);
  context.fillStyle = '#B23A2E'; context.font = 'bold 40px Georgia, serif'; context.textAlign = 'center'; context.fillText('Q', width / 2, 60);
  context.font = '18px serif'; context.fillText('♥', 12, 20);
}).tex;

interface Dress { coat: number | MeshLambertMaterial; lapel: number; shirt: number; hand: number }

/** One of the Family: his body and arms, and his head (`head`, built by each), which turns to look and bobs as he talks. */
export class Hood extends Group {
  readonly head = new Group();
  readonly arms: Group[] = [];
  readonly body = new Group();
  readonly legs: Group[] = [];
  talking = false;
  /** The spot he's looking at, if anyone's in front of him. */
  watch: XZ | null = null;
  private time = 0;
  private turn = 0;
  /** How much he's talking (easing in and out), and his head's lift on each syllable: the lift it's going to, and
   *  where it is (following, so it never jumps), and how many syllables so far. */
  private talk = 0;
  private lift = 0;
  private bob = 0;
  private said = 0;
  constructor(dress: Dress) {
    super();
    // (a few thousand triangles of shadow each: cast only while he could be seen, levelCull.ts)
    castsWhenSeen(this);
    for (const scale2 of [-1, 1]) {
      const group = put(this, new Group()); group.position.set(scale2 * 0.1, 0.3, 0);
      this.legs.push(group);
      const leg = put(group, mesh({ geo: G.leg, material: TROUSERS, x: 0, y: -0.15, z: 0, cast: true }));
      const shoe = put(group, mesh({ geo: G.box, material: SHOES, x: 0, y: -0.28, z: 0.04, cast: true })); shoe.scale.set(0.13, 0.06, 0.22);
      // (Low's block of a trouser leg and shoe: High's are round, dressLeg)
      leg.userData.lowOnly = shoe.userData.lowOnly = true;
      this.dressLeg({ group, leg, shoe, standing: true });
    }
    this.add(this.body);
    const coat = put(this.body, mesh({ geo: G.body, material: dress.coat, x: 0, y: 0.6, z: 0, cast: true })); coat.scale.set(1.12, 1, 1.05);
    put(this.body, mesh({ geo: G.sphere, material: dress.coat, x: 0, y: 0.895, z: 0, cast: true })).scale.set(0.252, 0.085, 0.235);
    put(this.body, mesh({ geo: G.sphere, material: dress.shirt, x: 0, y: 0.77, z: 0.205 })).scale.set(0.07, 0.15, 0.035);
    for (const scale3 of [-1, 1]) {
      const lapel = put(this.body, mesh({ geo: G.sphere, material: dress.lapel, x: scale3 * 0.085, y: 0.76, z: 0.232 })); lapel.scale.set(0.045, 0.15, 0.014); lapel.rotation.set(-0.3, 0, -scale3 * 0.38);
      const collar = put(this.body, mesh({ geo: G.sphere, material: dress.lapel, x: scale3 * 0.165, y: 0.95, z: 0 })); collar.scale.set(0.04, 0.09, 0.115); collar.rotation.z = scale3 * 0.25;
      // arms hanging, a little forward, the hands at the coat's hem
      const first = put(this.body, new Group()); first.position.set(scale3 * 0.29, 0.86, 0.02); first.rotation.set(-0.12, 0, scale3 * 0.1);
      put(first, mesh({ geo: G.sphere, material: dress.coat, x: 0, y: 0, z: 0, cast: true })).scale.setScalar(0.075);
      put(first, mesh({ geo: G.cyl, material: dress.coat, x: 0, y: -0.16, z: 0, cast: true })).scale.set(0.06, 0.32, 0.06);
      put(first, mesh({ geo: G.sphere, material: dress.coat, x: 0, y: -0.32, z: 0 })).scale.set(0.066, 0.03, 0.066);
      put(first, mesh({ geo: G.sphere, material: dress.hand, x: 0, y: -0.36, z: 0.01, cast: true })).scale.setScalar(0.05);
      this.arms.push(first);
      // High's: the shirt's cuff showing at the sleeve's end, and a thumb
      const af = fine(first);
      finePiece({ to: af, geo: cuffGeo, color: dress.shirt, x: 0, y: -0.335, z: 0 }).rotation.x = Math.PI / 2;
      finePiece({ to: af, geo: G.sphere, color: dress.hand, x: -scale3 * 0.026, y: -0.352, z: 0.04 }).scale.set(0.02, 0.026, 0.02);
    }
    this.head.position.set(0, 0.92, 0);
    this.body.add(this.head);
    // High's: the coat's buttons, its front edge and hem, flaps over its pockets and a square in the breast pocket
    const bf = fine(this.body), trim = dress.lapel;
    for (const y of [0.52, 0.62]) finePiece({ to: bf, geo: G.sphere, color: trim, x: 0, y, z: coatAt(y) + 0.004 }).scale.set(0.017, 0.017, 0.008);
    finePiece({ to: bf, geo: G.box, color: trim, x: 0, y: 0.47, z: coatAt(0.47) - 0.002 }).scale.set(0.007, 0.34, 0.006);
    const hem = finePiece({ to: bf, geo: hemGeo, color: trim, x: 0, y: 0.315, z: 0, cast: true }); hem.rotation.x = Math.PI / 2; hem.scale.set(1.12, 1.05, 1);
    for (const scale4 of [-1, 1]) {
      const flap = finePiece({ to: bf, geo: G.box, color: trim, x: scale4 * 0.17, y: 0.5, z: coatAt(0.5) * 0.84 }); flap.scale.set(0.1, 0.022, 0.012); flap.rotation.y = scale4 * 0.6;
    }
    const sq = finePiece({ to: bf, geo: G.box, color: POCKET, x: 0.17, y: 0.81, z: coatAt(0.81) * 0.79 }); sq.scale.set(0.045, 0.022, 0.01); sq.rotation.set(-0.1, 0.62, 0.1);
  }
  /** High's leg (`l`, in place of Low's trouser `leg` and `shoe`, blocks): a trouser leg tapering to its cuff, with a
   *  crease down the front (`standing`), and a rounded shoe on a sole; each placed on Low's as they are, so they move
   *  with them when he sits. */
  private dressLeg({ group, leg, shoe, standing }: { group: Group; leg: Mesh; shoe: Mesh; standing: boolean }) {
    group.children.filter(object => object.userData.fine).forEach(object => object.removeFromParent());
    const lf = fine(group);
    leg.updateMatrix(); shoe.updateMatrix();
    const on = (object: Object3D, at: Object3D) => { object.updateMatrix(); object.applyMatrix4(at.matrix); };
    // (in the trouser's own size: a box 0.13 by 0.3 by 0.15)
    if (standing) { const crease = finePiece({ to: lf, geo: G.box, color: CREASE, x: 0, y: 0.02, z: 0.068 }); crease.scale.set(0.006, 0.22, 0.004); on(crease, leg); }
    on(finePiece({ to: lf, geo: trouserGeo, color: TROUSERS, x: 0, y: 0, z: 0, cast: true }), leg);
    const cuff = finePiece({ to: lf, geo: cuffRingGeo, color: CUFF, x: 0, y: -0.128, z: 0 }); cuff.rotation.x = Math.PI / 2; on(cuff, leg);
    // (in the shoe's: a box a unit each way)
    const toe = finePiece({ to: lf, geo: G.sphere, color: SHOES, x: 0, y: 0.05, z: 0.04, cast: true }); toe.scale.set(0.5, 0.62, 0.52); on(toe, shoe);
    const sole = finePiece({ to: lf, geo: G.box, color: SOLE, x: 0, y: -0.42, z: 0.02, cast: true }); sole.scale.set(1.0, 0.24, 1.04); on(sole, shoe);
  }
  /** Sits him down on a seat `h` up (where he's put is where his seat is): his thighs out in front of him, a shin
   *  hanging from each knee, his shoes at their feet. */
  sit(height2: number) {
    for (const left of this.legs) {
      left.rotation.x = -Math.PI / 2; left.position.y = height2; left.position.z = 0.02;
      const shin = put(left, mesh({ geo: G.leg, material: TROUSERS, x: 0, y: -0.28, z: -0.15, cast: true })); shin.rotation.x = Math.PI / 2;
      shin.userData.lowOnly = true;
      const shoe = left.children[1] as Mesh; shoe.position.set(0, -0.33, -0.31); shoe.rotation.x = Math.PI / 2;
      this.dressLeg({ group: left, leg: shin, shoe, standing: false });
    }
    this.body.position.y = height2 - 0.3;
    return this;
  }
  /** A syllable said (chatter.ts): his chin comes up a little, by a bit more or less each time, and settles. */
  syllable() { this.lift = [0.8, 1, 0.6, 0.9][this.said++ % 4]; }
  update(dt: number) {
    this.time += dt;
    // breathing, and a slow shift of weight
    this.body.scale.y = 1 + Math.sin(this.time * 1.7) * 0.012;
    this.body.rotation.z = Math.sin(this.time * 0.55) * 0.02;
    // his head turned to whoever's in front of him (as far as it goes), or back to the room
    let want = 0;
    if (this.watch) {
      const vector = this.getWorldPosition(tmp);
      want = Math.atan2(this.watch.x - vector.x, this.watch.z - vector.z) - this.rotation.y;
      want = Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(want), Math.cos(want))));
    }
    this.turn += (want - this.turn) * Math.min(1, dt * 5);
    // talking: his chin lifting on each syllable, and a slow tilt of the head from side to side
    this.talk += ((this.talking ? 1 : 0) - this.talk) * Math.min(1, dt * 4);
    this.lift *= Math.exp(-dt * 9);
    this.bob += (this.lift - this.bob) * Math.min(1, dt * 16);
    this.head.rotation.y = this.turn;
    this.head.rotation.x = -this.bob * 0.1 + this.talk * Math.sin(this.time * 2.3) * 0.025;
    this.head.rotation.z = this.talk * Math.sin(this.time * 1.6) * 0.05;
  }
}
const tmp = new Vector3();

/** Slick Eddie: a moray eel, the fixer. Head cocked, chin up, a closed smirk with a sliver of gold tooth, awake eyes
 *  under lifted lids with one brow cocked, a small black pork-pie with a purple band; a purple suit, a gold chain, a red
 *  carnation. */
function eddie() {
  const hood = new Hood({ coat: 0x5E3A7E, lapel: 0x3C2456, shirt: 0x1A1A20, hand: 0x6E7B2C });
  const EEL = 0x6E7B2C, THROAT = 0x8E9940, SPOT = 0xD8CF6A, HAT = 0x18161C, BROW = 0x3B4614;
  const chain = put(hood.body, mesh({ geo: chainGeo, material: GOLD, x: 0, y: 0.78, z: 0.24 })); chain.rotation.set(-0.3, 0, Math.PI); chain.scale.set(0.9, 1.1, 1);
  put(hood.body, mesh({ geo: G.sphere, material: 0xC8323A, x: -0.11, y: 0.835, z: 0.255 })).scale.setScalar(0.026);
  const group = put(hood.head, new Group()); group.rotation.z = -0.07;
  put(group, mesh({ geo: G.cyl, material: EEL, x: 0, y: 0.17, z: 0, cast: true })).scale.set(0.14, 0.36, 0.13);
  put(group, mesh({ geo: G.cyl, material: THROAT, x: 0, y: 0.15, z: 0.045 })).scale.set(0.1, 0.3, 0.1);
  put(group, mesh({ geo: G.sphere, material: EEL, x: 0, y: 0.39, z: 0.08, cast: true })).scale.set(0.15, 0.135, 0.3);
  const jaw = put(group, mesh({ geo: G.sphere, material: THROAT, x: 0, y: 0.315, z: 0.1 })); jaw.scale.set(0.12, 0.046, 0.255); jaw.rotation.x = 0.04;
  for (const [angle, y] of [[0.4, 0.05], [-0.6, 0.12], [1.2, 0.2], [-1.3, 0.02], [2.2, 0.1], [-2.1, 0.18]]) {
    const sp = put(group, mesh({ geo: G.sphere, material: SPOT, x: Math.sin(angle) * 0.14, y, z: Math.cos(angle) * 0.13 })); sp.scale.set(0.02, 0.02, 0.006);
    // (facing straight out from his head: lookAt would take its aim in the world's coordinates, not his head's)
    sp.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(Math.sin(angle) * 0.14, 0, Math.cos(angle) * 0.13).normalize());
  }
  const smirk = put(group, mesh({ geo: G.sphere, material: 0x2A1414, x: 0, y: 0.337, z: 0.112 })); smirk.scale.set(0.127, 0.009, 0.26); smirk.rotation.z = -0.1;
  put(group, mesh({ geo: G.sphere, material: new MeshLambertMaterial({ color: 0xE0AA30, emissive: 0x5A3A00 }), x: 0.045, y: 0.3305, z: 0.341 })).scale.set(0.008, 0.0034, 0.004);
  const glint = new MeshBasicMaterial({ color: 0xFFFFFF });
  for (const scale2 of [-1, 1]) {
    const x = scale2 * 0.075;
    put(group, mesh({ geo: G.sphere, material: 0xF0DC6A, x, y: 0.455, z: 0.29 })).scale.setScalar(0.033);
    put(group, mesh({ geo: G.sphere, material: 0x111111, x: x + 0.005, y: 0.452, z: 0.319 })).scale.set(0.012, 0.015, 0.006);
    put(group, mesh({ geo: G.sphere, material: glint, x: x + 0.01, y: 0.449, z: 0.323 })).scale.setScalar(0.004);
    const lid = put(group, mesh({ geo: lidGeo, material: EEL, x, y: 0.455, z: 0.29 })); lid.scale.setScalar(0.041); lid.rotation.x = scale2 < 0 ? -0.42 : -0.32;
    const brow = put(group, mesh({ geo: browGeo, material: BROW, x, y: scale2 < 0 ? 0.478 : 0.47, z: 0.305 })); brow.rotation.set(-0.35, 0, Math.PI * 0.15 + (scale2 < 0 ? 0 : -0.22));
  }
  const hat = put(group, new Group()); hat.position.set(0, 0.513, 0.06); hat.rotation.set(-0.08, 0, 0.1);
  hat.add(mesh({ geo: new CylinderGeometry(0.155, 0.155, 0.012, 24), material: HAT, x: 0, y: 0, z: 0, cast: true }));
  const rim = put(hat, mesh({ geo: new TorusGeometry(0.152, 0.009, 6, 24), material: HAT, x: 0, y: 0.006, z: 0 })); rim.rotation.x = Math.PI / 2;
  hat.add(mesh({ geo: new CylinderGeometry(0.096, 0.104, 0.085, 20), material: HAT, x: 0, y: 0.048, z: 0, cast: true }));
  hat.add(mesh({ geo: new CylinderGeometry(0.106, 0.106, 0.024, 20), material: 0x7A4AA0, x: 0, y: 0.02, z: 0 }));
  const pinch = put(hat, mesh({ geo: new TorusGeometry(0.068, 0.011, 6, 20), material: 0x2A2730, x: 0, y: 0.09, z: 0 })); pinch.rotation.x = Math.PI / 2;
  return hood;
}

/** Hammerhead Harry: a hammerhead in pinstripes, the loan shark (Samehada's uncle). Dark glasses at the hammer's tips
 *  (faintly rimmed, so they stand off the dark rooms he's in), a mild frown, a fedora worn at an angle like Mr. Fugu's, a red tie with a gold clip. */
function harry() {
  const hood = new Hood({ coat: PINSTRIPE, lapel: 0x1F2533, shirt: 0xEDE7D6, hand: 0x8A97A2 });
  const SKIN = 0x8A97A2, BELLY = 0xD5DBDF, DARK = 0x5A6670;
  put(hood.body, mesh({ geo: G.sphere, material: 0x9B2F2A, x: 0, y: 0.73, z: 0.238 })).scale.set(0.03, 0.12, 0.01);
  put(hood.body, mesh({ geo: G.box, material: GOLD, x: 0, y: 0.74, z: 0.245 })).scale.set(0.06, 0.012, 0.01);
  const head2 = hood.head;
  put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.17, z: 0, cast: true })).scale.set(0.17, 0.27, 0.16);
  put(head2, mesh({ geo: G.sphere, material: 0x939FA9, x: 0, y: 0.06, z: 0.06 })).scale.set(0.13, 0.14, 0.1);
  put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.37, z: 0.02, cast: true })).scale.set(0.4, 0.075, 0.15);
  put(head2, mesh({ geo: G.sphere, material: BELLY, x: 0, y: 0.335, z: 0.05 })).scale.set(0.34, 0.04, 0.12);
  for (const scale2 of [-1, 1]) {
    const lens = put(head2, mesh({ geo: G.box, material: SHADES, x: scale2 * 0.355, y: 0.375, z: 0.1 })); lens.scale.set(0.1, 0.07, 0.03); lens.rotation.y = scale2 * 0.45;
    // (its frame, just proud of the lens all round, a shade lighter than it; on dice of its own, so the game's luck,
    // which three.js names what it makes from, is where it was)
    apart(() => {
      const rim = put(head2, mesh({ geo: G.box, material: 0x4A535C, x: scale2 * 0.355, y: 0.375, z: 0.096 })); rim.scale.set(0.112, 0.082, 0.026); rim.rotation.y = scale2 * 0.45;
    }, dice(0x4A55 + scale2));
    const brow = put(head2, mesh({ geo: G.box, material: DARK, x: scale2 * 0.33, y: 0.43, z: 0.1 })); brow.scale.set(0.12, 0.026, 0.05); brow.rotation.z = scale2 * 0.12;
    for (const y of [0.06, 0.12, 0.18]) { const gill = put(head2, mesh({ geo: G.box, material: DARK, x: scale2 * 0.158, y, z: 0.02 })); gill.scale.set(0.012, 0.05, 0.05); gill.rotation.y = scale2 * 0.3; }
  }
  put(head2, mesh({ geo: G.box, material: SHADES, x: 0, y: 0.39, z: 0.165 })).scale.set(0.58, 0.012, 0.012);
  const frown = put(head2, mesh({ geo: frownGeo, material: 0x24282E, x: 0, y: 0.215, z: 0.168 })); frown.scale.set(0.85, 0.32, 1); frown.rotation.x = -0.3;
  const hat = put(head2, new Group()); hat.position.set(0.01, 0.45, -0.01); hat.rotation.set(-0.06, 0, 0.12); hat.scale.setScalar(0.62);
  hat.add(mesh({ geo: brimGeo, material: 0x2E2B33, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: crownGeo, material: 0x2E2B33, x: 0, y: 0.11, z: 0, cast: true }), mesh({ geo: bandGeo, material: 0x6B6F76, x: 0, y: 0.04, z: 0 }));
  return hood;
}

/** A whisker's tube through `pts`, tapering to its tip. */
function whisker({ parent, material: material2, pts, radius: radius2 }: { parent: Object3D; material: MeshLambertMaterial; pts: Vector3[]; radius: number }) {
  for (let i = 0; i < pts.length - 1; i++) {
    const vector = pts[i], second = pts[i + 1], width = radius2 * (1 - 0.65 * i / (pts.length - 1));
    const seg = put(parent, mesh({ geo: G.cyl, material: material2, x: (vector.x + second.x) / 2, y: (vector.y + second.y) / 2, z: (vector.z + second.z) / 2 }));
    seg.scale.set(width, vector.distanceTo(second), width);
    seg.quaternion.setFromUnitVectors(UP, second.clone().sub(vector).normalize());
  }
}
const UP = new Vector3(0, 1, 0);
/** A catfish whisker's points: out from the corner of the mouth, a springy wave down, a flick up at the tip. */
const curl = ({ scale: scale2, x0, y0, z0, len, drop, waves }: { scale: number; x0: number; y0: number; z0: number; len: number; drop: number; waves: number }) =>
  Array.from({ length: 9 }, (_, i) => {
    const time2 = i / 8;
    return new Vector3(scale2 * (x0 + len * time2), y0 - drop * (1.4 * time2 - time2 * time2) + 0.014 * Math.sin(time2 * Math.PI * waves) * time2, z0 + 0.03 * Math.sin(time2 * Math.PI) - 0.04 * time2);
  });

/** Three-Card Tommy: a catfish in tweed, the hustler. A broad flat head, a wide mouth, faint springy whiskers, small
 *  mean eyes under heavy lids, two plasters, and a flat cap pulled low with the queen of hearts in its band. */
function tommy() {
  const hood = new Hood({ coat: TWEED, lapel: 0x57422B, shirt: 0xA8402F, hand: 0x6F6A52 });
  const SKIN = 0x6F6A52, BELLY = 0xC9BE98, LIP = 0x57523F, LID = 0x5C5744;
  const WHISKER = new MeshLambertMaterial({ color: 0xB3AC90, transparent: true, opacity: 0.75 });
  const scarf = put(hood.body, mesh({ geo: new TorusGeometry(0.13, 0.04, 6, 14), material: 0xA8402F, x: 0, y: 0.9, z: 0.02 })); scarf.rotation.x = Math.PI / 2;
  const head2 = hood.head;
  put(head2, mesh({ geo: G.cyl, material: SKIN, x: 0, y: 0.05, z: 0.02, cast: true })).scale.set(0.15, 0.22, 0.14);
  put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.26, z: 0.03, cast: true })).scale.set(0.27, 0.2, 0.25);
  put(head2, mesh({ geo: G.sphere, material: BELLY, x: 0, y: 0.17, z: 0.07 })).scale.set(0.21, 0.11, 0.2);
  put(head2, mesh({ geo: G.sphere, material: 0x2A1E18, x: 0, y: 0.215, z: 0.235 })).scale.set(0.16, 0.02, 0.05);
  put(head2, mesh({ geo: G.sphere, material: LIP, x: 0, y: 0.233, z: 0.24 })).scale.set(0.175, 0.026, 0.05);
  for (const scale2 of [-1, 1]) {
    put(head2, mesh({ geo: G.sphere, material: 0xD9C35A, x: scale2 * 0.15, y: 0.35, z: 0.2 })).scale.setScalar(0.04);
    put(head2, mesh({ geo: G.sphere, material: 0x111111, x: scale2 * 0.153, y: 0.348, z: 0.236 })).scale.set(0.016, 0.022, 0.008);
    const lid = put(head2, mesh({ geo: lidGeo, material: LID, x: scale2 * 0.15, y: 0.35, z: 0.2 })); lid.scale.setScalar(0.046); lid.rotation.set(0.35, 0, scale2 * 0.55);
    whisker({ parent: head2, material: WHISKER, pts: curl({ scale: scale2, x0: 0.15, y0: 0.23, z0: 0.245, len: 0.2, drop: 0.17, waves: 3 }), radius: 0.008 });
    whisker({ parent: head2, material: WHISKER, pts: curl({ scale: scale2, x0: 0.05, y0: 0.17, z0: 0.235, len: 0.07, drop: 0.1, waves: 2 }), radius: 0.006 });
    const fin = put(head2, mesh({ geo: G.cone, material: 0x5C5744, x: scale2 * 0.29, y: 0.22, z: 0 })); fin.scale.set(0.05, 0.12, 0.02); fin.rotation.z = -scale2 * 1.25;
  }
  for (const radius2 of [0.6, -0.4]) { const plaster = put(head2, mesh({ geo: G.box, material: 0xE9D3A8, x: -0.15, y: 0.39, z: 0.19 })); plaster.scale.set(0.08, 0.022, 0.01); plaster.rotation.set(-0.5, -0.6, radius2); }
  const cap = put(head2, mesh({ geo: G.sphere, material: 0x4D533E, x: 0, y: 0.44, z: 0, cast: true })); cap.scale.set(0.28, 0.1, 0.27); cap.rotation.x = -0.1;
  const peak = put(head2, mesh({ geo: G.sphere, material: 0x3E4232, x: 0, y: 0.41, z: 0.2 })); peak.scale.set(0.21, 0.02, 0.12); peak.rotation.x = 0.18;
  const band = put(head2, mesh({ geo: new TorusGeometry(1, 0.06, 6, 24), material: 0x2E3226, x: 0, y: 0.47, z: 0 })); band.rotation.x = Math.PI / 2; band.scale.set(0.272, 0.262, 0.2);
  const card = put(head2, mesh({ geo: new PlaneGeometry(0.1, 0.14), material: new MeshLambertMaterial({ map: QUEEN, side: DoubleSide }), x: 0.15, y: 0.53, z: 0.19 }));
  card.rotation.set(-0.15, 0.45, -0.16);
  return hood;
}

/** Mama Moray, who runs the chanko restaurant out front (resto.ts): a round, motherly moray, Eddie's kind but softer,
 *  in a flowered headscarf knotted on top, a string of pearls, and a white apron over a purple dress; a wide smile,
 *  rosy cheeks and big lashed eyes. Built when it's wanted (made on the dice it's made on there, never at load). */
export function mama() {
  const EEL = 0x7E9A3A, THROAT = 0xB4C46A, SPOT = 0xDCD47A, CHEEK = 0xE88A8A, APRON = 0xF6F2EA;
  const hood = new Hood({ coat: 0x7A3E8E, lapel: 0x5A2A6E, shirt: APRON, hand: EEL });
  // (a little rounder than the men: the coat's her dress, let out)
  hood.body.children[0].scale.set(1.3, 1, 1.22);
  // the apron, its bib and its strings
  const apron = put(hood.body, mesh({ geo: G.sphere, material: APRON, x: 0, y: 0.5, z: 0.215 })); apron.scale.set(0.24, 0.3, 0.06);
  put(hood.body, mesh({ geo: G.sphere, material: APRON, x: 0, y: 0.78, z: 0.235 })).scale.set(0.13, 0.12, 0.03);
  for (const scale2 of [-1, 1]) { const strap = put(hood.body, mesh({ geo: G.box, material: APRON, x: scale2 * 0.1, y: 0.87, z: 0.2 })); strap.scale.set(0.03, 0.12, 0.1); strap.rotation.x = -0.5; }
  put(hood.body, mesh({ geo: G.box, material: APRON, x: 0, y: 0.62, z: 0 })).scale.set(0.6, 0.03, 0.5);
  // the pearls, round her neck
  const PEARL = new MeshLambertMaterial({ color: 0xF6EEE2, emissive: 0x2A2620 });
  for (let i = 0; i < 11; i++) {
    const angle = -1.2 + (2.4 * i) / 10;
    put(hood.body, mesh({ geo: G.sphere, material: PEARL, x: Math.sin(angle) * 0.15, y: 0.9 - Math.cos(angle) * 0.035, z: Math.cos(angle) * 0.15 + 0.03 })).scale.setScalar(0.022);
  }
  const group = put(hood.head, new Group());
  put(group, mesh({ geo: G.cyl, material: EEL, x: 0, y: 0.15, z: 0, cast: true })).scale.set(0.17, 0.32, 0.16);
  put(group, mesh({ geo: G.cyl, material: THROAT, x: 0, y: 0.13, z: 0.05 })).scale.set(0.13, 0.27, 0.12);
  put(group, mesh({ geo: G.sphere, material: EEL, x: 0, y: 0.37, z: 0.07, cast: true })).scale.set(0.19, 0.16, 0.28);
  const jaw = put(group, mesh({ geo: G.sphere, material: THROAT, x: 0, y: 0.3, z: 0.1 })); jaw.scale.set(0.15, 0.06, 0.24);
  for (const [first, y] of [[0.5, 0.06], [-0.7, 0.13], [1.3, 0.21], [-1.4, 0.03]]) {
    const sp = put(group, mesh({ geo: G.sphere, material: SPOT, x: Math.sin(first) * 0.17, y, z: Math.cos(first) * 0.16 })); sp.scale.set(0.022, 0.022, 0.006);
    sp.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(Math.sin(first), 0, Math.cos(first)).normalize());
  }
  // a wide smile (a frown's arc the other way up), and rosy cheeks
  const smile = put(group, mesh({ geo: frownGeo, material: 0x3A1A1A, x: 0, y: 0.33, z: 0.33 })); smile.scale.set(1.15, 0.55, 1); smile.rotation.set(-0.25, 0, Math.PI);
  for (const scale3 of [-1, 1]) put(group, mesh({ geo: G.sphere, material: CHEEK, x: scale3 * 0.12, y: 0.35, z: 0.27 })).scale.set(0.04, 0.025, 0.02);
  const glint = new MeshBasicMaterial({ color: 0xFFFFFF });
  for (const scale4 of [-1, 1]) {
    const x = scale4 * 0.085;
    put(group, mesh({ geo: G.sphere, material: 0xF4E27A, x, y: 0.44, z: 0.28 })).scale.setScalar(0.04);
    put(group, mesh({ geo: G.sphere, material: 0x111111, x, y: 0.44, z: 0.316 })).scale.set(0.016, 0.02, 0.006);
    put(group, mesh({ geo: G.sphere, material: glint, x: x + 0.008, y: 0.447, z: 0.321 })).scale.setScalar(0.005);
    const lid = put(group, mesh({ geo: lidGeo, material: EEL, x, y: 0.44, z: 0.28 })); lid.scale.setScalar(0.046); lid.rotation.x = -0.75;
    // (three lashes off each lid's edge)
    for (const factor of [-1, 0, 1]) { const lash = put(group, mesh({ geo: G.box, material: 0x1A1A1A, x: x + scale4 * 0.02 + factor * 0.014, y: 0.478, z: 0.3 })); lash.scale.set(0.004, 0.022, 0.004); lash.rotation.z = -scale4 * 0.4 - factor * 0.3; }
  }
  // the headscarf: a flowered cloth over the top of her head and down to her neck behind, knotted on top
  const FLOWERS = cloth((context, width, hh) => {
    context.fillStyle = '#D85A8A'; context.fillRect(0, 0, width, hh);
    for (const [fx, fy, col] of [[14, 14, '#F6E27A'], [46, 22, '#FFFFFF'], [26, 46, '#F6E27A'], [54, 54, '#FFFFFF'], [6, 38, '#FFFFFF']] as const) {
      context.fillStyle = col;
      for (let index2 = 0; index2 < 5; index2++) { const angle2 = (index2 / 5) * Math.PI * 2; context.beginPath(); context.arc(fx + Math.cos(angle2) * 4, fy + Math.sin(angle2) * 4, 3, 0, Math.PI * 2); context.fill(); }
      context.fillStyle = '#E8902A'; context.beginPath(); context.arc(fx, fy, 2, 0, Math.PI * 2); context.fill();
    }
  }, 3, 2);
  const scarf = put(group, mesh({ geo: lidGeo, material: FLOWERS, x: 0, y: 0.42, z: 0.02, cast: true })); scarf.scale.set(0.205, 0.17, 0.27); scarf.rotation.x = -0.3;
  put(group, mesh({ geo: G.sphere, material: FLOWERS, x: 0, y: 0.3, z: -0.12 })).scale.set(0.17, 0.16, 0.12);
  for (const scale5 of [-1, 1]) { const knot = put(group, mesh({ geo: G.sphere, material: FLOWERS, x: scale5 * 0.06, y: 0.6, z: -0.02 })); knot.scale.set(0.08, 0.05, 0.05); knot.rotation.z = scale5 * 0.6; }
  put(group, mesh({ geo: G.sphere, material: FLOWERS, x: 0, y: 0.6, z: -0.02 })).scale.setScalar(0.04);
  return hood;
}

/** The Family, each built once. */
export const family: Record<Host, Hood> = { eddie: eddie(), harry: harry(), tommy: tommy() };

// ---------- merging a figure's still parts ----------
// A figure is drawn as a few merged meshes (flatten), one for each part that moves, in two versions (graphics.ts):
// High, as it was built, with each round piece given as many sides as its size wants (a glint a few millimetres
// across was a ball of 252 triangles), and the finer pieces only High has (`fine`: the cuffs, the buttons, the shoes'
// soles...); and Low, the same pieces as it was built, a notch plainer. Its shadow is cast by a plainer copy still of
// the pieces made to cast one (fewer sides, as kit.ts' baked meshes cast theirs), after its own triangles in the same
// mesh; on Low only by the bigger of them, not the eyes, buttons, whiskers and chains. (Made on dice of their own, off
// the game's luck and the scenery's; Low's merged mesh is made just as the one mesh was, so the luck's drawn as it was.)
type Detail = 'high' | 'low' | 'shadow';
/** Sides round and rings down a ball, by its size across (metres), for each version: above 25 cm, 10 cm, 4 cm, under. */
const BALL: Record<Detail, [number, number][]> = {
  // (above 25 cm: on High as built, on Low half the sides, but no fewer than 10 by 7)
  high: [[Infinity, Infinity], [12, 8], [9, 6], [6, 4]],
  low: [[10, 7], [9, 6], [7, 5], [5, 3]],
  shadow: [[6, 4], [6, 4], [5, 3], [4, 3]],
};
const tier = (distance: number) => (distance >= 0.25 ? 0 : distance >= 0.1 ? 1 : distance >= 0.04 ? 2 : 3);
const shapes = new WeakMap<BufferGeometry, Map<string, BufferGeometry>>();
/** `geo` in `detail`, `across` metres at its widest where it's put: a round one with the sides its size wants, any other
 *  itself. */
function shapeFor(geo: BufferGeometry, detail: Detail, across: number) {
  if (!(geo instanceof SphereGeometry || geo instanceof TorusGeometry || geo instanceof CylinderGeometry)) return geo;
  const time2 = tier(across), key = `${detail}${time2}`;
  let all = shapes.get(geo);
  if (!all) shapes.set(geo, all = new Map<string, BufferGeometry>());
  let point = all.get(key);
  if (point) return point;
  point = quietly(() => {
    if (geo instanceof SphereGeometry) {
      const first = geo.parameters;
      let [width, height2] = BALL[detail][time2];
      if (detail === 'low' && time2 === 0) { width = Math.max(width, Math.round(first.widthSegments / 2)); height2 = Math.max(height2, Math.round(first.heightSegments / 2)); }
      return width >= first.widthSegments && height2 >= first.heightSegments ? geo : new SphereGeometry(first.radius, Math.min(width, first.widthSegments), Math.min(height2, first.heightSegments), first.phiStart, first.phiLength, first.thetaStart, first.thetaLength);
    }
    if (geo instanceof TorusGeometry) {
      const parameters2 = geo.parameters, most = { high: [6, 16], low: [4, 10], shadow: [3, 8] }[detail];
      return parameters2.radialSegments <= most[0] && parameters2.tubularSegments <= most[1] ? geo : new TorusGeometry(parameters2.radius, parameters2.tube, Math.min(parameters2.radialSegments, most[0]), Math.min(parameters2.tubularSegments, most[1]), parameters2.arc);
    }
    const parameters3 = (geo as CylinderGeometry).parameters, most = { high: 12, low: 8, shadow: 6 }[detail];
    return parameters3.radialSegments <= most ? geo : new CylinderGeometry(parameters3.radiusTop, parameters3.radiusBottom, parameters3.height, most, 1, parameters3.openEnded, parameters3.thetaStart, parameters3.thetaLength);
  }, shapeDice);
  all.set(key, point);
  return point;
}
/** Under this (in metres, its biggest side), or this thin in two directions (a whisker, a chain), a piece casts no
 *  shadow on Low. */
const SMALL = 0.12, ROD = 0.03;
const size = new Vector3();
const big = (geometry2: BufferGeometry) => {
  geometry2.computeBoundingBox();
  const vector3Tuple = geometry2.boundingBox!.getSize(size).toArray().sort((first, second) => first - second);
  return vector3Tuple[2] >= SMALL && vector3Tuple[1] >= ROD;
};
/** Gives `o`, a figure's merged pieces, `shadow` (the plainer copies of those that cast), after its own triangles, drawn
 *  only in the shadow pass. */
function castAs(mesh2: Mesh, shadow: BufferGeometry[]) {
  // (its drawing's its own: never merged with others, batch.ts)
  mesh2.userData.noBatch = true;
  if (!shadow.length) { mesh2.castShadow = false; return; }
  const own = mesh2.geometry.index!.count;
  for (const geometry2 of shadow) paint(geometry2, 0);
  const all = mergeGeometries([mesh2.geometry, ...shadow])!;
  shadow.forEach(geometry3 => geometry3.dispose());
  mesh2.geometry.dispose();
  mesh2.geometry = all;
  all.setDrawRange(0, own);
  mesh2.onBeforeShadow = () => all.setDrawRange(own, Infinity);
  mesh2.onAfterShadow = () => all.setDrawRange(0, own);
}
/** The finer pieces only High draws: a group of them, under `parent` (merged with it by flatten, into High's mesh). */
export function fine(parent: Object3D) {
  const group = quietly(() => new Group(), fineDice);
  group.userData.fine = true;
  parent.add(group);
  return group;
}
/** Adds a piece to High's finer ones: `geo` in colour `c` at (x, y, z), off the game's luck (made on dice of their own,
 *  in materials of their own, so render.ts' shared ones are made when they always were). */
export function finePiece({ to, geo, color: color2, x, y, z, cast = false }: { to: Object3D; geo: BufferGeometry; color: number; x: number; y: number; z: number; cast?: boolean }) {
  return quietly(() => {
    let material2 = fineMats.get(color2);
    if (!material2) fineMats.set(color2, material2 = new MeshLambertMaterial({ color: color2 }));
    const mesh2 = new Mesh(geo, material2);
    mesh2.position.set(x, y, z); mesh2.castShadow = cast;
    to.add(mesh2);
    return mesh2;
  }, fineDice);
}
const plain = (material2: Material | Material[]): material2 is MeshLambertMaterial => !Array.isArray(material2) && material2 instanceof MeshLambertMaterial
  && !material2.map && !material2.transparent && !material2.vertexColors && material2.emissive.getHex() === 0;
/** Merges the plain meshes under `root` (but not into `keep`) into one for each version (High and Low), in `root`'s own
 *  space, its colours painted on; the others (glowing, see-through, drawn on), each material's lot into one. */
export function flatten(root: Object3D, keep: Set<Object3D> = new Set()) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert(), m4 = new Matrix4();
  /** `m`'s geometry (or its shape in `detail`) in `root`'s space, keeping only `attrs`. */
  const placed = (mesh2: Mesh, attrs: string[], detail?: Detail) => {
    m4.multiplyMatrices(toRoot, mesh2.matrixWorld);
    let geo = mesh2.geometry;
    if (detail) {
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      geo = shapeFor(geo, detail, 2 * geo.boundingSphere!.radius * m4.getMaxScaleOnAxis());
    }
    // (each corner kept once, by index: one new geometry, as a copy without one took; one that had none gets one)
    const geometry2 = geo.index ? new BufferGeometry().copy(geo) : copyGeo(geo);
    if (!geometry2.index) geometry2.setIndex(Array.from({ length: geometry2.attributes.position.count }, (_, i) => i));
    for (const key2 of Object.keys(geometry2.attributes)) if (!attrs.includes(key2)) geometry2.deleteAttribute(key2);
    geometry2.applyMatrix4(m4);
    if (m4.determinant() < 0) {
      const ix = geometry2.index!.array;
      for (let i = 0; i < ix.length; i += 3) { const time2 = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = time2; }
    }
    return geometry2;
  };
  // (the plain ones painted into one; the others, glowing or see-through, merged with any that share their material;
  // the finer ones High's alone)
  const flat: Mesh[] = [], finer: Mesh[] = [], alike = new Map<Material, Mesh[]>();
  const walk = ({ object, isFine }: { object: Object3D; isFine: boolean }) => {
    for (const object2 of object.children) {
      if (keep.has(object2)) continue;
      const mesh2 = object2 as Mesh, enabled = isFine || !!object2.userData.fine;
      if (!mesh2.isMesh || object2.children.length) { walk({ object: object2, isFine: enabled }); continue; }
      if (enabled) { if (plain(mesh2.material)) finer.push(mesh2); }
      else if (plain(mesh2.material)) flat.push(mesh2);
      else if (!Array.isArray(mesh2.material) && !(mesh2.material as MeshLambertMaterial).vertexColors) (alike.get(mesh2.material) ?? alike.set(mesh2.material, []).get(mesh2.material)!).push(mesh2);
    }
  };
  walk({ object: root, isFine: false });
  if (flat.length) {
    const colour = (mesh2: Mesh) => (mesh2.material as MeshLambertMaterial).color.getHex();
    // Low's: made just as the one mesh was, on the game's luck
    const geos = flat.map(mesh2 => paint(placed(mesh2, ['position', 'normal'], 'low'), colour(mesh2)));
    const low = put(root, mesh({ geo: mergeGeometries(geos)!, material: painted, x: 0, y: 0, z: 0, cast: true }));
    geos.forEach(geometry2 => geometry2.dispose());
    quietly(() => {
      castAs(low, flat.filter(mesh2 => mesh2.castShadow).map(mesh2 => placed(mesh2, ['position', 'normal'], 'shadow')).filter(big));
      // High's, and its finer pieces
      const all = [...flat.filter(mesh2 => !mesh2.userData.lowOnly), ...finer], hg = all.map(mesh2 => paint(placed(mesh2, ['position', 'normal'], 'high'), colour(mesh2)));
      const high = put(root, mesh({ geo: mergeGeometries(hg)!, material: painted, x: 0, y: 0, z: 0, cast: true }));
      hg.forEach(geometry2 => geometry2.dispose());
      castAs(high, all.filter(mesh2 => mesh2.castShadow).map(mesh2 => placed(mesh2, ['position', 'normal'], 'shadow')));
      // (both with their normals and colours in bytes, as the kit's are; and High's let go of on Potato, kit.ts)
      low.userData.baked = high.userData.baked = true;
      detail(low, high);
      compact(low.geometry);
      compact(high.geometry);
    }, shapeDice);
    for (const mesh2 of [...flat, ...finer]) mesh2.removeFromParent();
  } else for (const mesh3 of finer) mesh3.removeFromParent();
  for (const [mat, ms] of alike) {
    if (ms.length < 2) continue;
    const uv = ms.every(mesh4 => mesh4.geometry.attributes.uv), geos = ms.map(mesh4 => placed(mesh4, uv ? ['position', 'normal', 'uv'] : ['position', 'normal']));
    const merged = mergeGeometries(geos);
    geos.forEach(geometry2 => geometry2.dispose());
    if (!merged) continue;
    const mesh4 = mesh({ geo: merged, material: mat, x: 0, y: 0, z: 0, cast: ms[0].castShadow });
    mesh4.renderOrder = ms[0].renderOrder;
    for (const mesh5 of ms) mesh5.removeFromParent();
    put(root, mesh4);
  }
}
/** Merges each moving part of a figure on its own (so it's drawn in a few meshes, not dozens): its head, each arm, its
 *  body round them, and its legs (each on its own if it walks); never into anything in `keep` (what moves on its own:
 *  a horn, a bass). */
export function settle({ hood, walks = false, keep = [] }: { hood: Hood; walks?: boolean; keep?: Object3D[] }) {
  const values = new Set(keep);
  flatten(hood.head, values);
  for (const arm of hood.arms) flatten(arm, values);
  flatten(hood.body, new Set([hood.head, ...hood.arms, ...keep]));
  if (walks) for (const left of hood.legs) flatten(left, values);
  else flatten(hood, new Set([hood.body, ...keep]));
}
