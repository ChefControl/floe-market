import { SAVE_KEY, deviceStore, isStale, markStale, onSaveRequest } from './deviceSave';
export { SAVE_KEY, deviceStore, isStale, replaceSave, wipeSave } from './deviceSave';
// Progress persistence on the device (cloud.ts syncs it with an account, for players who sign in). Saves are
// versioned so game updates never reset progress, and a second tab can't overwrite newer progress with an older
// copy of the game.
import { C1, repriceFish, SLED, TAKEOUT, type Counter } from './counters';
import { choice, readLook, setLook, type Choice } from './customize';
import { MODS, mods, type ModId } from './economy';
import { keepStage3 } from './flags';
import { front } from './front';
import { loadOffer, offer } from './offer';
import { filletsInProgress } from './fishing';
import { waiterPlates } from './garden';
import type { Holder } from './holder';
import { addBillValue, billValue, kindOf, newBill, newBowl, newBox, newCuredFish, newMushroom, newReadyRice, newRice, newFillet } from './items';
import { beach, level, stage } from './layout';
import { player } from './player';
import { givePresents, PRESENT, presents, redrawPresentTile } from './presents';
import { addReview, reviews, WINDOW } from './rating';
import {
  fishTray, loadPlates, platePrice, register, repriceSushi, ricePot, STARTER_RICE, sushi, sushiStock,
} from './restaurant';
import { field, fieldStack, riceInField } from './rice';
import { BOSSES, CHIP, currentFight, nextBoss, owedPractice, PRACTICE, saveFight } from './fight';
import { loadCellar } from './ring';
import { runnersLoad, runnersRice } from './runner';
import { season, SEASON_LEN, SEASONS, setSeason } from './season';
import { goBelow } from './stage';
import { pile } from './stations';
import { learntLessons, loadLessons } from './tutorial';
import { applyUnlock, redrawTile, syncRingTiles, tiles, updStars } from './unlocks';
import { wallet } from './wallet';

/** An unreadable save is copied here before starting over, so it can still be recovered by hand. */
export const BACKUP_KEY = 'floe-market-backup';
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
  const record = (typeof raw === 'object' && raw ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(HANDS.map(factor => [factor, num(record[factor])])) as Hands;
}


/** The market's upgrades, and v3's restaurant and its upgrades, for migrating old saves. */
const MARKET = ['pack', 'turret', 'roulette', 'runner', 'boots', 'sled', 'net'];
/** The market's upgrades added since then. Saves that had finished the market before get them free. (The third runner
 *  was one too, till it moved to stage 2.) */
const LATER = ['runner2'];
/** Stage 2's upgrades, and what v7 multiplied all stage 2's money by: a save from before, in the middle of stage 2,
 *  has its cash (and what it's paid toward a tile) multiplied too, so it keeps its place. */
const STAGE2 = ['paddy', 'farmer', 'seats', 'chef', 'tables', 'plot2', 'runner3', 'chef3', 'tables2', 'plot3', 'kiosk', 'porter', 'premium', 'dohyo'];
const STAGE2_RAISE = 10;
const OLD_SUSHI = ['sushi', 'seats', 'chef', 'premium'];
/** What v3's restaurant charged for a plate. */
const OLD_PLATE = 12;

/** Non-negative whole number, whatever came out of storage. */
const num = (value: unknown) => Math.max(0, Math.floor(Number(value))) || 0;

/** Brings a save from any version up to the current format. Throws if it isn't a save at all. */
export function migrate(raw: unknown): SaveData {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('not a save');
  const record = raw as Record<string, unknown>;
  const entries: unknown[] = Array.isArray(record.tiles) ? record.tiles : []; const records = entries
    .filter((entrie): entrie is Record<string, unknown> => typeof entrie === 'object' && entrie !== null); const listed = records.map(record2 => ({ id: String(record2.id), paid: num(record2.paid), done: record2.done === true, open: record2.open === true }));
  const done = (id: string) => listed.some(time => time.id === id && time.done);
  const gifts = done('sushi') && MARKET.every(done) ? LATER.filter(id => !done(id)) : [];
  const tileList = [...listed.filter(time => !gifts.includes(time.id)), ...gifts.map(id => ({ id, paid: 0, done: true, open: true }))];
  const saved = (typeof record.mods === 'object' && record.mods ? record.mods : {}) as Record<string, unknown>;
  const modLevels: Partial<Record<ModId, number>> = {};
  // test builds had the price upgrades as tiles with levels
  const tileLevel = (id: string) => num(records.find(record2 => record2.id === id)?.level);
  saved.fillets ??= tileLevel('steak'); saved.specials ??= tileLevel('menu');
  for (const mod of MODS) if (num(saved[mod.id])) modLevels[mod.id] = Math.min(num(saved[mod.id]), mod.max ?? Infinity);
  const base = {
    v: VERSION,
    savedAt: num(record.savedAt),
    reviews: (Array.isArray(record.reviews) ? record.reviews : []).map(Number).filter(radius => radius >= 1 && radius <= 5).map(Math.round).slice(-WINDOW),
    pile: num(record.pile), back: num(record.back), mods: modLevels,
    // saves from before the seasons start in winter, the way the game always looked
    season: num(record.season) % SEASONS.length, seasonT: Math.min(num(record.seasonT), SEASON_LEN - 1),
    fugu: Math.min(num(record.fugu), 2),
    // (v5's ring was the first design's, the stable and the book: it starts over as fight night's)
    level: Math.min(num(record.level), 1), hands: handsFrom(record.hands ?? { bowl: record.backBowls }), ring: num(record.v) >= 6 ? record.ring : null,
    presents: num(record.presents), presentPaid: Math.min(num(record.presentPaid), PRESENT.cost - 1),
    look: readLook(record.look) ?? undefined,
    learnt: Array.isArray(record.learnt) ? record.learnt.map(String) : null,
    matkot: num(record.matkot),
    till: record.till == null ? null : num(record.till),
  };
  if (num(record.v) >= 4) {
    const factor = num(record.v) < 7 && done('sushi') && !done('dohyo') ? STAGE2_RAISE : 1;
    return {
      ...base, money: num(record.money) * factor, best: Math.max(num(record.best), num(record.money)) * factor,
      tiles: factor === 1 ? tileList : tileList.map(time => (STAGE2.includes(time.id) && !time.done ? { ...time, paid: time.paid * factor } : time)), backRice: num(record.backRice),
      c1: num(record.c1), c1c: num(record.c1c), c2: num(record.c2), c2c: num(record.c2c),
      fish: num(record.fish), rice: num(record.rice), plates: num(record.plates), cash: num(record.cash) * factor,
      boxes: num(record.boxes), tcash: num(record.tcash) * factor, field: num(record.field),
    };
  }
  // v1–v3 were the fish market, with (v3) an optional restaurant west of the dock and its upgrades. Players who
  // had that restaurant and every market upgrade go straight to stage 2 and keep its upgrades: the old kitchen's
  // fillets and the counters' leftovers become fish for the chefs, and the cash moves to the register. Everyone
  // else stays in stage 1 and gets back what they spent on the old restaurant, its cash and its unsold plates.
  const oldSushi = (time: { id: string }) => OLD_SUSHI.includes(time.id);
  const factor2 = num(record.k), kp = num(record.kp), rc = num(record.rc);
  const empty = { backRice: 0, c1: 0, c1c: 0, c2: 0, c2c: 0, fish: 0, rice: 0, plates: 0, cash: 0, boxes: 0, tcash: 0, field: 0 };
  if (done('sushi') && MARKET.every(done)) {
    const money = num(record.money) + tileList.filter(time => oldSushi(time) && !time.done).reduce((total, time) => total + time.paid, 0);
    return {
      ...base, ...empty, money, best: money,
      tiles: tileList.filter(time => !oldSushi(time) || time.done),
      fish: factor2 + num(record.c1) + num(record.c2), rice: STARTER_RICE, plates: kp, cash: rc + num(record.c1c) + num(record.c2c),
    };
  }
  const money = num(record.money) + tileList.filter(oldSushi).reduce((total, time) => total + time.paid, 0) + rc + kp * OLD_PLATE;
  return {
    ...base, ...empty, money, best: money,
    tiles: tileList.filter(time => !oldSushi(time)),
    pile: base.pile + factor2,
    c1: num(record.c1), c1c: num(record.c1c), c2: num(record.c2), c2c: num(record.c2c),
  };
}

// ---------- one writer at a time ----------
/** The save exactly as this tab last read or wrote it. Anything else in storage means another tab saved since. */
let lastSeen: string | null = null;

/** Asks the browser not to evict our storage when space runs low. Some browsers ask the player. */
let askedPersist = false;
function requestPersistentStorage() {
  askedPersist = true;
  const storage2 = navigator.storage;
  if (storage2?.persisted && storage2.persist) storage2.persisted().then(point => point || storage2.persist()).catch(() => {});
}

// ---------- save / load ----------
const cashSum = (cash: Holder) => cash.all().reduce((total, mesh) => total + billValue(mesh), 0);
/** Fillets on an open counter, counting what its customers are holding but haven't paid for yet. */
const onCounter = (counter: Counter) => counter.enabled ? counter.stock.count2 + counter.queue.reduce((total, customer) => total + customer.hands.count2, 0) : 0;

export function save() {
  if (isStale()) return;
  if (deviceStore.read() !== lastSeen) { markStale(); return; }
  // Count everything mid-air too (flying bills and slices, fish being reeled in, workers' loads, what the chefs
  // are holding, diners' plates), so closing the page at any moment loses nothing.
  const ss = sushiStock(), carried = player.back.all();
  const kinds = (key2: string) => carried.filter(mesh => kindOf(mesh) === key2);
  // (down in the cellar, everything carried is the cellar's: raw rice and fish from its bins too)
  const hands = Object.fromEntries(HANDS.map(factor => [factor, 0])) as Hands;
  if (level.down) {
    for (const mesh of carried) {
      const kind = kindOf(mesh);
      if (kind === 'bowl') hands[mesh.userData.mush ? 'mbowl' : 'bowl']++;
      else if (kind && kind in hands) hands[kind as keyof Hands]++;
    }
  }
  const rice = level.down ? 0 : kinds('rice').length, back = level.down ? 0 : carried.length - rice;
  // In stage 2, anything still on the closed stage 1 counters belongs to the restaurant.
  const left = sushi.built ? { fillets: C1.stock.count2 + SLED.stock.count2, cash: cashSum(C1.cash) + cashSum(SLED.cash) } : { fillets: 0, cash: 0 };
  const data: SaveData = {
    v: VERSION,
    savedAt: Date.now(),
    money: wallet.money + wallet.inFlight,
    best: Math.max(wallet.best, wallet.money + wallet.inFlight),
    tiles: tiles.map(tile => ({ id: tile.id, paid: tile.paid, done: tile.done, open: tile.open })),
    mods: { ...mods },
    reviews: [...reviews],
    pile: Math.min(pile.cap, pile.count2 + filletsInProgress() + runnersLoad()),
    back,
    backRice: rice,
    c1: onCounter(C1), c1c: C1.enabled ? cashSum(C1.cash) : 0,
    c2: onCounter(SLED), c2c: SLED.enabled ? cashSum(SLED.cash) : 0,
    fish: ss.fish + left.fillets,
    rice: ss.rice,
    plates: ss.plates + waiterPlates(),
    cash: ss.cash + left.cash,
    // Boxes customers are holding but haven't paid for yet go back on the counter.
    boxes: onCounter(TAKEOUT),
    tcash: cashSum(TAKEOUT.cash),
    field: riceInField() + runnersRice(),
    season: season.i,
    seasonT: Math.floor(season.t),
    fugu: offer.answer,
    level: level.down ? 1 : 0,
    hands,
    ring: stage.n === 3 ? saveFight() : null,
    till: front.till,
    presents: presents.n,
    presentPaid: PRESENT.paid,
    look: { ...choice },
    learnt: learntLessons(),
    matkot: beach.best,
  };
  const raw = JSON.stringify(data);
  if (deviceStore.write(raw)) lastSeen = raw;
  if (!askedPersist && (tiles.some(tile => tile.paid > 0) || presents.n > 0)) requestPersistentStorage();
}

/** Rebuilds a cash stack worth `sum` in bills of `unit`, capped at 60 bills (extra value goes on the top bill). */
function fillCash(cash: Holder, unit: number, sum: number) {
  let left = sum;
  while (left > 0 && cash.items.length < 60) {
    const value = Math.min(unit, left);
    cash.put(newBill(value));
    left -= value;
  }
  if (left > 0 && cash.items.length) addBillValue(cash.items[cash.items.length - 1], left);
}

const fill = (holder: Holder, count: number, make: () => import('three').Mesh) => {
  const factor = Math.min(count, holder.cap - holder.count2);
  for (let i = 0; i < factor; i++) holder.put(make());
  return count - factor;
};

/** Restores saved progress; returns false when starting fresh. */
export function load() {
  const raw = deviceStore.read();
  lastSeen = raw;
  let saveData: SaveData | null = null;
  if (raw !== null) {
    try { saveData = migrate(JSON.parse(raw)); } catch { deviceStore.write(raw, BACKUP_KEY); }
  }
  if (!saveData) { tiles.forEach(redrawTile); return false; }
  wallet.money = saveData.money;
  wallet.best = saveData.best;
  if (saveData.look) setLook(saveData.look);
  setSeason({ index: saveData.season, time: saveData.seasonT, silent: true });
  givePresents({ count: saveData.presents, silent: true });
  PRESENT.paid = saveData.presentPaid;
  redrawPresentTile();
  saveData.reviews.forEach(addReview);
  // In the game's order, so the stage-up is in place before stage 2's upgrades.
  for (const tile of tiles) {
    const object = saveData.tiles.find(x => x.id === tile.id);
    if (!object) continue;
    tile.paid = object.paid;
    tile.open = object.open;
    if (object.done) applyUnlock({ id: tile.id, silent: true });
  }
  Object.assign(mods, saveData.mods);
  repriceFish(); repriceSushi();
  updStars({ silent: true });
  tiles.forEach(redrawTile);
  fill(player.back, saveData.back, newFillet);
  fill(player.back, saveData.backRice, newRice);
  let riceLeft = 0;
  if (sushi.built) {
    // Plates that don't fit on the belt go back to the kitchen line as fish and rice; fish it can't hold goes on
    // the pile, and rice onto the terraces' stack.
    const extraPlates = loadPlates(saveData.plates);
    fill(pile, fill(fishTray, saveData.fish + extraPlates, newFillet) + saveData.pile, newFillet);
    riceLeft = fill(ricePot, saveData.rice + extraPlates, newRice);
    fillCash(register, platePrice(), saveData.cash);
    fill(TAKEOUT.stock, saveData.boxes, () => newBox({ value: TAKEOUT.price, premium: sushi.premium }));
    fillCash(TAKEOUT.cash, TAKEOUT.price, saveData.tcash);
  } else {
    fill(pile, saveData.pile + (SLED.enabled ? 0 : saveData.c2), newFillet);
    fill(C1.stock, saveData.c1, newFillet);
    fillCash(C1.cash, C1.price, saveData.c1c);
    if (SLED.enabled) {
      fill(SLED.stock, saveData.c2, newFillet);
      fillCash(SLED.cash, SLED.price, saveData.c2c);
    } else wallet.money += saveData.c2c;
    wallet.money += saveData.tcash;
  }
  if (field.built) fill(fieldStack, saveData.field + riceLeft, newRice);
  // (a game that's met Mr. Fugu keeps stage 3 open on this device, flag or no flag: flags.ts)
  if (saveData.fugu) keepStage3();
  loadOffer(saveData.fugu);
  front.till = saveData.till ?? 0;
  if (stage.n === 3) loadRing(saveData);
  if (saveData.till === null && stage.n === 3 && !currentFight().boughtOut) tillWhatCameDown();
  // the tutorial: this player's lessons, or for a save from before it, what it has done (now it's all in place)
  loadLessons(saveData.learnt);
  beach.best = saveData.matkot ?? 0;
  return true;
}

/** A stage 3 save from before the till brought its stage 2 cash down as chips, and could buy the whole stage with
 *  them. What the cellar can have paid it stays, the prizes won so far and the next one (room for the bowls sold
 *  between fights); the rest goes into the till, to come back at the buyout. */
function tillWhatCameDown() {
  const won = (currentFight().practice ? 0 : PRACTICE.prize) + BOSSES.slice(0, currentFight().beaten).reduce((total, boss) => total + boss.prize, 0);
  const keep = (won + (nextBoss()?.prize ?? 0)) * CHIP;
  if (wallet.money <= keep) return;
  front.till = wallet.money - keep;
  wallet.money = keep;
}

/** Puts the cellar back as it was, what the player was carrying down there, and the player too, if that's where they
 *  were. */
function loadRing(saveData: SaveData) {
  loadCellar(saveData.ring);
  // (a game that's beaten no boss and never won the practice fight has it to come, one from before it too; one whose
  // tutorial learnt the gong on it won it before that was kept)
  owedPractice({ won: !!saveData.learnt?.includes('gong') });
  syncRingTiles();
  const hands2 = saveData.hands;
  const makers: [keyof Hands, () => import('three').Mesh][] = [
    ['rice', newRice], ['fish', newFillet], ['rrice', newReadyRice], ['cfish', newCuredFish], ['mush', newMushroom],
    ['bowl', () => newBowl({ mush: false })], ['mbowl', () => newBowl({ mush: true })],
  ];
  for (const [factor, make] of makers) fill(player.back, hands2[factor], make);
  if (saveData.level) goBelow();
}

/** Saves on a timer and whenever the page may be going away, and watches for other tabs taking over. */
export function startAutosave() {
  setInterval(save, 2500);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  // pagehide is the reliable "leaving" signal on iOS; beforeunload covers older desktop browsers.
  window.addEventListener('pagehide', save);
  window.addEventListener('beforeunload', save);
  window.addEventListener('storage', storageEvent => {
    if ((storageEvent.key === SAVE_KEY || storageEvent.key === null) && storageEvent.newValue !== lastSeen) markStale();
  });
  document.querySelector('#stale button')?.addEventListener('click', () => location.reload());
  // Claim the save right away: the tab opened most recently is the one the player is looking at,
  // so any older tab steps aside now rather than whenever its own timer fires.
  save();
}


onSaveRequest(save);
