import { Group, type Mesh } from 'three';
import { high, jitter, quietly } from './kit';
import { FLOES } from './props';
import { G, mesh, scene } from './render';
import { foamRing, SEA_Y } from './sea';
import { amount, FLOE_SIZE, onBlend } from './season';
import { rand } from './util';

const FLOE_COUNT = 9;
const MELTED     = 0.01;

// Low: flat white discs. High: slabs of ice with rounded edges and snow on top, rocking on the swell in a ring of foam.
const floes: { m: Mesh; hi: Group; ph: number; sx: number; sz: number }[] = [];

export function addFloes()
{
    for (let i = 0; i < FLOE_COUNT; i++)
    {
        const mesh2 = mesh({ geo: G.cyl, material: 0xFFFFFF, x: rand(-20, 5), y: 0.03, z: rand(-30, -16) });
        mesh2.scale.set(rand(.5, 1.4), 0.12, rand(.4, 1.1));
        scene.add(mesh2);
        const item = { m: mesh2, hi: quietly(() => new Group()), ph: rand(0, 6), sx: mesh2.scale.x, sz: mesh2.scale.z };
        high(scene, () =>
        {
            // the outer group shows on High, the inner one melts away with the seasons
            const group = new Group();
            group.position.copy(mesh2.position);
            group.rotation.y = jitter(0, 6);
            const ice = FLOES[i % FLOES.length].mesh({ cast: false });
            ice.scale.set(item.sx, 1, item.sz);
            const ring = foamRing(Math.max(item.sx, item.sz) * 1.05);
            ring.position.y = 0.03;
            item.hi.add(ice, ring);
            group.add(item.hi);

            return group;
        }, mesh2);
        floes.push(item);
    }

    onBlend(melt);
}

// They melt away by summer and start to form again in autumn (season.ts FLOE_SIZE).
function melt()
{
    const factor = amount(FLOE_SIZE);

    for (const floe of floes)
    {
        floe.m.scale.x = floe.sx * factor;
        floe.m.scale.z = floe.sz * factor;
        floe.m.visible = factor > MELTED;
        floe.hi.scale.set(factor, 1, factor);
        floe.hi.visible = factor > MELTED;
    }
}

export function rockFloes(time: number)
{
    for (const floe of floes)
    {
        const bob = Math.sin(time * 1.3 + floe.ph);
        floe.m.position.y = 0.03 + bob * 0.03;
        floe.hi.position.y = SEA_Y + 0.03 + bob * 0.03;
        floe.hi.rotation.x = Math.sin(time * 0.9 + floe.ph * 2) * 0.05;
        floe.hi.rotation.z = Math.cos(time * 1.1 + floe.ph) * 0.05;
    }
}
