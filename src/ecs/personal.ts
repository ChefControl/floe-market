import { trait, type World } from '../vendor/koota/index';
import { DEFAULT } from './look';
export type Lesson =
  | 'fish'
  | 'pick'
  | 'sell'
  | 'cash'
  | 'buy'
  | 'shop'
  | 'harpoon'
  | 'stars'
  | 'arrive'
  | 'bins'
  | 'prep'
  | 'pot'
  | 'bowls'
  | 'fed'
  | 'cook'
  | 'gong'
  | 'bench'
  | 'chips'
  | 'power'
  | 'grow'
  | 'scoop'
  | 'mamaChips';
// ('power' was a tip for later, before the fans card said it: kept, so a save's copy of it isn't dropped)
export const LESSONS: Lesson[] = [
  'fish',
  'pick',
  'sell',
  'cash',
  'buy',
  'shop',
  'harpoon',
  'stars',
  'arrive',
  'bins',
  'prep',
  'pot',
  'bowls',
  'fed',
  'cook',
  'gong',
  'bench',
  'chips',
  'power',
  'grow',
  'scoop',
  'mamaChips',
];

export const Unlock = trait(() => ({ key: '', cost: 0, paid: 0, done: false, open: false }));
export const Personal = trait(() => ({
  look: { ...DEFAULT },
  learnt: new Set<Lesson>(),
  gifts: { n: 0, paid: 0, cost: GIFT_COST, timer: 0 },
  transition: { t: 0, duration: 0, cross: false },
  encounter: {
    elapsed: 0,
    exit: 0,
    peek: false,
    talkAt: 0,
    asking: false,
    waiting: false,
    armed: true,
    standT: 0,
    knockT: 0,
  },
  rally: { state: 'idle' as 'idle' | 'serve' | 'toYou' | 'toHim' | 'missed', n: 0, T: 1.15, t: 0, over: 0 },
  house: { crying: false },
  offer: { answer: 0 as 0 | 1 | 2 },
  ladder: { hop: null as { t: number; down: boolean; moved: boolean } | null, linger: 0, armed: true },
}));
export const personal = (w: World) => w.get(Personal)!;
export const GIFT_COST = 100;
export const SEASON_LEN = 300;
export const STARTER_RICE = 6;
export const WINDOW = 20;

import { Wallet, payments } from './progress';
export function charge(
  w: World,
  t: { cost: number; paid: number; done?: boolean },
  amount: number,
  complete: () => void,
  observed?: () => void,
) {
  if (
    t.done ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    !Number.isSafeInteger(t.paid) ||
    t.paid < 0 ||
    !Number.isSafeInteger(t.cost) ||
    amount > t.cost - t.paid
  )
    throw Error('Invalid installment');
  const wallet = w.get(Wallet)!,
    prior = wallet.money,
    paid = t.paid,
    done = t.done;
  payments(w).debit(amount);
  t.paid += amount;
  try {
    if (t.paid === t.cost) {
      complete();
      if (done !== undefined && t.paid === t.cost) t.done = true;
    }
  } catch (error) {
    // Some adapters finish the unlock before publishing their notifications.
    // Once committed, an observer failure must not refund an active upgrade.
    if (t.done && !done) throw error;
    wallet.money = prior;
    t.paid = paid;
    if (done !== undefined) t.done = done;
    throw error;
  }
  observed?.();
}

export const hitWindow = (T: number) => 0.12 + ((0.28 - 0.12) * (T - 0.5)) / (1.15 - 0.5);
export function returnBall(w: World) {
  const r = personal(w).rally;
  if (r.state !== 'toYou' || r.T - r.t > hitWindow(r.T) || r.T - r.t < -0.07) return false;
  r.n++;
  r.T = Math.max(0.5, r.T * 0.94);
  return true;
}

export function ladderTurn(
  w: World,
  dt: number,
  on: boolean,
  down: boolean,
  eligible: boolean,
  begin: () => void,
  across: (down: boolean) => void,
  end: () => void,
) {
  const state = personal(w).ladder;
  if (state.hop) {
    const h = state.hop;
    h.t += dt;
    if (h.t >= 0.35 && !h.moved) {
      h.moved = true;
      across(h.down);
    }
    if (h.t >= 0.6) {
      state.hop = null;
      state.armed = false;
      end();
    }
  } else if (eligible) {
    if (!on) {
      state.armed = true;
      state.linger = 0;
    } else if (state.armed && (state.linger += dt) >= 0.4) {
      state.linger = 0;
      state.hop = { t: 0, down: !down, moved: false };
      begin();
    }
  }
}

import type { Fight } from './fight';
import { MODS, type ModId } from './economy';
export function inferLessons(
  saved: string[] | null,
  learnt: Set<Lesson>,
  stage: number,
  tiles: { tile: { key: string; paid: number; open: boolean; done: boolean }; def: { stars?: number } }[],
  mods: Record<ModId, number>,
  f: Fight,
) {
  function learn(...ids: Lesson[]) {
    for (const id of ids) learnt.add(id);
  }
  if (!saved) {
    const upgraded = stage > 1 || MODS.some((m) => mods[m.id] > 0);
    const played = upgraded || tiles.some((t) => t.tile.paid > 0);
    if (played) learn('fish', 'pick', 'sell', 'cash', 'buy');
    if (upgraded) learn('shop');
    if (played || tiles.some((t) => t.tile.key === 'turret' && t.tile.done)) learn('harpoon');
    if (stage > 1 || tiles.some((t) => t.def.stars && (t.tile.done || t.tile.open))) learn('stars');
  }
  const cellar = LESSONS.slice(LESSONS.indexOf('arrive')).filter((id) => id !== 'power');
  const older = !saved || !cellar.some((id) => saved.includes(id));
  const built = f.lines.rice.n > 1 || f.lines.fish.n > 1 || Object.values(f.hires).some(Boolean);
  const served =
    built || f.beaten > 0 || f.earned.length > 0 || f.pot.length + f.counter.length + f.stall.length > 0;
  if (served && (older || (!learnt.has('arrive') && !learnt.has('fed')))) learn('arrive', 'fed');
  if (!older) return;
  if (served) learn('bins', 'prep', 'pot', 'bowls', 'chips');
  if (f.bonus.t > 0 || f.show) learn('cook');
  if (f.beaten > 0) learn('gong');
  if (built || f.tier > 0 || MODS.some((m) => m.stage === 3 && mods[m.id] > 0)) learn('bench');
  if (f.beaten > 1 || f.hires.picker) learn('grow');
}

export function repairPayment(t: { paid: number; cost: number; done: boolean }) {
  if (!t.done && t.paid >= t.cost) t.paid = Math.max(0, t.cost - 1);
}

export const OFFER = { stand: 0.75, begin: 1.2, peek: 1, night: 4.2, talk: 8.4, accept: 2.2, decline: 1.2 };
