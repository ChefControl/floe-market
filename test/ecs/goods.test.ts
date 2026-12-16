import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, addStock, Cargo, flyingGoods, moveFlights, moveGoods, removeGoods, retireStock, roomIn, stockOf, tossIn, total, type Kind } from '../../src/ecs/goods';
import type { Entity } from '../../src/vendor/koota/index';

const TOSS = { duration: 0.25, height: 0.7 };
let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
});

afterEach(() => game.stop());

const add   = (stock: Entity, kind: Kind = 'fish') => addGoods({ world: game.world, stock, cargo: { kind } });
const toss  = (stock: Entity, duration = TOSS.duration) => tossIn({ world: game.world, stock, cargo: { kind: 'fish' }, toss: { ...TOSS, duration } });
const move  = (goods: Entity, to: Entity) => moveGoods({ world: game.world, goods, to, toss: TOSS });
const fly   = (dt: number) => moveFlights(game.world, dt).slice();
const kinds = (stock: Entity) => stockOf(stock).landed.map(goods => goods.get(Cargo)!.kind);

describe('goods', () =>
{
    it('take up room from the moment they leave, and can be used once they land', () =>
    {
        const stock = addStock(game.world, 2);
        const first = toss(stock);
        toss(stock);
        expect([total(stock), roomIn(stock), stockOf(stock).landed.length]).toEqual([2, 0, 0]);
        expect(() => move(first, game.stores.pile)).toThrow('landed');
        expect(total(game.stores.pile)).toBe(0);
        fly(0.1);
        expect(stockOf(stock).landed).toHaveLength(0);
        expect(fly(0.2)).toHaveLength(2);
        expect(stockOf(stock).landed[0]).toBe(first);
    });

    it('stay the same thing from one stock to the next, and are only ever in one', () =>
    {
        const { pile, counter } = game.stores;
        const fish              = add(pile);
        move(fish, counter);
        expect([total(pile), total(counter)]).toEqual([0, 1]);
        fly(1);
        expect(stockOf(counter).landed).toEqual([fish]);
        removeGoods(fish);
        expect(total(counter)).toBe(0);
        expect(fish.isAlive()).toBe(false);
    });

    it('land in the order they left, also when they land together', () =>
    {
        const { pile } = game.stores;
        const slow     = toss(pile, 0.5);
        const quick    = toss(pile, 0.1);
        const other    = toss(pile, 0.1);
        expect(fly(0.2)).toEqual([quick, other]);
        expect(flyingGoods(game.world)).toEqual([slow]);
        fly(0.4);
        expect(stockOf(pile).landed).toEqual([quick, other, slow]);
    });

    it("refuse to go where there's no stock, and stay where they were", () =>
    {
        const { pile } = game.stores;
        const fish     = add(pile);
        expect(() => move(fish, add(pile, 'rice'))).toThrow('Not a stock');
        expect(kinds(pile)).toEqual(['fish', 'rice']);
    });

    it("keep a stock from going while they're on their way to it", () =>
    {
        const stock = addStock(game.world, 2);
        const fish  = toss(stock);
        expect(() => retireStock(stock)).toThrow('on their way');
        fly(1);
        retireStock(stock);
        expect([stock.isAlive(), fish.isAlive()]).toEqual([false, false]);
    });
});

describe('games', () =>
{
    it("don't share anything", () =>
    {
        const other = createGame(() => 0.5);
        add(game.stores.pile);
        tossIn({ world: other.world, stock: other.stores.counter, cargo: { kind: 'rice' }, toss: TOSS });
        fly(1);
        expect([total(game.stores.pile), total(other.stores.pile)]).toEqual([1, 0]);
        expect(flyingGoods(other.world)).toHaveLength(1);
        other.stop();
        expect(total(game.stores.pile)).toBe(1);
    });

    it('can start and stop a thousand times', () =>
    {
        for (let i = 0; i < 1000; i++)
        {
            const other = createGame(() => 0.5);
            addGoods({ world: other.world, stock: other.stores.pile, cargo: { kind: 'fish' } });
            expect(total(other.stores.pile)).toBe(1);
            other.stop();
        }
    });
});

describe('goods that are gone', () =>
{
    it("can't be moved, even once something new has taken their number", () =>
    {
        const from = addStock(game.world, 4);
        const to   = addStock(game.world, 4);
        const gone = add(from);
        removeGoods(gone);
        const next = add(from, 'rice');
        expect(() => move(gone, to)).toThrow('Only goods that have landed');
        expect(stockOf(from).landed).toEqual([next]);
    });

    it('nor can a stock that is gone be read', () =>
    {
        const gone = addStock(game.world, 4);
        retireStock(gone);
        addStock(game.world, 9);
        expect(() => stockOf(gone)).toThrow('Not a stock');
    });
});
