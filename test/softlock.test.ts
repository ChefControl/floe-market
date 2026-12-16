// Situations a player could get stuck in for good, and the ways out the game guarantees.
import { platesOut } from '../src/ecs/restaurant';
import { FIELD_STACK } from '../src/ecs/marketPlan';
import { describe, expect, it } from 'vitest';
import { play, ringModules } from './bot';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';
import { ring } from './stage3Ring';

const SUSHI = [...MARKET, 'sushi', ...FLOE_SUSHI];

function wade(game: Awaited<ReturnType<typeof loadGame>>)
{
    for (const cell of game.simulation.farm.cells)
    {
        game.placePlayer(cell.x, cell.z);
        game.run(0.3);
    }
}

describe('no way to get stuck', () =>
{
    it('no rice anywhere, arms full of fish the tray has no room for: wading into ripe rice sends fish back to the pile', async () =>
    {
        const game                   = await loadGame({ tiles: bought('pack', 'sushi'), back: 14, fish: 48 });
        const { RICE_DROP, ricePot } = game.restaurant;
        const { pile }               = game.stations;
        expect(game.wallet.money).toBe(0);
        game.run(15.1); // the patch ripens
        wade(game);
        const bags = game.player.back.count('rice');
        expect(bags).toBe(6);
        expect(game.player.back.count('fish')).toBe(8); // a slice the kitchen couldn't take for each bag...
        game.run(1);
        expect(pile.totalCount).toBe(6); // ...is back on the pile
        game.placePlayer(RICE_DROP.x, RICE_DROP.z);
        game.run(1);
        expect(game.player.back.count('rice')).toBe(0);
        expect(ricePot.totalCount + platesOut(game.simulation.restaurant)).toBeGreaterThan(bags - 2); // and the chefs are already on it
        game.runUntil(() => game.cashAt({ cash: game.restaurant.register }) > 0, 90);
    });

    it('throws away fish the kitchen and the pile have no room for', async () =>
    {
        const game = await loadGame({ tiles: bought('pack', 'sushi'), back: 14, fish: 48, pile: 60 });
        game.run(15.1);
        wade(game);
        expect(game.player.back.count('rice')).toBe(6);
        expect(game.stations.pile.totalCount).toBe(game.stations.pile.cap);
    });

    it('keeps fish the kitchen could still take: harvesting fills the room in your arms', async () =>
    {
        const game = await loadGame({ tiles: bought('pack', 'sushi'), back: 10 });
        game.run(15.1);
        wade(game);
        expect(game.player.back.count('fish')).toBe(10); // go and drop them off
        expect(game.player.back.count('rice')).toBe(4);
    });

    it("can take bags off the farmer's stack before there's a rice porter", async () =>
    {
        const game = await loadGame({ tiles: bought('sushi', 'paddy'), field: 5 });
        game.placePlayer(FIELD_STACK.x, FIELD_STACK.z);
        game.run(1);
        expect(game.player.back.count('rice')).toBe(5);
    });

    it('the chefs pack only a few boxes ahead for the kiosk, so plates keep coming for diners', async () =>
    {
        const game                  = await loadGame({ tiles: bought('sushi', 'kiosk', 'chef'), fish: 20, rice: 20 });
        const { TAKEOUT }           = game.counters;
        const { restaurant: floor } = game.simulation;
        TAKEOUT.trading.plan.maxQueue = 0;
        floor.spawnT = Infinity;
        game.run(30);
        expect(TAKEOUT.stock.totalCount).toBe(4);
        expect(game.restaurant.beltSlots.filter(slot => slot.totalCount > 0).length).toBeGreaterThan(8);
    });

    it('a player who has lost everything in stage 2 earns their way back', async () =>
    {
    // stage 2 always has the market's fishing machines and runner; no money, no rice, nothing in stock
        const game       = await loadGame({ tiles: bought('pack', 'turret', 'runner', 'net', 'sushi') });
        const { earned } = play({ game2: game, seconds: 4 * 60 });
        expect(earned).toBeGreaterThan(500);
    });

    it('a player broke after buying into the ring earns their way back: the rack, the barrel and the pot are enough', async () =>
    {
        const game = await loadGame({ tiles: bought(...SUSHI, 'dohyo'), fugu: 2, level: 1 });
        expect(game.wallet.money).toBe(0);

        const { headless } = await import('../src/headless');
        const ring         = await ringModules();
        headless.on = true;
        let earned = 0;

        try
        {
            earned = play({ game2: game, seconds: 4 * 60, dt: 0.05, ring }).earned;
        }
        finally
        {
            headless.on = false;
        }

        expect(earned).toBeGreaterThanOrEqual(10_000); // the first rack's price, ten chips
    });

    it('the cellar: arms full of ready rice, the ledge full and the counter full, the counter swaps the rice for bowls', async () =>
    {
    // (report 22: the pot can't cook with the counter full, the counter waits on free arms, the ledge on the pot)
        const { g, plan, fight, at, F } = await ring({
            hands: { rrice: 40 }, ring: { pantry: { rice: 24, fish: 15 }, counter: Array(40).fill(false), pot: Array(31).fill(false) },
        });
        const back = g.player.back;
        expect(F().pantry.rice).toBe(fight.LEDGE_CAP);
        expect(back.count('rrice')).toBe(back.cap);
        expect(fight.canCookNow()).toBe(false);
        at(plan.POT_PAD);
        g.run(1);
        expect(back.count('rrice')).toBe(back.cap); // nowhere to put it down at the pot
        at(plan.COUNTER_PAD);
        g.run(2);
        expect(back.count('rrice')).toBe(0); // in the bin...
        expect(back.count('bowl')).toBe(back.cap);
        expect(F().pot.length + F().counter.length).toBe(31 + 40 - back.cap); // (the pot ladles more onto the counter)
        at(plan.BAR_PAD);
        g.run(2);
        expect(back.count('bowl')).toBe(0);
    }, 30_000);

    it('the cellar: ready ones the ledge still has room for stay in your arms at the counter', async () =>
    {
        const { g, plan, at, F } = await ring({ hands: { rrice: 40 }, ring: { pantry: { rice: 10, fish: 15 }, counter: Array(40).fill(false) } });
        const back               = g.player.back;
        const count2             = back.count('rrice');
        at(plan.COUNTER_PAD);
        g.run(2);
        expect(back.count('rrice')).toBe(count2);
        expect(F().counter).toHaveLength(40);
    }, 30_000);

    it('a whole game never stalls: something new is bought at least every six minutes', async () =>
    {
        const game            = await loadGame();
        const { bought: got } = play({ game2: game, seconds: 45 * 60 });
        expect(got.some(purchase => purchase.id === 'sushi')).toBe(true);
        const gaps = got.map((purchase, i) => purchase.t - (i ? got[i - 1].t : 0));
        expect(Math.max(...gaps)).toBeLessThan(6 * 60);
    }, 120_000);
});
