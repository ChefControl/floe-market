import { description } from './goods';
import { Mesh, Object3D, Vector3 } from 'three';
import { scene } from './render';
import { fwd, V } from './util';
import { gameSession, gameWorld } from './ecs/session';
import {
  acceptCommitted,
  advance,
  Cargo,
  cargo,
  container,
  deposit,
  Flight,
  launch,
  LocatedIn,
  occupancy,
  room,
  select,
  Stack,
  StockCapacity,
  withdraw,
} from './ecs/inventory';
import { collectBill } from './ecs/progress';
import { clearStock, discardAfterFlight, retireStore } from './ecs/inventory';
import type { Entity } from './vendor/koota/index';

const handles = new WeakMap<Object3D, Entity>();
const retired = new WeakSet<Mesh>();
function retireBinding(m: Mesh) {
  handles.delete(m);
  retired.add(m);
}
const models = new Map<Entity, Mesh>();
const arcs = new Map<
  Entity,
  {
    m: Object3D;
    from: Vector3;
    toFn: () => Vector3;
    done?: () => void;
    transient: boolean;
  }
>();
// Simulation can consume cargo with no frame, sound or animation callback.
const unsubscribe = gameWorld().onRemove(Cargo, (e) => {
  // A paid receipt can retire its entity before the last visual sample.
  // Cancel any orphaned view arc when destruction occurred in transit.
  if (e.has(Flight)) arcs.delete(e);
  const m = models.get(e);
  if (!m) return;
  models.delete(e);
  retireBinding(m);
  scene.remove(m);
});
gameSession().onStop(unsubscribe);
gameSession().onStop(() => {
  arcs.clear();
  for (const m of models.values()) retireBinding(m);
  models.clear();
});

export function itemHandle(m: Mesh, existing?: Entity) {
  if (retired.has(m) && existing === undefined) throw Error('Retired view');
  const had = handles.get(m);
  if (had !== undefined) {
    if ((existing !== undefined && existing !== had) || !gameWorld().has(had)) throw Error('Stale binding');
    return had;
  }
  if (existing !== undefined && (!gameWorld().has(existing) || !existing.has(Cargo)))
    throw Error('Invalid item');
  if (existing !== undefined) {
    const previous = models.get(existing);
    if (previous) {
      retireBinding(previous);
      const parent = previous.parent;
      previous.removeFromParent();
      m.position.copy(previous.position);
      parent?.add(m);
      const arc = arcs.get(existing);
      if (arc) arc.m = m;
    }
  }
  if (existing !== undefined && existing.targetFor(LocatedIn) !== undefined && !m.parent) scene.add(m);
  const good = description(m);
  const e =
    existing ??
    (good
      ? cargo(gameWorld(), good.kind, good.value, good.mush)
      : cargo(gameWorld(), m.userData.kind ?? 'item'));
  const data = e.get(Cargo)!;
  for (const key of ['kind', 'value', 'mush'] as const) {
    if (!(key in m.userData)) continue;
    Object.defineProperty(m.userData, key, {
      enumerable: true,
      configurable: true,
      get: () => data[key],
      set: () => {},
    });
  }
  retired.delete(m);
  handles.set(m, e);
  models.set(e, m);
  return e;
}
// View release after the simulation has handed an item to a machine or shelf.
export function releaseView(e:Entity){
 const m=models.get(e);
 if(m){models.delete(e);retireBinding(m);}
 return m;
}
export function detachItem(m: Mesh) {
  const e = itemHandle(m);
  if (e.has(Flight) || e.targetFor(LocatedIn) !== undefined) throw Error('Cannot detach moving stock');
  models.delete(e);
  retireBinding(m);
  return e;
}
export function discard(m: Mesh) {
  const e = handles.get(m);
  if (e !== undefined) {
    if (e.has(Flight) || e.targetFor(LocatedIn) !== undefined) throw Error('Item still in use');
    models.delete(e);
    retireBinding(m);
    e.destroy();
  } else retired.add(m);
  scene.remove(m);
}
export function fly(m: Object3D, toFn: () => Vector3, dur: number, arc: number, done?: () => void) {
  if (!Number.isFinite(dur) || dur < 0 || !Number.isFinite(arc)) throw Error('Invalid flight');
  const item = handles.get(m);
  const transient = item === undefined || item.has(Flight);
  const e = transient ? gameWorld().spawn() : item;
  launch(gameWorld(), e, dur, arc);
  arcs.set(e, { m, from: m.position.clone(), toFn, done, transient });
}
export function showFlight(e: Entity, toFn:()=>Vector3,done?:()=>void) {
  const m=models.get(e);
  if(m && e.has(Flight)) arcs.set(e,{m,from:m.position.clone(),toFn,done,transient:false});
}
export function updFlights(dt: number) {
  advance(gameWorld(), dt, (e, k, arc) => {
    const f = arcs.get(e);
    if (!f) return;
    const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    f.m.position.lerpVectors(f.from, f.toFn(), ease);
    f.m.position.y += arc * 4 * k * (1 - k);
    if (k === 1) {
      arcs.delete(e);
      if (f.transient) e.destroy();
      f.done?.();
    }
  });
}

export type Slot = (i: number) => Vector3;
export const model = (e: Entity) => models.get(e)!;

function accepts(item: Mesh | Entity, dur: number, arc: number, kind?: 'fish' | 'bill') {
  if (!Number.isFinite(dur) || dur < 0 || !Number.isFinite(arc)) return false;
  if (typeof item !== 'number' && retired.has(item)) return false;
  const e = typeof item === 'number' ? item : handles.get(item);
  if (e !== undefined)
    return (
      gameWorld().has(e) &&
      e.has(Cargo) &&
      !e.has(Flight) &&
      e.targetFor(LocatedIn) === undefined &&
      (!kind || e.get(Cargo)!.kind === kind)
    );
  return !kind || (typeof item !== 'number' && description(item)?.kind === kind);
}
export class Holder {
  private readonly session = gameSession();
  private readonly store: Entity;
  private readonly index;
  get entity() {
    if (
      !this.session.active ||
      !this.session.world.has(this.store) ||
      !this.store.has(Stack) ||
      !this.store.has(StockCapacity)
    )
      throw Error('Invalid or retired holder');
    return this.store;
  }
  constructor(
    public slot: Slot,
    cap: number,
    entity?: Entity,
  ) {
    this.store = entity ?? container(this.session.world, cap);
    this.index = this.entity.get(Stack)!;
  }
  get cap() {
    return this.entity.get(StockCapacity)!.limit;
  }
  set cap(n: number) {
    if (!Number.isSafeInteger(n) || n < 0) throw Error('Invalid capacity');
    this.entity.get(StockCapacity)!.limit = n;
  }
  get items() {
    return this.index.landed.map(model).filter(Boolean);
  }
  get inbound() {
    return this.index.inbound.map(model).filter(Boolean);
  }
  get incoming() {
    return this.index.inbound.length;
  }
  get n() {
    return occupancy(this.entity);
  }
  hasRoom() {
    return room(this.entity);
  }
  all() {
    return this.items.concat(this.inbound);
  }

  get landed() {
    return this.index.landed.length;
  }
  collect(toFn: () => Vector3, done: () => void) {
    const e = select(this.entity);
    if (e === undefined) return false;
    collectBill(gameWorld(), e, this.entity);
    const m = models.get(e);
    if (m) arcs.set(e, { m, from: m.position.clone(), toFn, done, transient: false });
    return true;
  }
  throwAway(toFn: () => Vector3, dur: number, arc: number) {
    const e = select(this.entity);
    if (e === undefined) return false;
    discardAfterFlight(gameWorld(), e, this.entity, dur, arc);
    const m = models.get(e);
    if (m) arcs.set(e, { m, from: m.position.clone(), toFn, transient: false });
    return true;
  }
  transfer(to: Holder, dur: number, arc: number, kind?: string) {
    const e = select(this.entity, kind);
    if (e === undefined || !deposit(gameWorld(), e, to.entity, dur, arc, this.entity)) return false;
    to.drawArrival(e);
    return true;
  }
  drawArrival(e: Entity, cb?: (m: Mesh) => void) {
    const m = models.get(e);
    if (!m) return;
    if (!m.parent) scene.add(m);
    const idx = e.get(Flight)?.slot;
    const done = () => {
      const bound = models.get(e);
      if (!bound) return;
      bound.position.copy(this.slot(this.index.landed.indexOf(e)));
      cb?.(bound);
    };
    if (idx === undefined) done();
    else arcs.set(e, { m, from: m.position.clone(), toFn: () => this.slot(idx), done, transient: false });
  }
  receive(m: Mesh, dur = 0.3, arc = 0.9, cb?: (m: Mesh) => void) {
    if (!accepts(m, dur, arc) || !this.hasRoom()) return false;
    const e = itemHandle(m);
    if (!deposit(gameWorld(), e, this.entity, dur, arc)) return false;
    this.drawArrival(e, cb);
    return true;
  }
  receiveFillet(m: Mesh | Entity, dur: number, arc: number) {
    if (!accepts(m, dur, arc, 'fish')) throw Error('Invalid committed transfer');
    const store = this.entity;
    const e = typeof m === 'number' ? m : itemHandle(m);
    if (!acceptCommitted(gameWorld(), e, store, dur, arc, 'fish')) throw Error('Invalid committed fillet');
    this.drawArrival(e);
  }
  receiveCommittedBill(m: Mesh | Entity, dur: number, arc: number) {
    if (!accepts(m, dur, arc, 'bill')) throw Error('Invalid committed transfer');
    const store = this.entity;
    const e = typeof m === 'number' ? m : itemHandle(m);
    if (!acceptCommitted(gameWorld(), e, store, dur, arc, 'bill')) throw Error('Invalid committed bill');
    this.drawArrival(e);
  }
  receiveBill(m: Mesh, dur: number, arc: number, overflowDuration: number) {
    if (!accepts(m, dur, arc, 'bill') || !Number.isFinite(overflowDuration) || overflowDuration < 0)
      throw Error('Invalid bill transfer');
    if (this.hasRoom()) {
      if (!this.receive(m, dur, arc)) throw Error('Rejected bill');
      return;
    }
    // Only a landed bill can absorb an overflow payment in V7.
    const top = select(this.entity);
    if (top === undefined) return this.receiveCommittedBill(m, overflowDuration, arc);
    const data = top.get(Cargo)!;
    const existing = handles.get(m);
    const value = existing === undefined ? description(m)?.value : existing.get(Cargo)!.value;
    if (
      data.kind !== 'bill' ||
      data.value === undefined ||
      value === undefined ||
      !Number.isFinite(value) ||
      !Number.isFinite(data.value + value) ||
      value < 0
    )
      throw Error('Invalid till merge');
    data.value += value;
    discard(m);
  }
  put(m: Mesh) {
    return this.receive(m, 0, 0);
  }
  take(kind?: string) {
    const e = select(this.entity, kind);
    if (e === undefined || !models.has(e)) return null;
    return withdraw(this.entity, e) ? model(e) : null;
  }
  takeKind(kind: string) {
    return this.take(kind);
  }
  remove(m: Mesh) {
    const e = handles.get(m);
    if (e === undefined || !withdraw(this.entity, e)) throw Error('Missing landed item');
  }
  discardTop(kind?: string) {
    const item = select(this.entity, kind);
    if (item === undefined || !withdraw(this.entity, item)) return false;
    item.destroy();
    return true;
  }
  drainEntities() {
    const items = this.index.landed.slice();
    for (const item of items) if (!withdraw(this.entity, item)) throw Error('Invalid handover');
    return items;
  }
  drain() {
    const items = this.items;
    for (const m of items) this.remove(m);
    return items;
  }
  count(kind: string) {
    return this.index.landed.filter((e) => e.get(Cargo)!.kind === kind).length;
  }
  layout(rotY?: number) {
    for (let i = 0; i < this.index.landed.length; i++) {
      const m = models.get(this.index.landed[i]);
      if (!m) continue;
      m.position.copy(this.slot(i));
      if (rotY !== undefined) m.rotation.y = rotY;
    }
  }
  clear() {
    clearStock(gameWorld(), this.entity);
  }
  retire() {
    retireStore(gameWorld(), this.entity);
  }
}

/** Stack slot in front of a walking character's chest. */
export function carrySlot(ent: { position?: Vector3; g: Object3D; h: number }, i: number) {
  const f = fwd(ent.h);
  const p = ent.position ?? ent.g.position;
  return V(p.x + f.x * 0.42, p.y + 0.5 + i * 0.085, p.z + f.z * 0.42);
}
