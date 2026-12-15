import { trait } from '../vendor/koota/index';
export const Pose = trait(() => ({ x: 0, y: 0, z: 0 }));
export const Locomotion = trait(() => ({ h: 0, speed: 0, moving: false }));
export const Control = trait(() => ({
  tossed:false, inReach:false,
  tPick: 0,
  tDrop: 0,
  tCash: 0,
  tCatch: 0,
  tPay: 0,
  held: false,
  stride: 1,
  booped: null as null | { x0: number; z0: number; x1: number; z1: number; t: number },
}));
interface Point {
  x: number;
  z: number;
}
interface Motion {
  speed: number;
  h: number;
  moving: boolean;
}
export function approach(p: Point, e: Motion, target: Point, dt: number) {
  const dx = target.x - p.x,
    dz = target.z - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.06) {
    e.moving = false;
    return true;
  }
  const st = Math.min(d, e.speed * dt);
  p.x += (dx / d) * st;
  p.z += (dz / d) * st;
  e.h = Math.atan2(dx, dz);
  e.moving = true;
  return false;
}
export function steer(
  p: Point,
  e: Motion & { stride?: number },
  mv: Point,
  dt: number,
  stride = e.stride ?? 1,
) {
  const v = e.speed * stride * dt;
  p.x += mv.x * v;
  p.z += mv.z * v;
  const target = Math.atan2(mv.x, mv.z);
  const d = target - e.h;
  e.h += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 14);
  e.moving = true;
}

import type { Entity } from '../vendor/koota/index';
import type { Session } from './session';
import { Tipsy } from './progress';

export const BOOP_SECS = 0.5;
export const block = { x: 0.5, z: -5.6 };
export function teleport(session: Session, actor: Entity, p: Point & { y: number }) {
  if (
    !session.active ||
    !session.world.has(actor) ||
    !actor.has(Pose) ||
    ![p.x, p.y, p.z].every(Number.isFinite)
  )
    throw Error('Invalid teleport');
  Object.assign(actor.get(Pose)!, { x: p.x, y: p.y, z: p.z });
}

export function movePlayer(
  session: Session,
  actor: Entity,
  dt: number,
  input: Point | null,
  obstacles?: () => void,
) {
  const { layout, world } = session;
  if (
    !session.active ||
    !world.has(actor) ||
    !actor.has(Pose) ||
    !actor.has(Control) ||
    !actor.has(Locomotion) ||
    !Number.isFinite(dt) ||
    dt < 0 ||
    (input && (!Number.isFinite(input.x) || !Number.isFinite(input.z)))
  )
    throw Error('Invalid movement');
  const p = actor.get(Pose)!,
    control = actor.get(Control)!,
    motion = actor.get(Locomotion)!;
  const tipsy = world.get(Tipsy)!;
  tipsy.t = Math.max(0, tipsy.t - dt);
  const b = control.booped;
  if (b) {
    b.t = Math.min(1, b.t + dt / BOOP_SECS);
    const k = 1 - (1 - b.t) ** 2;
    p.x = b.x0 + (b.x1 - b.x0) * k;
    p.z = b.z0 + (b.z1 - b.z0) * k;
    motion.moving = false;
    if (b.t >= 1) control.booped = null;
  } else if (!control.held && input) {
    tipsy.clock += dt;
    let mv = input;
    if (tipsy.t > 0) {
      const a = Math.sin(tipsy.clock * 5.5) * 0.9 * Math.min(1, tipsy.t),
        c = Math.cos(a),
        s = Math.sin(a);
      mv = { x: input.x * c - input.z * s, z: input.x * s + input.z * c };
    }
    steer(p, motion, mv, dt, control.stride);
  } else if (!control.held) motion.moving = false;
  layout.keepOnFloor(p, layout.walkable());
  obstacles?.();
  if (
    !layout.level.down &&
    p.x > block.x - 1 &&
    p.x < block.x + 1 &&
    p.z < block.z + 0.8 &&
    p.z > block.z - 0.8
  ) {
    const ex = p.x < block.x ? block.x - 1 : block.x + 1;
    if (Math.abs(p.x - ex) < Math.abs(p.z - (block.z + 0.8))) p.x = ex;
    else p.z = block.z + 0.8;
  }
  const gy = layout.groundY(p, layout.level.down);
  p.y = Math.abs(gy - p.y) > 5 ? gy : p.y + (gy - p.y) * Math.min(1, dt * 14);
  if (control.booped) p.y = gy + Math.sin(Math.PI * control.booped.t) * 0.45;
}
