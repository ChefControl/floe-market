import { afterEach, beforeEach, expect, it } from 'vitest';
import { createGame, type Game } from '../../src/ecs/game';
import { placeGoods, type SavedGoods } from '../../src/ecs/marketSave';
import { CAPACITY } from '../../src/ecs/marketPlan';
import { FACTS } from './delivery';

const NOTHING: SavedGoods = { pile: 0, field: 0, c1: 0, c2: 0, fish: 0, rice: 0 };
const RESTAURANT          = { ...FACTS, restaurantOpen: true, fieldBuilt: true };

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
});

afterEach(() => game.stop());

it('puts fish and rice the kitchen has no room for on the pile and the field stack', () =>
{
    const saved = { ...NOTHING, pile: 2, field: 1, fish: CAPACITY.fishTray + 5, rice: CAPACITY.ricePot + 3 };
    expect(placeGoods({ stores: game.stores, saved, facts: RESTAURANT })).toMatchObject({ fishTray: CAPACITY.fishTray, pile: 7, ricePot: CAPACITY.ricePot, fieldStack: 4 });
});

it('puts fish from a window that is not open yet on the pile, and leaves rice out with nowhere to keep it', () =>
{
    const facts = { ...FACTS, sledOpen: false, fieldBuilt: false };
    expect(placeGoods({ stores: game.stores, saved: { ...NOTHING, pile: 2, c1: 3, c2: 4, field: 6 }, facts })).toMatchObject({ counter: 3, sled: 0, pile: 6, fieldStack: 0 });
});

it('never puts more on the pile than it holds', () =>
{
    expect(placeGoods({ stores: game.stores, saved: { ...NOTHING, pile: 900 }, facts: { ...FACTS, fieldBuilt: false } }).pile).toBe(CAPACITY.pile);
});
