// The cellar in the simulation alone: its kitchen by hand, its crew, the fights and the forecast.
import { beforeEach, describe, expect, it } from 'vitest';
import { canRing, ringGong } from '../../src/ecs/bout';
import { openCellar, setFight } from '../../src/ecs/cellar';
import { hire } from '../../src/ecs/cellarCrew';
import { BENCH_PAD, BAR_PAD, BIN_PADS, CHIP_SPOT, COUNTER_PAD, LADDER_FOOT, LADDER_PAD, machinePad, POT_PAD } from '../../src/ecs/cellarPlan';
import { BOSSES, CHIP, CUT, LANDS, LEDGE_CAP, PRACTICE, PRICE, STALL_CAP } from '../../src/ecs/cellarNumbers';
import { fightFrom, saveFight } from '../../src/ecs/cellarSave';
import { takeIn } from '../../src/ecs/chips';
import { blank } from '../../src/ecs/fightRecord';
import { canSlam, finishNow, push, slam } from '../../src/ecs/finish';
import { HATCH_AT } from '../../src/ecs/floorPlan';
import { forecastNight, usualIncome } from '../../src/ecs/forecast';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, total, type CargoData } from '../../src/ecs/goods';
import type { Spot } from '../../src/ecs/marketPlan';
import { buyFromMenu, give } from '../../src/ecs/purchase';
import { isReading } from '../../src/ecs/resultCard';
import { upgradeOf } from '../../src/ecs/upgrades';
import { IDLE } from './idle';

const TICK = 1 / 60;

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
    game.places.stage.n = 3;
    game.places.level.down = true;
    Object.assign(game.player, LADDER_FOOT);
    setFight(game.cellar, blank());
    fight().quiet = true;
});

const fight = () => game.cellar.fight;

function run(seconds: number, input: Partial<typeof IDLE> = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { ...IDLE, ...input });
    }
}

function standAt({ x, z }: Spot, seconds: number)
{
    Object.assign(game.player, { x, z });
    run(seconds);
}

function carry(...cargo: CargoData[])
{
    cargo.forEach(each => addGoods(game.hands.arms, each));
}

const inArms = () => game.hands.arms.landed.map(goods => goods.cargo.kind);

// A kitchen that can't be emptied by the first boss.
function stockUp()
{
    Object.assign(fight(), { quiet: false, slide: true, pot: Array(40).fill(false), counter: Array(40).fill(false), stall: Array(30).fill(false), pantry: { rice: LEDGE_CAP, fish: LEDGE_CAP, mush: 0 } });
}

describe('the kitchen by hand', () =>
{
    it('goes from the plates to the stall, and opens the doors with the first bowl', () =>
    {
        for (const ing of ['rice', 'fish'] as const)
        {
            standAt(BIN_PADS[ing], 1);
            expect(inArms()).toEqual(Array(6).fill(ing)); // as many as its one machine has room for
            standAt(machinePad(ing, 0, 1), 10);
            standAt(POT_PAD, 1);
        }

        expect([fight().pantry.rice, fight().pantry.fish]).toEqual([2, 2]); // one batch of four is in the pot
        expect(fight().quiet).toBe(true);
        run(3);
        standAt(COUNTER_PAD, 2);
        expect(inArms()).toEqual(Array(6).fill('bowl')); // as many as they can carry
        standAt(BAR_PAD, 1);
        expect([inArms().length, fight().stall.length, fight().quiet]).toEqual([0, 6, false]);
    });

    it('serves the first bowl and takes the last, when they carry both kinds', () =>
    {
        carry({ kind: 'bowl', mush: true }, { kind: 'bowl', mush: false });
        standAt(BAR_PAD, 0.5);
        expect([fight().stall, inArms()]).toEqual([[true, true], []]);
    });

    it('throws a spare one away to make room for a bowl, when their arms and the ledge are full', () =>
    {
        fight().pantry.rice = LEDGE_CAP;
        fight().counter = [false, false];
        carry(...Array.from({ length: 5 }, (): CargoData => ({ kind: 'rrice' })));
        standAt(COUNTER_PAD, 1);
        expect(inArms().sort()).toEqual(['bowl', 'bowl', 'rrice', 'rrice', 'rrice', 'rrice']);
    });
});

describe('the ladder', () =>
{
    it('leaves what they carry in the cellar, and what it earns meanwhile is paid upstairs', () =>
    {
        Object.assign(fight(), { quiet: false, slide: true, pantry: { rice: 8, fish: 8, mush: 0 } });
        carry({ kind: 'bowl', mush: true }, { kind: 'rrice' }, { kind: 'rice' });
        standAt(LADDER_PAD, 0.5);
        expect(game.player.holds.size).toBe(1);
        run(0.8);
        expect([game.places.level.down, game.player.holds.size, total(game.hands.arms)]).toEqual([false, 0, 0]);
        expect([fight().counter.includes(true), fight().pantry.rice]).toEqual([true, 9]);
        ['washer', 'salter', 'cook'].forEach(role => hire(fight(), role as 'washer'));
        game.cellar.upstairs.rate = null;
        const before = game.wallet.money;
        run(20);
        expect(game.wallet.money).toBeGreaterThan(before);
        Object.assign(game.player, { x: 0, z: 0 });
        run(TICK);
        Object.assign(game.player, HATCH_AT);
        run(1.2);
        expect(game.places.level.down).toBe(true);
    });
});

describe('a forecast', () =>
{
    it('leaves the record, the money and the counts exactly as they were', () =>
    {
        stockUp();
        ['washer', 'salter', 'attendant'].forEach(role => hire(fight(), role as 'washer'));
        carry({ kind: 'rrice' }, { kind: 'rrice' });
        run(7);
        const told: string[] = [];
        Object.assign(game.cellar.watch, { bout: () => told.push('bout'), rush: () => told.push('rush'), earned: () => told.push('earned') });
        const state  = () => JSON.stringify([fight(), game.wallet, game.cellar.counts, game.cellar.made, inArms()]);
        const before = state();
        const night  = forecastNight(game.cellar, { kept: 10, bonus: 35 })!;
        usualIncome(game.cellar);
        expect(state()).toBe(before);
        expect(told).toEqual([]);
        expect(night.boss).toBe(BOSSES[0]);
        expect(night.turned).toBeGreaterThan(0);
    });

    it('comes true when the crew plays it out alone', () =>
    {
        stockUp();
        ['washer', 'salter', 'cook'].forEach(role => hire(fight(), role as 'washer'));
        game.places.level.down = false;
        const night = forecastNight(game.cellar, {})!;
        game.places.level.down = true;
        ringGong(game.cellar);
        run(60);
        expect(fight().beaten).toBe(night.turned >= 51 ? 1 : 0);
    });
});

describe('a boss', () =>
{
    it('is beaten by hand: pushed, slammed, and the prize paid once with its bonus', () =>
    {
        stockUp();
        ringGong(game.cellar);
        expect(canRing(fight())).toBe(false);

        for (let i = 0; i < 60 / TICK && !finishNow(fight()); i++)
        {
            run(TICK);
        }

        for (let i = 0; i < 12; i++)
        {
            push(game.cellar);
        }

        const paid = game.wallet.money;
        expect([fight().beaten, paid]).toEqual([1, BOSSES[0].prize * CHIP]);

        for (let i = 0; i < 10 / TICK && !(canSlam(fight()) && fight().rush!.fin!.held >= 0); i++)
        {
            run(TICK);
        }

        expect(slam(game.cellar)).toBe(2);
        expect(slam(game.cellar)).toBeNull();
        expect(game.wallet.money).toBeCloseTo(paid * 1.06);
        expect(isReading(game.cellar)).toBe(true);
        run(12);
        expect([fight().rush, fight().bout.phase, fight().lines.mush.n]).toEqual([null, 'prep', 1]);
        run(5);
        expect(isReading(game.cellar)).toBe(false);
        expect(game.wallet.money).toBeCloseTo(paid * 1.06);
    });

    it('called in during a local fight waits for its fall', () =>
    {
        stockUp();
        run(26);
        expect(fight().bout.phase).toBe('fight');
        ringGong(game.cellar);
        expect([fight().called, fight().bout.phase, fight().rush]).toEqual([true, 'pay', null]);
        run(LANDS + 5);
        expect([fight().called, fight().rush?.boss]).toEqual([false, 0]);
    });

    it('comes after a practice fight, the first time down', () =>
    {
        openCellar(game.cellar);
        stockUp();
        ringGong(game.cellar);
        expect(fight().rush!.boss).toBe(-1);
        run(55);
        expect([fight().practice, fight().sparred, fight().beaten]).toEqual([false, true, 0]);
        expect(game.wallet.money).toBeGreaterThanOrEqual(PRACTICE.prize * CHIP);
    });
});

describe('the chips', () =>
{
    it('lie in a pile until they are walked over, less what Harry is owed', () =>
    {
        fight().den.loan = { owed: 2, total: 20 };
        takeIn(game.cellar, 10, 'bowls');
        expect([fight().piles.bar, fight().den.loan.owed, game.wallet.money]).toEqual([8, 0, 0]);
        standAt(CHIP_SPOT, 1);
        expect([fight().piles.bar, game.wallet.money, game.cellar.counts.scooped.bar]).toEqual([0, 8 * CHIP, 8]);
    });

    it('from the stall go to Harry for three in ten, while he is owed', () =>
    {
        const { loan } = fight().den;
        Object.assign(loan, { owed: 12, total: 20 });
        takeIn(game.cellar, 10, 'bowls');
        expect([fight().piles.bar, loan.owed]).toEqual([7, 9]);
    });

    it('of a prize are all theirs, and Harry never takes more than he is owed', () =>
    {
        const { loan } = fight().den;
        Object.assign(loan, { owed: 12, total: 20 });
        takeIn(game.cellar, 10, 'prize');
        expect([game.wallet.money, fight().piles.bar, loan.owed]).toEqual([10 * CHIP, 0, 12]);
        takeIn(game.cellar, 100, 'bowls');
        expect([fight().piles.bar, loan.owed]).toEqual([100 - 12, 0]);
    });

    it('are made by the bowl, at the price left after the cut', () =>
    {
        fight().stall = Array<boolean>(STALL_CAP).fill(false);
        fight().quiet = false;
        run(20);
        const { sold } = game.cellar.counts;
        expect(sold).toBeGreaterThan(5);
        expect(fight().piles.bar).toBeCloseTo(sold * PRICE * CUT);
    });
});

describe('what is bought for it', () =>
{
    it('is built once, and another machine is for sale again at a higher price', () =>
    {
        game.wallet.money = 1_000_000;
        const rack     = upgradeOf(game.upgrades, 'rack');
        const { cost } = rack;
        expect(buyFromMenu(game, rack)).toBe(false); // not at the shop yet
        Object.assign(game.player, BENCH_PAD);
        expect(buyFromMenu(game, rack)).toBe(true);
        expect([fight().lines.rice.n, rack.done, rack.paid, rack.cost > cost]).toEqual([2, false, 0, true]);
        give(game, upgradeOf(game.upgrades, 'washer'));
        expect(fight().crew.map(({ role }) => role)).toEqual(['washer']);
        give(game, upgradeOf(game.upgrades, 'salter'), { silent: true }); // a save brings its own crew
        expect(fight().crew).toHaveLength(1);
    });

    it('comes back from a save as it was, with a fight that was on called off', () =>
    {
        stockUp();
        hire(fight(), 'washer');
        run(8);
        ringGong(game.cellar);
        run(2);
        const back = fightFrom(JSON.parse(JSON.stringify(saveFight(fight()))));
        expect([back.rush, back.bout.phase, back.crew.length, back.counter.length]).toEqual([null, 'prep', 1, fight().counter.length]);
        setFight(game.cellar, back);
        run(1);
        expect(fightFrom('nonsense')).toEqual(blank());
    });
});
