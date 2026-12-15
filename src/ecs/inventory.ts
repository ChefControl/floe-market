import { relation, trait, type Entity, type World } from '../vendor/koota/index';

export const StockCapacity = trait(() => ({ limit: 0 }));
export const Stack = trait(() => ({ landed: [] as Entity[], inbound: [] as Entity[] }));
export const CarriesPack = relation({ exclusive: true, autoDestroy: 'target' });
export const LocatedIn = relation({ exclusive: true, autoDestroy: 'source' });
export const DeliveringTo = relation({ exclusive: true });
const kinds = ['fish', 'rice', 'box', 'plate', 'bill', 'bowl', 'rrice', 'cfish', 'mush', 'item'] as const;
export type CargoKind = (typeof kinds)[number];
export const Cargo = trait(() => ({
  kind: 'item' as CargoKind,
  value: undefined as number | undefined,
  mush: false,
}));
export const Flight = trait(() => ({ elapsed: 0, duration: 0, arc: 0, slot: -1, sequence: 0 }));
// Only pure domain effects belong here. The arc and sound are optional observations.
export const OnLanding = trait(() => ({
  cancel: null as null | (() => void),
  commit: null as null | ((world: World, item: Entity) => void),
}));
export const Transit = trait(() => ({ next: 0, order: [] as Entity[] }));

// Normal removal goes through withdraw/retire. These hooks also reconcile the
// ordered indices when Koota cascades destruction through an owner or pack.
export function trackInventory(world: World) {
  const transit = world.get(Transit)!;
  function forget(list: Entity[], e: Entity) {
    const i = list.indexOf(e);
    if (i >= 0) list.splice(i, 1);
  }
  const release = world.onRemove(LocatedIn, (e, owner) => {
    if (!world.has(owner)) return;
    const stack = owner.get(Stack);
    if (stack) {
      forget(stack.landed, e);
      forget(stack.inbound, e);
    }
  });
  const cancel = world.onRemove(Flight, (e) => forget(transit.order, e));
  const settle = world.onRemove(OnLanding, (e) => e.get(OnLanding)?.cancel?.());
  return () => {
    settle();
    cancel();
    release();
  };
}

export function clearStock(world: World, store: Entity) {
  if (!world.has(store) || !store.has(Stack)) throw Error('Unknown store');
  const { landed } = store.get(Stack)!;
  for (const e of landed) {
    if (!world.has(e) || e.has(Flight) || e.targetFor(LocatedIn) !== store)
      throw Error('Invalid landed stock');
  }
  for (const e of landed.slice()) {
    withdraw(store, e);
    e.destroy();
  }
}
export function retireStore(world: World, store: Entity) {
  if (!world.has(store) || !store.has(Stack)) throw Error('Unknown store');
  if (store.get(Stack)!.inbound.length) throw Error('Cannot retire a container with deliveries pending');
  clearStock(world, store);
  store.destroy();
}

export function discardAfterFlight(world: World, item: Entity, from: Entity, duration: number, arc: number) {
  if (
    !world.has(item) ||
    !world.has(from) ||
    !item.has(Cargo) ||
    item.has(OnLanding) ||
    !Number.isFinite(duration) ||
    duration < 0 ||
    !Number.isFinite(arc) ||
    !withdraw(from, item)
  )
    throw Error('Invalid discard');
  launch(world, item, duration, arc);
  item.add(OnLanding);
  item.get(OnLanding)!.commit = (_, e) => e.destroy();
}

export function checkInventory(world: World) {
  const members = new Set<Entity>();
  const flights = world.get(Transit)!.order;
  if (new Set(flights).size !== flights.length) throw Error('Duplicate flight');
  for (const e of flights) if (!world.has(e) || !e.has(Flight)) throw Error('Stale flight');
  for (const store of world.query(Stack)) {
    const { landed, inbound } = store.get(Stack)!;
    for (const list of [landed, inbound])
      for (const e of list) {
        if (
          !world.has(e) ||
          !e.has(Cargo) ||
          members.has(e) ||
          e.targetFor(LocatedIn) !== store ||
          (list === inbound) !== e.has(Flight)
        )
          throw Error('Invalid stock index');
        members.add(e);
      }
  }
  for (const e of world.query(LocatedIn('*'))) if (!members.has(e)) throw Error('Missing stock index');
  for (const e of world.query(Flight)) if (!flights.includes(e)) throw Error('Unscheduled flight');
}

export function container(world: World, limit: number) {
  if (!Number.isSafeInteger(limit) || limit < 0) throw RangeError('Invalid capacity');
  const e = world.spawn(StockCapacity, Stack);
  e.get(StockCapacity)!.limit = limit;
  return e;
}
export function equip(world: World, actor: Entity, pack: Entity) {
  if (
    !world.has(actor) ||
    !world.has(pack) ||
    !pack.has(Stack) ||
    actor === pack ||
    actor.targetFor(CarriesPack) !== undefined ||
    world.query(CarriesPack('*')).some((other) => other.targetFor(CarriesPack) === pack)
  )
    throw Error('Invalid pack owner');
  actor.add(CarriesPack(pack));
}
export function cargo(world: World, kind: CargoKind, value?: number, mush = false) {
  if (
    !kinds.includes(kind) ||
    (value !== undefined && (!Number.isFinite(value) || value < 0)) ||
    (kind === 'bill' && value === undefined)
  )
    throw Error('Invalid cargo');
  const e = world.spawn(Cargo);
  Object.assign(e.get(Cargo)!, { kind, value, mush });
  return e;
}
export function occupancy(e: Entity) {
  const s = e.get(Stack)!;
  return s.landed.length + s.inbound.length;
}
export const room = (e: Entity) => occupancy(e) < e.get(StockCapacity)!.limit;
export function select(e: Entity, kind?: string) {
  const { landed } = e.get(Stack)!;
  for (let i = landed.length - 1; i >= 0; i--) {
    if (kind === undefined || landed[i].get(Cargo)!.kind === kind) return landed[i];
  }
}
export function withdraw(from: Entity, item: Entity) {
  if (item.targetFor(LocatedIn) !== from || item.has(Flight)) return false;
  const { landed } = from.get(Stack)!;
  const i = landed.indexOf(item);
  if (i < 0) return false;
  landed.splice(i, 1);
  item.remove(LocatedIn(from));
  return true;
}
export function launch(world: World, item: Entity, duration: number, arc: number) {
  if (
    !world.has(item) ||
    item.has(Flight) ||
    item.targetFor(LocatedIn) !== undefined ||
    !Number.isFinite(duration) ||
    duration < 0 ||
    !Number.isFinite(arc)
  )
    throw Error('Invalid flight');
  schedule(world, item, duration, arc, -1);
}
function schedule(world: World, item: Entity, duration: number, arc: number, slot: number) {
  if (!world.has(Transit)) world.add(Transit);
  const transit = world.get(Transit)!;
  item.add(Flight);
  Object.assign(item.get(Flight)!, { duration, arc, slot, sequence: transit.next++ });
  transit.order.push(item);
}
// Validate the entire operation before detaching anything. Destination owns the item from launch.
export function deposit(world: World, item: Entity, to: Entity, duration = 0, arc = 0, from?: Entity) {
  return place(world, item, to, duration, arc, from, false);
}
// Stage changes and fish already on the chopping block have committed output. Original V7
// allows these transfers to temporarily exceed the normal limit, blocking all further pickups.
export function acceptCommitted(
  world: World,
  item: Entity,
  to: Entity,
  duration: number,
  arc: number,
  kind: 'fish' | 'bill',
) {
  return (
    world.has(item) &&
    item.get(Cargo)?.kind === kind &&
    place(world, item, to, duration, arc, undefined, true)
  );
}
function place(
  world: World,
  item: Entity,
  to: Entity,
  duration: number,
  arc: number,
  from: Entity | undefined,
  committed: boolean,
) {
  if (
    !world.has(item) ||
    !world.has(to) ||
    !to.has(Stack) ||
    !item.has(Cargo) ||
    from === to ||
    item.has(Flight) ||
    item.targetFor(LocatedIn) !== from ||
    (!committed && !room(to)) ||
    !Number.isFinite(duration) ||
    duration < 0 ||
    !Number.isFinite(arc)
  )
    return false;
  if (from !== undefined && (!world.has(from) || !withdraw(from, item))) return false;
  const stack = to.get(Stack)!;
  item.add(LocatedIn(to));
  if (duration > 0) {
    schedule(world, item, duration, arc, occupancy(to));
    stack.inbound.push(item);
  } else stack.landed.push(item);
  return true;
}
export function advance(
  world: World,
  dt: number,
  observe?: (e: Entity, fraction: number, arc: number) => void,
) {
  if (!Number.isFinite(dt) || dt < 0) throw RangeError('Invalid flight step');
  const transit = world.get(Transit);
  if (!transit) return;
  const { order } = transit;
  // Include a flight launched by a landing callback in this frame, in insertion order.
  // Each identity advances at most once even if a handler relaunches itself.
  if (!order.length) return;
  const queue = order.slice();
  let last = transit.next;
  for (const e of queue) {
    if (!world.has(e) || !e.has(Flight)) continue;
    const f = e.get(Flight)!;
    f.elapsed += dt;
    const k = f.duration ? Math.min(1, f.elapsed / f.duration) : 1;
    if (k === 1) {
      order.splice(order.indexOf(e), 1);
      e.remove(Flight);
      const owner = e.targetFor(LocatedIn);
      if (owner !== undefined) {
        const stack = owner.get(Stack)!;
        const index = stack.inbound.indexOf(e);
        if (index < 0) throw Error('Missing inbound item');
        stack.inbound.splice(index, 1);
        stack.landed.push(e);
      }
      const commit = e.get(OnLanding)?.commit;
      if (commit) {
        e.get(OnLanding)!.cancel = null;
        e.remove(OnLanding);
        commit(world, e);
      }
    }
    observe?.(e, k, f.arc);
    if (transit.next > last) {
      // Handlers append in sequence order. A handler may also retire another pending item.
      for (const child of order)
        if (child.get(Flight)!.sequence >= last && !queue.includes(child)) queue.push(child);
      last = transit.next;
    }
  }
}

// Project V7 goods from both landed and reserved stock, independently of any model.
export function contents(store: Entity) {
  const { landed, inbound } = store.get(Stack)!;
  return landed.concat(inbound).map((e) => e.get(Cargo)!);
}
export function cashValue(store: Entity) {
  return contents(store).reduce((sum, bill) => sum + (bill.value ?? 0), 0);
}
