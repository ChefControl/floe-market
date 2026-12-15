import visuals from './visuals.json' with { type: 'json' };

type Role = 'Runner' | 'RicePorter' | 'PlayerControlled';
const required: Record<string, Role> = {
  'worker.market-runner': 'Runner',
  'worker.rice-porter': 'RicePorter',
  'player.market': 'PlayerControlled',
};
const initial = {
  Runner: {
    RunnerTrip: { activity: 'toPile' },
    RiceCommitment: { planned: 0, returning: false },
    TransferTimer: { cooldown: 0, wait: 0 },
  },
  RicePorter: { PorterTrip: { activity: 'load' }, TransferTimer: { cooldown: 0, wait: 0 } },
  PlayerControlled: {},
};
type Fields = Record<string, unknown>;
function fields(value: unknown, path: string, keys?: string[]): Fields {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(path);
  if (
    keys &&
    (Object.keys(value).length !== keys.length ||
      keys.some((k) => !Object.prototype.hasOwnProperty.call(value, k)))
  )
    throw Error(path);
  return value as Fields;
}
function validate(input: unknown) {
  const id = fields(input, 'prefab').id;
  if (typeof id !== 'string' || !/^[a-z][a-z0-9.-]+$/.test(id)) throw Error('prefab.id');
  const d = fields(input, id, ['id', 'schemaVersion', 'root', 'entities', 'relations']);
  if (d.schemaVersion !== 1 || d.root !== 'actor') throw Error(id + '.schemaVersion/root');
  const entities = fields(d.entities, id + '.entities', ['actor', 'pack']);
  const a = fields(entities.actor, id + '.entities.actor', ['tags', 'traits', 'visual']);
  if (
    !Array.isArray(a.tags) ||
    a.tags.length !== 1 ||
    typeof a.tags[0] !== 'string' ||
    !Object.prototype.hasOwnProperty.call(initial, a.tags[0])
  )
    throw Error(id + '.entities.actor.tags');
  const role = a.tags[0] as Role;
  if (typeof a.visual !== 'string' || !Object.prototype.hasOwnProperty.call(visuals, a.visual))
    throw Error(id + '.entities.actor.visual');
  if (Object.prototype.hasOwnProperty.call(required, id) && required[id] !== role)
    throw Error(id + '.entities.actor.tags');
  const defaults = initial[role];
  const traits = fields(a.traits, id + '.entities.actor.traits', Object.keys(defaults));
  for (const [name, expected] of Object.entries(defaults) as [string, Fields][]) {
    const path = id + '.entities.actor.traits.' + name;
    const values = fields(traits[name], path, Object.keys(expected));
    for (const key of Object.keys(expected)) {
      const value = values[key];
      const valid =
        name === 'TransferTimer'
          ? typeof value === 'number' && Number.isFinite(value) && value >= 0
          : value === expected[key];
      if (!valid) throw Error(path + '.' + key);
    }
  }
  const path = id + '.entities.pack';
  const pack = fields(entities.pack, path, ['traits']);
  const stock = fields(pack.traits, path + '.traits', ['StockCapacity']);
  const limit = fields(stock.StockCapacity, path + '.traits.StockCapacity', ['limit']).limit;
  if (typeof limit !== 'number' || !Number.isSafeInteger(limit) || limit <= 0)
    throw Error(path + '.traits.StockCapacity.limit');
  if (!Array.isArray(d.relations) || d.relations.length !== 1) throw Error(id + '.relations');
  const link = fields(d.relations[0], id + '.relations[0]', ['type', 'from', 'to']);
  if (link.type !== 'CarriesPack' || link.from !== 'actor' || link.to !== 'pack')
    throw Error(id + '.relations[0]');
  const timer = traits.TransferTimer as { cooldown: number; wait: number } | undefined;
  const trip = (traits.RunnerTrip ?? traits.PorterTrip) as { activity: 'toPile' | 'load' } | undefined;
  return Object.freeze({
    id,
    role,
    visual: a.visual,
    limit,
    timer: timer && Object.freeze({ t: timer.cooldown, wait: timer.wait }),
    state: trip?.activity,
  });
}
export function definitionsFor(files: unknown[], complete = false) {
  for (const [key, asset] of Object.entries(visuals)) {
    if (
      asset.rig !== 'person' ||
      !asset.shirts.length ||
      asset.shirts.some((s) => !Number.isInteger(s) || s < 0 || s > 0xffffff)
    )
      throw Error(key + '.shirts/rig');
  }
  const definitions = new Map<string, ReturnType<typeof validate>>();
  for (const file of files) {
    const def = validate(file);
    if (definitions.has(def.id)) throw Error(def.id + '.id duplicated');
    definitions.set(def.id, def);
  }
  if (complete) for (const id of Object.keys(required)) if (!definitions.has(id)) throw Error(id + ' missing');
  return definitions;
}
