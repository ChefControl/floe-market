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
import { scoring } from './show';

type Fight = ReturnType<typeof fightSystem>;
type Drink = 'house' | 'tonic' | 'gus';
export const Activity = trait(() => ({
  meeting: null as 'harry' | 'tommy' | 'eddie' | null,
  lines: 0,
  after: 0,
  inside: false,
  evening: 0,
  card: 0,
  scene: null as 'door' | 'book' | 'pocket' | null,
  elapsed: 0,
  away: 0,
  coinT: -1,
  show: false,
  monte: null as MontePlay | null,
  pour: null as { kind: Drink; t: number } | null,
  scooped: { bar: 0, mama: 0 },
}));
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
  return { earn, upstairs, scoop };
}
export function activities(session: Session, player: Entity, f: Fight, staging: () => boolean) {
  const { world: w, layout, random } = session,
    cash = payments(w),
    wallet = w.get(Wallet)!,
    income = w.get(RingIncome)!;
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
  f.on.rushEnd = () => {
    state.card = 10;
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
  function advanceMeet() {
    if (!session.active || !state.meeting || state.elapsed < 0.8) return false;
    // One command acknowledges a whole line. Every booth has five lines.
    if (++state.lines === 5) {
      f.F.den.met[state.meeting] = true;
      state.meeting = null;
      timer.held = false;
    }
    return true;
  }
  function cellar(dt: number) {
    // Saves predating the doorman already have the route but no first-entry flag.
    if (down() && !state.scene && f.F.den.way && !f.F.den.door) {
      const door = pads.CLUB_DOOR;
      if (state.evening <= 0 && near({ x: door.x, z: (door.z0 + door.z1) / 2 }, 1.5)) {
        if (p.x > door.x) state.evening = 0.9;
        else f.F.den.door = true;
      }
      if (state.evening > 0 && (state.evening -= dt) <= 0) f.F.den.door = true;
    }
    if (family() && state.card <= 0) {
      for (const id of ['harry', 'tommy', 'eddie'] as const) {
        const pad = pads.BOOTH_PADS[id];
        if (!f.F.den.met[id] && near(pad, pad.r)) {
          state.meeting = id;
          state.lines = state.elapsed = 0;
          timer.held = true;
          break;
        }
      }
    }
    if (state.meeting) {
      state.elapsed += dt;
      return;
    }

    state.card = Math.max(0, state.card - dt);
    if (state.scene) {
      state.elapsed += dt;
      if (state.scene === 'door') {
        if(state.elapsed>=.4)layout.gates.torn=true;
        const door = pads.CLUB_DOOR;
        if (state.elapsed >= 0.8) {
          p.x = door.x + 0.95;
          p.z = (door.z0 + door.z1) / 2;
        }
        if (state.elapsed >= 6.7) {
          layout.found.den = true;
          f.F.den.way = f.F.den.door = true;
        }
        if (state.elapsed >= 9.3) {
          state.scene = null;
          timer.held = false;
        }
      } else if (state.scene === 'pocket' && state.elapsed >= 0.35) {
        state.scene = null;
        timer.held = false;
        f.F.den.book = true;
      }
      return;
    }
    if (state.monte && advanceMonte(state.monte, dt) === 'done') state.monte = null;
    if (state.monte && !booth('tommy')) {
      if (!layout.level.down || (state.away += dt) >= 10) state.monte = null;
    } else state.away = 0;
    if (layout.level.down && layout.found.den && layout.inUndertow(p)) {
      if (!state.inside) loans.holdStake();
      state.inside = true;
    } else state.inside = false;
    if (!layout.level.down && !staging() && !f.F.rush && !f.F.called) {
      finance.upstairs(dt);
      return;
    }
    income.idle = -1;
    income.owed = 0;
    f.step(dt);
    if ((income.takingsT -= dt) <= 0) {
      income.takingsT = 1;
      income.takings = 0;
    }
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
    const record = f.F.den.monte;
    if (record.bout === f.F.bout.n && record.played >= ROUNDS) return false;
    const round = startRound(stake, wallet.money, loans.heldStake() * f.CHIP, random);
    if (!round) return false;
    cash.debit(stake);
    if (record.bout !== f.F.bout.n) {
      record.bout = f.F.bout.n;
      record.played = 0;
    }
    record.played++;
    state.monte = montePlay(round.round);
    state.away = 0;
    return true;
  }
  function pick(place: number) {
    if (!booth('tommy') || state.monte?.phase !== 'pick' || !Number.isInteger(place) || place < 0 || place > 2)
      return false;
    const pay = state.monte.round.pick(place).pay ?? 0;
    if (pay) cash.addMoney(pay);
    state.monte.phase = 'reveal';
    state.monte.t = 0;
    return true;
  }
  function enterClub() {
    if (!free() || f.F.beaten < 2 || f.F.rush || f.F.called || state.card > 0 || f.F.den.way) return false;
    const q = layout.OFFICE_ROOM;
    if (!f.F.den.book) {
      if (!near({ x: (q.x0 + q.x1) / 2, z: -7.9 + 2.35 }, 0.8)) return false;
      state.scene = 'book';
    } else {
      const door = pads.CLUB_DOOR;
      if (!near({ x: pads.STALL.x1 + 0.25, z: (door.z0 + door.z1) / 2 }, 0.7)) return false;
      state.scene = 'door';
    }
    state.elapsed = 0;
    timer.held = true;
    return true;
  }
  function pocket() {
    if (!session.active || state.scene !== 'book' || state.elapsed < 0.8) return false;
    state.scene = 'pocket';
    state.elapsed = 0;
    return true;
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
  function startShow() {
    if (!free() || !near(pads.POT_PAD, pads.POT_PAD.r) || !f.canShow()) return false;
    f.F.show ??= { step: 0, got: [Array(5).fill(-1), [], [], []], lines: [] };
    state.show = true;
    state.after = 0;
    timer.held = true;
    return true;
  }
  function stopShow() {
    if (session.active && state.show) {
      state.show = false;
      timer.held = false;
    }
  }
  function submitStep(index: number, results: number[]) {
    if (!session.active || !state.show) return false;
    const run = f.F.show;
    if (
      !run ||
      run.step !== index ||
      !Number.isInteger(index) ||
      index < 0 ||
      index > 3 ||
      !results.length ||
      results.length > 16 ||
      results.some((x) => !Number.isFinite(x) || x < 0 || x > (index === 3 ? 5.7 : 1))
    )
      return false;
    if (
      (index === 0 && results.length !== 5) ||
      (index === 1 && results.length !== (layout.found.grow ? 6 : 5)) ||
      (index === 2 && results.length !== 3) ||
      (index === 3 && (results.length !== 2 || results[0] < 5.6 || results[1] > 5.1))
    )
      return false;
    const prev = run.got[index];
    if (prev.some((x, i) => x >= 0 && (index === 3 ? results[i] < x : results[i] !== x))) return false;
    run.got[index] = results.slice();
    run.step++;
    return true;
  }
  function show(dt: number) {
    const run = f.F.show;
    if (run?.step === 4 && (state.after += dt) > 0.9) {
      const total = scoring().reduce((n, score, i) => n + score(run.got[i]), 0);
      f.showResult(total);
      stopShow();
    }
  }
  return {
    hands,
    systems: {
      cellar,
      coinUp: () => state.coinT >= 0,
      coin: (dt: number) => {
        state.coinT += dt;
      },
      showing: () => state.show,
      show,
    },
    controls: {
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
      submitStep,
    },
  };
}
