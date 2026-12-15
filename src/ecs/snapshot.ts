import type { Entity } from '../vendor/koota/index';
import { MODS, type ModId } from './economy';
import { readLook, type Choice } from './look';
import { GIFT_COST, WINDOW, SEASON_LEN, STARTER_RICE, Unlock, LESSONS, personal } from './personal';
import { Cellar, fightSnapshot } from './cellar';
import { Chopping, Waiting, Kitchen, CounterState, Lineup, kitchenStock } from './service';
import { Stage, SeasonState, Till, Wallet, Upgrades, Reviews } from './progress';
import { Runner, backpack } from './crew';
import { RicePorter } from './farm';
import { contents, occupancy, Stack, Cargo, cashValue, StockCapacity } from './inventory';
import type { Session } from './session';
import type { Stores } from './production';
const VERSION = 7;

export interface SaveData {
  v: number;
  /** When it was written (ms since epoch). */
  savedAt: number;
  money: number;
  /** The most cash this game has held at once. */
  best: number;
  /** Upgrades: paid in so far, bought, and whether the star requirement was met. */
  tiles: { id: string; paid: number; done: boolean; open: boolean }[];
  /** Levels bought of the repeatable upgrades (price, marketing, crew), by id. */
  mods: Partial<Record<ModId, number>>;
  /** Latest customer reviews (1–5★), oldest first. */
  reviews: number[];
  /** Fish slices (fillets) on the pile and in the player's arms, and bags of rice in the player's arms. */
  pile: number;
  back: number;
  backRice: number;
  /** Stage 1: fillets on the walk-up counter and the sled window, and their uncollected cash. */
  c1: number;
  c1c: number;
  c2: number;
  c2c: number;
  /** Stage 2: fish slices and bags of rice waiting on the kitchen line. */
  fish: number;
  rice: number;
  /** Sushi plates made and not yet eaten. */
  plates: number;
  /** Uncollected cash at the register (including diners' unpaid bills). */
  cash: number;
  /** Boxes at the takeout kiosk, and its uncollected cash. */
  boxes: number;
  tcash: number;
  /** Bags of rice harvested and not yet in the rice pot. */
  field: number;
  /** The season (0 winter, 1 spring, 2 summer, 3 autumn), and how many seconds into it. */
  season: number;
  seasonT: number;
  /** Presents left at her door, and what's been paid toward the next one. */
  presents: number;
  presentPaid: number;
  /** Mr. Fugu's offer: 0 not met yet, 1 turned down for now, 2 in. */
  fugu: number;
  /** Stage 3: down in the cellar (1) or up in the world (0), what the player's carrying down there, by kind (raw and
   *  ready rice and fish, mushrooms, bowls and mushroom bowls), and the cellar itself (fight.ts's, read back by its
   *  fightFrom: anything that doesn't read back starts it fresh). */
  level: number;
  hands: Hands;
  ring: unknown;
  /** Stage 3: the cash from upstairs waiting in the restaurant's till until the buyout (front.ts); null in a save from
   *  before it, which brought that cash down into the cellar as chips. */
  till: number | null;
  /** How the player looks (customize.ts). Older saves have none, and keep the device's. */
  look?: Choice;
  /** What the tutorial has shown this player (tutorial.ts), so it isn't shown again on another device; null in a save
   *  from before the tutorial, whose lessons are counted from what it has done. */
  learnt: string[] | null;
  /** The best paddle rally on the beach (beach.ts), saved as `matkot`; none in a save from before it. */
  matkot?: number;
}
export type Hands = Record<'rice' | 'fish' | 'rrice' | 'cfish' | 'mush' | 'bowl' | 'mbowl', number>;
const HANDS: (keyof Hands)[] = ['rice', 'fish', 'rrice', 'cfish', 'mush', 'bowl', 'mbowl'];
/** What the player carries down in the cellar, whatever came out of storage. */
function handsFrom(raw: unknown): Hands {
  const h = (typeof raw === 'object' && raw ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(HANDS.map((k) => [k, num(h[k])])) as Hands;
}

/** The market's upgrades, and v3's restaurant and its upgrades, for migrating old saves. */
const MARKET = ['pack', 'turret', 'roulette', 'runner', 'boots', 'sled', 'net'];
/** The market's upgrades added since then. Saves that had finished the market before get them free. (The third runner
 *  was one too, till it moved to stage 2.) */
const LATER = ['runner2'];
/** Stage 2's upgrades, and what v7 multiplied all stage 2's money by: a save from before, in the middle of stage 2,
 *  has its cash (and what it's paid toward a tile) multiplied too, so it keeps its place. */
const STAGE2 = [
  'paddy',
  'farmer',
  'seats',
  'chef',
  'tables',
  'plot2',
  'runner3',
  'chef3',
  'tables2',
  'plot3',
  'kiosk',
  'porter',
  'premium',
  'dohyo',
];
const STAGE2_RAISE = 10;
const OLD_SUSHI = ['sushi', 'seats', 'chef', 'premium'];
/** What v3's restaurant charged for a plate. */
const OLD_PLATE = 12;

/** Non-negative whole number, whatever came out of storage. */
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);

/** Brings a save from any version up to the current format. Throws if it isn't a save at all. */
export function migrate(raw: unknown): SaveData {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('not a save');
  const s = raw as Record<string, unknown>;
  const listed = (Array.isArray(s.tiles) ? s.tiles : [])
    .filter((t): t is Record<string, unknown> => typeof t === 'object' && t !== null)
    .map((t) => ({ id: String(t.id), paid: num(t.paid), done: t.done === true, open: t.open === true }));
  const done = (id: string) => listed.some((t) => t.id === id && t.done);
  const gifts = done('sushi') && MARKET.every(done) ? LATER.filter((id) => !done(id)) : [];
  const tileList = [
    ...listed.filter((t) => !gifts.includes(t.id)),
    ...gifts.map((id) => ({ id, paid: 0, done: true, open: true })),
  ];
  const saved = { ...(typeof s.mods === 'object' && s.mods ? s.mods : {}) } as Record<string, unknown>;
  const modLevels: Partial<Record<ModId, number>> = {};
  // test builds had the price upgrades as tiles with levels
  const tileLevel = (id: string) =>
    num((Array.isArray(s.tiles) ? s.tiles : []).find((t: { id?: unknown }) => t?.id === id)?.level);
  saved.fillets ??= tileLevel('steak');
  saved.specials ??= tileLevel('menu');
  for (const m of MODS) if (num(saved[m.id])) modLevels[m.id] = Math.min(num(saved[m.id]), m.max ?? Infinity);
  const base = {
    v: VERSION,
    savedAt: num(s.savedAt),
    reviews: (Array.isArray(s.reviews) ? s.reviews : [])
      .map(Number)
      .filter((r) => r >= 1 && r <= 5)
      .map(Math.round)
      .slice(-WINDOW),
    pile: num(s.pile),
    back: num(s.back),
    mods: modLevels,
    // saves from before the seasons start in winter, the way the game always looked
    season: num(s.season) % 4,
    seasonT: Math.min(num(s.seasonT), SEASON_LEN - 1),
    fugu: Math.min(num(s.fugu), 2),
    // (v5's ring was the first design's, the stable and the book: it starts over as fight night's)
    level: Math.min(num(s.level), 1),
    hands: handsFrom(s.hands ?? { bowl: s.backBowls }),
    ring: num(s.v) >= 6 ? s.ring : null,
    presents: num(s.presents),
    presentPaid: Math.min(num(s.presentPaid), GIFT_COST - 1),
    look: readLook(s.look) ?? undefined,
    learnt: Array.isArray(s.learnt) ? s.learnt.map(String) : null,
    matkot: num(s.matkot),
    till: s.till == null ? null : num(s.till),
  };
  if (num(s.v) >= 4) {
    const k = num(s.v) < 7 && done('sushi') && !done('dohyo') ? STAGE2_RAISE : 1;
    return {
      ...base,
      money: num(s.money) * k,
      best: Math.max(num(s.best), num(s.money)) * k,
      tiles:
        k === 1
          ? tileList
          : tileList.map((t) => (STAGE2.includes(t.id) && !t.done ? { ...t, paid: t.paid * k } : t)),
      backRice: num(s.backRice),
      c1: num(s.c1),
      c1c: num(s.c1c),
      c2: num(s.c2),
      c2c: num(s.c2c),
      fish: num(s.fish),
      rice: num(s.rice),
      plates: num(s.plates),
      cash: num(s.cash) * k,
      boxes: num(s.boxes),
      tcash: num(s.tcash) * k,
      field: num(s.field),
    };
  }
  // v1–v3 were the fish market, with (v3) an optional restaurant west of the dock and its upgrades. Players who
  // had that restaurant and every market upgrade go straight to stage 2 and keep its upgrades: the old kitchen's
  // fillets and the counters' leftovers become fish for the chefs, and the cash moves to the register. Everyone
  // else stays in stage 1 and gets back what they spent on the old restaurant, its cash and its unsold plates.
  const oldSushi = (t: { id: string }) => OLD_SUSHI.includes(t.id);
  const k = num(s.k),
    kp = num(s.kp),
    rc = num(s.rc);
  const empty = {
    backRice: 0,
    c1: 0,
    c1c: 0,
    c2: 0,
    c2c: 0,
    fish: 0,
    rice: 0,
    plates: 0,
    cash: 0,
    boxes: 0,
    tcash: 0,
    field: 0,
  };
  if (done('sushi') && MARKET.every(done)) {
    const money = num(s.money) + tileList.filter((t) => oldSushi(t) && !t.done).reduce((a, t) => a + t.paid, 0);
    return {
      ...base,
      ...empty,
      money,
      best: money,
      tiles: tileList.filter((t) => !oldSushi(t) || t.done),
      fish: k + num(s.c1) + num(s.c2),
      rice: STARTER_RICE,
      plates: kp,
      cash: rc + num(s.c1c) + num(s.c2c),
    };
  }
  const money = num(s.money) + tileList.filter(oldSushi).reduce((a, t) => a + t.paid, 0) + rc + kp * OLD_PLATE;
  return {
    ...base,
    ...empty,
    money,
    best: money,
    tiles: tileList.filter((t) => !oldSushi(t)),
    pile: base.pile + k,
    c1: num(s.c1),
    c1c: num(s.c1c),
    c2: num(s.c2),
    c2c: num(s.c2c),
  };
}

export function snapshot(session: Session, player: Entity, s: Stores, savedAt: number): SaveData {
  const {
    world: w,
    layout: { level, beach },
  } = session;
  if (
    !session.active ||
    !w.has(player) ||
    !Number.isFinite(savedAt) ||
    savedAt < 0 ||
    Object.values(s).some((e) => !w.has(e) || !e.has(Stack))
  )
    throw Error('Invalid snapshot source');
  const stage = w.get(Stage)!,
    sushi = w.get(Kitchen)!,
    season = w.get(SeasonState)!,
    wallet = w.get(Wallet)!;
  const mods = w.get(Upgrades)!,
    front = w.get(Till)!,
    reviews = w.get(Reviews)!,
    owner = personal(w);
  const tiles = w.query(Unlock).map((e) => e.get(Unlock)!);
  const enabled = (e: Entity) => e.get(CounterState)!.enabled;
  const onCounter = (e: Entity) =>
    enabled(e) ? occupancy(e) + e.get(Lineup)!.customers.reduce((n, c) => n + occupancy(backpack(c)), 0) : 0;
  const load = (tag: typeof Waiting | typeof RicePorter) =>
    w.query(tag).reduce((n, e) => n + occupancy(backpack(e)), 0);
  // Preserve the frozen V7 landed-only runner pickup projection.
  const runnerLoad = (kind: string) =>
    w.query(Runner).reduce(
      (n, e) =>
        n +
        backpack(e)
          .get(Stack)!
          .landed.filter((i) => i.get(Cargo)!.kind === kind).length,
      0,
    );
  const ss = kitchenStock(w, s.tray, s.pot, s.pass, s.register),
    carried = contents(backpack(player));
  const kinds = (k: string) => carried.filter((m) => m.kind === k);
  // (down in the cellar, everything carried is the cellar's: raw rice and fish from its bins too)
  const hands = Object.fromEntries(HANDS.map((k) => [k, 0])) as Hands;
  if (level.down) {
    for (const m of carried) {
      const k = m.kind as keyof Hands;
      if (k === 'bowl') hands[m.mush ? 'mbowl' : 'bowl']++;
      else if (k && k in hands) hands[k as keyof Hands]++;
    }
  }
  const rice = level.down ? 0 : kinds('rice').length,
    back = level.down ? 0 : carried.length - rice;
  // In stage 2, anything still on the closed stage 1 counters belongs to the restaurant.
  const left = sushi.built
    ? { fillets: occupancy(s.counter) + occupancy(s.sled), cash: cashValue(s.walkCash) + cashValue(s.sledCash) }
    : { fillets: 0, cash: 0 };
  return {
    v: VERSION,
    savedAt: savedAt,
    money: wallet.money + wallet.inFlight,
    best: Math.max(wallet.best, wallet.money + wallet.inFlight),
    tiles: tiles.map((t) => ({ id: t.key, paid: t.paid, done: t.done, open: t.open })),
    mods: { ...mods },
    reviews: [...reviews],
    pile: Math.min(
      s.pile.get(StockCapacity)!.limit,
      occupancy(s.pile) + w.get(Chopping)!.incoming * 3 + runnerLoad('fish'),
    ),
    back,
    backRice: rice,
    c1: onCounter(s.counter),
    c1c: enabled(s.counter) ? cashValue(s.walkCash) : 0,
    c2: onCounter(s.sled),
    c2c: enabled(s.sled) ? cashValue(s.sledCash) : 0,
    fish: ss.fish + left.fillets,
    rice: ss.rice,
    plates: ss.plates + load(Waiting),
    cash: ss.cash + left.cash,
    // Boxes customers are holding but haven't paid for yet go back on the counter.
    boxes: onCounter(s.takeout),
    tcash: cashValue(s.boxCash),
    field: occupancy(s.stack) + load(RicePorter) + runnerLoad('rice'),
    season: season.i,
    seasonT: Math.floor(season.t),
    fugu: owner.offer.answer,
    level: level.down ? 1 : 0,
    hands,
    ring: stage.n === 3 ? fightSnapshot(w.get(Cellar)!.fight) : null,
    till: front.till,
    presents: owner.gifts.n,
    presentPaid: owner.gifts.paid,
    look: { ...owner.look },
    learnt: LESSONS.filter((id) => owner.learnt.has(id)),
    matkot: beach.best,
  };
}
