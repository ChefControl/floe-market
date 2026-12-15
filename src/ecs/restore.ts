import { offerVisit } from './offerVisit';
import { advanceStage, returnTill, startStage } from './stageTransition';
import { restoreWorld } from './restoreWorld';
import {
  equipPlayer,
  buyLevel,
  buyMenu,
  near,
  paymentTurn,
  position,
  shopPad,
  SQUARE_HALF,
  target,
  visible,
} from './commerce';
import { project } from './project';
import { cellarShop } from './cellarShop';
import type { Ing } from './fight';
import { inferLessons } from './personal';
import { fightSystem } from './fight';
import { rallySystem } from './rally';
import { ladderTurn } from './personal';
import { type Entity } from '../vendor/koota/index';
import { type Session } from './session';
import { type Stores, type production } from './production';
import { type SaveData, migrate, snapshot } from './snapshot';
import { type ModId, MOD } from './economy';
import { Unlock, personal, LESSONS } from './personal';
import { starterRice } from './handover';
import { Stage, Reviews, Upgrades } from './progress';
import { Kitchen, CounterState } from './service';
import { Cargo, cargo, Stack, room, deposit, withdraw } from './inventory';
import { Control, teleport } from './motion';
import { backpack } from './crew';

import catalogue from './upgrades.json' with { type: 'json' };
import { Pose } from './motion';

export function progress(
  session: Session,
  player: Entity,
  s: Stores,
  service: ReturnType<typeof production>['controls'],
  hire: () => unknown,
  raw: unknown,
) {
  const { world: w, layout } = session;
  const fight = fightSystem(session);
  const stage = w.get(Stage)!,
    k = w.get(Kitchen)!,
    levels = w.get(Upgrades)!,
    owner = personal(w);
  const pack = backpack(player),
    reviews = w.get(Reviews)!;
  const ensure = () => {
    if (!session.active) throw Error('Session ended');
  };
  const tiles = catalogue.map((def) => {
    const tile = w.spawn(Unlock).get(Unlock)!;
    tile.key = def.id;
    tile.cost = def.cost;
    return { tile, def };
  });
  const shop = cellarShop(fight);
  function shopTile(entry: (typeof tiles)[number]) {
    return Object.assign(entry.tile, { id: entry.def.id, line: entry.def.line as Ing | undefined });
  }
  const beats: Record<string, number> = {
    bed: 1,
    steam: fight.UPS.rice.beat,
    smoke: fight.UPS.fish.beat,
    shelves: fight.UPS.mush.beat,
    slide: fight.SLIDE_BEAT,
    fastslide: fight.FAST_BEAT,
    mama: fight.MAMA_BEAT,
    hall: fight.BOSSES.length,
    buyout: fight.BOSSES.length,
  };
  for (const [id, h] of Object.entries(fight.HIRES)) beats[id] = h.beat;
  fight.TIER_BEAT.forEach((v, i) => (beats['tier' + i] = v));
  const done = (id: string) => tiles.some((t) => t.tile.key === id && t.tile.done);
  const priced = () => paintPrices(w, s);
  function floor(down: boolean, restore = false) {
    ensure();
    if (stage.n !== 3) throw Error('Cellar closed');
    if (!restore && layout.level.down !== down) {
      const record = fight.F;
      for (const item of pack.get(Stack)!.landed.slice()) {
        const kind = item.get(Cargo)!.kind;
        const to = kind === 'rice' ? s.stack : s.pile;
        if (down && room(to)) deposit(w, item, to, 0, 0, pack);
        else if (withdraw(pack, item)) {
          if (!down) {
            if (kind === 'bowl' && record.counter.length < fight.COUNTER_CAP) {
              fight.returnBowl(item);
              continue;
            }
            const key =
              kind === 'rrice' ? 'rice' : kind === 'cfish' ? 'fish' : kind === 'mush' ? 'mush' : undefined;
            if (key && fight.toLedge(key, item)) continue;
          }
          item.destroy();
        }
      }
    }
    layout.level.down = down;
    const land = layout.LANDING;
    teleport(
      session,
      player,
      down
        ? { x: land.x1 - 1.2 - 0.75 - 0.9, y: layout.CELLAR_Y, z: (land.z0 + land.z1) / 2 + 0.4 }
        : { x: layout.HATCH_AT.x, y: 0.15, z: layout.HATCH_AT.z + 1.2 },
    );
    owner.ladder.armed = false;
  }
  const transition = owner.transition;
  const staging = () => transition.duration > 0;
  function stepStage(dt: number) {
    advanceStage(session, player, dt, service.handover, () => floor(true));
  }
  function apply(id: string, silent = false) {
    equipPlayer(player, id);
    switch (id) {
      case 'runner':
      case 'runner2':
      case 'runner3':
        hire();
        break;
      case 'turret':
      case 'net':
        service.install(id);
        break;
      case 'sled':
        service.setWindow('sled', true);
        break;
      case 'sushi':
        if (!silent) startStage(session, player, 'sushi');
        service.open(!silent);
        layout.beach.open = true;
        if (!silent) starterRice(w, s.pot);
        break;
      case 'paddy':
      case 'plot2':
      case 'plot3':
        service.plantTerrace(['paddy', 'plot2', 'plot3'].indexOf(id));
        break;
      case 'farmer':
        service.hireFarmer();
        break;
      case 'porter':
        service.hirePorter();
        break;
      case 'chef':
      case 'chef3':
        service.addChef();
        break;
      case 'tables':
      case 'tables2':
        service.tables(id === 'tables' ? 0 : 1);
        break;
      case 'seats':
        service.moreSeats();
        break;
      case 'premium':
        k.premium = true;
        priced();
        break;
      case 'kiosk':
        layout.kioskBooth.open = layout.shedYard.open = true;
        service.setWindow('takeout', true);
        break;
      case 'roulette':
        layout.casinoBoat.open = true;
        layout.casinoBoat.docked = silent;
        break;
      case 'dohyo':
        stage.n = 3;
        if (!silent) {
          fight.resetFight();
          fight.F.practice = fight.F.quiet = true;
          startStage(session, player, 'dohyo');
        }
        break;
      case 'buyout':
        if (!silent) startStage(session, player, 'buyout');
        fight.buyOut();
        returnTill(session);
        break;
    }
  }
  function unlockStars() {
    const rating = Math.round((reviews.reduce((n, v) => n + v, 0) + (20 - reviews.length) * 3) / 2) / 10;
    for (const { tile, def } of tiles) if (def.stars && rating >= def.stars) tile.open = true;
  }
  function restore(saved: SaveData) {
    restoreWorld(session, player, s, fight, tiles.map(shopTile), saved, {
      unlock: (tile) => apply(tile.id, true),
      price() {
        const prices = priced();
        unlockStars();
        return prices.plate;
      },
      plates(n, unit) {
        const count = Math.min(k.belt.length, n);
        for (let i = 0; i < count; i++) k.belt[i] = cargo(w, 'plate', unit);
        return n - count;
      },
      ring: (source) => fight.resetFight(fight.fightFrom(source)),
      syncRing() {
        for (const entry of tiles)
          if (entry.def.stage === 3 && !entry.def.gold) shop.syncRingTile(shopTile(entry));
      },
      below: () => floor(true, true),
      lessons() {
        for (const lesson of LESSONS) if (saved.learnt?.includes(lesson)) owner.learnt.add(lesson);
        inferLessons(saved.learnt, owner.learnt, stage.n, tiles, levels, fight.F);
      },
    });
  }
  if (raw !== undefined) restore(migrate(raw));
  const sales = tiles.map(({ tile, def }) =>
    project(
      {
        ...def,
        ...position(session, def.id),
        half: def.id === 'dohyo' ? 1 : def.gold ? 1.3 : 1,
        menu: def.stage === 3 && !def.gold ? 'bench' : undefined,
        beat: beats[def.id],
        spar: def.id === 'washer' || def.id === 'salter',
      },
      tile,
    ),
  );
  const conditions = () => ({
    stage: stage.n,
    staging: staging(),
    beaten: fight.F.beaten,
    practiceDue: fight.practiceDue(),
    docked: layout.casinoBoat.docked,
    accepted: owner.offer.answer === 2,
  });
  function commerce(dt: number, buyHeld: boolean) {
    if (!buyHeld) {
      paymentTurn(session, player, dt, null, false, () => {});
      return;
    }
    const statue = sales.find((t) => t.id === 'korki')!;
    if (!statue.done) Object.assign(statue, position(session, 'korki'));
    const on = target(p, visible(sales, conditions()));
    if (on?.id === 'buyout' && fight.F.boughtOut) return;
    paymentTurn(session, player, dt, on, buyHeld, () => apply(on!.id));
  }
  const bench = shopPad(session, 3);
  function buyFromMenu(id: string) {
    ensure();
    if (control.held || !layout.level.down || !near(p, bench, SQUARE_HALF)) return false;
    const tile = sales.find((t) => t.id === id);
    if (!tile) return false;
    return buyMenu(session, tile, sales, conditions(), () => {
      const record = shopTile(tiles.find((t) => t.def.id === id)!);
      shop.ringUnlock(record);
      shop.syncRingTile(record);
    });
  }
  function buyMod(id: ModId) {
    ensure();
    if (staging() || control.held || !Object.prototype.hasOwnProperty.call(MOD, id)) return false;
    if (!near(p, shopPad(session, MOD[id].stage, MOD[id].shed), SQUARE_HALF)) return false;
    if (!buyLevel(session, id, fight.F.beaten, done)) return false;
    priced();
    return true;
  }
  const control = player.get(Control)!,
    p = player.get(Pose)!;
  function ladder(dt: number) {
    if (stage.n !== 3 || staging()) return;
    const down = layout.level.down,
      land = layout.LANDING;
    const pad = down ? { x: land.x1 - 1.2 - 0.75, z: (land.z0 + land.z1) / 2 } : layout.HATCH_AT;
    ladderTurn(
      w,
      dt,
      (p.x - pad.x) ** 2 + (p.z - pad.z) ** 2 < (down ? 0.6 : 0.55) ** 2,
      down,
      !control.held,
      () => {
        control.held = true;
      },
      (next) => floor(next),
      () => {
        control.held = false;
      },
    );
  }
  const { play, swing, cancelRally, beach } = rallySystem(session, player);
  const visit = offerVisit(session, player);
  return {
    staging,
    done,
    stepStage,
    offer: visit.tick,
    offerPlaying: visit.playing,
    commerce,
    beach,
    ladder,
    stars: unlockStars,
    commands: {
      fight: new Proxy(fight, {
        get(target, key) {
          ensure();
          const fn = Reflect.get(target, key);
          return typeof fn === 'function'
            ? (...args: unknown[]) => {
                ensure();
                return Reflect.apply(fn, target, args);
              }
            : fn;
        },
      }),
      snapshot: (time: number) => snapshot(session, player, s, time),
      buyFromMenu,
      buyMod,
      floor: (down: boolean) => floor(down),
      play,
      swing,
      cancelRally,
      nightfall: visit.nightfall,
      answer: visit.answer,
    },
  };
}

function paintPrices(w: Session['world'], s: Stores) {
  const m = w.get(Upgrades)!,
    fish = 1.25 ** m.fillets,
    k = 1.25 ** m.specials * (w.get(Kitchen)!.premium ? 1.6 : 1);
  const walk = (s.counter.get(CounterState)!.price = Math.round(4 * fish));
  const sled = (s.sled.get(CounterState)!.price = Math.round(6 * fish));
  const box = (s.takeout.get(CounterState)!.price = Math.round(350 * k));
  return { walk, sled, box, plate: Math.round(300 * k) };
}
