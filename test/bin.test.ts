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

    it("what's thrown away by the fish pile doesn't come straight back: picking up waits till they step out and back in", async () =>
    {
        const game           = await loadGame({ back: 6 }); // (arms full: nothing's flying into them as they toss)
        const { BINS }       = await import('../src/bin');
        const { PILE, pile } = await import('../src/stations');
        const items          = await import('../src/items');

        for (let i = 0; i < 4; i++)
        {
            pile.put(items.newFillet());
        }

        const bin = BINS[0];
        // in reach of both the bin and the pile
        game.placePlayer(bin.spot.x - 0.2, bin.spot.z + 0.95);
        game.press('e');
        game.run(0.1);
        game.press('e', 'keyup');
        expect(game.player.back.totalCount).toBe(0);
        game.run(1);
        expect(game.player.back.totalCount).toBe(0);
        expect(pile.items.length).toBe(4);
        // out of the pile's reach, and back
        game.placePlayer(PILE.x, PILE.z + 2.2);
        game.run(0.2);
        expect(game.player.back.totalCount).toBe(0);
        game.placePlayer(bin.spot.x - 0.2, bin.spot.z + 0.95);
        game.run(0.5);
        expect(game.player.back.totalCount).toBeGreaterThan(0);
    });

    it('all stand on their own floors, out of the way, and well away from the cellar hatch', async () =>
    {
        const game     = await loadGame({ tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu: 2 });
        const { BINS } = await import('../src/bin');
        const layout2  = game.layout;

        for (const second of BINS)
        {
            game.simulation.places.level.down = second.spot.down;
            const other = { x: second.spot.x, z: second.spot.z };
            layout2.keepOnFloor(other, layout2.walkable());
            expect([other.x, other.z]).toEqual([second.spot.x, second.spot.z]);
            expect(layout2.groundY({ point: second.spot, down: second.spot.down })).toBeCloseTo(second.spot.y, 1);

            if (!second.spot.down)
            {
                expect(Math.hypot(second.spot.x - layout2.HATCH_AT.x, second.spot.z - layout2.HATCH_AT.z)).toBeGreaterThanOrEqual(3);
            }
        }

        // and none where a tile is bought (up top): standing on one never also offers a bin's E
        const { tiles } = await import('../src/unlocks');

        for (const bin2 of BINS.filter(bin3 => !bin3.spot.down))
        {
            for (const tile of tiles.filter(tile2 => tile2.stage <= 2 && tile2.stage >= bin2.spot.stage && !tile2.menu))
            {
                const dx = Math.max(0, Math.abs(bin2.spot.x - tile.x) - tile.half);
                const dz = Math.max(0, Math.abs(bin2.spot.z - tile.z) - tile.half);
                expect(Math.hypot(dx, dz), tile.id).toBeGreaterThan(1.1);
            }
        }

        game.simulation.places.level.down = false;
    });
});
