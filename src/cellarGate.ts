import { BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, Group, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, TorusGeometry, TubeGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAR, FLAP } from './ecs/cellarPlan';
import { apart, dice } from './kit';
import { ARENA, DOORS } from './layout';
import { canvasTex, copyGeo, G, mat, mesh, MINCHO } from './render';
import type { XZ } from './util';
import { CELLAR_INDEX_LIMIT, CELLAR_PLACES_COUNT, CELLAR_SCALE_COUNT_2, CELLAR_STEP_COUNT_2, CY, FLAP_OPEN_FLAP_K_THRESHOLD, FRESCO_STEP_COUNT, LANTERN_PAPER, LANTERN_RED, NAME_STEP_COUNT, PUFFER_STEP_COUNT, RING, WOOD_DARK, WOOD_TOP_STEP_COUNT, WRAP_STEP_COUNT, add, box, cellar, compute, later, parts } from './cellarFloor';
import { FRAME_H } from './cellarWalls';
import { GOZA, GOZA_EDGE, VIP_Z, places, sag, type Place } from './cellarStand';

for (let i = 0; i < CELLAR_PLACES_COUNT; i++)
{
    places.push({ pos: compute(RING.x - 3.15 + i * 0.9, CY + 0.25, VIP_Z - 0.05), h: Math.PI, part: 'vip' });
}

later(() =>
{
    for (let i = 0; i < CELLAR_STEP_COUNT_2; i++)
    {
        box({ parent: parts.vip, color: GOZA, x: RING.x - 3.15 + i * 0.9, y: CY + 0.415, z: VIP_Z + 0.05, sx: 0.6, sy: 0.012, sz: 0.6, cast: false });

        for (const scale2 of [-1, 1])
        {
            box({ parent: parts.vip, color: GOZA_EDGE, x: RING.x - 3.15 + i * 0.9 + scale2 * 0.29, y: CY + 0.417, z: VIP_Z + 0.05, sx: 0.03, sy: 0.012, sz: 0.6, cast: false });
        }
    }
});
// Keeps a spectator's place hidden until it's built.
export const placeBuilt = (place: Place) => place.part === 'base' || parts[place.part].visible;
type Panel = (options: { context: CanvasRenderingContext2D; x: number; y: number; width: number; height: number }) => void;

function fresco(width2: number, height: number, panels: Panel[])
{
    return canvasTex(width2, height, context =>
    {
        context.fillStyle = '#9E2F22';
        context.fillRect(0, 0, width2, height);
        context.fillStyle = '#1E1612';
        context.fillRect(0, height * 0.82, width2, height * 0.18);
        context.fillStyle = '#E9D9B8';
        context.fillRect(0, 0, width2, height * 0.07);
        context.fillStyle = '#C9A23A';
        context.fillRect(0, height * 0.07, width2, 4);
        context.fillRect(0, height * 0.82 - 4, width2, 4);
        const count2 = panels.length;
        const gap    = width2 * 0.025;
        const pw     = (width2 - gap * (count2 + 1)) / count2;
        const py     = height * 0.11;
        const ph     = height * 0.69;
        panels.forEach((draw, i) =>
        {
            const x = gap + i * (pw + gap);
            context.fillStyle = '#D9A441';
            context.fillRect(x, py, pw, ph);
            context.strokeStyle = '#1E1612';
            context.lineWidth = 4;
            context.strokeRect(x + 5, py + 5, pw - 10, ph - 10);
            // (each figure with a dark edge on its lower side, so it reads from the camera)
            context.save();
            context.beginPath();
            context.rect(x + 7, py + 7, pw - 14, ph - 14);
            context.clip();
            context.shadowColor = '#1E1612';
            context.shadowOffsetX = 4;
            context.shadowOffsetY = 4;
            draw({ context, x, y: py, width: pw, height: ph });
            context.restore();
        });

        // chips and scuffs in the plaster
        for (let i = 0; i < FRESCO_STEP_COUNT; i++)
        {
            const sine   = Math.sin(i * 12.9898) * 43758.5453;
            const second = Math.sin(i * 78.233) * 43758.5453;
            context.fillStyle = i % 2 ? 'rgba(255,240,220,.12)' : 'rgba(0,0,0,.12)';
            context.fillRect((sine - Math.floor(sine)) * width2, (second - Math.floor(second)) * height, 3, 2);
        }
    });
}

const rikishi: Panel = ({ context, x, y, width: width2, height }) =>
{
    const cx     = x + width2 / 2;
    const cy     = y + height * 0.5;
    const radius = height * 0.25;
    const SKIN   = '#E8B48A';
    context.fillStyle = SKIN;
    context.beginPath();
    context.ellipse(cx, cy, radius * 1.05, radius, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(cx, cy - radius * 1.05, radius * 0.42, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1E1612';
    context.beginPath();
    context.ellipse(cx, cy - radius * 1.5, radius * 0.16, radius * 0.1, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(cx - radius * 0.15, cy - radius * 1.1, radius * 0.08, radius * 0.05);
    context.fillRect(cx + radius * 0.07, cy - radius * 1.1, radius * 0.08, radius * 0.05);
    context.fillStyle = '#2B3A67';
    drawRound();

    function drawRound()
    {
        context.fillRect(cx - radius, cy + radius * 0.35, radius * 2, radius * 0.32);
        context.strokeStyle = SKIN;
        context.lineCap = 'round';
        context.lineWidth = radius * 0.36;

        for (const scale2 of [-1, 1])
        {
            context.beginPath();
            context.moveTo(cx + scale2 * radius * 0.7, cy + radius * 0.7);
            context.lineTo(cx + scale2 * radius * 1.4, cy + radius * 0.95);
            context.lineTo(cx + scale2 * radius * 1.5, cy + radius * 1.35);
            context.stroke();
            context.beginPath();
            context.moveTo(cx + scale2 * radius * 0.9, cy - radius * 0.4);
            context.lineTo(cx + scale2 * radius * 1.45, cy + radius * 0.25);
            context.stroke();
        }
    }
};

const puffer: Panel = ({ context, x, y, width: width2, height }) =>
{
    const cx     = x + width2 * 0.48;
    const cy     = y + height * 0.52;
    const radius = height * 0.3;
    const SKIN   = '#F2D27A';
    context.fillStyle = SKIN;

    drawBeginPath3();

    context.fill();
    context.fillStyle = '#1E1612';
    context.fillRect(cx - radius * 0.75, cy - radius * 0.35, radius * 0.6, radius * 0.22);
    context.fillRect(cx - radius * 0.2, cy - radius * 0.32, radius * 0.1, radius * 0.06);
    context.strokeStyle = '#1E1612';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx - radius * 0.55, cy + radius * 0.15, radius * 0.18, 0.2, 2.6);
    context.stroke();
    context.fillStyle = '#C9A23A';
    context.beginPath();
    context.arc(cx - radius * 0.3, cy + radius * 0.62, radius * 0.12, 0, Math.PI * 2);
    context.fill();

    function drawBeginPath3()
    {
        for (let i = 0; i < PUFFER_STEP_COUNT; i++)
        {
            const angle = (i / 18) * Math.PI * 2;
            context.beginPath();
            context.moveTo(cx + Math.cos(angle) * radius * 0.9, cy + Math.sin(angle) * radius * 0.9);
            context.lineTo(cx + Math.cos(angle + 0.12) * radius * 1.3, cy + Math.sin(angle + 0.12) * radius * 1.3);
            context.lineTo(cx + Math.cos(angle + 0.3) * radius * 0.9, cy + Math.sin(angle + 0.3) * radius * 0.9);
            context.fill();
        }

        context.beginPath();
        context.arc(cx, cy, radius, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#F4ECD8';
        context.beginPath();
        context.ellipse(cx, cy + radius * 0.35, radius * 0.75, radius * 0.5, 0, 0, Math.PI);
        context.fill();
        context.fillStyle = SKIN;
        context.beginPath();
        context.moveTo(cx + radius * 0.95, cy);
        context.lineTo(cx + radius * 1.55, cy - radius * 0.45);
        context.lineTo(cx + radius * 1.55, cy + radius * 0.45);
    }
};

const steaming: Panel = ({ context, x, y, width: width2, height }) =>
{
    const cx     = x + width2 / 2;
    const cy     = y + height * 0.62;
    const radius = height * 0.3;
    context.strokeStyle = 'rgba(80,60,50,.55)';
    context.lineWidth = 5;
    context.lineCap = 'round';

    drawBeginPath2();

    context.quadraticCurveTo(cx, cy + radius * 1.2, cx + radius * 1.2, cy - radius * 0.3);
    context.fill();
    context.fillStyle = '#6FAF4F';
    context.fillRect(cx - radius * 0.5, cy - radius * 0.42, radius * 0.3, radius * 0.14);
    context.fillStyle = '#F4F1EA';
    context.fillRect(cx + radius * 0.15, cy - radius * 0.45, radius * 0.25, radius * 0.2);
    context.fillStyle = '#1E1612';
    context.font = `800 ${Math.round(height * 0.16)}px ${MINCHO}`;
    context.textAlign = 'center';
    context.fillText('ちゃんこ', cx, y + height * 0.95);

    function drawBeginPath2()
    {
        for (const dx of [-0.4, 0, 0.4])
        {
            context.beginPath();
            context.moveTo(cx + dx * radius, cy - radius * 0.55);
            context.bezierCurveTo(cx + dx * radius - 14, cy - radius * 0.9, cx + dx * radius + 14, cy - radius * 1.1, cx + dx * radius, cy - radius * 1.5);
            context.stroke();
        }

        context.fillStyle = '#C98A3E';
        context.beginPath();
        context.ellipse(cx, cy - radius * 0.3, radius * 1.15, radius * 0.28, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#A8322D';
        context.beginPath();
        context.moveTo(cx - radius * 1.2, cy - radius * 0.3);
    }
};

const TOP_PX = 256;
const PLANK  = 0.13;

function woodTop({ width: width2, distance2, alongZ }: { width: number; distance2: number; alongZ: boolean })
{
    return canvasTex(Math.round(TOP_PX * width2), Math.round(TOP_PX * distance2), (context, cw, ch) =>
    {
    // (drawn as if along x; turned for a counter along z)
        const loser  = alongZ ? ch : cw;
        const start  = alongZ ? cw : ch;
        const count2 = Math.ceil(start / (PLANK * TOP_PX));
        const pw     = start / count2;
        const plank  = ({ x, y, len, wid }: { x: number; y: number; len: number; wid: number }) => alongZ ? context.fillRect(y, x, wid, len) : context.fillRect(x, y, len, wid);
        const tones  = ['#E2CDA6', '#DCC59C', '#E6D2AE', '#D8C096'];

        for (let i = 0; i < count2; i++)
        {
            context.fillStyle = tones[i % tones.length];
            plank({ x: 0, y: i * pw, len: loser, wid: pw });

            // fine grain: long faint streaks along the plank
            for (let index2 = 0; index2 < WOOD_TOP_STEP_COUNT; index2++)
            {
                const sine = Math.sin((i * 9 + index2) * 12.9898) * 43758.5453;
                const item = sine - Math.floor(sine);
                context.fillStyle = index2 % 3 ? 'rgba(150,110,60,.10)' : 'rgba(255,245,225,.18)';
                plank({ x: 0, y: i * pw + 3 + item * (pw - 6), len: loser, wid: 1.5 });
            }

            // the seam between planks
            context.fillStyle = 'rgba(90,60,30,.45)';
            plank({ x: 0, y: i * pw, len: loser, wid: 1.5 });
        }
    });
}

later(() =>
{
    const { x0, x1, z0, z1, d, top: TOP } = BAR;
    const group                           = add(cellar, new Group());
    addPainted();

    drawBar();

    // a short indigo curtain in the doorway from the hearth room, a white crest on its middle strip, like the landing's
    const time = DOORS.find(object => object.a === 'kitchen' && object.b === 'arena')!;
    const span = time.z1 - time.z0 + 0.6;
    const cz   = (time.z0 + time.z1) / 2;
    const cx   = (time.x0 + time.x1) / 2 - 0.06;

    for (let i = -1; i <= 1; i++)
    {
        box({ parent: group, color: 0x2B3A67, x: cx, y: CY + FRAME_H - 0.35, z: cz + i * span / 3, sx: 0.02, sy: 0.5, sz: span / 3 - 0.04, cast: false }).receiveShadow = false;
    }

    box({ parent: group, color: 0xF4F1EA, x: cx - 0.02, y: CY + FRAME_H - 0.32, z: cz, sx: 0.01, sy: 0.16, sz: 0.16, cast: false });

    function addPainted()
    {
        const plaster = mat(0xD9C3A0);
        const rim     = mat(0xC9A97A);
        const painted = (panels: Panel[], len: number) => new MeshLambertMaterial({ map: fresco(Math.round(330 * len), 300, panels).tex });

        const counter = ({ ax0, ax1, az0, az1, sides }: { ax0: number; ax1: number; az0: number; az1: number; sides: Material[] }) =>
        {
            const width2 = ax1 - ax0;
            const dd     = az1 - az0;
            const cx     = (ax0 + ax1) / 2;
            const cz     = (az0 + az1) / 2;
            const body   = add(group, new Mesh(new BoxGeometry(width2, TOP - 0.06, dd), [sides[0], sides[1], plaster, plaster, sides[2], sides[3]]));
            body.position.set(cx, CY + (TOP - 0.06) / 2, cz);
            body.castShadow = true;
            body.receiveShadow = true;
            // (its top a little bigger all round)
            const tw   = width2 + 0.08;
            const td   = dd + 0.08;
            const slab = add(group, new Mesh(new BoxGeometry(tw, 0.07, td), [rim, rim, new MeshLambertMaterial({ map: woodTop({ width: tw, distance2: td, alongZ: dd > width2 }).tex }), rim, rim, rim]));
            slab.position.set(cx, CY + TOP - 0.03, cz);
            slab.castShadow = true;
            slab.receiveShadow = true;
            box({ parent: group, color: 0x1E1612, x: cx, y: CY + 0.04, z: cz, sx: width2 + 0.04, sy: 0.08, sz: dd + 0.04 });
        };

        const front: Panel[] = [rikishi, puffer, steaming];

        const west = FLAP.z0 - z0 - d;
        counter({ ax0: x0, ax1: x1, az0: z0, az1: z0 + d, sides: [plaster, painted([steaming], d), painted(front, x1 - x0), painted(front, x1 - x0)] });
        counter({ ax0: x0, ax1: x0 + d, az0: z0 + d, az1: FLAP.z0, sides: [painted([puffer, rikishi, steaming], west), painted([steaming, puffer, rikishi], west), plaster, plaster] });

        {
            const loser  = z1 - FLAP.z0;
            const height = TOP - 0.1;

            const addLid = () =>
            {
                const lid = add(group, new Group());
                lid.position.set(x0 + d / 2, CY + TOP - 0.065, FLAP.z0);
                const tw   = d + 0.08;
                const slab = add(lid, new Mesh(new BoxGeometry(tw, 0.07, loser - 0.02), [rim, rim, new MeshLambertMaterial({ map: woodTop({ width: tw, distance2: loser, alongZ: true }).tex }), rim, rim, rim]));
                slab.position.set(0, 0.035, loser / 2 + 0.01);
                slab.castShadow = true;

                // (two iron straps over its hinge, and a ring to lift it by at its far end)
                for (const scale2 of [-1, 1])
                {
                    box({ parent: lid, color: 0x2E2E33, x: scale2 * d * 0.3, y: 0.072, z: 0.09, sx: 0.05, sy: 0.01, sz: 0.16, cast: false });
                }

                add(lid, mesh({ geo: new TorusGeometry(0.045, 0.01, 4, 12), material: 0x2E2E33, x: 0, y: 0.075, z: loser - 0.12 })).rotation.x = Math.PI / 2;
                flap.lid = lid;
                const door = add(group, new Group());
                door.position.set(x0 + 0.025, CY, z1 - 0.03);
                const face  = new MeshLambertMaterial({ map: fresco(Math.round(330 * loser), 300, [steaming]).tex });
                const panel = add(door, new Mesh(new BoxGeometry(0.04, height, loser - 0.06), [plaster, face, plaster, plaster, plaster, plaster]));
                panel.position.set(0, height / 2 + 0.02, -(loser - 0.06) / 2);
                panel.castShadow = true;

                // (its iron hinges, at the wall end)
                for (const y of [0.18, height - 0.15])
                {
                    box({ parent: door, color: 0x2E2E33, x: 0, y, z: -0.04, sx: 0.05, sy: 0.05, sz: 0.08, cast: false });
                }

                flap.door = door;
                moving.push(lid, door);
            };

            addLid();
        }

        // boards on the floor inside, out to the walls
        const fz0 = z0 + d + 0.02;
        const fz1 = ARENA.z1 + 0.06;

        { let i = 0;

            for (let  x = x0 + d + 0.02; x < ARENA.x1 + 0.2; x += 0.24, i++)
            {
            // (thin, and under the drop-off's marker on them: ringKitchen.ts lays it at 0.012)
                box({ parent: group, color: i % 2 ? 0x7A5638 : 0x6E4C30, x: Math.min(x + 0.11, ARENA.x1 + 0.09), y: CY + 0.004, z: (fz0 + fz1) / 2, sx: 0.22, sy: 0.004, sz: fz1 - fz0, cast: false }).receiveShadow = true;
            }
        }
    }

    function drawBar()
    {
        const POLE   = 2.7;
        const SEG    = POLE / 3;
        const vector = [compute(x0 + 0.08, 0, z0 + 0.08), compute(x1 - 0.14, 0, z0 + 0.08), compute(x1 - 0.14, 0, z1 - 0.12), compute(x0 + 0.08, 0, z1 - 0.12)];
        const group2 = add(group, barFrame);

        addLit();

        const bar = add(group2, mesh({ geo: G.cyl, material: 0x7E9446, x: (x0 + x1) / 2, y: CY + POLE - 0.04, z: z0 + 0.08 }));
        bar.scale.set(0.05, x1 - x0 - 0.1, 0.05);
        bar.rotation.z = Math.PI / 2;
        // its name board, standing on the crossbar, facing the room
        const name = canvasTex(256, 96, (context, width2, height2) =>
        {
            context.fillStyle = '#9E2F22';
            context.fillRect(0, 0, width2, height2);
            context.fillStyle = 'rgba(80,50,20,.15)';

            for (let i = 0; i < NAME_STEP_COUNT; i++)
            {
                context.fillRect(0, (i + 0.5) * height2 / 6, width2, 2);
            }

            context.fillStyle = '#F7EFE0';
            context.font = `800 ${Math.round(height2 * 0.55)}px ${MINCHO}`;
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.fillText('ちゃんこ', width2 / 2, height2 / 2 + 2);
        });
        const edge = mat(WOOD_DARK);
        add(group2, new Mesh(new BoxGeometry(1.1, 0.41, 0.04), [edge, edge, edge, edge, new MeshBasicMaterial({ map: name.tex }), edge])).position.set((x0 + x1) / 2, CY + POLE + 0.2, z0 + 0.1);

        function addLit()
        {
            for (const point of vector)
            {
                for (let index2 = 0; index2 < CELLAR_SCALE_COUNT_2; index2++)
                {
                    add(group2, mesh({ geo: G.cyl, material: index2 % 2 ? 0x8FA552 : 0x7E9446, x: point.x, y: CY + (index2 + 0.5) * SEG, z: point.z, cast: true })).scale.set(0.06, SEG, 0.06);
                    add(group2, mesh({ geo: G.cyl, material: 0x5E6E30, x: point.x, y: CY + (index2 + 1) * SEG, z: point.z })).scale.set(0.072, 0.04, 0.072);
                }
            }

            // the lanterns strung between them round the back three sides, red and paper by turns, and a crossbar along the back
            const tops                                           = vector.map(vector2 => compute(vector2.x, CY + POLE - 0.1, vector2.z));
            const lit: Record<'red' | 'paper', BufferGeometry[]> = { red: [], paper: [] };

            for (const [i, j] of [[3, 0], [0, 1], [1, 2]])
            {
                const along = sag({ vector: tops[i], second: tops[j], drop: 0.3, count: 10 });
                add(group2, mesh({ geo: new TubeGeometry(new CatmullRomCurve3(along), 20, 0.012, 4), material: 0x1A1614 }));

                for (let index3 = 2; index3 < CELLAR_INDEX_LIMIT; index3 += 2)
                {
                    const vector2 = along[index3];
                    const ball    = copyGeo(G.sphere);
                    ball.scale(0.14, 0.18, 0.14);
                    ball.translate(vector2.x, vector2.y - 0.22, vector2.z);
                    lit[(index3 / 2 + i) % 2 ? 'red' : 'paper'].push(ball);

                    for (const scale3 of [-1, 1])
                    {
                        add(group2, mesh({ geo: G.cyl, material: 0x1B2430, x: vector2.x, y: vector2.y - 0.22 + scale3 * 0.175, z: vector2.z })).scale.set(0.07, 0.03, 0.07);
                    }
                }
            }

            add(group2, new Mesh(mergeGeometries(lit.red), LANTERN_RED));
            add(group2, new Mesh(mergeGeometries(lit.paper), LANTERN_PAPER));
            lit.red.concat(lit.paper).forEach(second => second.dispose());
        }
    }
});

export const BAR_BOXES: [number, number, number, number][] = (() =>
{
    const { x0, x1, z0, d } = BAR;
    const winner            = 0.22;

    return [
        [(x0 + x1) / 2, z0 + d / 2, (x1 - x0) / 2 + winner, d / 2 + winner],
        [x0 + d / 2, (z0 + FLAP.z0) / 2, d / 2 + winner, (FLAP.z0 - z0) / 2 + winner],
    ];
})();
export const FLAP_BOX: [number, number, number, number] = [BAR.x0 + BAR.d / 2, (FLAP.z0 + FLAP.z1) / 2, BAR.d / 2 + 0.22, (FLAP.z1 - FLAP.z0) / 2];
export const barFrame                                   = apart(() => new Group(), dice(0xBA4F));
export const moving: Object3D[]                         = [];
const flap                                              = { k: 0, lid: null as Object3D | null, door: null as Object3D | null };
export const FLAP_REACH                                 = { out: 1.6, in: 0.8, along: 0.8 };
const atFlap                                            = (point: XZ) => point.x > FLAP_BOX[0] - BAR.d / 2 - FLAP_REACH.out && point.x < FLAP_BOX[0] + BAR.d / 2 + FLAP_REACH.in
  && point.z > FLAP.z0 - FLAP_REACH.along && point.z < FLAP.z1 + 0.3;

export function updBarFlap(dt: number, point: XZ | null)
{
    flap.k = point && atFlap(point) ? Math.min(1, flap.k + dt / 0.3) : Math.max(0, flap.k - dt / 0.45);
    const entry = flap.k * flap.k * (3 - 2 * flap.k);

    if (flap.lid)
    {
        flap.lid.rotation.x = -entry * 1.75;
    }

    if (flap.door)
    {
        flap.door.rotation.y = entry * Math.PI / 2;
    }
}

export const flapOpen = () => flap.k > FLAP_OPEN_FLAP_K_THRESHOLD;
export const flapK    = () => flap.k;
export const KOMO     = { x: ARENA.x1 - 0.35, z: -3.75 };
export const lineRamp = { at: { x: ARENA.x1 - 0.4, z0: BAR.z0 - 2.25, foot: BAR.z0 - 1.75, z1: BAR.z0 + 0.15 }, up: false };
later(() =>
{
    // two wraps, each with its crest on the side facing the arena and the one facing the camera
    const wrap = (i: number) => canvasTex(256, 128, (context, width2, height) =>
    {
        context.fillStyle = '#D2B878';
        context.fillRect(0, 0, width2, height);

        for (let index2 = 0; index2 < WRAP_STEP_COUNT; index2++)
        {
            const x = Math.sin((index2 + i * 90) * 12.9898) * 43758.5453;
            context.fillStyle = index2 % 3 ? 'rgba(130,95,40,.35)' : 'rgba(255,240,190,.4)';
            context.fillRect((x - Math.floor(x)) * width2, 0, 1.4, height);
        }

        context.fillStyle = '#1A1614';
        context.fillRect(0, 16, width2, 5);
        context.fillRect(0, height - 21, width2, 5);
        context.font = `800 36px ${MINCHO}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';

        // (round the barrel from the south: west is three quarters of the way, and the south's at both edges)
        for (const x of [0, 0.75, 1])
        {
            context.fillStyle = i ? '#B8352A' : '#1E2C55';
            context.beginPath();
            context.arc(width2 * x, height / 2, 30, 0, Math.PI * 2);
            context.fill();
            context.fillStyle = '#F7EFE0';
            context.fillText(i ? '酒' : '鰒', width2 * x, height / 2 + 2);
        }
    });
    const geos: BufferGeometry[][] = [[], []];
    let count2                     = 0;

    for (const [row, y] of [[4, 0.3], [3, 0.9], [2, 1.5]])
    {
        for (let index2 = 0; index2 < row; index2++)
        {
            const second = new CylinderGeometry(0.3, 0.3, 0.6, 14);
            second.translate(KOMO.x, CY + y, KOMO.z + (index2 - (row - 1) / 2) * 0.62);
            geos[count2++ % 2].push(second);
        }
    }

    geos.forEach((gs, i) =>
    {
        add(cellar, mesh({ geo: mergeGeometries(gs), material: new MeshLambertMaterial({ map: wrap(i).tex }), x: 0, y: 0, z: 0, cast: true }));
        gs.forEach(geometry2 => geometry2.dispose());
    });
});
