import {
    Box3, BoxGeometry, Group, type InstancedMesh, Matrix4, Mesh, type MeshLambertMaterial, MeshStandardMaterial, type Object3D, PerspectiveCamera, Texture,
    TextureLoader, Vector3,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { runSeasons } from '../src/ecs/season';
import { loadGame } from './helpers';
import { AUTUMN, type Game, loadWith, SPRING, STAGE2, SUMMER, WINTER } from './scenery';

const ISLAND = new BoxGeometry(11, 2, 5.6);
const OTHER  = new BoxGeometry(1, 1, 1);
const PARTS  = ['body', 'wingLeft', 'wingRight', 'big', 'small', 'bank', 'windows', 'snow', 'fence', 'hillside', 'mountain', 'tree', 'low', 'far'];

function partsOf(url: string)
{
    if (url.includes('farIsland'))
    {
        return ['body'];
    }

    return url.includes('sailboat') ? ['body', 'mizzen'] : PARTS;
}

// Every model a box for each part, the island in its own size.
function seaModel(url: string)
{
    const scene = new Group();
    const paint = new MeshStandardMaterial({ name: 'Plain', map: new Texture() });

    for (const name of partsOf(url))
    {
        const part = new Mesh(url.includes('farIsland') ? ISLAND : OTHER, paint);
        part.name = name;
        scene.add(part);
    }

    return { scene };
}

async function withSeaModels()
{
    vi.resetModules();
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async url => seaModel(url) as never);
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture() as never);
    await (await import('../src/models')).loadModels();
}

function floesOf(game: Game)
{
    const floes: Object3D[] = [];

    for (const object of game.render.scene.children)
    {
        if (object.name === 'floe')
        {
            floes.push(object);
        }
    }

    return floes;
}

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

    it('has icebergs when the floes are out', async () =>
    {
        const { FLOE_SIZE } = await import('../src/season');

        for (const season of [WINTER, SPRING, SUMMER, AUTUMN])
        {
            await loadGame({ tiles: STAGE2, season });
            const { backdrop } = await import('../src/backdrop');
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
        const floes = floesOf(game2);
        expect(floes).toHaveLength(9);
        expect(floes.every(object => !object.visible)).toBe(true);
        scale.setSeason({ index: AUTUMN });
        game2.run(scale.BLEND);
        expect(floes.every(object => object.visible)).toBe(true);
    });

    it('floats the ice clear of each other, with foam round it on High only, and lower on the flat sea', async () =>
    {
        const heights: number[] = [];

        for (const quality of ['high', 'low'] as const)
        {
            const game  = await loadWith(quality);
            const floes = floesOf(game);
            game.run(0.1);
            let total     = 0;
            let rightmost = -Infinity;

            for (const { position, children: [ice, ring] } of floes)
            {
                const radius = Math.max(ice.scale.x, ice.scale.z);
                expect(ring.visible).toBe(quality === 'high');
                expect(position.x - radius).toBeGreaterThan(rightmost - 0.05);
                rightmost = position.x + radius;
                total += ice.position.y / floes.length;
            }

            heights.push(total);
        }

        expect(heights[0] - heights[1]).toBeGreaterThan(0.01);
    });

    it("beats the gulls' wings together, one up on each side", async () =>
    {
        const game          = await loadGame();
        const { backdrop }  = await import('../src/backdrop');
        const [, ...wings]  = backdrop.gulls.children as InstancedMesh[];
        const [left, right] = wings.map(() => new Matrix4());
        const inverse       = new Matrix4();
        const lifts         = new Set<string>();

        for (let i = 0; i < 40; i++)
        {
            game.run(0.05);
            wings[0].getMatrixAt(0, left);
            wings[1].getMatrixAt(0, right);
            // how far apart they've turned is twice how far each is up
            const apart = inverse.copy(right).invert().multiply(left).elements;
            const lift  = Math.atan2(apart[1], apart[0]) / 2;
            expect(lift).toBeGreaterThan(-0.55);
            expect(lift).toBeLessThan(0.5);
            lifts.add(lift.toFixed(1));
        }

        expect(lifts.size).toBeGreaterThan(3);
    });

    it('has its clouds in one mesh, in their own picture', async () =>
    {
        await withSeaModels();
        const { backdrop } = await import('../src/backdrop');
        const [clouds]     = backdrop.clouds.children as Mesh[];
        const material     = clouds.material as MeshLambertMaterial;
        expect(backdrop.clouds.children).toHaveLength(1);
        expect(clouds.geometry.attributes.position.count).toBe(11 * OTHER.attributes.position.count);
        expect(material.map).toBeTruthy();
        expect(material.emissiveMap).toBe(material.map);
    });

    it('has sailboats in summer only, joined by their paint', async () =>
    {
        await withSeaModels();
        const season       = await import('../src/season');
        const { backdrop } = await import('../src/backdrop');
        // (four paint jobs, and the second mast of two of them)
        expect(backdrop.boats.children.length).toBeGreaterThanOrEqual(4);
        expect(backdrop.boats.children.length).toBeLessThanOrEqual(6);

        for (const index of [SPRING, SUMMER, AUTUMN, WINTER])
        {
            season.setSeason({ index, silent: true });
            runSeasons(season.season, season.BLEND);
            season.drawSeason(season.BLEND, { x: 0, z: 0 }, 1);
            expect(backdrop.boats.children.every(boats => boats.visible === (index === SUMMER))).toBe(true);
        }
    });

    it('has the lighthouse and the islands out in the sea, clear of the roads', async () =>
    {
        await withSeaModels();
        await import('../src/horizon');
        const { scene } = await import('../src/render');
        const { BAY }   = await import('../src/layout');
        const horizon   = scene.getObjectByName('horizon')!;
        const box       = new Box3();

        // (the coast runs north at BAY.x1, and stage 1's road a step inside it)
        expect(box.setFromObject(horizon.getObjectByName('lighthouse')!).max.x).toBeLessThan(BAY.x1 - 5);
        expect(box.setFromObject(horizon.getObjectByName('islands')!).max.x).toBeLessThan(BAY.x1);

        // and the open sea round them has ripples on it
        const sheet = horizon.children.find(object => object instanceof Mesh) as Mesh;
        expect((sheet.material as MeshLambertMaterial).map).toBeTruthy();
    });
});
