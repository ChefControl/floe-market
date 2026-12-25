import {
    AdditiveBlending, BufferGeometry, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh,
    MeshLambertMaterial, Points, PointsMaterial, Sprite, SpriteMaterial,
} from 'three';
import { RIPPLE_TILE, seaRipples } from './backdrop';
import { skyNight, updGulls } from './backdropSky';
import { quietly } from './kit';
import { BAY } from './layout';
import { canvasTex, scene } from './render';
import { rng } from './wardrobe';

const HORIZON_SCALE_COUNT = 4;
const HORIZON_TOWER_COUNT = 4;
const STARS_POS_COUNT     = 420;

// How far out the open sea goes: past the fog's far end (render.ts), so it fades into the sky rather than stopping.
const OUT = 160;

const DEEP = 0x1E8FC0;

const group = quietly(() => new Group());
group.name = 'horizon';
scene.add(group);

quietly(() =>
{

    const sea = new MeshLambertMaterial({ color: DEEP });
    // (faint ripples on it, backdrop.ts, so it isn't one flat colour out to the haze)
    sea.map = seaRipples;

    const sheet = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) =>
    {
        const mesh = new Mesh(flatPlane(x1 - x0, z1 - z0), sea);
        mesh.position.set((x0 + x1) / 2, 0.006, (z0 + z1) / 2);
        mesh.receiveShadow = true;
        group.add(mesh);
    };

    sheet({ x0: BAY.x0, x1: BAY.x1, z0: BAY.z0 - OUT, z1: BAY.z0 });
    // (the bay's own sea, world.ts, runs to layout.ts' BAY: west of it, and north of it, the open sea takes over)
    sheet({ x0: BAY.x0 - OUT, x1: BAY.x0, z0: BAY.z0 - OUT, z1: BAY.shore - 0.12 });

    const ROCK                                        = 0x3F5A58;
    const PINE                                        = 0x2F4A40;
    const islands: [number, number, number, number][] = [

        [-26, -62, 11, 2.0], [-14, -66, 6, 1.2], [-44, -58, 8, 1.6], [-3.5, -68, 13, 2.6], [-60, -50, 9, 1.8],
    ];
    const callback = rng(0xB1A5);

    for (const [x, z, width, height] of islands)
    {
        for (let i = 0; i < HORIZON_SCALE_COUNT; i++)
        {
            const hill   = new Mesh(new ConeGeometry(1, 1, 6, 1), new MeshLambertMaterial({ color: i % 2 ? PINE : ROCK }));
            const factor = 1 - i * 0.2;
            hill.scale.set(width * 0.5 * factor, height * (0.7 + callback() * 0.5) * factor, width * 0.28 * factor);
            hill.position.set(x + (callback() - 0.5) * width * 0.6, hill.scale.y / 2, z + (callback() - 0.5) * 2);
            hill.rotation.y = callback() * Math.PI;
            group.add(hill);
        }
    }
});

function flatPlane(width: number, distance: number)
{
    const geo = new BufferGeometry();
    const x   = width / 2;
    const z   = distance / 2;
    geo.setAttribute('position', new Float32BufferAttribute([-x, 0, -z, -x, 0, z, x, 0, z, x, 0, -z], 3));
    geo.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    // (the open sea's ripples, at their own size whatever the sheet's)
    geo.setAttribute('uv', new Float32BufferAttribute([-x, -z, -x, z, x, z, x, -z].map(value => value / RIPPLE_TILE), 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);

    return geo;
}

const LIGHTHOUSE = { x: -3, z: -63.8, y: 0.9 };
const glowTex    = canvasTex(64, 64, (context, width, height) =>
{
    const gr = context.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width / 2);
    gr.addColorStop(0, 'rgba(255,248,220,1)');
    gr.addColorStop(0.25, 'rgba(255,224,150,.7)');
    gr.addColorStop(1, 'rgba(255,200,120,0)');
    context.fillStyle = gr;
    context.fillRect(0, 0, width, height);
});
const lamp = quietly(() => new Sprite(new SpriteMaterial({ map: glowTex.tex, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 })));
quietly(() =>
{
    const rock = new Mesh(new ConeGeometry(2.4, 1.6, 7), new MeshLambertMaterial({ color: 0x3F5A58 }));
    rock.position.set(LIGHTHOUSE.x, 0.5, LIGHTHOUSE.z);
    group.add(rock);
    const tower = new Group();
    tower.position.set(LIGHTHOUSE.x, LIGHTHOUSE.y, LIGHTHOUSE.z);

    for (let i = 0; i < HORIZON_TOWER_COUNT; i++)
    {
        const band = new Mesh(new CylinderGeometry(0.62 - i * 0.07, 0.68 - i * 0.07, 0.9, 8), new MeshLambertMaterial({ color: i % 2 ? 0xC0392B : 0xF4F1EA }));
        band.position.y = 0.45 + i * 0.9;
        tower.add(band);
    }

    const cap = new Mesh(new ConeGeometry(0.5, 0.6, 8), new MeshLambertMaterial({ color: 0x2B2F36 }));
    cap.position.y = 4.15;
    tower.add(cap);
    lamp.position.set(0, 3.75, 0);
    lamp.scale.setScalar(2.4);
    tower.add(lamp);
    group.add(tower);
});

const moonTex = canvasTex(128, 128, (context, width, height) =>
{
    const halo = context.createRadialGradient(width / 2, height / 2, width * 0.16, width / 2, height / 2, width / 2);
    halo.addColorStop(0, 'rgba(255,244,214,.55)');
    halo.addColorStop(1, 'rgba(255,244,214,0)');
    context.fillStyle = halo;
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#FFF4D6';
    context.beginPath();
    context.arc(width / 2, height / 2, width * 0.17, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(214,200,170,.6)';

    for (const [x, y, rr] of [[-0.05, -0.04, 0.04], [0.06, 0.03, 0.03], [-0.02, 0.07, 0.022]])
    {
        context.beginPath();
        context.arc(width * (0.5 + x), height * (0.5 + y), width * rr, 0, Math.PI * 2);
        context.fill();
    }
});
const moon = quietly(() => new Sprite(new SpriteMaterial({ map: moonTex.tex, transparent: true, depthWrite: false, fog: false, opacity: 0 })));
moon.position.set(-11.4, 28.5, -141);
moon.scale.setScalar(15);
group.add(moon);

const stars = quietly(() =>
{
    const callback      = rng(0x57A25);
    const pos: number[] = [];

    for (let i = 0; i < STARS_POS_COUNT; i++)
    {
    // over the sea and up the sky, thinning out near the horizon's haze
        const yaw   = (callback() - 0.5) * Math.PI * 1.6;
        const up    = Math.pow(callback(), 0.7) * 1.2 + 0.03;
        const right = 170;
        pos.push(Math.sin(yaw) * Math.cos(up) * right, Math.sin(up) * right, -Math.cos(yaw) * Math.cos(up) * right - 20);
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));

    return new Points(geo, new PointsMaterial({ color: 0xFFFFFF, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false, opacity: 0 }));
});
group.add(stars);

let clock   = 0;
let nightAt = 0;

export function nightSky(factor: number)
{
    nightAt = factor;
    (moon.material).opacity = factor;
    (stars.material).opacity = 0.85 * factor;
    skyNight(factor);
}

export function updHorizon(dt: number)
{
    clock += dt;
    updGulls(clock);
    // a beam sweeping round once every six seconds: bright as it faces this way, faint the rest of the turn
    const turn = (clock / 6) % 1;
    const face = Math.pow(Math.max(0, Math.cos(turn * Math.PI * 2)), 6);
    (lamp.material).opacity = nightAt * (0.25 + 0.75 * face);
    lamp.scale.setScalar(2.4 + 3.5 * face);
}
