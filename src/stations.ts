// Fixed work stations on the deck: fishing pad, chopping block, fish pile.
import { BoxGeometry, CylinderGeometry, DoubleSide, Group, MeshLambertMaterial, TorusGeometry } from 'three';
import { decal, drawPad } from './decals';
import { CHOP, PAD, PILE } from './ecs/marketPlan';
import { Holder } from './holder';
import { detail, quietly, rbox } from './kit';
import { oldLook } from './oldLooks';
import { bench, iceTray } from './props';
import { cleaver, headBucket } from './propsMachines';
import { canvasTex, G, mat, mesh, scene } from './render';
import { simulation } from './simulation';
import { FY, V } from './util';

export { CHOP, PAD };
decal(2.3, (context, width, height) => drawPad({ context, width, height, icon: '🎣' })).mesh.position.set(PAD.x, FY + 0.01, PAD.z);

export const chopTop = V(CHOP.x, FY + 0.82, CHOP.z);

{
    // Low: a plain bench and board. High: a rounded bench (props.ts) with a towel over it, and the board's edges rounded.
    const [low, high] = quietly(() => [new Group(), new Group()]);
    scene.add(low, high);
    const wood = 0x8A5A3B;
    const dark = 0x5E3B24;
    low.add(mesh({ geo: new BoxGeometry(1.4, 0.1, 1.0), material: wood, x: CHOP.x, y: FY + 0.57, z: CHOP.z, cast: true }));

    for (const [dx, dz] of [[-0.6, -0.42], [0.6, -0.42], [-0.6, 0.42], [0.6, 0.42]])
    {
        low.add(mesh({ geo: new BoxGeometry(0.1, 0.52, 0.1), material: dark, x: CHOP.x + dx, y: FY + 0.26, z: CHOP.z + dz, cast: true }));
    }

    low.add(mesh({ geo: new BoxGeometry(1.2, 0.05, 0.05), material: dark, x: CHOP.x, y: FY + 0.16, z: CHOP.z - 0.42 }));
    low.add(mesh({ geo: new BoxGeometry(1.2, 0.05, 0.05), material: dark, x: CHOP.x, y: FY + 0.16, z: CHOP.z + 0.42 }));
    // the board: blocks of end grain, light and honey-coloured, with their growth rings showing
    const grain = canvasTex(256, 192, (context, width, height) =>
    {
        const count = 8;
        const model = 6;
        const cw    = width / count;
        const ch    = height / model;

        drawFillStyle();

        context.strokeStyle = 'rgba(90,55,25,.4)';
        context.lineWidth = 2;

        for (let i = 1; i < count; i++)
        {
            context.beginPath();
            context.moveTo(i * cw, 0);
            context.lineTo(i * cw, height);
            context.stroke();
        }

        for (let j = 1; j < model; j++)
        {
            context.beginPath();
            context.moveTo(0, j * ch);
            context.lineTo(width, j * ch);
            context.stroke();
        }

        function drawFillStyle()
        {
            for (let i = 0; i < count; i++)
            {
                for (let j = 0; j < model; j++)
                {
                    context.fillStyle = (i + j) % 2 ? '#D9B98C' : '#E8CFA6';
                    context.fillRect(i * cw, j * ch, cw, ch);
                    context.strokeStyle = 'rgba(120,80,40,.25)';
                    context.lineWidth = 1.5;

                    for (let row = 4; row < cw * 0.7; row += 5)
                    {
                        context.beginPath();
                        context.arc(i * cw + (i % 2 ? 4 : cw - 4), j * ch + ch / 2, row, 0, Math.PI * 2);
                        context.stroke();
                    }
                }
            }
        }
    });
    const side  = mat(0xB98A5A);
    const faces = [side, side, new MeshLambertMaterial({ map: grain.tex }), side, side, side];
    const board = mesh({ geo: new BoxGeometry(1.3, 0.16, 0.9), material: faces, x: CHOP.x, y: FY + 0.7, z: CHOP.z, cast: true });
    low.add(board);
    quietly(() =>
    {
        const second = bench(0.57).mesh();
        second.position.set(CHOP.x, FY, CHOP.z);
        high.add(second, mesh({ geo: rbox({ width: 1.3, height: 0.16, depth: 0.9, radius: 0.035 }), material: faces, x: CHOP.x, y: FY + 0.7, z: CHOP.z, cast: true }));
    });
    detail(low, high);
    oldLook('choppingTable', { parent: scene, old: [low, high], spots: [{ x: CHOP.x, y: FY, z: CHOP.z }] });
    // the bucket the heads go in. Low: a plain tin. High: ribbed, with a handle and a head in it (propsMachines.ts).
    const bucket = quietly(() => new Group());
    const tin    = new MeshLambertMaterial({ color: 0x7F98A8, side: DoubleSide });
    bucket.add(mesh({ geo: new CylinderGeometry(0.24, 0.2, 0.42, 14, 1, true), material: tin, x: CHOP.x - 0.98, y: FY + 0.21, z: CHOP.z + 0.25, cast: true }));
    bucket.add(mesh({ geo: new CylinderGeometry(0.2, 0.2, 0.02, 14), material: 0x5B6B78, x: CHOP.x - 0.98, y: FY + 0.01, z: CHOP.z + 0.25 }));
    const rim = mesh({ geo: new TorusGeometry(0.24, 0.02, 6, 18), material: 0x5B6B78, x: CHOP.x - 0.98, y: FY + 0.42, z: CHOP.z + 0.25 });
    rim.rotation.x = Math.PI / 2;
    bucket.add(rim);
    const tinHigh = quietly(() => headBucket().mesh());
    tinHigh.position.set(CHOP.x - 0.98, FY, CHOP.z + 0.25);
    scene.add(bucket, tinHigh);
    detail(bucket, tinHigh);
    oldLook('headBucket', { parent: scene, old: [bucket, tinHigh], spots: [{ x: CHOP.x - 1.06, y: FY, z: CHOP.z + 0.25 }] });
}

export const BLADE_Y    = FY + 1.25;
export const BLADE_HOME = V(CHOP.x + 0.45, BLADE_Y, CHOP.z);
export const blade      = new Group();

{

    const low = quietly(() => new Group());
    low.add(mesh({ geo: new BoxGeometry(0.025, 0.24, 0.4), material: 0xD9E2E8, x: 0, y: 0, z: 0, cast: true }));
    low.add(mesh({ geo: new BoxGeometry(0.035, 0.03, 0.4), material: 0x9AA9B4, x: 0, y: 0.12, z: 0 }));
    const handle = mesh({ geo: G.cyl, material: 0x5E3B24, x: 0, y: 0.07, z: 0.33, cast: true });
    handle.scale.set(0.035, 0.26, 0.035);
    handle.rotation.x = Math.PI / 2;
    low.add(handle);
    const high = quietly(() => cleaver().mesh());
    blade.add(low, high);
    detail(low, high);
    oldLook('cleaver', { parent: blade, old: [low, high] });
    blade.position.copy(BLADE_HOME);
}

scene.add(blade);

export { PILE };

export const pile = new Holder(i =>
{
    const j = i % 9;

    return V(PILE.x + ((j % 3) - 1) * 0.42, FY + 0.05 + Math.floor(i / 9) * 0.085, PILE.z + (Math.floor(j / 3) - 1) * 0.42);
}, simulation.stores.pile);

{
    // Low: a steel sheet. High: a tray with a lip, crushed ice round its edges.
    const low  = mesh({ geo: new BoxGeometry(1.5, 0.04, 1.5), material: 0x7F98A8, x: PILE.x, y: FY + 0.01, z: PILE.z });
    const high = quietly(() => iceTray(1.5).mesh({ cast: false }));
    high.position.set(PILE.x, FY - 0.01, PILE.z);
    scene.add(low, high);
    oldLook('iceTray', { parent: scene, old: [low, high], spots: [{ x: PILE.x, y: FY - 0.01, z: PILE.z }] });
    detail(low, high);
}
