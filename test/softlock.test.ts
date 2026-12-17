// A bot plays the game: it never stalls, and nobody who loses everything is stuck for good.
import { describe, expect, it } from 'vitest';
import { play, ringModules } from './bot';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';

const SUSHI = [...MARKET, 'sushi', ...FLOE_SUSHI];

describe('no way to get stuck', () =>
{
    it('a player who has lost everything in stage 2 earns their way back', async () =>
    {
    // stage 2 always has the market's fishing machines and runner; no money, no rice, nothing in stock
        const game       = await loadGame({ tiles: bought('pack', 'turret', 'runner', 'net', 'sushi') });
        const { earned } = play({ game2: game, seconds: 4 * 60 });
        expect(earned).toBeGreaterThan(500);
    });

    it('a player broke after buying into the ring earns their way back: the rack, the barrel and the pot are enough', async () =>
    {
        const game = await loadGame({ tiles: bought(...SUSHI, 'dohyo'), fugu: 2, level: 1 });
        expect(game.wallet.money).toBe(0);

        const { headless } = await import('../src/headless');
        const ring         = await ringModules();
        headless.on = true;
        let earned = 0;

        try
        {
            earned = play({ game2: game, seconds: 4 * 60, dt: 0.05, ring }).earned;
        }
        finally
        {
            headless.on = false;
        }

        expect(earned).toBeGreaterThanOrEqual(10_000); // the first rack's price, ten chips
    });

    it('a whole game never stalls: something new is bought at least every six minutes', async () =>
    {
        const PLAYED          = 45 * 60;
        const game            = await loadGame();
        const { bought: got } = play({ game2: game, seconds: PLAYED });
        expect(got.some(purchase => purchase.id === 'sushi')).toBe(true);
        const times = [0, ...got.map(purchase => purchase.t), PLAYED];
        const gaps  = times.slice(1).map((time, i) => time - times[i]);
        expect(Math.max(...gaps)).toBeLessThan(6 * 60);
    }, 120_000);
});
