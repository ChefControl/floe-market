// Which upgrades are for sale as the player builds, and what the simple ones do.
import { describe, expect, it } from 'vitest';
import { GAMES } from '../../src/ecs/floorPlan';
import { total } from '../../src/ecs/goods';
import { addReview, ratingOf } from '../../src/ecs/rating';
import { KORKI_PAD } from '../../src/ecs/upgradePlan';
import { isLocked } from '../../src/ecs/upgrades';
import { bought, MARKET } from '../saves';
import { Playing } from './playing';

const CASINO = ['slots', 'blackjack'];

const withTiles = (...ids: string[]) => new Playing({ tiles: bought(...ids) });

function rate(play: Playing, stars: number)
{
    for (let i = 0; i < 20; i++)
    {
        addReview(play.game.reviews, stars);
    }
}

describe('for sale', () =>
{
    it('the restaurant only once the whole market is built, on its own', () =>
    {
        const play = withTiles(...MARKET.filter(id => id !== 'net'), ...CASINO);
        expect(play.forSale()).toEqual(['net', 'korki']);
        play.unlock('net');
        expect(play.forSale()).toEqual(['sushi', 'korki']);
        expect(play.tile('sushi').half).toBeGreaterThan(play.tile('korki').half);
    });

    it("the restaurant's two at a time, with the chefs beside them, and each after what it needs", () =>
    {
        const play = withTiles(...MARKET, 'sushi', ...CASINO);
        expect(play.forSale()).toEqual(['paddy', 'seats', 'chef', 'korki']);
        play.unlock('chef');
        expect(play.forSale()).toEqual(['paddy', 'seats', 'chef3', 'korki']);
        play.unlock('paddy');
        expect(play.forSale()).toEqual(['farmer', 'seats', 'chef3', 'korki']);
        play.unlock('farmer');
        expect(play.forSale()).toEqual(['seats', 'tables', 'chef3', 'korki']);
        // the porter waits for the kiosk, whose fertilizer outgrows the runners
        play.unlock('seats', 'tables', 'plot2', 'runner3', 'tables2', 'plot3');
        expect(play.forSale()).toEqual(['chef3', 'kiosk', 'premium', 'korki']);
        play.unlock('kiosk');
        expect(play.forSale()).toEqual(['chef3', 'porter', 'premium', 'korki']);
    });

    it('the casino passes at the games they open', () =>
    {
        const play = withTiles('roulette');
        expect([play.tile('blackjack'), play.tile('slots')]).toMatchObject([GAMES.blackjack, GAMES.slots]);
    });

    it('the second runner after the first, at their spot, and the third in the restaurant', () =>
    {
        const play = withTiles('pack', 'turret', 'roulette', 'boots', 'sled', 'korki', ...CASINO);
        expect(play.forSale()).toEqual(['runner', 'net']);
        play.unlock('runner');
        expect(play.forSale()).toEqual(['runner2', 'net']);
        const { x, z } = play.tile('runner');
        expect(play.tile('runner2')).toMatchObject({ x, z });
        play.unlock('runner2', 'net');
        expect(play.forSale()).toEqual(['sushi']);
        play.unlock('sushi', 'paddy', 'farmer', 'seats', 'tables', 'plot2');
        // nothing's for sale while the restaurant opens
        expect(play.forSale()).toEqual([]);
        play.run(7);
        expect(play.forSale()).toContain('runner3');
        play.unlock('runner3');
        expect(play.game.crew.runners).toHaveLength(3);
    });

    it('a tile the stars opened stays open when they drop, and after a reload', () =>
    {
        const play = withTiles('pack', 'turret', 'roulette');
        play.run(0.05);
        expect(play.tile('runner').open).toBe(false);
        rate(play, 4);
        play.run(0.05);
        rate(play, 2);
        const again = play.reopened();
        expect(ratingOf(again.game.reviews)).toBeCloseTo(2);
        expect([again.tile('runner'), again.tile('premium')].map(isLocked)).toEqual([false, true]);
    });

    it("Korki's statue from the garden, in a save that opened the restaurant without it", () =>
    {
        expect(withTiles('sushi').tile('korki')).toMatchObject(KORKI_PAD.garden);
    });
});

describe('once bought', () =>
{
    it('the pack holds more and the boots are faster', () =>
    {
        const play              = new Playing();
        const { hands, player } = play.game;
        play.unlock('pack', 'boots');
        expect([hands.arms.cap, player.speed]).toEqual([14, 5.8]);
    });

    it.each(['turret', 'net'] as const)('the %s catches fish on its own', id =>
    {
        const play = new Playing();
        play.unlock(id);
        play.run(4);
        expect(total(play.game.stores.pile)).toBeGreaterThanOrEqual(3);
    });
});
