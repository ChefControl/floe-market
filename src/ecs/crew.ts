import { definitionsFor } from './content';
import { trait, type World } from '../vendor/koota/index';
import type { Point, State } from '../runnerEcs';
import { CarriesPack, container, equip } from './inventory';
import { PorterTrip, RicePorter } from './farm';
import type { Entity } from '../vendor/koota/index';
import visuals from './visuals.json' with { type: 'json' };
import player from './prefabs/player.json' with { type: 'json' };
import blue from './prefabs/blue-runner.json' with { type: 'json' };
import runner from './prefabs/market-runner.json' with { type: 'json' };
import porter from './prefabs/rice-porter.json' with { type: 'json' };

export const Runner = trait();
export const HireSlot = trait({ index: 0 });
export const Appearance = trait({ key: '' });
export const RunnerTrip = trait(() => ({
  state: 'toPile' as State,
  hadFishTarget: false,
  path: [] as Point[],
}));
export const TransferTimer = trait(() => ({ t: 0, wait: 0 }));
export const RiceCommitment = trait(() => ({
  planned: 0,
  returning: false,
  get bags(): number {
    return this.returning ? -1 : this.planned;
  },
  set bags(n: number) {
    this.returning = n < 0;
    this.planned = Math.max(0, n);
  },
}));

export function shirt(key: string, index: number) {
  const { shirts } = visuals[key as keyof typeof visuals];
  return shirts[index % shirts.length];
}

export const PlayerControlled = trait();
const roles = { Runner, RicePorter, PlayerControlled };
export function checkSlot(world:World, role:keyof typeof roles,index:number) {
  if (!Number.isInteger(index) || index < 0 || index >= (role==='Runner'?3:1)) throw Error(role+'.slot');
  const occupied = role==='Runner'
    ? world.query(Runner,HireSlot).some(e=>e.get(HireSlot)!.index===index)
    : world.query(roles[role]).length>0;
  if(occupied) throw Error(role+'.slot already occupied');
}
export function catalog(files: unknown[], complete = false) {
  const definitions = definitionsFor(files, complete);
  return (world: World, id: string, index = 0) => {
    const def = definitions.get(id);
    if (!def) throw Error(id + '.slot');
    checkSlot(world,def.role,index);
    const actor = world.spawn(roles[def.role], Appearance({ key: def.visual }));
    let pack: Entity | undefined;
    try {
      if (def.role === 'Runner') actor.add(HireSlot({ index }), RunnerTrip, TransferTimer, RiceCommitment);
      if (def.role === 'RicePorter') actor.add(PorterTrip, TransferTimer);
      if (def.timer) Object.assign(actor.get(TransferTimer)!, def.timer);
      if (def.role === 'Runner') actor.get(RunnerTrip)!.state = def.state!;
      if (def.role === 'RicePorter') actor.get(PorterTrip)!.state = 'load';
      pack = container(world, def.limit);
      equip(world, actor, pack);
      return actor;
    } catch (err) {
      if (pack !== undefined) pack.destroy();
      actor.destroy();
      throw err;
    }
  };
}
export const spawnActor = catalog(
  import.meta.env
    ? Object.values(import.meta.glob('./prefabs/*.json', { eager: true, import: 'default' }))
    : [player, runner, porter, blue],
  true,
);
export const spawnRunner = (world: World, index: number) => spawnActor(world, 'worker.market-runner', index);
export const backpack = (actor: Entity) => actor.targetFor(CarriesPack)!;
export const actorShirt = (actor: Entity) => shirt(actor.get(Appearance)!.key, actor.get(HireSlot)?.index ?? 0);
