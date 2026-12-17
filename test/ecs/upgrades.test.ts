// Buying, what's for sale and the stage changes in the simulation alone, with nothing to draw them.
import { beforeEach, describe, expect, it } from 'vitest';
import { SAIL } from '../../src/ecs/casinoBoat';
import { CELLAR_Y, type StageN } from '../../src/ecs/floorPlan';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, total, type Kind, type Stock } from '../../src/ecs/goods';
import { MARKET_SQUARE } from '../../src/ecs/marketPlan';
import { buyLevel, give } from '../../src/ecs/purchase';
import { KORKI_PAD, KORKI_STATUE, type UnlockId } from '../../src/ecs/upgradePlan';
import { isBuilt, isOffered, upgradeOf } from '../../src/ecs/upgrades';
import { IDLE } from './idle';

const TICK = 1 / 60;

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
});

function run(seconds: number, input: Partial<typeof IDLE> = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { ...IDLE, ...input });
    }
}

const find    = (id: UnlockId) => upgradeOf(game.upgrades, id);
const buy     = (id: UnlockId) => give(game, find(id));
const forSale = () => game.upgrades.lying.map(({ id }) => id);

function buildStage(stage: StageN)
{
    for (const upgrade of game.upgrades.all)
    {
        if (upgrade.stage === stage && !upgrade.gold && !upgrade.always)
        {
            give(game, upgrade, { silent: true });
        }
    }
}

function standOn(id: UnlockId)
{
    const { x, y = game.player.y, z } = find(id);
    Object.assign(game.player, { x, y, z });
}

function fill(stock: Stock, kind: Kind, pieces: number)
{
    for (let i = 0; i < pieces; i++)
    {
        addGoods(stock, { kind, value: 5 });
    }
}

describe('what is for sale', () =>
{
    it('two at a time lie on the floor, and the next one waits for its stars', () =>
    {
        run(TICK);
        expect(forSale()).toEqual(['pack', 'turret', 'korki']);
        ['pack', 'turret', 'roulette'].forEach(id => buy(id as UnlockId));
        run(TICK);
        // the ticket brings the yacht in, and its two passes once it's moored
        expect(forSale()).toEqual(['runner', 'boots', 'korki']);
        run(SAIL.in + SAIL.alongside + SAIL.gangway);
        expect(forSale()).toEqual(['runner', 'boots', 'korki', 'slots', 'blackjack']);
        expect(find('runner').open).toBe(false);
        game.reviews.push(...Array(20).fill(4));
        run(TICK);
        expect([find('runner').open, find('net').open]).toEqual([true, true]);
    });

    it('opens the next stage once everything before it is bought', () =>
    {
        buildStage(1);
        expect(isBuilt(game.upgrades, 1)).toBe(true);
        run(TICK);
        expect(forSale()).toContain('sushi');
        buy('sushi');
        buildStage(2);
        run(7);
        expect(forSale()).not.toContain('dohyo'); // nobody has made an offer yet
        game.offer.answer = 2;
        run(TICK);
        expect(forSale()).toContain('dohyo');
    });

    it('keeps the cellar shut behind its bosses', () =>
    {
        game.places.stage.n = 3;
        expect(isOffered(game.upgrades, find('washer'))).toBe(true);
        game.cellar.fight.practice = true;
        expect(isOffered(game.upgrades, find('washer'))).toBe(false);
        expect(isOffered(game.upgrades, find('buyout'))).toBe(false);
        game.cellar.fight.beaten = 5;
        expect(isOffered(game.upgrades, find('buyout'))).toBe(true);
    });
});

describe('buying', () =>
{
    it('takes the price in parts while they hold Buy, and stops when they let go', () =>
    {
        game.wallet.money = 100;
        standOn('pack');
        run(0.1);
        expect(game.wallet.money).toBe(100);
        run(0.1, { buying: () => true });
        const { paid } = find('pack');
        expect([paid > 0, paid < 30, game.wallet.money + paid]).toEqual([true, true, 100]);
        run(1);
        expect(find('pack').paid).toBe(paid);
        run(2, { buying: () => true });
        expect([find('pack').done, game.wallet.money, game.hands.arms.cap]).toEqual([true, 70, 14]);
    });

    it('every upgrade stays bought, and does what it does, even when drawing it fails', () =>
    {
        game.upgrades.watch.bought = () =>
        {
            throw new Error('nothing to draw it with');
        };

        for (const upgrade of game.upgrades.all)
        {
            expect(() => give(game, upgrade, { silent: true })).toThrow('nothing to draw it with');
        }

        const { crew, farm, restaurant, places, tills, fishing } = game;
        expect(game.upgrades.all.every(({ done }) => done)).toBe(true);
        expect([crew.runners.length, farm.planted.length, restaurant.chefs.length, restaurant.waiters.length]).toEqual([3, 3, 3, 2]);
        expect([places.stage.n, places.shedYard.open, tills.takeout.open, restaurant.premium]).toEqual([3, true, true, true]);
        expect([fishing.net, fishing.harpoon, farm.farmer, farm.porter].every(Boolean)).toBe(true);
    });

    it('a level bought at the square changes what things sell for', () =>
    {
        game.wallet.money = 45;
        expect(buyLevel(game, 'fillets')).toBe(false); // not at the square yet
        Object.assign(game.player, MARKET_SQUARE);
        expect([buyLevel(game, 'fillets'), buyLevel(game, 'fillets')]).toEqual([true, false]);
        expect([game.wallet.money, game.mods.fillets, game.trade.counters.counter.price, game.trade.counters.sled.price]).toEqual([5, 1, 5, 8]);
        game.wallet.money = 1e6;
        // there's no crew to train yet, and no shed
        expect([buyLevel(game, 'training'), buyLevel(game, 'fertilizer')]).toEqual([false, false]);
    });

    it('presents pay for themselves underfoot, one after the other', () =>
    {
        game.wallet.money = 250;
        Object.assign(game.player, { x: game.presents.tile.x, z: game.presents.tile.z });
        run(10);
        expect([game.presents.given, game.presents.tile.paid, game.wallet.money]).toEqual([2, 50, 0]);
        game.wallet.money = 100;
        Object.assign(game.player, { x: 0, z: 0 });
        run(5);
        expect([game.presents.given, game.presents.tile.paid, game.wallet.money]).toEqual([2, 50, 100]);
    });
});

describe('a stage change', () =>
{
    it('hands over what was left on the counters a second in, with rice to start on', () =>
    {
        buy('sled');
        fill(game.stores.counter, 'fish', 4);
        fill(game.stores.sled, 'fish', 3);
        fill(game.tills.counter.cash, 'bill', 2);
        buy('sushi');
        expect([game.tills.counter.open, game.tills.sled.open, game.restaurant.open]).toEqual([false, false, true]);
        expect([game.restaurant.seats.length, game.restaurant.chefs.length, game.farm.cells.length]).toEqual([10, 1, 6]);
        run(0.9);
        expect([total(game.stores.counter), total(game.stores.fishTray), total(game.stores.ricePot)]).toEqual([4, 0, 6]);
        run(0.2);
        expect([total(game.stores.counter), total(game.stores.sled), total(game.stores.fishTray), total(game.tills.register.cash)]).toEqual([0, 0, 7, 2]);
        run(6);
        expect(game.show.now).toBeNull();
    });

    it("moves Korki's pad to the garden, and his statue only if there is one", () =>
    {
        buy('sushi');
        run(7);
        expect(find('korki')).toMatchObject(KORKI_PAD.garden);
        expect(game.obstacles.boxes.statue).toEqual([]);

        game = createGame(() => 0.5);
        buy('korki');
        expect(game.obstacles.boxes.statue).toMatchObject([KORKI_STATUE.market]);
        buy('sushi');
        run(7);
        expect(game.obstacles.boxes.statue).toMatchObject([KORKI_STATUE.garden]);
    });

    it('keeps them where they are while it plays, whatever they hold down, and puts them down the ladder', () =>
    {
        game.places.stage.n = 2;
        game.wallet.money = 5000;
        fill(game.hands.arms, 'fish', 3);
        buy('dohyo');
        expect([game.wallet.money, game.takings.till]).toEqual([0, 5000]);
        const { x, z } = game.player;
        const held     = { steer: () => ({ x: 1, z: 0 }), buying: () => true };
        run(1.6, held);
        expect([game.player.x, game.player.z, game.places.level.down]).toEqual([x, z, false]);
        run(0.2, held);
        expect([game.places.level.down, game.player.y, total(game.hands.arms), total(game.stores.pile)]).toEqual([true, CELLAR_Y, 0, 3]);
        const below = game.player.x;
        run(3.7, held);
        expect(game.player.x).toBe(below);
        run(0.3, held);
        expect(game.player.x).toBeGreaterThan(below);
    });

    it('goes three times as fast for players who prefer less motion', () =>
    {
        game.places.stage.n = 2;
        buy('dohyo');
        run(2.2, { hurry: () => true });
        expect([game.show.now, game.places.level.down]).toEqual([null, true]);
    });

    it('gives the till back when Mr. Fugu is bought out', () =>
    {
        game.places.stage.n = 3;
        game.takings.till = 900;
        buy('buyout');
        expect([game.wallet.money, game.takings.till, game.takings.boughtOut, game.show.now?.tillBack]).toEqual([900, 0, true, 900]);
    });
});
