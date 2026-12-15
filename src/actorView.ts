import { Vector3, type Object3D } from 'three';
import { Pose, Locomotion } from './ecs/motion';
import { project } from './ecs/project';
import { gameSession } from './ecs/session';
import type { Entity } from './vendor/koota/index';

// A bound transform is an output. Three.js can still call position setters during
// scene operations, but only the simulation and explicit commands move actors.
// Rebinding a model never initializes the pose a second time.
const views = new Map<Entity, Object3D>();
const session = gameSession();
const owners = new WeakMap<Object3D, Entity>();
function available(g: Object3D, e?: Entity) {
  const owner = owners.get(g);
  if (owner !== undefined && owner !== e) throw Error('View already bound');
}
function release(e: Entity) {
  const g = views.get(e);
  if (!g) return;
  for (const key of ['x', 'y', 'z'] as const)
    Object.defineProperty(g.position, key, {
      value: g.position[key],
      writable: true,
      configurable: true,
      enumerable: true,
    });
  owners.delete(g);
  views.delete(e);
}
session.onStop(() => {
  for (const e of views.keys()) release(e);
});
session.onStop(
  session.world.onRemove(Pose, (e) => {
    release(e);
  }),
);
export function bindPosition(e: Entity, g: Object3D) {
  if (!session.active || !session.world.has(e)) throw Error('Cannot bind an expired actor');
  available(g, e);
  const previous = views.get(e);
  if (previous && previous !== g) release(e);
  views.set(e, g);
  owners.set(g, e);
  if (!e.has(Pose)) {
    const { x, y, z } = g.position;
    e.add(Pose);
    Object.assign(e.get(Pose)!, { x, y, z });
  }
  const data = e.get(Pose)!;
  for (const key of ['x', 'y', 'z'] as const) {
    Object.defineProperty(g.position, key, {
      enumerable: true,
      configurable: true,
      get: () => data[key],
      set: () => {},
    });
  }
  return project(new Vector3(), data);
}
export function bindWalker(
  actor: { g: Object3D; h: number; speed: number; moving: boolean },
  existing?: Entity,
) {
  if (!session.active || (existing !== undefined && !session.world.has(existing)))
    throw Error('Cannot bind an expired actor');
  available(actor.g, existing);
  const e = existing ?? session.world.spawn();
  if (!e.has(Locomotion)) {
    const { h, speed, moving } = actor;
    e.add(Locomotion);
    Object.assign(e.get(Locomotion)!, { h, speed, moving });
  }
  project(actor, e.get(Locomotion)!);
  const position = bindPosition(e, actor.g);
  Object.defineProperties(actor, { position: { value: position }, entity: { value: e } });
  return position;
}
