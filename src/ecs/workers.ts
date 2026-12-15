import { createCrew, type Stock, type Id, type Destination, type View, type Point } from '../runnerEcs';
import type { Entity, World } from '../vendor/koota/index';
import { backpack, HireSlot, spawnActor } from './crew';
import { deposit, occupancy, select, Stack, StockCapacity, withdraw } from './inventory';
import { approach, Control, Locomotion, Pose } from './motion';
import { Stage, Upgrades } from './progress';
import { CounterState } from './service';
import type { Session } from './session';

const side = [0, -0.7, 0.7];
export function stand(id: Id, at: Destination | 'pile'): Point {
  switch (at) {
    case 'pile':
      return { x: 2.1 + side[id], z: -5 + 1.35 };
    case 'counter':
      return { x: 3 + side[id], z: 6.65 };
    case 'sled':
      return { x: 6.55, z: -1 + side[id] };
    case 'tray':
      return { x: 2.6 + side[id], z: 1.05 - 0.1 };
  }
}
export function route(id: Id, leg: 'toStack' | 'toRice') {
  const x = (-12.3 - 11.1) / 2;
  const path = [
    { x, z: 3.2 },
    { x: -9.4, z: 3.2 },
    { x: -6.8, z: 1.45 },
    { x: -2.6, z: 1.05 - 0.1 },
  ];
  return leg === 'toRice'
    ? path.map((p) => ({ x: p.x + side[id] * 0.5, z: p.z }))
    : path
        .reverse()
        .slice(1)
        .concat({ x, z: -0.6 - 0.85 - 0.6 * (1 + id) });
}

export function locate(e: Entity, point: Point, speed: number) {
  e.add(Pose, Locomotion);
  Object.assign(e.get(Pose)!, point, { y: 0.15 });
  e.get(Locomotion)!.speed = speed;
}
export function createPlayer(world: World) {
  const player = spawnActor(world, 'player.market');
  player.add(Control);
  locate(player, { x: -1.5, z: -2 }, 4.2);
  return player;
}

export function workers(
  session: Session,
  station: (key: Exclude<Stock, Id>) => Entity,
  farmer: () => boolean,
  view?: { arrival(to: Stock, item: Entity): void; finish(i: Id, dt: number): void },
) {
  const { world } = session;
  const hires: View[] = [];
  const actor = (i: Id) => hires[i].entity;
  const store = (key: Stock) => (typeof key === 'number' ? backpack(actor(key)) : station(key));
  const crew = createCrew(
    {
      restaurant: () => world.get(Stage)!.n >= 2,
      farmer: farmer,
      boost: (kind) => 1.15 ** world.get(Upgrades)![kind],
      enabled: (key) => station(key).get(CounterState)!.enabled,
      stock(key) {
        const e = store(key);
        return { cap: e.get(StockCapacity)!.limit, n: occupancy(e), incoming: e.get(Stack)!.inbound.length };
      },
      station: store,
      point: stand,
      route,
      bound: (i) =>
        world.has(actor(i)) && world.has(backpack(actor(i))) && actor(i).get(HireSlot)?.index === i,
      setSpeed(i, speed) {
        actor(i).get(Locomotion)!.speed = speed;
      },
      face(i, h) {
        actor(i).get(Locomotion)!.h = h;
      },
      move: (i, p, dt) => approach(actor(i).get(Pose)!, actor(i).get(Locomotion)!, p, dt),
      transfer(from, to) {
        const source = store(from),
          item = select(source);
        if (item === undefined) throw Error('No landed item');
        if (to === 'discard') {
          if (!withdraw(source, item)) throw Error('Missing item');
          item.destroy();
        } else if (!deposit(world, item, store(to), 0.25, typeof to === 'number' ? 0.7 : 0.8, source)) {
          throw Error('Rejected runner transfer');
        } else view?.arrival(to, item);
      },
      finish(i, dt) {
        const p = actor(i).get(Pose)!;
        p.y = session.layout.groundY(p);
        view?.finish(i, dt);
      },
    },
    world,
  );
  function hire() {
    if (!session.active) throw Error('Session ended');
    const view = crew.hire();
    locate(view.entity, stand(view.i, 'pile'), 3.3);
    hires.push(view);
    return view;
  }
  return { hire, hires, step: crew.step };
}
