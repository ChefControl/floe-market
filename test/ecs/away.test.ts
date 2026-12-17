// The floor the player isn't on: what it goes on making, and how it's paid.
import { describe, expect, it } from 'vitest';
import { ringGong } from '../../src/ecs/bout';
import { CHIP } from '../../src/ecs/cellarNumbers';
import { CELLAR_STAGE, setLevel } from '../../src/ecs/floorPlan';
import { usualIncome } from '../../src/ecs/forecast';
import { total } from '../../src/ecs/goods';
import { newTakings, reviewMarket, takeIn, takingsRate } from '../../src/ecs/takings';
import type { SaveFixture } from '../saves';
import { inTheCellar } from './playing';

const FULL = { n: 6, up: 1 };
const BUSY = {
    beaten: 4, tier:   3, slide:  true, resto:  3, pantry: { rice: 40, fish: 40, mush: 40 },
    hires:  { washer: true, salter: true, picker: true, attendant: true, cook: true }, lines:  { rice: FULL, fish: FULL, mush: FULL },
};

// A cellar with nobody to work it.
const NO_HANDS = { beaten: 1, lines: { mush: { n: 1 } } };

const upstairs = (save: SaveFixture) => inTheCellar({ level: 0, ...save });

function chipsMade({ play, fight, wallet }: ReturnType<typeof inTheCellar>, seconds: number)
{
    const held   = () => wallet.money / CHIP + fight.piles.bar + fight.piles.mama;
    const before = held();
    play.run(seconds);

    return held() - before;
}

describe('the cellar, with the player upstairs', () =>
{
    it('holds still, and pays about what it makes with them there', () =>
    {
        const MINUTES = 5;
        const running = chipsMade(inTheCellar({ ring: BUSY }), MINUTES * 60);
        const away    = upstairs({ ring: BUSY });
        const rate    = usualIncome(away.cellar);
        const before  = JSON.stringify([away.fight.t, away.fight.crew]);
        const paid    = chipsMade(away, MINUTES * 60);
        expect(rate * 60).toBeGreaterThan(100);
        expect(JSON.stringify([away.fight.t, away.fight.crew])).toBe(before);
        expect(paid).toBeCloseTo(rate * MINUTES * 60, -1);
        expect(Math.abs(paid - running) / running).toBeLessThan(0.08);
    });

    it('pays nothing before there are hands to work it', () =>
    {
        const away = upstairs({ ring: NO_HANDS });
        expect([usualIncome(away.cellar), chipsMade(away, 60)]).toEqual([0, 0]);
    });

    it('runs on with a boss called, wherever the player is', () =>
    {
        const { play, fight, cellar } = inTheCellar({ ring: BUSY });
        ringGong(cellar);
        setLevel(play.game.places, { down: false });
        const { t: before } = fight;
        play.run(2);
        expect(fight.t).toBeGreaterThan(before + 1.5);
        expect(usualIncome(cellar)).toBe(0);
    });
});

describe('the world up top, with the player down in the cellar', () =>
{
    it('holds still: the belt and the diners', () =>
    {
        const { play }               = upstairs({ ring: BUSY, plates: 30 });
        const { places, restaurant } = play.game;
        play.runUntil(() => restaurant.diners.some(({ state }) => state === 'walk'));
        setLevel(places, { down: true });
        const { belt, diners } = restaurant;
        const now              = () => JSON.stringify([belt.offset, belt.t, diners.map(({ x, z, state }) => [x, z, state])]);
        const before           = now();
        play.run(30);
        expect(now()).toBe(before);
    });

    it("pays nothing while its tills are Mr. Fugu's rent, and all they were taking once he is bought out", () =>
    {
        const { play, fight, wallet } = upstairs({ ring: NO_HANDS, plates: 30 });
        const { takings, places }     = play.game;
        play.run(120);
        const rate = takingsRate(takings);
        expect(rate).toBeGreaterThan(0);
        setLevel(places, { down: true });
        let before = wallet.money;
        play.run(30);
        expect(wallet.money).toBe(before);
        fight.boughtOut = takings.boughtOut = true;
        before = wallet.money;
        play.run(60);
        expect(wallet.money - before).toBeGreaterThan(rate * 60 - 2);
        // sixty seconds of ticks can come to one more
        expect(wallet.money - before).toBeLessThanOrEqual(rate * (60 + 1 / 60) + 1);
        expect(takingsRate(takings)).toBe(rate);
    });
});

describe("the restaurant's takings in stage 3", () =>
{
    it('are all rent, or a fifth for the playtest, until he is bought out', () =>
    {
        const takings = newTakings();
        expect(takeIn(takings, [30, 30], CELLAR_STAGE)).toEqual([]);
        takings.mode = 'trickle';
        expect(takeIn(takings, [30, 30], CELLAR_STAGE)).toEqual([6, 6]);
        takings.boughtOut = true;
        expect(takeIn(takings, [30, 30], CELLAR_STAGE)).toEqual([30, 30]);
    });

    it('come from diners who still eat, but pay nothing into the register', () =>
    {
        const { play }                                = upstairs({ plates: 30 });
        const { restaurant, reviews, takings, tills } = play.game;
        let eaten                                     = 0;
        restaurant.watch.ate = () => eaten++;
        play.run(60);
        expect(eaten).toBeGreaterThan(0);
        expect([total(tills.register.cash), reviews.length]).toEqual([0, 20]);
        expect(takingsRate(takings)).toBeGreaterThan(0);
    });

    it('and the reviews there no longer count', () =>
    {
        const reviews = [5];
        reviewMarket(reviews, 1, CELLAR_STAGE);
        expect(reviews).toEqual([5]);
    });
});
