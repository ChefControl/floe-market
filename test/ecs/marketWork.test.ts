// The runners and the counters at work in the market and the restaurant, from a save.
import { describe, expect, it } from 'vitest';
import { castLine } from '../../src/ecs/fishing';
import { addGoods, roomIn, total } from '../../src/ecs/goods';
import { PAD } from '../../src/ecs/marketPlan';
import { cashIn } from '../../src/ecs/money';
import { hireRunner } from '../../src/ecs/runners';
import { bought, MARKET } from '../saves';
import { Playing } from './playing';

const WALKS  = 3.3;
const A_TICK = 0.05;

it('a line only reaches so far', () =>
{
    const { fishing } = new Playing().game;
    expect(castLine(fishing, { x: 100, z: 100 }, 'turret')).toBeNull();
    expect(castLine(fishing, PAD, 'turret')).not.toBeNull();
});

it('the sled window sells in bulk at six a fillet, and the player collects it', () =>
{
    const play                   = new Playing({ tiles: bought('sled'), c2: 12 });
    const { trade, wallet }      = play.game;
    const { queue, till, stock } = trade.counters.sled;
    play.runUntil(() => queue.length > 0);
    const [{ want }] = queue;
    expect(want).toBeGreaterThan(1);
    play.runUntil(() => till.cash.landed.length >= want);
    expect([cashIn(till.cash), total(stock)]).toEqual([want * 6, 12 - want]);
    play.stand(till.at);
    play.run(1);
    expect(wallet.money).toBe(want * 6);
});

describe('a runner', () =>
{
    function withRunner(save: ConstructorParameters<typeof Playing>[0])
    {
        const play             = new Playing(save);
        const { crew, stores } = play.game;
        const { job }          = hireRunner(crew);

        return { play, job, stores };
    }

    it('stocks whichever counter is lowest', () =>
    {
        const { play, stores } = withRunner({ tiles: bought('sled'), pile: 6, c1: 20 });
        play.runUntil(() => total(stores.pile) === 0);
        play.runUntil(() => stores.sled.landed.length > 0);
        play.run(1);
        expect(stores.sled.landed.length).toBe(6);
    });

    it('heads for the kitchen instead when the counters close under them', () =>
    {
        const play                                     = new Playing({ tiles: bought(...MARKET), pile: 8 });
        const { crew: { runners: [{ job }] }, stores } = play.game;
        play.runUntil(() => job.state === 'unload', 20);
        play.unlock('sushi');
        play.run(A_TICK);
        expect(job.state).toBe('toTarget');
        play.runUntil(() => total(stores.fishTray) > 0, 20);
    });

    it('carries a part load after waiting at an empty pile, and comes back for more', () =>
    {
        const { play, job, stores } = withRunner({ tiles: bought('sushi'), pile: 3 });
        play.game.restaurant.chefs[0].state = 'fetch';
        play.runUntil(() => stores.fishTray.landed.length === 3);
        play.run(0.1);
        expect([total(job.pack), job.state, total(stores.pile)]).toEqual([0, 'toPile', 0]);
    });

    it('with no farmer to carry rice for, waits with their load at a full tray', () =>
    {
        const { play, job, stores: { fishTray } } = withRunner({ tiles: bought('sushi'), pile: 8, fish: 40 });
        play.runUntil(() => job.state === 'toTarget');

        while (roomIn(fishTray) > 0)
        {
            addGoods(fishTray, { kind: 'fish' });
        }

        play.runUntil(() => job.state === 'unload');
        play.run(3);
        expect(total(job.pack)).toBe(8);
    });

    it('all three stay on in the restaurant, keeping the kitchen stocked', () =>
    {
        const play = new Playing({ tiles: bought('runner', 'runner2', 'runner3', 'sushi'), pile: 30 });
        expect(play.game.crew.runners).toHaveLength(3);
        play.runUntil(() => total(play.game.stores.fishTray) >= 24, 20);
    });

    it('the restaurant opens with the two the market had', () =>
    {
        expect(new Playing({ tiles: bought(...MARKET, 'sushi') }).game.crew.runners).toHaveLength(2);
    });

    it.each([[0, 1], [1, 1.15], [8, 2]])('with %i levels of crew training walks %f times as fast', (training, faster) =>
    {
        const play = new Playing({ tiles: bought('runner'), mods: { training } });
        play.run(A_TICK);
        expect(play.game.crew.runners[0].pose.speed).toBeCloseTo(WALKS * faster);
    });

    it('is sped up by the kitchen crew once the restaurant is open, and not before', () =>
    {
        const play                    = new Playing({ tiles: bought('runner'), mods: { crew: 8 } });
        const { runners: [{ pose }] } = play.game.crew;
        play.run(A_TICK);
        expect(pose.speed).toBeCloseTo(WALKS);
        play.unlock('sushi');
        play.run(A_TICK);
        expect(pose.speed).toBeCloseTo(WALKS * 2);
    });
});
