// Presents for her: the $100 tile in her yard that's never done, and the pile by her door that never goes away.
import { Box3, type Mesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGame } from './helpers';
import { meshes } from './scenery';

const elementById = (id: string) => document.getElementById(id)!;
const saved       = () => JSON.parse(localStorage.getItem('floe-market-v1')!);

async function atHerDoor(save: Parameters<typeof loadGame>[0] = {})
{
    const game         = await loadGame(save);
    const { presents } = game.simulation;
    game.placePlayer(presents.tile.x, presents.tile.z);

    return { g: game, presents };
}

describe('presents for her', () =>
{
    it('costs $100, says what it does, and leaves a present at her door just for standing there', async () =>
    {
        const { g, presents } = await atHerDoor({ money: 150 });
        g.run(0.05);
        expect(elementById('tip').textContent).toBe("A present for herMaybe she will take me back (she won't)");
        g.runUntil(() => presents.given === 1, 5); // no E to hold
        expect(elementById('toast').textContent).toBe('You left a present at her door');
        expect(saved()).toMatchObject({ presents: 1 });
        // nothing to hold, so no Buy button and no reminder to hold it
        expect(elementById('buy').hidden).toBe(true);
        expect(elementById('buyHint').hidden).toBe(true);
    });

    it('says she never takes one in, after the second', async () =>
    {
        const { g, presents } = await atHerDoor({ money: 300 });
        g.runUntil(() => presents.given === 2, 10);
        expect(elementById('toast').textContent).toBe("She didn't come to the door");
    });

    it('stops drawing more once the pile reaches the eaves, but keeps counting', async () =>
    {
        const height = async (count: number) =>
        {
            const { g, presents } = await atHerDoor({ presents: count });
            expect(presents.given).toBe(count);
            // the pile: the group of baked meshes out by her front wall
            const box  = (object: Object3D) => new Box3().setFromObject(object);
            const pile = g.render.scene.children.find(object => object.type === 'Group' && object.children.length > 0
        && object.children.every(object2 => (object2 as Mesh).isMesh && object2.position.x === 0)
        && box(object).min.x > 22 && box(object).max.x < 24.5 && box(object).min.z > 6.5);

            return box(pile!).max.y;
        };

        expect(await height(10)).toBeLessThan(1);
        const top = await height(2000);
        expect(top).toBeGreaterThan(2);
        expect(top).toBeLessThan(2.7); // the eaves
        expect(await height(5000)).toBe(top);
    }, 30_000); // 10.9 s of 15 on CI under coverage

    it('ties a bow only on the top present of each stack', async () =>
    {
        const { g, presents } = await atHerDoor({ presents: 2000 });
        const pile            = meshes(g.render.scene).find(mesh => mesh.geometry.attributes.color && mesh.geometry.attributes.uv && new Box3().setFromObject(mesh).min.x > 22)!;
        const stacks          = presents.pile.heights.flat().length;
        const pieces          = pile.geometry.attributes.position.count / 3; // without the models each piece is one triangle
        expect(pieces).toBe(presents.pile.gifts.length * 2 + stacks);
        // and no paper is lighter than white
        expect(Math.max(...pile.geometry.attributes.color.array)).toBeLessThanOrEqual(1);
    });

    it("doesn't rebuild a full pile for presents that only get counted", async () =>
    {
        const { g, presents } = await atHerDoor({ presents: 2000 });

        const geos = () =>
        {
            const selected = g.render.scene.children.filter(object => object.type === 'Group');

            return selected.flatMap(object => object.children.map(object2 => (object2 as Mesh).geometry));
        };

        const before = geos();
        (await import('../src/ecs/presents')).leavePresents(g.simulation, presents.given + 3);
        (await import('../src/presents')).showPresents();
        expect(presents.given).toBe(2003);
        const after = geos();
        expect(after.length).toBe(before.length);
        expect(after.every((geo, i) => geo === before[i])).toBe(true); // the same meshes, not baked again
    });
});
