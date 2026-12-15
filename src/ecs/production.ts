import { lateHandover, marketLeftovers, receiveMarket } from './handover';
import { createTraffic, counterKeys, windows, type WindowId } from './traffic';
import { createDining } from './dining';
import { playerStations, toss } from './stations';
import { trait, type Entity } from '../vendor/koota/index';
import type { Session } from './session';
import { type Start } from './market';
import capacities from './stations.json' with { type: 'json' };
import { gear, gearTurn, Gear, type GearKind, fishery, hook } from './fishing';
import { CounterState, Lineup, Kitchen } from './service';
import { Crop } from './farm';
import { createFarm } from './terraces';
import { Stage, Upgrades } from './progress';
export const Station = trait({ key: '' });
export type Stores = Record<keyof typeof capacities, Entity>;
export function production(session: Session, player: Entity, stores: Stores, options: Start) {
  const { world: w } = session;
  const stage = w.get(Stage)!,
    upgrades = w.get(Upgrades)!,
    kitchen = w.get(Kitchen)!;
  const farm = createFarm(session, stores);
  const playerTurn = playerStations(session, player, stores);
  const training = () => 1.15 ** upgrades.training;
  const counters = (key: WindowId) => stores[key].get(CounterState)!;
  const guard = () => {
    if (!session.active) throw Error('Session ended');
  };
  for (const key of counterKeys) {
    const { price, patience, maxQ } = windows[key];
    const store = stores[key];
    store.add(CounterState, Lineup);
    Object.assign(counters(key), {
      price,
      patience,
      maxQ,
      enabled: key === 'counter' || (key === 'sled' && options.sled === true),
    });
  }
  if (options.arrivalDelay !== undefined) counters('counter').spawnT = options.arrivalDelay;
  const fleet = fishery(session, stores.pile);

  const traffic = createTraffic(session, player, stores);
  const { order, close } = traffic;
  function handover() {
    receiveMarket(w, stores, marketLeftovers(stores));
  }
  const dining = createDining(session, stores);
  const { moreSeats, addChef, tables, garden, diner, seats } = dining;
  function open(live = false) {
    guard();
    if (kitchen.built) return;
    close('counter');
    close('sled');
    stage.n = 2;
    dining.open();
    farm.plantPatch();
    if (!live) handover();
  }
  function restaurant(dt: number) {
    if (!kitchen.built) return;
    lateHandover(w, stores, handover);
    dining.restaurant(dt);
  }
  return {
    controls: {
      toss: () => toss(session, player),
      install(kind: GearKind) {
        guard();
        return gear(w, kind);
      },
      open,
      handover,
      diner,
      hireFarmer: farm.hireFarmer,
      hirePorter: farm.hirePorter,
      plantTerrace: farm.plantTerrace,
      tables,
      moreSeats,
      addChef,
      order,
      close,
      get plots() {
        return w.query(Crop);
      },
      seats,
      setWindow(key: WindowId, enabled: boolean) {
        guard();
        if (enabled) counters(key).enabled = true;
        else close(key);
      },
    },
    hasFarmer: farm.hasFarmer,
    playerTurn,
    systems: {
      fleet,
      auto(dt: number) {
        for (const e of w.query(Gear))
          gearTurn(
            w,
            e,
            dt,
            training(),
            (at) => hook(w, stores.pile, at, e.get(Gear)!.kind === 'net') !== undefined,
          );
      },
      rice: farm.rice,
      garden,
      restaurant,
      traffic,
    },
  };
}
