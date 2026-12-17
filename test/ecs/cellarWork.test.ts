// The cellar's kitchen at work: by hand, with a crew, and with a good pot behind it.
import { describe, expect, it } from 'vitest';
import { batchBowls, canShow, rewardShow } from '../../src/ecs/cellar';
import { hire } from '../../src/ecs/cellarCrew';
import { addMachine, countDone } from '../../src/ecs/cellarKitchen';
import { BATCH, BONUS_S, LADLE, MACH } from '../../src/ecs/cellarNumbers';
import { BIN_PADS, machineAt, machinePad, MAX_MACHINES, POT_PAD, WATCH } from '../../src/ecs/cellarPlan';
import { fightFrom, saveFight } from '../../src/ecs/cellarSave';
import { addGoods, roomIn, totalOf } from '../../src/ecs/goods';
import { inTheCellar } from './playing';

const RACKFUL = MACH.rice[0].cap;

describe('by hand', () =>
{
    it('full arms at a machine swap ready ones for raw ones, one for one', () =>
    {
        const { play, fight } = inTheCellar();
        const { arms }        = play.game.hands;
        // a rack of ready rice counts as room, so the bin hands out a rackful
        fight.lines.rice.m[0].items = Array(RACKFUL).fill(1);
        play.stand(BIN_PADS.rice);
        play.run(3);
        expect(totalOf(arms, 'rice')).toBe(RACKFUL);

        while (roomIn(arms) > 0)
        {
            addGoods(arms, { kind: 'bowl', mush: false });
        }

        play.stand(machinePad('rice', 0, 1));
        play.run(1);
        const { items } = fight.lines.rice.m[0];
        expect([totalOf(arms, 'rrice'), totalOf(arms, 'rice'), items.length]).toEqual([RACKFUL, 0, RACKFUL]);
        expect(Math.max(...items)).toBeLessThan(0.2);
    });

    it('one spot works every rack, moving to the middle of the row as more are built', () =>
    {
        const { play, fight } = inTheCellar();
        const { arms }        = play.game.hands;
        const { rice }        = fight.lines;
        const first           = machineAt('rice', 0);
        expect(machinePad('rice', 0, 1)).toMatchObject({ x: first.x });

        for (let i = rice.n; i < MAX_MACHINES; i++)
        {
            addMachine(fight, 'rice');
        }

        expect(rice.n).toBe(MAX_MACHINES);

        const spot = machinePad('rice', 0, MAX_MACHINES);

        for (let i = 0; i < MAX_MACHINES; i++)
        {
            expect(machinePad('rice', i, MAX_MACHINES)).toEqual(spot);
        }

        expect(spot.x).toBeCloseTo((first.x + machineAt('rice', MAX_MACHINES - 1).x) / 2);

        // an armful at a time, the nearest racks first, right out to the ends of the row
        const fillUp = () =>
        {
            play.stand(BIN_PADS.rice);
            play.run(3);
            expect(totalOf(arms, 'rice')).toBeGreaterThan(0);
            play.stand(spot);
            play.run(2);
            expect(totalOf(arms, 'rice')).toBe(0);
        };

        const filled = () => rice.m.map(({ items }) => items.length);
        fillUp();
        expect(filled()[2] + filled()[3]).toBe(2 * RACKFUL);
        expect(filled()[0] + filled()[5]).toBe(0);
        fillUp();
        expect(filled()[0]).toBeGreaterThan(0);
        // and they come out from there too
        play.run(MACH.rice[0].time + 0.5);
        play.stand(BIN_PADS.rice);
        play.run(0.5);
        play.stand(spot);
        play.run(3);
        expect(totalOf(arms, 'rrice')).toBe(arms.cap);
        expect(countDone('rice', rice.m[0]) + countDone('rice', rice.m[2])).toBeLessThan(2 * RACKFUL);
    });
});

describe('with a crew', () =>
{
    it('all of it runs by itself, and the chips pile up for the player to fetch', () =>
    {
        const { play, fight, wallet } = inTheCellar({ money: 100, ring: { beaten: 3, hires: { picker: true }, lines: { mush: { n: 3 } } } });
        play.unlock('washer', 'salter', 'attendant', 'cook');
        expect(fight.crew.map(({ role }) => role).sort()).toEqual(['attendant', 'cook', 'picker', 'salter', 'washer']);
        play.stand({ x: 0, z: 0 });
        play.run(120, 1 / 30);
        expect(fight.stall.length + fight.fed.length).toBeGreaterThan(0);
        expect(fight.cooked.length).toBeGreaterThan(0);
        expect(fight.piles.bar).toBeGreaterThan(0);
        expect(wallet.money).toBe(100);
    });

    it('a cook cooks full batches, and ladles them out twice as fast', () =>
    {
        const { play, fight } = inTheCellar({ ring: { beaten: 3 } });
        play.stand(WATCH);

        const ladledOut = () =>
        {
            Object.assign(fight, { pot: Array(BATCH).fill(true), counter: [], pantry: { rice: 0, fish: 0, mush: 0 } });
            play.run(LADLE * 8 + 0.01);

            return fight.counter.length;
        };

        const alone = ladledOut();
        expect(alone).toBeGreaterThan(4);
        hire(fight, 'cook');
        Object.assign(fight, { pot: [], counter: [], cooked: [], pantry: { rice: 4, fish: 4, mush: 4 } });
        play.runUntil(() => fight.cooked.length > 0, 20);
        expect(fight.pot.length + fight.counter.length).toBe(BATCH);
        expect(ladledOut()).toBeGreaterThanOrEqual(2 * alone - 1);
    });
});

describe("a good pot's bonus", () =>
{
    it('makes the batches bigger for a while, and then runs out', () =>
    {
        const { play, fight, cellar } = inTheCellar({ ring: { beaten: 3 } });
        expect([batchBowls(fight), canShow(fight)]).toEqual([20, true]);
        expect([rewardShow(cellar, 5).pct, fight.bonus.t]).toEqual([0, 0]);
        expect(rewardShow(cellar, 9)).toMatchObject({ pct: 35, name: 'Hearty' });
        expect([batchBowls(fight), canShow(fight)]).toEqual([27, false]);
        expect([rewardShow(cellar, 12).pct, batchBowls(fight)]).toEqual([50, 30]);
        expect(fightFrom(saveFight(fight)).bonus).toEqual({ pct: 50, t: BONUS_S });
        play.run(BONUS_S + 0.5);
        expect([fight.bonus, batchBowls(fight)]).toEqual([{ pct: 0, t: 0 }, 20]);
    });

    it('counts for what the player cooks at the pot', () =>
    {
        const { play, fight, cellar } = inTheCellar({ ring: { beaten: 3 } });
        rewardShow(cellar, 12);
        Object.assign(fight, { pantry: { rice: 4, fish: 4, mush: 4 }, cookT: 0 });
        play.stand(POT_PAD);
        play.runUntil(() => fight.cooked.length > 0, 3);
        expect(fight.pot.length + fight.counter.length).toBe(30);
    });

    it('is nothing in a save with one that was never given', () =>
    {
        expect(fightFrom({ bonus: { pct: 999, t: 40 } }).bonus).toEqual({ pct: 0, t: 0 });
    });
});

it('a cooking show left half way is kept in the save, and one that makes no sense starts again', () =>
{
    const { play, fight } = inTheCellar({ ring: { beaten: 3 } });
    const left            = { step: 2, got: [[1, 0.6, 1, 0.2, 1], [1, 0.5, 1, 0.5, 1, 0.8], [], []], lines: [1] };
    const back            = (show: unknown) => fightFrom({ ...saveFight(fight), show }).show;
    fight.show = left;
    expect(play.reopened().game.cellar.fight.show).toEqual(left);
    expect(back('junk')).toBeNull();
    expect(back({ step: 9, got: [[5], 'x'], lines: [2] })).toEqual({ step: 4, got: [[5], [], [], []], lines: [1] });
});
