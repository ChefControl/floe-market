import { bindWalker } from './actorView';
// The crew owns the trips. The game keeps each runner's walker, backpack and scene objects for both stages.
import { animPerson, moveEnt, Person, type Walker } from './characters';
import { C1, SLED } from './counters';
import { boost } from './economy';
import { carrySlot, Holder } from './holder';
import { groundY } from './layout';
import { scene } from './render';
import { fishTray, ricePot, sushi } from './restaurant';
import { farmer, fieldStack } from './rice';
import { createCrew, type Stock, type View, type World } from './runnerEcs';
import { pile } from './stations';
import { FY, V, type XZ } from './util';

interface Target { pos: XZ; stock: Holder; h: number }

interface Runner extends Omit<Walker, 'entity'>, Omit<View, 'target'> {
  g: Person;
  back: Holder;
  readonly target: Target | null;
}

export const runners: Runner[] = [];

import { stand as point, route, locate } from './ecs/market';

function stock(key: Stock): Holder {
  switch (key) {
    case 'pile': return pile;
    case 'stack': return fieldStack;
    case 'pot': return ricePot;
    case 'tray': return fishTray;
    case 'counter': return C1.stock;
    case 'sled': return SLED.stock;
    default: return runners[key].back;
  }
}

// Resolve the game's shared objects only when called, after the scene and stations have initialized.
const world: World = {
  restaurant: () => sushi.built,
  farmer: () => !!farmer,
  boost: kind => boost(kind),
  enabled(key) {
    const counter = key === 'sled' ? SLED : C1;
    return counter.enabled && !!counter.dropPos;
  },
  stock,
  station: key => stock(key).entity,
  point,
  route,
  bound(id) {
    const r = runners[id];
    return r?.i === id && gameWorld().has(r.entity) && r.back.entity===backpack(r.entity);
  },
  setSpeed(id, speed) { runners[id].speed = speed; },
  face(id, heading) { runners[id].h = heading; },
  move: (id, pos, dt) => moveEnt(runners[id], pos, dt),
  transfer(from, to) {
    const source = stock(from);
    if (!source.landed) throw new Error('Runner transfer requires a landed item');
    if (to === 'discard') {
      source.discardTop();
      return;
    }
    const destination = stock(to);
    if (!destination.hasRoom()) throw new Error('Runner destination is full');
    const delivery = to === 'counter' || to === 'sled' || to === 'tray' || to === 'pot';
    source.transfer(destination, 0.25, delivery ? 0.8 : 0.7);
  },
  finish(id, dt) {
    const r = runners[id];
    r.position!.y = sushi.built ? groundY(r.position!) : FY;
    r.g.rotation.y = r.h;
    animPerson(r.g, r.moving, dt, r.back.n > 0);
    r.back.layout(r.h);
  },
};

import { gameWorld } from './ecs/session';
import { shirt, backpack } from './ecs/crew';
const crew = createCrew(world, gameWorld());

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
  const { x, z } = point(view.i, 'pile');
  locate(view.entity,{x,z},3.3);
  bindWalker(r, view.entity);
  scene.add(r.g);
  runners.push(r);
  return r;
}

/** Saves count landed cargo by kind, excluding goods still flying into a backpack. */
export const runnersLoad = () => runners.reduce((n, r) => n + r.back.count('fish'), 0);
export const runnersRice = () => runners.reduce((n, r) => n + r.back.count('rice'), 0);

export function updRunners(dt: number) {
  crew.step(dt);
}
