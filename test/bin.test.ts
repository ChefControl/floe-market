import { binNear } from '../src/ecs/bins';
import { describe, expect, it } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;

describe('the bins', () =>
{
    it("throw away what you're carrying with a press of E, at the market's bin", async () =>
    {
        const game     = await loadGame({ back: 6 });
        const { BINS } = await import('../src/bin');
        const market   = BINS[0];
        game.run(0.1);

        const collectMap = () =>
        {
            const result = [];

            for (const second of BINS.filter(second => second.g.visible))
            {
                result.push(second.spot.stage);
            }

            return result;
        };

        expect(collectMap()).toEqual([1]);

        expect(game.player.back.totalCount).toBe(6);
        game.press('e');
        game.run(0.2);
        game.press('e', 'keyup');
        expect(game.player.back.totalCount).toBe(6);
        // at it, the tip says how, and E empties their arms into it, lid open
        game.placePlayer(market.spot.x, market.spot.z + 0.95);
        game.run(0.1);
        expect(elementById('tip').classList.contains('on')).toBe(true);
        expect(elementById('tip').textContent).toContain('Bin');
        game.press('e');
        game.run(0.1);
        expect(game.player.back.totalCount).toBe(0);
        expect(market.open).toBeGreaterThan(0.5);
        game.press('e', 'keyup');
        game.run(1.5);
        expect(market.open).toBeLessThan(0.1);
        expect(elementById('tip').classList.contains('on')).toBe(false); // nothing left to throw away
    });

    it('has more on the farm path from stage 2, and in the cellar for stage 3, each only on its own level', async () =>
    {
        const game     = await loadGame({ tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI), back: 4 });
        const { BINS } = await import('../src/bin');
        const farm     = BINS.find(second => second.spot.stage === 2)!;
        game.run(0.1);
        expect(farm.g.visible).toBe(true);
        game.standing.set(farm.spot.x, farm.spot.y, farm.spot.z + 0.95);
        game.run(0.1);
        game.press('e');
        game.run(0.1);
        game.press('e', 'keyup');
        expect(game.player.back.totalCount).toBe(0);

        const ring  = await loadGame({ tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu: 2, level: 1, hands: { bowl: 3 } });
        const bins  = await import('../src/bin');
        const below = bins.BINS[bins.BINS.length - 1];
        // the cellar's isn't there from up on the dock, right over it
        ring.simulation.places.level.down = false;
        expect(binNear(ring.simulation.places, below.spot)).toBe(null);
        ring.simulation.places.level.down = true;
        expect(binNear(ring.simulation.places, below.spot)).toEqual(below.spot);
        ring.standing.set(below.spot.x + 0.95, below.spot.y, below.spot.z);
        ring.run(0.1);
        expect(ring.player.back.totalCount).toBe(3);
        ring.press('e');
        ring.run(0.1);
        ring.press('e', 'keyup');
        expect(ring.player.back.totalCount).toBe(0);
    }, 30_000); // 10.8 s of 15 on CI under coverage

    it('holding E down at a bin throws away once: what you pick up after stays', async () =>
    {
        const game     = await loadGame({ back: 3 });
        const { BINS } = await import('../src/bin');
        const items    = await import('../src/items');
        const bin      = BINS[0];
        game.placePlayer(bin.spot.x, bin.spot.z + 0.95);
        game.press('e');
        game.run(0.1);
        expect(game.player.back.totalCount).toBe(0);
        game.player.back.put(items.newFillet());
        game.run(0.5);
        expect(game.player.back.totalCount).toBe(1);
        game.press('e', 'keyup');
    });
});
