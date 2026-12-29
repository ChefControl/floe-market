import { CylinderGeometry, Group, TorusGeometry } from 'three';
import { AUDIENCE, AUDIENCE_CHAIRS, CHAT, DANCE } from './ecs/cellarPlan';
import { G, mesh } from './render';
import type { XZ } from './util';
import { CY, add, box, glow } from './cellarFloor';

export function buildDanceFloor({ ironTable, point, BRASS }: { ironTable: (at: XZ, radius2?: number, height?: number) => void; point: Group; BRASS: number })
{
    const LAMP     = glow(0xFFC8DC, 0xC0406E);
    const DRINK    = glow(0xE8A83A, 0x5A3200);
    const BENTWOOD = 0x3A2418;
    AUDIENCE.forEach((time3, index6) =>
    {
        ironTable(time3, time3.r, time3.h);
        add(point, mesh({ geo: new CylinderGeometry(0.04, 0.05, 0.02, 10), material: BRASS, x: time3.x, y: CY + time3.h + 0.03, z: time3.z, cast: false }));
        add(point, mesh({ geo: G.cyl, material: BRASS, x: time3.x, y: CY + time3.h + 0.1, z: time3.z, cast: false })).scale.set(0.008, 0.14, 0.008);
        add(point, mesh({ geo: new CylinderGeometry(0.035, 0.07, 0.08, 12, 1, true), material: LAMP, x: time3.x, y: CY + time3.h + 0.19, z: time3.z, cast: false }));

        for (const scale8 of [-1, 1])
        {
            if (index6 % 3 !== 1 || scale8 > 0)
            {
                add(point, mesh({ geo: new CylinderGeometry(0.03, 0.025, 0.08, 10), material: DRINK, x: time3.x + scale8 * 0.14, y: CY + time3.h + 0.06, z: time3.z + 0.1, cast: false }));
            }
        }
    });

    for (const color2 of AUDIENCE_CHAIRS)
    {
        const group4 = add(point, new Group());
        group4.position.set(color2.x, CY, color2.z);
        group4.rotation.y = color2.face;
        add(group4, mesh({ geo: new CylinderGeometry(0.19, 0.19, 0.04, 14), material: BENTWOOD, x: 0, y: 0.45, z: 0 }));

        for (const [x, z] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]])
        {
            add(group4, mesh({ geo: G.cyl, material: BENTWOOD, x, y: 0.22, z })).scale.set(0.014, 0.45, 0.014);
        }

        const back = add(group4, mesh({ geo: new TorusGeometry(0.16, 0.016, 5, 14, Math.PI), material: BENTWOOD, x: 0, y: 0.66, z: -0.17 }));
        back.scale.set(1, 1.2, 1);

        for (const x of [-0.16, 0.16])
        {
            add(group4, mesh({ geo: G.cyl, material: BENTWOOD, x, y: 0.56, z: -0.17 })).scale.set(0.014, 0.22, 0.014);
        }
    }

    // the high table by the bar's west end, where two stand and talk
    ironTable(CHAT, 0.3, 1.05);
    // the dance floor in front of the bandstand: a half-round of honey-coloured parquet laid in strips, a brass edge
    add(point, mesh({ geo: new CylinderGeometry(DANCE.r, DANCE.r, 0.012, 40, 1, false, -Math.PI / 2, Math.PI), material: 0x8A6440, x: DANCE.x, y: CY + 0.028, z: DANCE.z, cast: false }));

    for (let index6 = -DANCE.r + 0.3; index6 < DANCE.r; index6 += 0.3)
    {
        const half = Math.sqrt(DANCE.r * DANCE.r - index6 * index6);
        box({ parent: point, color: 0x6E4E32, x: DANCE.x + index6, y: CY + 0.035, z: DANCE.z + half / 2, sx: 0.012, sy: 0.002, sz: half - 0.05, cast: false });
    }
}
