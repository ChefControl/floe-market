import {
    BufferAttribute, BufferGeometry, Color, LineBasicMaterial, LineSegments, Mesh, MeshLambertMaterial, SphereGeometry,
} from 'three';
import { decal, drawPad } from './decals';
// (the order of these lines is the order they're built in: world.ts)
import './fx';
import { player } from './player';
import { singerLook } from './singer';
import './ground/herPath';
import './herYard';
import { RAIN_PAD } from './ecs/home';
import { simulation } from './simulation';
import { hemi, scene, sky, sun } from './render';
import { popText } from './ui';
import { FY } from './util';

export { RAIN_PAD } from './ecs/home';

const { home } = simulation;

const pad = decal(1.9, (context, width, height) => drawPad({ context, width, height, icon: '💔' }));
pad.mesh.position.set(RAIN_PAD.x, FY + 0.01, RAIN_PAD.z);

const SPREAD = 15;
const TOP    = 12;
const FALL   = 13;
const DROP   = 0.6;
const DROPS  = 1800;

const wrap = (value: number) => value - 2 * SPREAD * Math.floor((value + SPREAD) / (2 * SPREAD));

const SONG_OUT = 3;
const drops    = new Float32Array(DROPS * 3);

// Spread evenly with a low-discrepancy sequence: no Math.random, so the rest of the game's randomness is untouched.
for (let i = 0; i < DROPS; i++)
{
    drops[i * 3] = ((i * 0.7548776662) % 1 * 2 - 1) * SPREAD;
    drops[i * 3 + 1] = (i * 0.5698402910) % 1 * TOP;
    drops[i * 3 + 2] = ((i * 0.6180339887) % 1 * 2 - 1) * SPREAD;
}

const rainPos = new Float32Array(DROPS * 6);
const rainGeo = new BufferGeometry();
rainGeo.setAttribute('position', new BufferAttribute(rainPos, 3));
const rainMat = new LineBasicMaterial({ color: 0x6F8598, transparent: true, opacity: 0, depthWrite: false });
const rain    = new LineSegments(rainGeo, rainMat);
rain.frustumCulled = false;
rain.visible = false;
scene.add(rain);

const storm = new Color(0x5E6B77);

export const rainIntensity = () => home.rain;

function updRain(dt: number)
{
    const rainK = home.rain;
    (scene.background as Color).lerpColors(sky.bg, storm, rainK);
    scene.fog!.color.lerpColors(sky.bg, storm, rainK);
    hemi.intensity = sky.hemi * (1 - 0.45 * rainK);
    sun.intensity = sky.sun * (1 - 0.8 * rainK);
    rain.visible = rainK > 0;

    if (!rain.visible)
    {
        return;
    }

    rainMat.opacity = 0.75 * rainK;
    const point = player.g.position;

    advanceWrap();

    rainGeo.attributes.position.needsUpdate = true;

    function advanceWrap()
    {
        for (let i = 0; i < DROPS; i++)
        {
            let y = drops[i * 3 + 1] - FALL * dt;

            if (y < 0)
            {
                y += TOP;
            }

            drops[i * 3 + 1] = y;
            const x = point.x + wrap(drops[i * 3] - point.x);
            const z = point.z + wrap(drops[i * 3 + 2] - point.z);
            const j = i * 6;
            rainPos[j] = x;
            rainPos[j + 1] = y;
            rainPos[j + 2] = z;
            rainPos[j + 3] = x + 0.06;
            rainPos[j + 4] = y + DROP;
            rainPos[j + 5] = z + 0.03;
        }
    }
}

const tearGeo = new SphereGeometry(0.022, 8, 6);
const tearMat = new MeshLambertMaterial({ color: 0x8FD8FF, emissive: 0x1A4A66 });
const tears   = [0, 1, 2, 3].map(i =>
{
    const mesh2 = new Mesh(tearGeo, tearMat);
    mesh2.scale.y = 1.6;
    mesh2.visible = false;
    player.g.body.add(mesh2);

    return { m: mesh2, side: i % 2 ? 1 : -1, ph: i < 2 ? 0 : 0.5 };
});

const TEAR = 0.8;
let cryT   = 0;
let sobT   = 0;
// Whether they're drawn crying.
let crying = false;

const dressAsSinger = singerLook(player.g);

function updCrying(dt: number)
{
    for (const tear of tears)
    {
        tear.m.visible = crying;
    }

    const arm = player.g.arms[0]; // the one on the camera's side when facing her house (animPerson sets it each frame)

    if (!crying)
    {
        return;
    }

    cryT += dt;

    for (const tear2 of tears)
    {
        const item = (cryT / TEAR + tear2.ph) % 1;
        tear2.m.position.set(tear2.side * (0.09 + item * 0.03), 1 - item * 0.16, 0.25 - item * 0.03);
    }

    const point = player.g.position;

    placePlayer();

    function placePlayer()
    {
        if (!player.moving)
        {
            // They face her window, and wipe the tears with one hand, shoulders shaking.
            player.g.rotation.y = player.h;

            if (!player.back.totalCount)
            {
                arm.rotation.x = -2.4 + Math.sin(cryT * 9) * 0.08;
                arm.rotation.z = 0.6;
            }
        }

        sobT -= dt;

        if (sobT <= 0)
        {
            sobT = 3;
            popText('😢', { x: point.x, y: 0.4, z: point.z });
        }
    }
}

const SONG_IN = 2;

let songK = 0;

export const rainSongK = () => songK;
// The banner naming the song, while the player stands in the rain.
const panel = document.getElementById('rain')!;

// Rain, tears and the song while the player stands in the circle in front of her house.
export function updHouse(dt: number)
{
    const on = home.isCrying;

    if (on !== crying)
    {
        crying = on;
        panel.hidden = !on;
        dressAsSinger(on);
        cryT = 0;
        sobT = 0.6;
    }

    updRain(dt);
    updCrying(dt);
    songK = on ? Math.min(1, songK + dt / SONG_IN) : Math.max(0, songK - dt / SONG_OUT);
}
