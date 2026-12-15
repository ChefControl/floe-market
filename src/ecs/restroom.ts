import type { Entity } from '../vendor/koota/index';
import type { Session } from './session';
import { Losses } from './progress';
import { Control, Locomotion, Pose, teleport } from './motion';

type Layout = Session['layout'];
type XZ = { x: number; z: number };
export const restroom = (s: Layout['SALON']) => ({
  x0: 2,
  x1: s.x1 - 0.06,
  z0: 1.45,
  z1: s.side - 0.06,
  h: 1.7,
});
export const DOOR = { z0: 1.98, z1: 2.7, h: 1.55 };
export const DOOR_Z = (DOOR.z0 + DOOR.z1) / 2;

export const PAD = { x: 2 - 0.62, z: DOOR_Z };
/** The toilet against the east wall, facing the door, and where the player sits on it (how high their feet are); the
 *  sink against the north partition. */
export const TOILET = { z: DOOR_Z, seat: 0.42 };
export const sitting = (STALL: ReturnType<typeof restroom>) => ({
  x: STALL.x1 - 0.52,
  y: TOILET.seat - 0.335,
});

const REACH = 0.6;

/**
 * The cry, in seconds from the button: the door's open, the player's in, sat down, the door's shut, the sobbing's
 * over (moving jumps here), they're up with the door open, out on the pad, and the door's shut behind them.
 */
export const T = {
  open: 0.35,
  inside: 1.5,
  sat: 1.9,
  shut: 2.1,
  sobbed: 8.7,
  up: 9.1,
  out: 10.3,
  done: 10.7,
};
/** `a` to `b` by `k`. */
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** How far through `[a, b]` `t` is, 0 to 1. */
export const within = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));

export const cryState = () => ({ on: false, t: 0, lost: 0, from: { x: 0, z: 0 } });
type Cry = ReturnType<typeof cryState>;
export function byStall(layout: Layout, p: XZ & { y: number }) {
  const { SHIP } = layout;
  return layout.inSalon(p) && Math.hypot(p.x - SHIP.x - PAD.x, p.z - SHIP.z - PAD.z) < REACH;
}
export function beginCry(session: Session, actor: Entity, cry: Cry) {
  if (!session.active || cry.on || session.layout.level.down || !session.layout.casinoBoat.docked)
    return false;
  const p = actor.get(Pose)!,
    control = actor.get(Control)!,
    loss = session.world.get(Losses)!;
  if (!byStall(session.layout, p) || control.held || loss.down <= 0) return false;
  Object.assign(cry, { on: true, t: 0, lost: loss.down, from: { x: p.x, z: p.z } });
  control.held = true;
  loss.down = 0;
  return true;
}
const easeOut = (k: number) => 1 - (1 - k) ** 3;
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

export function cryTurn(session: Session, actor: Entity, cry: Cry, dt: number, moving: boolean) {
  if (!session.active || !cry.on) return;
  const { SHIP, UPPER, SALON } = session.layout;
  const STALL = restroom(SALON),
    SIT = sitting(STALL);
  const player = actor.get(Locomotion)!,
    pos = actor.get(Pose)!;
  const place = (x: number, y: number, z: number) => teleport(session, actor, { x, y, z });
  const sit = (k: number) => place(pos.x, UPPER + SIT.y * easeInOut(k), pos.z);
  const t = (cry.t += dt);
  if (t > T.shut && t < T.sobbed && moving) cry.t = T.sobbed;
  /** Turns the player's heading towards `h`. */
  function turn(h: number, dt: number, rate = 10) {
    let d = h - player.h;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    player.h += d * Math.min(1, dt * rate);
  }
  /** Walks the player along `path` (ship's own space), `k` of the way. */
  function walk(path: XZ[], k: number, dt: number) {
    const legs = path.slice(1).map((q, i) => Math.hypot(q.x - path[i].x, q.z - path[i].z));
    let d = k * legs.reduce((a, b) => a + b, 0),
      i = 0;
    while (i < legs.length - 1 && d > legs[i]) d -= legs[i++];
    const a = path[i],
      b = path[i + 1],
      f = Math.min(1, d / (legs[i] || 1));
    place(SHIP.x + lerp(a.x, b.x, f), UPPER, SHIP.z + lerp(a.z, b.z, f));
    if (legs[i] > 0.01) turn(Math.atan2(b.x - a.x, b.z - a.z), dt, 14);
  }

  const pad: XZ = { x: cry.from.x - SHIP.x, z: cry.from.z - SHIP.z },
    out: XZ = { x: PAD.x, z: PAD.z };
  const doorway: XZ = { x: STALL.x0 + 0.3, z: DOOR_Z },
    front: XZ = { x: SIT.x - 0.3, z: TOILET.z };
  const seat: XZ = { x: SIT.x, z: TOILET.z };
  player.moving = false;
  if (t < T.inside) {
    // the door opens, and in they go
    if (t < 0.25) turn(Math.PI / 2, dt);
    else {
      walk([pad, { x: STALL.x0 - 0.3, z: DOOR_Z }, doorway, front], easeInOut(within(t, 0.25, T.inside)), dt);
      player.moving = true;
    }
  } else if (t < T.sobbed) {
    // turned round to face the door, sitting down on the lid, and sobbing once it's shut
    const k = within(t, T.inside, T.sat);
    place(SHIP.x + lerp(front.x, seat.x, easeOut(k)), UPPER, SHIP.z + seat.z);
    turn(-Math.PI / 2, dt, 12);
    sit(k);
  } else if (t < T.up) {
    // up off the lid, the door opening
    const k = within(t, T.sobbed, T.up);
    place(SHIP.x + lerp(seat.x, front.x, easeOut(k)), UPPER, SHIP.z + seat.z);
    sit(1 - k);
  } else if (t < T.out) {
    walk([front, doorway, { x: STALL.x0 - 0.3, z: DOOR_Z }, out], easeInOut(within(t, T.up, T.out)), dt);
    player.moving = true;
  } else place(SHIP.x + out.x, UPPER, SHIP.z + out.z);

  if (t >= T.done) {
    cry.on = false;
    actor.get(Control)!.held = false;
  }
  return t;
}
