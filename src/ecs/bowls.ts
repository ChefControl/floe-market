import { trait, type Entity, type World } from '../vendor/koota/index';
import { Cargo, cargo, container, deposit, Stack, withdraw } from './inventory';

// Player service historically prices the first bowl in hand but transfers the last.
// Preserve both that sale price and the actual bowl's identity and ingredients.
export const ServingPrice = trait(() => ({ mushroom: false }));
const mushroomPrice = (e: Entity) => e.get(ServingPrice)?.mushroom ?? e.get(Cargo)!.mush;

// V7 and the forecast engine expect boolean arrays. Each live slot reads its bowl directly.
// No entity or world is enumerable on the projection, so structuredClone gets ordinary values.
export function bowlQueues(world: World) {
  const queues = new Map<boolean[], Entity>();
  function queue(values: boolean[]) {
    let store = queues.get(values);
    if (store === undefined) {
      store = container(world, Number.MAX_SAFE_INTEGER);
      queues.set(values, store);
    }
    const handles = store.get(Stack)!.landed;
    // A saved game, balance fixture or reset can supply plain stock.
    while (handles.length > values.length) {
      const e = handles[handles.length - 1];
      withdraw(store, e);
      e.destroy();
    }
    while (handles.length < values.length) {
      const index = handles.length;
      deposit(world, cargo(world, 'bowl', undefined, values[index]), store);
      expose(values, handles, index);
    }
    return store;
  }
  function expose(values: boolean[], handles: Entity[], i: number) {
    Object.defineProperty(values, i, {
      enumerable: true,
      configurable: true,
      get: () => mushroomPrice(handles[i]),
      set: (v: boolean) => {
        const price = handles[i].get(ServingPrice);
        if (price) price.mushroom = v;
        else handles[i].get(Cargo)!.mush = v;
      },
    });
  }
  function add(values: boolean[], item: Entity, front = false) {
    const store = queue(values);
    if (item.get(Cargo)?.kind !== 'bowl' || !deposit(world, item, store)) throw Error('Invalid bowl');
    const handles = store.get(Stack)!.landed;
    if (front) handles.unshift(handles.pop()!);
    expose(values, handles, handles.length - 1);
  }
  function take(values: boolean[]) {
    const store = queue(values),
      item = store.get(Stack)!.landed[0];
    if (item === undefined || !withdraw(store, item)) throw Error('Missing bowl');
    values.length--;
    return item;
  }
  function release(values: boolean[]) {
    const store = queues.get(values);
    if (store === undefined) return;
    if (store.get(Stack)!.landed.length) throw Error('Bowls remain');
    queues.delete(values);
    store.destroy();
  }
  function consume(values: boolean[]) {
    const e = take(values);
    const mush = mushroomPrice(e);
    e.destroy();
    return mush;
  }
  function clear() {
    for (const [values, store] of queues) {
      // Detach previous fight records as plain values before retiring their handles.
      const snapshot = values.slice();
      values.length = 0;
      values.push(...snapshot);
      for (const item of [...store.get(Stack)!.landed]) {
        withdraw(store, item);
        item.destroy();
      }
      release(values);
    }
  }
  return { queue, add, take, consume, release, clear };
}
