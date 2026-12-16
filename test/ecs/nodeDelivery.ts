// Run by plain Node, with no browser and no test tools (delivery.test.ts builds it).
import { createGame } from '../../src/ecs/game';
import { addGoods } from '../../src/ecs/goods';
import { placeGoods } from '../../src/ecs/marketSave';
import { hireRunner } from '../../src/ecs/runners';
import { BILLS, FACTS, RUNNERS, SAVED, watchDelivery } from './delivery';

const game    = createGame(() => 0.5);
const placing = placeGoods({ stores: game.stores, saved: SAVED, facts: FACTS });

for (const name of ['pile', 'counter', 'sled'] as const)
{
    for (let i = 0; i < placing[name]; i++)
    {
        addGoods({ world: game.world, stock: game.stores[name], cargo: { kind: 'fish' } });
    }
}

for (const value of BILLS)
{
    addGoods({ world: game.world, stock: game.tills.counter.cash, cargo: { kind: 'bill', value } });
}

game.tills.sled.open = true;
game.trade.counters.counter.spawnT = game.trade.counters.sled.spawnT = Infinity;

for (let i = 0; i < RUNNERS; i++)
{
    hireRunner(game.crew);
}

const watched = watchDelivery(game, dt => game.tick(dt, { steer: () => null, upstairs: true, away: false, calm: false, market: () => FACTS }));
game.stop();
process.stdout.write(JSON.stringify({ browser: 'document' in globalThis, ...watched }));
