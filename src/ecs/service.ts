import { relation, trait, type Entity, type World } from '../vendor/koota/index';
import {
  Cargo,
  cargo,
  cashValue,
  occupancy,
  OnLanding,
  select,
  withdraw,
  Flight,
  Stack,
  LocatedIn,
  launch,
  deposit,
  room,
  CarriesPack,
} from './inventory';

export const Swimmer = trait(() => ({
  h: 0,
  sp: 0,
  state: 'swim' as 'swim' | 'hooked' | 'gone',
  re: 0,
  dive: 0,
}));
export const Chopping = trait(() => ({
  queue: [] as Entity[],
  cur: null as Entity | null,
  t: 0,
  cuts: 0,
  incoming: 0,
}));
export const Kitchen = trait(() => ({
  built: false,
  premium: false,
  offset: 0,
  t: 0,
  spawnT: 3,
  flip: false,
  passFlip: false,
  portions: 0,
  belt: [] as (Entity | null)[],
}));
export const Preparation = trait(() => ({
  state: 'idle' as 'idle' | 'fetch' | 'slice' | 'ready',
  t: 0,
  landed: 0,
  ingredients: [] as Entity[],
  plate: null as Entity | null,
}));
export const CookTimer = trait(() => ({ t: 0 }));
export const Seat = trait();
export const ClosedSeat = trait();
export const SeatIndex = trait({ index: 0 });
export const SeatedAt = relation({ exclusive: true });
export const ForDiner = relation({ exclusive: true });
export const Dining = trait(() => ({
  state: 'walk' as 'walk' | 'wait' | 'eat' | 'leave',
  want: 0,
  bill: [] as number[],
  wait: 0,
  t: 0,
  coming: 0,
  meal: null as Entity | null,
  empties: [] as Entity[],
  delivered: [] as Entity[],
}));
export const Waiting = trait(() => ({ state: 'home', waited: 0 }));
export const Lineup = trait(() => ({ customers: [] as Entity[] }));
export const CounterState = trait(() => ({
  maxQ: 0,
  patience: 0,
  price: 0,
  enabled: false,
  spawnT: 1,
  passT: 5,
  serveT: 0,
}));
export const Order = trait(() => ({
  want: 0,
  got: 0,
  arrived: false,
  queued: false,
  wait: 0,
  payT: 0,
  held: 0,
  stopped: false,
}));

export function seatDiner(world: World, diner: Entity, seat: Entity) {
  if (
    !world.has(diner) ||
    !world.has(seat) ||
    !diner.has(Dining) ||
    !seat.has(Seat) ||
    seat.has(ClosedSeat) ||
    diner === seat ||
    diner.targetFor(SeatedAt) !== undefined ||
    world.query(SeatedAt(seat)).length
  )
    return false;
  diner.add(SeatedAt(seat));
  return true;
}
export function startDish(world: World, chef: Entity, fishTray: Entity, pot: Entity, portionsPerBag: number) {
  if (
    !world.has(chef) ||
    !chef.has(Preparation) ||
    !world.has(fishTray) ||
    !world.has(pot) ||
    !fishTray.has(Stack) ||
    !pot.has(Stack) ||
    fishTray === pot ||
    !Number.isSafeInteger(portionsPerBag) ||
    portionsPerBag <= 0
  )
    return false;
  const kitchen = world.get(Kitchen)!,
    prep = chef.get(Preparation)!;
  if (
    prep.state !== 'idle' ||
    prep.ingredients.length ||
    prep.plate !== null ||
    !Number.isSafeInteger(kitchen.portions) ||
    kitchen.portions < 0
  )
    return false;
  const fish = select(fishTray),
    rice = kitchen.portions ? undefined : select(pot);
  const valid = (e: Entity | undefined, from: Entity, kind: string) =>
    e !== undefined &&
    world.has(e) &&
    e.get(Cargo)?.kind === kind &&
    !e.has(Flight) &&
    !e.has(OnLanding) &&
    e.targetFor(LocatedIn) === from;
  if (
    fish === undefined ||
    !valid(fish, fishTray, 'fish') ||
    (!kitchen.portions && (fish === rice || !valid(rice, pot, 'rice')))
  )
    return false;
  withdraw(fishTray, fish);
  prep.ingredients = [fish];
  if (rice !== undefined) {
    withdraw(pot, rice);
    prep.ingredients.push(rice);
    kitchen.portions = portionsPerBag;
  }
  kitchen.portions--;
  prep.landed = 0;
  prep.state = 'fetch';
  return true;
}
export function ingredientArrived(chef: Entity, seconds: number) {
  const prep = chef.get(Preparation)!;
  if (prep.state === 'fetch' && ++prep.landed === prep.ingredients.length) {
    prep.state = 'slice';
    prep.t = seconds;
  }
}
export function finishDish(
  world: World,
  chef: Entity,
  dt: number,
  product: () => { kind: 'plate' | 'box'; value: number },
) {
  if (!world.has(chef) || !chef.has(Preparation) || !Number.isFinite(dt) || dt < 0) return;
  const prep = chef.get(Preparation)!;
  if (prep.state !== 'slice') return;
  if (prep.t > dt) {
    prep.t -= dt;
    return;
  }
  if (
    !prep.ingredients.length ||
    prep.ingredients.some((e) => !world.has(e) || !e.has(Cargo) || e.has(Flight))
  )
    throw Error('Invalid recipe ingredients');
  const { kind, value } = product();
  if ((kind !== 'box' && kind !== 'plate') || !Number.isFinite(value) || value < 0)
    throw Error('Invalid recipe result');
  prep.t -= dt;
  for (const e of prep.ingredients) e.destroy();
  prep.ingredients = [];
  const item = cargo(world, kind, value);
  prep.plate = kind === 'plate' ? item : null;
  prep.state = kind === 'plate' ? 'ready' : 'idle';
  return item;
}

export function servePlate(diner: Entity, item: Entity, seconds: number) {
  const order = diner.get(Dining)!;
  if (order.meal !== null || item.get(Cargo)?.kind !== 'plate') throw Error('Invalid meal');
  order.meal = item;
  order.state = 'eat';
  order.t = seconds;
}

export function eatPlate(diner: Entity) {
  const order = diner.get(Dining)!;
  const item = order.meal;
  if (item === null) throw Error('Missing meal');
  order.meal = null;
  order.bill.push(item.get(Cargo)!.value!);
  order.empties.push(item);
  if (order.bill.length >= order.want) return true;
  order.state = 'wait';
  return false;
}

export function settleOrder(diner: Entity) {
  const data = diner.get(Dining)!;
  const seat = diner.targetFor(SeatedAt);
  if (seat === undefined) return [];
  diner.remove(SeatedAt(seat));
  data.state = 'leave';
  const bill = data.bill;
  data.bill = [];
  return bill;
}

export function scheduleRecipe(chef: Entity, seconds: number) {
  for (const item of chef.get(Preparation)!.ingredients) {
    item.add(OnLanding);
    item.get(OnLanding)!.commit = (world) => {
      if (world.has(chef)) ingredientArrived(chef, seconds);
    };
  }
}

export function kitchenStock(world: World, tray: Entity, pot: Entity, pass: Entity, register: Entity) {
  let fish = occupancy(tray),
    rice = occupancy(pot),
    cash = cashValue(register);
  let plates = world.get(Kitchen)!.belt.filter((e) => e !== null).length + occupancy(pass);
  for (const actor of world.query(Preparation)) {
    const chef = actor.get(Preparation)!;
    for (const part of chef.ingredients) {
      const { kind } = part.get(Cargo)!;
      if (kind === 'fish') fish++;
      if (kind === 'rice') rice++;
    }
    if (chef.plate !== null) plates++;
  }
  for (const actor of world.query(Dining)) {
    const diner = actor.get(Dining)!;
    plates += diner.delivered.length + (diner.meal === null ? 0 : 1);
    cash += diner.bill.reduce((sum, value) => sum + value, 0);
  }
  return { fish, rice, plates, cash };
}

export const serving = { seconds: 1.5, slice: 0.8, portions: 2, slots: 30 };
export function beginDish(world: World, chef: Entity, fish: Entity, rice: Entity, quick: number) {
  if (!(quick > 0) || !Number.isFinite(quick) || !startDish(world, chef, fish, rice, serving.portions))
    return false;
  scheduleRecipe(chef, serving.slice / quick);
  chef
    .get(Preparation)!
    .ingredients.forEach((item, i) => launch(world, item, (0.75 + i * 0.08) / quick, 2.2));
  return true;
}

export function menu(world: World, boxes: number, platePrice: number, boxPrice: number) {
  const kitchen = world.get(Kitchen)!;
  if (boxes > 0 && (kitchen.flip = !kitchen.flip)) return { kind: 'box' as const, value: boxPrice };
  return { kind: 'plate' as const, value: platePrice };
}

export function beltStep(world: World, dt: number, visit: () => void) {
  const kitchen = world.get(Kitchen)!;
  kitchen.t += dt;
  while (kitchen.t >= 1) {
    kitchen.t--;
    kitchen.offset = (kitchen.offset + 1) % kitchen.belt.length;
    visit();
  }
}
export function plateAt(world: World, place: number) {
  const k = world.get(Kitchen)!,
    n = k.belt.length;
  return (((place - k.offset) % n) + n) % n;
}
export function sendPlate(world: World, chef: Entity, place: number) {
  if (!world.has(chef) || !chef.has(Preparation)) return;
  const belt = world.get(Kitchen)!.belt,
    j = plateAt(world, place);
  const prep = chef.get(Preparation)!;
  if (prep.state !== 'ready' || prep.plate === null || belt[j] !== null) return;
  const plate = prep.plate;
  launch(world, plate, 0.3, 0.5);
  belt[j] = plate;
  prep.plate = null;
  prep.state = 'idle';
  return plate;
}
export function takeFromBelt(world: World, diner: Entity, place: number) {
  if (!world.has(diner) || !diner.has(Dining) || diner.targetFor(SeatedAt) === undefined) return;
  const belt = world.get(Kitchen)!.belt,
    j = plateAt(world, place);
  const plate = belt[j];
  if (plate == null || plate.has(Flight) || diner.get(Dining)?.state !== 'wait') return;
  servePlate(diner, plate, serving.seconds);
  belt[j] = null;
  launch(world, plate, 0.35, 0.5);
  return plate;
}
export function tickLine(
  world: World,
  counter: Entity,
  dt: number,
  patience: number,
  moved: (item: Entity, pack: Entity, order: Entity) => void,
  settled: (order: Entity, left: number, expired: boolean) => void,
) {
  if (
    !world.has(counter) ||
    !counter.has(CounterState) ||
    !counter.has(Lineup) ||
    !counter.has(Stack) ||
    !Number.isFinite(dt) ||
    dt < 0 ||
    !(patience > 0)
  )
    throw Error('Invalid counter');
  const station = counter.get(CounterState)!,
    q = counter.get(Lineup)!.customers;
  function pack(actor: Entity) {
    return actor.targetFor(CarriesPack)!;
  }
  for (const e of q)
    if (!world.has(e) || !e.has(Order) || pack(e) === undefined || !world.has(pack(e)) || !pack(e).has(Stack))
      throw Error('Invalid customer');
  const pending = (actor: Entity) => pack(actor).get(Stack)!.inbound.length;
  for (let i = q.length - 1; i >= 0; i--) {
    const a = q[i],
      o = a.get(Order)!;
    if (o.wait >= patience && o.got < o.want && !pending(a)) {
      q.splice(i, 1);
      settled(a, 0, true);
    }
  }
  if (!q.length) return;
  const a = q[0],
    o = a.get(Order)!;
  if (o.arrived && o.got < o.want) {
    station.serveT -= dt;
    const item = select(counter);
    if (
      station.serveT <= 0 &&
      item !== undefined &&
      room(pack(a)) &&
      deposit(world, item, pack(a), 0.3, 0.6, counter)
    ) {
      station.serveT = 0.16;
      o.got++;
      moved(item, pack(a), a);
    }
  }
  if (o.got >= o.want && !pending(a)) {
    o.payT += dt;
    if (o.payT > 0.2) {
      q.shift();
      settled(a, 1 - o.wait / patience, false);
    }
  }
}

// A ticket remains associated with the plate until the waiter hands it off.
// Removal of the diner automatically clears the exclusive Koota relation.
export const Table = trait({ row: -1 });
export function owedPlates(e: Entity) {
  const d = e.get(Dining)!;
  return d.want - d.bill.length - Number(d.meal !== null) - d.delivered.length - d.coming;
}
function atTable(w: World, e: Entity | undefined) {
  if (e === undefined || !w.has(e) || !e.has(Dining)) return false;
  const state = e.get(Dining)!.state;
  return (state === 'wait' || state === 'eat') && e.targetFor(SeatedAt)?.has(Table);
}
export function nextTable(w: World, pass: Entity, list: Entity[], share: boolean) {
  if (!room(pass)) return;
  const orders = list
    .filter((e) => atTable(w, e) && owedPlates(e) > 0)
    .map((e) => ({ e, d: e.get(Dining)! }));
  if (!orders.length) return;
  const k = w.get(Kitchen)!;
  if (
    share &&
    list.filter((e) => e.get(Dining)!.state === 'wait' && !atTable(w, e)).length >
      k.belt.filter((p) => p !== null).length &&
    !(k.passFlip = !k.passFlip)
  )
    return;
  return orders.sort((a, b) => +(a.d.coming > 0) - +(b.d.coming > 0) || b.d.wait - a.d.wait)[0].e;
}
export function reassign(w: World, p: Entity, list: Entity[]) {
  if (!w.has(p) || p.get(Cargo)?.kind !== 'plate') return;
  const last = p.targetFor(ForDiner);
  if (atTable(w, last)) return last;
  if (last !== undefined) {
    const d = last.get(Dining);
    if (d && d.coming > 0) d.coming--;
    p.remove(ForDiner(last));
  }
  const next = list.find((e) => atTable(w, e) && owedPlates(e) > 0);
  if (next !== undefined) {
    next.get(Dining)!.coming++;
    p.add(ForDiner(next));
  }
  return next;
}
export function dispatchPlate(w: World, chef: Entity, diner: Entity, pass: Entity) {
  if (!w.has(chef) || !atTable(w, diner) || owedPlates(diner) <= 0 || !w.has(pass) || !room(pass)) return;
  const prep = chef.get(Preparation);
  if (prep?.state !== 'ready' || prep.plate === null) return;
  const item = prep.plate;
  if (!w.has(item) || item.get(Cargo)?.kind !== 'plate' || !deposit(w, item, pass, 1, 2.6)) return;
  item.add(ForDiner(diner));
  diner.get(Dining)!.coming++;
  prep.plate = null;
  prep.state = 'idle';
  return item;
}
export function loadTray(w: World, pass: Entity, tray: Entity, row: number, otherHome: boolean) {
  const picked: Entity[] = [];
  if (!w.has(pass) || !w.has(tray) || pass === tray) return picked;
  for (const p of pass.get(Stack)!.landed.slice()) {
    if (!room(tray)) break;
    const e = p.targetFor(ForDiner);
    if (e === undefined || !atTable(w, e)) continue;
    if (otherHome && e.targetFor(SeatedAt)!.get(Table)!.row !== row) continue;
    if (deposit(w, p, tray, 0.3, 0.4, pass)) picked.push(p);
  }
  return picked;
}
export function tableStops(w: World, tray: Entity) {
  const stops = new Set<Entity>();
  for (const p of tray.get(Stack)!.landed) {
    const d = p.targetFor(ForDiner);
    if (d !== undefined && atTable(w, d)) stops.add(d);
  }
  return [...stops];
}
export function deliverTray(w: World, tray: Entity, e: Entity) {
  const served: Entity[] = [];
  if (!w.has(tray) || !atTable(w, e)) return served;
  const d = e.get(Dining)!;
  for (const p of tray.get(Stack)!.landed.slice()) {
    if (p.targetFor(ForDiner) !== e || !withdraw(tray, p)) continue;
    p.remove(ForDiner(e));
    d.coming--;
    if (d.state === 'wait' && !d.delivered.length) {
      servePlate(e, p, serving.seconds);
      launch(w, p, 0.35, 0.5);
    } else {
      d.delivered.push(p);
      launch(w, p, 0.3 + served.length * 0.08, 0.5);
    }
    served.push(p);
  }
  return served;
}
export function boxesNeeded(store: Entity) {
  if (!store.get(CounterState)!.enabled || !room(store)) return 0;
  return (
    store.get(Lineup)!.customers.reduce((n, e) => {
      const o = e.get(Order)!;
      return n + o.want - o.got;
    }, 4) - occupancy(store)
  );
}

export const Route = trait(() => ({ path: [] as { x: number; z: number }[] }));
export const street = { x: 0.5, z: 34 },
  entrance = { x: 0, z: 14 },
  gate = { x: 0.2, z: 15.6 };
type Point = { x: number; z: number };
export function barSeat(x: number, side: number) {
  const aisle = x < 0 ? -7.4 : 7.4;
  const via =
    side > 0
      ? [{ x, z: 12.9 }]
      : [
          { x: aisle, z: 12.9 },
          { x: aisle, z: 5.3 },
          { x, z: 5.3 },
        ];
  return { x, z: 9 + side * 2.45, via };
}
export function diningRoute(via: Point[], at: Point, garden: boolean, out = false) {
  const path = out
    ? [...via].reverse().concat(garden ? [] : [entrance, gate], [
        { x: -0.4, z: 18.6 },
        { x: -0.6, z: 34 },
      ])
    : [{ x: 0.4, z: 18.6 }, ...(garden ? [] : [gate, entrance]), ...via, at];
  return path.map(({ x, z }) => ({ x, z }));
}
export function mealTurn(
  w: World,
  e: Entity,
  dt: number,
  patience: number,
  onTake?: (item: Entity) => void,
  onEat?: (item: Entity) => void,
) {
  if (!w.has(e) || !e.has(Dining)) throw Error('Invalid diner');
  const d = e.get(Dining)!;
  if (d.state === 'wait' && d.delivered.length) {
    const item = d.delivered.shift()!;
    servePlate(e, item, serving.seconds);
    if (!item.has(Flight)) {
      launch(w, item, 0.35, 0.5);
      onTake?.(item);
    }
  }
  if (d.state === 'wait') {
    if (!d.coming) d.wait += dt;
    if (d.wait >= patience) return 1;
  } else if (d.state === 'eat' && (d.t -= dt) <= 0) {
    const p = d.meal!;
    const done = eatPlate(e);
    onEat?.(p);
    if (done) return starsFor(1 - d.wait / patience);
  }
}
export function starsFor(left: number) {
  return left >= 0.6 ? 5 : left >= 0.35 ? 4 : left > 0.1 ? 3 : 2;
}
export function beltPoint(s: number) {
  const x = 0,
    z = 9,
    L = 4.2,
    R = 1.25,
    PERIM = 4 * L + 2 * Math.PI * R;
  const V = (x: number, _y: number, z: number) => ({ x, z });
  s = ((s % PERIM) + PERIM) % PERIM;
  if (s < 2 * L) return V(x - L + s, 0, z - R);
  s -= 2 * L;
  if (s < Math.PI * R) {
    const a = -Math.PI / 2 + s / R;
    return V(x + L + R * Math.cos(a), 0, z + R * Math.sin(a));
  }
  s -= Math.PI * R;
  if (s < 2 * L) return V(x + L - s, 0, z + R);
  const a = Math.PI / 2 + (s - 2 * L) / R;
  return V(x - L + R * Math.cos(a), 0, z + R * Math.sin(a));
}

/** Index of the slot position nearest a point. */
export function slotNear(p: Point) {
  let best = 0,
    bd = Infinity;
  for (let q = 0; q < serving.slots; q++) {
    const a = beltPoint((q * (4 * 4.2 + 2 * Math.PI * 1.25)) / serving.slots),
      d = (a.x - p.x) ** 2 + (a.z - p.z) ** 2;
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  return best;
}

export function ahead(p: Point, tgt: Point, o: Point, reach: number) {
  const dx = tgt.x - p.x,
    dz = tgt.z - p.z,
    d = Math.hypot(dx, dz);
  if (d <= 0.06) return false;
  const ox = o.x - p.x,
    oz = o.z - p.z,
    along = (ox * dx + oz * dz) / d;
  return along > 0.3 && along < reach && Math.abs(ox * dz - oz * dx) / d < 0.85;
}
export function queueTurn(
  w: World,
  counter: Entity,
  dt: number,
  calm: boolean,
  drive: (a: Entity, index: number) => boolean,
  observe?: (a: Entity, index: number) => void,
) {
  const q = counter.get(Lineup)!.customers;
  q.forEach((e, i) => {
    if (!w.has(e)) throw Error('Expired customer');
    const order = e.get(Order)!;
    order.arrived = drive(e, i);
    if (order.arrived) order.queued = true;
    if (order.queued && !calm) order.wait += dt;
    observe?.(e, i);
  });
}
const V = (x: number, _y: number, z: number) => ({ x, z }),
  TURN_X = 3.6,
  PASS = { z: 15.95 };
const ROW_WAY = [
  [V(4.2, 0, 18.45), V(TURN_X, 0, 18.75)],
  [V(2.4, 0, PASS.z + 1.0), V(-TURN_X, 0, 18.7)],
];

/** Row by row (theirs first), lane by lane, table by table out from the path, setting each diner's plates down. */
export function trip<T>(w: { row: number }, stops: T[], seat: (d: T) => { via: Point[]; row: number }) {
  const key = (d: T) =>
    (seat(d).row === w.row ? 0 : 1) * 1e4 + seat(d).via[1].z * 10 + Math.abs(seat(d).via[1].x);
  const out: { at: Point; d?: T }[] = [];
  let row = -1,
    lane: number | null = null;
  for (const d of [...stops].sort((a, b) => key(a) - key(b))) {
    const [turn, at] = seat(d).via,
      r = seat(d).row;
    if (r !== row) {
      // from the counter the whole way round; from the other row, out of its lane and straight across the path
      if (lane === null) out.push(...ROW_WAY[r].map((at) => ({ at: { ...at } })));
      else out.push({ at: V(-turn.x, 0, lane) }, { at: { ...ROW_WAY[r][ROW_WAY[r].length - 1] } });
      row = r;
      lane = null;
    }
    if (lane !== at.z) {
      if (lane !== null) out.push({ at: V(turn.x, 0, lane) });
      out.push({ at: { ...turn } });
      lane = at.z;
    }
    out.push({ at: { ...at }, d });
  }
  return out;
}
/** Back to the serving counter from the last table. */
export function returnTrip(w: { home: Point }, from: Point) {
  const r = from.x > 0 ? 0 : 1,
    turn = V(Math.sign(from.x) * TURN_X, 0, from.z);
  return [turn, ...[...ROW_WAY[r]].reverse(), w.home].map((at) => ({ at: { ...at } }));
}
