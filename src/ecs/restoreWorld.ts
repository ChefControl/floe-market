import type { Entity } from '../vendor/koota/index';
import { Cargo, type CargoKind, cargo, deposit, occupancy, room, select } from './inventory';
import { personal, repairPayment } from './personal';
import { payments, Stage, SeasonState, Till, Upgrades, Wallet, Reviews } from './progress';
import { Kitchen, CounterState } from './service';
import { backpack } from './crew';
import type { SaveData } from './snapshot';
import type { Session } from './session';
import type { Stores } from './production';
import type { fightSystem } from './fight';

interface RestoreTile {
  id: string;
  paid: number;
  done: boolean;
  open: boolean;
  cost: number;
}

interface Restoration<T> {
  appearance?(): void;
  unlock(tile: T): void;
  price(): number;
  plates(n: number, unit: number): number;
  arrival?(store: Entity, item: Entity): void;
  ring(raw: unknown): void;
  syncRing(): void;
  below(): void;
  lessons(): void;
}

// Rebuild in catalogue order. A building can add capacity needed by later
// stock, and the cellar's machine count changes the next tile price.
export function restoreWorld<T extends RestoreTile>(
  session: Session,
  player: Entity,
  s: Stores,
  fight: ReturnType<typeof fightSystem>,
  tiles: T[],
  saved: SaveData,
  hooks: Restoration<T>,
) {
  const { world: w, layout } = session;
  const pack = backpack(player);
  const owner = personal(w),
    till = w.get(Till)!,
    wallet = w.get(Wallet)!;
  const account = payments(w);
  function fill(store: Entity, n: number, kind: CargoKind, value?: number, mush = false) {
    while (n > 0 && room(store)) {
      const item = cargo(w, kind, value, mush);
      if (!deposit(w, item, store)) throw Error('Restore rejected');
      hooks.arrival?.(store, item);
      n--;
    }
    return n;
  }
  function cash(store: Entity, unit: number, n: number) {
    while (n > 0 && room(store) && occupancy(store) < 60) {
      const v = Math.min(unit, n);
      fill(store, 1, 'bill', v);
      n -= v;
    }
    if (n) select(store, 'bill')!.get(Cargo)!.value! += n;
  }

  account.restoreBalance(saved.money, saved.best);
  Object.assign(owner.look, saved.look);
  owner.gifts.n = saved.presents;
  owner.gifts.paid = saved.presentPaid;
  layout.beach.best = saved.matkot ?? 0;
  Object.assign(w.get(SeasonState)!, { i: saved.season, from: saved.season, t: saved.seasonT, k: 1 });
  hooks.appearance?.();
  w.get(Reviews)!.push(...saved.reviews);
  const byId = new Map(saved.tiles.map((t) => [t.id, t]));
  for (const tile of tiles) {
    const t = byId.get(tile.id);
    if (!t) continue;
    tile.paid = t.paid;
    tile.open = t.open;
    if (t.done) {
      hooks.unlock(tile);
      tile.done = true;
    }
  }
  Object.assign(w.get(Upgrades)!, saved.mods);
  const plate = hooks.price();
  const price = (store: Entity) => store.get(CounterState)!.price;
  fill(pack, saved.back, 'fish');
  fill(pack, saved.backRice, 'rice');
  if (w.get(Kitchen)!.built) {
    const extra = hooks.plates(saved.plates, plate);
    fill(s.pile, saved.pile + fill(s.tray, saved.fish + extra, 'fish'), 'fish');
    const rice = fill(s.pot, saved.rice + extra, 'rice');
    cash(s.register, plate, saved.cash);
    fill(s.takeout, saved.boxes, 'box', price(s.takeout));
    cash(s.boxCash, price(s.takeout), saved.tcash);
    fill(s.stack, saved.field + rice, 'rice');
  } else {
    const sled = s.sled.get(CounterState)!.enabled;
    fill(s.pile, saved.pile + (sled ? 0 : saved.c2), 'fish');
    fill(s.counter, saved.c1, 'fish');
    cash(s.walkCash, price(s.counter), saved.c1c);
    if (sled) {
      fill(s.sled, saved.c2, 'fish');
      cash(s.sledCash, price(s.sled), saved.c2c);
    } else account.restoreBalance(wallet.money + saved.c2c);
    account.restoreBalance(wallet.money + saved.tcash);
  }
  owner.offer.answer = saved.fugu as 0 | 1 | 2;
  till.till = saved.till ?? 0;
  if (w.get(Stage)!.n === 3) {
    hooks.ring(saved.ring);
    fight.owedPractice(!!saved.learnt?.includes('gong'));
    till.boughtOut = fight.F.boughtOut;
    hooks.syncRing();
    if (saved.till === null && !fight.F.boughtOut) {
      // Pre-till saves carried restaurant money down as chips.
      const won =
        (fight.F.practice ? 0 : fight.PRACTICE.prize) +
        fight.BOSSES.slice(0, fight.F.beaten).reduce((sum, boss) => sum + boss.prize, 0);
      const keep = (won + (fight.nextBoss()?.prize ?? 0)) * fight.CHIP;
      if (wallet.money > keep) {
        till.till = wallet.money - keep;
        account.restoreBalance(keep);
      }
    }
    for (const key of ['rice', 'fish', 'rrice', 'cfish', 'mush', 'bowl', 'mbowl'] as const)
      fill(pack, saved.hands[key], key === 'mbowl' ? 'bowl' : key, undefined, key === 'mbowl');
    if (saved.level) hooks.below();
  }
  tiles.forEach(repairPayment);
  hooks.lessons();
}
