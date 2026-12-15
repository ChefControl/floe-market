import { seatState, stepSeat } from './casino';
import { accessState, clubAccess } from './access';
import { BAR_REACH, QUIET_NEAR, TABLE_REACH } from './reach';
import { trait, type World, type Entity } from '../vendor/koota/index';
import { RingIncome, Stage, Wallet, payments, Tipsy } from './progress';
import { Control, Pose } from './motion';
import type { Session } from './session';
import type { fightSystem, Pile } from './fight';
import { kitchenHands } from './hands';
import { cellarPlan } from './cellarPlan';
import { lending } from './loan';
import { ROUNDS, startRound, type MontePlay, montePlay, advanceMonte } from './monte';
import { cooking, newShow, type cookState, type CookInput } from './show';

type Fight = ReturnType<typeof fightSystem>;
type Drink = 'house' | 'tonic' | 'gus';
export const Activity = trait(() => ({
  access: accessState(),
  inside: false,
  tommy: seatState(),
  coinT: -1,
  show: null as ReturnType<typeof cookState> | null,
  monte: null as MontePlay | null,
  pour: null as { kind: Drink; t: number } | null,
  scooped: { bar: 0, mama: 0 },
}));
export function dealMonte(w: World, f: Fight['F'], stake: number, limit: number, random: () => number) {
  const state = w.get(Activity)!,
    record = f.den.monte;
  if (state.monte || (record.bout === f.bout.n && record.played >= ROUNDS)) return false;
  const round = startRound(stake, w.get(Wallet)!.money, limit, random);
  if (!round) return false;
  payments(w).debit(stake);
  if (record.bout !== f.bout.n) {
    record.bout = f.bout.n;
    record.played = 0;
  }
  record.played++;
  state.monte = montePlay(round.round);
  return true;
}
export function pickMonte(w: World, place: number) {
  const state = w.get(Activity)!;
  if (state.monte?.phase !== 'pick' || !Number.isInteger(place) || place < 0 || place > 2) return false;
  const pay = state.monte.round.pick(place).pay ?? 0;
  if (pay) payments(w).addMoney(pay);
  state.monte.phase = 'reveal';
  state.monte.t = 0;
  return true;
}
export function stepMonte(w: World, dt: number, departed = false) {
  const state = w.get(Activity)!;
  if (!state.monte) return;
  if (departed || state.tommy.event === 'closed') {
    state.monte.round.pick(-1);
    state.monte = null;
    return 'away';
  }
  const phase = advanceMonte(state.monte, dt);
  if (phase === 'done') state.monte = null;
  return phase;
}
export function revenue(w: World, f: Fight) {
  const { addMoney } = payments(w),
    income = w.get(RingIncome)!,
    { collect } = lending(w, f);
  function earn(chips: number, why: 'bowls' | 'prize' | 'resto') {
    if (why === 'bowls') {
      chips -= collect(chips);
      f.F.piles.bar += chips;
      income.takings += chips;
    } else if (why === 'resto') f.F.piles.mama += chips;
    else addMoney(Math.round(chips * f.CHIP));
  }
  function upstairs(dt: number) {
    if (income.idle < 0) {
      income.idle = f.idleRate();
      income.popT = 3;
    }
    income.owed += income.idle * dt;
    if (income.owed >= 1) {
      const got = income.owed - collect(income.owed);
      addMoney(Math.round(got * f.CHIP));
      income.paid += got;
      income.owed = 0;
    }
  }
  function scoop(k: Pile, dt: number, clock: { tCash: number }, draw?: (amount: number) => void) {
    const piles = f.F.piles;
    if (piles[k] <= 0) return;
    clock.tCash -= dt;
    while (clock.tCash <= 0 && piles[k] > 0) {
      clock.tCash += 0.025;
      const take = Math.min(piles[k], Math.max(2, piles[k] / Math.min(72, Math.ceil(piles[k] / 2))));
      piles[k] = piles[k] - take < 1e-6 ? 0 : piles[k] - take;
      w.get(Activity)!.scooped[k] += take;
      addMoney(Math.round(take * f.CHIP));
      draw?.(take);
    }
    clock.tCash = Math.max(0, clock.tCash);
  }
  function resting(down: boolean, staging: boolean) {
    return !down && !staging && !f.F.rush && !f.F.called;
  }
  // Both clients advance the same ledger, including the display intervals.
  // Only the optional observer renders the amount.
  function advance(dt: number, idle: boolean, held: boolean, display?: (amount: number) => void) {
    if (idle) {
      upstairs(dt);
      f.resultCard.tick(dt);
      if ((income.popT -= dt) <= 0) {
        income.popT = 3;
        const amount = income.paid;
        income.paid = 0;
        if (amount >= 1) display?.(amount);
      }
      return;
    }
    income.idle = -1;
    income.owed = 0;
    if (held) return;
    f.step(dt);
    f.resultCard.tick(dt);
    if ((income.takingsT -= dt) <= 0) {
      income.takingsT = 1;
      const amount = income.takings;
      income.takings = 0;
      if (amount > 0) display?.(amount);
    }
  }
  return { earn, resting, advance, scoop };
}
export function activities(session: Session, player: Entity, f: Fight, staging: () => boolean) {
  const { world: w, layout } = session,
    random = session.stream('casino'),
    cash = payments(w),
    wallet = w.get(Wallet)!;
  const state = w.get(Activity)!,
    timer = player.get(Control)!,
    p = player.get(Pose)!,
    pads = cellarPlan(layout);
  const finance = revenue(w, f),
    loans = lending(w, f),
    kitchen = kitchenHands(session, player, f);
  layout.found.grow = f.F.beaten >= 1;
  layout.found.den = f.F.beaten >= 2 && f.F.den.way;
  f.on.grow = () => {
    layout.found.grow = true;
  };
  f.on.earn = finance.earn;
  f.you.now = kitchen.forecast;
  const down = () => session.active && w.get(Stage)!.n === 3 && layout.level.down && !staging();
  const free = () => down() && !timer.held && !state.show && state.coinT < 0;
  const family = () => free() && f.F.beaten >= 2 && f.F.den.way && f.F.den.door;
  const near = (q: { x: number; z: number }, r: number) => Math.hypot(q.x - p.x, q.z - p.z) < r;
  const booth = (id: 'harry' | 'tommy' | 'eddie') =>
    family() && f.F.den.met[id] && near(pads.BOOTH_PADS[id], TABLE_REACH);
  function hands(dt: number) {
    if (!layout.level.down || timer.held) return;
    timer.inReach = false;
    kitchen.hands(dt);
    if (!timer.inReach) timer.tossed = false;
    timer.tDrop = Math.max(0, timer.tDrop - dt);
    if (near(pads.CHIP_SPOT, 1.5)) finance.scoop('bar', dt, timer);
    if (near(pads.MAMA_CHIPS, 1.5)) finance.scoop('mama', dt, timer);
  }
  const access = clubAccess(session, player, f, state.access);
  const { pocket, advanceMeet } = access;
  function enterClub() {
    return free() && !f.resultCard.open && access.enterClub();
  }
  function cellar(dt: number) {
    const held = state.access.scene || state.access.meeting;
    access.meetTurn(dt, free() && !f.resultCard.open);
    access.doorTurn(dt, free() && !f.resultCard.open);
    if (held || state.access.meeting || state.access.scene) {
      finance.advance(dt, false, true);
      return;
    }
    if (state.monte) {
      stepSeat(state.tommy, booth('tommy'), true, dt, false);
      stepMonte(w, dt, !layout.level.down);
    }
    if (layout.level.down && layout.found.den && layout.inUndertow(p)) {
      if (!state.inside) loans.holdStake();
      state.inside = true;
    } else state.inside = false;
    const idle = finance.resting(layout.level.down, staging());
    finance.advance(dt, idle, false);
    if (idle) return;
    const tipsy = w.get(Tipsy)!;
    if (state.pour && (state.pour.t += dt) >= 1.6) {
      tipsy.t = state.pour.kind === 'house' ? 12 : 0;
      state.pour = null;
    }
  }
  function borrow(n: number) {
    if (!booth('harry') || !Number.isSafeInteger(n)) return false;
    const lent = loans.borrow(n);
    if (!lent) return false;
    cash.addMoney(lent * f.CHIP);
    return true;
  }
  function repay() {
    if (!booth('harry')) return false;
    const n = loans.repay(wallet.money / f.CHIP);
    if (!n) return false;
    cash.debit(n * f.CHIP);
    return true;
  }
  function fix(n: number) {
    if (
      !booth('eddie') ||
      !Number.isInteger(n) ||
      n < 1 ||
      n > 5 ||
      !f.canRing() ||
      f.fixOn() ||
      f.practiceDue()
    )
      return false;
    const fee = f.fixFee(f.nextBoss()!, n) * f.CHIP;
    if (fee > wallet.money || !f.setFix(n, random() < f.FIX.caught[n - 1])) return false;
    cash.debit(fee);
    return true;
  }
  function drink(kind: Drink) {
    if (
      !family() ||
      !(kind === 'gus' ? near(pads.BAR_STOOLS[3], QUIET_NEAR) : near(pads.DRINK_PAD, BAR_REACH)) ||
      state.pour ||
      !['tonic', 'house', 'gus'].includes(kind)
    )
      return false;
    const amount = (kind === 'house' ? 10 : kind === 'tonic' ? 2 : 5) * f.CHIP;
    if (wallet.money < amount) return false;
    cash.debit(amount);
    if (kind !== 'gus') state.pour = { kind, t: 0 };
    return true;
  }
  function deal(stake: number) {
    if (
      !booth('tommy') ||
      state.monte ||
      !Number.isSafeInteger(stake) ||
      (stake !== Math.min(wallet.money, loans.heldStake() * f.CHIP) && stake % f.CHIP !== 0)
    )
      return false;
    if (!dealMonte(w, f.F, stake, loans.heldStake() * f.CHIP, random)) return false;
    stepSeat(state.tommy, true, true, 0, false);
    return true;
  }
  function pick(place: number) {
    return booth('tommy') && pickMonte(w, place);
  }
  function gong() {
    if (!free() || !near(pads.GONG_PAD, pads.GONG_PAD.r) || !f.canRing()) return false;
    if (f.fixOn()) {
      state.coinT = 0;
      timer.held = true;
    }
    return f.ringGong();
  }
  function dismiss() {
    if (!session.active || state.coinT < 5.3) return false;
    state.coinT = -1;
    timer.held = false;
    return true;
  }
  let cook: ReturnType<typeof cooking> | null = null;
  function startShow() {
    if (!free() || !near(pads.POT_PAD, pads.POT_PAD.r) || !f.canShow()) return false;
    cook = cooking(session, f, f.F.show ?? newShow(), state);
    if (!cook.begin()) return false;
    timer.held = true;
    return true;
  }
  function stopShow() {
    if (!session.active || !state.show) return;
    cook?.leave();
    cook = null;
    timer.held = false;
  }
  function show(dt: number) {
    if (cook?.tick(dt)) stopShow();
  }
  return {
    hands,
    systems: {
      cellar,
      coinUp: () => state.coinT >= 0,
      coin: (dt: number) => {
        state.coinT += dt;
      },
      showing: () => !!state.show,
      show,
    },
    controls: {
      dismissResult: () => f.resultCard.dismiss(),
      borrow,
      repay,
      fix,
      drink,
      deal,
      pick,
      pocket,
      enterClub,
      advanceMeet,
      gong,
      dismiss,
      startShow,
      stopShow,
      cook: (intent: CookInput) => cook?.input(intent) ?? false,
      cookingPhase: () => cook?.state.phase,
    },
  };
}
