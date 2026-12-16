import { CylinderGeometry, Group, TorusGeometry } from 'three';
import { AUDIENCE, AUDIENCE_CHAIRS, CHAT, DANCE } from './ecs/cellarPlan';
import { GROW } from './layout';
import { G, mesh } from './render';
import type { XZ } from './util';
import { CELLAR_SCALE_COUNT, CY, IRON, STEEL_DARK, WOOD, add, box, glow, later, parts } from './cellarFloor';

// ---------- the grow room: dark earth, damp walls, and glowing toadstools in the corners ----------
later(() =>
{
    const SPORE = glow(0x9CE6C8, 0x2E9C7A);

    for (const [x, z] of [[GROW.x0 + 0.4, GROW.z0 + 0.5], [GROW.x1 - 0.4, GROW.z0 + 0.5], [GROW.x1 - 0.4, GROW.z1 - 0.6], [GROW.x0 + 0.5, GROW.z1 - 2.2]])
    {
        for (let i = 0; i < CELLAR_SCALE_COUNT; i++)
        {
            const angle  = i * 1.7;
            const radius = 0.15 + i * 0.07;
            add(parts.grow, mesh({ geo: G.cyl, material: 0xE6DCC8, x: x + Math.cos(angle) * radius, y: CY + 0.08 + i * 0.03, z: z + Math.sin(angle) * radius })).scale.set(0.03, 0.16 + i * 0.05, 0.03);
            add(parts.grow, mesh({ geo: G.sphere, material: SPORE, x: x + Math.cos(angle) * radius, y: CY + 0.18 + i * 0.06, z: z + Math.sin(angle) * radius })).scale.set(0.09, 0.05, 0.09);
        }
    }

    const z = GROW.z0 + 0.15;

    for (const x of [GROW.x0 + 1.2, GROW.x1 - 1.2])
    {
        add(parts.grow, mesh({ geo: G.cyl, material: STEEL_DARK, x, y: CY + 2.2, z })).scale.set(0.05, 3.7, 0.05);
        add(parts.grow, mesh({ geo: G.cyl, material: STEEL_DARK, x, y: CY + 4.05, z: z - 0.25, cast: false })).rotation.x = Math.PI / 2;
        parts.grow.children[parts.grow.children.length - 1].scale.set(0.05, 0.5, 0.05);

        for (const y of [1.2, 2.4, 3.6])
        {
            add(parts.grow, mesh({ geo: G.cyl, material: IRON, x, y: CY + y, z, cast: false })).scale.set(0.075, 0.06, 0.075);
        }

        add(parts.grow, mesh({ geo: G.sphere, material: STEEL_DARK, x, y: CY + 4.05, z, cast: false })).scale.setScalar(0.07);
        add(parts.grow, mesh({ geo: G.cyl, material: WOOD, x, y: CY + 0.13, z: z + 0.02, cast: true })).scale.set(0.16, 0.26, 0.16);
        add(parts.grow, mesh({ geo: G.cyl, material: 0x3E5A66, x, y: CY + 0.255, z: z + 0.02, cast: false })).scale.set(0.14, 0.01, 0.14);
    }
});
export const DEN_STOOLS: XZ[] = [];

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
