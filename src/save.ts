import { restoreWorld } from './ecs/restoreWorld';
import {migrate,snapshot,type SaveData,type Hands} from './ecs/snapshot';
export {migrate,type SaveData,type Hands};
import { Cargo } from './ecs/inventory';
import { gameSession } from './ecs/session';
// Progress persistence on the device (cloud.ts syncs it with an account, for players who sign in). Saves are
// versioned so game updates never reset progress, and a second tab can't overwrite newer progress with an older
// copy of the game.
import { C1, repriceFish, SLED, TAKEOUT } from './counters';
import { setLook } from './customize';
import { keepStage3 } from './flags';
import { loadOffer } from './offer';


import { itemHandle } from './holder';
import { newBill, newBowl, newBox, newCuredFish, newMushroom, newReadyRice, newRice, newFillet } from './items';
import { player } from './player';
import { showGifts, presents, redrawPresentTile } from './presents';
import {
  fishTray, loadPlates, platePrice, register, repriceSushi, ricePot, servingPass, sushi,
} from './restaurant';
import { fieldStack } from './rice';
import { system } from './fight';
import { loadCellar } from './ring';

import { setSeason } from './season';
import { goBelow } from './stage';
import { pile } from './stations';
import { loadLessons } from './tutorial';
import { applyUnlock, redrawTile, syncRingTiles, tiles, updStars } from './unlocks';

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
  const data=snapshot(gameSession(), player.entity!, stores(), Date.now());
  const raw = JSON.stringify(data);
  if (deviceStore.write(raw)) lastSeen = raw;
  if (!askedPersist && (tiles.some(t => t.paid > 0) || presents.n > 0)) requestPersistentStorage();
}

function stations() {
  return {
    pile, stack: fieldStack, pot: ricePot, tray: fishTray, counter: C1.stock, sled: SLED.stock,
    takeout: TAKEOUT.stock, walkCash: C1.cash, sledCash: SLED.cash, boxCash: TAKEOUT.cash,
    register, pass: servingPass,
  };
}
function stores() {
  const table = stations();
  return Object.fromEntries(Object.entries(table).map(([id, h]) => [id, h.entity])) as import('./ecs/production').Stores;
}

/** Restores saved progress; returns false when starting fresh. */
export function load() {
  const raw = deviceStore.read();
  lastSeen = raw;
  let s: SaveData | null = null;
  if (raw !== null) {
    try { s = migrate(JSON.parse(raw)); } catch { deviceStore.write(raw, BACKUP_KEY); }
  }
  if (!s) { tiles.forEach(redrawTile); return false; }
  const holders = new Map([player.back, ...Object.values(stations())].map(h => [h.entity, h]));
  restoreWorld(gameSession(), player.entity!, stores(), system, tiles, s, {
    appearance() {
      if (s.look) setLook(s.look);
      setSeason(s.season, s.seasonT, true);
      showGifts(s.presents, true);
      redrawPresentTile();
    },
    unlock: t => applyUnlock(t.id, true),
    price() {
      repriceFish(); repriceSushi();
      updStars(true);
      tiles.forEach(redrawTile);
      return platePrice();
    },
    plates: loadPlates,
    arrival(store, item) {
      const data = item.get(Cargo)!;
      const mesh = data.kind === 'bill' ? newBill(data.value!) :
        data.kind === 'box' ? newBox(data.value!, sushi.premium) :
        data.kind === 'rice' ? newRice() :
        data.kind === 'rrice' ? newReadyRice() :
        data.kind === 'cfish' ? newCuredFish() :
        data.kind === 'mush' ? newMushroom() :
        data.kind === 'bowl' ? newBowl(data.mush) : newFillet();
      itemHandle(mesh, item);
      holders.get(store)!.drawArrival(item);
    },
    ring: loadCellar,
    syncRing: syncRingTiles,
    below: goBelow,
    lessons: () => loadLessons(s.learnt),
  });
  if (s.fugu) keepStage3();
  loadOffer(s.fugu);
  return true;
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
