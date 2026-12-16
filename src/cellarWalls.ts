import { BoxGeometry, Group, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, TorusGeometry } from 'three';
import { LIFTS, TUNNEL_W, TUNNELS } from './ecs/cellarPlan';
import { ARENA, CARDS, DEN, DOORS, LOANS, OFFICE_ROOM, PREP, VIP } from './layout';
import { canvasTex, G, mat, mesh, rr } from './render';
import { CY, DRAW_STEP_COUNT, DRAW_STEP_COUNT_2, DRAW_STEP_COUNT_3, IRON, LANTERN_PAPER, LANTERN_RED, OFFICE, ON_THRESHOLD, PILE, STONE_ROW_LIMIT, STONE_WALL_STEP_COUNT, WOOD, WOOD_DARK, add, box, cellar, glow, log, parts, tiling, type Rect, type Side } from './cellarFloor';

// Where along a room's side the doorways go through it, so its wall leaves them open.
function gaps(radius: Rect, side: Side): [number, number][]
{
    const on = (first2: number, second: number) => Math.abs(first2 - second) < ON_THRESHOLD;
    // (only along this room's own side: the arena's west wall is in line with the club's, south of it)
    const alongside = (time: (typeof DOORS)[number]) => side === 'n' || side === 's' ? time.x1 > radius.x0 && time.x0 < radius.x1 : time.z1 > radius.z0 && time.z0 < radius.z1;

    const collectMap = (): ConcatArray<[number, number]> =>
    {
        const result = [];

        for (const time of TUNNELS.filter(time => time.side === side))
        {
            result.push([time.at - TUNNEL_W / 2, time.at + TUNNEL_W / 2] as [number, number]);
        }

        return result;
    };

    const doors = DOORS.filter(time =>
    {
        const chooseFilter = () =>
        {
            if (side === 'n')
            {
                return on(time.z1, radius.z0);
            }

            if (side === 's')
            {
                return on(time.z0, radius.z1);
            }

            if (side === 'w')
            {
                return on(time.x1, radius.x0);
            }

            return on(time.x0, radius.x1);
        };

        return alongside(time) && chooseFilter();
    });

    return doors.map((time): [number, number] => (side === 'n' || side === 's' ? [time.x0 - 0.3, time.x1 + 0.3] : [time.z0 - 0.3, time.z1 + 0.3]))
    // (and the fans' tunnels, through the arena's back walls, and the lift room's trays, through the prep hall's east wall)
        .concat(radius === ARENA ? collectMap() : [])
        .concat(radius === PREP && side === 'e' ? Object.values(LIFTS).map(point => [point.z - 0.4, point.z + 0.4] as [number, number]) : []);
}

function spans(radius: Rect, side: Side): [number, number][]
{
    const along                   = side === 'n' || side === 's';
    let first2                    = (along ? radius.x0 : radius.z0) - 0.3;
    const out: [number, number][] = [];

    for (const [g0, g1] of gaps(radius, side).sort((x, y) => x[0] - y[0]))
    {
        if (g0 > first2)
        {
            out.push([first2, g0]);
        }

        first2 = g1;
    }

    const end = (along ? radius.x1 : radius.z1) + 0.3;

    if (end > first2)
    {
        out.push([first2, end]);
    }

    return out;
}

export const line = (radius: Rect, side: Side, off: number) =>
{
    if (side === 'n')
    {
        return radius.z0 - off;
    }

    if (side === 's')
    {
        return radius.z1 + off;
    }

    if (side === 'w')
    {
        return radius.x0 - off;
    }

    return radius.x1 + off;
};

export const WALL    = 1.1;
export const TALL    = 6.4;
export const FRAME_H = 2.0;
export const reach   = new Map<Rect, Partial<Record<Side, number>>>();

export const stands = (radius: Rect, side: Side, off: number) =>
{
    const partial = reach.get(radius) ?? reach.set(radius, {}).get(radius)!;
    partial[side] = Math.max(partial[side] ?? 0, off);
};

export function tallWall(radius: Rect, side: 'n' | 'w', parent: Object3D = cellar)
{
    stands(radius, side, 1.1);
    const at    = (object: number) => line(radius, side, object);
    const along = (a0: number, a1: number) => ({ object, y, sx, sy, sz, color: color2, cast = false }: { object: number; y: number; sx: number; sy: number; sz: number; color: number; cast?: boolean }) =>
        side === 'n' ? box({ parent, color: color2, x: (a0 + a1) / 2, y: CY + y, z: at(object), sx, sy, sz, cast }) : box({ parent, color: color2, x: at(object), y: CY + y, z: (a0 + a1) / 2, sx: sz, sy, sz: sx, cast });

    for (const [a0, a1] of spans(radius, side))
    {
        const len = a1 - a0;
        const put = along(a0, a1);

        for (let angle = a0 + 0.3; angle <= a1; angle += 1.1)
        {
            side === 'n' ? log({ parent, color: PILE, x: angle, y: CY + (TALL - 0.5) / 2, z: at(0.6), radius: 1.9, height: TALL + 0.1, cast: false }) : log({ parent, color: PILE, x: at(0.6), y: CY + (TALL - 0.5) / 2, z: angle, radius: 1.9, height: TALL + 0.1, cast: false });
        }

        put({ object: 1.1, y: (TALL - 0.4) / 2, sx: len, sy: TALL, sz: 0.3, color: 0x2A201A });

        for (const y of [2.2, 4.6])
        {
            put({ object: 0.25, y, sx: len, sy: 0.22, sz: 0.18, color: WOOD_DARK, cast: true });
        }

        put({ object: 0.3, y: 0.25, sx: len, sy: 0.5, sz: 0.5, color: 0x4E4A46, cast: true });
    }

    // (the cap runs the whole way along, over the fans' tunnels too)
    const [a0, a1] = side === 'n' ? [radius.x0 - 0.3, radius.x1 + 0.3] : [radius.z0 - 0.3, radius.z1 + 0.3];
    along(a0, a1)({ object: 0.75, y: TALL - 0.1, sx: a1 - a0, sy: 0.2, sz: 1.1, color: WOOD_DARK });
}

const stone = tiling(256, 256, (context, width2, height) =>
{
    context.fillStyle = '#2E2925';
    context.fillRect(0, 0, width2, height);
    const ROW   = height / 6;
    const tones = ['#6E665C', '#787064', '#645D54', '#817869', '#6A6358'];

    for (let row2 = 0; row2 < STONE_ROW_LIMIT; row2++)
    {
        { let i = 0;

            for (let  x = (row2 % 2) * -32; x < width2; i++, x += 64)
            {
                context.fillStyle = tones[(row2 * 3 + i) % tones.length];
                rr({ context, x: x + 3, y: row2 * ROW + 3, width: 58, height: ROW - 6, radius: 6 });
                context.fill();
                context.fillStyle = 'rgba(255,255,255,.07)';
                context.fillRect(x + 7, row2 * ROW + 5, 50, 4);
                context.fillStyle = 'rgba(0,0,0,.16)';
                context.fillRect(x + 7, row2 * ROW + ROW - 9, 50, 4);
            }
        }
    }
});

export function stoneWall()
{
    const point = parts.hidden;
    const z     = line(PREP, 'n', 0.3);
    const time  = 0.3;
    const x0    = PREP.x0 - 0.3;
    const x1    = PREP.x1 + 0.3;
    stands(PREP, 'n', 0.3);
    const time2 = DOORS.find(distance2 => distance2.b === 'grow')!;
    const gx    = (time2.x0 + time2.x1) / 2;
    const gw    = time2.x1 - time2.x0 + 0.6;
    const edge  = mat(0x3A3530);

    // the stone either side of the gate, each under its rail
    addPrep();

    box({ parent: point, color: 0xC9A23A, x: gx, y: CY + 0.98, z: z + 0.17, sx: 0.22, sy: 0.22, sz: 0.08 });
    box({ parent: point, color: 0x1B1A1E, x: gx, y: CY + 0.95, z: z + 0.215, sx: 0.03, sy: 0.07, sz: 0.01, cast: false });
    const shackle = add(point, mesh({ geo: new TorusGeometry(0.075, 0.022, 6, 12, Math.PI), material: 0x9AA4AC, x: gx, y: CY + 1.09, z: z + 0.17 }));
    shackle.castShadow = true;

    for (const scale3 of [-1, 1])
    {
        lantern({ parent: point, x: gx + scale3 * (gw / 2 + 0.45), y: CY + 2.3, z: z + 0.35, red: false });
    }

    function addPrep()
    {
        for (const [a0, a1] of [[x0, gx - gw / 2], [gx + gw / 2, x1]])
        {
            const tex = stone().tex.clone();
            tex.repeat.set((a1 - a0) / 2, WALL / 2);
            tex.needsUpdate = true;
            const mesh2 = add(point, new Mesh(new BoxGeometry(a1 - a0, WALL, time), [edge, edge, edge, edge, new MeshLambertMaterial({ map: tex }), edge]));
            mesh2.position.set((a0 + a1) / 2, CY + WALL / 2, z);
            mesh2.receiveShadow = true;
            box({ parent: point, color: WOOD_DARK, x: (a0 + a1) / 2, y: CY + WALL + 0.04, z, sx: a1 - a0 + 0.1, sy: 0.08, sz: time + 0.08 });
        }

        // a footing, and pilasters every few metres, up to the rail like a plank wall's posts
        box({ parent: point, color: 0x4E4A46, x: (x0 + x1) / 2, y: CY + 0.08, z: z + 0.02, sx: x1 - x0, sy: 0.16, sz: time + 0.12 });

        for (const x of [PREP.x0 + 0.2, PREP.x0 + 3.2, PREP.x0 + 6.0, PREP.x1 - 0.2])
        {
            box({ parent: point, color: 0x5E574E, x, y: CY + WALL / 2, z: z + 0.12, sx: 0.4, sy: WALL, sz: 0.14, cast: false });
        }

        // the gate: a heavy timber frame, as high as a doorway's, dark beyond, iron bars and straps
        for (const scale2 of [-1, 1])
        {
            box({ parent: point, color: WOOD_DARK, x: gx + scale2 * (gw / 2 - 0.12), y: CY + FRAME_H / 2, z: z + 0.02, sx: 0.26, sy: FRAME_H, sz: time + 0.1 });
        }

        box({ parent: point, color: WOOD_DARK, x: gx, y: CY + FRAME_H, z: z + 0.02, sx: gw + 0.2, sy: 0.2, sz: time + 0.12 });
        box({ parent: point, color: new MeshBasicMaterial({ color: 0x0A0908 }), x: gx, y: CY + (FRAME_H - 0.1) / 2, z: z - 0.2, sx: gw - 0.4, sy: FRAME_H - 0.1, sz: 0.1, cast: false });
        bars({ object: point, x: gx, z: z + 0.08, width: gw - 0.5, height: FRAME_H - 0.25, open: 0 });

        // the chain across where the leaves meet, and the padlock on it
        for (let i = 0; i < STONE_WALL_STEP_COUNT; i++)
        {
            const left = add(point, mesh({ geo: new TorusGeometry(0.05, 0.016, 5, 10), material: 0x8A8F96, x: gx - 0.3 + i * 0.086, y: CY + 1.2 - Math.sin((i / 7) * Math.PI) * 0.08, z: z + 0.14 }));
            left.rotation.y = i % 2 ? Math.PI / 2 : 0;
        }
    }
}

export function bars({ object, x, z, width: width2, height, open }: { object: Object3D; x: number; z: number; width: number; height: number; open: number })
{
    for (const scale2 of [-1, 1])
    {
        const leaf = add(object, new Group());
        leaf.position.set(x + scale2 * width2 / 2, CY, z);
        leaf.rotation.y = -scale2 * open;
        const count2 = 4;
        const lw     = width2 / 2;

        for (let i = 0; i < count2; i++)
        {
            const bx = -scale2 * (lw * (i + 0.5) / count2);
            add(leaf, mesh({ geo: G.box, material: IRON, x: bx, y: height / 2, z: 0, cast: true })).scale.set(0.045, height, 0.045);
            add(leaf, mesh({ geo: G.cone, material: IRON, x: bx, y: height + 0.06, z: 0 })).scale.set(0.05, 0.12, 0.05);
        }

        for (const y of [0.3, height * 0.55, height - 0.12])
        {
            add(leaf, mesh({ geo: G.box, material: IRON, x: -scale2 * lw / 2, y, z: 0.02, cast: true })).scale.set(lw, 0.07, 0.05);
        }
    }
}

export function officeWall()
{
    // (as high as the piles' wall beside it: its cornice tops out at TALL)
    const radius = OFFICE_ROOM;
    const x0     = radius.x0 - 0.3;
    const x1     = radius.x1 + 0.3;
    const len    = x1 - x0;
    const mid    = (x0 + x1) / 2;
    const z      = radius.z0 - 0.25;
    const height = TALL - 0.11;
    stands(radius, 'n', 0.25);
    const paper = canvasTex(128, 128, (context, width2, height2) =>
    {
        context.fillStyle = '#5A1E22';
        context.fillRect(0, 0, width2, height2);
        context.strokeStyle = 'rgba(214,170,90,.55)';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(width2 / 2, 8);
        context.lineTo(width2 - 8, height2 / 2);
        context.lineTo(width2 / 2, height2 - 8);
        context.lineTo(8, height2 / 2);
        context.closePath();
        context.stroke();
        context.fillStyle = 'rgba(214,170,90,.55)';
        context.beginPath();
        context.arc(width2 / 2, height2 / 2, 7, 0, Math.PI * 2);
        context.fill();
    });
    paper.tex.wrapS = paper.tex.wrapT = 1000;
    paper.tex.repeat.set(len / 1.2, (height - 1.1) / 1.2);
    const edge = mat(0x3A1418);
    const back = add(cellar, new Mesh(new BoxGeometry(len, height - 1.1, 0.2), [edge, edge, edge, edge, new MeshLambertMaterial({ map: paper.tex }), edge]));
    back.position.set(mid, CY + 1.1 + (height - 1.1) / 2, z);
    // the wainscot, its panels, the rail over it, the skirting, and the cornice
    box({ parent: cellar, color: 0x3E2418, x: mid, y: CY + 0.55, z: z + 0.04, sx: len, sy: 1.1, sz: 0.24 });

    drawPicture();

    // brass wall lamps, each a glowing shade on a bracket
    for (const x of [OFFICE.x - 1.0, OFFICE.x + 1.0])
    {
        box({ parent: cellar, color: 0xB8862E, x, y: CY + 3.0, z: z + 0.2, sx: 0.06, sy: 0.06, sz: 0.3, cast: false });
        add(cellar, mesh({ geo: G.cone, material: LANTERN_PAPER, x, y: CY + 3.08, z: z + 0.38 })).scale.set(0.18, 0.22, 0.18);
    }

    function drawPicture()
    {
        for (let x = x0 + 0.45; x < x1 - 0.2; x += 0.9)
        {
            box({ parent: cellar, color: 0x4E2E1E, x, y: CY + 0.55, z: z + 0.17, sx: 0.7, sy: 0.75, sz: 0.02, cast: false });
        }

        box({ parent: cellar, color: WOOD_DARK, x: mid, y: CY + 1.12, z: z + 0.16, sx: len, sy: 0.08, sz: 0.1, cast: false });
        box({ parent: cellar, color: 0x2A1810, x: mid, y: CY + 0.06, z: z + 0.17, sx: len, sy: 0.12, sz: 0.06, cast: false });
        // (its cap the piles' walls' own, as high and as deep, so the three run on as one along the top; a moulding under it)
        box({ parent: cellar, color: WOOD_DARK, x: mid, y: CY + TALL - 0.1, z: line(radius, 'n', 0.75), sx: len, sy: 0.2, sz: 1.1, cast: false });
        box({ parent: cellar, color: WOOD_DARK, x: mid, y: CY + TALL - 0.3, z: z + 0.14, sx: len, sy: 0.16, sz: 0.12, cast: false });

        const front = z + 0.32;
        const rear  = line(radius, 'n', 0.95);

        for (const x of [x0, x1])
        {
            box({ parent: cellar, color: PILE, x, y: CY + (TALL - 0.2) / 2, z: (front + rear) / 2, sx: 0.4, sy: TALL - 0.2, sz: front - rear, cast: false });
        }

        const picture = ({ x, y, width: width2, height: height2, draw }: { x: number; y: number; width: number; height: number; draw: (context: CanvasRenderingContext2D, width3: number, height3: number) => void }) =>
        {
            const canvasTex2 = canvasTex(Math.round(width2 * 160), Math.round(height2 * 160), draw);
            const material2  = mat(0xC9A23A);
            box({ parent: cellar, color: material2, x, y: CY + y, z: z + 0.13, sx: width2 + 0.14, sy: height2 + 0.14, sz: 0.05, cast: false });
            add(cellar, new Mesh(new BoxGeometry(width2, height2, 0.02), [material2, material2, material2, material2, new MeshBasicMaterial({ map: canvasTex2.tex }), material2])).position.set(x, CY + y, z + 0.17);
        };

        // his portrait: a puffer fish in a gold chain, on green
        picture({ x:      OFFICE.x, y:      2.65, width:  1.0, height: 1.25, draw:   (context, width2, height2) =>
        {
            context.fillStyle = '#2E4A3A';
            context.fillRect(0, 0, width2, height2);
            context.fillStyle = '#E8B04A';
            context.beginPath();
            context.arc(width2 / 2, height2 * 0.48, width2 * 0.3, 0, Math.PI * 2);
            context.fill();
            context.strokeStyle = '#B8862E';
            context.lineWidth = 4;

            drawBeginPath4();

            context.strokeStyle = '#F2D06B';
            context.lineWidth = 5;
            context.beginPath();
            context.arc(width2 / 2, height2 * 0.62, width2 * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
            context.stroke();

            function drawBeginPath4()
            {
                for (let i = 0; i < DRAW_STEP_COUNT; i++)
                {
                    const angle = (i / 12) * Math.PI * 2;
                    context.beginPath();
                    context.moveTo(width2 / 2 + Math.cos(angle) * width2 * 0.3, height2 * 0.48 + Math.sin(angle) * width2 * 0.3);
                    context.lineTo(width2 / 2 + Math.cos(angle) * width2 * 0.38, height2 * 0.48 + Math.sin(angle) * width2 * 0.38);
                    context.stroke();
                }

                context.fillStyle = '#1B1A1E';

                for (const scale2 of [-1, 1])
                {
                    context.beginPath();
                    context.arc(width2 / 2 + scale2 * width2 * 0.1, height2 * 0.43, 6, 0, Math.PI * 2);
                    context.fill();
                }
            }
        } });
        // the ring's ranking sheet (banzuke): columns of brushed names under a heading
        picture({ x:      OFFICE.x + 2.4, y:      2.45, width:  1.5, height: 1.1, draw:   (context, width2, height2) =>
        {
            context.fillStyle = '#EFE3C4';
            context.fillRect(0, 0, width2, height2);
            context.fillStyle = '#7A1E1E';
            context.fillRect(width2 * 0.1, height2 * 0.07, width2 * 0.8, height2 * 0.12);
            context.strokeStyle = '#2A2420';
            context.lineWidth = 2;

            for (let i = 0; i < DRAW_STEP_COUNT_2; i++)
            {
                const x = width2 * (0.12 + i * 0.095);
                context.beginPath();
                context.moveTo(x, height2 * 0.28);
                context.lineTo(x, height2 * 0.92);
                context.stroke();

                for (let index2 = 0; index2 < DRAW_STEP_COUNT_3; index2++)
                {
                    context.fillStyle = '#2A2420';
                    context.fillRect(x + 4, height2 * (0.32 + index2 * 0.15), width2 * 0.05, 5 + ((i + index2) % 3) * 3);
                }
            }
        } });

        // a clock
        for (const [color2, radius2, y, distance2] of [[0xC9A23A, 0.36, 0.14, 0.05], [0xF4F1EA, 0.3, 0.17, 0.02]])
        {
            const disc = add(cellar, mesh({ geo: G.cyl, material: color2, x: OFFICE.x - 2.3, y: CY + 2.7, z: z + y }));
            disc.scale.set(radius2, distance2, radius2);
            disc.rotation.x = Math.PI / 2;
        }

        box({ parent: cellar, color: 0x1B1A1E, x: OFFICE.x - 2.3, y: CY + 2.77, z: z + 0.19, sx: 0.03, sy: 0.18, sz: 0.01, cast: false });
        box({ parent: cellar, color: 0x1B1A1E, x: OFFICE.x - 2.24, y: CY + 2.7, z: z + 0.19, sx: 0.13, sy: 0.03, sz: 0.01, cast: false });
    }
}

export function wall({ radius, side, off = 0.1, parent = cellar }: { radius: Rect; side: Side; off?: number; parent?: Object3D })
{
    stands(radius, side, off);
    const along = side === 'n' || side === 's';
    const at    = line(radius, side, off);

    for (const [a0, a1] of spans(radius, side))
    {
        planks({ parent, along, at, a0, a1 });
    }
}

export function planks({ parent, along, at, a0, a1 }: { parent: Object3D; along: boolean; at: number; a0: number; a1: number })
{
    const mid = (a0 + a1) / 2;
    const len = a1 - a0;
    const put = ({ y, left, height, time, color: color2 }: { y: number; left: number; height: number; time: number; color: number }) =>
        along ? box({ parent, color: color2, x: mid, y: CY + y, z: at, sx: left, sy: height, sz: time }) : box({ parent, color: color2, x: at, y: CY + y, z: mid, sx: time, sy: height, sz: left });
    put({ y: 0.08, left: len, height: 0.16, time: 0.22, color: 0x4E4A46 });
    put({ y: WALL / 2, left: len, height: WALL, time: 0.12, color: WOOD });
    put({ y: WALL + 0.04, left: len + 0.1, height: 0.08, time: 0.2, color: WOOD_DARK });
    const count2 = Math.max(1, Math.round(len / 1.8));

    for (let index2 = 0; index2 <= count2; index2++)
    {
        const first2 = a0 + (len * index2) / count2;
        along ? box({ parent, color: WOOD_DARK, x: first2, y: CY + WALL / 2, z: at, sx: 0.16, sy: WALL + 0.1, sz: 0.16 }) : box({ parent, color: WOOD_DARK, x: at, y: CY + WALL / 2, z: first2, sx: 0.16, sy: WALL + 0.1, sz: 0.16 });
    }
}

export const DEN_TALL = 2.9;

export function denWall(radius: Rect, side: Side)
{
    const between = (radius === DEN && (side === 'w' || side === 's')) || (radius === LOANS && side === 's');
    const off     = side === 'n' || between ? 0.3 : 0.1;
    const along   = side === 'n' || side === 's';
    const at      = line(radius, side, off);
    stands(radius, side, off);

    addParts2();

    function addParts2()
    {
        for (const [a0, a1] of spans(radius, side))
        {
            const tall   = side === 'n' || ((radius === LOANS || radius === VIP || radius === CARDS) && side === 'w');
            const height = tall ? DEN_TALL : WALL;
            const mid    = (a0 + a1) / 2;
            const len    = a1 - a0;
            const put    = ({ y, left, hh, time, color: color2, cast = true }: { y: number; left: number; hh: number; time: number; color: number | Material; cast?: boolean }) =>
                along ? box({ parent: parts.den, color: color2, x: mid, y: CY + y, z: at, sx: left, sy: hh, sz: time, cast }) : box({ parent: parts.den, color: color2, x: at, y: CY + y, z: mid, sx: time, sy: hh, sz: left, cast });
            put({ y: 0.08, left: len, hh: 0.16, time: 0.22, color: 0x2A2F33 });
            put({ y: height / 2, left: len, hh: height, time: 0.12, color: 0x1A2024 });
            put({ y: height + 0.04, left: len + 0.1, hh: 0.08, time: 0.2, color: 0x262E33 });

            if (tall)
            {
                put({ y: WALL, left: len, hh: 0.05, time: 0.16, color: 0x262E33 });
            }
            else
            {
                const count2 = Math.max(1, Math.round(len / 1.8));

                for (let index2 = 0; index2 <= count2; index2++)
                {
                    const first2 = a0 + (len * index2) / count2;
                    along ? box({ parent: parts.den, color: 0x262E33, x: first2, y: CY + WALL / 2, z: at, sx: 0.1, sy: WALL + 0.1, sz: 0.16 }) : box({ parent: parts.den, color: 0x262E33, x: at, y: CY + WALL / 2, z: first2, sx: 0.16, sy: WALL + 0.1, sz: 0.1 });
                }
            }

            const addParts = () =>
            {
                if (radius === DEN && side === 's')
                {
                    box({ parent: parts.den, color: glow(0xFFA8D0, 0xFF2E86), x: mid, y: CY + WALL + 0.1, z: at, sx: len - 0.5, sy: 0.035, sz: 0.035, cast: false });
                }

                if (radius === DEN && !tall)
                {
                    const inward = side === 'w' ? 1 : -1;
                    const face   = at + inward * 0.07;
                    const panel  = ({ first3, left, y, hh, time, color: color2 }: { first3: number; left: number; y: number; hh: number; time: number; color: number | Material }) =>
                        along ? box({ parent: parts.den, color: color2, x: first3, y: CY + y, z: face + inward * time / 2, sx: left, sy: hh, sz: time, cast: false }) : box({ parent: parts.den, color: color2, x: face + inward * time / 2, y: CY + y, z: first3, sx: time, sy: hh, sz: left, cast: false });
                    panel({ first3: mid, left: len - 0.1, y: 0.55, hh: 0.8, time: 0.02, color: 0x4A2A1E });
                    panel({ first3: mid, left: len - 0.1, y: 0.97, hh: 0.04, time: 0.035, color: 0x9A7A3A });

                    for (let angle = a0 + 0.3; angle < a1 - 0.2; angle += 0.6)
                    {
                        panel({ first3: angle, left: 0.03, y: 0.55, hh: 0.78, time: 0.03, color: 0x2E1A12 });
                    }

                    const count3 = Math.max(1, Math.round(len / 1.8));

                    for (let index3 = 1; index3 < count3; index3 += 2)
                    {
                        const first3 = a0 + (len * index3) / count3;
                        const x      = along ? first3 : at;
                        const z      = along ? at : first3;
                        add(parts.den, mesh({ geo: G.sphere, material: wallLamp(), x, y: CY + WALL + 0.2, z, cast: false })).scale.set(0.06, 0.08, 0.06);
                        add(parts.den, mesh({ geo: G.cyl, material: 0x262E33, x, y: CY + WALL + 0.11, z, cast: false })).scale.set(0.02, 0.06, 0.02);
                    }
                }
            };

            addParts();
        }
    }
}

// The lamps on the club's low walls (made when it's built, not as the game loads).
let wallLampMat: MeshLambertMaterial | null = null;
const wallLamp                              = () => (wallLampMat ??= glow(0xFFE2B0, 0xE0A040));

// ---------- lanterns along the walls ----------
export function lantern({ parent, x, y, z, red }: { parent: Object3D; x: number; y: number; z: number; red: boolean })
{
    const group = add(parent, new Group());
    group.position.set(x, y, z);
    add(group, mesh({ geo: G.sphere, material: red ? LANTERN_RED : LANTERN_PAPER })).scale.set(0.24, 0.31, 0.24);

    for (const scale2 of [-1, 1])
    {
        add(group, mesh({ geo: G.cyl, material: 0x1B2430, x: 0, y: scale2 * 0.29, z: 0 })).scale.set(0.13, 0.05, 0.13);
    }

    add(group, mesh({ geo: G.rope, material: 0x1B2430, x: 0, y: 0.6, z: 0 })).scale.y = 0.6;
}
