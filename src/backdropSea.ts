import { Color, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { dice, seasonLayer } from './kit';
import { backdrop, facets, TRI_COL_COUNT } from './landscape';
import { C } from './palette';
import { amount, FLOE_SIZE, onBlend, type Swatch } from './season';

const MELTED = 0.01;
// The sailboats are out in summer only.
const SUMMER: Swatch = [0, 0, 1, 0];

const matrix   = new Matrix4();
const rotation = new Quaternion();
const point    = new Vector3();
const vector   = new Vector3();
const UP       = new Vector3(0, 1, 0);

export function addBoats()
{
    const pos: number[] = [];
    const col: number[] = [];

    const tri = ({ first2, second2, color: color3, cc }: { first2: number[]; second2: number[]; color: number[]; cc: Color }) =>
    {
        pos.push(...first2, ...second2, ...color3);

        for (let i = 0; i < TRI_COL_COUNT; i++)
        {
            col.push(cc.r, cc.g, cc.b);
        }
    };

    const paper = new Color(C.paper);
    const wood  = new Color(C.timber);

    const boat = ({ x, z, turn, factor, hc, gaff = false }: { x: number; z: number; turn: number; factor: number; hc: Color; gaff?: boolean }) =>
    {
        const cs      = Math.cos(turn);
        const sn      = Math.sin(turn);
        const compute = (progress: number, y: number, width: number) => [x + (progress * cs - width * sn) * factor, y * factor, z + (progress * sn + width * cs) * factor];
        // a hull drawn in to its bow (+u), a strake in white along it
        const loser  = 1.7;
        const winner = 0.55;
        const hull   = [[-loser, -winner], [0.5, -winner], [loser, 0], [0.5, winner], [-loser, winner]];

        for (let i = 0; i < hull.length; i++)
        {
            const [u0, w0] = hull[i];
            const [u1, w1] = hull[(i + 1) % hull.length];
            tri({ first2: compute(u0, 0.45, w0), second2: compute(u0 * 0.9, 0, w0 * 0.6), color: compute(u1, 0.45, w1), cc: hc });
            tri({ first2: compute(u1, 0.45, w1), second2: compute(u0 * 0.9, 0, w0 * 0.6), color: compute(u1 * 0.9, 0, w1 * 0.6), cc: hc });
            tri({ first2: compute(0, 0.45, 0), second2: compute(u0, 0.45, w0), color: compute(u1, 0.45, w1), cc: wood });
        }

        // the mainsail and the jib, both sides
        const sails = ({ at, height, back, fore }: { at: number; height: number; back: number; fore: number }) =>
        {
            for (const side of [1, -1])
            {
                tri({ first2: compute(at - 0.05, 0.6, 0), second2: side > 0 ? compute(at - back, 0.7, 0) : compute(at - 0.05, height, 0), color: side > 0 ? compute(at - 0.05, height, 0) : compute(at - back, 0.7, 0), cc: paper });
                tri({ first2: compute(at + 0.08, 0.6, 0), second2: side > 0 ? compute(at + 0.08, height * 0.86, 0) : compute(at + fore, 0.6, 0), color: side > 0 ? compute(at + fore, 0.6, 0) : compute(at + 0.08, height * 0.86, 0), cc: paper });
            }
        };

        sails({ at: 0.1, height: 3.3, back: 1.35, fore: 1.4 });

        if (gaff)
        {
            sails({ at: -1.0, height: 2.3, back: 0.7, fore: 0.01 });
        }
    };

    // (clear of the casino yacht's way in from the north-west, casino.ts, and of the islands and the icebergs)
    const hulls = [new Color(C.navy), new Color(C.red), new Color(C.paper), new Color(C.slate)];
    boat({ x: -27, z: -44, turn: 0.4, factor: 1.0, hc: hulls[0] });
    boat({ x: -62, z: -24, turn: 2.6, factor: 1.15, hc: hulls[1], gaff: true });
    boat({ x: -6, z: -58, turn: -0.3, factor: 1.0, hc: hulls[2] });
    boat({ x: -46, z: -56, turn: 3.4, factor: 0.9, hc: hulls[3] });
    boat({ x: -80, z: -44, turn: 0.9, factor: 1.2, hc: hulls[0], gaff: true });
    boat({ x: -12, z: -34, turn: 2.2, factor: 0.7, hc: hulls[1] });
    backdrop.boats.add(seasonLayer(new Mesh(facets(pos, col), new MeshLambertMaterial({ vertexColors: true })), SUMMER));
}

export function addBergs()
{
    const roll3    = dice(0x1CEB6);
    const geometry = new IcosahedronGeometry(1, 0);
    const pp       = geometry.attributes.position;
    // (each corner is in several faces: pulled the same way in all of them, so the facets still meet)
    const pulls = new Map<string, number[]>();

    for (let i = 0; i < pp.count; i++)
    {
        const key = `${pp.getX(i).toFixed(3)},${pp.getY(i).toFixed(3)},${pp.getZ(i).toFixed(3)}`;
        let item  = pulls.get(key);

        if (!item)
        {
            pulls.set(key, item = [1 + roll3() * 0.35, 0.8 + roll3() * 0.5, 1 + roll3() * 0.35]);
        }

        pp.setXYZ(i, pp.getX(i) * item[0], Math.max(-0.3, pp.getY(i)) * item[1], pp.getZ(i) * item[2]);
    }

    geometry.computeVertexNormals();
    const big   = [[-21, -47, 2.6], [-17, -53, 1.6], [-49, -36, 2.2], [-55, -42, 3.0], [-8, -50, 1.4], [-38, -50, 1.9], [-70, -30, 2.4]];
    const spots = big.flatMap(([x, z, sz], i) => [
        { x, z, sz, turn: i * 2.3 + roll3() },
        ...(i % 2 ? [] : [{ x: x + sz * 2.4, z: z + sz * 0.9, sz: sz * 0.34, turn: i + 1.1 }, { x: x - sz * 1.6, z: z + sz * 1.9, sz: sz * 0.22, turn: i + 4.2 }]),
    ]);
    const bergs = new InstancedMesh(geometry, new MeshLambertMaterial({ color: C.ice, flatShading: true }), spots.length);
    bergs.userData.spots = spots;
    backdrop.bergs.add(bergs);
    placeBergs();
    onBlend(placeBergs);
}

// They melt with the floes.
function placeBergs()
{
    const factor = amount(FLOE_SIZE);
    const bergs  = backdrop.bergs.children[0] as InstancedMesh;
    (bergs.userData.spots as { x: number; z: number; sz: number; turn: number }[]).forEach(({ x, z, sz, turn }, i) =>
    {
        rotation.setFromAxisAngle(UP, turn);
        bergs.setMatrixAt(i, matrix.compose(point.set(x, 0, z), rotation, vector.set(sz * 1.6 * factor, sz * factor, sz * 1.3 * factor)));
    });
    bergs.instanceMatrix.needsUpdate = true;
    bergs.computeBoundingSphere();
    backdrop.bergs.visible = factor > MELTED;
}
