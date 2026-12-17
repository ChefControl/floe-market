// What's for sale in the cellar, and what it waits for: a boss beaten, or something else bought first.
import { describe, expect, it } from 'vitest';
import { bowlPrice, RESTO_OPENS, restoShare, restoWants } from '../../src/ecs/cellar';
import { slideBowls, tendPot } from '../../src/ecs/cellarKitchen';
import { BATCH, CHIP, COUNTER_CAP, FAST_SLIDE, HALL_SHARE, LEDGE_CAP, MAMA_COST, PER_BATCH, POT_CAP, RESTO_SHARE, SLIDE } from '../../src/ecs/cellarNumbers';
import { ringGong } from '../../src/ecs/bout';
import type { ModId } from '../../src/ecs/economy';
import { buyFromMenu, buyLevel } from '../../src/ecs/purchase';
import { SHOPS } from '../../src/ecs/shopPlan';
import type { UnlockId } from '../../src/ecs/upgradePlan';
import { menuOffer } from '../../src/ecs/upgrades';
import { inTheCellar, type Playing } from './playing';

const RICH = 10_000_000;
// One may still be on its way.
const A_BOWL = 1;
const BENCH  = SHOPS.find(({ stage }) => stage === 3)!;

const offered = ({ game }: Playing) => menuOffer(game.upgrades).map(({ id }) => id);

function buy(play: Playing, id: UnlockId)
{
    play.stand(BENCH);
    expect(buyFromMenu(play.game, play.tile(id)), id).toBe(true);
}

function buysLevel(play: Playing, id: ModId)
{
    play.stand(BENCH);

    return buyLevel(play.game, id);
}

describe('for sale in the cellar', () =>
{
    it('the racks from the start, the first two hands after the practice fight, and a big upgrade after its hand', () =>
    {
        const { play, fight } = inTheCellar({ money: RICH, ring: { sparred: false, practice: true } });
        expect(offered(play)).toEqual(expect.arrayContaining(['rack', 'barrel']));
        expect(offered(play)).not.toContain('washer');
        expect(offered(play)).not.toContain('salter');
        // the lesson about the shop points at the cheapest
        expect(menuOffer(play.game.upgrades).sort((one, other) => one.cost - other.cost)[0].id).toBe('rack');
        fight.practice = false;
        fight.sparred = true;
        expect(offered(play)).toEqual(expect.arrayContaining(['washer', 'salter']));
        fight.beaten = 3;
        expect(offered(play)).not.toContain('steam');
        buy(play, 'washer');
        expect(offered(play)).toContain('steam');
        expect(offered(play)).not.toContain('smoke');
    });

    it('the attendant after the first boss, then the slide after the second and the cook after the third, if he is hired', () =>
    {
        const { play, fight } = inTheCellar({ money: RICH });
        expect(offered(play)).not.toContain('attendant');
        fight.beaten = 3;
        expect(offered(play)).toContain('attendant');
        expect(offered(play)).not.toContain('slide');
        expect(offered(play)).not.toContain('cook');
        fight.beaten = 1;
        buy(play, 'attendant');
        expect(offered(play)).not.toContain('slide');
        fight.beaten = 2;
        expect(offered(play)).toContain('slide');
        expect(offered(play)).not.toContain('cook');
        fight.beaten = 3;
        expect(offered(play)).toContain('cook');
    });

    it('a save that had the slide earlier keeps it', () =>
    {
        const { play, fight } = inTheCellar({ ring: { beaten: 1, tier: 1, slide: true, hires: { attendant: true } } });
        expect([fight.slide, fight.tier, play.tile('slide').done, play.tile('tier1').done]).toEqual([true, 1, true, true]);
    });

    it('the faster belt after the fourth boss and the slide, and it sends half as many bowls again', () =>
    {
        const { play, fight, cellar } = inTheCellar({ money: RICH, ring: { beaten: 3, hires: { attendant: true } } });

        const sentInASecond = () =>
        {
            Object.assign(fight, { counter: Array(COUNTER_CAP).fill(true), stall: [], slideAcc: 0 });

            for (let i = 0; i < 20; i++)
            {
                slideBowls(cellar, 0.05);
            }

            return fight.stall.length;
        };

        fight.beaten = 4;
        expect(offered(play)).not.toContain('fastslide');
        fight.beaten = 3;
        buy(play, 'slide');
        expect(offered(play)).not.toContain('fastslide');
        expect(Math.abs(sentInASecond() - SLIDE)).toBeLessThanOrEqual(A_BOWL);
        fight.beaten = 4;
        expect(offered(play)).toContain('fastslide');
        buy(play, 'fastslide');
        expect(Math.abs(sentInASecond() - FAST_SLIDE)).toBeLessThanOrEqual(A_BOWL);
        expect(play.reopened().game.cellar.fight.fast).toBe(true);
    });

    it("Mama Moray's after the second boss and the slide, and it opens her place", () =>
    {
        const { play, fight, wallet } = inTheCellar({ money: RICH, ring: { beaten: 1, hires: { attendant: true } } });
        fight.beaten = 2;
        expect(offered(play)).not.toContain('mama');
        buy(play, 'slide');
        expect(offered(play)).toContain('mama');
        const { money } = wallet;
        buy(play, 'mama');
        expect([money - wallet.money, fight.mama, play.reopened().game.cellar.fight.mama]).toEqual([MAMA_COST * CHIP, true, true]);
    });

    it('a save from before she was for sale has her open with the slide, as she was then', () =>
    {
        const openedWith = (slide: boolean) => inTheCellar({ ring: { beaten: 2, slide, mama: undefined, hires: { attendant: true } } }).fight.mama;
        expect([openedWith(true), openedWith(false)]).toEqual([true, false]);
    });

    it('her dining hall after the last boss, and then she pays half a bowl, not an eighth', () =>
    {
        const { play, fight } = inTheCellar({ money: RICH, ring: { beaten: 4, slide: true, fast: true, mama: true, hires: { attendant: true } } });
        expect(offered(play)).not.toContain('hall');
        fight.beaten = 5;
        expect(restoShare(fight)).toBe(RESTO_SHARE);
        buy(play, 'hall');
        expect([restoShare(fight), play.reopened().game.cellar.fight.hall]).toEqual([HALL_SHARE, true]);
    });

    it.each(['bowls', 'street', 'cellarcrew'] as const)('two levels of %s for each boss beaten, and eight at the most', id =>
    {
        const { play, fight } = inTheCellar({ money: RICH * 10 });
        expect(buysLevel(play, id)).toBe(false);

        for (let beaten = 1; beaten <= 4; beaten++)
        {
            fight.beaten = beaten;
            expect([buysLevel(play, id), buysLevel(play, id), buysLevel(play, id)]).toEqual([true, true, false]);
            expect(play.game.mods[id]).toBe(2 * beaten);
        }

        fight.beaten = 5;
        expect(buysLevel(play, id)).toBe(false);
    });

    it('a save with more levels than its bosses open keeps them', () =>
    {
        const { play } = inTheCellar({ money: RICH, mods: { street: 5 }, ring: { beaten: 1 } });
        expect([play.game.mods.street, buysLevel(play, 'street'), buysLevel(play, 'bowls')]).toEqual([5, false, true]);
    });
});

it("what the pot can't hold, with the ledge stocked, goes to Mama's for her cut, but never while a boss is in", () =>
{
    const { play, fight, cellar } = inTheCellar({ ring: { beaten: 1, slide: true, mama: false } });

    const stockUp = () => Object.assign(fight, { pot: Array(POT_CAP).fill(true), pantry: { rice: LEDGE_CAP, fish: LEDGE_CAP, mush: LEDGE_CAP } });

    fight.quiet = false;
    fight.resto = 0;
    stockUp();
    // however fixed up the street, she's shut till she's bought
    play.game.mods.street = RESTO_OPENS;
    expect(restoWants(fight)).toBe(false);
    play.game.mods.street = 0;
    fight.mama = true;
    expect(restoWants(fight)).toBe(true);
    const { length }    = fight.earned;
    const isMushroom    = true;
    const withMushrooms = bowlPrice(cellar, isMushroom);
    tendPot(cellar, fight, 0.6);
    expect([fight.resto, fight.pantry.rice, fight.earned.length]).toEqual([BATCH, LEDGE_CAP - PER_BATCH, length + 1]);
    expect(fight.earned[length][1]).toBeCloseTo(withMushrooms * RESTO_SHARE * BATCH);
    ringGong(cellar);
    play.runUntil(() => !!fight.rush);
    stockUp();
    expect(restoWants(fight)).toBe(false);
});
