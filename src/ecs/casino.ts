import { beginCry, byStall as atStall, cryState, cryTurn } from './restroom';
import { TABLE_REACH } from './reach';
import { trait, type World } from '../vendor/koota/index';
import { Stage, Wallet, Losses, Visits, payments } from './progress';
import type { Session } from './session';
import { Shoe, BlackjackRound, type Card } from './blackjack';
import { startRound as roulette, type Bet, type RouletteRound } from './roulette';
import { startRound as slots, type SlotsRound } from './slots';
import type { Moves } from './round';
import { Pose } from './motion';
import type { Entity } from '../vendor/koota/index';
import { Tipsy } from './progress';
// Accumulating elapsed time and counting down can straddle the same frame by a few ulps.
export const dueAt = (elapsed: number, deadline: number) => deadline - elapsed <= 1e-9;
export const SPIN_SECONDS = { slots: 1.8, roulette: 5.6 };
export const dealDelay = (tidy: boolean) => (tidy ? 3.8 : 3.35);
export function finishSpin<T extends { round: SlotsRound | RouletteRound; t: number }>(
  w: World,
  table: { spin: T | null; owed: number },
  key: 'roulette' | 'slots',
  dt: number,
) {
  const spin = table.spin;
  if (!spin || !dueAt((spin.t += dt), SPIN_SECONDS[key])) return;
  table.spin = null;
  moveMoney(w, table, spin.round.settle());
  return spin;
}
export function advanceDeal(
  w: World,
  table: { owed: number; dealIn: number; round: BlackjackRound | null },
  dt: number,
) {
  const h = table.round;
  if (!h || h.phase !== 'deal' || (table.dealIn -= dt) > 1e-9) return false;
  table.dealIn = 0;
  moveMoney(w, table, h.afterDeal(w.get(Wallet)!.money));
  return true;
}
export const ARRIVE = 9,
  EDGE_T = 3,
  PLANK_T = 0.8;
export const DOCK_TIME = ARRIVE + EDGE_T + PLANK_T,
  GRACE = 10;
export const CHIPS = { 1: [5, 25, 100, 500], 2: [50, 250, 1000, 5000], 3: [500, 2500, 10000, 50000] };
export type Game = 'blackjack' | 'roulette' | 'slots';
type Hand = BlackjackRound | SlotsRound | RouletteRound;

export const seatState = () => ({
  near: false,
  playing: false,
  declined: false,
  open: false,
  wait: 0,
  greeted: -1,
  event: '' as '' | 'open' | 'back' | 'away' | 'closed',
});
type SeatState = ReturnType<typeof seatState>;
type Point = { x: number; z: number };
export const onPad = (p: Point, at: Point, reach = TABLE_REACH) =>
  (p.x - at.x) ** 2 + (p.z - at.z) ** 2 < reach ** 2;

/** Play and Escape are inputs. Visibility, grace and departure are outputs, even without a UI. */
export function stepSeat(s: SeatState, near: boolean, live: boolean, dt: number, ask = true) {
  s.near = near;
  if (!near) s.declined = s.playing = false;
  else if (!ask || s.wait > 0) s.playing = true;
  const open = near && s.playing && !s.declined;
  s.event = '';
  if (open && !s.open) {
    s.event = s.wait > 0 ? 'back' : 'open';
    s.wait = 0;
  } else if (!open && s.open) {
    s.event = live ? 'away' : 'closed';
    s.wait = live ? GRACE : 0;
  }
  s.open = open;
  if (s.wait > 0 && (!live || (s.wait -= dt) <= 1e-9)) {
    s.wait = 0;
    s.event = 'closed';
  }
  return s.event;
}

function wheel<R>() {
  return { seat: seatState(), spin: null as { t: number; round: R } | null, owed: 0 };
}
export const Casino = trait(() => ({
  sailing: 0,
  aboard: false,
  pads: new Map<string, SeatState>(),
  drinkTime: -1,
  buzz: 0,
  cry: cryState(),
  waiter: { x: 0, z: 0, dir: 1, pause: 0 },
  active: null as Game | null,
  seat: '',
  shoe: null as Shoe | null,
  slots: wheel<SlotsRound>(),
  roulette: wheel<RouletteRound>(),
  blackjack: {
    seat: seatState(),
    round: null as BlackjackRound | null,
    owed: 0,
    dealIn: 0,
    dealerIn: 0,
    actionIn: 0,
    cutting: false,
    cut: 0,
    loadTime: 0,
    burned: null as Card | null,
  },
  get hand(): Hand | null {
    if (!this.active) return null;
    if (this.active !== 'blackjack') return this[this.active].spin?.round ?? null;
    const h = this.blackjack.round;
    return h && h.phase !== 'done' ? h : null;
  },
}));
export function moveMoney(w: World, table: { owed: number }, m: Moves) {
  const paymentsForTable = payments(w);
  const { take = 0, pay = 0, owed = table.owed } = m;
  if (![take, pay, owed].every((x) => Number.isFinite(x) && x >= 0)) throw Error('Bad casino settlement');
  if (take) paymentsForTable.debit(take);
  const losses = w.get(Losses)!;
  losses.down = Math.max(0, losses.down + take - pay);
  paymentsForTable.adjustPending(owed - table.owed);
  table.owed = owed;
  if (pay) paymentsForTable.addMoney(pay);
}
export function dealerDelay(r: BlackjackRound) {
  return 0.6 + 1.15 + r.draws.length * 1.4 + (r.hands.some((h) => h.down) ? 1.1 : 0);
}
export function advanceDealer(
  w: World,
  table: { owed: number; dealerIn: number },
  round: BlackjackRound | null,
  dt: number,
) {
  if (!round || round.phase !== 'dealer' || table.dealerIn <= 0) return false;
  table.dealerIn = Math.max(0, table.dealerIn - dt);
  if (table.dealerIn > 1e-9) return false;
  table.dealerIn = 0;
  moveMoney(w, table, round.settle());
  return true;
}
export function glass(w: World) {
  const t = w.get(Casino)!,
    price = CHIPS[w.get(Stage)!.n][1];
  if (t.drinkTime >= 0 || w.get(Wallet)!.money < price) return false;
  payments(w).debit(price);
  t.drinkTime = 0;
  return true;
}
export function drinkTurn(w: World, dt: number, away: boolean) {
  const t = w.get(Casino)!;
  if (t.drinkTime < 0) return false;
  t.drinkTime += dt;
  if (t.drinkTime <= 5.1 && !away) return false;
  if (t.drinkTime > 5.1 && (t.buzz += 1) >= 2.5) {
    t.buzz = 1;
    w.get(Tipsy)!.t = 5;
  }
  t.drinkTime = -1;
  return true;
}
export function waiterTurn(w: World, dt: number, near: boolean, lo: number, hi: number) {
  const t = w.get(Casino)!,
    a = t.waiter;
  t.buzz = Math.max(0, t.buzz - dt / 60);
  if (near) return false;
  if (a.pause > 0) {
    a.pause -= dt;
    return false;
  }
  a.x += a.dir * 1.1 * dt;
  if (a.x > hi || a.x < lo) {
    a.x = Math.max(lo, Math.min(hi, a.x));
    a.dir *= -1;
    a.pause = 2.5;
  }
  return true;
}
const games: Game[] = ['roulette', 'blackjack', 'slots'];

export function shuffleShoe(w: World) {
  const t = w.get(Casino)!,
    b = t.blackjack;
  if (!t.shoe?.due || b.cutting || (b.round && b.round.phase !== 'done')) return false;
  t.shoe.shuffle();
  Object.assign(b, { round: null, cutting: true, cut: 0, burned: null, loadTime: 0 });
  return true;
}
export function cutShoe(w: World, at?: number) {
  const t = w.get(Casino)!,
    b = t.blackjack;
  if (!b.cutting || b.cut || (at !== undefined && !Number.isSafeInteger(at))) return false;
  b.cut = t.shoe!.cut(at ?? t.shoe!.dealerCut());
  return true;
}
function loadShoe(w: World, dt: number) {
  const t = w.get(Casino)!,
    b = t.blackjack;
  if (!b.cutting || !b.cut) return;
  b.loadTime += dt;
  if (dueAt(b.loadTime, 2.6)) b.burned ??= t.shoe!.draw();
  if (dueAt(b.loadTime, 3.4)) b.cutting = false;
}
function depart(w: World, key: Game) {
  const t = w.get(Casino)!,
    table = t[key];
  if (key === 'blackjack') {
    const b = t.blackjack,
      h = b.round;
    if (b.cutting) {
      cutShoe(w);
      loadShoe(w, 3.4);
    }
    if (h && h.phase !== 'done') {
      if (h.phase !== 'dealer') moveMoney(w, b, h.walkAway());
      moveMoney(w, b, h.settle());
    }
    b.actionIn = b.dealIn = b.dealerIn = 0;
  } else {
    const spin = t[key].spin;
    if (spin) {
      t[key].spin = null;
      moveMoney(w, table, spin.round.settle());
    }
  }
  Object.assign(table.seat, { open: false, playing: false, wait: 0, event: 'closed' });
  if (t.active === key) t.active = null;
  if (t.seat === key) t.seat = '';
}
export function settleFloorChange(session: Session) {
  if (!session.active || !session.layout.level.down) return;
  const t = session.world.get(Casino)!;
  for (const key of games) {
    const seat = t[key].seat;
    if (seat.open || seat.wait > 0 || seat.playing) depart(session.world, key);
  }
}

export function wager(session: Session, key: Game, stake: number, bet: Bet = 'red') {
  if (!session.active || session.layout.level.down) return false;
  const { world: w } = session,
    t = w.get(Casino)!,
    cash = w.get(Wallet)!.money;
  if (
    !t[key].seat.open ||
    (stake !== cash && stake % CHIPS[w.get(Stage)!.n][0] !== 0) ||
    !Number.isSafeInteger(stake) ||
    stake <= 0 ||
    stake > cash ||
    !['red', 'black', 'green'].includes(bet)
  )
    return false;
  const random = session.stream('casino');
  if (key === 'blackjack') {
    const b = t.blackjack;
    if (!t.shoe || t.shoe.due || b.cutting || (b.round && b.round.phase !== 'done')) return false;
    const deal = BlackjackRound.deal(t.shoe, stake, cash);
    if (!deal) return false;
    moveMoney(w, b, deal.moves);
    b.dealIn = dealDelay(!!b.round);
    b.round = deal.round;
  } else if (key === 'roulette') {
    if (t.roulette.spin) return false;
    const spin = roulette(bet, stake, cash, random);
    if (!spin) return false;
    moveMoney(w, t.roulette, spin.moves);
    t.roulette.spin = { t: 0, round: spin.round };
  } else {
    if (t.slots.spin) return false;
    const spin = slots(stake, cash, random);
    if (!spin) return false;
    moveMoney(w, t.slots, spin.moves);
    t.slots.spin = { t: 0, round: spin.round };
  }
  return true;
}
type Decision = 'hit' | 'stand' | 'double' | 'split' | 'yes' | 'no';
export function decide(session: Session, key: Decision) {
  if (!session.active || session.layout.level.down) return false;
  const w = session.world,
    b = w.get(Casino)!.blackjack,
    h = b.round,
    cash = w.get(Wallet)!.money;
  if (!b.seat.open || !h || b.actionIn > 0) return false;
  if (key === 'yes' || key === 'no') {
    if (h.phase !== 'ask' || (key === 'yes' && !h.natural && cash < h.insuranceCost)) return false;
    moveMoney(w, b, h.answer(key === 'yes'));
  } else {
    if (h.phase !== 'player' || !['hit', 'stand', 'double', 'split'].includes(key)) return false;
    const m = h[key](cash);
    if (!Object.keys(m).length) return false;
    moveMoney(w, b, m);
    b.actionIn = key === 'split' ? 2 : key === 'stand' ? 0 : 0.75;
  }
  if (b.round!.phase === 'dealer') b.dealerIn = dealerDelay(h);
  return true;
}

/** One table clock for both hosts. A view can attach or disappear without gating any payout. */
export function stepTables(session: Session, p: Point, dt: number) {
  if (!session.active) return;
  if (session.layout.level.down) return settleFloorChange(session);
  const w = session.world,
    t = w.get(Casino)!,
    b = t.blackjack;
  loadShoe(w, dt);
  finishSpin(w, t.slots, 'slots', dt);
  finishSpin(w, t.roulette, 'roulette', dt);
  if (b.actionIn > 0) {
    b.actionIn = Math.max(0, b.actionIn - dt);
    if (b.actionIn < 1e-9) b.actionIn = 0;
  } else if (advanceDeal(w, b, dt)) {
    if (b.round!.phase === 'dealer') b.dealerIn = dealerDelay(b.round!);
  } else advanceDealer(w, b, b.round, dt);
  for (const key of games) {
    const s = t[key].seat,
      near = onPad(p, session.layout.GAMES[key]);
    const live = key === 'blackjack' ? !!(b.cutting || (b.round && b.round.phase !== 'done')) : !!t[key].spin;
    const event = stepSeat(s, near, live, dt);
    if (event === 'closed') depart(w, key);
    else if (event === 'away' && t.seat === key) t.seat = '';
    else if (event === 'open' || event === 'back') t.active = t.seat = key;
  }
}

export function voyage(session: Session, p: Point, dt: number, staging: boolean) {
  const { world: w, layout } = session,
    t = w.get(Casino)!;
  const { casinoBoat } = layout;
  if (!casinoBoat.docked && ((t.sailing += dt) >= DOCK_TIME || staging)) casinoBoat.docked = true;
  const aboard = layout.aboard(p);
  if (t.aboard && !aboard) w.get(Visits)!.n++;
  t.aboard = aboard;
}

export function casino(
  session: Session,
  player: Entity,
  staging: () => boolean,
  unlocked: (id: string) => boolean,
  free: () => boolean,
) {
  const { world: w, layout } = session,
    random = session.stream('blackjack'),
    t = w.get(Casino)!;
  const p = player.get(Pose)!,
    { SHIP, SALON, casinoBoat } = layout;
  const lo = SALON.x0 + 2.4;
  Object.assign(t.waiter, { x: lo, z: SALON.side - 0.9 });
  const distance = () => Math.hypot(p.x - SHIP.x - t.waiter.x, p.z - SHIP.z - t.waiter.z);
  const close = (key: Game) => onPad(p, layout.GAMES[key]);
  const byStall = () => atStall(layout, p);
  const canOrder = () =>
    casinoBoat.docked && !layout.level.down && layout.inSalon(p) && !t.active && !t.cry.on;
  function champagne() {
    return session.active && free() && canOrder() && !byStall() && distance() < 1.2 && glass(w);
  }
  function cry() {
    if (!session.active || !free() || !canOrder() || !byStall() || t.drinkTime >= 0) return false;
    return beginCry(session, player, t.cry);
  }
  function enter(key: Game) {
    if (
      !session.active ||
      !free() ||
      t.active ||
      !layout.casinoBoat.docked ||
      layout.level.down ||
      !unlocked(key) ||
      !['roulette', 'slots', 'blackjack'].includes(key)
    )
      return false;
    if (!close(key) || t.drinkTime >= 0) return false;
    t.active = key;
    t.seat = key;
    Object.assign(t[key].seat, { playing: true, open: true, near: true, declined: false });
    if (key === 'blackjack') t.shoe ??= new Shoe(random);
    return true;
  }
  function cut(n?: number) {
    const s = t.shoe;
    if (
      !session.active ||
      !free() ||
      !close('blackjack') ||
      t.active !== 'blackjack' ||
      !s ||
      !s.due ||
      t.hand ||
      (n !== undefined && !Number.isSafeInteger(n))
    )
      return false;
    if (!shuffleShoe(w) || !cutShoe(w, n)) return false;
    loadShoe(w, 3.4);
    return true;
  }
  function play(stake: number, bet: Bet = 'red') {
    if (!session.active || !free() || !t.active || !close(t.active)) return false;
    if (t.active === 'blackjack' && t.shoe!.due && !cut()) return false;
    return wager(session, t.active, stake, bet);
  }
  function act(key: Decision) {
    return session.active && free() && close('blackjack') && decide(session, key);
  }
  function leave() {
    if (!session.active || !t.active) return false;
    depart(w, t.active);
    return true;
  }
  function tick(dt: number, moving = false) {
    if (!session.active || !casinoBoat.open) return;
    voyage(session, p, dt, staging());
    cryTurn(session, player, t.cry, dt, moving);
    waiterTurn(w, dt, t.drinkTime >= 0 || (canOrder() && distance() < 1.2), lo, 0.9);
    drinkTurn(w, dt, distance() > 2.4);
    stepTables(session, p, dt);
  }
  return { enter, cut, play, act, leave, tick, champagne, cry };
}
