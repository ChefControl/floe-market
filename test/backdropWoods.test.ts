import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { runSeasons } from '../src/ecs/season';
import { AUTUMN, corners, loadWith, meshes, named, SPRING, STAGE2, SUMMER } from './scenery';

const CHAPEL = [['body', 'Plain'], ['windows', 'Lamp'], ['snow', 'Snow']];
const HOUSE  = [...CHAPEL, ['fence', 'Plain']];

// Each part a box in its own finish.
function building(url: string)
{
    const scene = new Group();

    for (const [name, finish] of url.includes('chapel') ? CHAPEL : HOUSE)
    {
        const part = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name: finish, map: new Texture() }));
        part.name = name;
        scene.add(part);
    }

    return { scene };
}

async function builtVillage()
{
    vi.resetModules();
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async url => building(url) as never);
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture() as never);
    await (await import('../src/models')).loadModels();
    const season            = await import('../src/season');
    const { village }       = await import('../src/village');
    const pines: number[][] = [];
    const town              = village((...pine) => pines.push(pine));

    return { town, pines, season };
}

describe('the far pines and the village', () =>
{
    it("has snow on the village's roofs in winter only", async () =>
    {
        const { town, season } = await builtVillage();
        const hidden           = () => meshes(town).filter(mesh => !mesh.visible).length;
        expect(hidden()).toBe(0);

        for (const index of [SPRING, SUMMER, AUTUMN])
        {
            season.setSeason({ index, silent: true });
            runSeasons(season.season, season.BLEND);
            season.drawSeason(season.BLEND, { x: 0, z: 0 }, 1);
            expect(hidden()).toBe(2); // the houses' and the chapel's
        }
    });

    it('draws the twelve houses and the chapel in one mesh for each paint job', async () =>
    {
        const { town, pines } = await builtVillage();
        const all             = meshes(town);
        expect(pines).toHaveLength(18);
        // six paint jobs, the chapel, the lit windows, two of snow and the lane
        expect(all).toHaveLength(11);
        expect(Math.min(...corners(town).map(({ x }) => x))).toBeGreaterThan(24);
    });

    it('leaves the far pines, the clouds and the beach grass out on Potato', async () =>
    {
        // a load that starts on Potato never builds them
        const point = await loadWith('potato', { tiles: STAGE2, season: SUMMER });
        point.run(0.1);
        let { backdrop } = await import('../src/backdrop');
        expect([backdrop.pines.children.length, backdrop.clouds.children.length]).toEqual([0, 0]);
        expect((named(point, 'beachEdge').children[2] as Mesh).geometry.attributes.position.count).toBe(0);
        point.stage.setNight(1);

        const game = await loadWith('high', { tiles: STAGE2, season: SUMMER });
        game.run(0.1);
        ({ backdrop } = await import('../src/backdrop'));
        const { choose } = await import('../src/graphics');
        const grass      = named(game, 'beachEdge').children[2];
        expect(backdrop.pines.children.length).toBe(2);

        for (const [other, shown] of [['high', true], ['potato', false], ['low', true]] as const)
        {
            choose(other);
            expect([backdrop.pines.visible, backdrop.clouds.visible, grass.visible]).toEqual([shown, shown, shown]);
        }
    });
});
