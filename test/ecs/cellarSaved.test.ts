// The cellar in a save: what's written down, what doesn't make sense, and what older games hadn't got yet.
import { describe, expect, it } from 'vitest';
import { nextBoss } from '../../src/ecs/cellar';
import { CHIP, LEDGE_CAP, PRACTICE } from '../../src/ecs/cellarNumbers';
import { fightFrom } from '../../src/ecs/cellarSave';
import { learntNow } from '../../src/ecs/lessons';
import { migrate } from '../../src/ecs/saveData';
import { bought, type SaveFixture } from '../saves';
import { inTheCellar, Playing, RESTAURANT } from './playing';

const MARKET_LESSONS = ['fish', 'pick', 'sell', 'cash', 'buy', 'shop', 'harpoon', 'stars'];

// As a save written before the practice fight: not a word of it in there.
const NO_PRACTICE = { sparred: undefined };

describe('the till', () =>
{
    it("keeps what stage 2 made: it doesn't buy the cellar, and it's saved", () =>
    {
        const MADE = 500_000_000;
        const play = new Playing({ tiles: bought(...RESTAURANT), fugu: 2, money: MADE });
        const gold = play.tile('dohyo');
        play.stand(gold);
        play.holdBuy();
        play.runUntil(() => play.game.places.stage.n === 3, 60);
        play.holdBuy(false);
        play.run(6);

        for (const { wallet, takings } of [play.game, play.reopened().game])
        {
            expect([wallet.money, takings.till]).toEqual([0, MADE - gold.cost]);
        }
    });

    it('in a save from before it holds whatever the cellar cannot have paid', () =>
    {
        const cellarMoney = (35 + 100 + 250 + 300) * CHIP;

        const split = (money: number) =>
        {
            const { wallet, takings } = inTheCellar({ money, till: null, ring: { beaten: 2 } }).play.game;

            return [wallet.money, takings.till];
        };

        expect(split(499_000_000)).toEqual([cellarMoney, 499_000_000 - cellarMoney]);
        expect(split(400_000)).toEqual([400_000, 0]);
    });
});

describe('a save with a bad cellar', () =>
{
    it('is cleaned up', () =>
    {
        const fight = fightFrom({
            beaten: 99, tier: -4, lines: { rice: { n: 40, m: [{ items: [5, 'x', -1] }] } }, pantry: { rice: 1e9 }, counter: 'no', hires: { cook: 1, wizard: true },
        });
        expect(fight).toMatchObject({ beaten: 5, tier: 0, counter: [], pantry: { rice: LEDGE_CAP } });
        expect([fight.lines.rice.n, fight.lines.rice.m[0].items, Object.keys(fight.hires)]).toEqual([6, [1, 0], ['cook']]);
        expect(fightFrom('junk').beaten).toBe(0);
    });

    it("with the ring's first design starts it over", () =>
    {
        expect(migrate({ v: 5, money: 5, ring: { names: ['Big Al'], kg: [150] }, level: 7 })).toMatchObject({ v: 7, ring: null, level: 1 });
    });
});

describe('a save from before the practice fight', () =>
{
    const opened = (save: SaveFixture) =>
    {
        const { fight } = inTheCellar(save);

        return { practice: fight.practice, next: nextBoss(fight)!.name, fight };
    };

    it('gets it, unless it has beaten the first boss', () =>
    {
        expect(opened({ ring: NO_PRACTICE })).toMatchObject({ practice: true, next: PRACTICE.name, fight: { quiet: false } });
        expect(opened({ ring: { ...NO_PRACTICE, beaten: 1 } })).toMatchObject({ practice: false, next: 'Yokobashiri' });
    });

    it('has won it already if it learnt the gong on it', () =>
    {
        const learnt = [...MARKET_LESSONS, 'bins', 'prep', 'pot', 'bowls', 'bench', 'gong'];
        expect(opened({ ring: NO_PRACTICE, learnt })).toMatchObject({ practice: false, next: 'Hakkaku', fight: { sparred: true } });
    });

    it('keeps that it has been won', () =>
    {
        const { play, fight } = inTheCellar({ ring: NO_PRACTICE });
        Object.assign(fight, { practice: false, sparred: true });
        expect(play.saved().ring).toMatchObject({ practice: false, sparred: true });
    });
});

describe("a save from before the cellar's lessons", () =>
{
    function lessonsOf(save: SaveFixture)
    {
        const { play } = inTheCellar({ learnt: MARKET_LESSONS, ...save });
        play.run(0.1);
        const { lessons } = play.game;

        return { learnt: learntNow(lessons), now: lessons.now?.id };
    }

    it('counts what it has done down there', () =>
    {
        const { learnt, now } = lessonsOf({ ring: { beaten: 2, tier: 1, hires: { washer: true, salter: true, picker: true } } });
        expect(learnt).toEqual(expect.arrayContaining(['arrive', 'fed', 'bins', 'prep', 'pot', 'bowls', 'bench', 'gong', 'chips', 'grow']));
        expect(now).toBeUndefined();
    });

    it('has them all to come if it only just came down', () =>
    {
        expect(lessonsOf({ ring: { sparred: false } })).toEqual({ learnt: MARKET_LESSONS, now: 'arrive' });
    });

    it('skips the two that came later once it has served soup', () =>
    {
        const learnt = [...MARKET_LESSONS, 'bins', 'prep'];
        const served = lessonsOf({ learnt, ring: { stall: [false, false] } });
        expect(served.learnt).toEqual(expect.arrayContaining(['arrive', 'fed']));
        expect(served.now).not.toBe('arrive');
        expect(lessonsOf({ learnt }).now).toBe('arrive');
    });
});

describe("the Undertow's people", () =>
{
    it('remember who they have met, what is owed and how often they have dealt', () =>
    {
        const { play, fight } = inTheCellar({ ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        Object.assign(fight.den, { met: { eddie: true, harry: false, tommy: true }, loan: { owed: 18, total: 24 }, monte: { bout: fight.bout.n, played: 3 } });
        expect(play.reopened().game.cellar.fight.den).toEqual(fight.den);
    });

    const metIn = (den: object, beaten: number) => inTheCellar({ ring: { beaten, lines: { mush: { n: 1 } }, den: { met: undefined, ...den } } }).fight.den.met;

    it('count as met in a save from before the introductions that has used them', () =>
    {
        expect(metIn({ monte: { bout: 4, played: 2 }, loan: { owed: 18, total: 24 } }, 3)).toEqual({ eddie: false, harry: true, tommy: true });
        expect(metIn({ eddie: { boss: 2, cut: 2, caught: false } }, 2)).toEqual({ eddie: true, harry: false, tommy: false });
    });
});
