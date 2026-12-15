import type { Entity } from '../vendor/koota/index';
import type { fightSystem, Ing, Carry } from './fight';
import { cellarPlan } from './cellarPlan';
import type { Session } from './session';
import { readyKind } from './ingredients';
import { backpack } from './crew';
import { Cargo, Stack, StockCapacity, cargo, deposit, room, contents, select, withdraw } from './inventory';
import { Control, Locomotion, Pose } from './motion';

type Point = { x: number; z: number };
const dist = (p: Point, q: Point) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2;
type Hooks = {
  receive: (e: Entity, k: Ing | 'bowl', i?: number) => void;
  send: (e: Entity, k: Ing | 'bowl' | 'discard', i?: number) => void;
};
export function kitchenHands(
  session: Session,
  player: Entity,
  f: ReturnType<typeof fightSystem>,
  hooks?: Hooks,
) {
  const { world: w, layout } = session,
    plan = cellarPlan(layout);
  const bag = backpack(player),
    timer = player.get(Control)!,
    pos = player.get(Pose)!;
  function forecast() {
    if (!layout.level.down) return null;
    const items = contents(bag),
      bowls = items.filter((g) => g.kind === 'bowl');
    const rows = f.ING.map((k) => ({ k, n: items.filter((g) => g.kind === readyKind[k]).length })).sort(
      (a, b) => b.n - a.n,
    );
    const carry: Carry | null = bowls.length
      ? { k: 'bowl', bowls: bowls.map((b) => b.mush) }
      : rows[0].n
        ? { ...rows[0], ready: true }
        : null;
    return {
      x: pos.x,
      z: pos.z,
      speed: player.get(Locomotion)!.speed,
      cap: Math.max(1, bag.get(StockCapacity)!.limit - items.length + (bowls.length || rows[0].n)),
      carry,
    };
  }
  function nearby(p: Point) {
    let best: { k: Ing; i: number } | null = null,
      d = Infinity;
    for (const k of f.inPot()) {
      const n = f.F.lines[k].n;
      for (let i = 0; i < n; i++) {
        const pad = plan.machinePad(k, i, n),
          r = dist(p, pad);
        if (r < pad.r ** 2 && r < d) {
          best = { k, i };
          d = r;
        }
      }
    }
    return best;
  }
  function hands(dt: number, p: Point = pos) {
    const { BIN_PADS, POT_PAD, COUNTER_PAD, BAR_PAD, machinePad, machineAt } = plan;
    const at = (pad: Point & { r: number }) => dist(p, pad) < pad.r ** 2;
    const pick = (yes: boolean) => {
      if (yes) timer.inReach = true;
      return yes && !timer.tossed;
    };
    timer.tPick -= dt;
    timer.tDrop -= dt;
    function receive(e: Entity, k: Ing | 'bowl', i?: number) {
      if (!deposit(w, e, bag, 0.22, 0.7)) throw Error('Cannot take ingredient');
      timer.tPick += 0.07;
      hooks?.receive(e, k, i);
    }
    function send(e: Entity, k: Ing | 'bowl' | 'discard', i?: number) {
      if (!withdraw(bag, e)) throw Error('Lost cellar item');
      if (k === 'bowl') {
        const first = bag.get(Stack)!.landed.find((x) => x.get(Cargo)!.kind === 'bowl') ?? e;
        f.serveBowl(e, first.get(Cargo)!.mush);
      } else if (k !== 'discard' && !(i === undefined ? f.toLedge(k, e) : f.fillMachine(k, i, e)))
        throw Error('Invalid cellar delivery');
      hooks?.send(e, k, i);
      if (k === 'discard') e.destroy();
    }
    for (const k of ['rice', 'fish'] as const)
      if (pick(at(BIN_PADS[k]))) {
        while (
          timer.tPick <= 0 &&
          room(bag) &&
          contents(bag).filter((m) => m.kind === k).length < f.lineRoom(k)
        )
          receive(cargo(w, k), k);
      }
    const here = nearby(p);
    if (here) {
      const k = here.k,
        line = f.F.lines[k],
        take = pick(true);
      const indices = Array.from({ length: line.n }, (_, i) => i)
        .filter((i) => k !== 'mush' || dist(p, machinePad(k, i, line.n)) < 1.6 ** 2)
        .sort((a, b) => dist(p, machineAt(k, a)) - dist(p, machineAt(k, b)));
      for (const i of indices) {
        const m = line.m[i];
        while (take && timer.tPick <= 0 && m && f.doneCount(k, m) > 0) {
          const swap = !room(bag),
            raw = select(bag, k);
          // A worker has first claim on a reserved slot. Keep both items where
          // they are until a real swap can commit without overfilling either side.
          if (swap && (k === 'mush' || raw === undefined || f.freeCount(k, m) + 1 <= m.coming)) break;
          const e = f.pickIngredient(k, i)!;
          if (swap) send(raw!, k, i);
          receive(e, k, i);
        }
      }
      if (k !== 'mush')
        for (const i of indices) {
          const m = line.m[i];
          while (m && timer.tDrop <= 0 && f.freeCount(k, m) > m.coming) {
            const e = select(bag, k);
            if (e === undefined) break;
            send(e, k, i);
            timer.tDrop += 0.07;
          }
        }
    }
    if (at(POT_PAD)) {
      for (const k of f.inPot())
        while (timer.tDrop <= 0 && f.F.pantry[k] < f.LEDGE_CAP) {
          const e = select(bag, readyKind[k]);
          if (e === undefined) break;
          send(e, k);
          timer.tDrop += 0.07;
        }
      f.playerAtPot(dt);
    }
    if (!f.F.slide && pick(at(COUNTER_PAD))) {
      while (timer.tPick <= 0 && f.F.counter.length) {
        if (!room(bag)) {
          const k = f.ING.find(
            (k) => f.F.pantry[k] >= f.LEDGE_CAP && select(bag, readyKind[k]) !== undefined,
          );
          if (!k) break;
          send(select(bag, readyKind[k])!, 'discard');
        }
        receive(f.pickUpBowl(), 'bowl');
      }
    }
    if (at(BAR_PAD))
      while (timer.tDrop <= 0 && f.F.stall.length < f.STALL_CAP) {
        const e = select(bag, 'bowl');
        if (e === undefined) break;
        send(e, 'bowl');
        timer.tDrop += 0.07;
      }
    timer.tPick = Math.max(0, timer.tPick);
    timer.tDrop = Math.max(0, timer.tDrop);
  }
  return { hands, nearby, forecast };
}
