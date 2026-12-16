// What the kitchen is waiting on, in speech bubbles: the cooks ask for fish or rice when the chefs are waiting on it.
import { describe, expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

describe("the kitchen's needs", () =>
{
    it('a cook asks for fish or rice once the chefs have waited on it a moment, and stops as it comes', async () =>
    {
        const game                               = await loadGame({ tiles: bought('sushi'), back: 2, backRice: 1 });
        const { asks, NEED_AFTER }               = await import('../src/needs');
        const { FISH_DROP, RICE_DROP, REGISTER } = game.restaurant;
        const [fish, rice]                       = asks.map(need => need.sprite);
        const shown                              = () => [fish.visible, rice.visible];
        game.placePlayer(REGISTER.x, REGISTER.z); // out of the way, arms full
        game.run(NEED_AFTER - 0.3);
        expect(shown()).toEqual([false, false]); // a moment's gap shows nothing
        game.run(0.5);
        expect(shown()).toEqual([true, true]);
        expect(fish.parent).toBe(game.chefs.cooks[0].g); // over the cook at the fish pad
        expect(rice.parent).toBe(game.chefs.cooks[1].g);

        game.placePlayer(FISH_DROP.x, FISH_DROP.z);
        game.run(0.3);
        expect(shown()).toEqual([false, true]); // fish in, but the chef still can't start without rice
        game.placePlayer(RICE_DROP.x, RICE_DROP.z);
        game.run(0.3);
        expect(shown()).toEqual([false, false]); // the chef is at it
        game.placePlayer(REGISTER.x, REGISTER.z);
        game.run(15); // two plates from a bag, then nothing left of either
        expect(shown()).toEqual([true, true]);
    });

    it("doesn't ask while the chefs are busy, however low the kitchen runs", async () =>
    {
        const game                 = await loadGame({ tiles: bought('sushi'), fish: 1, rice: 1, plates: 30 });
        const { asks, NEED_AFTER } = await import('../src/needs');
        game.simulation.restaurant.spawnT = Infinity;
        game.run(NEED_AFTER + 5);
        expect(game.simulation.restaurant.chefs[0].state).toBe('ready'); // a plate in hand, and no room for it on the belt
        expect(asks.map(need => need.sprite.visible)).toEqual([false, false]);
    });

    it("on the fishing pad, says the fish pile has no room once the rod's stopped, and only there (report 20)", async () =>
    {
        const game                     = await loadGame({ pile: 60 });
        const { pileFull, NEED_AFTER } = await import('../src/needs');
        const { PAD, PILE, pile }      = game.stations;
        expect(pile.totalCount).toBe(pile.cap);
        game.placePlayer(PILE.x + 3, PILE.z + 3); // off the pad: nothing, however full
        game.run(NEED_AFTER + 0.5);
        expect(pileFull.sprite.visible).toBe(false);
        game.placePlayer(PAD.x, PAD.z);
        game.run(NEED_AFTER - 0.3);
        expect(pileFull.sprite.visible).toBe(false); // a moment's wait shows nothing
        game.run(0.5);
        expect(pileFull.sprite.visible).toBe(true);
        game.placePlayer(PAD.x + 3, PAD.z + 3);
        game.run(0.1);
        expect(pileFull.sprite.visible).toBe(false); // gone as they step off
    });

    it('on the fishing pad with room on the pile, the rod fishes and nothing is said', async () =>
    {
        const game                     = await loadGame();
        const { pileFull, NEED_AFTER } = await import('../src/needs');
        const { PAD }                  = game.stations;
        game.placePlayer(PAD.x, PAD.z);
        game.run(NEED_AFTER + 0.5);
        expect(pileFull.sprite.visible).toBe(false);
    });
});
