import { type Material, type Mesh, type MeshLambertMaterial, MeshPhongMaterial, ShaderLib, Texture, TextureLoader, type WebGLProgramParametersWithUniforms } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { model, withModels } from './madeUpModels';

const PINE = { models: ['pineTree'], paints: ['pineTree-spring', 'pineTree-summer', 'pineTree-fall'] };

// What three.js would hand the material as it builds its shader.
function shaderOf(material: Material)
{
    const shader = { uniforms: {}, fragmentShader: ShaderLib.lambert.fragmentShader } as WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, null as never);

    return shader;
}

async function pine()
{
    const { pieceOf }       = await withModels(PINE);
    const { followSeasons } = await import('../src/models/paint');
    const material          = (pieceOf('pineTree', 'tree') as Mesh).material as MeshLambertMaterial;
    const winter            = material.map;
    followSeasons(material, 'pineTree');

    return { material, winter, season: await import('../src/season') };
}

describe('a picture for each season (models/paint.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('fades from the last season\'s picture to the new one', async () =>
    {
        const { material, winter, season }    = await pine();
        const { runSeasons }                  = await import('../src/ecs/season');
        const { pictureBefore, seasonTurned } = shaderOf(material).uniforms;

        const pass = (seconds: number) =>
        {
            runSeasons(season.season, seconds);
            season.drawSeason(seconds, { x: 0, z: 0 }, 1);
        };

        expect(material.map).toBe(winter);
        season.setSeason({ index: 1 });
        expect(material.map!.name).toContain('pineTree-spring');
        expect([pictureBefore.value, seasonTurned.value]).toEqual([winter, 0]);
        pass(season.BLEND / 2);
        expect(seasonTurned.value).toBeCloseTo(0.5);
        pass(season.BLEND);
        expect(seasonTurned.value).toBe(1);
        season.setSeason({ index: 2 });
        expect(material.map!.name).toContain('pineTree-summer');
        expect((pictureBefore.value as { name: string }).name).toContain('pineTree-spring');
    });

    it('really changes the shader, in a way that is kept apart from other materials', async () =>
    {
        const { material }       = await pine();
        const { fragmentShader } = shaderOf(material);
        expect(fragmentShader).toContain('uniform sampler2D pictureBefore;');
        expect(fragmentShader).toContain('texture2D(pictureBefore, vMapUv)');
        expect(material.customProgramCacheKey()).toBe('followSeasons');
    });

    it('wears winter\'s picture in a season whose own never came', async () =>
    {
        vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => model() as never);
        vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async url =>
        {
            if (url.includes('pineTree-summer'))
            {
                throw new Error('404');
            }

            return Object.assign(new Texture(), { name: url }) as never;
        });
        const { loadModels, pieceOf } = await import('../src/models');
        await loadModels();
        const material          = (pieceOf('pineTree', 'tree') as Mesh).material as MeshLambertMaterial;
        const winter            = material.map;
        const season            = await import('../src/season');
        const { followSeasons } = await import('../src/models/paint');
        followSeasons(material, 'pineTree');
        season.setSeason({ index: 1 });
        expect(material.map!.name).toContain('pineTree-spring');
        season.setSeason({ index: 2 });
        expect(material.map).toBe(winter);
        season.setSeason({ index: 3 });
        expect(shaderOf(material).uniforms.pictureBefore.value).toBe(winter);
        expect(material.map!.name).toContain('pineTree-fall');
    });

    it('leaves a material alone when the models are missing', async () =>
    {
        const { partOf, copyOf } = await import('../src/models');
        const { followSeasons }  = await import('../src/models/paint');
        const material           = (partOf(copyOf('pineTree'), 'tree') as Mesh).material as MeshLambertMaterial;
        const before             = material.onBeforeCompile;
        expect(followSeasons(material, 'pineTree').onBeforeCompile).toBe(before);
    });
});

describe('see-through copies (models/paint.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('fade by themselves, and say how solid each material was', async () =>
    {
        const { copyOf, meshesOf } = await withModels({ models: ['yachtHull'] });
        const { seeThrough }       = await import('../src/models/paint');
        const [solid]              = meshesOf(copyOf('yachtHull'));
        solid.material.opacity = 0.32;
        const fading = { mats: [] as Material[], base: [] as number[] };
        const [own]  = meshesOf(seeThrough(copyOf('yachtHull'), fading));
        expect(fading.mats).toContain(own.material);
        expect(new Set(fading.mats).size).toBe(fading.mats.length);
        expect(fading.base[0]).toBe(0.32);
        own.material.opacity = 0;
        expect(own.material.transparent).toBe(true);
        expect([solid.material.opacity, solid.material.transparent]).toEqual([0.32, false]);
    });
});

describe('a duller copy (models/paint.ts)', () =>
{
    it('keeps a share of the shine, and leaves the first one as it was', async () =>
    {
        const { lessShiny } = await import('../src/models/paint');
        const shiny         = new MeshPhongMaterial({ specular: 0xffffff });
        const dull          = lessShiny(shiny, 0.2) as MeshPhongMaterial;
        expect(dull.specular.r).toBeCloseTo(0.2);
        expect(shiny.specular.r).toBe(1);
    });
});
