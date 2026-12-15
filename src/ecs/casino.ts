import { TABLE_REACH } from './reach';
import { trait, type World } from '../vendor/koota/index';
import { Stage, Wallet, Losses, Visits, payments } from './progress';
import type { Session } from './session';
import { Shoe, BlackjackRound } from './blackjack';
import { startRound as roulette, type Bet, type RouletteRound } from './roulette';
import { startRound as slots, type SlotsRound } from './slots';
import type { Moves } from './round';
import { Pose, Control } from './motion';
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
export const DOCK_TIME = 12.8,
  GRACE = 10;
export const CHIPS = { 1: [5, 25, 100, 500], 2: [50, 250, 1000, 5000], 3: [500, 2500, 10000, 50000] };
type Game = 'blackjack' | 'roulette' | 'slots';
type Hand = BlackjackRound | SlotsRound | RouletteRound;

export const Casino = trait(() => ({
  sailing: 0,
  aboard: false,
  grace: 0,
  drinkTime: -1,
  buzz: 0,
  cry: { on: false, t: 0, lost: 0 },
  waiter: { x: 0, z: 0, dir: 1, pause: 0 },
  active: null as Game | null,
  seat: '',
  shoe: null as Shoe | null,
  hand: null as Hand | null,
  owed: 0,
  wait: 0,
  tidy: false,
  dealerIn: 0,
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
export function casino(
  session: Session,
  player: Entity,
  staging: () => boolean,
  unlocked: (id: string) => boolean,
  free: () => boolean,
) {
  const { world: w, layout, random } = session,
    t = w.get(Casino)!,
    wallet = w.get(Wallet)!;
  const p = player.get(Pose)!,
    control = player.get(Control)!,
    { SHIP, SALON, casinoBoat } = layout;
  const lo = SALON.x0 + 2.4;
  Object.assign(t.waiter, { x: lo, z: SALON.side - 0.9 });
  const distance = () => Math.hypot(p.x - SHIP.x - t.waiter.x, p.z - SHIP.z - t.waiter.z);
  const close = (key: Game) => Math.hypot(p.x - layout.GAMES[key].x, p.z - layout.GAMES[key].z) < TABLE_REACH;
  const byStall = () => Math.hypot(p.x - SHIP.x - 1.38, p.z - SHIP.z - 2.34) < 0.6;
  const canOrder = () => casinoBoat.docked && !layout.level.down && layout.inSalon(p) && !t.active && !t.cry.on;
  function champagne() {
    return session.active && free() && canOrder() && !byStall() && distance() < 1.2 && glass(w);
  }
  function cry() {
    if (!session.active || !free() || !canOrder() || !byStall() || t.drinkTime >= 0) return false;
    const loss = w.get(Losses)!;
    if (loss.down <= 0) return false;
    Object.assign(t.cry, { on: true, t: 0, lost: loss.down });
    control.held = true;
    loss.down = 0;
    return true;
  }
  const apply = (m: Moves) => moveMoney(w, t, m);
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
    t.grace = 0;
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
    s.shuffle();
    s.cut(n ?? s.dealerCut());
    s.draw();
    return true;
  }
  function play(stake: number, bet: Bet = 'red') {
    if (
      !session.active ||
      !free() ||
      !t.active ||
      t.hand ||
      !close(t.active) ||
      (stake !== wallet.money && stake % CHIPS[w.get(Stage)!.n][0] !== 0) ||
      !Number.isSafeInteger(stake) ||
      stake <= 0 ||
      stake > wallet.money ||
      !['red', 'black', 'green'].includes(bet)
    )
      return false;
    if (t.active === 'blackjack' && t.shoe!.due) cut();
    const next =
      t.active === 'roulette'
        ? roulette(bet, stake, wallet.money, random)
        : t.active === 'slots'
          ? slots(stake, wallet.money, random)
          : BlackjackRound.deal(t.shoe!, stake, wallet.money);
    if (!next) return false;
    t.hand = next.round;
    apply(next.moves);

    t.wait = t.active === 'blackjack' ? dealDelay(t.tidy) : SPIN_SECONDS[t.active];
    if (t.active === 'blackjack') t.tidy = true;
    return true;
  }
  function act(key: 'hit' | 'stand' | 'double' | 'split' | 'yes' | 'no') {
    const h = t.hand;
    if (!session.active || !free() || !close('blackjack') || t.wait > 0 || !(h instanceof BlackjackRound))
      return false;
    if (key === 'yes' || key === 'no') {
      if (h.phase !== 'ask' || (key === 'yes' && !h.natural && wallet.money < h.insuranceCost)) return false;
      apply(h.answer(key === 'yes'));
      return true;
    }
    if (h.phase !== 'player' || !['hit', 'stand', 'double', 'split'].includes(key)) return false;
    const m = h[key](wallet.money);
    if (!Object.keys(m).length) return false;
    apply(m);
    t.wait = key === 'split' ? 2 : key === 'stand' ? 0 : 0.75;
    return true;
  }
  function settle() {
    const h = t.hand;
    if (!session.active || !h) return false;
    if (h instanceof BlackjackRound && h.phase !== 'dealer') return false;
    apply(h.settle());
    t.hand = null;
    t.wait = 0;
    t.dealerIn = 0;
    return true;
  }
  function leave() {
    if (!session.active || !t.active) return false;
    if (t.hand instanceof BlackjackRound && t.hand.phase !== 'dealer') apply(t.hand.walkAway());
    settle();
    t.active = null;
    t.seat = '';
    return true;
  }
  function tick(dt: number, moving = false) {
    if (!session.active || !casinoBoat.open) return;
    if (!casinoBoat.docked && ((t.sailing += dt) >= DOCK_TIME || staging())) casinoBoat.docked = true;
    const aboard = layout.aboard(p);
    if (t.aboard && !aboard) w.get(Visits)!.n++;
    t.aboard = aboard;
    if (t.cry.on) {
      t.cry.t += dt;
      if (moving && t.cry.t > 2.1 && t.cry.t < 8.7) t.cry.t = 8.7;
    }
    if (t.cry.on && t.cry.t >= 10.7) {
      t.cry.on = false;
      control.held = false;
    }
    waiterTurn(w, dt, t.drinkTime >= 0 || (canOrder() && distance() < 1.2), lo, 0.9);
    drinkTurn(w, dt, distance() > 2.4);
    if (!t.active) return;
    if (!close(t.active)) {
      t.seat = '';
      if (!t.hand || (t.grace += dt) >= GRACE) {
        leave();
        return;
      }
    } else {
      t.grace = 0;
      t.seat = t.active;
    }
    if (layout.level.down) {
      leave();
      return;
    }
    const hand = t.hand;
    if (!hand) return;
    t.wait = Math.max(0, t.wait - dt);
    if (!dueAt(0, t.wait)) return;
    t.wait = 0;
    if (!(hand instanceof BlackjackRound)) {
      settle();
      return;
    }
    if (hand.phase === 'deal') apply(hand.afterDeal(wallet.money));
    if (hand.phase !== 'dealer') return;
    if (!t.dealerIn) t.dealerIn = dealerDelay(hand);
    else if (advanceDealer(w, t, hand, dt)) t.hand = null;
  }
  return { enter, cut, play, act, leave, tick, champagne, cry };
}
