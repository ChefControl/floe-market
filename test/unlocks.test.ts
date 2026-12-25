// Upgrade tiles and what each upgrade does.
import { describe, expect, it, vi } from 'vitest';
import type { UnlockId } from '../src/unlocks';
import { bought, loadGame, MARKET } from './helpers';
import { withPeople } from './peopleShapes';

const STAGE2: UnlockId[] = ['paddy', 'farmer', 'seats', 'chef', 'tables', 'plot2', 'runner3', 'chef3', 'tables2', 'plot3', 'kiosk', 'porter', 'premium'];
const elementById        = (id: string) => document.getElementById(id)!;

describe('what is on offer', () =>
{
    it('puts terrace tiles on their terraces, above the water', async () =>
    {
        const game  = await loadGame({ tiles: bought('sushi', 'paddy') });
        const plot2 = game.unlocks.tiles.find(tile => tile.id === 'plot2')!;
        expect(game.unlocks.viewOf(plot2).d.mesh.position.y).toBeGreaterThan(game.layout.TERRACES[1].top + 0.07);
    });
});

describe('stage progress', () =>
{
    it('counts the market upgrades, then the restaurant ones', async () =>
    {
        const game = await loadGame({ tiles: bought('pack', 'korki') });
        expect([elementById('stageNum').textContent, elementById('stageName').textContent, elementById('stageCount').textContent]).toEqual(['1', 'Fish Market', '1/8']);
        MARKET.slice(1).forEach(id => game.unlocks.applyUnlock({ id: id as UnlockId, silent: true }));
        expect(elementById('stageCount').textContent).toBe('Floe Sushi ready');
        expect(elementById('stage').classList.contains('ready')).toBe(true);
        game.unlocks.applyUnlock({ id: 'sushi', silent: true });
        expect([elementById('stageNum').textContent, elementById('stageName').textContent, elementById('stageCount').textContent]).toEqual(['2', 'Floe Sushi', '0/13']);
        expect(elementById('stage').classList.contains('s2')).toBe(true);
        STAGE2.forEach(id => game.unlocks.applyUnlock({ id, silent: true }));
        expect(elementById('stageCount').textContent).toBe('Complete');
    });
});

describe('upgrades', () =>
{
    it('opens the sled window in the fence with a pop-in animation', async () =>
    {
        const game     = await loadGame();
        const { SLED } = game.counters;
        game.unlocks.applyUnlock({ id: 'sled' });
        expect(SLED.enabled).toBe(true);
        expect(SLED.meshes.every(object => object.visible)).toBe(true);
        expect(game.world.gapLogs.every(object => !object.visible)).toBe(true);
        game.run(0.6);
        expect(SLED.meshes[0].scale.x).toBe(1);
    });

    it('sets up the roulette table', async () =>
    {
        const game = await loadGame();
        game.unlocks.applyUnlock({ id: 'roulette' });
        game.run(0.6);
        expect(game.unlocks.viewOf(game.unlocks.tiles.find(tile => tile.id === 'roulette')!).d.mesh.visible).toBe(false);
    });

    it('announces unlocks, and when a stage is built', async () =>
    {
        const game = await loadGame({ tiles: bought(...MARKET.filter(id => id !== 'net')) });
        vi.useFakeTimers();
        const toast = elementById('toast');
        game.unlocks.applyUnlock({ id: 'net' });
        expect(toast.textContent).toBe('Ice net unlocked');
        vi.advanceTimersByTime(2000); // each message gets its turn
        expect(toast.textContent).toBe('Floe Sushi is ready to open');
        vi.advanceTimersByTime(2000);
        game.unlocks.applyUnlock({ id: 'sushi', silent: true });
        STAGE2.slice(0, -1).forEach(id => game.unlocks.applyUnlock({ id, silent: true }));
        game.unlocks.applyUnlock({ id: 'premium' });
        expect(toast.textContent).toBe('Premium menu unlocked');
        vi.advanceTimersByTime(2000);
        expect(toast.textContent).toBe('Floe Sushi is fully built');
    });

    it('applies saved upgrades silently on load', async () =>
    {
        await loadGame({ tiles: bought('net') });
        expect(elementById('toast').textContent).toBe('');
    });
});

describe('the spotlight on a new upgrade', () =>
{
    it('has the camera go over to what it built and come in close for a couple of seconds, then back to the player', async () =>
    {
        const game                      = await loadGame({ tiles: bought('pack') });
        const { SPOT_WAIT: SPOT_WAIT2 } = await import('../src/spotlight');
        const { view }                  = game.stage;
        const focus                     = view.focus.clone();
        game.unlocks.applyUnlock({ id: 'turret' });
        game.run(SPOT_WAIT2 + 0.8);
        expect(view.k).toBeCloseTo(1);
        expect(view.close).toBeCloseTo(0.6);
        expect(Math.hypot(view.focus.x + 6.9, view.focus.z + 5.9)).toBeLessThan(0.6); // the harpoon by the north fence
        expect(view.focus.y).toBeGreaterThan(0.5);
        game.run(1.2);
        expect(view.close).toBeCloseTo(0.6); // still holding on it
        game.run(1);
        expect(view.k).toBe(0);
        expect(view.close).toBe(1);
        expect(view.focus.equals(focus)).toBe(true);
    });

    it('has the player in it when there is nothing new to see, like snow boots', async () =>
    {
        const game                      = await loadGame({ tiles: bought('pack', 'turret', 'roulette', 'runner') });
        const point                     = game.standing;
        const { SPOT_WAIT: SPOT_WAIT2 } = await import('../src/spotlight');
        await withPeople();
        game.player.g.redress();
        game.unlocks.applyUnlock({ id: 'boots' });
        game.run(SPOT_WAIT2 + 0.8);
        expect(game.stage.view.close).toBeLessThan(1);
        expect(Math.hypot(game.stage.view.focus.x - point.x, game.stage.view.focus.z - point.z)).toBeLessThan(0.1);
    });

    it('goes straight on to a second upgrade bought while it is still showing', async () =>
    {
        const game                      = await loadGame({ tiles: bought('pack') });
        const { view }                  = game.stage;
        const focus                     = view.focus.clone();
        const { SPOT_WAIT: SPOT_WAIT2 } = await import('../src/spotlight');
        game.unlocks.applyUnlock({ id: 'turret' });
        game.run(SPOT_WAIT2 + 1);
        game.unlocks.applyUnlock({ id: 'korki' });
        game.run(0.1);
        expect(view.close).toBeCloseTo(0.6); // stays in close
        game.run(SPOT_WAIT2 + 1);
        const statue = game.korki.korkiStatue()!.position;
        expect(Math.hypot(view.focus.x - statue.x, view.focus.z - statue.z)).toBeLessThan(0.1);
        game.run(2);
        expect(view.close).toBe(1);
        expect(view.focus.equals(focus)).toBe(true);
    });

    it("doesn't play on load", async () =>
    {
        const { SPOT_WAIT } = await import('../src/spotlight');
        const game          = await loadGame({ tiles: bought('net') });
        game.run(SPOT_WAIT + 1);
        expect(game.stage.view.close).toBe(1);
    });

    it("doesn't play for players who prefer less motion", async () =>
    {
        const { SPOT_WAIT } = await import('../src/spotlight');
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        const game = await loadGame();
        game.unlocks.applyUnlock({ id: 'turret' });
        game.run(SPOT_WAIT + 1);
        expect(game.stage.view.close).toBe(1);
    });

    it("doesn't play for the stage-up, which has a show of its own", async () =>
    {
        const { SPOT_WAIT } = await import('../src/spotlight');
        const game          = await loadGame({ tiles: bought(...MARKET), money: 12000 });
        game.unlocks.applyUnlock({ id: 'sushi' });
        game.run(SPOT_WAIT + 1);
        expect(game.stage.view.close).toBe(1);
    });
});
