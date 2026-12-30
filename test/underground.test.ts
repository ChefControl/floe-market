import { BoxGeometry, type Material, Mesh, MeshPhongMaterial, MeshStandardMaterial, ShaderLib, Texture, TextureLoader, type WebGLProgramParametersWithUniforms } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { model } from './madeUpModels';

// The same model in every place, with one part for each finish.
async function withFinishes(...finishes: string[])
{
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture() as never);
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () =>
    {
        const { scene } = model();

        for (const finish of finishes)
        {
            const part = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name: finish, map: new Texture() }));
            part.name = finish;
            scene.add(part);
        }

        return { scene } as never;
    });
    const { loadModels, pieceOf } = await import('../src/models');
    await loadModels();

    return (name: string, finish: string) => (pieceOf(name, finish) as Mesh).material as MeshPhongMaterial;
}

function shaderOf(material: Material)
{
    const shader = { uniforms: {}, fragmentShader: ShaderLib.phong.fragmentShader, vertexShader: ShaderLib.phong.vertexShader } as WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, null as never);

    return shader.fragmentShader;
}

const isSoft = (material: Material) => shaderOf(material).includes('textureLod( map');

describe('finishes underground (models/underground.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('makes wood and cloth matt, and quietens the rest', async () =>
    {
        const paint = await withFinishes('Wood', 'Cloth', 'Gloss', 'Eye');
        expect(paint('clubBar', 'Wood')).not.toBeInstanceOf(MeshPhongMaterial);
        expect(paint('clubBar', 'Cloth')).not.toBeInstanceOf(MeshPhongMaterial);
        expect(paint('clubBar', 'Gloss').specular.r).toBeCloseTo(0.16);
        expect(paint('clubBar', 'Eye').specular.r).toBeCloseTo(0.4);
    });

    it('leaves the same finishes above ground as they were', async () =>
    {
        const paint = await withFinishes('Wood', 'Gloss');
        expect(paint('presentBox', 'Wood')).toBeInstanceOf(MeshPhongMaterial);
        expect(paint('presentBox', 'Gloss').specular.r).toBeCloseTo(0.4);
        expect(isSoft(paint('presentBox', 'Wood'))).toBe(false);
    });

    it('softens the painted edges, in copies and in the fans as well, and lets the shapes be joined', async () =>
    {
        const paint            = await withFinishes('Cloth', 'Eye');
        const { hasOwnShader } = await import('../src/models/underground');
        const { fanPaint }     = await import('../src/swarm/paint');
        const cloth            = paint('clubBar', 'Cloth');
        expect(isSoft(cloth)).toBe(true);
        expect(isSoft(cloth.clone())).toBe(true);
        expect(isSoft(fanPaint(cloth))).toBe(true);
        expect(isSoft(paint('clubBar', 'Eye'))).toBe(false);
        expect(hasOwnShader(cloth)).toBe(false);
        expect(hasOwnShader(fanPaint(cloth))).toBe(true);
    });
});
