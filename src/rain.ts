import {
    BoxGeometry, BufferAttribute, BufferGeometry, Color, ExtrudeGeometry, Group, LineBasicMaterial, LineSegments,
    type Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, Shape, SphereGeometry,
} from 'three';
import { decal, drawPad } from './decals';
import { chimney } from './fx';
import { at, Build, detail, pack, quietly, seasonLayer } from './kit';
import { player } from './player';
import { HALL_BOX, HOUSE_PATH_Z, YARD } from './layout';
import { bake, G, hemi, mat, mesh, type Part, scene, sky, sun } from './render';
import { PAL, seasonal, shelter } from './season';
import { singerLook } from './singer';
import { house, type Lit, mailbox, pathEdging, picketFence, streetLamp } from './propsWorld';
import { popText } from './ui';
import { d2xz, FY, V } from './util';
import { ROAD1_X, ROAD2_X, ROAD_HALF, treeGroup } from './world';

const BUILD_THRESHOLD = 0.6;
const FREE_THRESHOLD  = 0.1;

const HOUSE = { x: 26.4, z: HOUSE_PATH_Z, w: 4, d: 5.6, h: 2.5 };
const FRONT = HOUSE.x - HOUSE.w / 2;

const LAWN_X0 = YARD.x0 - 0.6;
const DECK_X1 = 8;

export const RAIN_PAD = { x: 21.6, z: HOUSE_PATH_Z, r: 0.95 };
// The front yard (behind a low picket fence with a gate where the path comes in) and the path are in layout.ts.

const pathMat = seasonal(PAL.path);
const lawnMat = seasonal(PAL.lawn);
const roofMat = seasonal([0xF7FAFC, 0xB0574F, 0xB0574F, 0xB0574F]);

function path(x0: number, roadX: number)
{
    const group = new Group();
    scene.add(group);
    const road = { x0: roadX - ROAD_HALF, x1: roadX + ROAD_HALF };
    const x1   = LAWN_X0;

    for (const [first, second] of [[x0, road.x0], [road.x1, x1]])
    {
        group.add(mesh({ geo: new BoxGeometry(second - first, FY + 0.02, 1.1), material: pathMat, x: (first + second) / 2, y: (FY + 0.02) / 2 - 0.02, z: HOUSE_PATH_Z }));
    }

    group.add(mesh({ geo: new BoxGeometry(road.x1 - road.x0, FY + 0.02, 1.3), material: 0x6B7785, x: roadX, y: (FY + 0.02) / 2 - 0.02, z: HOUSE_PATH_Z }));

    for (let x = road.x0 + 0.2; x < road.x1 - 0.1; x += 0.42)
    {
        group.add(mesh({ geo: new BoxGeometry(0.22, 0.01, 1.2), material: 0xF2F5F7, x: x + 0.11, y: FY + 0.005, z: HOUSE_PATH_Z }));
    }

    // High: stones edging the path either side, up to the road and on from it to her lawn
    quietly(() =>
    {
        const build2 = new Build();

        for (const [first2, color2] of [[x0, road.x0], [road.x1, x1]])
        {
            build2.addAll(pathEdging({ x0: first2, x1: color2, half: 0.55, y: FY }), at({ x: 0, y: 0, z: HOUSE_PATH_Z }));
        }

        const edging = build2.mesh({ cast: false });
        group.add(edging);
        detail(null, edging);
    });

    return group;
}

const path1 = path(DECK_X1, ROAD1_X);
const path2 = path(HALL_BOX.x1 + 0.15, ROAD2_X);
path2.visible = false;

export function houseStage2()
{
    path1.visible = false;
    path2.visible = true;
}

// ---------- the house and the yard ----------
function build()
{
    // The yard: a snowy patch (a lawn out of winter), level with the path.
    scene.add(mesh({ geo:      new BoxGeometry(FRONT - LAWN_X0, FY + 0.02, YARD.z1 - YARD.z0 + 1.1), material: lawnMat,
        x:        (LAWN_X0 + FRONT) / 2, y:        (FY + 0.02) / 2 - 0.02, z:        HOUSE_PATH_Z }));

    // Everything but the lawn and the trees, as it's drawn on Low (a High version is built beside it, below).
    const low: Object3D[] = [];

    const put = (...object: Object3D[]) =>
    {
        low.push(...object);
    };

    // Low picket fence around the yard, open where the path comes in.
    addGable();

    function addGable()
    {
        const fx  = YARD.x0 - 0.45;
        const fz0 = YARD.z0 - 0.45;
        const fz1 = YARD.z1 + 0.45;
        // baked: the pickets (which cast shadows) in one mesh, the rails (which don't) in another
        const pickets: Part[] = [];
        addPicket();

        // The house: rose walls, a gable roof (snowy in winter), a red door, and her windows, lit.
        const { x, z, w, d, h } = HOUSE;
        put(mesh({ geo: new BoxGeometry(w, h, d), material: 0xE7B3AC, x, y: FY + h / 2, z, cast: true }));
        const gable = new Shape();
        gable.moveTo(-w / 2 - 0.35, 0);
        gable.lineTo(0, 1.6);
        gable.lineTo(w / 2 + 0.35, 0);
        gable.closePath();
        const roofGeo = new ExtrudeGeometry(gable, { depth: d + 0.5, bevelEnabled: false });
        roofGeo.translate(0, 0, -(d + 0.5) / 2);
        put(mesh({ geo: roofGeo, material: [mat(0xE7B3AC), roofMat], x, y: FY + h, z, cast: true }));
        put(mesh({ geo: new BoxGeometry(w + 0.75, 0.12, d + 0.55), material: 0x8E4B45, x, y: FY + h + 0.02, z, cast: true }));
        addAttic();

        function addPicket()
        {
            const rails: Part[] = [];
            const picketGeo     = new BoxGeometry(0.08, 0.6, 0.08);
            const picket        = (x: number, z: number) => pickets.push({ geo: picketGeo, at: [x, FY + 0.3, z] });

            for (let z = fz0; z <= fz1 + 0.01; z += 0.35)
            {
                if (Math.abs(z - HOUSE_PATH_Z) > BUILD_THRESHOLD)
                {
                    picket(fx, z);
                }
            }

            for (let x = fx + 0.35; x < FRONT; x += 0.35)
            {
                picket(x, fz0);
                picket(x, fz1);
            }

            for (const [z0, z1] of [[fz0, HOUSE_PATH_Z - 0.6], [HOUSE_PATH_Z + 0.6, fz1]])
            {
                rails.push({ geo: new BoxGeometry(0.05, 0.06, z1 - z0), at: [fx, FY + 0.42, (z0 + z1) / 2] });
            }

            for (const z of [fz0, fz1])
            {
                rails.push({ geo: new BoxGeometry(FRONT - fx, 0.06, 0.05), at: [(fx + FRONT) / 2, FY + 0.42, z] });
            }

            put(mesh({ geo: bake(pickets), material: 0xFFFFFF, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: bake(rails), material: 0xFFFFFF }));
        }

        function addAttic()
        {
            put(mesh({ geo: new BoxGeometry(0.5, 1.1, 0.5), material: 0x9C5A50, x: x + 0.8, y: FY + h + 1.1, z: z - 1.4, cast: true }));
            put(mesh({ geo: new BoxGeometry(0.08, 1.75, 0.95), material: 0x8E2B2B, x: FRONT - 0.03, y: FY + 0.88, z }));
            const knob = mesh({ geo: G.sphere, material: 0xF2C14E, x: FRONT - 0.09, y: FY + 0.85, z: z - 0.32 });
            knob.scale.setScalar(0.05);
            put(knob);
            const glow = new MeshBasicMaterial({ color: 0xFFD98A });

            for (const wz of [z - 1.65, z + 1.65])
            {
                put(mesh({ geo: new BoxGeometry(0.06, 0.95, 1.05), material: 0xFFFFFF, x: FRONT - 0.03, y: FY + 1.35, z: wz }));
                put(mesh({ geo: new BoxGeometry(0.07, 0.8, 0.9), material: glow, x: FRONT - 0.04, y: FY + 1.35, z: wz }));
                put(mesh({ geo: new BoxGeometry(0.08, 0.82, 0.05), material: 0xFFFFFF, x: FRONT - 0.05, y: FY + 1.35, z: wz }));
            }

            // Her bedroom window, on the side that faces the market's camera, so it's always in view.
            for (const wx of [x - 0.85, x + 0.85])
            {
                put(mesh({ geo: new BoxGeometry(1.05, 0.95, 0.06), material: 0xFFFFFF, x: wx, y: FY + 1.35, z: z + d / 2 + 0.03 }));
                put(mesh({ geo: new BoxGeometry(0.9, 0.8, 0.07), material: glow, x: wx, y: FY + 1.35, z: z + d / 2 + 0.04 }));
                put(mesh({ geo: new BoxGeometry(0.05, 0.82, 0.08), material: 0xFFFFFF, x: wx, y: FY + 1.35, z: z + d / 2 + 0.05 }));
            }

            const attic = mesh({ geo: G.cyl, material: glow, x, y: FY + h + 0.55, z: z + d / 2 + 0.26 });
            attic.rotation.x = Math.PI / 2;
            attic.scale.set(0.32, 0.06, 0.32);
            put(attic);
            // Porch lamp by the door, and a street lamp over the circle.
            addPorch();

            function addPorch()
            {
                const porch = mesh({ geo: G.sphere, material: glow, x: FRONT - 0.12, y: FY + 1.95, z: z + 0.75 });
                porch.scale.setScalar(0.1);
                put(porch);
                // The street lamp stands just inside the fence, out of the player's way, leaning over toward the circle.
                const lx   = RAIN_PAD.x;
                const lz   = fz0 + 0.15;
                const pole = mesh({ geo: G.cyl, material: 0x2C3A47, x: lx, y: FY + 1.3, z: lz, cast: true });
                pole.scale.set(0.06, 2.6, 0.06);
                put(pole);
                put(mesh({ geo: new BoxGeometry(0.08, 0.06, 0.5), material: 0x2C3A47, x: lx, y: FY + 2.6, z: lz + 0.22 }));
                const bulb = mesh({ geo: G.sphere, material: glow, x: lx, y: FY + 2.5, z: lz + 0.45 });
                bulb.scale.set(0.13, 0.1, 0.13);
                put(bulb);
                // Her red mailbox by the gate, out on the grass well clear of the fence, its door facing the path.
                const mx   = fx - 0.95;
                const mz   = HOUSE_PATH_Z + 0.95;
                const post = mesh({ geo: G.cyl, material: 0x7A5236, x: mx, y: (FY + 0.8) / 2, z: mz, cast: true });
                post.scale.set(0.05, FY + 0.8, 0.05);
                put(post);
                put(mesh({ geo: new BoxGeometry(0.24, 0.26, 0.42), material: 0xD8394B, x: mx, y: FY + 0.9, z: mz, cast: true }));
                // High: the same house, yard fence, lamp and mailbox in more detail (propsWorld.ts), the windows lit the same.
                quietly(() =>
                {
                    const group = new Group();
                    const lo    = new Group();
                    lo.add(...low);
                    scene.add(lo);
                    // everything the house, fence, lamp and mailbox are made of, put in place, baked into four meshes
                    const hi: Lit = { body: new Build(), trim: new Build(), glow: new Build(), snow: new Build() };

                    const place = (lit: Lit, matrix: Matrix4) =>
                    {
                        hi.body.addAll(lit.body, matrix);
                        hi.trim.addAll(lit.trim, matrix);
                        hi.glow.addAll(lit.glow, matrix);
                        hi.snow.addAll(lit.snow, matrix);
                    };

                    place(house({ width: w, depth: d, height: h, chimney: [0.8, -1.4] }), at({ x, y: FY, z }));
                    // smoke from the chimney pot (fx.ts, on High)
                    chimney(V(x + 0.88, FY + h + 2.0, z - 1.4));
                    place(streetLamp(2.6, 0.45, 2.5), at({ x: lx, y: FY, z: lz }));
                    place(mailbox(FY + 1.03), at({ x: mx, y: 0, z: mz }));
                    // the fence: its three stretches (the west one in two either side of the gate), posts at the corners and the gate
                    const gate                      = [HOUSE_PATH_Z - 0.55, HOUSE_PATH_Z + 0.55];
                    const posts: [number, number][] = [[fx, fz0], [fx, fz1], [fx, gate[0]], [fx, gate[1]]];
                    const free                      = ([px, pz]: [number, number]) => posts.every(([qx, qz]) => Math.hypot(px - qx, pz - qz) > FREE_THRESHOLD);
                    const along                     = (pts: [number, number][]) => pts.filter(free);

                    const collectFilter = () =>
                    {
                        const result = [];

                        for (const candidate of pickets.map(part => [part.at[0], part.at[2]] as [number, number]))
                        {
                            const [px] = candidate;

                            if (px === fx)
                            {
                                result.push(candidate);
                            }
                        }

                        return result;
                    };

                    const west         = collectFilter();
                    const xs: number[] = [];

                    addSnow();

                    function addSnow()
                    {
                        for (let px = fx + 0.35; px < FRONT; px += 0.35)
                        {
                            xs.push(px);
                        }

                        const { fence, snow } = picketFence([
                            { from: [fx, fz0], to: [fx, gate[0]], pickets: along(west.filter(([, pz]) => pz < HOUSE_PATH_Z)), inward: [1, 0] },
                            { from: [fx, gate[1]], to: [fx, fz1], pickets: along(west.filter(([, pz]) => pz > HOUSE_PATH_Z)), inward: [1, 0] },
                            { from: [fx, fz0], to: [FRONT, fz0], pickets: along(xs.map(px => [px, fz0])), inward: [0, 1] },
                            { from: [fx, fz1], to: [FRONT, fz1], pickets: along(xs.map(px => [px, fz1])), inward: [0, -1] },
                        ], posts, FY);
                        hi.body.addAll(fence, at({ x: 0, y: 0, z: 0 }));
                        hi.snow.addAll(snow, at({ x: 0, y: 0, z: 0 }));
                        group.add(hi.body.mesh(), hi.trim.mesh({ cast: false }), seasonLayer(hi.snow.mesh({ cast: false }), [1, 0, 0, 0]));
                        group.add(new Mesh(pack(hi.glow.pieces), glow));
                        scene.add(group);
                        detail(lo, group);
                    }
                });
                // A few trees round the back.
                scene.add(treeGroup([[30.5, HOUSE_PATH_Z - 3.8, 1.2, 0], [31.2, HOUSE_PATH_Z + 3.2, 1, 0], [24.5, HOUSE_PATH_Z + 5.2, 0.9, 0]]));
            }
        }
    }
}

build();
shelter({ x0: FRONT - 0.4, x1: FRONT + HOUSE.w + 0.4, z0: HOUSE.z - HOUSE.d / 2 - 0.3, z1: HOUSE.z + HOUSE.d / 2 + 0.3, top: FY + HOUSE.h + 1.6, on: () => true });

const pad = decal(1.9, (context, width, height) => drawPad({ context, width, height, icon: '💔' }));
pad.mesh.position.set(RAIN_PAD.x, FY + 0.01, RAIN_PAD.z);

const SPREAD = 15;
const TOP    = 12;
const FALL   = 13;
const DROP   = 0.6;
const DROPS  = 1800;

const wrap = (value: number) => value - 2 * SPREAD * Math.floor((value + SPREAD) / (2 * SPREAD));

const RAIN_IN  = 2.5;
const RAIN_OUT = 3;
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

let rainK = 0;

export function rainIntensity()
{
    return rainK;
}

function updRain(dt: number, on: boolean)
{
    rainK = on ? Math.min(1, rainK + dt / RAIN_IN) : Math.max(0, rainK - dt / RAIN_OUT);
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
let crying = false;

export function isCrying()
{
    return crying;
}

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
        tear2.m.position.set(tear2.side * (0.075 + item * 0.02), 1.03 - item * 0.2, 0.23 - item * 0.03);
    }

    const point = player.g.position;

    placePlayer();

    function placePlayer()
    {
        if (!player.moving)
        {
            // Turn to face her window, and wipe the tears with one hand, shoulders shaking.
            let dh = Math.atan2(HOUSE.x - point.x, HOUSE.z - point.z) - player.h;
            dh = Math.atan2(Math.sin(dh), Math.cos(dh));
            player.h += dh * Math.min(1, dt * 3);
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
    const on = d2xz(player.g.position, RAIN_PAD) < RAIN_PAD.r * RAIN_PAD.r;

    if (on !== crying)
    {
        crying = on;
        panel.hidden = !on;
        dressAsSinger(on);
        cryT = 0;
        sobT = 0.6;
    }

    updRain(dt, on);
    updCrying(dt);
    songK = on ? Math.min(1, songK + dt / SONG_IN) : Math.max(0, songK - dt / RAIN_OUT);
}
