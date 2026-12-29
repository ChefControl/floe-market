import { AdditiveBlending, CircleGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { CY, WALL } from './cellar';
import type { Role } from './fight';
import { Build, detail } from './kit';
import { CRAFT, DOORS, KITCHEN, PREP } from './layout';
import { canvasTex, G } from './render';
import { add, compute, look, stoneTiles, tracks } from './cellarMaterials';
import { litUp } from './cellarWalls/lamplight';
import { withoutShadow } from './cellarWalls/pieces';
import { pieceOf } from './models';
import { placed, standing } from './models/places';

const WALLS = (() =>
{
    const door    = (first2: string, second: string) => DOORS.find(object => object.a === first2 && object.b === second)!;
    const gate    = door('prep', 'grow');
    const prep    = door('kitchen', 'prep');
    const landing = door('landing', 'kitchen');
    const arena   = door('kitchen', 'arena');
    const shop    = door('kitchen', 'craft');

    return [
        { hall: true, side: 'n' as const, a0: PREP.x0 - 0.3, a1: gate.x0 - 0.9, face: PREP.z0 - 0.09 },
        { hall: true, side: 'w' as const, a0: PREP.z0 - 0.3, a1: prep.z0 - 0.3, face: PREP.x0 - 0.2 },
        { hall: true, side: 'w' as const, a0: prep.z1 + 0.3, a1: PREP.z1 + 0.1, face: PREP.x0 - 0.2 },
        { hall: false, side: 'n' as const, a0: KITCHEN.x0 - 0.3, a1: landing.x0 - 0.3, face: KITCHEN.z0 - 0.2 },
        { hall: false, side: 'n' as const, a0: landing.x1 + 0.3, a1: KITCHEN.x1 + 0.3, face: KITCHEN.z0 - 0.2 },
        { hall: false, side: 'w' as const, a0: KITCHEN.z0 - 0.3, a1: arena.z0 - 0.3, face: KITCHEN.x0 - 0.2 },
        { hall: false, side: 'w' as const, a0: arena.z1 + 0.3, a1: KITCHEN.z1 + 0.3, face: KITCHEN.x0 - 0.2 },
        { hall: false, side: 'n' as const, a0: CRAFT.x0 - 0.3, a1: shop.x0 - 0.3, face: CRAFT.z0 - 0.2 },
        { hall: false, side: 'n' as const, a0: shop.x1 + 0.3, a1: CRAFT.x1 + 0.3, face: CRAFT.z0 - 0.2 },
        { hall: false, side: 'w' as const, a0: CRAFT.z0 - 0.3, a1: CRAFT.z1 + 0.1, face: CRAFT.x0 },
    ];
})();

function wainscot({ object, fill, frame, trim, all = false }: { object: Object3D; fill: number; frame: number; trim?: number; all?: boolean })
{
    const build  = new Build();
    const y0     = 0.2;
    const y1     = WALL - 0.08;
    const height = y1 - y0;

    for (const scale2 of WALLS.filter(width => all || width.hall))
    {
        const len   = scale2.a1 - scale2.a0;
        const count = Math.max(1, Math.round(len / 1.2));
        const at    = (first2: number, out: number): [number, number] => scale2.side === 'n' ? [first2, scale2.face + out] : [scale2.face + out, first2];

        const piece = ({ first2, y, width, hh, out, depth, color: color2 }: { first2: number; y: number; width: number; hh: number; out: number; depth: number; color: number }) =>
        {
            const [x, z] = at(first2, out);
            build.add({ geo: G.box, color: color2, x, y: CY + y, z, rot: null, scale: scale2.side === 'n' ? [width, hh, depth] : [depth, hh, width] });
        };

        piece({ first2: (scale2.a0 + scale2.a1) / 2, y: (y0 + y1) / 2, width: len, hh: height, out: 0, depth: 0.02, color: fill });

        const applyWainscot = () =>
        {
            for (const y of [y0, y1])
            {
                piece({ first2: (scale2.a0 + scale2.a1) / 2, y, width: len, hh: 0.06, out: 0.012, depth: 0.03, color: frame });
            }

            for (let index = 0; index <= count; index++)
            {
                piece({ first2: scale2.a0 + (len * index) / count, y: (y0 + y1) / 2, width: 0.07, hh: height, out: 0.012, depth: 0.03, color: frame });
            }

            if (trim !== undefined)
            {
                for (let index2 = 0; index2 < count; index2++)
                {
                    const a0 = scale2.a0 + (len * index2) / count + 0.12;
                    const a1 = scale2.a0 + (len * (index2 + 1)) / count - 0.12;

                    for (const y of [y0 + 0.1, y1 - 0.1])
                    {
                        piece({ first2: (a0 + a1) / 2, y, width: a1 - a0, hh: 0.012, out: 0.016, depth: 0.004, color: trim });
                    }

                    for (const first2 of [a0, a1])
                    {
                        piece({ first2, y: (y0 + y1) / 2, width: 0.012, hh: height - 0.2, out: 0.016, depth: 0.004, color: trim });
                    }
                }
            }
        };

        applyWainscot();
    }

    return add(object, build.mesh({ cast: false }));
}

const LAMPS = [13.8, 16.1, 18.4].map(x => compute(x, CY + 2.7, (PREP.z0 + PREP.z1) / 2 + 0.2));

export function buildCrew()
{
    const cellarcrew2 = tracks.cellarcrew;
    const NX          = (PREP.x0 + PREP.x1) / 2;

    addPrep();

    // 5–: three warm pendant lamps on long cords (High: the light pooled on the floor under each)
    drawLook();

    // 7–: the arena's stone floor (as its level 5 lays), a border of dark wood round it
    {
        const group3   = look({ track: cellarcrew2, from: 7, to: 99, x: NX, y: CY, z: (PREP.z0 + PREP.z1) / 2 });
        const width    = PREP.x1 - PREP.x0;
        const distance = PREP.z1 - PREP.z0;
        const mesh3    = add(group3, new Mesh(new PlaneGeometry(width, distance), new MeshLambertMaterial({ map: stoneTiles(width / 4, distance / 4) })));
        mesh3.rotation.x = -Math.PI / 2;
        mesh3.position.set(NX, CY + 0.003, (PREP.z0 + PREP.z1) / 2);
        mesh3.receiveShadow = true;
        const build2 = new Build();
        const end    = 0.14;

        for (const scale3 of [-1, 1])
        {
            build2.add({ geo: G.box, color: 0x4A2A1C, x: NX, y: CY + 0.005, z: (PREP.z0 + PREP.z1) / 2 + scale3 * (distance / 2 - end / 2), rot: null, scale: [width, 0.006, end] });
            build2.add({ geo: G.box, color: 0x4A2A1C, x: NX + scale3 * (width / 2 - end / 2), y: CY + 0.005, z: (PREP.z0 + PREP.z1) / 2, rot: null, scale: [end, 0.006, distance - end * 2] });
        }

        add(group3, build2.mesh({ cast: false }));
    }

    function addPrep()
    {
        wainscot({ object: look({ track: cellarcrew2, from: 3, to: 8, x: NX, y: CY, z: PREP.z0 }), fill: 0xEFEBE2, frame: 0x3A2116 });
        wainscot({ object: look({ track: cellarcrew2, from: 8, to: 99, x: KITCHEN.x1, y: CY, z: KITCHEN.z1 }), fill: 0x4A2618, frame: 0x2E160E, trim: 0xD2AA4A, all: true });

        {
            const group = look({ track: cellarcrew2, from: 4, to: 99, x: NX, y: CY + WALL, z: PREP.z0 - 0.3 });
            const z     = PREP.z0 - 0.3;

            for (const x of [PREP.x0 + 1.5, PREP.x0 + 4.5])
            {
                group.add(withoutShadow(placed(pieceOf('crewCrestCloth', 'body'), { x, y: CY + WALL + 0.08, z })));
            }
        }
    }

    function drawLook()
    {
        {
            const group2 = look({ track: cellarcrew2, from: 5, to: 99, x: NX, y: CY + 2.7, z: LAMPS[0].z });
            group2.add(withoutShadow(litUp(standing('prepPendantLamp', LAMPS))));
            const pool = canvasTex(64, 64, (context, width, height) =>
            {
                const gr = context.createRadialGradient(width / 2, height / 2, 2, width / 2, height / 2, width / 2);
                gr.addColorStop(0, 'rgba(255,200,120,.55)');
                gr.addColorStop(1, 'rgba(255,200,120,0)');
                context.fillStyle = gr;
                context.fillRect(0, 0, width, height);
            });
            const material = new MeshBasicMaterial({ map: pool.tex, transparent: true, depthWrite: false, blending: AdditiveBlending });
            const pools    = new Group();

            for (const left of LAMPS)
            {
                const mesh2 = add(pools, new Mesh(new CircleGeometry(1.1, 20), material));
                mesh2.rotation.x = -Math.PI / 2;
                mesh2.position.set(left.x, CY + 0.02, left.z);
                mesh2.renderOrder = 2;
            }

            detail(null, add(group2, pools));
        }
    }
}

export const RAGS: Record<Role, [number, number]> = {
    washer:    [0x7A6650, 0x9A8A6A], salter:    [0x6B6F5E, 0xA8977A], picker:    [0x857257, 0x8A7A62],
    cook:      [0x6E5E52, 0x9C8A6A], attendant: [0x7C6A5C, 0xA8977A],
};
