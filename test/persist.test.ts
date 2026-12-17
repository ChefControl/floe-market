// Per-device progress: what's saved, migration, damaged saves, and multiple tabs.
import { describe, expect, it, vi } from 'vitest';
import { castLine } from '../src/ecs/fishing';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';

const KEY       = 'floe-market-v1';
const AUTOSAVES = 2500;
const stored    = () => JSON.parse(localStorage.getItem(KEY)!);

describe('saving progress', () =>
{
    it('round-trips everything through a reload', async () =>
    {
        const tiles = [...bought('pack', 'sushi', 'paddy', 'sled', 'kiosk'), { id: 'turret', paid: 20, done: false }];
        const g1    = await loadGame({
            money:    50, tiles, reviews:  [5, 4], pile:     5, back:     4, backRice: 2, fish:     3, rice:     2, plates:   4,
            cash:     30, boxes:    2, tcash:    18, field:    3,
        });
        g1.saveMod.save();
        expect(stored().v).toBe(7);

        const g2                                                 = await loadGame(localStorage.getItem(KEY)!);
        const { restaurant: restaurant2, counters: { TAKEOUT } } = g2;
        expect(g2.wallet.money).toBe(50);
        expect(g2.player.back.cap).toBe(14);
        expect(g2.rating.reviews).toEqual([5, 4]);
        expect(g2.unlocks.tiles.find(tile => tile.id === 'turret')!.paid).toBe(20);
        expect(g2.stations.pile.items).toHaveLength(5);
        expect(g2.player.back.count('fish')).toBe(4);
        expect(g2.player.back.count('rice')).toBe(2);
        expect(restaurant2.fishTray.items).toHaveLength(3);
        expect(restaurant2.ricePot.items).toHaveLength(2);
        expect(restaurant2.beltSlots.filter(slot => slot.totalCount > 0)).toHaveLength(4);
        expect(g2.cashAt({ cash: restaurant2.register })).toBe(30);
        expect(TAKEOUT.stock.items).toHaveLength(2);
        expect(g2.cashAt(TAKEOUT)).toBe(18);
        expect(g2.rice.fieldStack.items).toHaveLength(3);
    });

    it('round-trips the stage 1 counters', async () =>
    {
        const g1 = await loadGame({ tiles: bought('sled'), pile: 2, c1: 3, c1c: 12, c2: 5, c2c: 18 });
        expect(g1.restaurant.ricePot.items).toHaveLength(0); // no rice until the restaurant opens
        g1.saveMod.save();
        expect(stored()).toMatchObject({ pile: 2, c1: 3, c1c: 12, c2: 5, c2c: 18, fish: 0, cash: 0 });
        const g2 = await loadGame(localStorage.getItem(KEY)!);
        expect(g2.counters.C1.stock.items).toHaveLength(3);
        expect(g2.cashAt(g2.counters.C1)).toBe(12);
        expect(g2.counters.SLED.stock.items).toHaveLength(5);
        expect(g2.cashAt(g2.counters.SLED)).toBe(18);
    });

    it("puts the sled window's fillets and cash somewhere if it isn't open", async () =>
    {
        const game = await loadGame({ money: 1, c2: 4, c2c: 18 });
        expect(game.wallet.money).toBe(19);
        expect(game.stations.pile.items).toHaveLength(4);
    });

    it("counts the closed counter's last fillets and cash toward the restaurant", async () =>
    {
        const game   = await loadGame({ c1: 2 });
        const { C1 } = game.counters;
        game.runUntil(() => C1.trading.queue[0]?.got > 0);
        const got = C1.trading.queue[0].got;
        game.unlocks.applyUnlock({ id: 'sushi' });
        game.saveMod.save();
        expect(stored()).toMatchObject({ c1: 0, c1c: 0, fish: 2 - got, cash: got * 4 });
    });

    it('counts cash and fish that are still in the air', async () =>
    {
        const game   = await loadGame({ c1c: 8 });
        const { C1 } = game.counters;
        game.placePlayer(C1.cashPos.x, C1.cashPos.z);
        game.run(0.05); // bills are flying to the player
        expect(game.wallet.money).toBeLessThan(8);
        castLine(game.simulation.fishing, { x: -4.5, z: -5.2 }, 'turret'); // a fish is being reeled in
        game.saveMod.save();
        expect(stored()).toMatchObject({ money: 8, pile: 3 });
    });

    it("puts back what workers and customers are holding: porters' loads, a chef's ingredients, unpaid boxes", async () =>
    {
        const after = async (save: Parameters<typeof loadGame>[0], until: (game: Awaited<ReturnType<typeof loadGame>>) => boolean) =>
        {
            const game = await loadGame(save);
            game.runUntil(() => until(game), 30);
            game.saveMod.save();

            return stored();
        };

        expect(await after({ tiles: bought('sushi', 'runner'), pile: 3 }, game => game.runner.runners[0].back.items.length === 3)).toMatchObject({ pile: 3 });
        expect(await after({ tiles: bought('sushi', 'paddy', 'porter'), field: 2 }, game => game.rice.ricePorter()!.back.items.length === 2)).toMatchObject({ field: 2 });
        expect(await after({ tiles: bought('sushi'), fish: 1, rice: 1 }, game => game.simulation.restaurant.chefs[0].state === 'slice')).toMatchObject({ fish: 1, rice: 1 });
        expect(await after({ tiles: bought('sushi', 'kiosk'), boxes: 5 }, game => game.counters.TAKEOUT.trading.queue[0]?.got > 0)).toMatchObject({ boxes: 5 });
    }, 30_000); // 13.7 s of 15 on CI under coverage

    it("loses nothing mid-meal: diners' plates and unpaid bills are saved", async () =>
    {
        const game                  = await loadGame({ tiles: bought('sushi'), plates: 16 });
        const { restaurant: floor } = game.simulation;
        game.runUntil(() => floor.diners.some(diner => diner.bill.length > 0 && diner.state === 'eat'), 60);
        game.saveMod.save();
        const scale = stored();
        expect(scale.plates + scale.cash / 300).toBe(16);
    });

    it('turns plates that no longer fit on the belt back into fish and rice', async () =>
    {
        const game                  = await loadGame({ tiles: bought('sushi'), plates: 32 });
        const { fishTray, ricePot } = game.restaurant;
        expect(game.restaurant.beltSlots.every(slot => slot.totalCount > 0)).toBe(true);
        expect([fishTray.totalCount, ricePot.totalCount]).toEqual([2, 2]);
    });

    it('remembers the most cash the game has held at once, for the scoreboard', async () =>
    {
        const g1           = await loadGame({ money: 50 });
        const { addMoney } = await import('../src/wallet');
        addMoney(100);
        g1.wallet.money = 20; // spent on an upgrade
        g1.saveMod.save();
        expect(stored()).toMatchObject({ money: 20, best: 150 });
        const g2 = await loadGame(localStorage.getItem(KEY)!);
        expect(g2.wallet.best).toBe(150);
        // saves from before the scoreboard start from the cash they have
        expect(g2.saveMod.migrate({ v: 4, money: 12 }).best).toBe(12);
        expect(g2.saveMod.migrate({ v: 2, money: 30 }).best).toBe(30);
    });

    it('pays out takeout cash if the window is gone', async () =>
    {
        const game = await loadGame({ money: 1, tcash: 9 });
        expect(game.wallet.money).toBe(10);
    });
});

describe('loading', () =>
{
    it('sanitises saves', async () =>
    {
        const { saveMod } = await loadGame();
        const saveData    = saveMod.migrate({ v: 4, money: '12', tiles: [{ id: 'pack', paid: 25, done: true }, null], pile: -3, reviews: [5, '4', 9, null] });
        expect(saveData).toMatchObject({ v: 7, money: 12, pile: 0, back: 0, reviews: [5, 4], tiles: [{ id: 'pack', paid: 25, done: true, open: false }] });
        expect(() => saveMod.migrate('nope')).toThrow();
        expect(() => saveMod.migrate([])).toThrow();
    });

    it('takes a save with the old restaurant and the whole market straight to stage 2', async () =>
    {
        const { saveMod } = await loadGame();
        const old         = {
            v:       3, money:   100, pile:    4, back:    2, c1:      5, c2:      3, c1c:     12, c2c:     18, reviews: [5, 5], lever:   'sushi', k:       6, kp:      7, rc:      24,
            tiles:   [
                ...bought(...MARKET), { id: 'sushi', paid: 1200, done: true, open: true }, { id: 'seats', paid: 900, done: true },
                { id: 'chef', paid: 300, done: false },
            ],
        };
        const saveData = saveMod.migrate(old);
        expect(saveData).toMatchObject({
            v:        7, money:    100 + 300, pile:     4, back:     2, backRice: 0, c1:       0, c1c:      0, c2:       0, c2c:      0, fish:     5 + 3 + 6, rice:     6,
            plates:   7, cash:     24 + 12 + 18, boxes:    0, tcash:    0, field:    0, reviews:  [5, 5],
        });
        expect(saveData.tiles.map(tile => tile.id)).toEqual([...MARKET, 'sushi', 'seats']);
    });

    it('gives the market\'s later runners to saves that had finished the market before', async () =>
    {
        const { saveMod } = await loadGame();
        const OLD_MARKET  = ['pack', 'turret', 'roulette', 'runner', 'boots', 'sled', 'net'];

        const ids = (tiles: { id: string }[]) =>
        {
            const result = [];

            for (const time of saveMod.migrate({ v: 4, tiles }).tiles.filter(tile => tile.done))
            {
                result.push(time.id);
            }

            return result;
        };

        expect(ids(bought(...OLD_MARKET, 'sushi', 'paddy'))).toEqual([...OLD_MARKET, 'sushi', 'paddy', 'runner2']);
        // (the third runner's a stage 2 upgrade now: it's bought there, not given)
        expect(ids([...bought(...OLD_MARKET, 'runner2', 'sushi'), { id: 'runner3', paid: 900, done: false }]))
            .toEqual([...OLD_MARKET, 'runner2', 'sushi']);
        expect(ids(bought('pack', 'runner'))).toEqual(['pack', 'runner']); // still in the market: they're for sale
    });

    it("multiplies a save's cash by ten when it's in the middle of stage 2 from before stage 2's money went up", async () =>
    {
        const { saveMod } = await loadGame();
        const mid         = { v: 6, money: 4000, best: 9000, cash: 300, tcash: 70, tiles: [...bought(...MARKET, 'runner3', 'sushi', 'paddy'), { id: 'farmer', paid: 1200, done: false }] };
        const saveData    = saveMod.migrate(mid);
        expect(saveData).toMatchObject({ money: 40_000, best: 90_000, cash: 3000, tcash: 700 });
        expect(saveData.tiles.find(tile => tile.id === 'farmer')!.paid).toBe(12_000);
        expect(saveData.tiles.find(tile => tile.id === 'runner3')!.done).toBe(true);
        // the market, the ring, and saves written since are as they were
        expect(saveMod.migrate({ ...mid, tiles: bought('pack') }).money).toBe(4000);
        expect(saveMod.migrate({ ...mid, tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo') }).money).toBe(4000);
        expect(saveMod.migrate({ ...mid, v: 7 }).money).toBe(4000);
    });

    it('a save that bought the third runner at the market keeps all three in the restaurant', async () =>
    {
        const game = await loadGame({ tiles: bought(...MARKET, 'runner3', 'sushi', 'paddy') });
        expect(game.runner.runners).toHaveLength(3);
    });

    it('keeps everyone else in stage 1, refunding the old restaurant, its cash and its plates', async () =>
    {
        const { saveMod } = await loadGame();
        const old         = {
            v:     3, money: 3, pile:  4, c1:    2, c1c:   5, c2:    1, c2c:   6, k:     3, kp:    2, rc:    10,
            tiles: [...bought('pack', 'runner'), { id: 'sushi', paid: 1200, done: true }, { id: 'seats', paid: 300, done: false }],
        };
        expect(saveMod.migrate(old)).toMatchObject({
            v:      7, money:  3 + 1200 + 300 + 10 + 2 * 12, pile:   4 + 3, c1:     2, c1c:    5, c2:     1, c2c:    6, fish:   0, rice:   0, plates: 0, cash:   0,
            tiles:  [{ id: 'pack' }, { id: 'runner' }],
        });
        // v1 and v2 saves were only ever the market
        expect(saveMod.migrate({ money: 3, c1: 2, tiles: [{ id: 'sled', paid: 220, done: true }] }))
            .toMatchObject({ money: 3, c1: 2, tiles: [{ id: 'sled', done: true }] });
    });

    it('loads a converted save into the new game', async () =>
    {
        const game = await loadGame(JSON.stringify({ v: 3, money: 5, c1: 4, c1c: 8, k: 2, tiles: [...bought(...MARKET, 'sushi')] }));
        expect(game.wallet.money).toBe(5);
        expect(game.layout.stage.n).toBe(2);
        expect(game.simulation.restaurant.open).toBe(true);
        expect(game.restaurant.fishTray.items).toHaveLength(6);
        expect(game.cashAt({ cash: game.restaurant.register })).toBe(8);
        expect(game.counters.C1.enabled).toBe(false);
        expect(game.counters.TAKEOUT.enabled).toBe(false); // the takeout kiosk is a stage 2 upgrade
    });

    it('backs up an unreadable save instead of overwriting it', async () =>
    {
        const game = await loadGame('{broken');
        expect(localStorage.getItem('floe-market-backup')).toBe('{broken');
        game.saveMod.save();
        expect(stored().v).toBe(7);
        expect(localStorage.getItem('floe-market-backup')).toBe('{broken');
    });

    it('keeps going when storage is unavailable', async () =>
    {
        const game = await loadGame({ money: 3 });
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() =>
        {
            throw new Error('denied');
        });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() =>
        {
            throw new Error('quota');
        });
        vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() =>
        {
            throw new Error('denied');
        });
        expect(() => game.saveMod.save()).not.toThrow();
        expect(() => game.saveMod.wipeSave()).not.toThrow();
        expect(game.saveMod.load()).toBe(false);
    });
});

describe('several tabs', () =>
{
    it('stops saving once another tab has saved', async () =>
    {
        const game = await loadGame({ money: 5 });
        game.saveMod.save();
        localStorage.setItem(KEY, 'newer progress from another tab');
        game.saveMod.save();
        expect(localStorage.getItem(KEY)).toBe('newer progress from another tab');
        expect(game.saveMod.isStale()).toBe(true);
        expect(document.getElementById('stale')!.hidden).toBe(false);
    });
});

describe('storage durability', () =>
{
    it('asks the browser to keep storage once the player has made progress', async () =>
    {
        const storage = { persisted: vi.fn().mockResolvedValue(false), persist: vi.fn().mockResolvedValue(true) };
        Object.defineProperty(navigator, 'storage', { value: storage, configurable: true });
        const game = await loadGame({ money: 5 });
        game.saveMod.save();
        expect(storage.persisted).not.toHaveBeenCalled();
        game.unlocks.tiles[0].paid = 1;
        game.saveMod.save();
        game.saveMod.save();
        await vi.waitFor(() => expect(storage.persist).toHaveBeenCalledOnce());
    });

    it('saves by itself every few seconds', async () =>
    {
        const game = await loadGame({ money: 5 });
        vi.useFakeTimers();
        game.saveMod.startAutosave();
        game.wallet.money = 6;
        vi.advanceTimersByTime(AUTOSAVES - 1);
        expect(stored().money).toBe(5);
        vi.advanceTimersByTime(1);
        expect(stored().money).toBe(6);
    });
});
