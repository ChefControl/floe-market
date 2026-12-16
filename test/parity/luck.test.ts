import { Object3D } from 'three';
import { expect, it } from 'vitest';
import { withFixedLuck } from './luck';

const SEED = 3;

const twoDraws = async (between: () => unknown) =>
{
    const { luck } = await withFixedLuck(SEED, () => Promise.resolve());
    const first    = Math.random();
    between();

    return [first, Math.random(), luck.draws];
};

it('luck is the same however many 3D objects are made along the way', async () =>
{
    expect(await twoDraws(() => new Object3D())).toEqual(await twoDraws(() => null));
});
