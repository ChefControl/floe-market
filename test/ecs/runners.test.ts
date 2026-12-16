import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, roomIn, stockOf, total, type Kind } from '../../src/ecs/goods';
import { hireRunner, type MarketFacts, type RunnerState } from '../../src/ecs/runners';
import type { Entity } from '../../src/vendor/koota/index';

const RESTAURANT: MarketFacts = { restaurantOpen: true, counterOpen: false, sledOpen: false, fieldBuilt: true, farmerHired: true, trainingBoost: 1, crewBoost: 1 };
const TICK                    = 1 / 60;

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
});

afterEach(() => game.stop());

function fill(stock: Entity, count: number, kind: Kind)
{
    for (let i = 0; i < count; i++)
    {
        addGoods({ world: game.world, stock, cargo: { kind } });
    }
}

function run(seconds: number)
{
    for (let time = 0; time < seconds; time += TICK)
    {
        game.tick(TICK, { steer: () => null, upstairs: true, away: false, calm: false, market: () => RESTAURANT });
    }
}

function runUntil(done: () => boolean)
{
    for (let i = 0; i < 3000 && !done(); i++)
    {
        game.tick(TICK, { steer: () => null, upstairs: true, away: false, calm: false, market: () => RESTAURANT });
    }

    expect(done()).toBe(true);
}

const reaches = (state: RunnerState) => () => game.crew.runners[0].job.state === state;

describe('runners', () =>
{
    it('take rice back to the stack when somebody else has filled the pot', () =>
    {
        const { ricePot, fieldStack, fishTray } = game.stores;
        fill(fishTray, 45, 'fish');
        fill(fieldStack, 10, 'rice');
        hireRunner(game.crew);
        runUntil(reaches('toRice'));
        fill(ricePot, roomIn(ricePot), 'rice');
        runUntil(() => total(game.crew.runners[0].job.pack) === 0);
        run(0.5);
        expect([total(fieldStack), total(ricePot)]).toEqual([10, 48]);
        expect(game.crew.runners[0].job.bags).toBe(0);
    });

    it('bin the rice they take back if the stack has filled up too', () =>
    {
        const { ricePot, fieldStack, fishTray } = game.stores;
        fill(fishTray, 45, 'fish');
        fill(fieldStack, 10, 'rice');
        hireRunner(game.crew);
        runUntil(reaches('toRice'));
        fill(ricePot, roomIn(ricePot), 'rice');
        fill(fieldStack, roomIn(fieldStack), 'rice');
        runUntil(() => total(game.crew.runners[0].job.pack) === 0);
        expect(total(fieldStack)).toBe(stockOf(fieldStack).cap);
    });

    it('promise the same room in the pot to one of them only', () =>
    {
        const { ricePot, fieldStack, fishTray } = game.stores;
        fill(fishTray, 45, 'fish');
        fill(fieldStack, 40, 'rice');
        fill(ricePot, 40, 'rice');
        hireRunner(game.crew);
        hireRunner(game.crew);
        run(2);
        expect(game.crew.runners.map(({ job }) => job.bags)).toEqual([8, 0]);
    });

    it('leave fish on the pile for a tray with no room for a load, then take rice instead', () =>
    {
        const { pile, fishTray, fieldStack } = game.stores;
        fill(pile, 10, 'fish');
        fill(fishTray, 46, 'fish');
        hireRunner(game.crew);
        run(5);
        expect([total(pile), game.crew.runners[0].job.state]).toEqual([10, 'load']);
        fill(fieldStack, 6, 'rice');
        run(0.1);
        expect(game.crew.runners[0].job.state).toBe('toStack');
    });

    it('stand still while a scene plays, with what they carry still flying in', () =>
    {
        fill(game.stores.pile, 10, 'fish');
        hireRunner(game.crew);
        const { job, pose } = game.crew.runners[0];
        runUntil(() => stockOf(job.pack).inbound.length > 0);
        const before = { ...pose, ...job };
        const held   = total(job.pack);

        for (let i = 0; i < 60; i++)
        {
            game.tick(TICK, { steer: () => null, upstairs: true, away: false, calm: true, market: () => RESTAURANT });
        }

        expect({ ...pose, ...job }).toEqual(before);
        expect(stockOf(job.pack).landed).toHaveLength(held);
    });

    it('come three at most', () =>
    {
        hireRunner(game.crew);
        hireRunner(game.crew);
        hireRunner(game.crew);
        expect(() => hireRunner(game.crew)).toThrow('All the runners');
        expect(game.crew.runners).toHaveLength(3);
    });
});
