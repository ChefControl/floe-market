import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, Texture, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const WHEELS = ['wheelFrontLeft', 'wheelFrontRight', 'wheelBackLeft', 'wheelBackRight'];
const PARTS  = [...WHEELS, 'skis', 'body', 'log', 'lashing', 'span', 'snow', 'shaft', 'head', 'screen'];

function model()
{
    const scene = new Group();

    for (const name of PARTS)
    {
        const part = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name: 'Wood', map: new Texture() }));
        part.name = name;
        scene.add(part);
    }

    return { scene };
}

function cornersOf(object: Object3D)
{
    let count = 0;
    object.traverse(part =>
    {
        count += part instanceof Mesh ? (part as Mesh).geometry.attributes.position.count : 0;
    });

    return count;
}

async function withModels()
{
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => model() as never);
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture() as never);
    const models = await import('../src/dockModels');
    await models.loadModels();

    return models;
}

describe('the dock\'s models (dockModels.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('hands out copies, and says which model or part it has never heard of', async () =>
    {
        const { copyOf, partOf } = await withModels();
        const first              = copyOf('bollard');
        expect(first).not.toBe(copyOf('bollard'));
        expect(partOf(first, 'body')).toBeInstanceOf(Mesh);
        expect(() => copyOf('palm tree')).toThrow('No model called palm tree');
        expect(() => partOf(first, 'wing')).toThrow('No part called wing');
    });

    it('takes away the part a live picture stands in for', async () =>
    {
        await withModels();
        const { showing } = await import('../src/dockPlaces');
        const screen      = new Mesh();
        const phone       = showing('giantPhone', screen);
        expect(screen.parent).toBe(phone);
    });

    it('notes it once when the models are missing, and draws nothing in their place', async () =>
    {
        vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockRejectedValue(new Error('404'));
        vi.spyOn(TextureLoader.prototype, 'loadAsync').mockRejectedValue(new Error('404'));
        const { copyOf, loadModels, partOf } = await import('../src/dockModels');
        const { recentErrors }               = await import('../src/errors');
        await loadModels();
        expect(copyOf('bollard').children).toHaveLength(0);
        expect(partOf(copyOf('bollard'), 'body')).toBeInstanceOf(Mesh);
        expect(recentErrors.filter(line => line.includes('models are missing'))).toHaveLength(1);
    });
});

describe('one missing file (dockModels.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('leaves the whole dock bare, even when the other models arrive after it failed', async () =>
    {
        let arrive = () =>
        {};

        const slow = new Promise<never>(done =>
        {
            arrive = () => done(model() as never);
        });
        vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture() as never);
        vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async url =>
        {
            if (url.includes('radio'))
            {
                throw new Error('404');
            }

            return slow;
        });
        const { copyOf, loadModels } = await import('../src/dockModels');
        await loadModels();
        arrive();
        await new Promise(done => setTimeout(done));
        expect(copyOf('bollard').children).toHaveLength(0);
        expect(copyOf('radio').children).toHaveLength(0);
    });
});

describe('the fence (dockStreet.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('lashes a log to the next one only when that stands right beside it', async () =>
    {
        await withModels();
        const { fence } = await import('../src/dockStreet');
        const log       = { y: 0, z: 0, tall: 1, along: 'x' as const };
        const corners   = (xs: number[]) => cornersOf(fence(xs.map(x => ({ ...log, x }))));
        expect(corners([0, 0.5]) - corners([0, 2])).toBe(new BoxGeometry(1, 1, 1).attributes.position.count);
    });
});

describe('the cars (dockStreet.ts, characters.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('run on skis in winter and on wheels the rest of the year', async () =>
    {
        await withModels();
        const { makeSled }   = await import('../src/characters');
        const { scene }      = await import('../src/render');
        const { setSeason }  = await import('../src/season');
        const [wheels, skis] = seasonalParts(scene, makeSled(0xE85D75, 0x00FF00));
        expect([wheels.visible, skis.visible]).toEqual([false, true]);
        setSeason({ index: 2 });
        expect([wheels.visible, skis.visible]).toEqual([true, false]);
        setSeason({ index: 0 });
        expect([wheels.visible, skis.visible]).toEqual([false, true]);
    });

    it('share their shapes and paint with every car of the same colour', async () =>
    {
        await withModels();
        const { sledOf } = await import('../src/dockStreet');
        const meshes     = (colour: number) => sledOf(colour).children.flatMap(part => part.children) as Mesh[];
        expect(meshes(0xE85D75).map(mesh => mesh.geometry)).toEqual(meshes(0xE85D75).map(mesh => mesh.geometry));
        expect(meshes(0xE85D75)[0].material).not.toBe(meshes(0x5B8DEF)[0].material);
    });
});

function seasonalParts(scene: Object3D, car: Object3D)
{
    scene.add(car);
    const seasonal: Object3D[] = [];
    car.traverse(part =>
    {
        if (part.userData.seasons)
        {
            seasonal.push(part);
        }
    });

    return seasonal;
}
