import { expect, it } from 'vitest';
import { stockOf, tossIn } from '../../src/ecs/goods';
import { bought, loadGame, type SaveFixture } from '../helpers';

const SAVE: SaveFixture = { tiles: bought('runner'), pile: 8, learnt: [] };
const KEY               = 'floe-market-v1';

async function carrying()
{
    const game = await loadGame(SAVE);
    game.counters.C1.trading.spawnT = Infinity;
    const [runner] = game.runner.runners;
    game.runUntil(() => runner.back.items.length === 3 && runner.back.incoming > 0);

    return { game, runner };
}

async function playOn({ game, runner }: Awaited<ReturnType<typeof carrying>>)
{
    game.run(12);
    game.saveMod.save();

    return { ...JSON.parse(localStorage.getItem(KEY)!), savedAt: 0, job: JSON.stringify(runner.job), pose: { ...runner.pose } };
}

it('goods and their carrier go on without their models', async () =>
{
    const expected  = await playOn(await carrying());
    const bare      = await carrying();
    const { scene } = bare.game.render;
    [...bare.runner.back.all(), bare.runner.g].forEach(model => scene.remove(model));
    const after = await playOn(bare);
    expect(after).toEqual(expected);
    expect(after.c1).toBe(8);
});

it("a model goes when its goods do, unless it's been taken first", async () =>
{
    const game     = await loadGame({ pile: 2 });
    const { pile } = game.stations;
    const [first]  = pile.items;
    const taken    = pile.take()!;
    expect(taken.parent).toBe(game.render.scene);
    pile.clear();
    expect([first.parent, pile.items.length]).toEqual([null, 0]);
    expect(taken.parent).toBe(game.render.scene);
});

it('goods that never had a model are left out, and the ones beside them can still be taken', async () =>
{
    const game           = await loadGame({ pile: 2 });
    const { pile }       = game.stations;
    const { simulation } = await import('../../src/simulation');
    const [first, last]  = pile.items;
    const bare           = tossIn({ world: simulation.world, stock: pile.stock, cargo: { kind: 'fish' }, toss: { duration: 0.2, height: 1 } });
    game.run(0.5);
    stockOf(pile.stock).landed.sort((one, other) => Number(other === bare) - Number(one === bare));
    expect(pile.totalCount).toBe(3);
    expect(pile.items).toEqual([first, last]);
    pile.takeThis(first);
    expect(stockOf(pile.stock).landed).toHaveLength(2);
    expect(stockOf(pile.stock).landed).toContain(bare);
    expect(() => pile.takeThis(first)).toThrow("isn't in this stock");
});

it('a fish in the air ends up in the next free place, on top of the ones already there', async () =>
{
    const game      = await loadGame({ pile: 3 });
    const { pile }  = game.stations;
    const { items } = game;
    const mesh      = items.newFillet();
    mesh.position.set(0, 5, 0);
    pile.receive({ mesh, dur: 1, arc: 0 });
    game.run(0.98);
    const place = pile.slot(3);
    expect(mesh.position.distanceTo(place)).toBeLessThan(0.05);
    expect(mesh.position.distanceTo(place)).toBeGreaterThan(0);
    game.run(0.1);
    expect(mesh.position.equals(place)).toBe(true);
});
