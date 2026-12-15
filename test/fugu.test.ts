import { Box3, BoxGeometry, Color, type Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGame } from './helpers';

const colours = (mesh: Mesh) =>
{
    const first   = mesh.geometry.attributes.color;
    const  color2 = new Color();
    const  out    = new Set<number>();

    for (let i = 0; i < first.count; i++)
    {
        out.add(color2.setRGB(first.getX(i), first.getY(i), first.getZ(i)).getHex());
    }

    return out;
};

describe('Mr. Fugu', () =>
{
    it('has rounded arms, each one mesh with a fist in his own fish colour tucked into a cuff', async () =>
    {
        await loadGame();
        const { Fugu } = await import('../src/fugu');
        const fugu     = new Fugu();

        for (const arm of fugu.arms)
        {
            // one mesh an arm, as the box was, and no blocks in it
            expect(arm.children).toHaveLength(1);
            const mesh = arm.children[0] as Mesh;
            expect(mesh.geometry).not.toBeInstanceOf(BoxGeometry);
            // the coat, the cuff in its darker shade (like his lapels) and the fist in the pufferfish's colour
            expect([...colours(mesh)].sort()).toEqual([0x9C7840, 0xC49A5A, 0xEBD38E]);
            // the fist hangs below the sleeve's end, a little wider than the sleeve, so it reads at a distance
            const box = new Box3().setFromBufferAttribute(mesh.geometry.attributes.position as never);
            expect(box.min.y).toBeLessThan(-0.4);
            expect(box.max.x - box.min.x).toBeGreaterThan(0.12);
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
