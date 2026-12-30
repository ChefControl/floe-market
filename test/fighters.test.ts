import { Box3, type Group, type SkinnedMesh, Vector3 } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boxes, withParts } from './madeUpParts';

const BOTH = ['arm', 'forearm', 'thigh', 'shin', 'foot', 'wrap'];
const BODY = ['belt', 'fringe', 'belly', 'chest', 'chestRival', 'head', 'headRival', ...BOTH.flatMap(name => [`${name}Right`, `${name}Left`])];

type Fighter = InstanceType<typeof import('../src/rikishi').RikishiModel>;

const skinsOf = (fighter: Fighter) =>
{
    const skins: SkinnedMesh[] = [];
    fighter.traverse(object =>
    {
        if ((object as SkinnedMesh).isSkinnedMesh)
        {
            skins.push(object as SkinnedMesh);
        }
    });

    return skins;
};

async function fighter(...more: string[])
{
    await withParts(boxes(...BODY, 'tail', ...more));
    const { RikishiModel } = await import('../src/rikishi');

    return new RikishiModel(0xFF0000, 170, 'head');
}

describe('a fighter made from his model (rikishi.ts)', () =>
{
    beforeEach(() => vi.resetModules());
    afterEach(() => vi.restoreAllMocks());

    it('takes the old figure off when he dresses again', async () =>
    {
        const man  = await fighter();
        const many = skinsOf(man).length;
        expect(many).toBeGreaterThan(0);

        man.dress(0x00FF00, 140);
        expect(skinsOf(man)).toHaveLength(many);

        man.dressAs('shark');
        man.dress(0x00FF00, 140);
        expect(skinsOf(man)).toHaveLength(many);
    });

    it("wears his belt's colour on belt, fringe and wraps, and nowhere else", async () =>
    {
        const red: number[] = [];

        for (const { geometry } of skinsOf(await fighter()))
        {
            const { color: colour, skinIndex } = geometry.attributes;

            if (colour.getY(0) === 0)
            {
                red.push(skinIndex.getX(0));
            }
        }

        expect(red).toHaveLength(4);
    });

    it('measures his head by what hangs on his neck, wherever he stands', async () =>
    {
        const man = await fighter();
        man.position.set(5, 0, 0);
        man.updateMatrixWorld(true);
        const box = man.headBox(new Box3());
        expect(box.isEmpty()).toBe(false);
        expect(box.getCenter(new Vector3()).x).toBeCloseTo(5);
    });

    it("takes the last creature's bones off when he's a man again", async () =>
    {
        const man  = await fighter();
        const tail = () => man.hips.children.length;
        const was  = tail();
        man.dressAs('shark');
        expect(tail()).toBe(was + 1);
        man.dress(0xFF0000, 170, 'head');
        expect(tail()).toBe(was);
    });
});

describe('the referee (gyoji.ts)', () =>
{
    beforeEach(() => vi.resetModules());
    afterEach(() => vi.restoreAllMocks());

    it("hangs his fan's arm on the side at -x", async () =>
    {
        await withParts(boxes('skirt', 'armRight', 'armLeft'));
        const { gyojiModel } = await import('../src/gyoji');
        const { root, arms } = gyojiModel();
        const skin           = (root.children[2] as Group).children[0] as SkinnedMesh;
        expect(arms[1].position.x).toBeLessThan(0);
        expect(skin.skeleton.bones).toContain(arms[1]);
    });
});
