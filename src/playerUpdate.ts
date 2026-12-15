import {obstacleRules} from './ecs/obstacles';
import {charge} from './ecs/personal';
import {gameWorld} from './ecs/session';
import { gameSession } from './ecs/session';
import { movePlayer } from './ecs/motion';
import { discard } from './holder';
// Per-frame player logic: movement plus every station interaction.
import { binTip, mayPick, updBins } from './bin';
import { updBuy } from './buy';
import './casino';
import './cellar';
import { scoop } from './chipPiles';
import { cellarTip, cellarWork } from './cellarHands';
import { animPerson } from './characters';
import { COUNTERS } from './counters';
import { updLook } from './customize';
import { tryCatch } from './fishing';
import './garden';
import { coinsFx } from './fx';
import { fly, type Holder } from './holder';
import type { Vector3 } from 'three';
import './fight';
import { newBill, type Kind } from './items';
import { boost } from './economy';
import { buyHeld, inputVec } from './input';
import './korki';
import { updPileFull } from './needs';
import { level, onHarbor } from './layout';
import { playerPosition, player } from './player';
import { givePresents, onPresentTile, PRESENT, redrawPresentTile } from './presents';
import { scene } from './render';
import { DROP_R, FISH_DROP, fishTray, register, REGISTER, RICE_DROP, ricePot, sushi } from './restaurant';
import { field, fieldStack, harvestNear, PATCH_AT, ripeNear, STACK_AT } from './rice';
import { save } from './save';
import { current } from './season';
import { coin, pay, pick, put, step } from './sfx';
import { PAD, PILE, pile } from './stations';
import { setTip, type TipContent } from './ui';
import { checkHire, applyUnlock, locked, redrawTile, visibleTiles, type Tile } from './unlocks';
import { d2xz, FY, V, type XZ } from './util';
import './beach';
import { wallet } from './wallet';

/** Anything bought by holding buy on it: an upgrade tile, or the present tile at her house. */
interface Payable { x: number; y?: number; z: number; cost: number; paid: number; done?: boolean }
interface Drop { pos: XZ; r: number; stock: Holder; kind: Kind }
/**
 * Where carried things are dropped off: fish at the open counters in stage 1, fish and rice for the chefs in stage 2.
 * The chefs' pads take things from as far as the counters do (DROP_R), and are drawn that big (restaurant.ts).
 */
const CHEF_DROPS: Drop[] = [
  { pos: FISH_DROP, r: DROP_R, stock: fishTray, kind: 'fish' },
  { pos: RICE_DROP, r: DROP_R, stock: ricePot, kind: 'rice' },
];
// (down in the cellar, the player's work is cellarHands.ts's)
const drops = (): Drop[] => level.down ? [] : sushi.built
  ? CHEF_DROPS
  : COUNTERS.filter(C => C.enabled && C.dropPos).map(C => ({ pos: C.dropPos!, r: 1.0, stock: C.stock, kind: 'fish' }));

const STATION_TIPS: { pos: XZ; r: number; tip: TipContent }[] = [
  { pos: PATCH_AT, r: 1.6, tip: { name: 'Rice', desc: 'Wade through gold, ripe rice to harvest it, then carry it to the 🍚 pad at the kitchen line' } },
  { pos: FISH_DROP, r: DROP_R, tip: { name: 'Fish for the chefs', desc: 'Drop fish slices here' } },
  { pos: RICE_DROP, r: DROP_R, tip: { name: 'Rice for the chefs', desc: 'Drop bags of rice here' } },
];
/** What's said about where the player's standing: a station upstairs, or down in the cellar. */
function stationTip(p: XZ): TipContent | null {
  if (level.down) return cellarTip(p);
  return (sushi.built && STATION_TIPS.find(s => d2xz(p, s.pos) < s.r * s.r)?.tip) || null;
}

/** Where cash piles up. A closed counter's cash stays collectable until it's all picked up. */
function cashSpots() {
  // (down in the cellar, chips pile up apart: chipPiles.ts)
  if (level.down) return [];
  const s = COUNTERS.filter(C => C.enabled || C.cash.n).map(C => ({ pos: C.cashPos as XZ, cash: C.cash }));
  if (sushi.built) s.push({ pos: REGISTER, cash: register });
  return s;
}

const resolve=obstacleRules(gameSession());
export function updPlayer(dt: number) {
  const p=playerPosition;
  movePlayer(gameSession(),player.entity!,dt,player.held?null:inputVec(),()=>resolve(p,dt));
  if (level.down) cellarWork(p, dt);
  else upstairsWork(p, dt);
  updPileFull(dt, !level.down && d2xz(p, PAD) < PAD.r * PAD.r);

  // drop fish at the counters, or fish and rice off for the chefs
  player.tDrop -= dt;
  for (const s of drops()) {
    if (d2xz(p, s.pos) >= s.r * s.r) continue;
    while (player.tDrop <= 0 && s.stock.hasRoom() && player.back.count(s.kind)) {
      player.tDrop += 0.06;
      player.back.transfer(s.stock, 0.25, 0.8, s.kind);
      put();
    }
  }
  if (player.tDrop < 0) player.tDrop = 0;
  // collect cash
  // (down in the cellar, the piles of chips: chipPiles.ts)
  if (level.down) scoop(p, dt);
  for (const s of cashSpots()) {
    if (d2xz(p, s.pos) >= 1.5 * 1.5) continue;
    player.tCash -= dt;
    while (player.tCash <= 0 && s.cash.landed) {
      player.tCash += 0.025;
      s.cash.collect(() => V(p.x, p.y + 0.75, p.z), () => { coin(); coinsFx(V(p.x, p.y + 1.1, p.z)); });
    }
    if (player.tCash < 0) player.tCash = 0;
  }

  // unlock tiles (the ones on this level)
  let on: Tile | null = null;
  for (const t of visibleTiles()) {
    if (Math.abs((t.y ?? FY) - p.y) > 2) continue;
    if (Math.abs(p.x - t.x) < t.half && Math.abs(p.z - t.z) < t.half) { on = t; break; }
  }
  player.onTile = on;
  // The present tile at her house is never done, and needs no holding: standing on it, each $100 leaves another
  // present at her door (so no Buy button comes up there, and no ring).
  const gift = !on && !level.down && onPresentTile(p);
  setTip(on ? on.tip : gift ? PRESENT.tip : binTip(p) ?? stationTip(p));
  const forSale = !!on && !locked(on) && !on.done;
  updBuy(forSale, dt, forSale ? on!.paid / on!.cost : 0);
  updBins(dt);
  if (gift) payInto(PRESENT, dt, redrawPresentTile, () => { PRESENT.paid = 0; givePresents(); save(); });
  else if (forSale && buyHeld()) {
    const t = on!;
    checkHire(t.id);
    payInto(t, dt, () => redrawTile(t), () => { applyUnlock(t.id); player.onTile = null; setTip(null); save(); });
  }

  updLook(dt);
  player.g.rotation.y = player.h;
  animPerson(player.g, player.moving, dt, player.back.n > 0);
  footsteps();
  player.back.layout(player.h);
}

/** Up in the world: fishing, the pile, the rice. */
function upstairsWork(p: Vector3, dt: number) {
  // catch fish on the pad
  const onPad = d2xz(p, PAD) < PAD.r * PAD.r;
  player.tCatch -= dt;
  if (onPad && player.tCatch <= 0) {
    const f = tryCatch(() => V(p.x, FY + 0.85, p.z), 'player');
    if (f) { player.tCatch = 0.7 / boost('training'); player.h = Math.atan2(f.position.x - p.x, f.position.z - p.z); }
  }

  // pick up fish slices
  player.tPick -= dt;
  if (mayPick(d2xz(p, PILE) < 1.45 * 1.45)) {
    while (player.tPick <= 0 && player.back.hasRoom() && pile.landed) {
      player.tPick += 0.06;
      pile.transfer(player.back, 0.22, 0.7);
      pick();
    }
  }
  // take bags off the farmer's stack on the path
  if (mayPick(field.built && d2xz(p, STACK_AT) < 0.9 * 0.9)) {
    while (player.tPick <= 0 && player.back.hasRoom() && fieldStack.landed) {
      player.tPick += 0.06;
      fieldStack.transfer(player.back, 0.22, 0.7);
      pick();
    }
  }
  if (player.tPick < 0) player.tPick = 0;
  // harvest the terraces. Fish the kitchen has no room for go back to the pile as you wade into ripe rice, to make
  // room for it: arms full of fish it can't cook without rice would otherwise be stuck for good.
  if (field.built) {
    if (!fishTray.hasRoom() && player.back.count('fish') && ripeNear(p)) {
      if (pile.hasRoom()) player.back.transfer(pile, 0.6, 3, 'fish');
      else player.back.discardTop('fish');
    }
    harvestNear(p, player.back, dt, mayPick(ripeNear(p)));
  }
}

/** A footstep each time a foot comes down: on boards (at deck height), or on the ground in its season. */
let stepsTaken = 0;
function footsteps() {
  const n = player.moving ? Math.floor(player.g.phase / Math.PI) : 0;
  // boards (and the harbor's), or the cellar's packed earth (which sounds much the same), or the ground in its season
  if (n > stepsTaken) step(level.down || Math.abs(playerPosition.y - FY) < 0.05 || onHarbor(playerPosition) ? 'wood' : current());
  stepsTaken = n;
}

/** Drains money into a tile while the player holds buy on it; `paidOff` runs when it's paid off. */
function payInto(on: Payable, dt: number, redraw: () => void, paidOff: () => void) {
  const p = playerPosition;
  player.tPay -= dt;
  let paidNow = false;
  while (wallet.money > 0 && player.tPay <= 0 && !on.done) {
    player.tPay += 0.03; paidNow = true;
    const chunk = Math.min(Math.max(1, Math.ceil(on.cost / 45)), wallet.money, on.cost - on.paid);
    charge(gameWorld(),on,chunk,paidOff,()=>{
    pay(on.paid / on.cost);
    if (Math.random() < 0.5) {
      const b = newBill(0); b.position.set(p.x, p.y + 0.75, p.z); scene.add(b);
      fly(b, () => V(on.x, (on.y ?? FY) + 0.05, on.z), 0.22, 0.6, () => discard(b));
    }
    });
  }
  if (player.tPay < 0) player.tPay = 0;
  if (paidNow && !on.done) redraw();
}
