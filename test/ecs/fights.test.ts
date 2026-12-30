// The fights: what it takes to win one, the forecast, Eddie's fix, and the finish the player gives it.
import { describe, expect, it } from 'vitest';
import { ringGong } from '../../src/ecs/bout';
import { crowdNow, epic, setFight, type Cellar } from '../../src/ecs/cellar';
import { hire } from '../../src/ecs/cellarCrew';
import { playCellar } from '../../src/ecs/cellarDay';
import { addMachine, serveBowl, tendPot } from '../../src/ecs/cellarKitchen';
import { BOSSES, BOUT, CHIP, FINISH, type Role } from '../../src/ecs/cellarNumbers';
import { BAR_PAD, POT_PAD } from '../../src/ecs/cellarPlan';
import { fightFrom, saveFight } from '../../src/ecs/cellarSave';
import { blank, type Rush } from '../../src/ecs/fightRecord';
import { finishNow, push, slam } from '../../src/ecs/finish';
import { forecastNight } from '../../src/ecs/forecast';
import { finishOf, grand, keptHome, setFix, toBeat } from '../../src/ecs/rush';
import { kitchenFor } from '../reports/kitchens';
import { inTheCellar } from './playing';

const STEP        = 0.05;
const FIGHT_STEPS = 4000;
const A_BEAT_LATE = 0.35;
const HANDS       = ['washer', 'salter', 'cook', 'attendant'] as const;
const FOUND_DEN   = { beaten: 2, lines: { mush: { n: 1 } } };

// A kitchen with a crew that's been at it for a while, and nobody helping.
function busyKitchen({ machines, hands, seconds }: { machines: number; hands: readonly Role[]; seconds: number })
{
    const { play, cellar } = inTheCellar({ level: 0 });
    setFight(cellar, blank());

    for (let i = 0; i < machines; i++)
    {
        addMachine(cellar.fight, 'rice');
        addMachine(cellar.fight, 'fish');
    }

    for (const hand of hands)
    {
        hire(cellar.fight, hand);
    }

    for (let time = 0; time < seconds; time += STEP)
    {
        playCellar(cellar, STEP);
    }

    return { play, cellar };
}

// Rings for the boss and plays the whole rush, with `helping` done every step.
function playRush(cellar: Cellar, helping: () => void = () => null)
{
    expect(ringGong(cellar)).toBe(true);

    for (let i = 0; i < FIGHT_STEPS && !cellar.fight.rush?.done; i++)
    {
        playCellar(cellar, STEP);
        helping();
    }

    return cellar.fight.rush!;
}

describe('what it takes', () =>
{
    const [hakkaku, , dobu] = BOSSES;

    it('is more than half his crowd, or more for a stronger boss, and the same share of it with some kept home', () =>
    {
        expect([toBeat(hakkaku), toBeat(dobu), toBeat(dobu, 349)]).toEqual([51, 399, 280]);
    });

    it('a win goes from tight to grand by how far past it they got', () =>
    {
        const rush = (turned: number) => ({ boss: 2, n: 498, turned, win: turned >= 399, slam: -1 }) as Rush;
        expect([grand(rush(464)), grand(rush(465))]).toEqual([false, true]);
        expect([432, 433, 464].map(turned => finishOf(rush(turned)))).toEqual(['tight', 'push', 'push']);
        expect([300, 398].map(turned => finishOf(rush(turned)))).toEqual(['push', 'tight']);
    });
});

describe('the forecast', () =>
{
    it('is what the rush does, with the crew working alone', () =>
    {
        const { cellar } = busyKitchen({ machines: 3, hands: HANDS, seconds: 90 });
        const night      = forecastNight(cellar, {})!;
        expect(night.boss.name).toBe('Hakkaku');
        expect(playRush(cellar)).toMatchObject({ turned: night.turned, win: night.turned >= toBeat(night.boss) });
    });

    it('is what the rush does with a fix holding, too', () =>
    {
        const { cellar } = busyKitchen({ machines: 2, hands: HANDS, seconds: 90 });
        const [boss]     = BOSSES;
        const kept       = keptHome(boss, 5);
        expect(setFix(cellar.fight, { cut: 5, caught: false })).toBe(true);
        const night = forecastNight(cellar, { kept })!;
        expect(night.turned).toBeGreaterThan(0);
        expect(forecastNight(cellar, {})!.turned).toBeGreaterThanOrEqual(night.turned);
        expect(playRush(cellar)).toMatchObject({ n: boss.crowd - kept, turned: night.turned, win: night.turned >= toBeat(boss, boss.crowd - kept) });
    });

    it('is the least the player gets by staying at the pot all through it', () =>
    {
        const { play, cellar } = busyKitchen({ machines: 3, hands: HANDS, seconds: 90 });
        play.game.places.level.down = true;
        play.stand(POT_PAD);
        const night = forecastNight(cellar, {})!;
        expect(playRush(cellar, () => tendPot(cellar, cellar.fight, STEP)).turned).toBeGreaterThanOrEqual(night.turned);
    });

    it('promises the worse of staying at the pot and helping the crew', () =>
    {
        // too few hands to carry it all: here staying at the pot does better
        const { cellar, player } = kitchenFor({ beaten: 2, crew: 3, lines: [1, 1, 1, 0, 0, 0], hires: ['washer', 'salter', 'picker', 'attendant'] });
        Object.assign(player, { x: POT_PAD.x, z: POT_PAD.z });
        const promised = forecastNight(cellar, {})!.turned;
        expect(promised).toBe(forecastNight(cellar, { need: Infinity })!.turned);
        expect(playRush(cellar, () => tendPot(cellar, cellar.fight, STEP)).turned).toBeGreaterThan(promised);
    });

    it('is better with a bonus, and leaves the cellar as it was', () =>
    {
        const { cellar } = busyKitchen({ machines: 1, hands: HANDS, seconds: 10 });
        const plain      = forecastNight(cellar, {})!;
        expect(forecastNight(cellar, { bonus: 50 })!.turned).toBeGreaterThan(plain.turned);
        expect(cellar.fight.bonus).toEqual({ pct: 0, t: 0 });
        expect(forecastNight(cellar, {})).toEqual(plain);
    });
});

describe('ringing the gong', () =>
{
    it('before the local fight he walks in at once, during it he waits, and a save calls him off', () =>
    {
        const { play, cellar, fight } = inTheCellar();
        play.runUntil(() => fight.bout.phase === 'sit');
        expect(ringGong(cellar)).toBe(true);
        expect(fight.rush).toMatchObject({ boss: 0, n: 100 });
        play.runUntil(() => !fight.rush, 120);
        play.runUntil(() => fight.bout.phase === 'fight', 50);
        ringGong(cellar);
        expect(fight.called).toBe(true);
        expect([saveFight(fight).called, fightFrom(saveFight(fight)).called]).toEqual([false, false]);
    });

    it('a rush cut short by closing the page is neither won nor lost, and he can be called again', () =>
    {
        const { play, cellar } = inTheCellar();
        ringGong(cellar);
        play.run(2);
        const again = play.reopened().game.cellar;
        expect([again.fight.rush, again.fight.beaten, ringGong(again)]).toEqual([null, 0, true]);
    });

    it('between boss nights the local fights go round: soup, seats, the fight and the result', () =>
    {
        const { play, fight } = inTheCellar();
        const seen            = new Set<string>();
        play.runUntil(() =>
        {
            seen.add(fight.bout.phase);

            return fight.bout.n >= 1 && fight.bout.phase === 'prep';
        }, 60);
        expect([...seen]).toEqual(['prep', 'sit', 'fight', 'pay']);
    });

    it('a fight keeps its number through its result, and the next one gets a new one', () =>
    {
        const { play, fight } = inTheCellar();
        const numbers         = new Set<number>();
        play.runUntil(() => fight.bout.phase === 'sit', 60);
        play.runUntil(() =>
        {
            numbers.add(fight.bout.n);

            return fight.bout.phase === 'pay' && fight.bout.t > BOUT.pay - 1;
        }, 60);
        expect([...numbers]).toEqual([0]);
        play.runUntil(() => fight.bout.phase === 'prep', 5);
        expect(fight.bout.n).toBe(1);
    });
});

describe("Eddie's fix", () =>
{
    it('that gets in the papers brings the boss everybody, and keeps some of the player\'s own fans away for two fights', () =>
    {
        const { play, cellar, fight } = inTheCellar({ ring: FOUND_DEN });
        const fans                    = crowdNow(cellar);
        const fewer                   = Math.round(fans * 0.6);
        setFix(fight, { cut: 4, caught: true });
        ringGong(cellar);
        expect(fight.rush).toMatchObject({ n: 498, kept: 0, fix: { cut: 4, caught: true } });
        expect([fight.den.scandal, crowdNow(cellar)]).toEqual([{ cut: 4, bouts: 2 }, fewer]);
        play.runUntil(() => !fight.rush && fight.bout.crowd >= 0, 120);
        expect(fight.bout.crowd).toBe(fewer);
        play.runUntil(() => fight.den.scandal.bouts === 1, 60);
        expect(fightFrom(saveFight(fight)).den.scandal).toEqual({ cut: 4, bouts: 1 });
        play.runUntil(() => fight.den.scandal.bouts === 0, 60);
        expect(crowdNow(cellar)).toBe(fans);
    });

    it.each([{ eddie: { boss: 9, cut: 'x' } }, { eddie: { cut: 99, boss: 1 }, scandal: { cut: -3, bouts: 40 } }])('that makes no sense in a save is kept within what there is: %j', den =>
    {
        const { eddie, scandal } = fightFrom({ ...saveFight(blank()), den }).den;
        expect(eddie.cut).toBeGreaterThanOrEqual(0);
        expect(eddie.cut).toBeLessThanOrEqual(5);
        expect(scandal.bouts).toBeLessThanOrEqual(3);
        expect(scandal.cut).toBeGreaterThanOrEqual(0);
    });
});

describe('the finish', () =>
{
    // The first boss, with this many of his fans won over, as the fight begins.
    function foughtBy(turned: number)
    {
        const { play, cellar, fight, wallet } = inTheCellar();
        const isMushroom                      = false;
        play.stand(BAR_PAD);
        ringGong(cellar);
        play.runUntil(() =>
        {
            while (fight.rush!.turned + fight.stall.length < turned && serveBowl(cellar, isMushroom))
            {
                continue;
            }

            return fight.rush!.done;
        }, 40);
        expect(fight.rush!.turned).toBe(turned);

        return { play, cellar, fight, wallet };
    }

    function atTheFinish(turned: number)
    {
        const bout = foughtBy(turned);
        bout.play.runUntil(() => !!finishNow(bout.fight), FINISH.at + 12);

        return { ...bout, finish: finishNow(bout.fight)! };
    }

    function pushSlowly({ play, cellar }: ReturnType<typeof foughtBy>)
    {
        for (let i = 0; i < 10; i++)
        {
            push(cellar);
            play.run(1 / 3);
        }
    }

    it('a push turns what the fans gave it into the grand move', () =>
    {
        const bout              = atTheFinish(70);
        const { fight, finish } = bout;
        expect(fight.bout.finish).toBe('push');
        pushSlowly(bout);
        bout.play.runUntil(() => fight.bout.phase === 'pay', 2);
        expect([finish.pushed, fight.bout.finish, epic(fight.bout, fight.rush)]).toEqual([1, 'grand', false]);
    });

    it('with no push it stays what the fans gave it', () =>
    {
        const { play, fight } = foughtBy(53);
        play.runUntil(() => fight.bout.phase === 'pay', 30);
        expect([fight.rush!.fin!.pushed, fight.bout.finish]).toEqual([0, 'tight']);
    });

    it('a loss has none', () =>
    {
        const { play, fight } = foughtBy(40);
        play.runUntil(() => fight.bout.phase === 'pay', 40);
        expect([fight.rush!.win, fight.rush!.fin]).toEqual([false, null]);
    });

    it('a slam held too long pays a little less than a perfect one', () =>
    {
        const bout                                    = atTheFinish(90);
        const { play, cellar, fight, wallet, finish } = bout;
        const before                                  = wallet.money;
        pushSlowly(bout);
        play.runUntil(() => finish.held > A_BEAT_LATE, 6);
        slam(cellar);
        expect([finish.slam, fight.rush!.slam]).toEqual([1, 1]);
        expect(wallet.money - before).toBe(Math.round(BOSSES[0].prize * 1.03 * CHIP));
    });

    it('a slam stays up for a moment after he lands', () =>
    {
        const bout                    = atTheFinish(90);
        const { play, fight, finish } = bout;
        pushSlowly(bout);
        play.runUntil(() => finish.held > A_BEAT_LATE, 6);
        slam(bout.cellar);
        play.runUntil(() => fight.bout.t >= finish.holdAt + FINISH.before, 3);
        play.run(0.5);
        expect(finishNow(fight)).toBe(finish);
        play.run(0.2);
        expect(finishNow(fight)).toBeNull();
    });

    it('left alone he falls by himself, for no bonus', () =>
    {
        const { play, fight, finish } = atTheFinish(90);
        play.runUntil(() => finish.step === 'slammed', FINISH.settle + FINISH.push + 8);
        expect([finish.pushed, finish.slam, fight.rush!.slam]).toEqual([0, 0, 0]);
        expect(finish.held).toBeGreaterThan(FINISH.holdFor);
        play.runUntil(() => !finishNow(fight), 3);
        expect(fight.bout.phase).toBe('pay');
    });
});
