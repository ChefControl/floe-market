import { cellarShop } from './cellarShop';
import type { Ing } from './fight';
import { OFFER, repairPayment, inferLessons } from './personal';
import { fightSystem } from './fight';
import { charge, ladderTurn, returnBall } from './personal';
import { type Entity } from '../vendor/koota/index';
import { type Session } from './session';
import { type Stores, type production } from './production';
import { type SaveData, migrate, snapshot } from './snapshot';
import { type ModId, MOD, nextCost } from './economy';
import { Unlock, personal, LESSONS, STARTER_RICE, SEASON_LEN } from './personal';
import { Stage, Reviews, SeasonState, Till, Upgrades, Wallet, payments } from './progress';
import { Kitchen, CounterState } from './service';
import {
  Cargo,
  cargo,
  StockCapacity,
  Stack,
  select,
  room,
  deposit,
  occupancy,
  withdraw,
  type CargoKind,
} from './inventory';
import { Control, Locomotion, teleport } from './motion';
import { Runner, backpack, spawnActor, TransferTimer } from './crew';
import { Farmer, porterTurn, Farm, PlotKey, Crop } from './farm';

import { Gear } from './fishing';
import catalogue from './upgrades.json' with { type: 'json' };
import { Pose, approach } from './motion';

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
    owner = personal(w),
    wallet = w.get(Wallet)!,
    account = payments(w);
  const season = w.get(SeasonState)!,
    till = w.get(Till)!,
    pack = backpack(player),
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
  function fill(store: Entity, n: number, kind: CargoKind, value?: number, mush = false) {
    while (n > 0 && room(store)) {
      if (!deposit(w, cargo(w, kind, value, mush), store)) throw Error('Restore rejected');
      n--;
    }
    return n;
  }
  function cash(store: Entity, unit: number, n: number) {
    while (n > 0 && room(store) && occupancy(store) < 60) {
      const v = Math.min(unit, n);
      fill(store, 1, 'bill', v);
      n -= v;
    }
    if (n) select(store, 'bill')!.get(Cargo)!.value! += n;
  }
  function plant(i: number) {
    const farm = w.get(Farm)!;
    if (farm.planted.includes(i)) return;
    farm.planted.push(i);
    const t = layout.TERRACES[i],
      cx = (t.x0 + t.x1) / 2,
      cz = (layout.TERRACE_Z.z0 + layout.TERRACE_Z.z1) / 2;
    for (let r = 0; r < 6; r++)
      for (let j = 0; j < 3; j++) {
        const x = cx + (j - 1) * 1.3,
          z = cz + (r - 2.5) * 1.3;
        const old = service.plots.find((e) => e.get(Crop)!.x === x && e.get(Crop)!.z === z);
        if (old) {
          old.get(Crop)!.fixed = false;
          continue;
        }
        const e = w.spawn(Crop, PlotKey({ id: 'plot.' + x + '.' + z }));
        Object.assign(e.get(Crop)!, { x, z, y: t.top, grow: ((r * 3 + j) % 4) / 4 });
        service.plots.push(e);
      }
  }
  let porter: Entity | undefined;
  const start = { x: -11.7, z: -1.45 };
  function carry(dt: number) {
    if (porter === undefined) return;
    const e = porter,
      m = e.get(Locomotion)!,
      bag = backpack(e),
      speed = 1.15 ** levels.crew;
    m.speed = 3.3 * Math.min(2, speed);
    const path = [
      { x: -11.7, z: 3.2 },
      { x: -9.4, z: 3.2 },
      { x: -6.8, z: 1.45 },
      { x: -2.6, z: 1.05 - 0.1 },
    ];
    function move(from: Entity, to: Entity, arc: number) {
      const item = select(from);
      return item !== undefined && deposit(w, item, to, 0.25, arc, from);
    }
    porterTurn(e, e.get(TransferTimer)!, dt, speed, {
      move: (q) => approach(e.get(Pose)!, m, q, dt),
      face: () => {
        m.h = 0;
      },
      path: (out) => (out ? path : path.reverse().slice(1).concat(start)),
      landed: () => s.stack.get(Stack)!.landed.length,
      carried: () => occupancy(bag),
      full: () => !room(bag),
      pick: () => move(s.stack, bag, 0.7),
      drop: () => move(bag, s.pot, 0.8),
    });
  }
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
    if (!staging()) return;
    transition.t += dt;
    if (transition.cross) {
      if (transition.t >= 1.7 && !layout.level.down) floor(true);
      if (transition.t >= 5.6) control.held = false;
    }
    if (transition.t >= transition.duration) transition.duration = 0;
  }
  function apply(id: string, silent = false) {
    switch (id) {
      case 'pack':
        pack.get(StockCapacity)!.limit = 14;
        break;
      case 'boots':
        player.get(Locomotion)!.speed = 5.8;
        break;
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
        if (!silent) Object.assign(transition, { duration: 6.6, t: 0, cross: false });
        service.open(!silent);
        layout.beach.open = true;
        if (!silent)
          for (let i = 0; i < STARTER_RICE; i++) deposit(w, cargo(w, 'rice'), s.pot, 1.2 + i * 0.1, 0.5);
        break;
      case 'paddy':
      case 'plot2':
      case 'plot3':
        plant(['paddy', 'plot2', 'plot3'].indexOf(id));
        break;
      case 'farmer':
        service.hireFarmer();
        break;
      case 'porter':
        porter = spawnActor(w, 'worker.rice-porter');
        porter.add(Pose, Locomotion);
        Object.assign(porter.get(Pose)!, start);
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
          till.till += wallet.money;
          wallet.money = 0;
          control.held = true;
          Object.assign(transition, { duration: 6.2, t: 0, cross: true });
        }
        break;
      case 'buyout':
        if (!silent) Object.assign(transition, { duration: 6.2, t: 0, cross: false });
        fight.buyOut();
        till.boughtOut = true;
        if (till.till) {
          account.addMoney(till.till);
          till.till = 0;
        }
        break;
    }
  }
  function unlockStars() {
    const rating = Math.round((reviews.reduce((n, v) => n + v, 0) + (20 - reviews.length) * 3) / 2) / 10;
    for (const { tile, def } of tiles) if (def.stars && rating >= def.stars) tile.open = true;
  }
  function restore(saved: SaveData) {
    account.restoreBalance(saved.money, saved.best);
    Object.assign(owner.look, saved.look);
    owner.gifts.n = saved.presents;
    owner.gifts.paid = saved.presentPaid;
    owner.offer.answer = saved.fugu as 0 | 1 | 2;
    for (const lesson of LESSONS) if (saved.learnt?.includes(lesson)) owner.learnt.add(lesson);
    layout.beach.best = saved.matkot ?? 0;
    Object.assign(season, { i: saved.season, from: saved.season, t: saved.seasonT, k: 1 });
    reviews.push(...saved.reviews);
    for (const { tile } of tiles) {
      const t = saved.tiles.find((x) => x.id === tile.key);
      if (!t) continue;
      tile.open = t.open;
      tile.paid = t.paid;
      if (t.done) {
        apply(t.id, true);
        tile.done = true;
      }
    }
    Object.assign(levels, saved.mods);
    const prices = priced();
    unlockStars();
    fill(pack, saved.back, 'fish');
    fill(pack, saved.backRice, 'rice');
    if (k.built) {
      const count = Math.min(k.belt.length, saved.plates),
        extra = saved.plates - count;
      for (let j = 0; j < count; j++) k.belt[j] = cargo(w, 'plate', prices.plate);
      fill(s.pile, saved.pile + fill(s.tray, saved.fish + extra, 'fish'), 'fish');
      fill(s.stack, saved.field + fill(s.pot, saved.rice + extra, 'rice'), 'rice');
      cash(s.register, prices.plate, saved.cash);
      fill(s.takeout, saved.boxes, 'box', prices.box);
      cash(s.boxCash, prices.box, saved.tcash);
    } else {
      fill(s.pile, saved.pile + (done('sled') ? 0 : saved.c2), 'fish');
      fill(s.counter, saved.c1, 'fish');
      cash(s.walkCash, prices.walk, saved.c1c);
      if (done('sled')) {
        fill(s.sled, saved.c2, 'fish');
        cash(s.sledCash, prices.sled, saved.c2c);
      } else account.restoreBalance(wallet.money + saved.c2c);
      account.restoreBalance(wallet.money + saved.tcash);
    }
    till.till = saved.till ?? 0;
    if (stage.n === 3) {
      fight.resetFight(fight.fightFrom(saved.ring));
      fight.owedPractice(!!saved.learnt?.includes('gong'));
      till.boughtOut = fight.F.boughtOut;
      for (const entry of tiles)
        if (entry.def.stage === 3 && !entry.def.gold) shop.syncRingTile(shopTile(entry));
      if (saved.till === null && !fight.F.boughtOut) {
        const won =
          (fight.F.practice ? 0 : fight.PRACTICE.prize) +
          fight.BOSSES.slice(0, fight.F.beaten).reduce((a, b) => a + b.prize, 0);
        const keep = (won + (fight.nextBoss()?.prize ?? 0)) * fight.CHIP;
        if (wallet.money > keep) {
          till.till = wallet.money - keep;
          account.restoreBalance(keep);
        }
      }
      for (const key of ['rice', 'fish', 'rrice', 'cfish', 'mush', 'bowl', 'mbowl'] as const)
        fill(pack, saved.hands[key], key === 'mbowl' ? 'bowl' : key, undefined, key === 'mbowl');
      if (saved.level) floor(true, true);
    }
    tiles.forEach(({ tile }) => repairPayment(tile));
    inferLessons(saved.learnt, owner.learnt, stage.n, tiles, levels, fight.F);
  }
  if (raw !== undefined) restore(migrate(raw));
  function purchase(id: string, amount: number) {
    ensure();
    const entry = tiles.find((t) => t.def.id === id);
    if (!entry || !Number.isSafeInteger(amount) || amount <= 0) return false;
    const { tile, def } = entry;
    if (staging() || control.held || (def.needs === 'roulette' && !layout.casinoBoat.docked)) return false;
    if (def.stage !== 3 && !def.always && !def.shown && !def.gold) {
      const visible = tiles
        .filter(
          ({ def: d, tile: t }) =>
            !t.done && !d.always && !d.shown && !d.gold && d.stage === stage.n && (!d.needs || done(d.needs)),
        )
        .slice(0, 2);
      if (!visible.includes(entry)) return false;
    }
    if (id.startsWith('runner') && w.query(Runner).length >= 3) return false;
    if (
      tile.done ||
      (!def.everywhere && def.stage !== stage.n) ||
      (def.needs && !done(def.needs)) ||
      (def.stars && !tile.open)
    )
      return false;
    if (
      def.gold &&
      def.stage !== 3 &&
      (tiles.some((t) => t.def.stage === stage.n && !t.def.gold && !t.def.always && !t.tile.done) ||
        (stage.n === 2 && owner.offer.answer !== 2))
    )
      return false;
    if (def.stage === 3) {
      if (
        !layout.level.down ||
        fight.F.beaten < (beats[id] ?? 0) ||
        ((id === 'washer' || id === 'salter') && fight.practiceDue())
      )
        return false;
      if (!def.gold) {
        if (amount < tile.cost || wallet.money < tile.cost) return false;
        const t = shopTile(entry);
        account.debit(t.cost);
        t.done = true;
        shop.ringUnlock(t);
        return true;
      }
      if (fight.F.boughtOut) return false;
    } else if (layout.level.down) return false;
    const cost = Math.min(tile.cost - tile.paid, amount);
    if (cost <= 0 || wallet.money < cost) return false;
    if (id === 'farmer' && w.query(Farmer).length) return false;
    if ((id === 'turret' || id === 'net') && w.query(Gear).some((e) => e.get(Gear)!.kind === id)) return false;
    charge(w, tile, cost, () => apply(id));
    return true;
  }
  function buyMod(id: ModId) {
    ensure();
    if (staging() || control.held || !Object.prototype.hasOwnProperty.call(MOD, id)) return false;
    const m = MOD[id],
      n = levels[id],
      cost = nextCost(id, n);
    if (
      (m.stage === 3
        ? !layout.level.down || Math.ceil((n + 1) / 2) > fight.F.beaten
        : layout.level.down || m.stage !== stage.n) ||
      cost === null ||
      cost > wallet.money ||
      (m.needs && !done(m.needs)) ||
      (m.shed && !layout.shedYard.open)
    )
      return false;
    account.debit(cost);
    levels[id]++;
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
  const r = owner.rally;
  function play() {
    ensure();
    if (
      control.held ||
      stage.n < 2 ||
      layout.level.down ||
      ![1, 2].includes(season.i) ||
      r.state !== 'idle' ||
      Math.hypot(p.x - 10.6, p.z + 11.3) >= 0.95
    )
      return false;
    Object.assign(r, { state: 'serve', n: 0, T: 1.15, t: 0, over: 0 });
    control.held = true;
    return true;
  }
  function miss() {
    layout.beach.best = Math.max(layout.beach.best, r.n);
    r.state = 'missed';
    r.t = 0;
  }
  function swing() {
    ensure();
    if (r.state !== 'toYou') return false;
    if (!returnBall(w)) {
      miss();
      return false;
    }
    r.state = 'toHim';
    r.t = 0;
    return true;
  }
  function beach(dt: number) {
    layout.beach.open = stage.n >= 2;
    if (r.state === 'idle') return;
    r.t += dt;
    if ((r.state === 'serve' && r.t >= 0.8) || (r.state === 'toHim' && r.t >= r.T)) {
      r.state = 'toYou';
      r.t = 0;
    } else if (r.state === 'toYou' && r.T - r.t < -0.07) miss();
    else if (r.state === 'missed' && (r.over += dt) >= 1.4) {
      r.state = 'idle';
      control.held = false;
    }
  }
  const enc = owner.encounter;
  function offer(dt: number) {
    if (enc.exit > 0) {
      enc.exit = Math.max(0, enc.exit - dt);
      if (!enc.exit) control.held = false;
      return;
    }
    if (enc.asking) {
      const prev = enc.elapsed;
      enc.elapsed += dt;
      if (prev < OFFER.stand && enc.elapsed >= OFFER.stand) {
        teleport(session, player, { x: layout.HATCH_AT.x - 0.5, z: layout.HATCH_AT.z + 2.1, y: 0.15 });
        player.get(Locomotion)!.h = Math.atan2(0.5, -2.1);
      }
      return;
    }
    if (stage.n !== 2 || staging() || owner.offer.answer === 2 || enc.asking || control.held) return;
    if (tiles.some((t) => t.def.stage === 2 && !t.def.gold && !t.def.always && !t.tile.done)) return;
    const d = Math.hypot(p.x - layout.HATCH_AT.x, p.z - layout.HATCH_AT.z);
    if (d > (owner.offer.answer === 0 ? 2.6 : 1)) enc.armed = true;
    enc.waiting = owner.offer.answer === 0;
    if (!enc.armed) return;
    if (enc.waiting) {
      if (d >= 1.7) return;
    } else if (d >= 0.6) {
      enc.standT = 0;
      return;
    } else if ((enc.standT += dt) <= 0.8) return;
    enc.elapsed = 0;
    enc.peek = owner.offer.answer === 0;
    enc.talkAt = OFFER.begin + (enc.peek ? OFFER.peek : OFFER.night + OFFER.talk);
    enc.asking = control.held = true;
  }
  function nightfall(wait: boolean) {
    ensure();
    if (!enc.asking || !enc.peek || enc.elapsed < enc.talkAt) return false;
    enc.peek = false;
    if (wait) enc.talkAt = enc.elapsed + OFFER.night + OFFER.talk;
    else {
      enc.exit = 1;
      enc.asking = enc.armed = false;
    }
    return true;
  }
  function answer(yes: boolean) {
    ensure();
    if (!enc.asking || enc.peek || enc.elapsed < enc.talkAt || owner.offer.answer === 2 || stage.n !== 2)
      return false;
    owner.offer.answer = yes ? 2 : 1;
    enc.asking = enc.armed = enc.waiting = false;
    enc.exit = yes ? OFFER.accept : OFFER.decline;
    enc.standT = 0;
    return true;
  }
  return {
    staging,
    done,
    stepStage,
    offer,
    offerPlaying: () => enc.asking || enc.exit > 0,
    house(dt: number) {
      if (layout.level.down || control.held || Math.abs(p.x - 20.3) >= 0.7 || Math.abs(p.z - 7.6) >= 0.7)
        return;
      const g = owner.gifts;
      g.timer -= dt;
      while (wallet.money > 0 && g.timer <= 0) {
        g.timer += 0.03;
        charge(w, g, Math.min(3, wallet.money, g.cost - g.paid), () => {
          g.paid = 0;
          g.n++;
        });
      }
      g.timer = Math.max(0, g.timer);
    },
    carry,
    beach,
    ladder,
    stars: unlockStars,
    advanceSeason(dt: number) {
      season.t += dt;
      if (season.t >= SEASON_LEN) {
        season.t -= SEASON_LEN;
        season.from = season.i;
        season.i = (season.i + 1) % 4;
        season.k = 0;
      }
      season.k = Math.min(1, season.k + dt / 6);
    },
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
      purchase,
      buyMod,
      floor: (down: boolean) => floor(down),
      play,
      swing,
      nightfall,
      answer,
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
