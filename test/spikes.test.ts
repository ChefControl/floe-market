import { ConeGeometry, type Mesh, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { expect, it, vi } from 'vitest';
import { withParts } from './madeUpParts';

const LONG  = 0.2;
const spike = () => new ConeGeometry(0.05, LONG, 6, 1, true);

// Two spikes on a head as big as his, one up and one to the side, from under his skin to a little outside it.
const spikes = () => mergeGeometries([
    spike().translate(0, 0.28, 0),
    spike().translate(0, 0.28, 0).rotateZ(Math.PI / 2),
]);

function cornersOf({ geometry }: Mesh)
{
    const { position } = geometry.attributes;
    const [moves]      = geometry.morphAttributes.position!;

    return Array.from({ length: position.count }, (_, i) =>
    {
        const calm = new Vector3().fromBufferAttribute(position, i);

        return { calm, out: calm.clone().add(new Vector3().fromBufferAttribute(moves, i)) };
    });
}

it('Mr. Fugu\'s spikes shoot out longer and get thinner, each along its own line', async () =>
{
    vi.resetModules();
    const { partOf, copyOf } = await withParts({ spines: spikes() });
    const { sharpened }      = await import('../src/fugu/spikes');
    const spines             = partOf(copyOf('mrFugu'), 'spines') as Mesh;
    const shoot              = sharpened(spines, 'mrFugu');
    const corners            = cornersOf(spines);
    const tips               = corners.filter(({ calm }) => Math.abs(calm.length() - 0.38) < 0.001);
    const upright            = corners.filter(({ calm }) => calm.y > 0.1 && Math.abs(calm.y - 0.18) < 0.001);

    expect(tips.length).toBeGreaterThan(1);

    for (const { calm, out } of tips)
    {
        expect(out.length()).toBeCloseTo(0.55, 3);
        expect(out.angleTo(calm)).toBeCloseTo(0, 3);
    }

    const widest = (points: Vector3[]) => Math.max(...points.map(({ x, z }) => Math.hypot(x, z)));
    expect(widest(upright.map(({ out }) => out))).toBeCloseTo(widest(upright.map(({ calm }) => calm)) / 2, 3);
    shoot(0.4);
    expect(spines.morphTargetInfluences).toEqual([0.4]);
});
