import { expect, it } from 'vitest';
import { bought, loadGame, type SaveFixture } from '../helpers';

const SAVE: SaveFixture = { tiles: bought('runner'), pile: 8, learnt: [] };
const KEY               = 'floe-market-v1';

async function carrying()
{
    const game = await loadGame(SAVE);
    game.counters.C1.spawnT = Infinity;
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
