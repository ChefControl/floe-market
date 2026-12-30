import { BoxGeometry, type Color, type Mesh, type MeshPhongMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadGame } from './helpers';
import { boxes, withParts } from './madeUpParts';
import { meshes } from './scenery';

const ON_HEAD = ['finLeft', 'finRight', 'gape', 'lenses', 'lips', 'pick', 'spines'];

// A pane on each side of his nose.
const panes = () => mergeGeometries([-1, 1].map(side => new BoxGeometry(0.1, 0.1, 0.02).translate(side * 0.1, 0, 0)));

async function twoFugus()
{
    await withParts({ ...boxes(...ON_HEAD, 'armLeft', 'armRight', 'hat'), lenses: panes() });
    const { Fugu } = await import('../src/fugu');

    return [new Fugu(), new Fugu()];
}

type Fugu = Awaited<ReturnType<typeof twoFugus>>[number];

const lenses = (fugu: Fugu) => fugu.getObjectByName('lenses') as Mesh;

function paints(fugu: Fugu)
{
    const own = meshes(fugu).filter(mesh => mesh !== lenses(fugu));

    return own.map(mesh => mesh.material as MeshPhongMaterial);
}

const brightest = (fugu: Fugu) =>
{
    const strength = ({ r, g, b }: Color) => Math.max(r, g, b);

    return Math.max(...paints(fugu).flatMap(({ color, emissive, specular }) => [strength(color), strength(emissive), strength(specular)]));
};

describe('Mr. Fugu', () =>
{
    beforeEach(() => vi.resetModules());

    it('has all of his face on his head, and an arm on each side', async () =>
    {
        const [fugu] = await twoFugus();
        expect(fugu.head.children.map(part => part.name).sort()).toEqual(ON_HEAD);
        expect(fugu.arms.map(arm => arm.name)).toEqual(['armLeft', 'armRight']);
        expect(fugu.hat.name).toBe('hat');
        fugu.puffTo = 1;

        for (let i = 0; i < 30; i++)
        {
            fugu.update(1 / 30);
        }

        // puffed up: a bigger head, and its spikes out
        expect(fugu.head.scale.x).toBeCloseTo(1.38, 2);
        expect((fugu.getObjectByName('spines') as Mesh).morphTargetInfluences![0]).toBeCloseTo(1, 2);
    });

    it('goes dark in the shaft with all that shines or glows on him, and leaves the one in the office alone', async () =>
    {
        const [fugu, boss] = await twoFugus();
        const lit          = brightest(boss);
        fugu.shade(0);
        expect(brightest(fugu)).toBeCloseTo(lit * 0.03, 5);
        expect(brightest(boss)).toBe(lit);
        fugu.shade(1);
        expect(brightest(fugu)).toBeCloseTo(lit, 5);
    });

    it('shows only his shades as he stares out of the dark, with a streak across each pane', async () =>
    {
        const [fugu]  = await twoFugus();
        const visible = () => new Set(paints(fugu).map(paint => paint.visible));
        fugu.stare(true);
        expect([...visible()]).toEqual([false]);
        expect((lenses(fugu).material as MeshPhongMaterial).visible).toBe(true);
        fugu.stare(false);
        expect([...visible()]).toEqual([true]);

        const { position, uv } = lenses(fugu).geometry.attributes;

        for (let i = 0; i < position.count; i++)
        {
            const left = position.getX(i) < 0 ? -0.15 : 0.05;
            expect(uv.getX(i)).toBeCloseTo((position.getX(i) - left) / 0.1, 4);
        }
    });

    it('brings the fist out with the arm when he talks', async () =>
    {
        await loadGame();
        const { Fugu } = await import('../src/fugu');
        const fugu     = new Fugu();

        const fist = () =>
        {
            fugu.updateMatrixWorld(true);

            return fugu.arms[1].localToWorld(new Vector3(0, -0.345, 0.005));
        };

        const down = fist();
        fugu.talking = true;

        for (let i = 0; i < 30; i++)
        {
            fugu.update(1 / 30);
        }

        const out = fist();
        // out of his pocket: up off his hip and forward, in front of the coat
        expect(out.y).toBeGreaterThan(down.y + 0.05);
        expect(out.z).toBeGreaterThan(down.z + 0.2);
    });
});
