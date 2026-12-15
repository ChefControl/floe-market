// The fishing machines' models: the auto harpoon on the dock (the 'turret' unlock) and the ice net out in the water
// (the 'net' unlock). What they do is in unlocks.ts.
import {
  CatmullRomCurve3, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshLambertMaterial, PlaneGeometry,
  Quaternion, TorusGeometry, TubeGeometry, BoxGeometry, type Vector3,
} from 'three';
import { type Line, lineFloor, REACH } from './fishing';
import { apart, baked, detail, dice, quietly, seasonLayer, shadowsOf } from './kit';
import { netRig, netSnow, turretBase, turretHead } from './propsMachines';
import { canvasTex, G, mesh, painted, scene } from './render';
import { lay, ropeGeometry, sagOf } from './rope';
import { FY, V } from './util';

const STEEL = 0x5B6B78, DARK = 0x3C4C58, CORAL = 0xFF6B4A, WOOD = 0x8A5A3B, ROPE = 0xE3C26B;

/** Where the harpoon sits loaded (its tail, where the rope's tied on), in the head's frame: just inside the muzzle. */
const SEAT = V(0, 0.04, 0.77);
/** How high the head's pivot is over the platform's foot. */
const HEAD_Y = 0.72;
/** The barrel's tilt at rest, down toward the water (radians). */
const REST = 0.07;

/** The auto harpoon, as unlocks.ts works it. */
export interface Turret {
  g: Group;
  head: Group;
  /** Its line, for its catches (fishing.ts tryCatch): the harpoon out on its rope, and back. */
  line: Line;
  /**
   * Between shots: turns toward `target` (the fish it'll go for next, if there is one), and as `wind` goes from 0 to
   * 1, draws back to fire.
   */
  ready(dt: number, target: Vector3 | null, wind: number): void;
  /** It has just fired at `fish`, and fires again in `next` seconds: the harpoon's back in the barrel before then. */
  fired(fish: Vector3, next: number): void;
}

const vector = V(0, 0, 1), muzzle = V(0, 0, 0), hit = V(0, 0, 0), to = V(0, 0, 0), tail = V(0, 0, 0), let0 = V(0, 0, 0);
const aimQ = new Quaternion();
const wrap = (first: number) => first - Math.round(first / (Math.PI * 2)) * Math.PI * 2;
const smooth = (factor: number) => { const color2 = Math.max(0, Math.min(1, factor)); return color2 * color2 * (3 - 2 * color2); };

/**
 * The auto harpoon: a harpoon gun on a swivel, on a round wooden platform. `head` turns to aim (its barrel points
 * along +z), with a harpoon loaded, a reel of rope on the side and handles at the back. Low and High (propsMachines.ts)
 * stand side by side in `g`, and in `head`, so the pop-in and the aiming move both.
 *
 * A shot, as it's seen (what it catches and when is fishing.ts' and unlocks.ts', and no different): the head turns to
 * the next fish as it waits, and draws back a moment before it fires; it kicks, and the harpoon flies out with the rope
 * whipping after it; the rope snaps taut as it strikes, and hauls the fish up out of the water, the barrel following
 * it; then it lets go, the fish sails on to the block by itself, and the harpoon's reeled back in on a slack rope and
 * seats in the muzzle before the next shot.
 */
export function buildTurret(): Turret {
  const group = new Group(); group.position.set(-6.9, FY, -5.9);
  const [low, lowHead] = quietly(() => [new Group(), new Group()]);
  // (what's new is built on dice of its own, so neither the game's luck nor the scenery's dice move for it)
  const [lowDart, dart] = apart(() => [new Group(), new Group()], dice(0x4A28));
  group.add(low);
  low.add(mesh({ geo: new CylinderGeometry(0.5, 0.55, 0.12, 18), material: WOOD, x: 0, y: 0.06, z: 0, cast: true }));
  low.add(mesh({ geo: new CylinderGeometry(0.16, 0.22, 0.42, 12), material: DARK, x: 0, y: 0.33, z: 0, cast: true }));
  low.add(mesh({ geo: new CylinderGeometry(0.24, 0.24, 0.06, 16), material: CORAL, x: 0, y: 0.56, z: 0, cast: true }));
  const head = new Group(); head.position.y = HEAD_Y; group.add(head);
  head.rotation.order = 'YXZ';
  head.add(lowHead);
  // the yoke, and the barrel between its arms
  for (const scale2 of [-1, 1]) lowHead.add(mesh({ geo: new BoxGeometry(0.05, 0.28, 0.22), material: DARK, x: scale2 * 0.13, y: -0.04, z: 0, cast: true }));
  const barrel = mesh({ geo: new CylinderGeometry(0.075, 0.085, 1.1, 14), material: STEEL, x: 0, y: 0.04, z: 0.25, cast: true }); barrel.rotation.x = Math.PI / 2;
  lowHead.add(barrel);
  for (const z of [0.78, -0.22]) {
    const band = mesh({ geo: new CylinderGeometry(0.095, 0.095, 0.07, 14), material: CORAL, x: 0, y: 0.04, z, cast: true }); band.rotation.x = Math.PI / 2;
    lowHead.add(band);
  }
  // the harpoon, loaded: a wooden shaft out of the muzzle, a steel point and two barbs (by itself, as it leaves the
  // barrel when it's fired)
  const shaft = mesh({ geo: new CylinderGeometry(0.022, 0.022, 0.42, 8), material: WOOD, x: 0, y: 0.04, z: 0.98 }); shaft.rotation.x = Math.PI / 2; lowDart.add(shaft);
  const tip = mesh({ geo: new ConeGeometry(0.05, 0.18, 10), material: 0xD9E2E8, x: 0, y: 0.04, z: 1.27, cast: true }); tip.rotation.x = Math.PI / 2; lowDart.add(tip);
  for (const scale3 of [-1, 1]) {
    const barb = mesh({ geo: new ConeGeometry(0.02, 0.1, 6), material: 0xD9E2E8, x: scale3 * 0.05, y: 0.04, z: 1.17 }); barb.rotation.set(-Math.PI / 2, 0, scale3 * 0.6); lowDart.add(barb);
  }
  // a reel of rope on the side, for reeling the catch in
  const reel = mesh({ geo: new CylinderGeometry(0.13, 0.13, 0.1, 16), material: DARK, x: 0.22, y: 0.02, z: -0.05, cast: true }); reel.rotation.z = Math.PI / 2; lowHead.add(reel);
  const coil = mesh({ geo: new TorusGeometry(0.1, 0.035, 8, 18), material: ROPE, x: 0.22, y: 0.02, z: -0.05 }); coil.rotation.y = Math.PI / 2; lowHead.add(coil);
  // handles at the back
  for (const scale4 of [-1, 1]) {
    const grip = mesh({ geo: new CylinderGeometry(0.025, 0.025, 0.22, 8), material: DARK, x: scale4 * 0.09, y: 0.04, z: -0.38 }); grip.rotation.x = 0.5; lowHead.add(grip);
  }
  const parts = quietly(() => {
    const high = turretBase().mesh(), point = turretHead();
    // (the harpoon's shadow shapes were made here with the head's, when it was part of it: they still are, so the
    // scenery's dice go on from here as they did)
    shadowsOf(point.dart.pieces[0].geo, point.dart.pieces[2].geo);
    const highHead = point.head.mesh();
    group.add(high); head.add(highHead);
    detail(low, high);
    detail(lowHead, highHead);
    return point;
  });
  // The harpoon stands in the platform's frame, so it can leave the head: both models of it built in the head's frame,
  // moved so its tail's at its own middle. And the rope, which is the scene's.
  const rope = apart(() => {
    // (it casts its shadow as itself: it's a handful of triangles, and the kit's plainer copy of a cone is no cone)
    const highDart = baked({ pieces: parts.dart.pieces, cast: false });
    highDart.castShadow = true;
    for (const group2 of [lowDart, highDart]) group2.position.copy(SEAT).negate();
    const lo = new Group(), hi = new Group();
    lo.add(lowDart); hi.add(highDart);
    dart.add(lo, hi);
    detail(lo, hi);
    dart.userData.noBatch = true;
    group.add(dart);
    return ropeGeometry(0.02, ROPE);
  }, dice(0x4A29));
  scene.add(group);

  // ---------- how it moves ----------
  /** Where it's turned and tilted to, how far it's drawn back to fire (0 to 1), and its kick as it fires or as the
   *  harpoon seats (1, dying away). */
  let yaw = 0, pitch = REST, wind = 0, kick = 0, seat = 0;
  /** Whether the harpoon's out on its rope; when it lets go of the fish, and when it's back in the barrel (seconds
   *  into the catch). */
  let out = false, lets = REACH + 0.24, back = 0.8, held = false;
  /** Puts the head where all that says, and the harpoon in its muzzle if it's loaded. */
  const pose = () => {
    const slide = 0.09 * kick + 0.05 * wind + 0.025 * seat;
    head.rotation.set(pitch - 0.16 * kick + 0.05 * wind, yaw, 0);
    head.position.set(-Math.sin(yaw) * slide, HEAD_Y, -Math.cos(yaw) * slide);
    head.updateMatrix();
    muzzle.copy(SEAT).applyMatrix4(head.matrix);
    if (!out) { dart.position.copy(muzzle); dart.quaternion.copy(head.quaternion); }
  };
  /** Turns and tilts the barrel `k` of the way to point at `p` (in the platform's frame). */
  const aim = (point: Vector3, factor: number) => {
    const dx = point.x, dz = point.z, flat = Math.hypot(dx, dz);
    if (flat < 0.3) return;
    yaw += wrap(Math.atan2(dx, dz) - yaw) * factor;
    pitch += (Math.max(-0.9, Math.min(0.6, Math.atan2(HEAD_Y + SEAT.y - point.y, flat))) - pitch) * factor;
  };
  /** The lowest the rope hangs, in the platform's frame. */
  const floor = (x: number, z: number) => lineFloor(x + group.position.x, z + group.position.z) - group.position.y;
  const line: Line = {
    geo: rope, material: painted,
    draw({ time, from: _from, fish, other }) {
      if (!out) return false;
      // (the rope's laid in the world's frame, the harpoon in the platform's)
      const world = (vector2: Vector3) => vector2.add(group.position);
      hit.copy(fish).sub(group.position); hit.y += 0.05;
      kick = Math.exp(-time / 0.07);
      if (time >= back) {
        // home: it seats with a little knock
        out = false; seat = 1; pitch = REST;
        pose();
        return false;
      }
      if (other === null) {
        // on its way out, fast at first, the rope whipping after it
        aim(hit, 1);
        pose();
        const scale5 = time / REACH, far = 1 - (1 - scale5) ** 1.6;
        to.subVectors(hit, muzzle);
        const span = to.length();
        dart.position.copy(muzzle).addScaledVector(to, far);
        dart.quaternion.setFromUnitVectors(vector, to.normalize());
        lay({ geometry: rope, from: world(tail.copy(muzzle)), to: world(to.copy(dart.position)), hang: {
          sag: sagOf(span * far, 0.05 * span * far * (1 - scale5)), wave: 0.11 * (1 - scale5) * Math.min(1, far * 3), waves: 2, phase: time * 55, floor: lineFloor,
        } });
        held = false;
        return true;
      }
      if (time < lets) {
        // struck: the rope's taut, twanging as it takes the fish's weight, and the barrel follows the fish up
        aim(hit, 0.5);
        pose();
        to.subVectors(hit, muzzle).normalize();
        dart.position.copy(hit);
        if (!held) { aimQ.setFromUnitVectors(vector, to); held = true; }
        dart.quaternion.copy(aimQ);
        const since = time - REACH;
        lay({ geometry: rope, from: world(tail.copy(muzzle)), to: world(to.copy(hit)), hang: { wave: 0.08 * Math.exp(-since / 0.07) * Math.cos(since * 75), phase: -Math.PI / 2 } });
        let0.copy(hit);
        return true;
      }
      // let go: the fish flies on, and the harpoon's reeled back in, its rope slack at first and tightening as it comes
      const progress = (time - lets) / (back - lets), entry = smooth(progress);
      pitch += (REST - pitch) * entry;
      pose();
      to.subVectors(muzzle, let0);
      const span = to.length() * (1 - entry);
      dart.position.copy(let0).addScaledVector(to, entry);
      dart.position.y = Math.max(dart.position.y - Math.sin(progress * Math.PI) * Math.min(0.9, span * 0.3), floor(dart.position.x, dart.position.z) + 0.05);
      // (it comes home point last, and lines up with the barrel as it nears it)
      dart.quaternion.copy(aimQ).slerp(head.quaternion, entry * entry);
      lay({ geometry: rope, from: world(tail.copy(muzzle)), to: world(to.copy(dart.position)), hang: {
        sag: sagOf(span, 0.12 * span * Math.sin(progress * Math.PI)), wave: 0.07 * Math.sin(progress * Math.PI), waves: 1.5, phase: -time * 30, floor: lineFloor,
      } });
      return true;
    },
    done() { if (out) { out = false; pose(); } },
  };
  pose();
  return {
    g: group, head, line,
    ready(dt, target, width) {
      seat = Math.max(0, seat - dt / 0.14);
      if (out) return;
      kick = Math.max(0, kick - dt / 0.1);
      wind = smooth(width);
      if (target) { hit.copy(target).sub(group.position); aim(hit, Math.min(1, dt * 7)); }
      else pitch += (REST - pitch) * Math.min(1, dt * 4);
      pose();
    },
    fired(fish, next) {
      wind = 0; kick = 1; held = false;
      back = Math.max(REACH + 0.18, Math.min(0.8, next - 0.16));
      lets = REACH + (back - REACH) * 0.55;
      hit.copy(fish).sub(group.position);
      aim(hit, 1);
      // (the harpoon's still in the muzzle as the gun kicks: it's out from the next frame)
      pose();
      out = true;
    },
  };
}

/**
 * The ice net: a fishing net hung between two wooden poles out in the water, sagging between them, with cork floats
 * along its top rope and a buoy at each end. Fish swim into it (unlocks.ts) from `src`.
 */
export function buildNet() {
  const group = new Group(); group.position.set(-1.2, 0, -10.8);
  const winner = 3.5, TOP = 1.45, BOTTOM = 0.12, SAG = 0.16;
  // Low: the poles, ropes and floats as plain shapes. High: rigged with lashings, a lead line and striped buoys
  // (propsMachines.ts). The net itself is the same on both.
  const low = quietly(() => new Group());
  group.add(low);
  for (const scale2 of [-1, 1]) {
    const pole = mesh({ geo: G.cyl, material: 0x7A5236, x: scale2 * (winner / 2 + 0.05), y: 0.55, z: 0, cast: true }); pole.scale.set(0.09, 2.1, 0.09); low.add(pole);
    low.add(mesh({ geo: new CylinderGeometry(0.1, 0.1, 0.12, 10), material: ROPE, x: scale2 * (winner / 2 + 0.05), y: TOP - 0.02, z: 0 }));
    low.add(mesh({ geo: new CylinderGeometry(0.11, 0.09, 0.06, 10), material: 0xE9D9C0, x: scale2 * (winner / 2 + 0.05), y: 1.62, z: 0, cast: true }));
    const buoy = mesh({ geo: G.sphere, material: CORAL, x: scale2 * (winner / 2 + 0.45), y: 0.06, z: 0.2, cast: true }); buoy.scale.setScalar(0.16); low.add(buoy);
  }
  // the net: a diamond mesh of rope, sagging in the middle and bellying out a little with the current
  const netTex = canvasTex(256, 96, (context, width, height) => {
    context.clearRect(0, 0, width, height);
    context.strokeStyle = '#F4F6F8'; context.lineWidth = 2.5;
    for (let x = -height; x < width + height; x += 16) {
      context.beginPath(); context.moveTo(x, 0); context.lineTo(x + height, height); context.stroke();
      context.beginPath(); context.moveTo(x, height); context.lineTo(x + height, 0); context.stroke();
    }
  });
  const sheet = new PlaneGeometry(winner, TOP - BOTTOM, 16, 6);
  const pos = sheet.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const progress = pos.getX(i) / winner + 0.5, value = pos.getY(i) / (TOP - BOTTOM) + 0.5; // 0..1 across, 0..1 up
    const dip = Math.sin(progress * Math.PI) * SAG * value;
    pos.setY(i, pos.getY(i) - dip);
    pos.setZ(i, Math.sin(progress * Math.PI) * 0.18 * (1 - value * 0.5));
  }
  sheet.computeVertexNormals();
  const net = new Mesh(sheet, new MeshLambertMaterial({ map: netTex.tex, transparent: true, alphaTest: 0.35, side: DoubleSide }));
  net.position.y = (TOP + BOTTOM) / 2; group.add(net);
  // the top rope, sagging like the net, with cork floats along it
  const top = new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => {
    const progress2 = i / 8;
    return V((progress2 - 0.5) * (winner + 0.1), TOP - Math.sin(progress2 * Math.PI) * SAG, Math.sin(progress2 * Math.PI) * 0.05);
  }));
  low.add(new Mesh(new TubeGeometry(top, 24, 0.025, 6), new MeshLambertMaterial({ color: ROPE })));
  for (let i = 1; i < 7; i++) {
    const point = top.getPoint(i / 7);
    const cork = mesh({ geo: new CylinderGeometry(0.07, 0.07, 0.14, 10), material: 0xD9A441, x: point.x, y: point.y, z: point.z, cast: true }); cork.rotation.z = Math.PI / 2;
    low.add(cork);
  }
  quietly(() => {
    const high = new Group();
    high.add(netRig({ winner, top: TOP, bottom: BOTTOM, sag: SAG }).mesh(), seasonLayer(netSnow(winner).mesh({ cast: false }), [1, 0, 0, 0]));
    group.add(high);
    detail(low, high);
  });
  scene.add(group);
  return { g: group, src: V(-1.2, 0.3, -10.8) };
}
