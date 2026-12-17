import { cellarRules } from './cellarRules';
import { Box3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET, type SaveFixture } from './helpers';

const SUSHI = [...MARKET, 'sushi', ...FLOE_SUSHI];
const HANDS = { washer: true, salter: true, picker: true, attendant: true, cook: true };
const LINES = { rice: { n: 6, up: 1 }, fish: { n: 6, up: 1 }, mush: { n: 6, up: 1 } };

const BUSY = { beaten: 4, tier: 3, slide: true, resto: 3, pantry: { rice: 40, fish: 40, mush: 40 }, hires: HANDS, lines: LINES };

async function game(level: 0 | 1, ring: object, save: SaveFixture = {})
{
    const game2                                      = await loadGame({ tiles: bought(...SUSHI, 'dohyo'), fugu: 2, level, reviews: Array(20).fill(5), ring, ...save } as SaveFixture);
    const [fight, levelCull, render, cellar, layout] = await Promise.all([
        cellarRules(), import('../src/levelCull'), import('../src/render'), import('../src/cellar'), import('../src/layout'),
    ]);

    return { g: game2, fight, levelCull, render, cellar, layout, F: () => fight.currentFight() };
}

describe('the cellar, with the player upstairs', () =>
{
    it("isn't drawn from up top, and is again back down", async () =>
    {
        const { g, levelCull, render, cellar, layout } = await game(1, BUSY);
        g.run(2);
        const { setLevel } = await import('../src/stage');
        setLevel(false);
        g.run(1);
        const below = (object: Object3D) => !!object.userData.below;
        const fans  = render.scene.children.filter(object => below(object) && object !== cellar.cellar);
        expect(fans.length).toBeGreaterThan(0);
        const was = render.scene.children.filter(object => object.visible);
        expect(cellar.cellar.visible).toBe(true);
        const show = levelCull.hideAbove();
        // (for the render: the cellar, its fans' meshes and whatever's wholly down there, and nothing up in the world)
        const gone = was.filter(object => !object.visible);
        const box  = new Box3();
        expect(gone).toContain(cellar.cellar);
        expect(fans.every(object => !object.visible)).toBe(true);

        for (const object of gone)
        {
            expect(below(object) || box.setFromObject(object).max.y < layout.CELLAR_Y + 15).toBe(true);
        }

        show();
        expect(was.every(object2 => object2.visible)).toBe(true);
        // down the ladder: drawn
        setLevel(true);
        const show2 = levelCull.hideAbove();
        expect([cellar.cellar.visible, fans.every(object2 => object2.visible)]).toEqual([true, true]);
        show2();
    }, 30_000);

    it('keeps its wrestlers down in it, loaded with the player up top', async () =>
    {

        const { g, layout } = await game(0, { beaten: 1, lines: { mush: { n: 1 } } });
        g.run(2);
        const { ring } = await import('../src/dohyo');
        const shown    = [ring.champ, ring.rival, ring.partner, ring.gyoji].filter(group => group.visible);
        expect(shown.length).toBeGreaterThan(0);

        for (const group of shown)
        {
            expect(new Box3().setFromObject(group).max.y).toBeLessThan(layout.CELLAR_Y + 15);
        }
    }, 30_000);
});
