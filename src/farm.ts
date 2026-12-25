import {
    BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DodecahedronGeometry, Float32BufferAttribute, Group,
    Matrix4, Mesh, MeshLambertMaterial, MeshPhongMaterial, PlaneGeometry, PointLight, Sprite, SpriteMaterial, TorusGeometry,
    TubeGeometry, type Object3D,
} from 'three';
import { showCulvert } from './casino/quay';
import { darkAtNight } from './farmWater';
import { groundPaint } from './ground/paint';
import { apart, at, Build, detail, dice, mix, quietly, shade, snowLayer, tube } from './kit';
import { C } from './palette';
import { casinoBoat, CHANNEL_X, FARM_DOOR, HALL_BOX, PATH_X, QUAY, TERRACE_Z, TERRACES } from './layout';
import {
    bambooPipe, bridge, dryingRack, farmhouse, farmhouseSnow, kerb, pebbles, rippleMaterial, rippleSheet, steppingStone, terraceStep,
    updRipples, waterWheel, wheelStand,
} from './propsFarm';
import { dryWall, foam, hillHeight, hillside, poolDamp, poolRocks, poolWater, rocks, shore, stoneLantern, tuft, wallSlab } from './propsSpring';
import { bake, canvasTex, G, mesh, scene, sky, type Part } from './render';
import { amount, PAL, seasonalSnow, shelter, type Swatch } from './season';
import { FY, rand, V } from './util';
import { treeGroup } from './world';

const FARM_PLAIN_COUNT      = 14;
const FARM_STEP_COUNT       = 9;
const FARM_STEP_COUNT_2     = 4;
const FARM_STEAM_COUNT      = 14;
const FARM_STEP_COUNT_3     = 76;
const FARM_STEP_COUNT_4     = 26;
const FARM_THRESHOLD        = 2.6;
const FARM_WHEEL_LO_COUNT   = 8;
const FARM_WHEEL_LO_COUNT_2 = 4;
const FARM_SHEAVES_COUNT    = 6;

const ZC    = (TERRACE_Z.z0 + TERRACE_Z.z1) / 2;
const DEPTH = TERRACE_Z.z1 - TERRACE_Z.z0;

function piece(x: number, z: number)
{
    const group = new Group();
    group.position.set(x, 0, z);
    group.visible = false;
    scene.add(group);

    return group;
}

function put<Item extends Object3D>({ group, object, x, y, z, into = group }: { group: Group; object: Item; x: number; y: number; z: number; into?: Object3D })
{
    object.position.set(x - group.position.x, y, z - group.position.z);
    into.add(object);

    return object;
}

function lowOf(group: Group)
{
    const lo = quietly(() => new Group());
    group.add(lo);

    return lo;
}

// Adds what's drawn only on High to `to`, built off the game's luck, and shows it instead of `low`.
function high(to: Object3D, build: () => Object3D, low: Object3D | null)
{
    const object = quietly(build);
    to.add(object);
    detail(low, object);

    return object;
}

const STEAMY: Swatch = [1.5, 1, 0.75, 1.1];
const WHITE          = new Color(0xFFFFFF);

const pondMat   = darkAtNight(new MeshPhongMaterial({ color: 0x5FB1B4, specular: 0xFFFFFF, shininess: 80, transparent: true, opacity: .92 }));
const fallMat   = darkAtNight(new MeshLambertMaterial({ color: 0xBFEFFF, transparent: true, opacity: .7, emissive: 0x204050 }));
const streamMat = darkAtNight(new MeshLambertMaterial({ color: 0x8FD3E8, emissive: 0x204050 }));
// High: the same water, rippling (propsFarm.ts)
const [pondRipple, streamRipple] = quietly(() => [
    darkAtNight(rippleMaterial({ color: 0x5FB1B4, specular: 0xFFFFFF, shininess: 80, transparent: true, opacity: .92 })),
    darkAtNight(rippleMaterial({ color: 0x8FD3E8, emissive: 0x204050, specular: 0x203038, shininess: 30 }, 0.008)),
]);

function sheet({ width, distance, meshPhongMaterial, cell = 0.4 }: { width: number; distance: number; meshPhongMaterial: MeshPhongMaterial; cell?: number })
{
    const mesh2 = new Mesh(rippleSheet(width, distance, cell), meshPhongMaterial);
    mesh2.rotation.x = -Math.PI / 2;
    mesh2.receiveShadow = true;

    return mesh2;
}

const terracePieces = TERRACES.map((time, i) =>
{
    const width = time.x1 - time.x0;
    const cx    = (time.x0 + time.x1) / 2;
    const below = i ? TERRACES[i - 1].top : 0;
    const group = piece(cx, ZC);
    const lo    = lowOf(group);
    put({ group, object: mesh({ geo: new BoxGeometry(width, time.top, DEPTH), material: 0x8B6B47, x: 0, y: 0, z: 0, cast: true }), x: cx, y: time.top / 2, z: ZC, into: lo });
    put({ group, object: mesh({ geo: new BoxGeometry(0.22, time.top + 0.14, DEPTH + 0.2), material: 0x8E979E, x: 0, y: 0, z: 0, cast: true }), x: time.x1, y: (time.top + 0.14) / 2, z: ZC, into: lo });
    const ridges: Part[] = [
        { geo: G.box, at: [0, time.top + 0.08, -DEPTH / 2], scale: [width, 0.16, 0.24] },
        { geo: G.box, at: [0, time.top + 0.08, DEPTH / 2], scale: [width, 0.16, 0.24] },
        { geo: G.box, at: [-width / 2 + 0.12, time.top + 0.08, 0], scale: [0.24, 0.16, DEPTH] },
    ];
    lo.add(mesh({ geo: bake(ridges), material: 0x7A5A3A, x: 0, y: 0, z: 0, cast: true }));
    const pond = new Mesh(new PlaneGeometry(width - 0.5, DEPTH - 0.5), pondMat);
    pond.rotation.x = -Math.PI / 2;
    pond.receiveShadow = true;
    put({ group, object: pond, x: cx - 0.05, y: time.top + 0.07, z: ZC, into: lo });

    // water spilling over the stone face to the terrace below (the bottom one drains under the path)
    if (i)
    {
        put({ group, object: mesh({ geo: new BoxGeometry(0.08, time.top - below + 0.1, 0.9), material: fallMat }), x: time.x1 + 0.15, y: (time.top + below) / 2 + 0.05, z: ZC });
    }

    // High: the step rounded, walled with rounded stones, its ridges like packed mud, and its water rippling
    high(group, () =>
    {
        const hi    = new Group();
        const water = sheet({ width: width - 0.5, distance: DEPTH - 0.5, meshPhongMaterial: pondRipple });
        water.position.set(-0.05, time.top + 0.07, 0);
        hi.add(terraceStep(width, time.top, DEPTH).mesh(), water);

        return hi;
    }, lo);

    return group;
});

// ---------- hillside and hot spring ----------
const HILL   = { x0: -37, x1: TERRACES[2].x0 - 0.05, z0: -6.0, z1: 12.0, y: 2.4 };
const SPRING = { x: -29.6, z: 0.8 };

const POOL = { rx: 1.85, rz: 1.5 };

const LANTERN = { x: SPRING.x + Math.cos(2.3) * (POOL.rx + 0.8), z: SPRING.z + Math.sin(2.3) * (POOL.rz + 0.75) };
const hill    = piece((HILL.x0 + HILL.x1) / 2, (HILL.z0 + HILL.z1) / 2);
const hillLo  = lowOf(hill);

const steam: { s: Sprite; t: number; a: number; r: number }[] = [];
const STEAM_LIFE                                              = 4.2;

export const springLamp = new PointLight(0xFFB46A, 0, 12, 1.7);
springLamp.position.set(LANTERN.x, HILL.y + 2.4, LANTERN.z);

const lanternGlow = apart(() => new MeshLambertMaterial({ color: 0xFFD9A0, emissive: 0xFFB46A, emissiveIntensity: 0.12 }), dice(0x5910));

{
    const cx                 = hill.position.x;
    const cz                 = hill.position.z;
    const height             = HILL;
    const sx                 = SPRING.x - cx;
    const sz                 = SPRING.z - cz;
    const { rx: RX, rz: RZ } = POOL;

    const wallH    = (z: number) => hillHeight(height, height.x1, z);
    const ZA       = height.z0 - 0.4;
    const ZB       = height.z1 + 0.95;
    const callback = dice(0x5912);

    // the hillside itself: banks that slope and wander, a top that's never quite flat or one colour
    const lawn = groundPaint(PAL.lawn);
    lawn.vertexColors = true;
    hill.add(mesh({ geo: hillside({ hill: height, cx, cz, flat: { x: SPRING.x, z: SPRING.z, r: 2.6 } }), material: lawn }));
    // Low: a plain wall as high as the hill, running down with its banks at both ends
    hillLo.add(mesh({ geo: wallSlab({ z0: ZA, z1: ZB, zc: cz, thick: 0.25, callback: wallH }), material: 0xA9B3BA, x: height.x1 - cx, y: 0, z: 0, cast: true }));
    // Low: fourteen plain rocks along the pool's shore, big and small
    const plain: Part[] = [];
    const rock          = new DodecahedronGeometry(0.42);
    const ld            = dice(0x5913);

    for (let i = 0; i < FARM_PLAIN_COUNT; i++)
    {
        const angle  = 0.32 + (i + ld() * 0.5) / 14 * (Math.PI * 2 - 0.6);
        const factor = 0.65 + ld() * 0.85;
        const radius = shore(angle) + 0.07 * factor;
        plain.push({ geo: rock, at: [sx + Math.cos(angle) * RX * radius, height.y + 0.1 * factor, sz + Math.sin(angle) * RZ * radius], rot: [0, ld() * 6, 0], scale: [factor, 0.6 * factor, factor * (0.8 + ld() * 0.3)] });
    }

    hillLo.add(mesh({ geo: bake(plain), material: 0x8A949C, x: 0, y: 0, z: 0, cast: true }));
    // the pool: an uneven shore, deep in the middle and pale in the shallows
    const WY    = height.y + 0.04;
    const water = poolWater({ rx: RX, rz: RZ, deep: mix(0x5FB1B4, C.sea, 0.4), mid: 0x5FB1B4, rim: mix(0x7FD6D2, 0xFFFFFF, 0.3), callback: dice(0x591B) });
    const still = mesh({ geo: water, material: darkAtNight(new MeshPhongMaterial({ vertexColors: true, specular: mix(0x203038, 0xFFFFFF, 0.24), shininess: 24 })) });
    still.rotation.x = -Math.PI / 2;
    still.position.set(sx, WY, sz);
    hillLo.add(still);
    // a bamboo pipe from the pool's edge out over the wall, tipped down a little toward the top terrace
    const PIPE = { x0: SPRING.x + RX * 0.9, x1: height.x1 + 0.5, y: height.y + 0.3, r: 0.085 };
    const len  = PIPE.x1 - PIPE.x0;
    const tilt = Math.atan2(0.14, len);
    const pipe = mesh({ geo: G.cyl, material: 0x7FA650, x: 0, y: 0, z: 0, cast: true });
    pipe.scale.set(PIPE.r, len, PIPE.r);
    pipe.rotation.z = Math.PI / 2 - tilt;
    put({ group: hill, object: pipe, x: (PIPE.x0 + PIPE.x1) / 2, y: PIPE.y, z: SPRING.z, into: hillLo });
    // and a thread of water falling from its mouth to the paddy
    const paddy = TERRACES[2].top + 0.07;
    const mouth = V(PIPE.x1 - cx, PIPE.y - 0.08, sz);
    const drop  = Array.from({ length: 7 }, (_, i) => V(mouth.x + 0.34 * i / 6, mouth.y - (mouth.y - paddy) * (i / 6) ** 2, sz));
    hill.add(mesh({ geo: new TubeGeometry(new CatmullRomCurve3(drop), 10, 0.035, 5), material: fallMat }));
    // the pines, at the back of the hill and by the shore
    const sp: [number, number, number][] = [];

    for (let i = 0; i < FARM_STEP_COUNT; i++)
    {
        sp.push([rand(HILL.x0 + 1, HILL.x0 + 4.5) - cx, rand(HILL.z0 + 1, HILL.z1 - 1) - cz, rand(.8, 1.2)]);
    }

    for (let i = 0; i < FARM_STEP_COUNT_2; i++)
    {
        sp.push([rand(-33.5, -32) - cx, rand(HILL.z0 + 1, HILL.z0 + 3) - cz, rand(.8, 1.1)]);
    }

    const pines = treeGroup(sp);
    pines.position.y = HILL.y;
    hill.add(pines);
    // the steam: soft puffs, from all over the water
    const puff = canvasTex(64, 64, (context, width, height2) =>
    {
        const gr = context.createRadialGradient(32, 32, 2, 32, 32, 30);
        gr.addColorStop(0, 'rgba(255,255,255,.9)');
        gr.addColorStop(0.5, 'rgba(255,255,255,.35)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        context.fillStyle = gr;
        context.fillRect(0, 0, width, height2);
    });

    for (let i = 0; i < FARM_STEAM_COUNT; i++)
    {
        const sprite = new Sprite(new SpriteMaterial({ map: puff.tex, transparent: true, depthWrite: false, opacity: 0 }));
        put({ group: hill, object: sprite, x: SPRING.x, y: HILL.y, z: SPRING.z });
        steam.push({ s: sprite, t: i / 14 * STEAM_LIFE, a: callback() * Math.PI * 2, r: Math.sqrt(callback()) * 0.8 });
    }

    // (the scenery's dice, as many as the old hill's High took, so what's built after looks the same)
    quietly(() =>
    {
        for (let i = 0; i < FARM_STEP_COUNT_3; i++)
        {
            Math.random();
        }
    });

    apart(() =>
    {
        const lamp = at({ x: LANTERN.x - cx, y: height.y - 0.02, z: LANTERN.z - cz, ry: 0.5 });
        // Low: the lantern in one piece, its panes painted on
        const lowLamp = new Build();
        stoneLantern({ build: lowLamp, glow: lowLamp, matrix: lamp, snow: new Build() });
        hillLo.add(lowLamp.mesh());

        // High: damp ground round the pool
        const hi     = new Group();
        const second = new Build();
        const green  = new Build();
        const glow   = new Build();
        const snow   = new Build();
        const pool   = rocks();
        const wet    = new Mesh(poolDamp(RX, RZ), new MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
        wet.position.set(sx, height.y + 0.014, sz);
        wet.receiveShadow = true;
        // boulders of all sizes along its shore, mossy (snow on them in winter), but for where the pipe leaves it
        poolRocks({ into: pool, rx: RX, rz: RZ, y: height.y, callback: dice(0x5915), gap: { a: 0, w: 0.16 } });
        second.addAll(pool.rock, at({ x: sx, y: 0, z: sz }));
        snow.addAll(pool.snow, at({ x: sx, y: 0, z: sz }));
        // a dry-stone wall holding the hill up over the top terrace, long grass on its cap and in its joints
        applyFace();

        addRippling();

        function applyFace()
        {
            const face      = at({ x: height.x1 + 0.055 - cx, y: 0, z: -cz });
            const wall      = new Build();
            const wallGreen = new Build();

            const behind = (z: number) => z > TERRACE_Z.z0 + 0.25 && z < TERRACE_Z.z1 - 0.25 ? TERRACES[2].top - 0.05 : 0;
            dryWall({ build: wall, green: wallGreen, z0: ZA, z1: ZB, callback: wallH, callback2: dice(0x5916), hidden: behind });
            second.addAll(wall, face);
            green.addAll(wallGreen, face);

            // tufts of long grass here and there on top, and round the pool
            for (let i = 0; i < FARM_STEP_COUNT_4; i++)
            {
                const x = height.x0 + 0.6 + callback() * (height.x1 - height.x0 - 1.2);
                const z = height.z0 + 0.8 + callback() * (height.z1 - height.z0 - 1.4);

                if (Math.hypot(x - SPRING.x, z - SPRING.z) < FARM_THRESHOLD)
                {
                    continue;
                }

                tuft({ build: green, x: x - cx, y: hillHeight(height, x, z) - 0.02, z: z - cz, height: 0.24 + callback() * 0.2, callback });
            }
        }

        function addRippling()
        {
            for (let i = 0; i < FARM_STEP_COUNT; i++)
            {
                const first   = 0.5 + callback() * 5.3;
                const factor2 = shore(first) + 0.32 + callback() * 0.35;
                tuft({ build: green, x: sx + Math.cos(first) * RX * factor2, y: height.y - 0.02, z: sz + Math.sin(first) * RZ * factor2, height: 0.3 + callback() * 0.3, callback });
            }

            // the water rippling
            const rippling = new Mesh(water, darkAtNight(rippleMaterial({ vertexColors: true, specular: mix(0x203038, 0xFFFFFF, 0.24), shininess: 24 }, 0.008)));
            rippling.rotation.x = -Math.PI / 2;
            rippling.position.set(sx, WY, sz);
            rippling.receiveShadow = true;
            // the pipe jointed, on crossed stakes at the wall; foam where its water lands
            second.addAll(bambooPipe(len, PIPE.r, 0.32), new Matrix4().makeRotationZ(-tilt).setPosition((PIPE.x0 + PIPE.x1) / 2 - cx, PIPE.y, sz));

            for (const scale2 of [-1, 1])
            {
                second.add({ geo: tube({ top: 0.025, bottom: 0.03, height: 0.5, sides: 6 }), color: 0x8A6A3A, x: height.x1 - 0.45 - cx, y: height.y + 0.13, z: sz + scale2 * 0.06, rot: [scale2 * 0.35, 0, 0] });
            }

            const fm = new Build();
            foam(fm, callback, 0.2);
            second.addAll(fm, at({ x: mouth.x + 0.36, y: paddy, z: sz }));
            // the lantern, its paper panes lit by the glow
            stoneLantern({ build: second, glow, matrix: lamp, snow });
            // (the grass is the lawn's colour through the year, a little darker out of winter)
            const grass = seasonalSnow([PAL.lawn[0], shade(PAL.lawn[1], 0.9), shade(PAL.lawn[2], 0.9), shade(PAL.lawn[3], 0.9)]);
            hi.add(wet, rippling, second.mesh(), glow.mesh({ cast: false, material: lanternGlow }), snowLayer(snow.mesh({ cast: false })), green.mesh({ cast: false, material: grass }));
            hill.add(hi);
            detail(hillLo, hi);
        }
    }, dice(0x5911));
}

// ---------- farmhouse, water wheel, drying racks ----------
const HOUSE   = { x: -18.6, z: 9.8 };
const house   = piece(HOUSE.x, HOUSE.z);
const houseLo = lowOf(house);
let wheel: Group;

{
    const at = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
    houseLo.add(mesh({ geo: new BoxGeometry(4.2, 1.9, 3.0), material: 0xEDE2CB, x: 0, y: 0.95, z: 0, cast: true }));
    const posts: Part[] = [];

    for (const [x, z] of [[-2.1, -1.5], [2.1, -1.5], [-2.1, 1.5], [2.1, 1.5]])
    {
        posts.push({ geo: G.box, at: at(x, 0.95, z), scale: [0.18, 1.9, 0.18] });
    }

    posts.push({ geo: G.box, at: at(0.8, 0.65, -1.52), scale: [0.9, 1.3, 0.06] });
    houseLo.add(mesh({ geo: bake(posts), material: 0x5B3A26, x: 0, y: 0, z: 0, cast: true }));
    // a steep thatched roof, just wider than the house, with snow on its peak in winter
    const thatch = mesh({ geo: new CylinderGeometry(0, 3.0, 1.9, 4), material: 0xB8894A, x: 0, y: 2.85, z: 0, cast: true });
    thatch.rotation.y = Math.PI / 4;
    thatch.scale.set(1.05, 1, 0.8);
    houseLo.add(thatch);
    const cap = mesh({ geo: new CylinderGeometry(0, 1.5, 0.95, 4), material: seasonalSnow([0xFFFFFF, 0xB8894A, 0xB8894A, 0xB8894A]), x: 0, y: 3.33, z: 0 });
    cap.rotation.y = Math.PI / 4;
    cap.scale.set(1.05, 1, 0.8);
    houseLo.add(cap);

    wheel = new Group();
    wheel.position.set(3.3, 1.05, -0.4);
    house.add(wheel);
    const wheelLo = lowOf(wheel);
    wheelLo.add(mesh({ geo: new TorusGeometry(1.0, 0.07, 6, 20), material: 0x6B4A2E, x: 0, y: 0, z: 0, cast: true }));

    for (let i = 0; i < FARM_WHEEL_LO_COUNT; i++)
    {
        const first = i / 8 * Math.PI * 2;
        const point = mesh({ geo: new BoxGeometry(0.5, 0.08, 0.42), material: 0x7A5A3A, x: Math.cos(first) * 1.02, y: Math.sin(first) * 1.02, z: 0, cast: true });
        point.rotation.z = first;
        wheelLo.add(point);

        if (i < FARM_WHEEL_LO_COUNT_2)
        {
            const mesh2 = mesh({ geo: G.box, material: 0x6B4A2E, x: 0, y: 0, z: 0, cast: true });
            mesh2.scale.set(2, 0.07, 0.07);
            mesh2.rotation.z = first;
            wheelLo.add(mesh2);
        }
    }

    const hub = mesh({ geo: new CylinderGeometry(0.16, 0.16, 0.5, 10), material: 0x5B3A26, x: 0, y: 0, z: 0, cast: true });
    hub.rotation.x = Math.PI / 2;
    wheelLo.add(hub);
    const axle = mesh({ geo: new CylinderGeometry(0.06, 0.06, 1.0, 8), material: 0x3C2A1C, x: 3.3, y: 1.05, z: -0.4 });
    axle.rotation.x = Math.PI / 2;
    houseLo.add(axle);

    for (const scale2 of [-1, 1])
    {
        const post = mesh({ geo: G.box, material: 0x5B3A26, x: 3.3, y: 0.55, z: -0.4 + scale2 * 0.45, cast: true });
        post.scale.set(0.12, 1.1, 0.12);
        houseLo.add(post);
    }

    high(house, () =>
    {
        const hi    = new Group();
        const stand = wheelStand(1.05).mesh();
        stand.position.set(3.3, 0, -0.4);
        hi.add(farmhouse().mesh(), snowLayer(farmhouseSnow().mesh({ cast: false })), stand);

        return hi;
    }, houseLo);
    high(wheel, () => waterWheel().mesh(), wheelLo);
}

shelter({ x0: HOUSE.x - 2.2, x1: HOUSE.x + 2.2, z0: HOUSE.z - 1.7, z1: HOUSE.z + 1.7, top: 3.8, on: () => house.visible });
// the drying racks, south of the stream and clear of the water wheel
const racks   = piece(-14.5, 12.4);
const racksLo = lowOf(racks);

{
    const wood: Part[]    = [];
    const sheaves: Part[] = [];

    for (const z of [-1.4, 0, 1.4])
    {
        for (const x of [-1.1, 1.1])
        {
            wood.push({ geo: G.cyl, at: [x, 0.8, z], scale: [0.06, 1.6, 0.06] });
        }

        wood.push({ geo: G.cyl, at: [0, 1.4, z], rot: [0, 0, Math.PI / 2], scale: [0.05, 2.4, 0.05] });

        for (let i = 0; i < FARM_SHEAVES_COUNT; i++)
        {
            sheaves.push({ geo: new CylinderGeometry(0.12, 0.2, 0.9, 7), at: [-0.9 + i * 0.36, 1.0, z] });
        }
    }

    racksLo.add(mesh({ geo: bake(wood), material: 0x6B4A2E, x: 0, y: 0, z: 0, cast: true }));
    racksLo.add(mesh({ geo: bake(sheaves), material: 0xE0B84A, x: 0, y: 0, z: 0, cast: true }));
    // High: tapered posts braced with struts and lashed to the rails, and sheaves hung over them, bound round the middle
    high(racks, () =>
    {
        const second = new Build();
        const xs     = [0, 1, 2, 3, 4, 5].map(i => -0.9 + i * 0.36);

        for (const z of [-1.4, 0, 1.4])
        {
            second.addAll(dryingRack(1.1, 1.4, xs), at({ x: 0, y: 0, z }));
        }

        return second.mesh();
    }, racksLo);
}

// ---------- channel, path and bridge ----------
const DOOR_Z   = (FARM_DOOR.z0 + FARM_DOOR.z1) / 2;
const STREAM_Z = HOUSE.z - 0.4;
const ways     = piece(CHANNEL_X, DOOR_Z);
const waysLo   = lowOf(ways);
// Where the land ends and the sea begins (and the quay's wall, when it's there), along the channel.
const SHORE_Z = QUAY.z0;

const KERB_H = FY - 0.01;

const MOUTH    = { len: 1.5, w0: 0.6, w1: 1.9 };
const mouthMat = quietly(() => new MeshLambertMaterial({
    color:       0xBFEFF5, emissive:    0x204050, transparent: true, depthWrite:  false,
    map:         canvasTex(32, 64, (context, width, height2) =>
    {
        context.clearRect(0, 0, width, height2);

        for (let y = 0; y < height2; y++)
        {
            for (let x = 0; x < width; x++)
            {
                // the bottom row is the channel's end (the texture's v runs up from it); faded at the sides
                const progress = x / (width - 1);
                const factor2  = 1 - y / (height2 - 1);
                const side     = Math.min(1, (1 - Math.abs(2 * progress - 1)) / 0.4);
                const streak   = 0.8 + 0.2 * Math.cos(progress * Math.PI * 8);
                context.fillStyle = `rgba(255,255,255,${(0.5 * (1 - factor2) ** 1.25 * streak * side * side * (3 - 2 * side)).toFixed(3)})`;
                context.fillRect(x, y, 1, 1);
            }
        }
    }).tex,
}), dice(5));

function mouth()
{
    return quietly(() =>
    {
        const count         = 8;
        const pos: number[] = [];
        const uv: number[]  = [];
        const idx: number[] = [];

        addMouth();

        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const mesh3 = new Mesh(geo, mouthMat);
        mesh3.receiveShadow = true;
        mesh3.userData.noBatch = true;

        return mesh3;

        function addMouth()
        {
            for (let i = 0; i <= count; i++)
            {
            // it flares like a funnel: slowly at first, then wider
                const factor2 = i / count;
                const hw      = (MOUTH.w0 + (MOUTH.w1 - MOUTH.w0) * factor2 ** 1.6) / 2;
                const z       = -factor2 * MOUTH.len;
                pos.push(-hw, 0, z, hw, 0, z);
                uv.push(0, factor2, 1, factor2);

                if (i)
                {
                    idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
                }
            }
        }
    }, dice(6));
}

{
    const z0  = SHORE_Z;
    const z1  = STREAM_Z + 0.3;
    const len = z1 - z0;
    const zc  = (z0 + z1) / 2;

    const inland = { len: z1 - QUAY.z1, middle: (z1 + QUAY.z1) / 2 - DOOR_Z };

    put({ group: ways, object: mesh({ geo: new BoxGeometry(0.6, 0.06, len), material: streamMat }), x: CHANNEL_X, y: 0.03, z: zc, into: waysLo });
    const edges: Part[] = [];

    for (const scale3 of [-1, 1])
    {
        edges.push({ geo: G.box, at: [scale3 * 0.37, KERB_H / 2, inland.middle], scale: [0.14, KERB_H, inland.len] });
    }

    waysLo.add(mesh({ geo: bake(edges), material: 0x9AA4AC, x: 0, y: 0, z: 0, cast: true }));
    // the stream from the water wheel to the channel
    const sx0 = HOUSE.x + 2.6;
    const sx1 = CHANNEL_X - 0.3;
    put({ group: ways, object: mesh({ geo: new BoxGeometry(sx1 - sx0, 0.06, 0.5), material: streamMat }), x: (sx0 + sx1) / 2, y: 0.03, z: STREAM_Z, into: waysLo });
    // stepping stones along the bottom terrace, raised a little off the snow
    const stones: Part[] = [];
    const px             = (PATH_X.x0 + PATH_X.x1) / 2;

    for (let z = TERRACE_Z.z0 - 0.3; z < TERRACE_Z.z1 + 1.2; z += 1.0)
    {
        stones.push({ geo: G.cyl, at: [px + rand(-.08, .08) - CHANNEL_X, 0.05, z - DOOR_Z], rot: [0, rand(0, 3), 0], scale: [0.42, 0.1, 0.36] });
    }

    waysLo.add(mesh({ geo: bake(stones), material: 0xB9C2C9, x: 0, y: 0, z: 0, cast: true }));
    // the bridge over the channel to the farm door, level with the restaurant's floor
    const bx0 = PATH_X.x1 - 0.2;
    const bx1 = HALL_BOX.x0;
    const bw  = bx1 - bx0;
    const bd  = FARM_DOOR.z1 - FARM_DOOR.z0;
    put({ group: ways, object: mesh({ geo: new BoxGeometry(bw, 0.14, bd), material: 0xB0724A, x: 0, y: 0, z: 0, cast: true }), x: (bx0 + bx1) / 2, y: FY - 0.07, z: DOOR_Z, into: waysLo });
    const rails: Part[] = [];

    for (const scale4 of [-1, 1])
    {
        rails.push({ geo: G.box, at: [(bx0 + bx1) / 2 - CHANNEL_X, FY + 0.45, scale4 * (bd / 2 - 0.04)], scale: [bw, 0.08, 0.08] });
    }

    for (const scale5 of [-1, 1])
    {
        for (const x of [bx0 + 0.1, bx1 - 0.1])
        {
            rails.push({ geo: G.box, at: [x - CHANNEL_X, FY + 0.22, scale5 * (bd / 2 - 0.04)], scale: [0.08, 0.45, 0.08] });
        }
    }

    waysLo.add(mesh({ geo: bake(rails), material: 0x8A5A3B, x: 0, y: 0, z: 0, cast: true }));
    // where it runs out into the sea: a faint fan of its paler water on the flat sea (on High, over the swell)
    put({ group: ways, object: mouth(), x: CHANNEL_X, y: 0.016, z: SHORE_Z, into: waysLo });

    high(ways, () =>
    {
        const hi      = new Group();
        const second  = new Build();
        const small   = new Build();
        const channel = sheet({ width: 0.6, distance: len, meshPhongMaterial: streamRipple, cell: 0.3 });
        channel.position.set(0, 0.055, zc - DOOR_Z);
        const stream = sheet({ width: sx1 - sx0, distance: 0.5, meshPhongMaterial: streamRipple, cell: 0.3 });
        stream.position.set((sx0 + sx1) / 2 - CHANNEL_X, 0.055, STREAM_Z - DOOR_Z);

        for (const scale6 of [-1, 1])
        {
            second.addAll(kerb({ len: inland.len, width: 0.14, height: KERB_H, color: 0x9AA4AC }), at({ x: scale6 * 0.37, y: 0, z: inland.middle }));
        }

        small.addAll(pebbles(sx1 - sx0 - 0.4, 0.5), at({ x: (sx0 + sx1) / 2 - CHANNEL_X, y: 0, z: STREAM_Z - DOOR_Z }));

        for (const stone of stones)
        {
            const [sx, , sz] = stone.scale!;
            second.addAll(steppingStone(sx, sz), at({ x: stone.at[0], y: 0, z: stone.at[2], ry: stone.rot![1] }));
        }

        second.addAll(bridge({ width: bw, distance: bd, top: FY, posts: [-bw / 2 + 0.1, bw / 2 - 0.1], railY: FY + 0.45 }), at({ x: (bx0 + bx1) / 2 - CHANNEL_X, y: 0, z: 0 }));
        hi.add(second.mesh(), small.mesh({ cast: false }), channel, stream, put({ group: ways, object: mouth(), x: CHANNEL_X, y: 0.112, z: SHORE_Z, into: hi }));

        return hi;
    }, waysLo);
}

// The channel's edge from the quay's wall to the sea. They'd show between the quay's boards, so it's there only until the quay is.
const seaEdges = apart(() =>
{
    const edges       = new Group();
    const len         = QUAY.z1 - SHORE_Z;
    const low: Part[] = [];
    const stones      = new Build();
    edges.position.z = (SHORE_Z + QUAY.z1) / 2 - DOOR_Z;

    for (const side of [-1, 1])
    {
        low.push({ geo: G.box, at: [side * 0.37, KERB_H / 2, 0], scale: [0.14, KERB_H, len] });
        stones.addAll(kerb({ len, width: 0.14, height: KERB_H, color: 0x9AA4AC }), at({ x: side * 0.37, y: 0, z: 0 }));
    }

    const plain = mesh({ geo: bake(low), material: 0x9AA4AC, x: 0, y: 0, z: 0, cast: true });
    const fine  = stones.mesh();
    detail(plain, fine);
    edges.add(plain, fine);

    return edges;
}, dice(7));
ways.add(seaEdges);

export const farmPieces = [ways, ...terracePieces, hill, house, racks];

export function showFarm()
{
    farmPieces.forEach(group =>
    {
        group.visible = true;
    });
    scene.add(springLamp);
}

export function updFarm(dt: number)
{
    if (!hill.visible)
    {
        return;
    }

    seaEdges.visible = !casinoBoat.open;
    showCulvert();
    updRipples(dt);
    wheel.rotation.z += dt * 0.8;

    const thick = amount(STEAMY);
    const lit   = springLamp.intensity / 9;

    for (const point2 of steam)
    {
        point2.t = (point2.t + dt) % STEAM_LIFE;
        const factor2 = point2.t / STEAM_LIFE;
        const sprite2 = point2.s;
        sprite2.position.set(SPRING.x - hill.position.x + Math.cos(point2.a) * point2.r * 1.7 + Math.sin(point2.t * 0.9 + point2.a) * 0.25 + factor2 * factor2 * 0.9,
            HILL.y + 0.25 + factor2 * 3.4, SPRING.z - hill.position.z + Math.sin(point2.a) * point2.r * 1.35 + Math.cos(point2.t * 0.7 + point2.a) * 0.2);
        sprite2.scale.setScalar(0.9 + factor2 * 2.4);
        sprite2.material.opacity = 0.34 * thick * Math.sin(Math.min(1, factor2 * 4) * Math.PI / 2) * (1 - factor2) ** 1.3;
        // (it takes the dusk's light, rather than standing out white against it)
        sprite2.material.color.copy(sky.bg).lerp(WHITE, 0.55 - 0.2 * lit);
    }

    lanternGlow.emissiveIntensity = 0.12 + 0.88 * lit;
}
