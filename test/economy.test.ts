import { describe, expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

describe('fillet counter', () =>
{
    it('serves a queued customer from stock, takes payment, and sends them home', async () =>
    {
        const game   = await loadGame({ c1: 10 });
        const { C1 } = game.counters;
        game.runUntil(() => C1.trading.queue.length > 0);
        const first = C1.trading.queue[0];
        const view  = game.counters.viewOf(first);
        game.runUntil(() => C1.cash.items.length >= first.want);
        expect(first.got).toBe(first.want);
        expect(game.cashAt(C1)).toBe(first.want * C1.price);
        expect(view.bubble.visible).toBe(false);
        game.runUntil(() => view.g.parent === null);
        expect(view.hands.items).toHaveLength(0);
    });

    it('keeps a customer waiting with an order bubble when out of stock', async () =>
    {
        const game   = await loadGame();
        const { C1 } = game.counters;
        game.runUntil(() => C1.trading.queue[0]?.arrived === true);
        game.run(1);
        expect(game.counters.viewOf(C1.trading.queue[0]).bubble.visible).toBe(true);
        expect(C1.cash.items).toHaveLength(0);
    });
});

describe('runner', () =>
{
    it('works side by side with the others at the market, each in their own shirt', async () =>
    {
        const game = await loadGame({ tiles: bought('runner', 'runner2', 'runner3'), pile: 30 });
        const rs   = game.runner.runners;
        expect(rs).toHaveLength(3);
        expect(new Set(rs.map(runner2 => runner2.g.color)).size).toBe(3);
        game.runUntil(() => rs.every(runner2 => runner2.job.state === 'unload'), 20);
        const xs = rs.map(runner2 => runner2.g.position.x);
        expect(Math.min(...xs.slice(1).map(x => Math.abs(x - xs[0])))).toBeGreaterThan(0.6); // not on top of each other
    });
});

describe('takeout kiosk', () =>
{
    const open = (boxes: number, extra = {}) => loadGame({ tiles: bought('sushi', 'kiosk'), boxes, ...extra });

    it('sells packed boxes to snowmobiles, who pay and drive off', async () =>
    {
        const game        = await open(10);
        const { TAKEOUT } = game.counters;
        game.simulation.restaurant.spawnT = Infinity;
        game.runUntil(() => TAKEOUT.trading.queue.length > 0);
        const sled     = TAKEOUT.trading.queue[0];
        const sledView = game.counters.viewOf(sled);
        game.runUntil(() => TAKEOUT.cash.items.length >= sled.want);
        expect(game.cashAt(TAKEOUT)).toBe(sled.want * TAKEOUT.price);
        expect(sledView.bubble.visible).toBe(false);
        game.runUntil(() => sledView.g.parent === null);
        expect(sledView.hands.items).toHaveLength(0);
    });

    it('keeps a snowmobile waiting with an order bubble when out of boxes', async () =>
    {
        const game        = await open(0);
        const { TAKEOUT } = game.counters;
        game.runUntil(() => TAKEOUT.trading.queue[0]?.arrived === true);
        game.run(1);
        expect(game.counters.viewOf(TAKEOUT.trading.queue[0]).bubble.visible).toBe(true);
        expect(TAKEOUT.cash.items).toHaveLength(0);
    });
});
