import type { Entity } from '../vendor/koota/index';
import type { Session } from './session';
import type { Stores } from './production';
import { Farm, Crop, Farmer, RicePorter, PlotKey, growCrop, farmerTurn, porterTurn } from './farm';
import { Upgrades } from './progress';
import { multiplier } from './economy';
import { serving } from './service';
import { SPAWN_EVERY } from './dining';
import { TransferTimer, spawnActor, backpack } from './crew';
import { Stack, select, deposit, occupancy, room } from './inventory';
import { locate } from './workers';
import { approach, Pose, Locomotion } from './motion';

const ROWS = 6,
  COLS = 3,
  CELL = 1.3;
function farmLayout({ PATH_X, TERRACES, TERRACE_Z, FARM_DOOR, HALL_BOX }: Session['layout']) {
  function spot(i: number, r: number, k: number) {
    const t = TERRACES[i],
      cx = (t.x0 + t.x1) / 2,
      cz = (TERRACE_Z.z0 + TERRACE_Z.z1) / 2;
    return { x: cx + (k - 1) * CELL, z: cz + (r - (ROWS - 1) / 2) * CELL, y: t.top };
  }
  const patch = [3, 4, 5].flatMap((r) => [1, 2].map((k) => spot(0, r, k)));
  const x = (PATH_X.x0 + PATH_X.x1) / 2;
  const doorZ = (FARM_DOOR.z0 + FARM_DOOR.z1) / 2;
  const stack = { x, z: -0.6, y: 0.06 };
  return {
    spot,
    patch,
    stack,
    home: { x, z: TERRACE_Z.z1 + 0.8 },
    stand: { x, z: stack.z - 0.85 },
    toPot: [
      { x, z: doorZ },
      { x: HALL_BOX.x0 + 0.6, z: doorZ },
      { x: -6.8, z: 1.45 },
      { x: -2.6, z: 1.05 - 0.1 },
    ],
  };
}

interface FarmView {
  grown(plot: Entity): void;
  harvested(plot: Entity, item: Entity): void;
  moved(item: Entity, to: Entity): void;
}

export function createFarm(session: Session, stores: Pick<Stores, 'stack' | 'pot'>, view?: FarmView) {
  const { world: w, layout } = session;
  const farm = w.get(Farm)!,
    levels = w.get(Upgrades)!;
  const map = farmLayout(layout);
  const { spot, patch, home, stand, toPot } = map;
  // The six starting clumps meet the initial demand at five stars. Only planted terraces benefit from fertilizer.
  const patchSeconds = (patch.length * serving.portions) / ((2 * 1.4) / SPAWN_EVERY);
  function guard() {
    if (!session.active) throw Error('Session ended');
  }
  function plant(at: ReturnType<typeof spot>, grow: number, fixed: boolean) {
    const e = w.spawn(Crop, PlotKey({ id: 'plot.' + at.x + '.' + at.z }));
    Object.assign(e.get(Crop)!, at, { grow, fixed });
    return e;
  }
  function plantPatch() {
    guard();
    if (farm.built) return [];
    farm.built = true;
    return patch.map((at, i) => plant(at, (i % 4) / 4, true));
  }
  function plantTerrace(i: number) {
    guard();
    if (!Number.isInteger(i) || !layout.TERRACES[i]) throw Error('Invalid terrace');
    if (farm.planted.includes(i)) return [];
    farm.built = true;
    farm.planted.push(i);
    const previous = w.query(Crop),
      created: Entity[] = [];
    for (let r = 0; r < ROWS; r++)
      for (let k = 0; k < COLS; k++) {
        const at = spot(i, r, k);
        const old = previous.find((e) => e.get(Crop)!.x === at.x && e.get(Crop)!.z === at.z);
        if (old !== undefined) old.get(Crop)!.fixed = false;
        else created.push(plant(at, ((r * COLS + k) % 4) / 4, false));
      }
    return created;
  }
  function ground(e: Entity) {
    const p = e.get(Pose)!;
    p.y = layout.groundY(p);
  }
  const hasFarmer = () => w.query(Farmer).length > 0;
  function hireFarmer() {
    guard();
    if (!farm.built || hasFarmer()) throw Error('Cannot hire farmer');
    const e = w.spawn(Farmer);
    locate(e, home, 2.6);
    ground(e);
    return e;
  }
  function hirePorter() {
    guard();
    if (!farm.built || w.query(RicePorter).length) throw Error('Cannot hire rice porter');
    const e = spawnActor(w, 'worker.rice-porter');
    locate(e, stand, 3.3);
    ground(e);
    return e;
  }
  function transfer(from: Entity, to: Entity, arc: number) {
    const item = select(from);
    if (item === undefined || !deposit(w, item, to, 0.25, arc, from)) return false;
    view?.moved(item, to);
    return true;
  }
  function rice(dt: number) {
    if (!farm.built) return;
    const crew = multiplier('crew', levels.crew);
    const terraceRate = multiplier('fertilizer', levels.fertilizer) / 30;
    const cells = w.query(Crop);
    for (const e of cells) if (growCrop(e, dt, 1 / patchSeconds, terraceRate)) view?.grown(e);
    for (const e of w.query(Farmer, Pose, Locomotion)) {
      farmerTurn(w, e, dt, crew, cells, stores.stack, home, view?.harvested);
      ground(e);
    }
    for (const e of w.query(RicePorter, Pose, Locomotion)) {
      const motion = e.get(Locomotion)!,
        pack = backpack(e);
      motion.speed = 3.3 * Math.min(2, crew);
      porterTurn(e, e.get(TransferTimer)!, dt, crew, {
        move: (p) => approach(e.get(Pose)!, motion, p, dt),
        face: () => {
          motion.h = 0;
        },
        path: (out) => (out ? toPot.slice() : toPot.slice().reverse().slice(1).concat(stand)),
        landed: () => stores.stack.get(Stack)!.landed.length,
        full: () => !room(pack),
        carried: () => occupancy(pack),
        pick: () => transfer(stores.stack, pack, 0.7),
        drop: () => transfer(pack, stores.pot, 0.8),
      });
      ground(e);
    }
  }
  return { map, plantPatch, plantTerrace, hasFarmer, hireFarmer, hirePorter, rice };
}
