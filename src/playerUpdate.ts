import {paymentTurn, target} from './ecs/commerce';
import { gameSession } from './ecs/session';
import { playerStations } from './ecs/stations';
import { Control } from './ecs/motion';
// Per-frame player logic: station interactions and presentation.
import { binTip, updBins } from './bin';
import { updBuy } from './buy';
import './casino';
import './cellar';
import { scoop } from './chipPiles';
import { cellarTip, cellarWork } from './cellarHands';
import { animPerson } from './characters';
import { C1, SLED, TAKEOUT } from './counters';
import { updLook } from './customize';
import { drawCatch } from './fishing';
import './garden';
import { coinsFx } from './fx';
import { discard, fly, showFlight } from './holder';
import './fight';
import { newBill } from './items';
import { buyHeld } from './input';
import './korki';
import { updPileFull } from './needs';
import { level, onHarbor } from './layout';
import { playerPosition, player } from './player';
import { showGifts, onPresentTile, PRESENT, redrawPresentTile } from './presents';
import { scene } from './render';
import { DROP_R, FISH_DROP, fishTray, register, RICE_DROP, ricePot, sushi } from './restaurant';
import { fieldStack, showPlayerHarvest, PATCH_AT } from './rice';
import { save } from './save';
import { current } from './season';
import { coin, pay, pick, put, step } from './sfx';
import { PAD, pile } from './stations';
import { setTip, type TipContent } from './ui';
import { applyUnlock, locked, redrawTile, visibleTiles } from './unlocks';
import { d2xz, FY, V, type XZ } from './util';
import './beach';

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

const holders = [player.back, pile, fishTray, ricePot, C1.stock, SLED.stock];
const upstairsWork = playerStations(gameSession(), player.entity!, {
  pile: pile.entity, stack: fieldStack.entity, tray: fishTray.entity, pot: ricePot.entity,
  counter: C1.stock.entity, sled: SLED.stock.entity,
  walkCash: C1.cash.entity, sledCash: SLED.cash.entity, boxCash: TAKEOUT.cash.entity, register: register.entity,
}, {
  caught(item) { drawCatch(item, () => V(playerPosition.x, FY + 0.85, playerPosition.z), 'player'); },
  harvested(plot, item) { showPlayerHarvest(plot, item, player.back); },
  moved(item, to) {
    const holder = holders.find(h => h.entity === to);
    holder?.drawArrival(item);
    if (holder === player.back) pick();
    else if (holder !== pile) put();
  },
  collected(item) {
    const p = playerPosition;
    showFlight(item, () => V(p.x, p.y + 0.75, p.z), () => { coin(); coinsFx(V(p.x, p.y + 1.1, p.z)); });
  },
});

export function updPlayer(dt: number) {
  const p=playerPosition;
  if (level.down) {
    if (!player.held) {
      const control = player.entity!.get(Control)!;
      control.inReach = false;
      cellarWork(p, dt);
      if (!control.inReach) control.tossed = false;
      control.tDrop = Math.max(0, control.tDrop - dt);
      scoop(p, dt);
    }
  } else upstairsWork(dt);
  updPileFull(dt, !level.down && d2xz(p, PAD) < PAD.r * PAD.r);

  // unlock tiles (the ones on this level)
  const on = target(p, visibleTiles());
  player.onTile = on;
  // The present tile at her house is never done, and needs no holding: standing on it, each $100 leaves another
  // present at her door (so no Buy button comes up there, and no ring).
  const gift = !on && !level.down && onPresentTile(p);
  setTip(on ? on.tip : gift ? PRESENT.tip : binTip(p) ?? stationTip(p));
  const forSale = !!on && !locked(on) && !on.done;
  updBuy(forSale, dt, forSale ? on!.paid / on!.cost : 0);
  updBins(dt);
  if (gift || (forSale && buyHeld())) {
    paymentTurn(gameSession(), player.entity!, dt, on, !gift,
      () => applyUnlock(on!.id), {
        paid(ratio) {
          pay(ratio);
          if (Math.random() < 0.5) {
            const b = newBill(0); b.position.set(p.x, p.y + 0.75, p.z); scene.add(b);
            fly(b, () => V(p.x, p.y + 0.75, p.z), 0.22, 0.6, () => discard(b));
          }
        },
        completed() {
          if (on) { player.onTile = null; setTip(null); }
          else showGifts(1, false);
          save();
        },
        redraw() { if (on) redrawTile(on); else redrawPresentTile(); },
      });
  }

  updLook(dt);
  player.g.rotation.y = player.h;
  animPerson(player.g, player.moving, dt, player.back.n > 0);
  footsteps();
  player.back.layout(player.h);
}

/** A footstep each time a foot comes down: on boards (at deck height), or on the ground in its season. */
let stepsTaken = 0;
function footsteps() {
  const n = player.moving ? Math.floor(player.g.phase / Math.PI) : 0;
  // boards (and the harbor's), or the cellar's packed earth (which sounds much the same), or the ground in its season
  if (n > stepsTaken) step(level.down || Math.abs(playerPosition.y - FY) < 0.05 || onHarbor(playerPosition) ? 'wood' : current());
  stepsTaken = n;
}
