import { DoubleSide, Group, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { CY, WALL } from './cellar';
import { STALL_DOOR, STALLS } from './ecs/cellarPlan';
import { contactShadows } from './contact';
import { LOO, RESTO, WING } from './layout';
import { canvasTex, FONT } from './render';
import { WEB_ANGLE_LIMIT, WEB_FIRST_LIMIT, add, ball, cyl, sign } from './diningRoom';
import type { Ruin } from './resto';
import { counterSheet } from './dining/counter';
import { CRATE_TABLES, crateTables } from './dining/hall';
import { restroom } from './dining/restroom';
import { clearedUp, mendedParts, underStacks, underWreckage, wreckage } from './dining/ruin';

export function buildRuin(base: Object3D): Ruin
{
    const [wreck, clearing, patched, mended, closed] = [0, 0, 0, 0, 0].map(() =>
    {
        const group = add(base, new Group());
        group.visible = false;

        return group;
    });
    wreck.add(...wreckage(), contactShadows(underWreckage(), CY + 0.03));
    clearing.add(...clearedUp(), contactShadows(underStacks(), CY + 0.03));
    patched.add(crateTables(), contactShadows(CRATE_TABLES.map(({ x, z }) => ({ x, z, rx: 0.48 })), CY + 0.03));
    mended.add(mendedParts());
    closed.add(counterSheet());

    // bare bulbs on wires as it reopens
    const BULB = new MeshLambertMaterial({ color: 0xFFF2C0, emissive: 0xFFD27A });

    for (const [x, z] of [[-1.0, 10.7], [1.8, 10.8], [3.6, 13.3], [6.3, 14.2], [8.8, 13.3], [5.0, 15.3]] as const)
    {
        cyl({ object: patched, material: 0x1B1A1E, x, y: 2.6, z, radius: 0.008, height: 0.7, cast: false });
        ball({ object: patched, material: BULB, x, y: 2.22, z, sx: 0.06, sy: 0.08, sz: 0.06 });
    }

    hangCobwebs(wreck);

    return { wreck, clearing, patched, mended, closed };
}

function hangCobwebs(wreck: Object3D)
{
    const web = new MeshLambertMaterial({
        side:        DoubleSide, transparent: true, depthWrite:  false, map:         canvasTex(128, 128, (context, width2) =>
        {
            // (fanned out from its top middle, where the corner is)
            context.strokeStyle = 'rgba(240,240,236,.85)';
            context.lineWidth = 3;
            const fan = (time: number, other: number): [number, number] => [width2 / 2 + Math.cos(time) * other, Math.sin(time) * other];

            for (let angle = 0; angle <= WEB_ANGLE_LIMIT; angle++)
            {
                const angle2 = angle / 8 * Math.PI;
                context.beginPath();
                context.moveTo(width2 / 2, 0);
                context.lineTo(...fan(angle2, width2));
                context.stroke();
            }

            for (let row = 14; row < width2 * 0.7; row += 14)
            {
                context.beginPath();

                for (let first = 0; first <= WEB_FIRST_LIMIT; first++)
                {
                    const angle3 = first / 8 * Math.PI;
                    const other  = row + ((first * 7) % 5);

                    if (first)
                    {
                        context.lineTo(...fan(angle3, other));
                    }
                    else
                    {
                        context.moveTo(...fan(angle3, other));
                    }
                }

                context.stroke();
            }
        }).tex,
    });

    for (const [x, z, ry] of [[RESTO.x0, RESTO.z1, Math.PI * 0.75], [WING.x1, WING.z1, -Math.PI * 0.75], [WING.x1, WING.z0, -Math.PI * 0.25], [WING.x0, WING.z1, Math.PI * 0.75]] as const)
    {
        const mesh2 = add(wreck, new Mesh(new PlaneGeometry(1.3, 0.9), web));
        mesh2.position.set(x + Math.sin(ry) * 0.45, CY + WALL - 0.4, z + Math.cos(ry) * 0.45);
        mesh2.rotation.y = ry;
    }
}

export function buildLoo(base: Object3D)
{
    base.add(restroom());
    // the WC sign, on the wing's side by the door
    sign({ object: base, x:      WING.x0 - 0.222, y:      0.78, z:      LOO.z0 + 0.8, width:  0.36, height: 0.36, ry:     Math.PI / 2, draw:   (context, width, height2) =>
    {
        context.fillStyle = '#2E7A78';
        context.fillRect(0, 0, width, height2);
        context.fillStyle = '#F2EEE2';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 ${Math.round(height2 * 0.42)}px ${FONT}`;
        context.fillText('WC', width / 2, height2 / 2 + 3);
    } });
    // (a cardboard sign stuck on crooked, on the second's front)
    const card = sign({ object: base, x:      STALLS.x + 0.03, y:      1.15, z:      (STALL_DOOR.z1 + STALLS.b.z1) / 2, width:  0.42, height: 0.3, ry:     Math.PI / 2, draw:   (context, width, height2) =>
    {
        context.fillStyle = '#C8A472';
        context.fillRect(0, 0, width, height2);
        context.fillStyle = '#2A1A10';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 ${Math.round(height2 * 0.26)}px ${FONT}`;
        context.fillText('OUT OF', width / 2, height2 * 0.34);
        context.fillText('ORDER!!', width / 2, height2 * 0.68);
    } });
    card.rotation.z = 0.18;
    (card.material).emissive.setHex(0x302418);
}
