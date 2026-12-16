// Presents for her: the $100 tile in her yard that's never done, and the pile by her door that never goes away.
import { Box3, type Mesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { bought, loadGame, MARKET } from './helpers';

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
        // the tile stays: there's always room for another
        g.run(3);
        expect(presents.tile.paid).toBe(50);
        expect(g.wallet.money).toBe(0);
        expect(presents.given).toBe(1);
        // nothing to hold, so no Buy button and no reminder to hold it
        expect(elementById('buy').hidden).toBe(true);
        expect(elementById('buyHint').hidden).toBe(true);
    });

    it('keeps taking presents while the player stands there, stops when they step off, and she never takes one in', async () =>
    {
        const { g, presents } = await atHerDoor({ money: 300 });
        g.runUntil(() => presents.given === 2, 10);
        expect(elementById('toast').textContent).toBe("She didn't come to the door");
        g.run(0.3);
        g.placePlayer(0, 0);
        const paid  = presents.tile.paid;
        const money = g.wallet.money;
        expect(paid).toBeGreaterThan(0);
        g.run(10);
        expect([presents.given, presents.tile.paid, g.wallet.money]).toEqual([2, paid, money]);
    });

    it('piles up by her door, and the player can\'t stand in the pile', async () =>
    {
        const inPile = async (count: number) =>
        {
            const { g } = await atHerDoor({ presents: count });
            g.placePlayer(23.5, 7.5);
            g.run(0.05);

            return g.standing;
        };

        expect(await inPile(0)).toMatchObject({ x: 23.5, z: 7.5 }); // nothing there yet
        const vector = await inPile(40);
        expect(Math.hypot(vector.x - 23.5, vector.z - 7.5)).toBeGreaterThan(0.3);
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

    it('remembers the pile and what was paid toward the next one, in either stage', async () =>
    {
        const { g, presents } = await atHerDoor({ presents: 7, presentPaid: 30, tiles: bought(...MARKET, 'sushi') });
        expect(g.layout.stage.n).toBe(2);
        expect(presents.given).toBe(7);
        expect(presents.tile.paid).toBe(30);
        g.saveMod.save();
        expect(saved()).toMatchObject({ presents: 7, presentPaid: 30 });
    });

    it('reads old saves as having left her nothing', async () =>
    {
        const { saveMod } = await loadGame();
        expect(saveMod.migrate({ v: 4, money: 5 })).toMatchObject({ presents: 0, presentPaid: 0 });
        expect(saveMod.migrate({ v: 4, presents: '3', presentPaid: 500 })).toMatchObject({ presents: 3, presentPaid: 99 });
    });
});
