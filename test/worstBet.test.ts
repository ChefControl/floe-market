// The player's worst bet, for the wall of shame (report 12): the most one round at the boat's games ever lost.
import type { Wallet } from '../src/ecs/money';
import { afterEach, describe, expect, it, vi } from 'vitest';

const load = async () =>
{
    vi.resetModules();
    const [winner, { wallet }] = await Promise.all([import('../src/worstBet'), import('../src/wallet')]);

    return { ...winner, wallet: wallet as Wallet };
};

describe('the worst bet', () =>
{
    afterEach(() =>
    {
        localStorage.clear();
    });

    it('keeps the round that lost the most, and nothing for a win, a push or a smaller loss', async () =>
    {
        const { scoreBet, worstBet, onWorse, wallet } = await load();
        const seen: number[]                          = [];
        onWorse(worstBet2 => seen.push(worstBet2.lost));
        wallet.money = 500;
        expect(worstBet()).toBeNull();
        expect(scoreBet({ game: 'blackjack', staked: 100, paid: 200 })).toBe(false); // a win
        expect(scoreBet({ game: 'blackjack', staked: 100, paid: 100 })).toBe(false);
        expect(worstBet()).toBeNull();
        expect(scoreBet({ game: 'roulette', staked: 300, paid: 0, on: 'red' })).toBe(true);
        expect(scoreBet({ game: 'slots', staked: 50, paid: 0 })).toBe(false); // less than that
        expect(scoreBet({ game: 'blackjack', staked: 400, paid: 50 })).toBe(true);
        expect(worstBet()).toMatchObject({ lost: 350, game: 'blackjack', broke: false });
        expect(worstBet()!.on).toBeUndefined();
        expect(seen).toEqual([300, 350]);
    });

    it('says so when it left the player with nothing, and what it was on', async () =>
    {
        const { scoreBet, worstBet, betOn, wallet } = await load();
        wallet.money = 0;
        scoreBet({ game: 'roulette', staked: 9_900_000, paid: 0, on: 'black' });
        expect(worstBet()).toMatchObject({ lost: 9_900_000, on: 'black', broke: true });
        expect(betOn(worstBet()!)).toBe('on Black');
        expect(betOn({ game: 'slots' })).toBe('at the slots');
        expect(betOn({ game: 'blackjack' })).toBe('at blackjack');
    });

    it('is kept on the device through a reload', async () =>
    {
        const first = await load();
        first.wallet.money = 10;
        first.scoreBet({ game: 'slots', staked: 1_000, paid: 0 });
        const again = await load(); // a reload
        expect(again.worstBet()).toMatchObject({ lost: 1_000, game: 'slots' });
        expect(again.scoreBet({ game: 'slots', staked: 900, paid: 0 })).toBe(false);
    });
});
