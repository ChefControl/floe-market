import { backpack, HireSlot, Runner } from './crew';
import { Farmer, RicePorter } from './farm';
import { Gear } from './fishing';
import { StockCapacity } from './inventory';
import type { Session } from './session';
import { charge, personal } from './personal';
import { Upgrades, Wallet, payments } from './progress';
import { MOD, nextCost, type ModId } from './economy';
import { GARDEN_SPOT } from './layout';
import { cellarPlan } from './cellarPlan';
import { Control, Locomotion, Pose } from './motion';
import type { Entity } from '../vendor/koota/index';

export const PRESENT_PAD = { x: 20.3, z: 7.6, half: 0.7 };
export const SQUARE_HALF = 0.95;
export const MARKET_SHOP = { x: 0.9, z: 5.4 };
export const RESTAURANT_SHOP = { x: -3.6, z: 5.0 };
export const SHED_SHOP = { x: -13.6, z: 7.25 };

type Location = { x: number; z: number; y?: number };
type Region = Location & { half: number };
export interface Sale extends Region {
  id: string;
  stage: number;
  cost: number;
  paid: number;
  done: boolean;
  open: boolean;
  needs?: string;
  shown?: boolean;
  always?: boolean;
  everywhere?: boolean;
  gold?: boolean;
  stars?: number;
  beat?: number;
  spar?: boolean;
  menu?: string;
}

export interface Conditions {
  stage: number;
  beaten: number;
  practiceDue: boolean;
  docked: boolean;
  accepted: boolean;
  staging: boolean;
}

export function offered(t: Sale, tiles: Sale[], c: Conditions) {
  if (c.staging || (!t.everywhere && t.stage !== c.stage)) return false;
  if (t.needs && !tiles.some((u) => u.id === t.needs && u.done)) return false;
  if (t.needs === 'roulette' && !c.docked) return false;
  if (t.stage === 3) return c.beaten >= (t.beat ?? 0) && (!t.spar || !c.practiceDue);
  if (!t.gold) return true;
  return (
    (t.stage !== 2 || c.accepted) && tiles.every((u) => u.stage !== t.stage || u.always || u.gold || u.done)
  );
}

// Return in authored order even when a permanently shown tile precedes the next ordinary one.
export function visible<T extends Sale>(tiles: T[], c: Conditions) {
  let free = 2;
  return tiles.filter(
    (t) => !t.done && !t.menu && offered(t, tiles, c) && (t.always || t.shown || t.stage === 3 || free-- > 0),
  );
}

export function near(p: Location, at: Location, half: number) {
  return (
    Math.abs((p.y ?? 0.15) - (at.y ?? 0.15)) <= 2 &&
    Math.abs(p.x - at.x) < half &&
    Math.abs(p.z - at.z) < half
  );
}

export function target<T extends Sale>(p: Location, visible: T[]) {
  return visible.find((t) => near(p, t, t.half)) ?? null;
}

export function shopPad(session: Session, stage: number, shed = false) {
  if (shed) return { ...SHED_SHOP, y: session.layout.SHED_YARD.y };
  if (stage === 3) return { ...cellarPlan(session.layout).BENCH_PAD, y: session.layout.CELLAR_Y };
  return stage === 2 ? RESTAURANT_SHOP : MARKET_SHOP;
}

export const PADS: Record<string, Location> = {
  pack: { x: -1.3, z: 6.0 },
  turret: { x: -6.0, z: -3.3 },
  roulette: { x: -6.3, z: -1.2 },
  runner: { x: -4.0, z: 3.6 },
  boots: { x: -6.0, z: 6.2 },
  sled: { x: 6.55, z: -1.0 },
  runner2: { x: -4.0, z: 3.6 },
  net: { x: -1.9, z: -4.4 },
  sushi: { x: -1.6, z: 1.4 },
  farmer: { x: -6.4, z: 0.6 },
  seats: { x: -8.0, z: 9.0 },
  chef: { x: 8.0, z: 9.0 },
  tables: { x: 6.2, z: 17.7, y: 0.02 },
  runner3: { x: 4.8, z: -0.5 },
  chef3: { x: 8.0, z: 11.8 },
  tables2: { x: -2.6, z: 21.2, y: 0.02 },
  kiosk: { x: 8.2, z: 3.6 },
  porter: { x: -8.2, z: 5.0 },
  premium: { x: -6.2, z: 13.6 },
  korki: { x: -3.7, y: 0.15, z: 6.75 },
  buyout: { x: 7.55, z: -5.25 },
};
export function position(session: Session, id: string) {
  const point = PADS[id];
  const layout = session.layout;
  switch (id) {
    case 'slots':
    case 'blackjack':
      return layout.GAMES[id];
    case 'dohyo':
      return { x: layout.HATCH_AT.x, z: layout.HATCH_AT.z + 1.65 };
    case 'korki':
      return layout.stage.n === 1 ? point : { ...GARDEN_SPOT.pad, y: 0.02 };
    case 'buyout':
      return { ...point, y: layout.CELLAR_Y + 0.02 };
    case 'paddy':
    case 'plot2':
    case 'plot3': {
      const i = ['paddy', 'plot2', 'plot3'].indexOf(id);
      const t = layout.TERRACES[i];
      return { x: (t.x0 + t.x1) / 2, z: i === 0 ? -1.4 : 0.8, y: t.top + 0.08 };
    }
    default:
      return point ?? shopPad(session, 3);
  }
}

function admission(session: Session, id: string) {
  const { world } = session;
  if (id === 'runner' || id === 'runner2' || id === 'runner3') {
    const crew = world.query(Runner);
    return crew.length < 3 && !crew.some((e) => e.get(HireSlot)?.index === crew.length);
  }
  if (id === 'porter') return !world.query(RicePorter).length;
  if (id === 'farmer') return !world.query(Farmer).length;
  if (id === 'net' || id === 'turret') return !world.query(Gear).some((e) => e.get(Gear)!.kind === id);
  return true;
}

// Applied on purchase and on restore, before the view observes the upgrade.
export function equipPlayer(player: Entity, id: string) {
  if (id === 'pack') backpack(player).get(StockCapacity)!.limit = 14;
  if (id === 'boots') player.get(Locomotion)!.speed = 5.8;
}

interface Feedback {
  paid?(ratio: number): void;
  redraw?(): void;
  completed?(): void;
}

// Tile costs are whole dollars. A fractional casino balance stays in the wallet
// until it can fund another full installment. Only simulation work runs in charge.
export function paymentTurn(
  session: Session,
  player: Entity,
  dt: number,
  on: Sale | null,
  buyHeld: boolean,
  apply: () => void,
  feedback: Feedback = {},
) {
  const { world, layout } = session;
  const control = player.get(Control)!;
  const p = player.get(Pose)!;
  if (
    control.held ||
    (on
      ? !buyHeld ||
        on.done ||
        (on.stars && !on.open) ||
        !near(p, on, on.half) ||
        (on.stage === 3) !== layout.level.down
      : layout.level.down || !near(p, PRESENT_PAD, PRESENT_PAD.half))
  )
    return false;
  if (on && !admission(session, on.id)) return false;
  const gifts = personal(world).gifts;
  const tile = on ?? gifts;
  const wallet = world.get(Wallet)!;
  control.tPay -= dt;
  let changed = false;
  while (wallet.money >= 1 && control.tPay <= 0 && !on?.done) {
    const chunk = Math.min(
      Math.max(1, Math.ceil(tile.cost / 45)),
      Math.floor(wallet.money),
      tile.cost - tile.paid,
    );
    const ratio = (tile.paid + chunk) / tile.cost;
    charge(
      world,
      tile,
      chunk,
      on
        ? apply
        : () => {
            gifts.paid = 0;
            gifts.n++;
          },
    );
    control.tPay += 0.03;
    changed = true;
    feedback.paid?.(ratio);
    if (ratio === 1) feedback.completed?.();
  }
  if (control.tPay < 0) control.tPay = 0;
  if (changed && !on?.done) feedback.redraw?.();
  return changed;
}

export function buyLevel(session: Session, id: ModId, beaten: number, done: (id: string) => boolean) {
  if (!Object.prototype.hasOwnProperty.call(MOD, id)) return false;
  const { world, layout } = session;
  const m = MOD[id],
    levels = world.get(Upgrades)!;
  const cost = nextCost(id, levels[id]);
  if (
    m.stage !== layout.stage.n ||
    (m.stage === 3) !== layout.level.down ||
    (m.stage === 3 && Math.ceil((levels[id] + 1) / 2) > beaten) ||
    cost === null ||
    cost > world.get(Wallet)!.money ||
    (m.needs && !done(m.needs)) ||
    (m.shed && !layout.shedYard.open)
  )
    return false;
  payments(world).debit(cost);
  levels[id]++;
  return true;
}

export function buyMenu(session: Session, t: Sale, tiles: Sale[], c: Conditions, apply: () => void) {
  if (
    !tiles.includes(t) ||
    !t.menu ||
    t.done ||
    !offered(t, tiles, c) ||
    session.world.get(Wallet)!.money < t.cost
  )
    return false;
  const wallet = session.world.get(Wallet)!;
  const prior = wallet.money;
  payments(session.world).debit(t.cost);
  try {
    apply();
  } catch (e) {
    if (!t.done) wallet.money = prior;
    throw e;
  }
  return true;
}
