import { tilesOnFloor } from './atTheShop';
import { Color } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { bought, loadGame, MARKET } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;

describe('the stage-up', () =>
{
    it("keeps all the market's runners for the restaurant, fish and all", async () =>
    {
        const game        = await loadGame({ tiles: bought(...MARKET), money: 12000 });
        const { runners } = game.runner;
        expect(runners).toHaveLength(2);
        const second = runners[1];

        for (let i = 0; i < 3; i++)
        {
            second.back.put(game.items.newFillet());
        }

        const gold = game.unlocks.tiles.find(tile => tile.id === 'sushi')!;
        game.placePlayer(gold.x, gold.z);
        game.press('e');
        game.runUntil(() => game.layout.stage.n === 2, 5);
        game.press('e', 'keyup');
        game.run(4);
        expect(runners).toHaveLength(2);
        expect(second.g.visible).toBe(true);
        game.runUntil(() => game.restaurant.fishTray.totalCount >= 3, 20); // its fish goes to the kitchen line
    });

    it('loads a restaurant with the runners the market had', async () =>
    {
        const game = await loadGame({ tiles: bought(...MARKET, 'sushi') });
        expect(game.runner.runners).toHaveLength(2);
    });

    it('plays when the gold tile is paid off: banner, camera pull-back, the old counters out and the restaurant in', async () =>
    {
        const game                           = await loadGame({ tiles: bought(...MARKET, 'korki'), money: 12000, c1: 4, c1c: 12 });
        const boat                           = game.casino.casinoPieces();
        const { staging, view, STAGE2_ZOOM } = game.stage;
        const { stage1Only, stage2Only }     = game.world;
        const gold                           = game.unlocks.tiles.find(tile => tile.id === 'sushi')!;
        const statue                         = game.korki.korkiStatue()!;
        game.placePlayer(gold.x, gold.z);
        game.press('e');
        game.runUntil(() => game.layout.stage.n === 2, 5);
        game.press('e', 'keyup');
        expect(staging()).toBe(true);
        expect(elementById('banner').classList.contains('on')).toBe(true);
        expect(elementById('banner').textContent).toBe('Stage 1 completeFish Market');
        expect(tilesOnFloor(game)).toHaveLength(0); // stage 2's, and the casino boat's games, wait for the show
        game.run(1.6);
        expect(stage1Only.fence.visible).toBe(false);
        expect(game.counters.C1.meshes.every(object => !object.visible)).toBe(true);
        expect(view.k).toBeGreaterThan(0.5);
        expect(view.zoom).toBeGreaterThan(STAGE2_ZOOM);
        game.run(0.8);
        expect(elementById('banner').textContent).toBe('Stage 2Floe Sushi');
        expect(game.korki.STATUE.z).toBe(game.korki.GARDEN_SPOT.statue.z);
        game.ui.hud(0.016); // confetti falling
        expect(elementById('confetti').hidden).toBe(false);

        for (let i = 0; i < 100 && !elementById('confetti').hidden; i++)
        {
            game.ui.hud(0.05);
        }

        expect(elementById('confetti').hidden).toBe(true); // all fallen: the canvas goes, so it isn't drawn over the game
        game.run(5);
        expect(staging()).toBe(false);
        expect(elementById('banner').classList.contains('on')).toBe(false);
        expect([view.k, view.zoom]).toEqual([0, STAGE2_ZOOM]);
        expect(stage2Only.trees.scale.y).toBe(1);
        expect(game.hall.hallPieces.every(group => group.visible && group.scale.x === 1)).toBe(true);
        expect(statue.visible && statue.scale.x === 1).toBe(true);
        expect(game.hall.lamps[0].intensity).toBeCloseTo(9);
        expect(tilesOnFloor(game).map(tile => tile.id)).toEqual(['paddy', 'seats', 'chef', 'slots', 'blackjack']);
        // the casino boat stays where it was all through
        expect(boat.every(object => object.visible && object.scale.x === 1)).toBe(true);
    });

    it('leaves the sled window up, shut, with a sign for the takeout to come, till the takeout kiosk opens', async () =>
    {
        const game         = await loadGame({ tiles: bought(...MARKET), money: 12000 });
        const { SLED }     = game.counters;
        const [stall, pad] = SLED.meshes;
        const parts        = stall.children.length;
        const gold         = game.unlocks.tiles.find(tile => tile.id === 'sushi')!;
        game.placePlayer(gold.x, gold.z);
        game.press('e');
        game.runUntil(() => game.layout.stage.n === 2, 5);
        game.press('e', 'keyup');
        game.run(8);
        expect(game.stage.staging()).toBe(false);
        expect(SLED.enabled).toBe(false);
        expect(pad.visible).toBe(false);
        expect(stall.visible && stall.scale.x === 1).toBe(true);
        expect(stall.children).toHaveLength(parts + 1); // the sign
        expect(stall.children[stall.children.length - 1].scale.x).toBe(1);
        game.unlocks.applyUnlock({ id: 'kiosk' });
        expect(stall.visible).toBe(false);
    });

    it('loads the shut sled window into stage 2, or not once the takeout kiosk is open', async () =>
    {
        let game = await loadGame({ tiles: bought(...MARKET, 'sushi') });
        expect(game.counters.SLED.meshes[0].visible).toBe(true);
        game = await loadGame({ tiles: bought(...MARKET, 'sushi', 'kiosk') });
        expect(game.counters.SLED.meshes[0].visible).toBe(false);
        expect(game.counters.TAKEOUT.meshes.every(object => object.visible)).toBe(true);
    });

    it('moves fast for players who prefer less motion', async () =>
    {
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        const game = await loadGame({ tiles: bought(...MARKET) });
        game.unlocks.applyUnlock({ id: 'sushi' });
        game.run(2.5);
        expect(game.stage.staging()).toBe(false);
    });
});

describe('a stage 2 save', () =>
{
    it('loads straight into the finished restaurant at dusk', async () =>
    {
        const game                       = await loadGame({ tiles: bought('roulette', 'sushi') });
        const { stage1Only, stage2Only } = game.world;
        expect(game.stage.staging()).toBe(false);
        expect(game.stage.view.zoom).toBe(game.stage.STAGE2_ZOOM);
        expect([stage1Only.fence.visible, stage1Only.road.visible, stage2Only.road.visible]).toEqual([false, false, true]);
        expect(game.farm.farmPieces.every(group => group.visible)).toBe(true);
        expect(game.hall.glowMats[0].emissiveIntensity).toBe(1);
        expect(game.layout.casinoBoat.open).toBe(true);
    });

    it('leads out to her house through a door in the east wall, and rains over the dusk, then clears back to it', async () =>
    {
        const game         = await loadGame({ tiles: bought('sushi') });
        const { RAIN_PAD } = await import('../src/rain');
        const point        = game.standing;
        const bg           = game.render.scene.background as Color;
        const dusk         = bg.clone();
        expect(dusk.equals(new Color(0xCFEAF5))).toBe(false);
        game.placePlayer(10.0, RAIN_PAD.z);
        game.run(0.05);
        expect(point.x).toBeCloseTo(10.0); // in the doorway
        game.placePlayer(10.0, 4.5);
        game.run(0.05);
        expect(point.x).toBeCloseTo(9.6); // the wall beside it
        game.placePlayer(RAIN_PAD.x, RAIN_PAD.z);
        game.run(3);
        expect(bg.equals(dusk)).toBe(false);
        game.placePlayer(15, RAIN_PAD.z);
        game.run(4);
        expect(bg.equals(dusk)).toBe(true);
    });

    it('fades the roof slopes that would hide the player, and shows them again', async () =>
    {
        const game  = await loadGame({ tiles: bought('sushi') });
        const north = game.hall.hallPieces[3].children.find(object => 'material' in object)! as unknown as { material: { opacity: number } };
        game.placePlayer(0, -2);
        game.run(1);
        expect(north.material.opacity).toBeLessThan(0.2);
        game.placePlayer(0, 14);
        game.run(1);
        expect(north.material.opacity).toBeGreaterThan(0.95);
    });
});
