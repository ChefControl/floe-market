import { BackSide, BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, TorusGeometry } from 'three';
import { CASHIER, COUNTER, GONG, HEARTH, POT } from './ecs/cellarPlan';
import { KITCHEN } from './layout';
import { canvasTex, FONT, G, mat, mesh, MINCHO, rr } from './render';
import { CELLAR_SCALE_COUNT_3, CELLAR_STEP_COUNT, CELLAR_X_THRESHOLD, CY, IRON, POT_TOP, TOFU_COLOR_VALUE, WOOD, WOOD_DARK, add, box, cellar, glow, later } from './cellarFloor';
import { FRAME_H } from './cellarWalls';
import { door } from './cellarStand';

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

    // the hearth: a long clay stove with a glowing fire-mouth under the pot, and a prep counter behind it
    const height = HEARTH;
    const group  = add(cellar, new Group());
    group.position.set(height.x, CY, height.z);
    box({ parent: group, color: 0x9A5B3E, x: 0, y: height.h / 2, z: 0, sx: height.w, sy: height.h, sz: height.d });
    box({ parent: group, color: 0x5E3B2C, x: 0, y: height.h + 0.04, z: 0, sx: height.w + 0.12, sy: 0.08, sz: height.d + 0.12 });
    box({ parent: group, color: 0x7E4A33, x: 0, y: 0.06, z: 0, sx: height.w + 0.2, sy: 0.12, sz: height.d + 0.2 });
    // the ledge along its front, where each ingredient waits in its own tray
    box({ parent: group, color: 0x5E3B2C, x: 0, y: height.h * 0.75, z: height.d / 2 + 0.3, sx: height.w - 0.2, sy: 0.06, sz: 0.6 });

    addEmber();

    function addEmber()
    {
        for (const dx of [-0.7, 0, 0.7])
        {
            box({ parent: group, color: 0x3E2A20, x: dx, y: height.h * 0.75 + 0.04, z: height.d / 2 + 0.3, sx: 0.6, sy: 0.03, sz: 0.5, cast: false });
        }

        const EMBER = glow(0xFF7A2A, 0xFF5A10);
        box({ parent: group, color: 0x1E1410, x: 0, y: 0.3, z: height.d / 2 + 0.005, sx: 0.62, sy: 0.36, sz: 0.02, cast: false });
        box({ parent: group, color: EMBER, x: 0, y: 0.2, z: height.d / 2 + 0.012, sx: 0.46, sy: 0.12, sz: 0.02, cast: false });

        for (const x of [-0.12, 0.1])
        {
            add(group, mesh({ geo: G.sphere, material: EMBER, x, y: 0.3, z: height.d / 2 + 0.02 })).scale.set(0.08, 0.13, 0.03);
        }

        add(group, mesh({ geo: new TorusGeometry(0.72, 0.05, 6, 24), material: IRON, x: 0, y: height.h + 0.09, z: 0 })).rotation.x = Math.PI / 2;
        // the prep counter behind the hearth, against the wall: a board, a fish, cabbages and a knife
        const back = (KITCHEN.z0 - 0.3 + height.z - height.d / 2) / 2 - height.z;
        box({ parent: group, color: WOOD, x: 0, y: 0.45, z: back, sx: height.w, sy: 0.9, sz: 0.35 });
        box({ parent: group, color: 0xE6CFA0, x: -0.9, y: 0.92, z: back, sx: 0.7, sy: 0.04, sz: 0.3 });
        add(group, mesh({ geo: G.sphere, material: 0xE59A6B, x: -0.95, y: 0.98, z: back, cast: true })).scale.set(0.28, 0.07, 0.1);
        box({ parent: group, color: 0xC9CDD2, x: -0.55, y: 0.95, z: back + 0.05, sx: 0.26, sy: 0.01, sz: 0.05, cast: false });

        for (const x of [0.3, 0.6, 1.25])
        {
            add(group, mesh({ geo: G.sphere, material: 0x8FC46A, x, y: 1.02, z: back, cast: true })).scale.set(0.15, 0.13, 0.15);
        }
    }
});
export const potStew = new MeshLambertMaterial({ color: 0xC9803A });

export const potMesh = (() =>
{
    const group = add(cellar, new Group());
    group.position.set(POT.x, CY, POT.z);
    const y = HEARTH.h + 0.08;
    // open, so the stew can sink inside it: an iron shell, its dark inside and a floor
    add(group, mesh({ geo: new CylinderGeometry(0.86, 0.66, 0.56, 20, 1, true), material: IRON, x: 0, y: y + 0.28, z: 0, cast: true }));
    add(group, mesh({ geo: new CylinderGeometry(0.82, 0.62, 0.56, 20, 1, true), material: new MeshLambertMaterial({ color: 0x1C1C20, side: BackSide }), x: 0, y: y + 0.28, z: 0 }));
    add(group, mesh({ geo: new CylinderGeometry(0.62, 0.62, 0.02, 20), material: 0x1C1C20, x: 0, y: y + 0.03, z: 0 }));
    add(group, mesh({ geo: new TorusGeometry(0.85, 0.06, 6, 24), material: 0x3E3E44, x: 0, y: y + 0.56, z: 0 })).rotation.x = Math.PI / 2;

    const addLadle = () =>
    {
        for (const scale2 of [-1, 1])
        {
            add(group, mesh({ geo: new TorusGeometry(0.12, 0.035, 5, 10), material: 0x3E3E44, x: scale2 * 0.92, y: y + 0.44, z: 0 })).rotation.y = Math.PI / 2;
        }

        // the stew and what's in it, which rise and fall with the bowls waiting (ringKitchen moves this)
        const fill = add(group, new Group());
        fill.name = 'potFill';
        add(fill, mesh({ geo: new CylinderGeometry(0.8, 0.8, 0.02, 20), material: potStew, x: 0, y: POT_TOP, z: 0 }));
        // what's in it, on a fixed scatter
        const bits: [number, number, number, number][] = [
            [0x8FC46A, 0.32, 0.05, 0.16], [0x8FC46A, 0.28, 0.05, 0.14], [0x8FC46A, 0.3, 0.05, 0.15], // cabbage
            [0xF4F1EA, 0.13, 0.11, 0.13], [0xF4F1EA, 0.13, 0.11, 0.13], [0xF4F1EA, 0.13, 0.11, 0.13],
            [0xE8833A, 0.1, 0.04, 0.1], [0xE8833A, 0.1, 0.04, 0.1], [0xE8833A, 0.1, 0.04, 0.1], // carrot
            [0xF2A68A, 0.18, 0.07, 0.12], [0xF2A68A, 0.18, 0.07, 0.12],
        ];
        bits.forEach(([color2, sx, sy, sz], i) =>
        {
            const angle  = i * 2.4;
            const radius = 0.18 + ((i * 0.37) % 0.45);
            const tofu   = color2 === TOFU_COLOR_VALUE;
            const mesh2  = add(fill, mesh({ geo: tofu ? G.box : G.sphere, material: color2, x: Math.cos(angle) * radius, y: POT_TOP + 0.02, z: Math.sin(angle) * radius }));
            mesh2.scale.set(sx, sy, sz);
            mesh2.rotation.y = angle;
        });
        // the ladle, leaning on the rim
        const ladle = add(group, new Group());
        ladle.position.set(0.55, POT_TOP + 0.05, -0.35);
        ladle.rotation.z = -0.6;
        ladle.name = 'potLadle';
        add(ladle, mesh({ geo: G.rope, material: WOOD, x: 0, y: 0.5, z: 0 })).scale.set(1.3, 1.1, 1.3);
        add(ladle, mesh({ geo: G.sphere, material: 0x9AA4AC, x: 0, y: -0.02, z: 0 })).scale.set(0.13, 0.07, 0.13);
    };

    addLadle();

    return group;
})();
export const bowlTable: { g: Group | null } = { g: null };
later(() =>
{

    const group = add(cellar, new Group());
    group.position.set(COUNTER.x, CY, COUNTER.z);
    bowlTable.g = group;
    box({ parent: group, color: WOOD, x: 0, y: 0.76, z: 0, sx: 1.0, sy: 0.08, sz: 1.4 });

    for (const [x, z] of [[-0.42, -0.6], [0.42, -0.6], [-0.42, 0.6], [0.42, 0.6]])
    {
        box({ parent: group, color: WOOD_DARK, x, y: 0.36, z, sx: 0.09, sy: 0.72, sz: 0.09 });
    }

    box({ parent: group, color: 0x2B3A67, x: 0.05, y: 0.81, z: 0, sx: 0.75, sy: 0.01, sz: 1.3, cast: false });
    box({ parent: group, color: WOOD, x: 0.05, y: 0.22, z: 0, sx: 0.8, sy: 0.05, sz: 1.2 });

    for (const z of [-0.3, 0.25])
    {
        for (let i = 0; i < CELLAR_STEP_COUNT; i++)
        {
            add(group, mesh({ geo: new CylinderGeometry(0.15, 0.09, 0.08, 12), material: 0xC0392B, x: 0.1, y: 0.29 + i * 0.07, z }));
        }
    }
});
export const CEDAR       = 0xB98B5A;
export const CEDAR_DARK  = 0xA67A4C;
export const HINOKI      = 0xD9B98A;
export const BAMBOO      = 0xC9A86A;
export const BAMBOO_DARK = 0xA88850;
export const ROPE        = 0xCDB56C;
export const ICE         = 0xD8EBF0;
export const SALT        = 0xF4F4EE;

export function inkBoard({ parent, ch, y, z }: { parent: Object3D; ch: string; y: number; z: number })
{
    const canvasTex2 = canvasTex(96, 128, (context, width2, height) =>
    {
        context.fillStyle = '#E2C9A0';
        context.fillRect(0, 0, width2, height);
        // the grain, down the board
        context.strokeStyle = 'rgba(140,96,56,.3)';
        context.lineWidth = 2;

        for (const gx of [12, 30, 49, 67, 84])
        {
            context.beginPath();
            context.moveTo(gx, 0);
            context.bezierCurveTo(gx + 5, height * 0.35, gx - 5, height * 0.65, gx + 2, height);
            context.stroke();
        }

        context.fillStyle = '#1B1612';
        context.font = `900 72px ${MINCHO}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(ch, width2 / 2, height / 2 - 8);
        context.fillStyle = '#B23A2E';
        context.fillRect(width2 - 28, height - 30, 16, 16);
    });
    const edge   = mat(CEDAR_DARK);
    const second = add(parent, new Mesh(new BoxGeometry(0.22, 0.29, 0.025), [edge, edge, edge, edge, new MeshLambertMaterial({ map: canvasTex2.tex }), edge]));
    second.position.set(0, y, z);

    for (const scale2 of [-1, 1])
    {
        const mesh2 = add(parent, mesh({ geo: G.rope, material: ROPE, x: scale2 * 0.05, y: y + 0.2, z: z - 0.005 }));
        mesh2.scale.set(0.6, 0.13, 0.6);
        mesh2.rotation.z = scale2 * 0.6;
    }

    add(parent, mesh({ geo: G.sphere, material: WOOD_DARK, x: 0, y: y + 0.26, z: z - 0.01 })).scale.setScalar(0.018);
}

export function spout(parent: Object3D, x: number, y: number)
{
    const group = add(parent, new Group());
    group.position.set(x - 0.1, y - 0.025, 0);
    group.rotation.z = 0.24;
    box({ parent: group, color: CEDAR_DARK, x: 0, y: 0, z: 0, sx: 0.22, sy: 0.02, sz: 0.16 });

    for (const scale2 of [-1, 1])
    {
        box({ parent: group, color: WOOD_DARK, x: 0, y: 0.03, z: scale2 * 0.08, sx: 0.22, sy: 0.07, sz: 0.015 });
    }

    // (the gate: a board in two grooves, pulled up a crack, and its peg)
    for (const scale3 of [-1, 1])
    {
        box({ parent, color: WOOD_DARK, x: x - 0.02, y: y + 0.03, z: scale3 * 0.1, sx: 0.03, sy: 0.14, sz: 0.03 });
    }

    box({ parent, color: CEDAR, x: x - 0.025, y: y + 0.06, z: 0, sx: 0.02, sy: 0.1, sz: 0.18 });
    add(parent, mesh({ geo: G.cyl, material: WOOD_DARK, x: x - 0.045, y: y + 0.09, z: 0 })).scale.set(0.015, 0.05, 0.015);
}
