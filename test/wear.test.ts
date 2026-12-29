import { type SkinnedMesh, SkinnedMesh as Skinned } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { withModels } from './madeUpModels';

async function sitter(height: number)
{
    await withModels({ models: ['madeUpGuest'] });
    const { Hood } = await import('../src/family');
    const { wear } = await import('../src/family/wear');
    const hood     = new Hood();
    hood.body.position.y = height;
    wear(hood, 'madeUpGuest');
    const skins: SkinnedMesh[] = [];
    hood.traverse(object =>
    {
        if (object instanceof Skinned)
        {
            skins.push(object);
        }
    });

    return { hood, skins };
}

describe('a figure of the Undertow in a model (family/wear.ts)', () =>
{
    beforeEach(() => vi.resetModules());

    it('is one mesh for each finish of its body and head, not one for each part', async () =>
    {
        const { skins } = await sitter(0);
        // (each part of the made-up model has a finish of its own)
        expect(skins).toHaveLength(2);
    });

    it('breathes round its seat, with the model where it was made', async () =>
    {
        const { hood, skins: [skin] } = await sitter(0.85);
        skin.geometry.computeBoundingBox();
        expect(skin.geometry.boundingBox!.min.y).toBeCloseTo(-0.5 - 0.85);
        expect(hood.head.position.y).toBeCloseTo(-0.85);
    });

    it('still turns to you and breathes without the model', async () =>
    {
        const { wearing } = await import('../src/family/wear');
        const hood        = wearing('eddieEel');
        hood.watch = { x: 5, z: 0 };
        hood.update(0.5);
        expect(hood.head.rotation.y).toBeGreaterThan(0.5);
        expect(hood.body.scale.y).not.toBe(1);
    });
});
