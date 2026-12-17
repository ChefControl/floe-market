// The bot plays: a whole game never stalls, and nobody who loses everything is stuck for good.
import { describe, expect, it } from 'vitest';
import { play, ringOf } from '../bot';
import { bought } from '../saves';
import { Playing, RESTAURANT } from './playing';

const MINUTE       = 60;
const FOUR_MINUTES = 4 * MINUTE;
const RACK_PRICE   = 10_000;

describe('no way to get stuck', () =>
{
    it('a player who has lost everything in stage 2 earns their way back', () =>
    {
        const { game } = new Playing({ tiles: bought('pack', 'turret', 'runner', 'net', 'sushi') });
        expect(play({ game, seconds: FOUR_MINUTES }).earned).toBeGreaterThan(500);
    });

    it('a player broke after buying into the ring can afford the first rack in four minutes, with what they start with', () =>
    {
        const { game } = new Playing({ tiles: bought(...RESTAURANT, 'dohyo'), fugu: 2, level: 1 });
        expect(game.wallet.money).toBe(0);
        expect(play({ game, seconds: FOUR_MINUTES, ring: ringOf(game) }).earned).toBeGreaterThanOrEqual(RACK_PRICE);
    });

    it('a whole game never stalls: something new is bought at least every six minutes', () =>
    {
        const PLAYED          = 45 * MINUTE;
        const { game }        = new Playing();
        const { bought: got } = play({ game, seconds: PLAYED });
        expect(got.some(({ id }) => id === 'sushi')).toBe(true);
        const times = [0, ...got.map(({ t: time }) => time), PLAYED];
        const gaps  = times.slice(1).map((time, i) => time - times[i]);
        expect(Math.max(...gaps)).toBeLessThan(6 * MINUTE);
    });
});
