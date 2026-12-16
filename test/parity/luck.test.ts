import { Object3D } from 'three';
import { expect, it, vi } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET, type SaveFixture } from '../helpers';
import { seeded } from '../setup';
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

const FIVE_STARS = Array(20).fill(5);

const PLACES: Record<string, SaveFixture> = {
    'the market':     { money: 900, tiles: bought(...MARKET), pile: 12, reviews: FIVE_STARS },
    'the restaurant': { money: 900, tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI), fish: 30, rice: 30, plates: 20, field: 20, reviews: FIVE_STARS },
};

// A day there, with everything around the rules drawn from other luck, on another graphics setting.
async function dayWith(save: SaveFixture, { looks, graphics }: { looks: number; graphics: string })
{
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

it.each(Object.keys(PLACES))('the same customers come to %s whatever is drawn around them', async place =>
{
    const day = await dayWith(PLACES[place], { looks: 1, graphics: 'high' });
    expect(await dayWith(PLACES[place], { looks: 2, graphics: 'low' })).toEqual(day);
}, TIME_LIMIT);

async function firstLuck(visit: number)
{
    vi.spyOn(Math, 'random').mockImplementation(seeded(visit));
    await loadGame();
    const { luck } = await import('../../src/simulation');

    return [luck.next(), luck.next(), luck.next()];
}

it('every visit has luck of its own', async () =>
{
    const first = await firstLuck(1);
    expect(await firstLuck(2)).not.toEqual(first);
    expect(await firstLuck(1)).toEqual(first);
}, TIME_LIMIT);
