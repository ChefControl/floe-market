// Build the kitchen bins before the fishing school, preserving the seeded browser scene.
import './bin';
import { kitchenHands } from './ecs/hands';
import { readyKind } from './ecs/ingredients';
import { releaseView } from './holder';
import { gameSession } from './ecs/session';
import { Cargo } from './ecs/inventory';
import { itemHandle, detachItem } from './holder';
import { discard } from './holder';
// The player's work down in the cellar (stage 3), by standing in the right places, as upstairs: at the dumbwaiter's
// bins, rice or fish into their arms; at a drying rack or a salt barrel, raw ones in and ready ones out; at a mushroom
// bed, mushrooms; at the pot, ready ones onto the ledge, and the pot cooks full batches while they stand there (a
// cook's too); at the counter, bowls; inside the soup square, bowls out for the fans. What they carry is theirs: the cellar
// (fight.ts) only sees what they hand in or take out. And what each place says while they stand at it.

import { BAR_PAD, BIN_PADS, BINS, COUNTER_PAD, type Ing, type Pad, POT_PAD, WATCH } from './cellarPlan';
import { CY, KITCHEN_BINS } from './cellar';
import {
  batchBowls,
  bowlPrice,
  COUNTER_CAP,
  LEDGE_CAP,
  PER_BATCH,
  POT_CAP,
  F,
  system,
  ICON,
  inPot,
  lineRoom,
  mach,
  STALL_CAP,
  toLedge,
  returnBowl,
  doneCount,
} from './fight';
import { fly } from './holder';
import { type Kind, newBowl, newCuredFish, newMushroom, newReadyRice, newRice, newFillet } from './items';
import { player } from './player';
import { barAt, counterAt, ledgeAt, machineSpot } from './ringKitchen';
import { pick, put, toss } from './sfx';
import type { TipContent } from './ui';
import { d2xz, V, type XZ } from './util';

/** What a raw ingredient is in the player's arms, and a ready one. */
export const READY = readyKind;
const MAKE_READY = { rice: newReadyRice, fish: newCuredFish, mush: newMushroom };
const at = (p: XZ, pad: Pad) => d2xz(p, pad) < pad.r ** 2;
let clunk = 0;
const handRules = kitchenHands(gameSession(), player.entity!, system, {
  receive(e, k, i) {
    const m =
      k === 'bowl'
        ? newBowl(e.get(Cargo)!.mush)
        : i !== undefined
          ? MAKE_READY[k]()
          : k === 'rice'
            ? newRice()
            : newFillet();
    itemHandle(m, e);
    if (k === 'bowl') m.position.copy(counterAt());
    else if (i !== undefined) m.position.copy(machineSpot(k, i));
    else if (k !== 'mush') m.position.set(BINS[k].x, CY + 0.7, BINS[k].z);
    player.back.drawArrival(e);
    pick();
  },
  send(e, k, i) {
    const m = releaseView(e);
    if (!m) return;
    if (k === 'discard') {
      const b = KITCHEN_BINS[0];
      fly(
        m,
        () => V(b.x, b.y + 0.8, b.z),
        0.28,
        0.6,
        () => discard(m),
      );
      if (clunk <= 0) toss(b);
      clunk = 0.4;
    } else {
      const end = k === 'bowl' ? barAt(F.stall.length - 1) : i === undefined ? ledgeAt(k) : machineSpot(k, i);
      fly(
        m,
        () => end,
        0.25,
        0.6,
        () => discard(m),
      );
      put();
    }
  },
});
system.you.now = handRules.forecast;
const machineHere = handRules.nearby;
export function cellarWork(p: XZ, dt: number) {
  clunk -= dt;
  handRules.hands(dt, p);
}
/** Climbing up the ladder: what the player has in their arms stays in the cellar. Raw rice and fish go back down the
 *  bins, ready ones onto the pot's ledge, and bowls back on the counter (whatever there's no room for is gone). */
export function stowCarried() {
  for (const m of player.back.drain()) {
    const k = m.userData.kind as Kind;
    if (k === 'bowl') {
      if (F.counter.length < COUNTER_CAP) returnBowl(detachItem(m));
    } else {
      const ing = (Object.keys(READY) as Ing[]).find((i) => READY[i] === k);
      if (ing && F.pantry[ing] < LEDGE_CAP) toLedge(ing, detachItem(m));
    }
    discard(m);
  }
}

const chips = (v: number) =>
  v < 10 ? v.toFixed(2).replace(/0$/, '').replace(/\.0$/, '') : Math.round(v).toLocaleString('en-US');
/** What's said about where the player's standing in the cellar, if it's somewhere. */
export function cellarTip(p: XZ): TipContent | null {
  // (a title and one line of icons and numbers: what's there, and where it goes)
  if (at(p, BIN_PADS.rice)) {
    const n = lineRoom('rice');
    return { name: 'Rice 🌾', desc: n ? `→ the drying racks · room for ${n}` : 'The drying racks are full' };
  }
  if (at(p, BIN_PADS.fish)) {
    const n = lineRoom('fish');
    return { name: 'Fish 🐟', desc: n ? `→ the salt barrels · room for ${n}` : 'The salt barrels are full' };
  }
  const here = machineHere(p);
  if (here) {
    const { k, i } = here,
      M = mach(k),
      m = F.lines[k].m[i];
    const ready = m ? doneCount(k, m) : 0,
      going = k === 'mush' ? 0 : (m?.items.length ?? 0) - ready;
    return {
      name: `${M.name} ${i + 1} ${ICON[k]}`,
      desc: `${ready} ready${k === 'mush' ? '' : ` · ${going} in`} · ${M.cap} per ${M.time} s`,
    };
  }
  if (at(p, POT_PAD)) {
    const ledge = inPot()
      .map((k) => `${ICON[k]} ${F.pantry[k]}/${PER_BATCH}`)
      .join(' · ');
    const show = F.bonus.t > 0 ? ` · 🔥 +${F.bonus.pct}%` : '';
    return {
      name: 'The pot · stand here to cook',
      desc: `${ledge} → 🍲 ${batchBowls()}${show} · ${F.pot.length}/${POT_CAP} in the pot`,
    };
  }
  if (!F.slide && at(p, COUNTER_PAD))
    return { name: 'Bowls 🍲', desc: `${F.counter.length}/${COUNTER_CAP} → the soup bar` };
  if (at(p, BAR_PAD)) {
    return {
      name: 'The soup bar',
      desc: `${F.stall.length}/${STALL_CAP} out · ${F.queue.length} waiting · a bowl pays 🐡 ${chips(bowlPrice(F.beaten >= 1))}`,
    };
  }
  if (at(p, WATCH)) return { name: 'The watch spot 👁️', desc: 'Watch the fight up close' };
  return null;
}
