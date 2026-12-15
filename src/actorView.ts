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
  if (!e.has(Pose)) throw Error('Actor requires a pose before binding');
  available(g, e);
  const previous = views.get(e);
  if (previous && previous !== g) release(e);
  views.set(e, g);
  owners.set(g, e);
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
  e: Entity,
) {
  if (!session.active || !session.world.has(e) || !e.has(Pose) || !e.has(Locomotion))
    throw Error('Cannot bind an expired or incomplete actor');
  available(actor.g, e);
  project(actor, e.get(Locomotion)!);
  const position = bindPosition(e, actor.g);
  Object.defineProperties(actor, { position: { value: position }, entity: { value: e } });
  return position;
}
