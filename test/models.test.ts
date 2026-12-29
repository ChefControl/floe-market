import {
    BoxGeometry, Float32BufferAttribute, Group, InstancedMesh, type Material, Mesh, type MeshLambertMaterial, MeshStandardMaterial, type Object3D, RepeatWrapping,
    Texture, TextureLoader, Vector3,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { model, withModels } from './madeUpModels';

const REAL_BUILD: ImportMetaEnv['PROD'] = true;

const asRealBuild = () => vi.stubEnv('PROD', REAL_BUILD);

afterEach(() => vi.unstubAllEnvs());

function cornersOf(object: Object3D)
{
    let count = 0;
    object.traverse(part =>
    {
        count += part instanceof Mesh ? (part as Mesh).geometry.attributes.position.count : 0;
    });

    return count;
}

describe('the Blender models (models.ts)', () =>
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
        const { showing } = await import('../src/models/places');
        const screen      = new Mesh();
        const phone       = showing('giantPhone', screen);
        expect(screen.parent).toBe(phone);
    });

    it('notes it once when all the models are missing, tells no player, and draws nothing in their place', async () =>
    {
        vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockRejectedValue(new Error('404'));
        vi.spyOn(TextureLoader.prototype, 'loadAsync').mockRejectedValue(new Error('404'));
        const { copyOf, loadModels, partOf } = await import('../src/models');
        const { recentErrors }               = await import('../src/errors');
        asRealBuild();
        await loadModels();
        expect(copyOf('bollard').children).toHaveLength(0);
        expect(partOf(copyOf('bollard'), 'body')).toBeInstanceOf(Mesh);
        expect(recentErrors.filter(line => line.includes('models are missing'))).toHaveLength(1);
        expect(document.getElementById('err')!.style.display).not.toBe('block');
    });
});

// A boat whose hull and mast are painted alike, with a sail in a finish of the same name but another picture.
function boat()
{
    const wood  = new MeshStandardMaterial({ name: 'Wood', map: new Texture() });
    const sail  = new MeshStandardMaterial({ name: 'Wood', map: new Texture() });
    const scene = new Group();

    for (const [name, material] of [['hull', wood], ['mast', wood], ['sail', sail]] as const)
    {
        const part = new Mesh(new BoxGeometry(1, 1, 1), material);
        part.name = name;
        scene.add(part);
    }

    return { scene };
}

async function withBoats()
{
    const models = await withModels();
    vi.mocked(GLTFLoader.prototype.loadAsync).mockImplementation(async () => boat() as never);
    await models.loadModels();

    return models;
}

describe('parts painted alike (models.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('share one material, so they can be joined, but not with another part or another model', async () =>
    {
        const { copyOf, joined, meshesOf } = await withBoats();
        const [hull, mast, sail]           = meshesOf(copyOf('bollard'));
        expect(hull.material).toBe(mast.material);
        expect(hull.material).not.toBe(sail.material);
        expect(joined(copyOf('bollard')).children).toHaveLength(2);
        expect(meshesOf(copyOf('radio'))[0].material).not.toBe(hull.material);
    });

    it('leave each other and every other copy alone when one is painted, faded or melts', async () =>
    {
        const { copyIn, copyOf, meshesOf, partOf } = await withBoats();
        const { seeThrough }                       = await import('../src/models/paint');
        const { seasonLayer }                      = await import('../src/kit');
        const look                                 = () => meshesOf(copyOf('marketStall')).map(({ material }) =>
        {
            const { map, opacity, transparent } = material as MeshLambertMaterial;

            return [material.uuid, map!.uuid, opacity, transparent];
        });
        const before = look();
        const paints = meshesOf(copyIn('marketStall', 'yellow')).map(mesh => mesh.material);
        expect(paints[0]).toBe(paints[1]);

        const faded  = copyOf('marketStall');
        const fading = { mats: [] as Material[], base: [] as number[] };
        const whole  = partOf(faded, 'mast') as Mesh;
        const plain  = whole.material;
        seeThrough(partOf(faded, 'hull'), fading);
        fading.mats[0].opacity = 0.2;
        expect(fading.mats).toHaveLength(1);
        expect(whole.material).toBe(plain);

        seasonLayer(partOf(copyOf('marketStall'), 'mast') as Mesh, [0, 0.5, 0, 0]);
        expect(look()).toEqual(before);
    });
});

describe('paint jobs and pictures (models.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('loads each list from its own folder, with its paint jobs and repeating pictures', async () =>
    {
        const { pictureOf } = await withModels({ models: ['mailbox'], paints: ['mailbox-red'], repeating: ['road'] });
        expect(GLTFLoader.prototype.loadAsync).toHaveBeenCalledWith('models/street/mailbox.glb');
        expect(pictureOf('mailbox-red')!.name).toBe('models/street/mailbox-red.jpg');
        expect([pictureOf('road')!.wrapS, pictureOf('road')!.wrapT]).toEqual([RepeatWrapping, RepeatWrapping]);
        expect(() => pictureOf('mailbox-green')).toThrow('No picture called mailbox-green');
    });

    it('gives copies in the same paint one material, so they can be joined, and leaves the plain one as it was', async () =>
    {
        const { copyIn, copyOf, joined, meshesOf, pictureOf } = await withModels({ models: ['mailbox'], paints: ['mailbox-red', 'mailbox-blue'] });
        const red                                             = pictureOf('mailbox-red');
        const reds                                            = new Group().add(copyIn('mailbox', 'red'), copyIn('mailbox', 'red'));
        const [first]                                         = meshesOf(reds);
        expect((first.material as MeshLambertMaterial).map).toBe(red);
        const paintsOf = (object: Object3D) => new Set(meshesOf(object).map(mesh => mesh.material)).size;
        expect(joined(reds).children).toHaveLength(paintsOf(copyIn('mailbox', 'red')));
        expect(meshesOf(copyIn('mailbox', 'blue'))[0].material).not.toBe(first.material);
        expect((meshesOf(copyOf('mailbox'))[0].material as MeshLambertMaterial).map).not.toBe(red);
    });

    it('keeps the colours of the corners when it joins shapes that are tinted by them', async () =>
    {
        const { joined, meshesOf, pieceOf } = await withModels({ models: ['mailbox'] });
        const tinted                        = pieceOf('mailbox', 'body') as Mesh;
        const { count }                     = tinted.geometry.attributes.position;
        const material                      = (tinted.material as MeshLambertMaterial).clone();
        material.vertexColors = true;
        tinted.geometry = tinted.geometry.clone().setAttribute('color', new Float32BufferAttribute(new Array(count * 3).fill(0.5), 3));
        tinted.material = material;
        const [whole] = meshesOf(joined(new Group().add(tinted, tinted.clone())));
        expect(whole.geometry.attributes.color.count).toBe(count * 2);
    });
});

describe('putting models down (models/places.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('hangs words just in front of a flat part, on the side they are turned to', async () =>
    {
        await withModels();
        const { inFrontOf } = await import('../src/models/places');
        const sign          = new Mesh();
        sign.position.set(1, 2, 3);
        const back = new Mesh();
        back.rotation.y = Math.PI;
        expect(inFrontOf(sign, new Mesh()).position.distanceTo(new Vector3(1, 2, 3.004))).toBeCloseTo(0);
        expect(inFrontOf(sign, back).position.distanceTo(new Vector3(1, 2, 2.996))).toBeCloseTo(0);
    });

    it('draws the plainer version on Low, and throws its shadow on every setting', async () =>
    {
        const { pieceOf }      = await withModels({ models: ['pineTree'] });
        const { plainerOnLow } = await import('../src/models/places');
        const { choose }       = await import('../src/graphics');
        const [plain, fine]    = plainerOnLow(pieceOf('pineTree', 'tree'), pieceOf('pineTree', 'low')).children;
        const own              = new BoxGeometry(1, 1, 1).index!.count;

        for (const [setting, high] of [['high', true], ['low', false], ['potato', false]] as const)
        {
            choose(setting);
            expect([fine.visible, plain.visible]).toEqual([high, !high]);
        }

        const mesh = fine.children[0] as Mesh;
        expect(mesh.geometry.drawRange).toMatchObject({ start: 0, count: own });
        mesh.onBeforeShadow(...[] as unknown as Parameters<Mesh['onBeforeShadow']>);
        expect(mesh.geometry.drawRange.start).toBe(own);
    });

    it('throws the shadows of things in several materials in one draw', async () =>
    {
        const { copyOf }           = await withModels({ models: ['pineTree', 'iceberg'] });
        const { castAsOne, still } = await import('../src/models/places');
        const whole                = still([copyOf('pineTree'), copyOf('iceberg')]);
        const thrown               = (whole.children as Mesh[]).filter(mesh => mesh.castShadow);
        const shapes               = thrown.map(mesh => mesh.geometry.index!.count);
        const all                  = shapes.reduce((sum, count) => sum + count, 0);
        const casting              = (castAsOne(whole).children as Mesh[]).filter(mesh => mesh.castShadow);
        expect(shapes.length).toBeGreaterThan(1);
        expect(casting).toHaveLength(1);
        expect(casting[0].geometry.drawRange.count).toBe(shapes[0]);
        expect(casting[0].geometry.index!.count - shapes[0]).toBe(all);
    });

    it('makes many copies that move by themselves in one draw, with a material of their own', async () =>
    {
        const { pieceOf } = await withModels({ models: ['iceberg'] });
        const { many }    = await import('../src/models/places');
        const bergs       = many('iceberg', 'body', 7);
        expect(bergs).toBeInstanceOf(InstancedMesh);
        expect(bergs.count).toBe(7);
        expect(bergs.material).not.toBe((pieceOf('iceberg', 'body') as Mesh).material);
    });
});

// Every model but the radio comes, which fails this many times first.
async function withRadioFailing(times: number)
{
    let tries = 0;
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture() as never);
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async url =>
    {
        if (url.includes('radio') && tries++ < times)
        {
            throw new Error('404');
        }

        return model() as never;
    });
    const models = await import('../src/models');
    await models.loadModels();

    return { ...models, tries: () => tries };
}

const messageShown = () => document.getElementById('err')!.style.display === 'block' && document.getElementById('errMsg')!.textContent;

describe('one missing file (models.ts)', () =>
{
    beforeEach(() =>
    {
        vi.resetModules();
        document.getElementById('err')!.style.display = 'none';
    });

    it('is tried once more, and nothing is said when it comes then', async () =>
    {
        asRealBuild();
        const { copyOf, tries } = await withRadioFailing(1);
        expect(tries()).toBe(2);
        expect(copyOf('radio').children).not.toHaveLength(0);
        expect(messageShown()).toBe(false);
    });

    it('leaves out only that model, and a real build tells the player', async () =>
    {
        asRealBuild();
        const { copyOf, joined, partOf, tries } = await withRadioFailing(2);
        const { recentErrors }                  = await import('../src/errors');
        expect(tries()).toBe(2);
        expect(copyOf('radio').children).toHaveLength(0);
        expect(joined(new Group().add(partOf(copyOf('radio'), 'any part'))).children).toHaveLength(1);
        expect(copyOf('bollard').children).not.toHaveLength(0);
        expect(() => copyOf('palm tree')).toThrow('No model called palm tree');
        expect(messageShown()).toContain("didn't load");
        expect(recentErrors.slice(-1)[0]).toContain('dock/radio.glb');
    });

    it('is only noted while the game is being made', async () =>
    {
        await withRadioFailing(2);
        const { recentErrors } = await import('../src/errors');
        expect(messageShown()).toBe(false);
        expect(recentErrors.slice(-1)[0]).toContain('dock/radio.glb');
    });

    it('leaves a model in its first paint when another paint job is missing', async () =>
    {
        const { street } = await import('../src/models/lists/street');
        street.paints.push('mailbox-red');
        vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => model() as never);
        vi.spyOn(TextureLoader.prototype, 'loadAsync').mockRejectedValue(new Error('404'));
        const { copyIn, copyOf, loadModels, meshesOf, pictureOf } = await import('../src/models');
        await loadModels();
        expect(pictureOf('mailbox-red')).toBeNull();
        expect(meshesOf(copyIn('mailbox', 'red')).map(mesh => mesh.material)).toEqual(meshesOf(copyOf('mailbox')).map(mesh => mesh.material));
    });
});

describe('the people\'s two files (models/people.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('stand in for each other when one is missing', async () =>
    {
        vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture() as never);
        vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async url =>
        {
            if (url.includes('light'))
            {
                throw new Error('404');
            }

            return model() as never;
        });
        const { loadModels }           = await import('../src/models');
        const { peopleFiles, shapeOf } = await import('../src/models/people');
        await loadModels(...peopleFiles);
        expect(shapeOf('body', 'light')).toBe(shapeOf('body', 'full'));
        expect(shapeOf('body', 'light').attributes.position.count).toBeGreaterThan(3);
    });
});

describe('the fence (dock/pieces.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('lashes a log to the next one only when that stands right beside it', async () =>
    {
        await withModels();
        const { fence } = await import('../src/dock/pieces');
        const log       = { y: 0, z: 0, tall: 1, along: 'x' as const };
        const corners   = (xs: number[]) => cornersOf(fence(xs.map(x => ({ ...log, x }))));
        expect(corners([0, 0.5]) - corners([0, 2])).toBe(new BoxGeometry(1, 1, 1).attributes.position.count);
    });
});

describe('the cars (dock/pieces.ts, characters.ts)', () =>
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
        const { sledOf } = await import('../src/dock/pieces');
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
