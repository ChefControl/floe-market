import {repairPayment} from './ecs/personal';
import {migrate,snapshot,type SaveData,type Hands} from './ecs/snapshot';
export {migrate,type SaveData,type Hands};
import { Cargo, select } from './ecs/inventory';
import { gameSession } from './ecs/session';
// Progress persistence on the device (cloud.ts syncs it with an account, for players who sign in). Saves are
// versioned so game updates never reset progress, and a second tab can't overwrite newer progress with an older
// copy of the game.
import { C1, repriceFish, SLED, TAKEOUT } from './counters';
import { setLook } from './customize';
import { mods } from './economy';
import { keepStage3 } from './flags';
import { front } from './front';
import { loadOffer } from './offer';


import type { Holder } from './holder';
import { newBill, newBowl, newBox, newCuredFish, newMushroom, newReadyRice, newRice, newFillet } from './items';
import { beach, stage } from './layout';
import { player } from './player';
import { givePresents, PRESENT, presents, redrawPresentTile } from './presents';
import { addReview } from './rating';
import {
  fishTray, loadPlates, platePrice, register, repriceSushi, ricePot, servingPass, sushi,
} from './restaurant';
import { field, fieldStack } from './rice';
import { BOSSES, CHIP, F, nextBoss, owedPractice, PRACTICE } from './fight';
import { loadCellar } from './ring';

import { setSeason } from './season';
import { goBelow } from './stage';
import { pile } from './stations';
import { loadLessons } from './tutorial';
import { applyUnlock, redrawTile, syncRingTiles, tiles, updStars } from './unlocks';
import { restoreBalance, wallet } from './wallet';

/** Storage key. The name is historical; the format version lives in the data (`v`). */
export const SAVE_KEY = 'floe-market-v1';
/** An unreadable save is copied here before starting over, so it can still be recovered by hand. */
export const BACKUP_KEY = 'floe-market-backup';
/** The one place that touches device storage. */
export const deviceStore = {
  read(key = SAVE_KEY) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  write(data: string, key = SAVE_KEY) {
    try { localStorage.setItem(key, data); return true; } catch { return false; }
  },
  remove(key = SAVE_KEY) {
    try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
  },
};

// ---------- one writer at a time ----------
/** The save exactly as this tab last read or wrote it. Anything else in storage means another tab saved since. */
let lastSeen: string | null = null;
let stale = false;
export const isStale = () => stale;

/** Another tab owns the save now: stop writing and offer to continue here (which reloads the latest save). */
function markStale() {
  if (stale) return;
  stale = true;
  document.getElementById('stale')?.removeAttribute('hidden');
  document.querySelector<HTMLElement>('#stale button')?.focus(); // it's a dialog: keyboards and screen readers go there
}

/** Asks the browser not to evict our storage when space runs low. Some browsers ask the player. */
let askedPersist = false;
function requestPersistentStorage() {
  askedPersist = true;
  const s = navigator.storage;
  if (s?.persisted && s.persist) s.persisted().then(p => p || s.persist()).catch(() => {});
}

// ---------- save / load ----------
export function save() {
  if (stale) return;
  if (deviceStore.read() !== lastSeen) { markStale(); return; }
  const data=snapshot(gameSession(),player.entity!,{
    pile:pile.entity,stack:fieldStack.entity,pot:ricePot.entity,tray:fishTray.entity,
    counter:C1.stock.entity,sled:SLED.stock.entity,takeout:TAKEOUT.stock.entity,
    walkCash:C1.cash.entity,sledCash:SLED.cash.entity,boxCash:TAKEOUT.cash.entity,
    register:register.entity,pass:servingPass.entity,
  },Date.now());
  const raw = JSON.stringify(data);
  if (deviceStore.write(raw)) lastSeen = raw;
  if (!askedPersist && (tiles.some(t => t.paid > 0) || presents.n > 0)) requestPersistentStorage();
}

/** Rebuilds a cash stack worth `sum` in bills of `unit`, capped at 60 bills (extra value goes on the top bill). */
function fillCash(cash: Holder, unit: number, sum: number) {
  let left = sum;
  while (left > 0 && cash.landed < 60) {
    const v = Math.min(unit, left);
    cash.put(newBill(v));
    left -= v;
  }
  const top = select(cash.entity,'bill');
  if (left > 0 && top !== undefined) {
    const bill = top.get(Cargo)!;
    bill.value = bill.value! + left;
  }
}

const fill = (h: Holder, n: number, make: () => import('three').Mesh) => {
  const k = Math.min(n, h.cap - h.n);
  for (let i = 0; i < k; i++) h.put(make());
  return n - k;
};

/** Restores saved progress; returns false when starting fresh. */
export function load() {
  const raw = deviceStore.read();
  lastSeen = raw;
  let s: SaveData | null = null;
  if (raw !== null) {
    try { s = migrate(JSON.parse(raw)); } catch { deviceStore.write(raw, BACKUP_KEY); }
  }
  if (!s) { tiles.forEach(redrawTile); return false; }
  restoreBalance(s.money, s.best);
  if (s.look) setLook(s.look);
  setSeason(s.season, s.seasonT, true);
  givePresents(s.presents, true);
  PRESENT.paid = s.presentPaid;
  redrawPresentTile();
  s.reviews.forEach(addReview);
  // In the game's order, so the stage-up is in place before stage 2's upgrades.
  for (const t of tiles) {
    const o = s.tiles.find(x => x.id === t.id);
    if (!o) continue;
    t.paid = o.paid;
    t.open = o.open;
    if (o.done) applyUnlock(t.id, true);
  }
  Object.assign(mods, s.mods);
  repriceFish(); repriceSushi();
  updStars(true);
  tiles.forEach(redrawTile);
  fill(player.back, s.back, newFillet);
  fill(player.back, s.backRice, newRice);
  let riceLeft = 0;
  if (sushi.built) {
    // Plates that don't fit on the belt go back to the kitchen line as fish and rice; fish it can't hold goes on
    // the pile, and rice onto the terraces' stack.
    const extraPlates = loadPlates(s.plates);
    fill(pile, fill(fishTray, s.fish + extraPlates, newFillet) + s.pile, newFillet);
    riceLeft = fill(ricePot, s.rice + extraPlates, newRice);
    fillCash(register, platePrice(), s.cash);
    fill(TAKEOUT.stock, s.boxes, () => newBox(TAKEOUT.price, sushi.premium));
    fillCash(TAKEOUT.cash, TAKEOUT.price, s.tcash);
  } else {
    fill(pile, s.pile + (SLED.enabled ? 0 : s.c2), newFillet);
    fill(C1.stock, s.c1, newFillet);
    fillCash(C1.cash, C1.price, s.c1c);
    if (SLED.enabled) {
      fill(SLED.stock, s.c2, newFillet);
      fillCash(SLED.cash, SLED.price, s.c2c);
    } else restoreBalance(wallet.money + s.c2c);
    restoreBalance(wallet.money + s.tcash);
  }
  if (field.built) fill(fieldStack, s.field + riceLeft, newRice);
  // (a game that's met Mr. Fugu keeps stage 3 open on this device, flag or no flag: flags.ts)
  if (s.fugu) keepStage3();
  loadOffer(s.fugu);
  front.till = s.till ?? 0;
  if (stage.n === 3) loadRing(s);
  if (s.till === null && stage.n === 3 && !F.boughtOut) tillWhatCameDown();
  // the tutorial: this player's lessons, or for a save from before it, what it has done (now it's all in place)
  tiles.forEach(repairPayment);
  loadLessons(s.learnt);
  beach.best = s.matkot ?? 0;
  return true;
}

/** A stage 3 save from before the till brought its stage 2 cash down as chips, and could buy the whole stage with
 *  them. What the cellar can have paid it stays, the prizes won so far and the next one (room for the bowls sold
 *  between fights); the rest goes into the till, to come back at the buyout. */
function tillWhatCameDown() {
  const won = (F.practice ? 0 : PRACTICE.prize) + BOSSES.slice(0, F.beaten).reduce((a, b) => a + b.prize, 0);
  const keep = (won + (nextBoss()?.prize ?? 0)) * CHIP;
  if (wallet.money <= keep) return;
  front.till = wallet.money - keep;
  restoreBalance(keep);
}

/** Puts the cellar back as it was, what the player was carrying down there, and the player too, if that's where they
 *  were. */
function loadRing(s: SaveData) {
  loadCellar(s.ring);
  // (a game that's beaten no boss and never won the practice fight has it to come, one from before it too; one whose
  // tutorial learnt the gong on it won it before that was kept)
  owedPractice(!!s.learnt?.includes('gong'));
  syncRingTiles();
  const h = s.hands;
  const makers: [keyof Hands, () => import('three').Mesh][] = [
    ['rice', newRice], ['fish', newFillet], ['rrice', newReadyRice], ['cfish', newCuredFish], ['mush', newMushroom],
    ['bowl', () => newBowl(false)], ['mbowl', () => newBowl(true)],
  ];
  for (const [k, make] of makers) fill(player.back, h[k], make);
  if (s.level) goBelow();
}

/** Saves on a timer and whenever the page may be going away, and watches for other tabs taking over. */
export function startAutosave() {
  const interval = setInterval(save, 2500);
  const controller = new AbortController();
  const options = { signal: controller.signal };
  gameSession().onStop(() => { clearInterval(interval); controller.abort(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }, options);
  // pagehide is the reliable "leaving" signal on iOS; beforeunload covers older desktop browsers.
  window.addEventListener('pagehide', save, options);
  window.addEventListener('beforeunload', save, options);
  window.addEventListener('storage', e => {
    if ((e.key === SAVE_KEY || e.key === null) && e.newValue !== lastSeen) markStale();
  }, options);
  document.querySelector('#stale button')?.addEventListener('click', () => location.reload(), options);
  // Claim the save right away: the tab opened most recently is the one the player is looking at,
  // so any older tab steps aside now rather than whenever its own timer fires.
  save();
}

/** Puts another save in this one's place (a game loaded from the cloud), to be played after a reload. Blocks saves so
 * nothing on the way out writes over it. */
export function replaceSave(raw: string) {
  stale = true;
  deviceStore.write(raw);
}

/** Erases progress for good (the Restart button). Blocks saves so nothing on the way out writes it back. */
export function wipeSave() {
  stale = true;
  deviceStore.remove();
}
