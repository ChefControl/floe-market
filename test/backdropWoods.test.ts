import { BoxGeometry, Group, Mesh, type MeshLambertMaterial, MeshStandardMaterial, Texture, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { runSeasons } from '../src/ecs/season';
import { AUTUMN, corners, loadWith, meshes, named, SPRING, STAGE2, SUMMER } from './scenery';

const CHAPEL = [['body', 'Plain'], ['windows', 'Lamp'], ['snow', 'Snow']];
const HOUSE  = [...CHAPEL, ['fence', 'Plain']];

const PINE = [['tree', 'Plain'], ['low', 'Plain'], ['far', 'Plain']];

function partsOf(url: string)
{
    if (url.includes('pineTree'))
    {
        return PINE;
    }

    return url.includes('chapel') ? CHAPEL : HOUSE;
}

// Each part a box, with one material for each finish, as in the real files.
function building(url: string)
{
    const scene     = new Group();
    const materials = new Map<string, MeshStandardMaterial>();

    for (const [name, finish] of partsOf(url))
    {
        const material = materials.get(finish) ?? new MeshStandardMaterial({ name: finish, map: new Texture() });
        materials.set(finish, material);
        const part = new Mesh(new BoxGeometry(1, 1, 1), material);
        part.name = name;
        scene.add(part);
    }

    return { scene };
}

async function loadStandIns()
{
    vi.resetModules();
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async url => building(url) as never);
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture() as never);
    await (await import('../src/models')).loadModels();
}

async function builtVillage()
{
    await loadStandIns();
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

    it('paints every pine, near, far and plain, with one material that turns with the seasons', async () =>
    {
        await loadStandIns();
        const { pineAt } = await import('../src/woods/pines');
        const season     = await import('../src/season');
        const spot       = { x: 1, y: 2, z: 3, scale: 0.5, turn: 1 };
        const pines      = [pineAt('tree', spot), pineAt('low', spot), pineAt('far', spot)] as Mesh[];
        const [first]    = pines;
        const { map }    = first.material as MeshLambertMaterial;
        expect(new Set(pines.map(pine => pine.material)).size).toBe(1);
        expect([first.position.toArray(), first.scale.x, first.rotation.y]).toEqual([[1, 2, 3], 0.5, 1]);
        season.setSeason({ index: SUMMER, silent: true });
        expect((first.material as MeshLambertMaterial).map).not.toBe(map);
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
        expect(backdrop.pines.children.length).toBe(1);

        for (const [other, shown] of [['high', true], ['potato', false], ['low', true]] as const)
        {
            choose(other);
            expect([backdrop.pines.visible, backdrop.clouds.visible, grass.visible]).toEqual([shown, shown, shown]);
        }
    });
});
