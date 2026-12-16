// Customer patience, reviews, the market rating, and upgrades that need stars.
import { describe, expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;

describe('rating', () =>
{
    it('starts at ★3 and averages the latest reviews, counting missing ones as 3★', async () =>
    {
        const game                                           = await loadGame();
        const { rating, addReview, reviews, demand, WINDOW } = game.rating;
        expect(rating()).toBe(3);
        expect(demand()).toBeCloseTo(1);
        addReview(5);
        expect(rating()).toBe(3.1);
        game.rate(5);
        expect(reviews).toHaveLength(WINDOW);
        expect(rating()).toBe(5);
        expect(demand()).toBeCloseTo(1.4);
        game.rate(1);
        expect(rating()).toBe(1);
        expect(demand()).toBeCloseTo(0.6);
    });

    it('turns the patience a customer had left into stars', async () =>
    {
        const { rating } = await loadGame();
        expect([0.9, 0.5, 0.2, 0.05].map(rating.starsFor)).toEqual([5, 4, 3, 2]);
    });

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

    it('a customer served straight away leaves a 5★ review', async () =>
    {
        const game = await sledWindow(10);
        game.runUntil(() => game.rating.reviews.length > 0);
        expect(game.rating.reviews[0]).toBe(5);
    });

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

    it('a customer who waits too long gives up, pays for what they got and leaves 1★', async () =>
    {
        const game     = await sledWindow(1);
        const { SLED } = game.counters;
        SLED.trading.plan.patience = 3;
        game.runUntil(() => SLED.trading.queue.length > 0);
        const customer = SLED.trading.queue[0];
        game.runUntil(() => game.rating.reviews.length > 0, 10);
        expect(game.rating.reviews[0]).toBe(1);
        expect(customer.got).toBe(1);
        expect(SLED.trading.queue).not.toContain(customer);
        game.runUntil(() => SLED.cash.items.length > 0);
        expect(game.cashAt(SLED)).toBe(SLED.price);
        // later customers got nothing, so they leave without paying
        game.runUntil(() => game.rating.reviews.length > 1, 20);
        game.run(1);
        expect(game.cashAt(SLED)).toBe(SLED.price);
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
        game.run(1.5);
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

    it('remembers which tiles are open across a reload', async () =>
    {
        const g1 = await loadGame(early);
        g1.rate(4);
        g1.run(0.05);
        g1.rate(2);
        g1.saveMod.save();
        const g2 = await loadGame(localStorage.getItem('floe-market-v1')!);
        expect(g2.rating.rating()).toBe(2);
        expect(g2.unlocks.locked(g2.unlocks.tiles.find(tile => tile.id === 'runner')!)).toBe(false);
        expect(g2.unlocks.locked(g2.unlocks.tiles.find(tile => tile.id === 'premium')!)).toBe(true);
    });
});
