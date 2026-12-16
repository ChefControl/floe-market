import { describe, expect, it, vi } from 'vitest';
import { bought, loadGame } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;
const rowsText    = () => [...elementById('shopRows').children].map(element => element.textContent);

describe('the upgrade square', () =>
{
    it('opens from anywhere on the square, its corners too, and is drawn square with the world', async () =>
    {
        const game = await loadGame({ money: 50 });
        const [at] = game.shop.SHOPS;
        game.placePlayer(at.x + 0.85, at.z - 0.85); // outside a circle that size, inside the square
        game.run(0.05);
        expect(elementById('shop').hidden).toBe(false);
        game.placePlayer(at.x + 1.1, at.z);
        game.run(0.05);
        expect(elementById('shop').hidden).toBe(true);
    });

    it("opens this stage's upgrades while the player stands on it", async () =>
    {
        const game = await loadGame({ money: 50 });
        const [at] = game.shop.SHOPS;
        game.run(0.05);
        expect(elementById('shop').hidden).toBe(true);
        game.placePlayer(at.x, at.z);
        game.run(0.05);
        expect(elementById('shop').hidden).toBe(false);
        expect(elementById('shopTitle').textContent).toBe('Market upgrades');
        expect(rowsText()).toEqual([
            '🐟Fine fillets · level 1Prices +0% → +25%$40',
            '📣Marketing · next: PostersCustomers +0% → +20%$60',
        ]);
        const [fillets, marketing] = [...elementById('shopRows').children] as HTMLButtonElement[];
        expect([fillets.disabled, marketing.disabled]).toEqual([false, true]); // only $50
        game.placePlayer(0, 0);
        game.run(0.05);
        expect(elementById('shop').hidden).toBe(true);
    });

    it('sells crew training once there is a crew: the first runner', async () =>
    {
        const game = await loadGame({ money: 1e9 });
        const [at] = game.shop.SHOPS;
        expect(game.shop.buyMod('training')).toBe(false);
        game.placePlayer(at.x, at.z);
        game.run(0.05);
        expect(rowsText()).toHaveLength(2);
        vi.useFakeTimers();
        game.unlocks.applyUnlock({ id: 'runner' });
        vi.advanceTimersByTime(2000);
        expect(elementById('toast').textContent).toBe('New at the Upgrade square: Crew training');
        game.run(0.05);
        expect(rowsText()[2]).toBe('💪Crew training · level 1Fish, chop, runners +0% → +15%$80');
        expect(game.shop.buyMod('training')).toBe(true);
    });

    it('crew training speeds up the runners too, up to twice as fast', async () =>
    {
        const game = await loadGame({ tiles: bought('runner'), money: 1e9 });
        game.run(0.05);
        expect(game.runner.runners[0].pose.speed).toBe(3.3);
        game.shop.buyMod('training');
        game.run(0.05);
        expect(game.runner.runners[0].pose.speed).toBeCloseTo(3.3 * 1.15);

        for (let i = 0; i < 7; i++)
        {
            game.shop.buyMod('training');
        }

        game.run(0.05);
        expect(game.runner.runners[0].pose.speed).toBeCloseTo(6.6);
    });

    it('buys a level with a tap: better products sell for more', async () =>
    {
        const game         = await loadGame({ money: 50 });
        const [at]         = game.shop.SHOPS;
        const { C1, SLED } = game.counters;
        game.placePlayer(at.x, at.z);
        game.run(0.05);
        (elementById('shopRows').children[0] as HTMLButtonElement).click();
        expect(game.wallet.money).toBe(10);
        expect(game.economy.mods.fillets).toBe(1);
        expect([C1.price, SLED.price]).toEqual([5, 8]);
        expect(elementById('toast').textContent).toBe('Fine fillets: level 1');
        expect(rowsText()[0]).toBe('🐟Fine fillets · level 2Prices +25% → +56%$64');
        expect(JSON.parse(localStorage.getItem('floe-market-v1')!).mods).toMatchObject({ fillets: 1 });
        expect(game.shop.buyMod('fillets')).toBe(false); // can't afford the next one
    });

    it('marketing brings customers in faster and makes room for more in the queue, up to a limit', async () =>
    {
        const game   = await loadGame({ money: 1e9 });
        const { C1 } = game.counters;

        for (let i = 0; i < 8; i++)
        {
            expect(game.shop.buyMod('marketing')).toBe(true);
        }

        expect(game.shop.buyMod('marketing')).toBe(false);
        expect(elementById('toast').textContent).toBe('Marketing: TV ad');
        C1.trading.plan.patience = 1e9;
        game.runUntil(() => C1.trading.queue.length === 14, 40);
        // the long queue turns the corner rather than running out across the road
        game.runUntil(() => C1.trading.queue.every(customer => customer.arrived), 20);
        expect(Math.max(...C1.trading.queue.map(customer => customer.x))).toBeLessThan(8);
    });

    it('crew training makes fishing and chopping faster', async () =>
    {
        const slices = async (levels: number) =>
        {
            const game = await loadGame({ tiles: bought('runner'), money: 1e9 });

            for (let i = 0; i < levels; i++)
            {
                game.shop.buyMod('training');
            }

            game.placePlayer(-4.5, -5.2);
            game.run(6);

            return game.stations.pile.totalCount;
        };

        expect(await slices(8)).toBeGreaterThan(await slices(0) * 1.5);
    });

    it("stage 2's circle sits in the restaurant, with the kitchen crew and the sushi marketing", async () =>
    {
        const game   = await loadGame({ tiles: bought('sushi', 'premium'), money: 1e9 });
        const [, at] = game.shop.SHOPS;
        game.placePlayer(at.x, at.z);
        game.run(0.05);
        expect(elementById('shopTitle').textContent).toBe('Restaurant upgrades');
        expect(rowsText()[2]).toBe('🧑‍🍳Kitchen crew · level 1Kitchen +0% → +15%$10k');
        game.shop.buyMod('specials');
        expect(game.restaurant.platePrice()).toBe(Math.round(300 * 1.25 * 1.6));
        expect(game.counters.TAKEOUT.price).toBe(Math.round(350 * 1.25 * 1.6));

        for (let i = 0; i < 8; i++)
        {
            game.shop.buyMod('promo');
        }

        expect(elementById('toast').textContent).toBe('Marketing: World famous');
        game.run(0.05);
        expect(rowsText()[1]).toBe('📣Marketing · World famousCustomers +330% · fully upgradedMax');
    });

    it('the kitchen crew speeds up the runner too, once the restaurant is open', async () =>
    {
        const game = await loadGame({ tiles: bought('runner'), money: 1e9 });

        for (let i = 0; i < 8; i++)
        {
            game.shop.buyMod('crew');
        }

        game.run(0.05);
        expect(game.runner.runners[0].pose.speed).toBe(3.3); // not in the market: crew training is the market's
        game.unlocks.applyUnlock({ id: 'sushi', silent: true });
        game.run(0.05);
        expect(game.runner.runners[0].pose.speed).toBeCloseTo(6.6); // twice as fast, at most
    });

    it('the kitchen crew makes the chefs faster, but not the rice: more of that takes more terraces', async () =>
    {
        const game = await loadGame({ tiles: bought('sushi', 'paddy'), money: 1e9, fish: 1, rice: 1 });

        for (let i = 0; i < 8; i++)
        {
            game.shop.buyMod('crew');
        }

        game.simulation.restaurant.spawnT = Infinity;
        game.runUntil(() => game.restaurant.beltSlots.some(slot => slot.totalCount > 0), 1.2);
        game.run(16 / 1.15 ** 8 + 0.1);
        expect(game.simulation.farm.cells.every(cell => cell.grow >= 1)).toBe(false);
    });
});

describe('the modifier overview', () =>
{
    it('lists every modifier in play, as a percentage, with the rating counted into customers', async () =>
    {
        const game = await loadGame({ money: 1e9 });
        game.rate(5);
        game.shop.buyMod('fillets');
        game.shop.buyMod('fillets');
        game.run(0.05);
        expect([...elementById('mods').children].map(element => element.textContent)).toEqual([
            '🐟Prices+56%', '📣Customers+40%', '💪Speed+0%', // ★5 brings them in ×1.4
        ]);
        expect(elementById('mods').children[0].lastElementChild!.className).toBe('up');
        game.shop.buyMod('marketing');
        game.run(0.05);
        expect(elementById('mods').children[1].textContent).toBe('📣Customers+68%'); // ×1.2 marketing, ×1.4 rating
        game.rate(1);
        game.run(0.05);
        expect(elementById('mods').children[1].textContent).toBe('📣Customers−28%'); // ×1.2, ×0.6
        expect(elementById('mods').children[1].lastElementChild!.className).toBe('down');
    });

    it("in stage 2, counts the premium menu in prices, and leaves out fishing, which the kitchen can't outpace", async () =>
    {
        const game = await loadGame({ tiles: bought('sushi', 'premium'), money: 1e9 });
        game.shop.buyMod('training');
        game.run(0.05);
        expect([...elementById('mods').children].map(element => element.textContent)).toEqual([
            '🍣Prices+60%', '📣Customers+0%', '🧑‍🍳Kitchen+0%',
        ]);
    });

    it('keeps upgrade levels across a reload, and converts test builds that had price tiles', async () =>
    {
        const g1 = await loadGame({ tiles: bought('runner'), money: 1e9 });
        g1.shop.buyMod('marketing');
        g1.shop.buyMod('training');
        const g2 = await loadGame(localStorage.getItem('floe-market-v1')!);
        expect(g2.economy.mods).toMatchObject({ marketing: 1, training: 1 });
        const old = g2.saveMod.migrate({ v: 4, tiles: [{ id: 'steak', level: 3 }, { id: 'menu', level: 2 }], mods: { crew: 99 } });
        expect(old.mods).toEqual({ fillets: 3, specials: 2, crew: 8 });
    });
});
