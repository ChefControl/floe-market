import { automaticLessons } from './lessons';
import { activities } from './activity';
import { casino } from './casino';
import { progress } from './restore';
import limits from './stations.json' with { type: 'json' };
import { Station, production } from './production';
import { type Point } from '../runnerEcs';
import type { Entity } from '../vendor/koota/index';
import { workers, createPlayer } from './workers';
import { cargo, container, deposit } from './inventory';
import { Control, teleport } from './motion';
import { payments, Stage } from './progress';
import type { Session } from './session';

export interface Start {
  seed?: number;
  reducedMotion?: boolean;
  snapshot?: unknown;
  fish?: number;
  runners?: number;
  money?: number;
  sled?: boolean;
  arrivalDelay?: number;
}
export { limits };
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
  const crew = workers(session, (key) => stores[key], service.hasFarmer);
  const { hire, hires } = crew;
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
  let buyHeld = false;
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
    intent({ x, z, buy = false }: Point & { buy?: boolean }) {
      if (!session.active || !Number.isFinite(x) || !Number.isFinite(z)) throw Error('Invalid movement');
      buyHeld = buy;
      const length = Math.max(1, Math.hypot(x, z));
      move.x = x / length;
      move.z = z / length;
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
      tutorial: () => lessons.turn(),
      staging: state.staging,
      stage(dt: number) {
        state.stepStage(dt);
      },
      offer: state.offer,
      offerPlaying: state.offerPlaying,
      beach: state.beach,
      stars: state.stars,
      player(dt: number) {
        if (session.layout.level.down) boat.leave();
        service.playerTurn(dt);
        activity.hands(dt);
        state.commerce(dt, buyHeld);
      },
      crew,
      input: () => (move.x || move.z ? move : null),
      actor: player,
    },
  };
}
