import { BoxGeometry, DoubleSide, ExtrudeGeometry, Group, MeshLambertMaterial, PlaneGeometry, Shape, Vector2, type Object3D } from 'three';
import { glowMats } from './hall';
import { Build, detail, K, quietly, rbox, tube } from './kit';
import { farmIcon, type FarmIcon } from './propsFarm';
import { SHED_YARD, shedYard } from './layout';
import { pointAt } from './pointers';
import { bake, canvasTex, FONT, G, mat, mesh, scene, type Part } from './render';
import { seasonal } from './season';
import { planks } from './world';

const STRAW_STEP_COUNT   = 6;
const STRAW_STEP_COUNT_2 = 9;
const NOREN_STEP_COUNT   = 3;
const SHED_HEAD_COUNT    = 6;
const SHED_SHOOTS_COUNT  = 5;
const SHED_SLATS_COUNT   = 3;

export const SHED_AT = { x: -13.6, z: 7.25 };

const SHED = { x0: -16.45, x1: -14.95, z0: 5.85, z1: 7.5, h: 1.2 };

const DECK = { x0: SHED.x0 - 0.15, z1: 8.85 };
const Y0   = SHED_YARD.y;

const XC  = (DECK.x0 + SHED_YARD.x1) / 2;
const  ZC = (SHED_YARD.z0 + DECK.z1) / 2;
// Everything here, hidden until the shed opens.
export const shed = new Group();
shed.position.set(XC, 0, ZC);
shed.visible = false;
scene.add(shed);

const lx  = (x: number) => x - XC;
const  lz = (z: number) => z - ZC;

const PLASTER = 0xEDE2CB;
const  TIMBER = 0x5B3A26;
const  THATCH = 0xB8894A;
const  SOIL   = 0x4A3322;

const [lo, hi] = quietly(() => [new Group(), new Group()]);
shed.add(lo, hi);
detail(lo, hi);
// The rounded boxes, baked into one mesh at the end (they're painted, so all one material).
const rounded = new Build();

const round = (parts: Part[], color2: number, radius = 0.03) => quietly(() =>
{
    for (const part of parts)
    {
        rounded.add({ geo: rbox({ width: part.scale![0], height: part.scale![1], depth: part.scale![2], radius }), color: color2, x: part.at[0], y: part.at[1], z: part.at[2], rot: part.rot });
    }
});

const roundBake = (parts: Part[], radius: number) => quietly(() => bake(parts.map(part => ({ ...part, geo: rbox({ width: part.scale![0], height: part.scale![1], depth: part.scale![2], radius }), scale: undefined }))));

// ---------- the deck ----------
{
    const width     = SHED_YARD.x1 - DECK.x0;
    const  distance = DECK.z1 - SHED_YARD.z0;
    const side      = mat(0x8E6440);
    const  top      = new MeshLambertMaterial({ map: planks({ first: '#B98A5C', second: '#AD7F52', rx: 3, ry: 2 }) });
    const faces     = [side, side, top, side, side, side];
    lo.add(mesh({ geo: new BoxGeometry(width, Y0, distance), material: faces, x: 0, y: Y0 / 2, z: 0, cast: true }));
    // a rim of darker beams along the long sides, standing just proud of the boards
    const rim: Part[] = [-1, 1].map(scale2 => ({ geo: G.box, at: [0, Y0 + 0.01, scale2 * (distance / 2 - 0.06)], scale: [width, 0.04, 0.12] }));
    lo.add(mesh({ geo: bake(rim), material: 0x7A5434, x: 0, y: 0, z: 0, cast: true }));
    quietly(() => hi.add(mesh({ geo: rbox({ width, height: Y0, depth: distance, radius: 0.03 }), material: faces, x: 0, y: Y0 / 2, z: 0, cast: true })));
    round(rim, 0x7A5434, 0.015);
}

// ---------- the storehouse ----------
{
    const { x0, x1, z0, z1, h } = SHED;
    const  sw                   = x1 - x0;
    const  sd                   = z1 - z0;
    const cx                    = lx((x0 + x1) / 2);
    const  cz                   = lz((z0 + z1) / 2);
    const  X0                   = lx(x0);
    const  X1                   = lx(x1);
    const  Z0                   = lz(z0);
    const  Z1                   = lz(z1);
    // plaster walls on three sides, open to the east
    const walls: Part[] = [
        { geo: G.box, at: [X0 + 0.05, Y0 + h / 2, cz], scale: [0.1, h, sd] },
        { geo: G.box, at: [cx, Y0 + h / 2, Z0 + 0.05], scale: [sw, h, 0.1] },
        { geo: G.box, at: [cx, Y0 + h / 2, Z1 - 0.05], scale: [sw, h, 0.1] },
    ];
    lo.add(mesh({ geo: bake(walls), material: PLASTER, x: 0, y: 0, z: 0, cast: true }));
    round(walls, PLASTER, 0.025);
    // the timber frame: corner posts, a beam round the top, a rail half-way up the end walls, and sills
    const frame: Part[] = [];

    for (const x of [X0 + 0.05, X1 - 0.05])
    {
        for (const z of [Z0 + 0.05, Z1 - 0.05])
        {
            frame.push({ geo: G.box, at: [x, Y0 + h / 2, z], scale: [0.14, h, 0.14] });
        }
    }

    for (const z of [Z0 + 0.05, Z1 - 0.05])
    {
        frame.push({ geo: G.box, at: [cx, Y0 + h - 0.06, z], scale: [sw + 0.04, 0.14, 0.14] });
        frame.push({ geo: G.box, at: [cx, Y0 + 0.5, z], scale: [sw, 0.08, 0.13] });
        frame.push({ geo: G.box, at: [cx, Y0 + 0.06, z], scale: [sw + 0.04, 0.12, 0.14] });
    }

    for (const x of [X0 + 0.05, X1 - 0.05])
    {
        frame.push({ geo: G.box, at: [x, Y0 + h - 0.06, cz], scale: [0.14, 0.14, sd + 0.04] });
    }

    frame.push({ geo: G.box, at: [X0 + 0.05, Y0 + 0.06, cz], scale: [0.14, 0.12, sd + 0.04] });
    lo.add(mesh({ geo: bake(frame), material: TIMBER, x: 0, y: 0, z: 0, cast: true }));
    round(frame, TIMBER, 0.03);

    // a thatched roof, its ridge running north to south, with snow on its upper half in winter
    const rise           = 0.6;
    const  hd            = sw / 2;
    const  angle         = Math.atan2(rise, hd);
    const  distance2     = Math.hypot(hd, rise) + 0.14;
    const  top           = Y0 + h + rise;
    const thatch: Part[] = [];
    const  snow: Part[]  = [];

    for (const scale2 of [-1, 1])
    {

        const dx  = scale2 * Math.cos(angle);
        const  dy = -Math.sin(angle);
        const  nx = scale2 * Math.sin(angle);
        const  ny = Math.cos(angle);
        thatch.push({ geo: G.box, at: [cx + dx * distance2 / 2 + nx * 0.08, top + dy * distance2 / 2 + ny * 0.08, cz], rot: [0, 0, -scale2 * angle], scale: [distance2, 0.16, sd + 0.5] });
        snow.push({ geo: G.box, at: [cx + dx * distance2 * 0.27 + nx * 0.17, top + dy * distance2 * 0.27 + ny * 0.17, cz], rot: [0, 0, -scale2 * angle], scale: [distance2 * 0.54, 0.03, sd + 0.52] });
    }

    // layers of straw running along the ridge
    const straw = canvasTex(128, 128, (context, width2, hh) =>
    {
        context.fillStyle = '#B8894A';
        context.fillRect(0, 0, width2, hh);

        for (let i = 0; i < STRAW_STEP_COUNT; i++)
        {
            const x = i * width2 / 6;
            context.fillStyle = '#9E7239';
            context.fillRect(x, 0, 4, hh);
            context.fillStyle = 'rgba(214,170,98,.55)';
            context.fillRect(x + 6, 0, 5, hh);
            context.strokeStyle = 'rgba(120,84,40,.45)';
            context.lineWidth = 2;

            for (let index = 0; index < STRAW_STEP_COUNT_2; index++)
            {
                const y = (index * 37 + i * 19) % hh;
                context.beginPath();
                context.moveTo(x + 4, y);
                context.lineTo(x + width2 / 6 - 2, y + 6);
                context.stroke();
            }
        }
    });
    const roof  = mesh({ geo: bake(thatch), material: new MeshLambertMaterial({ map: straw.tex }), x: 0, y: 0, z: 0, cast: true });
    const snowy = mesh({ geo: bake(snow), material: seasonal([0xFFFFFF, THATCH, THATCH, THATCH]) });
    lo.add(roof, snowy);
    quietly(() => hi.add(mesh({ geo: roundBake(thatch, 0.05), material: roof.material, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: roundBake(snow, 0.015), material: snowy.material })));
    const ridge = mesh({ geo: G.box, material: TIMBER, x: cx, y: top + 0.2, z: cz, cast: true });
    ridge.scale.set(0.2, 0.12, sd + 0.62);
    lo.add(ridge);
    quietly(() => rounded.add({ geo: rbox({ width: 0.2, height: 0.12, depth: sd + 0.62, radius: 0.05 }), color: TIMBER, x: cx, y: top + 0.2, z: cz }));
    // plaster gables closing the roof at either end
    const gable = new ExtrudeGeometry(new Shape([new Vector2(-hd, 0), new Vector2(hd, 0), new Vector2(0, rise)]), { depth: 0.1, bevelEnabled: false });

    for (const z of [Z0, Z1 - 0.1])
    {
        shed.add(mesh({ geo: gable, material: PLASTER, x: cx, y: Y0 + h, z, cast: true }));
    }

    // inside: a shelf of clay pots along the back wall, and a crate
    const shelf = mesh({ geo: G.box, material: 0x8A6240, x: X0 + 0.25, y: Y0 + 0.72, z: cz, cast: true });
    shelf.scale.set(0.26, 0.05, sd - 0.3);
    lo.add(shelf);
    round([{ geo: G.box, at: [X0 + 0.25, Y0 + 0.72, cz], scale: [0.26, 0.05, sd - 0.3] }], 0x8A6240, 0.02);
    const pots: Part[] = [-0.5, -0.2, 0.12, 0.42].map((dz, i) => ({
        geo: G.cyl, at: [X0 + 0.25, Y0 + 0.82 + (i % 2) * 0.02, cz + dz], scale: [0.08 + (i % 2) * 0.02, 0.17 + (i % 2) * 0.04, 0.08 + (i % 2) * 0.02],
    }));
    shed.add(mesh({ geo: bake(pots), material: 0xB5623B, x: 0, y: 0, z: 0, cast: true }));
    const crate = mesh({ geo: G.box, material: 0xA27A4E, x: X0 + 0.4, y: Y0 + 0.17, z: Z0 + 0.38, cast: true });
    crate.scale.set(0.38, 0.34, 0.42);
    lo.add(crate);
    quietly(() =>
    {
        rounded.add({ geo: rbox({ width: 0.38, height: 0.34, depth: 0.42, radius: 0.03 }), color: 0xA27A4E, x: X0 + 0.4, y: Y0 + 0.17, z: Z0 + 0.38 });

        // its slats' bands round it
        for (const dy of [-0.1, 0.1])
        {
            rounded.add({ geo: rbox({ width: 0.4, height: 0.05, depth: 0.44, radius: 0.015 }), color: 0x8A6240, x: X0 + 0.4, y: Y0 + 0.17 + dy, z: Z0 + 0.38 });
        }
    });

    // a green noren over the doorway, split in three, with the sprig across it
    const noren = canvasTex(256, 96, (context, width2, hh) =>
    {
        context.clearRect(0, 0, width2, hh);
        context.fillStyle = '#2F6B3E';

        for (let i = 0; i < NOREN_STEP_COUNT; i++)
        {
            context.fillRect(i * width2 / 3 + 3, 0, width2 / 3 - 6, hh);
        }

        context.fillRect(0, 0, width2, 14);
        context.fillStyle = '#F4EBD6';
        context.beginPath();
        context.arc(width2 / 2, hh / 2 + 6, 30, 0, Math.PI * 2);
        context.fill();
        farmIcon({ context, kind: 'sprig', x: width2 / 2, y: hh / 2 + 6, scale: 46 });
    });
    const cloth   = new MeshLambertMaterial({ map: noren.tex, transparent: true, alphaTest: 0.5, side: DoubleSide });
    const nh      = 0.52;
    const curtain = mesh({ geo: new PlaneGeometry(sd - 0.3, nh), material: cloth, x: X1 + 0.03, y: Y0 + h - 0.14 - nh / 2, z: cz });
    curtain.rotation.y = Math.PI / 2;
    shed.add(curtain);

    // a sign on the south end of the ridge, leaning back to face the camera
    const sign = canvasTex(256, 96, (context, width2, hh) =>
    {
        context.fillStyle = '#EAD3A6';
        context.fillRect(0, 0, width2, hh);
        context.strokeStyle = '#5B3424';
        context.lineWidth = 8;
        context.strokeRect(4, 4, width2 - 8, hh - 8);
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        farmIcon({ context, kind: 'sprig', x: 46, y: hh / 2 + 2, scale: 58 });
        context.fillStyle = '#4A2A1A';
        context.font = `800 40px ${FONT}`;
        context.fillText('Fertilizer', 150, hh / 2 + 4);
    });
    const wood  = mat(0x6B4A35);
    const board = mesh({ geo: new BoxGeometry(1.1, 0.41, 0.05), material: [wood, wood, wood, wood, new MeshLambertMaterial({ map: sign.tex }), wood], x: cx, y: top + 0.42, z: Z1 - 0.15 });
    board.rotation.x = -0.45;
    lo.add(board);

    for (const scale3 of [-1, 1])
    {
        const post = mesh({ geo: G.box, material: TIMBER, x: cx + scale3 * 0.4, y: top + 0.2, z: Z1 - 0.1 });
        post.scale.set(0.06, 0.34, 0.06);
        lo.add(post);
    }

    quietly(() =>
    {
        const second = mesh({ geo: rbox({ width: 1.1, height: 0.41, depth: 0.05, radius: 0.02 }), material: board.material, x: cx, y: top + 0.42, z: Z1 - 0.15 });
        second.rotation.x = -0.45;
        hi.add(second);

        for (const scale4 of [-1, 1])
        {
            rounded.add({ geo: tube({ top: 0.03, bottom: 0.035, height: 0.34, sides: 8 }), color: TIMBER, x: cx + scale4 * 0.4, y: top + 0.2, z: Z1 - 0.1 });
        }
    });

    // a red paper lantern hung from the south-east corner of the eaves, which glows at dusk like the restaurant's
    const paper = new MeshLambertMaterial({ color: 0xE0392B, emissive: 0xB0250F, emissiveIntensity: 0.12 });
    glowMats.push(paper);
    const lX      = X1 + 0.16;
    const  lY     = Y0 + h - 0.3;
    const  lZ     = Z1 - 0.12;
    const lantern = mesh({ geo: G.sphere, material: paper, x: lX, y: lY, z: lZ, cast: true });
    lantern.scale.set(0.12, 0.16, 0.12);
    shed.add(lantern);
    const caps: Part[] = [-1, 1].map(distance3 => ({ geo: G.cyl, at: [lX, lY + distance3 * 0.15, lZ], scale: [0.065, 0.03, 0.065] }));
    caps.push({ geo: G.cyl, at: [lX, lY + 0.27, lZ], scale: [0.008, 0.2, 0.008] });
    shed.add(mesh({ geo: bake(caps), material: 0x1B2430 }));

    // a rake leaning on the south wall
    const rake = new Group();
    rake.position.set(lx(-16.0), Y0, Z1 + 0.1);
    rake.rotation.x = -0.16;
    shed.add(rake);
    const handle = mesh({ geo: G.cyl, material: 0x9A7A4E, x: 0, y: 0.62, z: 0, cast: true });
    handle.scale.set(0.022, 1.24, 0.022);
    rake.add(handle);
    const head: Part[] = [{ geo: G.box, at: [0, 1.24, 0], scale: [0.34, 0.04, 0.04] }];

    for (let i = 0; i < SHED_HEAD_COUNT; i++)
    {
        head.push({ geo: G.box, at: [-0.15 + i * 0.06, 1.24, 0.04], scale: [0.015, 0.015, 0.08] });
    }

    rake.add(mesh({ geo: bake(head), material: 0x6E7378, x: 0, y: 0, z: 0, cast: true }));
}

// ---------- around it ----------
{
    // seedlings in planters along the deck's south edge
    const boxes: Part[]   = [];
    const  soil: Part[]   = [];
    const  shoots: Part[] = [];

    for (const x of [-13.55, -12.35])
    {
        boxes.push({ geo: G.box, at: [lx(x), Y0 + 0.12, lz(8.68)], scale: [0.62, 0.24, 0.28] });
        soil.push({ geo: G.box, at: [lx(x), Y0 + 0.235, lz(8.68)], scale: [0.56, 0.02, 0.22] });

        for (let i = 0; i < SHED_SHOOTS_COUNT; i++)
        {
            shoots.push({ geo: G.cone, at: [lx(x) - 0.22 + i * 0.11, Y0 + 0.31, lz(8.68) + (i % 2 ? 0.04 : -0.04)], scale: [0.045, 0.16, 0.045] });
        }
    }

    lo.add(mesh({ geo: bake(boxes), material: 0x8A6240, x: 0, y: 0, z: 0, cast: true }));
    round(boxes, 0x8A6240, 0.03);
    shed.add(mesh({ geo: bake(soil), material: SOIL }));
    shed.add(mesh({ geo: bake(shoots), material: 0x5E9B3E, x: 0, y: 0, z: 0, cast: true }));

    // a wheelbarrow of compost parked on the ground against the terrace wall, north of the deck, by the sacks
    const barrow = new Group();
    barrow.position.set(lx(-12.9), 0, lz(5.4));
    shed.add(barrow);
    const barrowLo = quietly(() => new Group());
    barrow.add(barrowLo);
    const tray = mesh({ geo: new BoxGeometry(0.6, 0.18, 0.36), material: 0x4F7F9A, x: 0.05, y: 0.36, z: 0, cast: true });
    tray.rotation.z = 0.06;
    barrowLo.add(tray);
    const heap = mesh({ geo: G.sphere, material: SOIL, x: 0.05, y: 0.46, z: 0, cast: true });
    heap.scale.set(0.26, 0.1, 0.15);
    barrow.add(heap);
    const wheel = mesh({ geo: G.cyl, material: 0x2B2F33, x: 0.42, y: 0.13, z: 0, cast: true });
    wheel.scale.set(0.13, 0.06, 0.13);
    wheel.rotation.x = Math.PI / 2;
    barrow.add(wheel);
    const bars: Part[] = [];

    for (const scale4 of [-1, 1])
    {
        bars.push({ geo: G.box, at: [-0.1, 0.3, scale4 * 0.14], rot: [0, 0, 0.12], scale: [1.0, 0.04, 0.04] });
        bars.push({ geo: G.box, at: [-0.15, 0.15, scale4 * 0.14], scale: [0.04, 0.3, 0.04] });
    }

    barrowLo.add(mesh({ geo: bake(bars), material: 0x6B4A2E, x: 0, y: 0, z: 0, cast: true }));
    // High: the tray rounded with a rolled lip, its bars rounded, with grips on the handles
    const barrowHi = quietly(() =>
    {
        const build = new Build();
        build.add({ geo: rbox({ width: 0.6, height: 0.18, depth: 0.36, radius: 0.04 }), color: 0x4F7F9A, x: 0.05, y: 0.36, z: 0, rot: [0, 0, 0.06] });
        build.add({ geo: rbox({ width: 0.64, height: 0.03, depth: 0.4, radius: 0.015 }), color: 0x3F6A82, x: 0.055, y: 0.45, z: 0, rot: [0, 0, 0.06] });

        for (const bar of bars)
        {
            build.add({ geo: rbox({ width: bar.scale![0], height: bar.scale![1], depth: bar.scale![2], radius: 0.015 }), color: 0x6B4A2E, x: bar.at[0], y: bar.at[1], z: bar.at[2], rot: bar.rot });
        }

        for (const scale5 of [-1, 1])
        {
            build.add({ geo: tube({ top: 0.03, bottom: 0.03, height: 0.14, sides: 8 }), color: 0x2B2F33, x: -0.55, y: 0.36, z: scale5 * 0.14, rot: [0, 0, Math.PI / 2 + 0.12] });
        }

        return build.mesh();
    });
    barrow.add(barrowHi);
    detail(barrowLo, barrowHi);
}

const PALLET = { x: lx(-14.1), z: lz(5.42), y: 0 };

{
    const slats: Part[] = [];

    for (let i = 0; i < SHED_SLATS_COUNT; i++)
    {
        slats.push({ geo: G.box, at: [PALLET.x, PALLET.y + 0.07, PALLET.z - 0.16 + i * 0.16], scale: [0.95, 0.03, 0.12] });
    }

    for (const dx of [-0.4, 0, 0.4])
    {
        slats.push({ geo: G.box, at: [PALLET.x + dx, PALLET.y + 0.03, PALLET.z], scale: [0.08, 0.06, 0.46] });
    }

    lo.add(mesh({ geo: bake(slats), material: 0xA27A4E, x: 0, y: 0, z: 0, cast: true }));
    round(slats, 0xA27A4E, 0.012);
}

quietly(() => hi.add(rounded.mesh()));

const SACKS: { color: number; label: FarmIcon }[] = [
    { color: 0x7A5230, label: 'leaves' }, // compost
    { color: 0x4F7FA6, label: 'fish' },
    { color: 0xEDE3CC, label: 'spring' }, // spring minerals
];

const SACK_AT: [number, number, number][] = [[-0.23, 0.2, 0], [0.23, 0.2, 0.02], [0, 0.4, 0.01]];

export const sacks: Object3D[] = SACKS.map(({ color, label }, i) =>
{
    const group       = new Group();
    const [dx, y, dz] = SACK_AT[i];
    group.position.set(PALLET.x + dx, PALLET.y + y - 0.08, PALLET.z + dz);
    group.rotation.y = [0.08, -0.1, 0.2][i];
    const body = mesh({ geo: G.sphere, material: color, x: 0, y: 0, z: 0, cast: true });
    body.scale.set(0.23, 0.12, 0.19);
    group.add(body);
    // the tied corners at either end
    const ears: Part[] = [-1, 1].map(scale5 => ({ geo: G.sphere, at: [scale5 * 0.22, 0.02, 0], scale: [0.06, 0.05, 0.07] }));
    group.add(mesh({ geo: bake(ears), material: color }));
    const tag = canvasTex(64, 48, (context, width2, hh) =>
    {
        context.fillStyle = '#F4EBD6';
        context.fillRect(0, 0, width2, hh);
        farmIcon({ context, kind: label, x: width2 / 2, y: hh / 2, scale: 40 });
    });
    const sticker = mesh({ geo: new PlaneGeometry(0.2, 0.15), material: new MeshLambertMaterial({ map: tag.tex }), x: 0, y: 0.122, z: 0.01 });
    sticker.rotation.x = -Math.PI / 2;
    group.add(sticker);
    // High: twine tied round the sack's corners
    const ties = quietly(() =>
    {
        const build = new Build();

        for (const scale5 of [-1, 1])
        {
            build.add({ geo: K.ring, color: 0xC9A66B, x: scale5 * 0.18, y: 0.02, z: 0, rot: [0, Math.PI / 2, 0], scale: [0.05, 0.055, 0.3] });
        }

        return build.mesh({ cast: false });
    });
    group.add(ties);
    detail(null, ties);
    group.visible = false;
    shed.add(group);

    return group;
});

export function openShed({ silent = false }: { silent?: boolean } = {}): Object3D[]
{
    shedYard.open = true;
    shed.visible = true;

    if (!silent)
    {
        pointAt({ x: SHED_AT.x, y: SHED_YARD.y, z: SHED_AT.z }, '🌿', () => shed.visible);
    }

    return [shed];
}
