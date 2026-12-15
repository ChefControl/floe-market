import { describe, expect, it } from 'vitest';
import { InstancedMesh, Matrix4, type MeshLambertMaterial, Vector3 } from 'three';
import { belts } from '../src/bowlLine';
import { type UnderBelt, underBelt } from '../src/underBelt';

const WITH_MUSHROOMS = true;

function motion(second: UnderBelt, i: number, dt = 0.02)
{
    const { s, belt } = second.parts[i];
    const  tex        = (belt.material as MeshLambertMaterial).map!;
    const  geo        = belt.geometry;
    // which way, in the world, the texture's v runs along the rubber's top face, and how far for each unit of it
    const uv   = geo.getAttribute('uv');
    const  pos = geo.getAttribute('position');
    const  nor = geo.getAttribute('normal');
    const top  = Array.from({ length: uv.count }, (_, j) => j).filter(j => nor.getY(j) > 0.5);
    const lo   = top.reduce((total, j) => (uv.getY(j) < uv.getY(total) ? j : total));
    const  hi  = top.reduce((total, j) => (uv.getY(j) > uv.getY(total) ? j : total));
    second.group.updateWorldMatrix(true, true);
    const world = (j: number) => belt.localToWorld(new Vector3(pos.getX(j), pos.getY(j), pos.getZ(j)));
    const perV  = world(hi).sub(world(lo)).divideScalar(uv.getY(hi) - uv.getY(lo));
    // a bowl sent along (once the last one's off), to the middle of the stretch, the only one on show
    second.update(second.length / second.speed + 1);
    second.send(!WITH_MUSHROOMS, undefined, () =>
    {});
    second.update((s.from + s.to) / 2 / second.speed);

    const bowl = () =>
    {
        second.group.updateWorldMatrix(true, true);
        const on = second.group.children.filter(object => object.visible && !second.parts.some(part => part.g === object));
        expect(on).toHaveLength(1);

        return on[0].getWorldPosition(new Vector3());
    };

    // and a climbing stretch's cleats: the middle one (so not about to go round)
    const cl = belt.parent!.children.find((object): object is InstancedMesh => object instanceof InstancedMesh);

    const cleat = (pick?: number) =>
    {
        const matrix = new Matrix4();
        const  ps    = Array.from({ length: cl!.count }, (_, j) =>
        {
            cl!.getMatrixAt(j, matrix);

            return new Vector3().setFromMatrixPosition(matrix);
        });
        const j = pick ?? ps.map((vector, index) => ({ z: vector.z, k: index })).sort((first, color) => first.z - color.z)[ps.length >> 1].k;

        return { j, at: cl!.localToWorld(ps[j]) };
    };

    const p0  = bowl();
    const  o0 = tex.offset.y;
    const  c0 = cl && cleat();
    second.update(dt);
    const p1  = bowl();
    const  c1 = c0 && cleat(c0.j);
    let dv    = tex.offset.y - o0;
    dv -= Math.round(dv);

    return {
    // (the offset's added to the face's v, so the pattern moves the other way)
        rubber: perV.multiplyScalar(-dv / tex.repeat.y / dt), bowl:   p1.sub(p0).divideScalar(dt),
        cleat:  c0 && c1 ? c1.at.sub(c0.at).divideScalar(dt) : null,
    };
}

function expectCarried(second: UnderBelt)
{
    expect(second.parts.length).toBeGreaterThan(0);

    for (let i = 0; i < second.parts.length; i++)
    {
        const { rubber, bowl, cleat } = motion(second, i);
        expect(bowl.length(), `stretch ${i}`).toBeGreaterThan(0.5);
        expect(!!cleat, `stretch ${i}`).toBe(!!second.parts[i].s.rise);

        // the same way, and as fast
        for (const [what, vector] of [['rubber', rubber], ['cleats', cleat]] as const)
        {
            if (!vector)
            {
                continue;
            }

            expect(vector.clone().normalize().dot(bowl.clone().normalize()), `stretch ${i}'s ${what}`).toBeGreaterThan(0.999);
            expect(vector.length() / bowl.length(), `stretch ${i}'s ${what}`).toBeCloseTo(1, 2);
        }
    }
}

describe('belts under the floor', () =>
{
    it('runs every stretch with its bowls: each way across the floor, and climbing', () =>
    {
    // round a square the four ways (east, south, west, north), a stretch on each leg, and then one climbing north
        const path = [{ x: 0, z: 0 }, { x: 3, z: 0 }, { x: 3, z: 3 }, { x: 0, z: 3 }, { x: 0, z: 0.5 }, { x: 0, z: -2 }];
        const belt = underBelt(path, 0, {
            speed:     2,
            stretches: [
                { from: 0.5, to: 2.5 }, { from: 3.5, to: 5.5, up: true }, { from: 6.5, to: 8.5, down: true }, { from: 9.5, to: 11 },
                { from: 11.6, to: 13.4, up: true, rise: 0.9 },
            ],
        });
        expect(belt.parts).toHaveLength(5);
        expectCarried(belt);
    });

    it("runs the bowl line's with its bowls: into the hood by the hopper, and up the ramp onto the stall's counter", () =>
    {
        const [line] = belts;
        expect(line.parts.map(part => !!part.s.rise)).toEqual([false, true]);
        expectCarried(line);
    });
});
