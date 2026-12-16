import { describe, expect, it } from 'vitest';
import { castLine } from '../src/ecs/fishing';
import { hireRunner as hire } from '../src/ecs/runners';
import { bought, loadGame, MARKET } from './helpers';

function hireRunner(game: Awaited<ReturnType<typeof loadGame>>)
{
    hire(game.simulation.crew);

    return game.runner.showRunner();
}

describe('fishing', () =>
{
    it('reels a fish to the block and chops it into three slices', async () =>
    {
        const game = await loadGame();
        const fish = castLine(game.simulation.fishing, { x: -4.5, z: -5.2 }, 'player');
        expect(fish?.state).toBe('hooked');
        game.run(3);
        expect(game.stations.pile.items).toHaveLength(3);
        expect(game.items.kindOf(game.stations.pile.items[0])).toBe('fish');
        game.run(3);
        expect(fish?.state).toBe('swim'); // respawned
    });

    it("won't hook a fish the pile has no room for", async () =>
    {
        const game = await loadGame({ pile: 52 });
        expect(castLine(game.simulation.fishing, { x: -4.5, z: -5.2 }, 'player')).toBeNull();
    });

    it('ignores fish out of range', async () =>
    {
        const game = await loadGame();
        expect(castLine(game.simulation.fishing, { x: 100, z: 100 }, 'turret')).toBeNull();
    });
});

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

describe('sled window', () =>
{
    it('sells fillets in bulk to snowmobiles on the road', async () =>
    {
        const game     = await loadGame({ tiles: bought('sled'), c2: 12 });
        const { SLED } = game.counters;
        game.runUntil(() => SLED.trading.queue.length > 0);
        const sled = SLED.trading.queue[0];
        game.runUntil(() => SLED.cash.items.length >= sled.want);
        expect(game.cashAt(SLED)).toBe(sled.want * 6);
        game.placePlayer(SLED.cashPos.x, SLED.cashPos.z);
        game.run(1);
        expect(game.wallet.money).toBe(sled.want * 6);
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

    it('all stay on in the restaurant, keeping the kitchen line stocked', async () =>
    {
        const game = await loadGame({ tiles: bought('runner', 'runner2', 'runner3', 'sushi'), pile: 30 });
        expect(game.runner.runners).toHaveLength(3);
        game.runUntil(() => game.restaurant.fishTray.totalCount >= 24, 20);
    });

    it('stocks whichever counter is lowest', async () =>
    {
        const game         = await loadGame({ tiles: bought('sled'), pile: 6, c1: 20 });
        const { C1, SLED } = game.counters;
        hireRunner(game);
        game.runUntil(() => SLED.stock.items.length === 6);
        expect(C1.stock.totalCount).toBeLessThanOrEqual(20);
    });

    it('heads for the kitchen line instead when the counters close under it', async () =>
    {
        const game    = await loadGame({ tiles: bought(...MARKET), pile: 8 });
        const runner2 = game.runner.runners[0];
        game.runUntil(() => runner2.job.state === 'unload', 20);
        game.unlocks.applyUnlock({ id: 'sushi' });
        game.run(0.05);
        expect(runner2.job.state).toBe('toTarget');
        game.runUntil(() => game.restaurant.fishTray.totalCount > 0, 20);
    });

    it('carries a partial load to the fish tray after waiting at an empty pile', async () =>
    {
        const game         = await loadGame({ tiles: bought('sushi'), pile: 3 });
        const { fishTray } = game.restaurant;
        const runner2      = hireRunner(game);
        game.runUntil(() => fishTray.items.length === 3);
        game.run(0.1);
        expect(runner2.back.totalCount).toBe(0);
        expect(runner2.job.state).toBe('toPile');
        expect(game.stations.pile.items).toHaveLength(0);
    });

    it('leaves the fish on the pile while the tray has no room for a load', async () =>
    {
        const game    = await loadGame({ tiles: bought('sushi'), pile: 8, fish: 46 });
        const runner2 = hireRunner(game);
        game.runUntil(() => runner2.job.state === 'load');
        game.run(3);
        expect(runner2.back.totalCount).toBe(0);
        expect(game.stations.pile.totalCount).toBe(8);
    });

    it('with no farmer to carry rice for, waits with its load at a full tray', async () =>
    {
        const game    = await loadGame({ tiles: bought('sushi'), pile: 8, fish: 40 });
        const runner2 = hireRunner(game);
        game.runUntil(() => runner2.job.state === 'toTarget');
        const { fishTray } = game.restaurant;

        while (fishTray.hasRoom())
        {
            fishTray.put(game.items.newFillet());
        }

        game.runUntil(() => runner2.job.state === 'unload');
        game.run(3);
        expect(runner2.back.totalCount).toBe(8);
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

    it('folds payment into the top bill when the cash stack is full', async () =>
    {
        const game        = await open(10, { tcash: 350 });
        const { TAKEOUT } = game.counters;
        TAKEOUT.cash.cap = TAKEOUT.cash.items.length;
        game.runUntil(() => TAKEOUT.trading.queue.length > 0);
        const first = TAKEOUT.trading.queue[0];
        game.runUntil(() => game.cashAt(TAKEOUT) > 350);
        expect(TAKEOUT.cash.items).toHaveLength(1);
        expect(game.cashAt(TAKEOUT)).toBe(350 + first.want * 350);
    });

    it('the chefs pack every other order into a box while the kiosk has room', async () =>
    {
        const game                  = await loadGame({ tiles: bought('sushi', 'kiosk'), fish: 4, rice: 4 });
        const { TAKEOUT }           = game.counters;
        const { restaurant: floor } = game.simulation;
        TAKEOUT.trading.plan.maxQueue = 0;
        floor.spawnT = Infinity; // no diners to eat the plates
        game.runUntil(() => TAKEOUT.stock.items.length === 2 && game.restaurant.beltSlots.filter(slot => slot.totalCount > 0).length === 2, 20);
        expect(game.cashAt({ cash: TAKEOUT.stock })).toBe(2 * 350);
    });
});
