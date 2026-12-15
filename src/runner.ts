import { bindWalker } from './actorView';
// The crew owns the trips. The game keeps each runner's walker, backpack and scene objects for both stages.
import { animPerson, Person, type Walker } from './characters';
import { C1, SLED } from './counters';
import { carrySlot, Holder } from './holder';
import { scene } from './render';
import { fishTray, ricePot } from './restaurant';
import { farmer, fieldStack } from './rice';
import { type Stock, type View } from './runnerEcs';
import { pile } from './stations';
import { FY, V, type XZ } from './util';

interface Target { pos: XZ; stock: Holder; h: number }

interface Runner extends Omit<Walker, 'entity'>, Omit<View, 'target'> {
  g: Person;
  back: Holder;
  readonly target: Target | null;
}

export const runners: Runner[] = [];

import { stand as point, workers } from './ecs/workers';

function stock(key: Stock): Holder {
  switch (key) {
    case 'pile': return pile;
    case 'stack': return fieldStack;
    case 'pot': return ricePot;
    case 'tray': return fishTray;
    case 'counter': return C1.stock;
    case 'sled': return SLED.stock;
    default: return packs[key];
  }
}

import { gameSession } from './ecs/session';
import { shirt, backpack } from './ecs/crew';
const packs: Holder[] = [];
export const crew = workers(gameSession(), key => stock(key).entity, () => !!farmer, {
  arrival(to, item) { stock(to).drawArrival(item); },
  finish(id, dt) {
    const r = runners.find(view => view.i === id);
    if (!r) return;
    r.g.rotation.y = r.h;
    animPerson(r.g, r.moving, dt, r.back.n > 0);
    r.back.layout(r.h);
  },
});

export function hireRunner(): Runner {
  const view = crew.hire();
  const r: Runner = {
    i: view.i, entity: view.entity, get visual() { return view.visual; }, g: new Person(shirt(view.visual, view.i)), h: 0, speed: 3.3, moving: false,
    back: new Holder(i => carrySlot(r, i), 0, backpack(view.entity)),
    get state() { return view.state; },
    get t() { return view.t; },
    get wait() { return view.wait; },
    get path() { return view.path; },
    get bags() { return view.bags; },
    get target() {
      const key = view.target;
      if (!key) return null;
      const { x, z } = point(view.i, key);
      return { pos: V(x, FY, z), stock: stock(key), h: key === 'sled' ? Math.PI / 2 : 0 };
    },
  };
  packs[view.i] = r.back;
  bindWalker(r, view.entity);
  scene.add(r.g);
  runners.push(r);
  return r;
}

/** Saves count landed cargo by kind, excluding goods still flying into a backpack. */
export const runnersLoad = () => packs.reduce((n, pack) => n + pack.count('fish'), 0);
export const runnersRice = () => packs.reduce((n, pack) => n + pack.count('rice'), 0);

export function updRunners(dt: number) {
  crew.step(dt);
}
