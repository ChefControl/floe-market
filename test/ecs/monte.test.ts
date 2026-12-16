// Three-Card Tommy's monte, played without his table: the swaps, where the queen ends up, and the money a round moves.
import { describe, expect, it } from 'vitest';
import { placesAfter, ROUNDS, START, startRound, SWAPS, swapsFor, WIN } from '../../src/ecs/monte';

const swapsOf = (...pairs: number[]) =>
{
    let i = 0;

    return () => (pairs[i++ % pairs.length] + 0.5) / 3;
};

describe("Tommy's monte", () =>
{
    it('swaps 4 times for a little, 12 at the limit, and more the more is staked', () =>
    {
        expect(swapsFor(1, 100)).toBe(SWAPS.min);
        expect(swapsFor(100, 100)).toBe(SWAPS.max);
        expect(swapsFor(50, 100)).toBe(8);

        for (let step = 1; step < 100; step++)
        {
            expect(swapsFor(step + 1, 100)).toBeGreaterThanOrEqual(swapsFor(step, 100));
        }

        expect(startRound({ stake: 1, cash: 1000, limit: 100, luck: swapsOf(0) })!.round.swaps).toHaveLength(4);
        expect(startRound({ stake: 100, cash: 1000, limit: 100, luck: swapsOf(0) })!.round.swaps).toHaveLength(12);
    });

    it('follows the queen through his swaps: she starts in the middle and is always on the table', () =>
    {
    // middle and right, then left and middle (she's not in it), then the ends: right to left
        const round2 = startRound({ stake: 1, cash: 10, limit: 100, luck: swapsOf(1, 0, 2, 2) })!.round;
        expect(START).toBe(1);
        expect(round2.swaps.slice(0, 3)).toEqual([[1, 2], [0, 1], [0, 2]]);
        // four swaps at this stake: the fourth is the ends again, so she's back on the right
        expect(round2.queen).toBe(2);
        expect(placesAfter(round2.swaps, round2.swaps.length)[START]).toBe(round2.queen);

        for (let i = 0; i < 200; i++)
        {
            const round3 = startRound({ stake: 1 + (i % 100), cash: 1000, limit: 100, luck: Math.random })!.round;
            expect([0, 1, 2]).toContain(round3.queen);
            const at = placesAfter(round3.swaps, round3.swaps.length);
            expect([...at].sort()).toEqual([0, 1, 2]);
            expect(at[START]).toBe(round3.queen);
        }
    });

    it('takes the stake as he deals, pays half as much again for finding her, and nothing for a wrong card', () =>
    {
        const scale = startRound({ stake: 10, cash: 50, limit: 100, luck: swapsOf(1) })!;
        expect(scale.moves).toEqual({ take: 10 });
        expect(scale.round.pick(scale.round.queen)).toEqual({ pay: 10 * WIN });
        expect(scale.round.won).toBe(true);
        // a second pick pays nothing more
        expect(scale.round.pick(scale.round.queen)).toEqual({});
        const left = startRound({ stake: 10, cash: 50, limit: 100, luck: swapsOf(1) })!;
        expect(left.round.pick((left.round.queen + 1) % 3)).toEqual({ pay: 0 });
        expect(left.round.won).toBe(false);
    });

    it("won't deal for nothing, more than the player has, or over his limit", () =>
    {
        expect(startRound({ stake: 0, cash: 50, limit: 100, luck: Math.random })).toBeNull();
        expect(startRound({ stake: 60, cash: 50, limit: 100, luck: Math.random })).toBeNull();
        expect(startRound({ stake: 101, cash: 500, limit: 100, luck: Math.random })).toBeNull();
        expect(startRound({ stake: 100, cash: 500, limit: 100, luck: Math.random })).not.toBeNull();
    });

    it('plays 3 rounds a fight', () =>
    {
        expect(ROUNDS).toBe(3);
    });
});
