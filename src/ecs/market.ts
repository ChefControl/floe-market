import { automaticLessons } from './lessons';
import { obstacleRules } from './obstacles';
import { activities } from './activity';
import { casino } from './casino';
import { progress } from './restore';
import { CounterState } from './service';
import limits from './stations.json' with { type: 'json' };
import { Station, production } from './production';
import { createCrew, type Stock, type Id, type Destination, type View, type Point } from '../runnerEcs';
import { type Entity, type World } from '../vendor/koota/index';
import { backpack, spawnActor } from './crew';
import {
  advance,
  cargo,
  container,
  deposit,
  occupancy,
  select,
  Stack,
  StockCapacity,
  withdraw,
} from './inventory';
import { approach, Control, Locomotion, Pose, movePlayer, teleport } from './motion';
import { collectBill, payments, Stage, Upgrades } from './progress';
import type { Session } from './session';

export interface Start {
  seed?: number;
  snapshot?: unknown;
  fish?: number;
  runners?: number;
  money?: number;
  sled?: boolean;
  arrivalDelay?: number;
}
export { limits };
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
export function market(session: Session, options: Start) {
  const { fish = 0, runners = 0, money = 0 } = options;
  const { world } = session;
  for (const [n, max] of [
    [fish, limits.pile],
    [runners, 3],
    [money, Number.MAX_SAFE_INTEGER],
  ]) {
    if (!Number.isSafeInteger(n) || n < 0 || n > max) throw RangeError('Invalid market startup');
  }
  const player = createPlayer(world);
  payments(world).restoreBalance(money, money);
  const stores = {} as Record<keyof typeof limits, Entity>;
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    if (!Number.isSafeInteger(limits[key]) || limits[key] <= 0) throw Error('Invalid station: ' + key);
    stores[key] = container(world, limits[key]);
    stores[key].add(Station({ key }));
  }
  for (let i = 0; i < fish; i++) deposit(world, cargo(world, 'fish'), stores.pile);
  const service = production(session, player, stores, options);
  const hires: View[] = [];
  const actor = (i: Id) => hires[i].entity;
  const store = (key: Stock) => (typeof key === 'number' ? backpack(actor(key)) : stores[key]);
  const crew = createCrew(
    {
      restaurant: () => world.get(Stage)!.n >= 2,
      farmer: service.hasFarmer,
      boost: (kind) => 1.15 ** world.get(Upgrades)![kind],
      enabled: (key) => stores[key].get(CounterState)!.enabled,
      stock(key) {
        const e = store(key);
        return { cap: e.get(StockCapacity)!.limit, n: occupancy(e), incoming: e.get(Stack)!.inbound.length };
      },
      station: store,
      point: stand,
      route,
      bound: (i) => world.has(actor(i)),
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
        }
      },
      finish() {},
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
  for (let i = 0; i < runners; i++) hire();
  const state = progress(session, player, stores, service.controls, hire, options.snapshot);
  const activity = activities(session, player, state.commands.fight, state.staging);
  const lessons = automaticLessons(
    session,
    player,
    stores.pile,
    stores.counter,
    stores.walkCash,
    state.commands.fight,
    state.staging,
  );
  const boat = casino(
    session,
    player,
    state.staging,
    state.done,
    () => !state.staging() && !player.get(Control)!.held,
  );
  const resolve = obstacleRules(session);
  const move = { x: 0, z: 0 };
  return {
    player,
    service: service.controls,
    ...state.commands,
    floor(down: boolean) {
      if (down && world.get(Stage)!.n === 3) boat.leave();
      state.commands.floor(down);
    },
    casino: boat,
    activity: activity.controls,
    acknowledge: lessons.acknowledge,
    stores,
    hires,
    hire,
    teleport(p: Point & { y: number }) {
      teleport(session, player, p);
    },
    intent({ x, z }: Point) {
      if (!session.active || !Number.isFinite(x) || !Number.isFinite(z)) throw Error('Invalid movement');
      const length = Math.max(1, Math.hypot(x, z));
      move.x = x / length;
      move.z = z / length;
    },
    collect(value: number) {
      if (!session.active || !Number.isSafeInteger(value) || value <= 0) throw Error('Invalid collection');
      const bill = cargo(world, 'bill', value);
      collectBill(world, bill);
    },
    systems: {
      ...service.systems,
      casino: (dt: number) => boat.tick(dt, !!(move.x || move.z)),
      ...activity.systems,
      cellar(dt: number) {
        activity.systems.cellar(dt);
        state.ladder(dt);
        if (session.layout.level.down) boat.leave();
      },
      tutorial: lessons.turn,
      staging: state.staging,
      stage(dt: number) {
        service.systems.stage(dt);
        state.stepStage(dt);
      },
      offer: state.offer,
      offerPlaying: state.offerPlaying,
      house: state.house,
      beach: state.beach,
      season: state.advanceSeason,
      stars: state.stars,
      rice(dt: number) {
        service.systems.rice(dt);
        state.carry(dt);
      },
      player(dt: number) {
        movePlayer(session, player, dt, move.x || move.z ? move : null, () => resolve(player.get(Pose)!, dt));

        if (session.layout.level.down) boat.leave();
        service.playerTurn(dt);
        activity.hands(dt);
      },
      runners: crew.step,
      flights: (dt: number) => advance(world, dt),
    },
  };
}
