// Customer patience, reviews, the market rating, and upgrades that need stars.
import { describe, expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;

describe('rating', () =>
{
    it('shows the rating in the HUD', async () =>
    {
        const game = await loadGame();
        game.ui.hud(0.016);
        expect(elementById('starsN').textContent).toBe('3.0');
        game.rate(4);
        game.ui.hud(0.016);
        expect(elementById('starsN').textContent).toBe('4.0');
    });
});

describe('patience', () =>
{

    const sledWindow = (c2: number) => loadGame({ tiles: bought('sled'), c2 });

    it('floats each review over the customer: stars, or an angry face for 1★', async () =>
    {
        const game = await loadGame();
        game.ui.popStars(4, { x: 0, z: -5 });
        game.ui.popStars(1, { x: 0, y: 1, z: -5 });
        expect([...document.querySelectorAll('.pop.review')].map(element => element.textContent)).toEqual(['★★★★', '😠']);
    });

    it('drains the ring on the order bubble while a customer waits', async () =>
    {
        const game     = await sledWindow(0);
        const { SLED } = game.counters;
        game.runUntil(() => SLED.trading.queue[0]?.arrived === true);
        const view  = game.counters.viewOf(SLED.trading.queue[0]);
        const first = view.drawn;
        game.run(5);
        expect(view.drawn).toBeLessThan(first);
    });

    it('shows a face over impatient customers further back in the queue', async () =>
    {
        const game     = await sledWindow(0);
        const { SLED } = game.counters;
        SLED.trading.plan.patience = 4;
        game.runUntil(() => SLED.trading.queue.length > 0);
        SLED.trading.queue[0].wait = -100; // the front customer never runs out
        game.runUntil(() => SLED.trading.queue[1]?.queued === true);
        const back = game.counters.viewOf(SLED.trading.queue[1]);
        game.runUntil(() => back.mood.visible, 5);
        const meh = back.mood.material;
        game.runUntil(() => back.mood.material !== meh, 5);
        expect(game.counters.viewOf(SLED.trading.queue[0]).mood.visible).toBe(false);
    });
});

describe('upgrades that need stars', () =>
{
    const early = { money: 500, tiles: bought('pack', 'turret', 'roulette') };

    it('keeps a star-locked tile shut, with a tip saying what it needs', async () =>
    {
        const game   = await loadGame(early);
        const runner = game.unlocks.tiles.find(tile => tile.id === 'runner')!;
        expect(game.unlocks.locked(runner)).toBe(true);
        game.placePlayer(runner.x, runner.z);
        game.press('e');
        game.run(1.5);
        game.press('e', 'keyup');
        expect(game.wallet.money).toBe(500);
        expect(runner.paid).toBe(0);
        expect(elementById('tip').textContent).toBe('Hire a runnerNeeds a ★3.5 rating (now ★3.0) · $300');
    });

    it('opens a tile for good once the rating reaches it', async () =>
    {
        const game   = await loadGame(early);
        const runner = game.unlocks.tiles.find(tile => tile.id === 'runner')!;
        const net    = game.unlocks.tiles.find(tile => tile.id === 'net')!;
        game.rate(4);
        game.run(0.05);
        expect(runner.open).toBe(true);
        expect(net.open).toBe(true); // reached too, quietly, since it isn't on offer yet
        expect(elementById('toast').textContent).toBe('★3.5 reached: Hire a runner for sale');
        game.rate(1);
        game.run(0.05);
        expect(game.unlocks.locked(runner)).toBe(false);
        game.placePlayer(runner.x, runner.z);
        game.press('e');
        game.run(2.5);
        expect(runner.done).toBe(true);
    });
});
