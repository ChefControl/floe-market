import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, addStock, moveFlights, moveGoods, removeGoods, retireStock, roomIn, tossIn, total, type Goods, type Kind, type Stock } from '../../src/ecs/goods';

const TOSS = { duration: 0.25, height: 0.7 };
let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
});

const add   = (stock: Stock, kind: Kind = 'fish') => addGoods(stock, { kind });
const toss  = (stock: Stock, duration = TOSS.duration) => tossIn(stock, { kind: 'fish' }, { ...TOSS, duration });
const move  = (goods: Goods, to: Stock) => moveGoods(goods, to, TOSS);
const fly   = (dt: number) => moveFlights(game.air, dt).slice();
const kinds = (stock: Stock) => stock.landed.map(goods => goods.cargo.kind);

describe('goods', () =>
{
    it('take up room from the moment they leave, and can be used once they land', () =>
    {
        const stock = addStock(game.air, 2);
        const first = toss(stock);
        toss(stock);
        expect([total(stock), roomIn(stock), stock.landed.length]).toEqual([2, 0, 0]);
        expect(() => move(first, game.stores.pile)).toThrow('landed');
        expect(total(game.stores.pile)).toBe(0);
        fly(0.1);
        expect(stock.landed).toHaveLength(0);
        expect(fly(0.2)).toHaveLength(2);
        expect(stock.landed[0]).toBe(first);
    });

    it('stay the same thing from one stock to the next, and are only ever in one', () =>
    {
        const { pile, counter } = game.stores;
        const fish              = add(pile);
        move(fish, counter);
        expect([total(pile), total(counter)]).toEqual([0, 1]);
        fly(1);
        expect(counter.landed).toHaveLength(1);
        expect(counter.landed[0]).toBe(fish);
        removeGoods(fish);
        expect(total(counter)).toBe(0);
        expect(fish.stock).toBe(null);
    });

    it('land in the order they left, also when they land together', () =>
    {
        const { pile } = game.stores;
        const slow     = toss(pile, 0.5);
        const quick    = toss(pile, 0.1);
        const other    = toss(pile, 0.1);
        const left     = [slow, quick, other];
        const orderOf  = (goods: readonly Goods[]) => goods.map(each => left.indexOf(each));
        expect(orderOf(fly(0.2))).toEqual([1, 2]);
        expect(orderOf(game.air.flying)).toEqual([0]);
        fly(0.4);
        expect(orderOf(pile.landed)).toEqual([1, 2, 0]);
    });

    it("refuse to go to a stock that's gone, and stay where they were", () =>
    {
        const { pile } = game.stores;
        const fish     = add(pile);
        const gone     = addStock(game.air, 4);
        retireStock(gone);
        expect(() => move(fish, gone)).toThrow('That stock is gone');
        expect(() => add(gone)).toThrow('That stock is gone');
        expect(() => toss(gone)).toThrow('That stock is gone');
        expect(() => retireStock(gone)).toThrow('That stock is gone');
        expect(pile.landed[0]).toBe(fish);
        expect(game.air.flying).toHaveLength(0);
    });

    it("keep a stock from going while they're on their way to it", () =>
    {
        const stock = addStock(game.air, 2);
        const fish  = toss(stock);
        expect(() => retireStock(stock)).toThrow('on their way');
        fly(1);
        retireStock(stock);
        expect([stock.isGone, fish.stock]).toEqual([true, null]);
    });
});

describe('games', () =>
{
    it("don't share anything", () =>
    {
        const other = createGame(() => 0.5);
        add(game.stores.pile);
        tossIn(other.stores.counter, { kind: 'rice' }, TOSS);
        fly(1);
        expect([total(game.stores.pile), total(other.stores.pile)]).toEqual([1, 0]);
        expect(other.air.flying).toHaveLength(1);
        expect(total(game.stores.pile)).toBe(1);
    });
});

describe('goods that are gone', () =>
{
    it("can't be moved", () =>
    {
        const from = addStock(game.air, 4);
        const gone = add(from);
        removeGoods(gone);
        add(from, 'rice');
        expect(() => move(gone, game.stores.pile)).toThrow('Only goods that have landed');
        expect(kinds(from)).toEqual(['rice']);
    });

    it('are told of once each, however they go', () =>
    {
        const told: Goods[] = [];
        game.air.gone       = goods => told.push(goods);
        const stock   = addStock(game.air, 4);
        const thrown  = add(stock);
        const retired = add(stock);
        removeGoods(thrown);
        expect(told).toHaveLength(1);
        retireStock(stock);
        expect(told).toHaveLength(2);
        expect([told[0] === thrown, told[1] === retired]).toEqual([true, true]);
    });
});
