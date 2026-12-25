import { type InstancedMesh, Matrix4, Mesh, type MeshLambertMaterial, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGame } from './helpers';
import { AUTUMN, named, SPRING, STAGE2, SUMMER, WINTER } from './scenery';

describe('the sky and the open sea', () =>
{
    it('keeps its sky and clouds round the camera, in the sky\'s own colour', async () =>
    {
        const game         = await loadGame();
        const { backdrop } = await import('../src/backdrop');
        const cam          = new PerspectiveCamera();
        cam.position.set(30, 20, -10);
        const dome   = backdrop.sky.children[0] as Mesh;
        const clouds = backdrop.clouds.children[0] as Mesh;

        for (const mesh of [dome, clouds])
        {
            mesh.onBeforeRender(null as never, game.render.scene, cam, mesh.geometry, mesh.material as MeshLambertMaterial, null as never);
            expect(new Vector3().setFromMatrixPosition(mesh.matrixWorld)).toEqual(cam.position);
        }

        expect((dome.material as MeshLambertMaterial).color.getHex()).toBe((game.render.scene.background as { getHex(): number }).getHex());
        // (where they're kept is high over the world, so that down in the cellar they're hidden with the rest of it)
        expect(Math.min(dome.position.y, clouds.position.y)).toBeGreaterThan(300);
    });

    it('has sailboats in summer only, and icebergs when the floes are out', async () =>
    {
        const { FLOE_SIZE } = await import('../src/season');

        for (const season of [WINTER, SPRING, SUMMER, AUTUMN])
        {
            await loadGame({ tiles: STAGE2, season });
            const { backdrop } = await import('../src/backdrop');
            expect(backdrop.boats.children[0].visible).toBe(season === SUMMER);
            expect(backdrop.bergs.visible).toBe(FLOE_SIZE[season] > 0);
        }
    });

    it('loses its clouds and gulls at night, and gets them back', async () =>
    {
        const game         = await loadGame();
        const { backdrop } = await import('../src/backdrop');
        const clouds       = backdrop.clouds.children[0] as Mesh;
        expect([clouds.visible, backdrop.gulls.visible]).toEqual([true, true]);
        game.stage.setNight(1);
        expect([clouds.visible, backdrop.gulls.visible]).toEqual([false, false]);
        expect((clouds.material as MeshLambertMaterial).opacity).toBe(0);
        game.stage.setNight(0);
        expect([clouds.visible, backdrop.gulls.visible]).toEqual([true, true]);
    });

    it('has gulls wheeling over the bay, clear of the yacht', async () =>
    {
        const game         = await loadGame();
        const { backdrop } = await import('../src/backdrop');
        const gulls        = backdrop.gulls.children[0] as InstancedMesh;
        const where        = () => [...Array(gulls.count)].map((_, i) =>
        {
            const matrix = new Matrix4();
            gulls.getMatrixAt(i, matrix);

            return new Vector3().setFromMatrixPosition(matrix);
        });
        game.run(0.5);
        const before = where();
        game.run(2);
        const after = where();
        expect(gulls.count).toBe(4);
        after.forEach((vector, i) =>
        {
            expect(vector.distanceTo(before[i])).toBeGreaterThan(0.5);
            // over the sea, north of the dock, high over the yacht's upper deck
            expect(vector.z).toBeLessThan(-12);
            expect(vector.y).toBeGreaterThan(7);
        });
    });

    it('melts the ice floes by summer, and they are back by autumn', async () =>
    {
        const game2 = await loadGame();
        const scale = await import('../src/season');
        scale.setSeason({ index: SUMMER });
        game2.run(scale.BLEND);
        const floes = game2.render.scene.children.filter(object => object instanceof Mesh && object.geometry === game2.render.G.cyl && object.position.z < -15);
        expect(floes.length).toBeGreaterThan(0);
        expect(floes.every(object => !object.visible)).toBe(true);
        scale.setSeason({ index: AUTUMN });
        game2.run(scale.BLEND);
        expect(floes.every(object => object.visible)).toBe(true);
    });

    it('have the lighthouse and its island out in the sea, clear of the roads', async () =>
    {
        const game    = await loadGame();
        const horizon = named(game, 'horizon');
        const tower   = horizon.children.find(object => object.type === 'Group')!;
        // (the coast runs north at BAY.x1, and stage 1's road a step inside it)
        expect(tower.position.x).toBeLessThan(game.layout.BAY.x1 - 5);
        const rocks = horizon.children.filter(object => object instanceof Mesh && object.geometry.type === 'ConeGeometry') as Mesh[];

        for (const rock of rocks)
        {
            expect(rock.position.x + Math.max(rock.scale.x, rock.scale.z) * (rock.geometry as unknown as { parameters: { radius: number } }).parameters.radius).toBeLessThan(game.layout.BAY.x1);
        }

        // and the open sea round them has ripples on it
        const sheet = horizon.children.find(object => object instanceof Mesh && object.geometry.attributes.uv) as Mesh;
        expect((sheet.material as MeshLambertMaterial).map).toBeTruthy();
    });
});
