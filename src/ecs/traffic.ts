import { trait, type Entity, type World } from '../vendor/koota/index';
import { ahead, CounterState, Lineup, Order, queueTurn, Route, starsFor, tickLine } from './service';
import { backpack } from './crew';
import { equip, container, contents, retireStore, Stack } from './inventory';
import { approach, Control, Locomotion, Pose } from './motion';
import { Calm, Reviews, Stage, Upgrades } from './progress';
import { FISH_PRICE, SUSHI_PRICE, multiplier } from './economy';
import type { Session } from './session';
import { issueBills, type Receipt } from './till';

export const ROAD1_X = 9.75,
  ROAD2_X = 14.2,
  ROAD_HALF = 1.3;
type Point = { x: number; z: number };
export const windows = {
  counter: {
    cash: 'walkCash',
    price: FISH_PRICE.walk,
    maxQ: 6,
    spawnEvery: 2.4,
    patience: 40,
    min: 1,
    max: 3,
    crowd: 'marketing',
    qPer: 1,
    x: 5.3,
    z: 6.55,
  },
  sled: {
    cash: 'sledCash',
    price: FISH_PRICE.sled,
    maxQ: 3,
    spawnEvery: 7,
    patience: 55,
    min: 4,
    max: 8,
    crowd: 'marketing',
    qPer: 0.5,
    x: 6.55,
    z: 1.25,
  },
  takeout: {
    cash: 'boxCash',
    price: SUSHI_PRICE.box,
    maxQ: 3,
    spawnEvery: 7,
    patience: 55,
    min: 3,
    max: 6,
    crowd: 'promo',
    qPer: 0.5,
    x: 8.9,
    z: 3.25,
  },
} as const;
export type WindowId = keyof typeof windows;
export const counterKeys = Object.keys(windows) as WindowId[];
type Stores = Record<WindowId | (typeof windows)[WindowId]['cash'], Entity>;
function road(key: WindowId) {
  return key === 'sled' ? ROAD1_X : ROAD2_X;
}
function lane(key: WindowId, oncoming: boolean) {
  return road(key) + ((oncoming ? 1 : -1) * ROAD_HALF) / 2;
}
function endpoints(key: WindowId, oncoming: boolean) {
  const x = lane(key, oncoming),
    z = key === 'sled' ? 32 : -48,
    end = key === 'sled' ? -40 : 48;
  return oncoming
    ? [
        { x, z: end },
        { x, z },
      ]
    : [
        { x, z },
        { x, z: end },
      ];
}
export function lineSlot(key: WindowId, i: number) {
  if (key === 'counter') return i <= 5 ? { x: 3 + i * 0.95, z: 9.3 } : { x: 7.75, z: 9.3 + (i - 5) * 0.95 };
  return { x: lane(key, false), z: key === 'sled' ? -0.6 + i * 2.5 : windows[key].z - 0.4 - i * 2.5 };
}
export function demand(w: World) {
  const rs = w.get(Reviews)!;
  const sum = rs.reduce((s, r) => s + r, 0) + (20 - rs.length) * 3;
  return 0.6 + 0.2 * (Math.round((sum / 20) * 10) / 10 - 1);
}
export function recordReview(w: World, stars: number) {
  if (w.get(Stage)!.n >= 3) return;
  const rs = w.get(Reviews)!;
  rs.push(stars);
  if (rs.length > 20) rs.shift();
}

export const Traveller = trait(() => ({ key: 'counter' as WindowId }));
export const Driver = trait(() => ({
  step: 'out' as 'out' | 'walk' | 'shove' | 'back' | 'in',
  t: 0,
  k: 0,
  door: { x: 0, z: 0 },
  seat: { x: 0, z: 0 },
  at: { x: 0, z: 0 },
  speed: 3,
  h: 0,
  moving: false,
}));
interface Signals {
  spawned(key: WindowId, e: Entity): void;
  queue(key: WindowId, e: Entity, index: number, left: number): void;
  blocked(e: Entity, was: number, held: number): void;
  driver(e: Entity, dt: number): void;
  shoved(): void;
  moved(item: Entity, actor: Entity): void;
  leaving(key: WindowId, e: Entity, receipt?: Receipt, stars?: number): void;
  retired(e: Entity): void;
}
export function createTraffic(session: Session, player: Entity, stores: Stores, view?: Signals) {
  const w = session.world;
  const random = session.stream('demand');
  const departures: Entity[] = [];
  const controls = player.get(Control)!,
    q = player.get(Pose)!;
  const upgrades = w.get(Upgrades)!;
  const station = (key: WindowId) => stores[key].get(CounterState)!;
  const line = (key: WindowId) => stores[key].get(Lineup)!.customers;
  function spawn(key: WindowId, want: number, passing: boolean) {
    const e = w.spawn(Order, Traveller, Pose, Locomotion, Route);
    e.get(Traveller)!.key = key;
    e.get(Order)!.want = want;
    const walking = key === 'counter';
    const [from, to] = endpoints(key, passing);
    const pos = e.get(Pose)!;
    Object.assign(pos, walking ? { x: 6.5, z: 18 } : from);
    Object.assign(e.get(Locomotion)!, {
      speed: walking ? 2.4 : 5,
      h: walking ? -Math.PI / 2 : Math.atan2(0, to.z - from.z),
    });
    equip(w, e, container(w, 12));
    view?.spawned(key, e);
    if (!passing) line(key).push(e);
    else {
      e.get(Route)!.path = [to];
      departures.push(e);
      view?.leaving(key, e);
    }
    return e;
  }
  function order(key: WindowId, want: number) {
    if (!session.active || !station(key).enabled || !Number.isSafeInteger(want) || want < 1 || want > 12)
      throw Error('Invalid order');
    return spawn(key, want, false);
  }
  function depart(key: WindowId, e: Entity, stars?: number) {
    const receipt = issueBills(
      w,
      stores[windows[key].cash],
      contents(backpack(e)).map((g) => g.value ?? station(key).price),
      false,
    );
    if (stars !== undefined) recordReview(w, stars);
    e.get(Route)!.path =
      key === 'counter'
        ? [
            { x: 2.2, z: 10.8 },
            { x: -3, z: 19 },
          ]
        : [endpoints(key, false)[1]];
    departures.push(e);
    view?.leaving(key, e, receipt, stars);
  }
  function leaveSeat(e: Entity) {
    const p = e.get(Pose)!,
      h = e.get(Locomotion)!.h;
    const cs = Math.cos(h),
      sn = Math.sin(h);
    const side = (q.x - p.x) * cs - (q.z - p.z) * sn < 0 ? -1 : 1;
    e.add(Driver);
    const d = e.get(Driver)!;
    d.h = h;
    d.seat = { x: p.x + 0.1 * sn, z: p.z + 0.1 * cs };
    d.door = { x: d.seat.x + side * 0.85 * cs, z: d.seat.z - side * 0.85 * sn };
    d.at = { ...d.seat };
  }
  function driverTurn(e: Entity, dt: number) {
    const d = e.get(Driver)!,
      roadX = road(e.get(Traveller)!.key);
    const { at, door, seat } = d;
    d.t += dt;
    if (d.step === 'out' || d.step === 'in') {
      const k = Math.min(1, d.t / 0.3);
      d.k = d.step === 'out' ? k : 1 - k;
      at.x = seat.x + (door.x - seat.x) * d.k;
      at.z = seat.z + (door.z - seat.z) * d.k;
      if (k >= 1) {
        if (d.step === 'in') {
          e.remove(Driver);
          e.get(Order)!.held = 0;
        } else {
          d.step = 'walk';
          d.t = 0;
        }
      }
    } else if (d.step === 'walk') {
      if (Math.abs(q.x - roadX) > ROAD_HALF + 0.2 || controls.booped || session.layout.level.down)
        d.step = 'back';
      else {
        const dist = Math.max(0.01, Math.hypot(q.x - at.x, q.z - at.z));
        if (
          approach(
            at,
            d,
            { x: q.x + ((at.x - q.x) / dist) * 0.55, z: q.z + ((at.z - q.z) / dist) * 0.55 },
            dt,
          )
        ) {
          d.step = 'shove';
          d.t = 0;
          d.h = Math.atan2(q.x - at.x, q.z - at.z);
        }
      }
    } else if (d.step === 'shove') {
      if (
        d.t >= 0.2 &&
        d.t - dt < 0.2 &&
        !session.layout.level.down &&
        Math.abs(q.x - roadX) <= ROAD_HALF + 0.2 &&
        Math.hypot(q.x - at.x, q.z - at.z) <= 1.45
      ) {
        const side = Math.sign(q.x - roadX) || Math.sign(q.x - at.x) || -1;
        player.get(Locomotion)!.h = Math.atan2(at.x - q.x, at.z - q.z);
        controls.booped = { x0: q.x, z0: q.z, x1: roadX + side * (ROAD_HALF + 0.5), z1: q.z, t: 0 };
        view?.shoved();
      }
      if (d.t >= 0.55) {
        d.step = 'back';
        d.t = 0;
      }
    } else if (approach(at, d, door, dt)) {
      d.step = 'in';
      d.t = 0;
    }
    view?.driver(e, dt);
  }
  function drive(e: Entity, target: Point, dt: number) {
    const o = e.get(Order)!,
      p = e.get(Pose)!,
      motion = e.get(Locomotion)!;
    if (e.has(Driver)) {
      driverTurn(e, dt);
      o.stopped = true;
      motion.moving = false;
      return false;
    }
    const going = e.get(Traveller)!.key !== 'counter' && Math.hypot(target.x - p.x, target.z - p.z) > 0.06;
    const blocked = going && !session.layout.level.down && ahead(p, target, q, 4.2);
    o.stopped =
      blocked ||
      (going &&
        w
          .query(Traveller)
          .some(
            (other) => other !== e && other.get(Order)!.stopped && ahead(p, target, other.get(Pose)!, 2.8),
          ));
    const was = o.held;
    o.held = blocked ? was + dt : 0;
    if (was || blocked) view?.blocked(e, was, o.held);
    if (o.held >= 8 && !w.query(Driver).length) leaveSeat(e);
    if (o.stopped) {
      motion.moving = false;
      return false;
    }
    return approach(p, motion, target, dt);
  }
  function turn(key: WindowId, dt: number) {
    const c = station(key),
      spec = windows[key];
    if (!c.enabled) return;
    const calm = w.get(Calm)!.on;
    if (!calm) c.spawnT -= dt;
    const level = upgrades[spec.crowd];
    if (c.spawnT <= 0 && line(key).length < c.maxQ + Math.floor(level * spec.qPer)) {
      c.spawnT = (spec.spawnEvery * (0.7 + random() * 0.6)) / demand(w) / multiplier(spec.crowd, level);
      order(key, spec.min + Math.floor(random() * (spec.max - spec.min + 1)));
    }
    if (!calm && key !== 'counter' && (c.passT -= dt) <= 0) {
      c.passT = 6 + random() * 10;
      spawn(key, 0, true);
    }
    queueTurn(
      w,
      stores[key],
      dt,
      calm,
      (e, i) => drive(e, lineSlot(key, i), dt),
      (e, i) => {
        const o = e.get(Order)!;
        if (o.arrived) {
          const from = lineSlot(key, i),
            to = lineSlot(key, i - 1);
          e.get(Locomotion)!.h =
            i === 0 || key !== 'counter'
              ? key === 'takeout'
                ? 0
                : Math.PI
              : Math.atan2(to.x - from.x, to.z - from.z);
        }
        view?.queue(key, e, i, 1 - o.wait / c.patience);
      },
    );
    tickLine(
      w,
      stores[key],
      dt,
      c.patience,
      (item, _pack, actor) => view?.moved(item, actor),
      (e, left, expired) => depart(key, e, expired ? 1 : starsFor(left)),
    );
  }
  function leave(dt: number) {
    for (let i = departures.length - 1; i >= 0; i--) {
      const e = departures[i],
        path = e.get(Route)!.path;
      if (path.length && drive(e, path[0], dt)) path.shift();
      if (!path.length && !backpack(e).get(Stack)!.inbound.length) {
        view?.retired(e);
        retireStore(w, backpack(e));
        e.destroy();
        departures.splice(i, 1);
      }
    }
  }
  function close(key: WindowId) {
    if (!session.active) throw Error('Session ended');
    station(key).enabled = false;
    for (const e of line(key).splice(0)) depart(key, e);
  }
  return {
    order,
    turn,
    leave,
    close,
    step(dt: number) {
      for (const key of counterKeys) turn(key, dt);
      leave(dt);
    },
  };
}
