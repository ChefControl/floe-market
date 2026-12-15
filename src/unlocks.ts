import { goal, offered, tiles, redrawTile, showProgress, locked, tipOf, type UnlockId, type Tile } from './upgradeTiles';
export * from './upgradeTiles';
// Purchasable upgrades: pay-in tiles and what they build. Stage 1 has the fish market's upgrades, then the gold tile
// that opens Floe Sushi (stage 2), which has upgrades of its own; then, once Mr. Fugu's offer is taken, the gold tile
// at his hatch that buys into the ring under the dock (stage 3). Down there they're priced in Fugu Chips 🐡 (still the
// same wallet): another machine for a line (up to six, each dearer), the big machine upgrades, the hires and the
// venue's tiers, all sold at the cookware shop as a tree whose bands open boss by boss (the practice fight opens the two
// hires, then each boss the next band), some needing another bought first; and once all five are beaten, the gold tile in
// Mr. Fugu's office: buying him out.
import type { Group, Object3D, Vector3 } from 'three';
import { enableBlackjack } from './blackjackTable';
import { enableCasino } from './casino';
import { showVenue } from './cellar';
import { openSled, openTakeout } from './counters';

import { boost } from './economy';
import { addMachine, buyFastSlide, buyHall, buyMama, buySlide, CHIP, currentFight, hire, machineCost, on, setTier, upgradeLine } from './fight';
import { nearestFish, pileHasRoom, tryCatch } from './fishing';
import { addTables } from './garden';
import { enableKorki, KORKI } from './korki';
import { unlockFx } from './fx';
import { buildNet, buildTurret, type Turret } from './machines';
import { player } from './player';


import { popIn } from './pop';
import { rating } from './rating';
import { showKiosk } from './hall';
import { addSeats, hireChef, setPremium } from './restaurant';
import { hireFarmer, hireRicePorter, plantTerrace } from './rice';
import { openShed } from './shed';
import { hireRunner } from './runner';
import { chime, unlock } from './sfx';
import { enableSlots } from './slotMachine';
import { spotlight } from './spotlight';
import { enterStage2, enterStage3, finishStage3 } from './stage';
import { toast } from './ui';
import { FY, V } from './util';
import { MAX_MACHINES } from './cellarPlan';
import { wallet } from './wallet';

/** Buys a menu's upgrade outright, if it's on sale and there are the chips for it. Returns whether it did. */
export function buyFromMenu(tile: Tile) {
  if (!tile.menu || tile.done || !offered(tile) || wallet.money < tile.cost) return false;
  wallet.money -= tile.cost;
  applyUnlock({ id: tile.id });
  return true;
}

let shownRating = -1;
/** Opens star-locked tiles once the rating reaches them, and keeps locked tiles' tips current. */
export function updStars({ silent = false }: { silent?: boolean } = {}) {
  const radius = rating();
  if (radius === shownRating) return;
  shownRating = radius;
  for (const tile of tiles) {
    if (locked(tile) && radius >= tile.stars!) {
      tile.open = true;
      redrawTile(tile);
      if (!silent && tile.d.mesh.visible) { toast(`★${tile.stars!.toFixed(1)} reached: ${tile.name} for sale`); chime(); }
    }
    tile.tip = tipOf(tile);
  }
}

// ---------- machines ----------
const turretOrigin = V(0, 0, 0);
let turret: Turret & { t: number } | null = null;
/** Seconds before it fires that the harpoon draws back. */
const WIND = 0.2;
let net: { g: Group; t: number; src: Vector3 } | null = null;

/** Korki's tile follows the statue's spot to the garden in stage 2, if it's still for sale. */
function moveKorkiTile() {
  const tile = tiles.find(x => x.id === 'korki')!;
  tile.x = KORKI.x; tile.z = KORKI.z; tile.y = KORKI.y;
  tile.d.mesh.position.set(tile.x, tile.y + 0.012, tile.z);
}

/** Applies an upgrade's effect. `silent` skips animations and toasts (used when loading a save). */
export function applyUnlock({ id, silent = false }: { id: UnlockId; silent?: boolean }) {
  const tile = tiles.find(x => x.id === id)!;
  tile.done = true; tile.d.mesh.visible = false;
  // what it builds first is what the spotlight goes to (the kiosk, not the shed that opens with it)
  const shown: Object3D[] = [];
  const pop = (...os: Object3D[]) => { if (silent) return; os.forEach(popIn); if (!shown.length) shown.push(...os); };
  if (id === 'pack') player.back.cap = 14;
  if (id === 'turret') { turret = { ...buildTurret(), t: 1 }; pop(turret.g); }
  if (id === 'roulette') pop(...enableCasino({ silent }));
  if (id === 'blackjack') pop(enableBlackjack());
  if (id === 'slots') pop(enableSlots());
  if (id === 'runner' || id === 'runner2' || id === 'runner3') pop(hireRunner().g);
  if (id === 'boots') player.speed = 5.8;
  if (id === 'sled') pop(...openSled());
  if (id === 'net') { net = { ...buildNet(), t: 0.5 }; pop(net.g); }
  if (id === 'sushi') enterStage2({ silent, onMove: moveKorkiTile });
  if (id === 'paddy') pop(...plantTerrace(0));
  if (id === 'plot2') pop(...plantTerrace(1));
  if (id === 'plot3') pop(...plantTerrace(2));
  if (id === 'farmer') pop(hireFarmer());
  if (id === 'porter') pop(hireRicePorter());
  if (id === 'seats') pop(...addSeats());
  if (id === 'chef' || id === 'chef3') pop(hireChef());
  // the kiosk eats into the rice, so the fertilizer shed opens with it
  if (id === 'kiosk') { pop(...showKiosk(), ...openTakeout()); pop(...openShed({ silent })); }
  if (id === 'tables') pop(...addTables(0));
  if (id === 'tables2') pop(...addTables(1));
  if (id === 'premium') setPremium();
  if (id === 'korki') pop(enableKorki());
  if (id === 'dohyo') enterStage3({ silent });
  // (the cellar's own: loading a save, the cellar's state comes back by itself, ring.ts's loadCellar)
  if (tile.stage === 3 && !tile.gold) {
    if (silent) return;
    ringUnlock(tile);
    if (!tile.done) return;
  }
  if (id === 'buyout') finishStage3({ silent });
  showProgress();
  if (silent || tile.gold) return;
  toast(id === 'roulette' ? 'Ticket bought: Lady Luck sails in' : tile.name + ' unlocked');
  if (id === 'kiosk') toast('New: the Fertilizer shed, by the water wheel');
  if (id === 'runner') toast('New at the Upgrade square: Crew training');
  unlock();
  unlockFx(tile, 1.1, (tile.y ?? FY) + 0.05);
  // a moment on camera for what it built, or for the player with nothing new to see (boots, bigger arms); the casino
  // boat has its own, following the ship as it sails in, and the cellar's have theirs (ring.ts's on.built)
  if (id !== 'roulette' && tile.stage !== 3) spotlight(shown.length ? shown : [player.g]);
  if (tile.always || !goal(tile.stage).every(x => x.done)) return;
  toast(tile.stage === 1 ? 'Floe Sushi is ready to open' : 'Floe Sushi is fully built');
}

/** A cellar tile bought: what it does to the cellar, and its moment on camera (ring.ts's on.built). Another machine
 *  leaves the tile there for the next, dearer one, until the line has six. */
function ringUnlock(tile: Tile) {
  const id = tile.id;
  if (tile.line) {
    addMachine(tile.line);
    syncRingTile(tile);
    toast(`${tile.name.replace('Another', 'A new')}: ${currentFight().lines[tile.line].n} of ${MAX_MACHINES}`);
    unlock();
    on.built({ line: tile.line });
    return;
  }
  if (id === 'washer' || id === 'salter' || id === 'picker' || id === 'cook' || id === 'attendant') {
    hire(id);
    on.built({ role: id });
  }
  // (an upgrade swaps every machine of its line)
  const up = ({ steam: 'rice', smoke: 'fish', shelves: 'mush' } as const)[id as 'steam' | 'smoke' | 'shelves'];
  if (up) {
    upgradeLine(up);
    on.built({ line: up, all: true });
  }
  if (id === 'slide' || id === 'fastslide') {
    if (id === 'slide') buySlide(); else buyFastSlide();
    on.built({ slide: true });
  }
  if (id === 'mama') buyMama();
  if (id === 'hall') buyHall();
  if (id === 'tier1' || id === 'tier2' || id === 'tier3') {
    const count = Number(id.slice(4));
    setTier(count); showVenue(count);
    on.built({ tier: count });
  }
}
/** Puts a cellar tile in line with the cellar: a line's tile at its next machine's price, or gone once it has six;
 *  the rest bought or not as the cellar says (after loading a save). */
function syncRingTile(tile: Tile) {
  if (tile.line) {
    const full = currentFight().lines[tile.line].n >= MAX_MACHINES;
    tile.done = full;
    if (!full) { const color = machineCost(tile.line) * CHIP; if (color !== tile.cost) { tile.cost = color; tile.paid = Math.min(tile.paid, color - 1); } }
    if (tile.done || tile.paid >= tile.cost) tile.paid = 0;
  } else if (!tile.gold) {
    const id = tile.id;
    tile.done = id === 'washer' || id === 'salter' || id === 'picker' || id === 'cook' || id === 'attendant' ? !!currentFight().hires[id]
      : id === 'steam' ? currentFight().lines.rice.up === 1 : id === 'smoke' ? currentFight().lines.fish.up === 1 : id === 'shelves' ? currentFight().lines.mush.up === 1
      : id === 'slide' ? currentFight().slide : id === 'fastslide' ? currentFight().fast : id === 'mama' ? currentFight().mama : id === 'hall' ? currentFight().hall : id.startsWith('tier') ? currentFight().tier >= Number(id.slice(4)) : tile.done;
  }
  tile.tip = tipOf(tile);
  if (tile.done) tile.d.mesh.visible = false;
  redrawTile(tile);
}
/** All the cellar's tiles, in line with it (a fresh cellar, or one loaded from a save). */
export function syncRingTiles() {
  for (const tile of tiles) if (tile.stage === 3 && !tile.gold) syncRingTile(tile);
  showProgress();
}

export function updAuto(dt: number) {
  if (turret) {
    const tr = turret;
    tr.t -= dt;
    if (tr.t <= 0) {
      const src = turretOrigin.set(tr.g.position.x, FY + 0.6, tr.g.position.z);
      const fish2 = tryCatch(() => src, 'turret', tr.line);
      tr.t = (fish2 ? 2.0 : 0.5) / boost('training');
      if (fish2) tr.fired(fish2.g.position, tr.t);
    }
    // as it waits it turns to the fish it'll go for next, and draws back just before it fires (if there's room for one)
    const next = pileHasRoom() ? nearestFish(tr.g.position) : null;
    tr.ready(dt, next ? next.g.position : null, next ? 1 - tr.t / WIND : 0);
  }
  if (net) {
    const count = net;
    count.t -= dt;
    if (count.t <= 0) {
      const fish3 = tryCatch(() => count.src, 'net');
      count.t = (fish3 ? 0.75 : 0.4) / boost('training');
    }
  }
}
