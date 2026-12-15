// The player's work down in the cellar (stage 3), by standing in the right places, as upstairs: at the dumbwaiter's
// bins, rice or fish into their arms; at a drying rack or a salt barrel, raw ones in and ready ones out; at a mushroom
// bed, mushrooms; at the pot, ready ones onto the ledge, and the pot cooks full batches while they stand there (a
// cook's too); at the counter, bowls; inside the soup square, bowls out for the fans. What they carry is theirs: the cellar
// (fight.ts) only sees what they hand in or take out. And what each place says while they stand at it.
import { mayPick } from './bin';
import { BAR_PAD, BIN_PADS, BINS, COUNTER_PAD, type Ing, machineAt, machinePad, type Pad, POT_PAD, WATCH } from './cellarPlan';
import { CY, KITCHEN_BINS } from './cellar';
import {
  batchBowls, bowlPrice, COUNTER_CAP, LEDGE_CAP, PER_BATCH, POT_CAP, currentFight, fillMachine, ICON, inPot, lineRoom, mach, playerAtPot, STALL_CAP, takeBowl, takeReady,
  toLedge, toStall, doneCount,
} from './fight';
import { fly } from './holder';
import { type Kind, newBowl, newCuredFish, newMushroom, newReadyRice, newRice, newFillet } from './items';
import { player } from './player';
import { scene } from './render';
import { barAt, counterAt, ledgeAt, machineSpot } from './ringKitchen';
import { pick, put, toss } from './sfx';
import type { TipContent } from './ui';
import { d2xz, V, type XZ } from './util';

/** What a raw ingredient is in the player's arms, and a ready one. */
const RAW: Record<'rice' | 'fish', Kind> = { rice: 'rice', fish: 'fish' };
export const READY: Record<Ing, Kind> = { rice: 'rrice', fish: 'cfish', mush: 'mush' };
const MAKE_READY = { rice: newReadyRice, fish: newCuredFish, mush: newMushroom };
/** Seconds between one thing and the next, picked up or put down. */
const STEP = 0.07;
const at = (point: XZ, pad: Pad) => d2xz(point, pad) < pad.r * pad.r;
/** The machine whose pad the player's standing on, if any (the nearest, where pads touch; on the racks' or the
 *  barrels' one spot, the nearest of the row). */
function machineHere(point: XZ): { k: Ing; i: number } | null {
  let best: { k: Ing; i: number } | null = null, bd = Infinity;
  for (const ing2 of inPot()) {
    const fight = currentFight().lines[ing2].n;
    for (let i = 0; i < fight; i++) {
      const pad = machinePad(ing2, i, fight), distance = d2xz(point, pad);
      if (distance < pad.r * pad.r && distance < bd) { bd = distance; best = { k: ing2, i }; }
    }
  }
  return best;
}
/** How far along the grow room's beds the player reaches from one's pad: its neighbours either side, so nobody has to
 *  hunt for the one that's ready. (The racks and barrels are all in reach from their one spot.) */
const REACH = 1.6;
/** The machines in reach of the player on `here`'s pad, nearest first. */
function machinesNear(point: XZ, here: { k: Ing; i: number }) {
  const { k } = here, fight = currentFight().lines[k].n, out: number[] = [];
  for (let i = 0; i < fight; i++) if (k !== 'mush' || d2xz(point, machinePad(k, i, fight)) < REACH * REACH) out.push(i);
  return out.sort((first, second) => d2xz(point, machineAt(k, first)) - d2xz(point, machineAt(k, second)));
}
/** Hands something from the player's arms to `to`, where it's gone (into a machine, onto the ledge or the soup bar). */
function handIn(kind: Kind, to: () => ReturnType<typeof V>) {
  const mesh = player.back.takeKind(kind)!;
  fly({ object: mesh, toFn: to, dur: 0.25, arc: 0.6, done: () => scene.remove(mesh) });
  put();
}

/** Seconds till the bin clunks again (once for an armful thrown in). */
let clunk = 0;
/** Throws one ready ingredient the ledge has no room for from the player's arms into the hearth room's bin, if they
 *  have one. */
function binSpare() {
  const ing2 = (Object.keys(READY) as Ing[]).find(i => currentFight().pantry[i] >= LEDGE_CAP && player.back.count(READY[i]));
  if (!ing2) return false;
  const mesh = player.back.takeKind(READY[ing2])!, vector = KITCHEN_BINS[0];
  fly({ object: mesh, toFn: () => V(vector.x, vector.y + 0.8, vector.z), dur: 0.28, arc: 0.6, done: () => scene.remove(mesh) });
  if (clunk <= 0) toss(vector);
  clunk = 0.4;
  return true;
}

/** The cellar's work, every frame the player's down there. */
export function cellarWork(point: XZ, dt: number) {
  player.tPick -= dt; player.tDrop -= dt; clunk -= dt;
  const back = player.back;
  // the dumbwaiter's plates: rice or fish, only as much as the racks (or the barrels) have room for
  for (const factor of ['rice', 'fish'] as const) {
    if (!mayPick({ inside: at(point, BIN_PADS[factor]) })) continue;
    // (counting what's still flying into their arms)
    while (player.tPick <= 0 && back.hasRoom() && back.all().filter(mesh => mesh.userData.kind === RAW[factor]).length < lineRoom(factor)) {
      player.tPick += STEP;
      const mesh = factor === 'rice' ? newRice() : newFillet();
      mesh.position.set(BINS[factor].x, CY + 0.7, BINS[factor].z);
      back.receive({ mesh, dur: 0.22, arc: 0.7 });
      pick();
    }
  }
  // a machine (and its neighbours in reach): ready ones out (with full arms, swapped one for one for raw ones going in),
  // then raw ones in, nearest first
  const here = machineHere(point);
  if (here) {
    const { k } = here;
    const take = mayPick({ inside: true });
    for (const i of machinesNear(point, here)) {
      const fight = currentFight().lines[k].m[i];
      while (take && player.tPick <= 0 && fight && doneCount(k, fight) > 0) {
        const swap = !back.hasRoom();
        if (swap && (k === 'mush' || !back.count(RAW[k as 'rice' | 'fish']))) break;
        takeReady(k, i);
        if (swap && fillMachine(k, i)) handIn(RAW[k as 'rice' | 'fish'], () => machineSpot(k, i));
        player.tPick += STEP;
        const mesh2 = MAKE_READY[k](); mesh2.position.copy(machineSpot(k, i));
        back.receive({ mesh: mesh2, dur: 0.22, arc: 0.7 });
        pick();
      }
    }
    if (k !== 'mush') {
      for (const i of machinesNear(point, here)) {
        while (player.tDrop <= 0 && back.count(RAW[k]) && fillMachine(k, i)) { player.tDrop += STEP; handIn(RAW[k], () => machineSpot(k, i)); }
      }
    }
  }
  // the pot: ready ones onto the ledge, and it cooks while the player's there
  if (at(point, POT_PAD)) {
    for (const ing2 of inPot()) {
      while (player.tDrop <= 0 && back.count(READY[ing2]) && toLedge(ing2)) { player.tDrop += STEP; handIn(READY[ing2], () => ledgeAt(ing2)); }
    }
    playerAtPot(dt);
  }
  // the counter: bowls (till the bowl line's in, in its place); with full arms, what the ledge has no room for goes
  // in the hearth room's bin, one for each bowl, so a full ledge and a full counter never leave them stuck
  if (!currentFight().slide && mayPick({ inside: at(point, COUNTER_PAD) })) {
    while (player.tPick <= 0 && currentFight().counter.length && (back.hasRoom() || binSpare())) {
      player.tPick += STEP;
      const mesh3 = newBowl({ mush: takeBowl()! }); mesh3.position.copy(counterAt());
      back.receive({ mesh: mesh3, dur: 0.22, arc: 0.7 });
      pick();
    }
  }
  // the soup square: bowls out in the counters' holes for the fans, each flying to its own
  if (at(point, BAR_PAD)) {
    while (player.tDrop <= 0 && back.count('bowl') && currentFight().stall.length < STALL_CAP) {
      const mesh4 = back.items.find(x => x.userData.kind === 'bowl');
      if (!mesh4 || !toStall(!!mesh4.userData.mush)) break;
      player.tDrop += STEP;
      const hole = barAt(currentFight().stall.length - 1);
      handIn('bowl', () => hole);
    }
  }
  if (player.tPick < 0) player.tPick = 0;
  if (player.tDrop < 0) player.tDrop = 0;
}

/** Climbing up the ladder: what the player has in their arms stays in the cellar. Raw rice and fish go back down the
 *  bins, ready ones onto the pot's ledge, and bowls back on the counter (whatever there's no room for is gone). */
export function stowCarried() {
  for (const mesh of player.back.items.splice(0)) {
    const kind2 = mesh.userData.kind as Kind;
    if (kind2 === 'bowl') { if (currentFight().counter.length < COUNTER_CAP) currentFight().counter.unshift(!!mesh.userData.mush); }
    else {
      const ing = (Object.keys(READY) as Ing[]).find(i => READY[i] === kind2);
      if (ing) toLedge(ing);
    }
    scene.remove(mesh);
  }
}

const chips = (value: number) => (value < 10 ? value.toFixed(2).replace(/0$/, '').replace(/\.0$/, '') : Math.round(value).toLocaleString('en-US'));
/** What's said about where the player's standing in the cellar, if it's somewhere. */
export function cellarTip(point: XZ): TipContent | null {
  // (a title and one line of icons and numbers: what's there, and where it goes)
  if (at(point, BIN_PADS.rice)) {
    const count2 = lineRoom('rice');
    return { name: 'Rice 🌾', desc: count2 ? `→ the drying racks · room for ${count2}` : 'The drying racks are full' };
  }
  if (at(point, BIN_PADS.fish)) {
    const count3 = lineRoom('fish');
    return { name: 'Fish 🐟', desc: count3 ? `→ the salt barrels · room for ${count3}` : 'The salt barrels are full' };
  }
  const here = machineHere(point);
  if (here) {
    const { k, i } = here, machineKind = mach(k), fight = currentFight().lines[k].m[i];
    const ready = fight ? doneCount(k, fight) : 0, going = k === 'mush' ? 0 : (fight?.items.length ?? 0) - ready;
    return { name: `${machineKind.name} ${i + 1} ${ICON[k]}`, desc: `${ready} ready${k === 'mush' ? '' : ` · ${going} in`} · ${machineKind.cap} per ${machineKind.time} s` };
  }
  if (at(point, POT_PAD)) {
    const ledge = inPot().map(ing2 => `${ICON[ing2]} ${currentFight().pantry[ing2]}/${PER_BATCH}`).join(' · ');
    const show = currentFight().bonus.t > 0 ? ` · 🔥 +${currentFight().bonus.pct}%` : '';
    return { name: 'The pot · stand here to cook', desc: `${ledge} → 🍲 ${batchBowls()}${show} · ${currentFight().pot.length}/${POT_CAP} in the pot` };
  }
  if (!currentFight().slide && at(point, COUNTER_PAD)) return { name: 'Bowls 🍲', desc: `${currentFight().counter.length}/${COUNTER_CAP} → the soup bar` };
  if (at(point, BAR_PAD)) {
    return { name: 'The soup bar', desc: `${currentFight().stall.length}/${STALL_CAP} out · ${currentFight().queue.length} waiting · a bowl pays 🐡 ${chips(bowlPrice(currentFight().beaten >= 1))}` };
  }
  if (at(point, WATCH)) return { name: 'The watch spot 👁️', desc: 'Watch the fight up close' };
  return null;
}
