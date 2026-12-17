// Situations a player could get stuck in for good, and the ways out the rules guarantee.
import { describe, expect, it } from 'vitest';
import { mayCook } from '../../src/ecs/cellarKitchen';
import { LEDGE_CAP } from '../../src/ecs/cellarNumbers';
import { BAR_PAD, COUNTER_PAD, POT_PAD } from '../../src/ecs/cellarPlan';
import { total, totalOf } from '../../src/ecs/goods';
import { FIELD_STACK, RICE_DROP } from '../../src/ecs/marketPlan';
import { cashIn } from '../../src/ecs/money';
import { platesOut } from '../../src/ecs/restaurant';
import { bought } from '../saves';
import { Playing, inTheCellar } from './playing';

const PATCH_RIPENS = 15.1;

function wade(play: Playing)
{
    for (const cell of play.game.farm.cells)
    {
        play.stand(cell);
        play.run(0.3);
    }
}

describe('in the restaurant', () =>
{
    it('no rice anywhere, arms full of fish the tray has no room for: wading into ripe rice sends fish back to the pile', () =>
    {
        const play                                           = new Playing({ tiles: bought('pack', 'sushi'), back: 14, fish: 48 });
        const { hands: { arms }, stores, tills, restaurant } = play.game;
        play.run(PATCH_RIPENS);
        wade(play);
        // a fillet the kitchen couldn't take for each bag...
        expect([totalOf(arms, 'rice'), totalOf(arms, 'fish')]).toEqual([6, 8]);
        play.run(1);
        // ...is back on the pile
        expect(total(stores.pile)).toBe(6);
        play.stand(RICE_DROP);
        play.run(1);
        expect(totalOf(arms, 'rice')).toBe(0);
        expect(total(stores.ricePot) + platesOut(restaurant)).toBeGreaterThan(4);
        play.runUntil(() => cashIn(tills.register.cash) > 0, 90);
    });

    it('keeps fish the kitchen could still take: harvesting fills the room in their arms', () =>
    {
        const play                = new Playing({ tiles: bought('pack', 'sushi'), back: 10 });
        const { hands: { arms } } = play.game;
        play.run(PATCH_RIPENS);
        wade(play);
        expect([totalOf(arms, 'fish'), totalOf(arms, 'rice')]).toEqual([10, 4]);
    });

    it("can take bags off the farmer's stack before there's a rice porter", () =>
    {
        const play = new Playing({ tiles: bought('sushi', 'paddy'), field: 5 });
        play.stand(FIELD_STACK);
        play.run(1);
        expect(totalOf(play.game.hands.arms, 'rice')).toBe(5);
    });
});

describe('in the cellar', () =>
{
    it('arms full of ready rice, the ledge full and the counter full: the counter swaps the rice for bowls (report 22)', () =>
    {
        const { play, fight } = inTheCellar({
            hands: { rrice: 40 }, ring: { pantry: { rice: 24, fish: 15 }, counter: Array(40).fill(false), pot: Array(31).fill(false) },
        });
        const { arms } = play.game.hands;
        expect([fight.pantry.rice, totalOf(arms, 'rrice'), mayCook(fight)]).toEqual([LEDGE_CAP, arms.cap, false]);
        play.stand(POT_PAD);
        play.run(1);
        // nowhere to put it down at the pot
        expect(totalOf(arms, 'rrice')).toBe(arms.cap);
        play.stand(COUNTER_PAD);
        play.run(2);
        expect([totalOf(arms, 'rrice'), totalOf(arms, 'bowl')]).toEqual([0, arms.cap]);
        expect(fight.pot.length + fight.counter.length).toBe(31 + 40 - arms.cap);
        play.stand(BAR_PAD);
        play.run(2);
        expect(totalOf(arms, 'bowl')).toBe(0);
    });

    it('ready ones the ledge still has room for stay in their arms at the counter', () =>
    {
        const { play, fight } = inTheCellar({ hands: { rrice: 40 }, ring: { pantry: { rice: 10, fish: 15 }, counter: Array(40).fill(false) } });
        const { arms }        = play.game.hands;
        const held            = totalOf(arms, 'rrice');
        play.stand(COUNTER_PAD);
        play.run(2);
        expect(held).toBeGreaterThan(0);
        expect([totalOf(arms, 'rrice'), fight.counter.length]).toEqual([held, 40]);
    });
});
