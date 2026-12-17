// What a save holds, read as numbers: nothing lost in the air, in somebody's hands or on a plate, and old saves brought up to date.
import { describe, expect, it } from 'vitest';
import { platesOn } from '../../src/ecs/belt';
import { castLine } from '../../src/ecs/fishing';
import { total, totalOf } from '../../src/ecs/goods';
import { PAD } from '../../src/ecs/marketPlan';
import { cashIn, earn } from '../../src/ecs/money';
import { migrate } from '../../src/ecs/saveData';
import { bought, FLOE_SUSHI, MARKET, type SaveFixture } from '../saves';
import { Playing } from './playing';

const PLATE = 300;

describe('a save', () =>
{
    it('brings everything back', () =>
    {
        const tiles = [...bought('pack', 'sushi', 'paddy', 'sled', 'kiosk'), { id: 'turret', paid: 20, done: false }];
        const was   = {
            money: 50, reviews: [5, 4], pile: 5, back: 4, backRice: 2, fish: 3, rice: 2, plates: 4, cash: 30, boxes: 2, tcash: 18, field: 3,
        };
        const again                                                           = new Playing({ ...was, tiles }).reopened();
        const { wallet, hands: { arms }, stores, tills, reviews, restaurant } = again.game;
        expect(again.saved()).toMatchObject({ v: 7, ...was });
        expect([wallet.money, arms.cap, totalOf(arms, 'fish'), totalOf(arms, 'rice'), reviews]).toEqual([50, 14, 4, 2, [5, 4]]);
        expect([stores.pile, stores.fishTray, stores.ricePot, stores.fieldStack, restaurant.kiosk.stock].map(total)).toEqual([5, 3, 2, 3, 2]);
        expect([platesOn(restaurant.belt), cashIn(tills.register.cash), cashIn(tills.takeout.cash)]).toEqual([4, 30, 18]);
        expect(again.tile('turret').paid).toBe(20);
    });

    it("brings the market's counters back, with no rice until the restaurant opens", () =>
    {
        const was               = { pile: 2, c1: 3, c1c: 12, c2: 5, c2c: 18 };
        const again             = new Playing({ tiles: bought('sled'), ...was }).reopened();
        const { stores, tills } = again.game;
        expect(again.saved()).toMatchObject({ ...was, fish: 0, rice: 0, cash: 0 });
        expect([total(stores.counter), cashIn(tills.counter.cash), total(stores.sled), cashIn(tills.sled.cash)]).toEqual([3, 12, 5, 18]);
    });

    it('puts what a window that is not open held somewhere else', () =>
    {
        const { wallet, stores } = new Playing({ money: 1, c2: 4, c2c: 18 }).game;
        expect([wallet.money, total(stores.pile)]).toEqual([19, 4]);
        expect(new Playing({ money: 1, tcash: 9 }).game.wallet.money).toBe(10);
    });

    it("counts the closed counter's last fillets and cash toward the restaurant", () =>
    {
        const play      = new Playing({ c1: 2 });
        const { queue } = play.game.trade.counters.counter;
        play.runUntil(() => queue[0]?.got > 0);
        const [{ got }] = queue;
        play.unlock('sushi');
        expect(play.saved()).toMatchObject({ c1: 0, c1c: 0, fish: 2 - got, cash: got * 4 });
    });

    it('counts cash and fish that are still in the air', () =>
    {
        const play                       = new Playing({ c1c: 8 });
        const { tills, wallet, fishing } = play.game;
        play.stand(tills.counter.at);
        play.run(0.05);
        expect(wallet.money).toBeLessThan(8);
        castLine(fishing, PAD, 'turret');
        expect(play.saved()).toMatchObject({ money: 8, pile: 3 });
    });

    it('puts back what workers and customers are holding', () =>
    {
        const after = (save: SaveFixture, happens: (game: Playing['game']) => boolean) =>
        {
            const play = new Playing(save);
            play.runUntil(() => happens(play.game));

            return play.saved();
        };

        expect(after({ tiles: bought('sushi', 'runner'), pile: 3 }, ({ crew }) => crew.runners[0].job.pack.landed.length === 3)).toMatchObject({ pile: 3 });
        expect(after({ tiles: bought('sushi', 'paddy', 'porter'), field: 2 }, ({ farm }) => farm.porter!.back.landed.length === 2)).toMatchObject({ field: 2 });
        expect(after({ tiles: bought('sushi'), fish: 1, rice: 1 }, ({ restaurant }) => restaurant.chefs[0].state === 'slice')).toMatchObject({ fish: 1, rice: 1 });
        expect(after({ tiles: bought('sushi', 'kiosk'), boxes: 5 }, ({ restaurant }) => restaurant.kiosk.queue[0]?.got > 0)).toMatchObject({ boxes: 5 });
    });

    it('loses nothing in the middle of a meal', () =>
    {
        const play       = new Playing({ tiles: bought('sushi'), plates: 16 });
        const { diners } = play.game.restaurant;
        play.runUntil(() => diners.some(({ bill, state }) => bill.length > 0 && state === 'eat'), 60);
        const { plates, cash } = play.saved();
        expect(plates + cash / PLATE).toBe(16);
    });

    it('turns plates that no longer fit on the belt back into fish and rice', () =>
    {
        const { stores, restaurant } = new Playing({ tiles: bought('sushi'), plates: 32 }).game;
        expect([platesOn(restaurant.belt), total(stores.fishTray), total(stores.ricePot)]).toEqual([30, 2, 2]);
    });

    it('remembers the most cash the game has held at once, for the scoreboard', () =>
    {
        const play       = new Playing({ money: 50 });
        const { wallet } = play.game;
        earn(wallet, 100);
        wallet.money = 20;
        expect(play.saved()).toMatchObject({ money: 20, best: 150 });
        expect(play.reopened().game.wallet.best).toBe(150);
    });

    it('remembers the presents, and what was paid toward the next one', () =>
    {
        const play         = new Playing({ presents: 7, presentPaid: 30, tiles: bought(...MARKET, 'sushi') });
        const { presents } = play.game;
        expect([presents.given, presents.tile.paid]).toEqual([7, 30]);
        expect(play.saved()).toMatchObject({ presents: 7, presentPaid: 30 });
    });

    it('remembers the levels bought at the square', () =>
    {
        const play = new Playing({ mods: { marketing: 1, training: 2 } });
        expect(play.reopened().game.mods).toMatchObject({ marketing: 1, training: 2, fillets: 0 });
    });
});

describe('an old save', () =>
{
    const doneIn = (tiles: { id: string }[]) =>
    {
        const ids: string[] = [];

        for (const { id, done } of migrate({ v: 4, tiles }).tiles)
        {
            if (done)
            {
                ids.push(id);
            }
        }

        return ids;
    };

    it('is tidied up where its numbers make no sense', () =>
    {
        const saved = migrate({ v: 4, money: '12', tiles: [{ id: 'pack', paid: 25, done: true }, null], pile: -3, reviews: [5, '4', 9, null] });
        expect(saved).toMatchObject({ v: 7, money: 12, pile: 0, back: 0, reviews: [5, 4], tiles: [{ id: 'pack', paid: 25, done: true, open: false }] });
    });

    it('with the old restaurant and the whole market goes straight to stage 2', () =>
    {
        const saved = migrate({
            v:       3, money:   100, pile:    4, back:    2, c1:      5, c2:      3, c1c:     12, c2c:     18, reviews: [5, 5], lever:   'sushi', k:       6, kp:      7, rc:      24,
            tiles:   [...bought(...MARKET), { id: 'sushi', paid: 1200, done: true, open: true }, { id: 'seats', paid: 900, done: true }, { id: 'chef', paid: 300, done: false }],
        });
        expect(saved).toMatchObject({
            v:        7, money:    100 + 300, pile:     4, back:     2, backRice: 0, c1:       0, c1c:      0, c2:       0, c2c:      0, fish:     5 + 3 + 6, rice:     6,
            plates:   7, cash:     24 + 12 + 18, boxes:    0, tcash:    0, field:    0, reviews:  [5, 5],
        });
        expect(saved.tiles.map(tile => tile.id)).toEqual([...MARKET, 'sushi', 'seats']);
    });

    it('with part of the market stays there, and gets the old restaurant, its cash and its plates back as money', () =>
    {
        const saved = migrate({
            v:     3, money: 3, pile:  4, c1:    2, c1c:   5, c2:    1, c2c:   6, k:     3, kp:    2, rc:    10,
            tiles: [...bought('pack', 'runner'), { id: 'sushi', paid: 1200, done: true }, { id: 'seats', paid: 300, done: false }],
        });
        expect(saved).toMatchObject({
            v:      7, money:  3 + 1200 + 300 + 10 + 2 * 12, pile:   4 + 3, c1:     2, c1c:    5, c2:     1, c2c:    6, fish:   0, rice:   0, plates: 0, cash:   0,
            tiles:  [{ id: 'pack' }, { id: 'runner' }],
        });
        // the first two versions were only ever the market
        expect(migrate({ money: 3, c1: 2, tiles: [{ id: 'sled', paid: 220, done: true }] })).toMatchObject({ money: 3, c1: 2, tiles: [{ id: 'sled', done: true }] });
    });

    it('that had finished the market gets its second runner, and has to buy the third', () =>
    {
        const before = ['pack', 'turret', 'roulette', 'runner', 'boots', 'sled', 'net'];
        expect(doneIn(bought(...before, 'sushi', 'paddy'))).toEqual([...before, 'sushi', 'paddy', 'runner2']);
        expect(doneIn([...bought(...before, 'runner2', 'sushi'), { id: 'runner3', paid: 900, done: false }])).toEqual([...before, 'runner2', 'sushi']);
        expect(doneIn(bought('pack', 'runner'))).toEqual(['pack', 'runner']);
        expect(new Playing({ tiles: bought(...MARKET, 'runner3', 'sushi', 'paddy') }).game.crew.runners).toHaveLength(3);
    });

    it('from the middle of stage 2, before its money went up, has ten times the cash', () =>
    {
        const middle = { v: 6, money: 4000, best: 9000, cash: 300, tcash: 70, tiles: [...bought(...MARKET, 'runner3', 'sushi', 'paddy'), { id: 'farmer', paid: 1200, done: false }] };
        const saved  = migrate(middle);
        expect(saved).toMatchObject({ money: 40_000, best: 90_000, cash: 3000, tcash: 700 });
        expect(saved.tiles.find(tile => tile.id === 'farmer')).toMatchObject({ paid: 12_000 });
        expect(saved.tiles.find(tile => tile.id === 'runner3')).toMatchObject({ done: true });
        // the market, the ring, and saves written since are as they were
        expect(migrate({ ...middle, tiles: bought('pack') }).money).toBe(4000);
        expect(migrate({ ...middle, tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo') }).money).toBe(4000);
        expect(migrate({ ...middle, v: 7 }).money).toBe(4000);
    });

    it('opens as the new game', () =>
    {
        const { wallet, places, restaurant, stores, tills } = new Playing(JSON.stringify({ v: 3, money: 5, c1: 4, c1c: 8, k: 2, tiles: bought(...MARKET, 'sushi') })).game;
        expect([wallet.money, places.stage.n, total(stores.fishTray), cashIn(tills.register.cash)]).toEqual([5, 2, 6, 8]);
        expect([restaurant.open, tills.counter.open, tills.takeout.open]).toEqual([true, false, false]);
    });

    it('without a best, presents or today\'s levels gets them worked out', () =>
    {
        expect([migrate({ v: 4, money: 12 }).best, migrate({ v: 2, money: 30 }).best]).toEqual([12, 30]);
        expect(migrate({ v: 4, money: 5 })).toMatchObject({ presents: 0, presentPaid: 0 });
        expect(migrate({ v: 4, presents: '3', presentPaid: 500 })).toMatchObject({ presents: 3, presentPaid: 99 });
        expect(migrate({ v: 4, tiles: [{ id: 'steak', level: 3 }, { id: 'menu', level: 2 }], mods: { crew: 99 } }).mods).toEqual({ fillets: 3, specials: 2, crew: 8 });
    });
});
