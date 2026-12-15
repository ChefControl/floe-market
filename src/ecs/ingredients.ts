import type { Entity, World } from '../vendor/koota/index';
import { cargo, container, withdraw, deposit, Stack, Cargo, retireStore } from './inventory';
import type { Ing, Machine, Worker, Fight } from './fight';

export const readyKind = { rice: 'rrice', fish: 'cfish', mush: 'mush' } as const;
// The live engine keeps ordered handles. V7 and rehearsals use its plain counts and timers.
// Match legacy stock supplied at load or by an existing balance fixture before a transition.
export function ingredients(w: World) {
  const bins = new Map<object, Entity>();
  const shelves = { rice: {}, fish: {}, mush: {} };
  function clear() {
    for (const e of bins.values()) retireStore(w, e);
    bins.clear();
  }
  function list(key: object) {
    if (!bins.has(key)) bins.set(key, container(w, Number.MAX_SAFE_INTEGER));
    return bins.get(key)!;
  }
  function take(key: object, at = 0) {
    const store = list(key),
      e = store.get(Stack)!.landed[at];
    if (e === undefined || !withdraw(store, e)) throw Error('Missing cellar stock');
    return e;
  }
  function put(key: object, item: Entity) {
    if (!deposit(w, item, list(key))) throw Error('Invalid cellar stock');
  }
  function sync(key: object, n: number, k: Ing, ready: boolean) {
    const a = list(key).get(Stack)!.landed;
    while (a.length > n) take(key, a.length - 1).destroy();
    while (a.length < n) put(key, cargo(w, ready ? readyKind[k] : k));
    return a;
  }
  function machine(k: Ing, m: Machine) {
    const a = sync(m, k === 'mush' ? m.ready : m.items.length, k, k === 'mush');
    if (k !== 'mush')
      for (let i = 0; i < a.length; i++) a[i].get(Cargo)!.kind = m.items[i] >= 1 ? readyKind[k] : k;
    return a;
  }
  function load(k: Ing, m: Machine, item?: Entity) {
    machine(k, m);
    put(m, item ?? cargo(w, k));
    m.items.push(0);
  }
  function unload(k: Ing, m: Machine) {
    machine(k, m);
    const i = k === 'mush' ? 0 : m.items.findIndex((v) => v >= 1);
    if (k === 'mush') m.ready--;
    else m.items.splice(i, 1);
    return take(m, i);
  }
  function stock(f: Fight, k: Ing, item?: Entity) {
    sync(shelves[k], f.pantry[k], k, true);
    put(shelves[k], item ?? cargo(w, readyKind[k]));
    f.pantry[k]++;
  }
  function cook(f: Fight, k: Ing, count: number) {
    sync(shelves[k], f.pantry[k], k, true);
    for (let i = 0; i < count; i++) take(shelves[k]).destroy();
    f.pantry[k] -= count;
  }
  function worker(worker: Worker) {
    const c = worker.carry;
    if (!c || c.k === 'bowl') return sync(worker, 0, 'rice', false);
    return sync(worker, c.n, c.k, c.ready);
  }
  function restore(f: Fight) {
    for (const k of ['rice', 'fish', 'mush'] as const) {
      sync(shelves[k], f.pantry[k], k, true);
      for (const m of f.lines[k].m) machine(k, m);
    }
    for (const e of f.crew) worker(e);
  }
  return { clear, machine, load, unload, stock, cook, worker, restore, take, put };
}
