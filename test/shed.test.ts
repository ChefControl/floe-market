import { describe, expect, it, vi } from 'vitest';
import { bought, loadGame } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;
const rowsText    = () => [...elementById('shopRows').children].map(element => element.textContent);
type Game = Awaited<ReturnType<typeof loadGame>>;

const stand = (game: Game, at: { x: number; z: number }) =>
{
    game.placePlayer(at.x, at.z);
    game.run(0.3);
};

describe('the fertilizer shed', () =>
{
    it("isn't there before the takeout kiosk: nothing to stand on, and no fertilizer for sale", async () =>
    {
        const game              = await loadGame({ tiles: bought('sushi', 'paddy', 'plot2', 'plot3'), money: 1e9 });
        const { SHED_AT, shed } = game.shed;
        stand(game, SHED_AT);
        expect(shed.visible).toBe(false);
        expect(game.player.g.position.z).toBeLessThan(SHED_AT.z - 1); // kept on the path
        expect(elementById('shop').hidden).toBe(true);
        expect(game.shop.buyMod('fertilizer')).toBe(false);
        stand(game, game.shop.SHOPS[1]);
        expect(rowsText().some(label => label.includes('fertilizer'))).toBe(false); // not on the upgrade square either
    });

    it('opens with the kiosk, says so, and sells fertilizer on a deck off the end of the path', async () =>
    {
        const game = await loadGame({ tiles: bought('sushi', 'paddy'), money: 1e9 });
        vi.useFakeTimers();
        const { SHED_AT, shed } = game.shed;
        game.unlocks.applyUnlock({ id: 'kiosk' });
        expect(shed.visible).toBe(true);
        expect(elementById('toast').textContent).toBe('Takeout kiosk unlocked');
        vi.advanceTimersByTime(2000);
        expect(elementById('toast').textContent).toBe('New: the Fertilizer shed, by the water wheel');
        expect([...document.querySelectorAll('.ptr')].map(element => element.textContent)).toContain('🌿');

        stand(game, SHED_AT);
        expect(game.player.g.position.x).toBeCloseTo(SHED_AT.x);
        expect(game.player.g.position.z).toBeCloseTo(SHED_AT.z);
        expect(game.player.g.position.y).toBeCloseTo(game.layout.SHED_YARD.y, 2); // up on the deck
        expect(elementById('shop').hidden).toBe(false);
        expect(elementById('shopTitle').textContent).toBe('Fertilizer shed');
        expect(rowsText()).toEqual(['🌿Rice fertilizer · next: CompostRice growth +0% → +50%$200k']);
        (elementById('shopRows').children[0] as HTMLButtonElement).click();
        expect(game.economy.mods.fertilizer).toBe(1);
        expect(rowsText()).toEqual(['🌿Rice fertilizer · next: Fish mealRice growth +50% → +125%$400k']);
        stand(game, game.shop.SHOPS[1]);
        expect(elementById('shopTitle').textContent).toBe('Restaurant upgrades');
        expect(rowsText()).toHaveLength(3); // prices, marketing and the crew, as before
    });

    it('sells a level of fertilizer for each press of E while standing on its square', async () =>
    {
        const game = await loadGame({ tiles: bought('sushi', 'paddy', 'kiosk'), money: 1e9 });
        game.press('e');
        game.run(0.1);
        game.press('e', 'keyup');
        expect(game.economy.mods.fertilizer).toBe(0); // not on the square: nothing
        stand(game, game.shed.SHED_AT);
        game.press('e');
        game.run(0.5);
        expect(game.economy.mods.fertilizer).toBe(1); // held down, it's still the one
        expect(rowsText()).toEqual(['🌿Rice fertilizer · next: Fish mealRice growth +50% → +125%$400k']);
        game.press('e', 'keyup');
        game.run(0.05);
        game.press('e');
        game.run(0.05);
        expect(game.economy.mods.fertilizer).toBe(2);
        game.press('e', 'keyup');
        stand(game, game.shop.SHOPS[1]);
        game.press('e');
        game.run(0.05);
        expect(game.economy.mods.specials + game.economy.mods.promo + game.economy.mods.crew).toBe(0); // the restaurant's square has three: E picks none
    });

    it('makes the terraces ripen faster, with a sack of each kind in the shed', async () =>
    {
        const game = await loadGame({ tiles: bought('sushi', 'paddy', 'kiosk'), money: 1e9 });
        const cell = game.rice.field.cells[0];

        for (let i = 0; i < 3; i++)
        {
            expect(game.shop.buyMod('fertilizer')).toBe(true);
        }

        expect(game.shop.buyMod('fertilizer')).toBe(false); // three kinds, then it's fully upgraded
        expect(elementById('toast').textContent).toBe('Rice fertilizer: Spring minerals');
        cell.grow = 0;
        game.run(1);
        expect(cell.grow).toBeCloseTo(1.5 ** 3 / 30, 2);
        expect(game.shed.sacks.map(object => object.visible)).toEqual([true, true, true]);
    });

    it('is still open after a reload, with its fertilizer and sacks, and in the modifier overview', async () =>
    {
        const g1 = await loadGame({ tiles: bought('sushi', 'paddy', 'kiosk'), money: 1e9 });
        g1.shop.buyMod('fertilizer');
        g1.shop.buyMod('fertilizer');
        const game = await loadGame(localStorage.getItem('floe-market-v1')!);
        game.run(0.05);
        expect(game.shed.shed.visible).toBe(true);
        expect(game.economy.mods.fertilizer).toBe(2);
        expect(game.shed.sacks.map(object => object.visible)).toEqual([true, true, false]);
        expect([...elementById('mods').children].map(element => element.textContent)).toContain('🌿Rice growth+125%');
    });
});
