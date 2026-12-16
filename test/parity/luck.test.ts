import { Object3D } from 'three';
import { expect, it, vi } from 'vitest';
import { bought, loadGame, MARKET } from '../helpers';
import { gameReader } from './gameState';
import { withFixedLuck } from './luck';

const SEED = 3;
const TICK = 1 / 30;
const DAY  = 3000;

const TIME_LIMIT = 60_000;

const twoDraws = async (between: () => unknown) =>
{
    await withFixedLuck(SEED, () => Promise.resolve());
    const first = Math.random();
    between();

    return [first, Math.random()];
};

it('luck is the same however many 3D objects are made along the way', async () =>
{
    expect(await twoDraws(() => new Object3D())).toEqual(await twoDraws(() => null));
});

// A market day, with everything around the rules drawn from other luck, on another graphics setting.
async function dayWith({ looks, graphics }: { looks: number; graphics: string })
{
    const save = { money: 900, tiles: bought(...MARKET), pile: 12, reviews: Array(20).fill(4.5) };
    const get  = Storage.prototype.getItem;
    const kept = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string)
    {
        return key === 'floe-market-graphics' ? graphics : get.call(this, key);
    });
    const { game, luck } = await withFixedLuck(SEED, () => loadGame(save), looks);
    kept.mockRestore();
    const reader           = await gameReader(game, luck);
    const ticks: unknown[] = [];

    for (let i = 0; i < DAY; i++)
    {
        game.game.tick(TICK);
        ticks.push(reader.now());
    }

    return ticks;
}

it('the same customers come whatever is drawn around them', async () =>
{
    const day = await dayWith({ looks: 1, graphics: 'high' });
    expect(await dayWith({ looks: 2, graphics: 'low' })).toEqual(day);
}, TIME_LIMIT);
