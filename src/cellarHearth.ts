import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, TorusGeometry } from 'three';
import { CASHIER, COUNTER, GONG, HEARTH } from './ecs/cellarPlan';
import { canvasTex, FONT, G, mat, mesh, rr } from './render';
import { CELLAR_SCALE_COUNT_3, CELLAR_X_THRESHOLD, CY, WOOD, add, box, cellar, later } from './cellarFloor';
import { FRAME_H } from './cellarWalls';
import { door } from './cellarStand';
import { greatPot } from './cellarHearth/pot';
import { pieceOf } from './models';
import { standing } from './models/places';

// The prep counter, against the wall.
const BEHIND_STOVE = 0.85;

export const gongDisc                      = new Group();
let gongBronze: MeshLambertMaterial | null = null;

export function gongMaterial()
{
    return gongBronze;
}

later(() =>
{
    gongBronze = new MeshLambertMaterial({ color: 0xC9A23A, emissive: 0x5A3A0A });
    const group = add(cellar, new Group());
    group.position.set(GONG.x, CY, GONG.z);

    for (const scale2 of [-1, 1])
    {
        box({ parent: group, color: 0x1B1A1E, x: scale2 * 0.85, y: 1.25, z: 0, sx: 0.12, sy: 2.5, sz: 0.12 });
    }

    box({ parent: group, color: 0x1B1A1E, x: 0, y: 2.5, z: 0, sx: 1.95, sy: 0.14, sz: 0.16 });
    box({ parent: group, color: 0x8E2B2B, x: 0, y: 2.62, z: 0, sx: 2.1, sy: 0.08, sz: 0.22 });
    gongDisc.position.set(0, 2.38, 0);
    group.add(gongDisc);
    const disc = add(gongDisc, mesh({ geo: new CylinderGeometry(0.62, 0.62, 0.05, 24), material: gongBronze, x: 0, y: -0.95, z: 0, cast: true }));
    disc.rotation.x = Math.PI / 2;
    add(gongDisc, mesh({ geo: new TorusGeometry(0.62, 0.04, 6, 24), material: 0x8A6A1E, x: 0, y: -0.95, z: 0 }));
    add(gongDisc, mesh({ geo: G.cyl, material: 0xE0BE5A, x: 0, y: -0.95, z: 0.03 })).scale.set(0.2, 0.02, 0.2);

    for (const scale3 of [-1, 1])
    {
        add(gongDisc, mesh({ geo: G.rope, material: 0x3A2A20, x: scale3 * 0.3, y: -0.17, z: 0 })).scale.y = 0.32;
    }

    // the mallet, leaning on the frame
    const group2 = add(group, new Group());
    group2.position.set(1.05, 0.55, 0.1);
    group2.rotation.z = 0.25;
    add(group2, mesh({ geo: G.rope, material: WOOD, x: 0, y: 0, z: 0 })).scale.set(1.4, 1.1, 1.4);
    add(group2, mesh({ geo: G.sphere, material: 0xC0392B, x: 0, y: 0.58, z: 0 })).scale.setScalar(0.12);
});
later(() =>
{
    const group = add(cellar, new Group());
    group.position.set(CASHIER.x, CY, CASHIER.z);
    group.rotation.y = -Math.PI / 2;
    box({ parent: group, color: WOOD, x: 0, y: 0.5, z: 0, sx: 2.2, sy: 1, sz: 0.8 });
    box({ parent: group, color: 0x6B4130, x: 0, y: 1.02, z: 0.08, sx: 2.3, sy: 0.06, sz: 1.0 });

    for (let x = -1.05; x <= CELLAR_X_THRESHOLD; x += 0.21)
    {
        add(group, mesh({ geo: G.rope, material: 0x9AA4AC, x, y: 1.6, z: 0.38 })).scale.y = 1.1;
    }

    box({ parent: group, color: 0x9AA4AC, x: 0, y: 2.15, z: 0.38, sx: 2.2, sy: 0.05, sz: 0.05 });
    box({ parent: group, color: 0x2A201A, x: 0, y: 1.6, z: -0.45, sx: 2.2, sy: 2.2, sz: 0.1, cast: false });

    // stacks of chips: red, stamped with a gold puffer
    for (let i = 0; i < CELLAR_SCALE_COUNT_3; i++)
    {
        const height = 3 + ((i * 5) % 4);

        for (let index2 = 0; index2 < height; index2++)
        {
            add(group, mesh({ geo: G.cyl, material: index2 % 2 ? 0xC0392B : 0xE8B04A, x: -0.7 + i * 0.28, y: 1.08 + index2 * 0.03, z: 0.25 })).scale.set(0.11, 0.028, 0.11);
        }
    }

    const tex = canvasTex(256, 80, (context, width2, height2) =>
    {
        context.fillStyle = '#15181D';
        rr({ context, x: 4, y: 4, width: width2 - 8, height: height2 - 8, radius: 16 });
        context.fill();
        context.fillStyle = '#F2C14E';
        context.font = '800 44px ' + FONT;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText('CHIPS 🐡', width2 / 2, height2 / 2 + 3);
    });
    const edge = mat(0x15181D);
    add(group, new Mesh(new BoxGeometry(1.5, 0.46, 0.04), [edge, edge, edge, edge, new MeshBasicMaterial({ map: tex.tex }), edge])).position.set(0, 2.55, 0.3);
});
// ---------- the hearth room: the hearth and its pot, the ledge, the bowl counter ----------
later(() =>
{

    const time = door('kitchen');
    const span = time.x1 - time.x0 + 0.6;
    const x    = (time.x0 + time.x1) / 2;
    const z    = (time.z0 + time.z1) / 2 + 0.06;

    for (let i = -1; i <= 1; i++)
    {
        box({ parent: cellar, color: 0x2B3A67, x: x + i * span / 3, y: CY + FRAME_H - 0.35, z, sx: span / 3 - 0.04, sy: 0.5, sz: 0.02, cast: false }).receiveShadow = false;
    }

    box({ parent: cellar, color: 0xF4F1EA, x, y: CY + FRAME_H - 0.32, z: z + 0.02, sx: 0.16, sy: 0.16, sz: 0.01, cast: false });

    cellar.add(
        standing('hearthStove', [{ x: HEARTH.x, y: CY, z: HEARTH.z }]),
        standing('prepBoardCounter', [{ x: HEARTH.x, y: CY, z: HEARTH.z - BEHIND_STOVE }]),
    );
});
export const { pot: potMesh, paint: potStew } = greatPot();
cellar.add(potMesh);

export const bowlTable: { g: Group | null } = { g: null };
later(() =>
{
    bowlTable.g = add(cellar, new Group().add(pieceOf('bowlCounter', 'body')));
    bowlTable.g.position.set(COUNTER.x, CY, COUNTER.z);
});
export const HINOKI      = 0xD9B98A;
export const BAMBOO      = 0xC9A86A;
export const BAMBOO_DARK = 0xA88850;
