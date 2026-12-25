import { BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry } from 'three';
import { apart, at, Build, dice, rbox, seasonLayer, snowLayer } from './kit';
import { EAST_DOOR, FARM_DOOR, GATE_W, KIOSK_BOOTH } from './layout';
import { floorBoards, goldenTips, HALL, kerb as kerbRun, niwaki, norenRod, post as hallPost, signBoard, steppingStone, torii, toro } from './propsHall';
import { bake, canvasTex, FONT, G, mat, mesh, scene, type Part } from './render';
import { FY, rand, type XZ } from './util';
import { amount, PAL, seasonal, seasonalSnow, shelter, SNOWY, type Swatch } from './season';
import { BOARD_SIDE, FADE_FACTOR_THRESHOLD, FADE_FACTOR_THRESHOLD_2, HALL_STONES_COUNT, KERB_H, KIOSK, MID, NEAR_POINT2_X_THRESHOLD, NEAR_POINT2_Z_LIMIT, NOREN_STEP_COUNT, STONE_LAMP, UPD_ROOF_M_OPACITY_THRESHOLD, X0, X1, Z0, Z1, boards, floor, frame, hiLo, lamps, lanterns, lanternsHigh, piece, put, roof, roofMat, shojiHigh, shojiWall, signTex, slabs, slopeHigh, tips, type Fader, walls } from './hallBuilding';

export { KIOSK, glowMats, lamps } from './hallBuilding';

{
    const wall = ({ width, height, depth: distance, x, z }: { width: number; height: number; depth: number; x: number; z: number }) => shojiWall({ group: walls, width, height, depth: distance, x, z });
    // tall at the back (west), with the farm door; low elsewhere so the inside stays in view
    wall({ width: 0.18, height: 3.0, depth: FARM_DOOR.z0 - Z0, x: X0, z: (Z0 + FARM_DOOR.z0) / 2 });
    wall({ width: 0.18, height: 3.0, depth: Z1 - FARM_DOOR.z1, x: X0, z: (FARM_DOOR.z1 + Z1) / 2 });

    for (const scale3 of [-1, 1])
    {
        wall({ width: X1 - 7.9, height: 0.75, depth: 0.18, x: scale3 * (7.9 + X1) / 2, z: Z0 });
    }

    // the east wall: open to the takeout kiosk's booth at its north end, and a door for the path to her house
    const win = KIOSK_BOOTH.z1;
    wall({ width: 0.18, height: 0.75, depth: EAST_DOOR.z0 - win, x: X1, z: (win + EAST_DOOR.z0) / 2 });
    wall({ width: 0.18, height: 0.75, depth: Z1 - EAST_DOOR.z1, x: X1, z: (EAST_DOOR.z1 + Z1) / 2 });
    const fw = X1 - GATE_W - 0.4;

    for (const scale4 of [-1, 1])
    {
        wall({ width: fw, height: 0.65, depth: 0.18, x: scale4 * (GATE_W + 0.4 + fw / 2), z: Z1 });
    }

    // the farm door's frame
    const door: Part[] = [];

    for (const z of [FARM_DOOR.z0, FARM_DOOR.z1])
    {
        door.push({ geo: G.box, at: [X0, FY + 1.6, z - MID], scale: [0.26, 3.2, 0.16] });
    }

    door.push({ geo: G.box, at: [X0, FY + 3.1, (FARM_DOOR.z0 + FARM_DOOR.z1) / 2 - MID], scale: [0.26, 0.2, FARM_DOOR.z1 - FARM_DOOR.z0 + 0.16] });
    walls.add(mesh({ geo: bake(door), material: 0x5B3424, x: 0, y: 0, z: 0, cast: true }));
    // High: the shoji in wooden frames with a real lattice, and the door's frame rounded, its lintel capped
    hiLo({ group: walls, build: () =>
    {
        const group  = new Group();
        const build2 = new Build();
        const zm     = (FARM_DOOR.z0 + FARM_DOOR.z1) / 2 - MID;
        const dw     = FARM_DOOR.z1 - FARM_DOOR.z0;
        shojiHigh(walls, group);

        for (const z of [FARM_DOOR.z0, FARM_DOOR.z1])
        {
            build2.add({ geo: rbox({ width: 0.26, height: 3.2, depth: 0.16, radius: 0.035 }), color: HALL.frame, x: X0, y: FY + 1.6, z: z - MID });
        }

        build2.add({ geo: rbox({ width: 0.26, height: 0.2, depth: dw + 0.16, radius: 0.035 }), color: HALL.frame, x: X0, y: FY + 3.1, z: zm });
        build2.add({ geo: rbox({ width: 0.34, height: 0.06, depth: dw + 0.5, radius: 0.025 }), color: HALL.beam, x: X0, y: FY + 3.23, z: zm });
        group.add(build2.mesh());

        return group;
    } });
}

// ---------- the gate ----------
const gate = piece(0, Z1 + 0.4);

{
    const z             = Z1 + 0.4;
    const parts: Part[] = [];

    for (const scale5 of [-1, 1])
    {
        parts.push({ geo: G.cyl, at: [scale5 * (GATE_W + 0.15), FY + 2.0, 0], scale: [0.2, 4.0, 0.2] });
    }

    parts.push({ geo: G.box, at: [0, FY + 4.05, 0], scale: [GATE_W * 2 + 2.0, 0.3, 0.42] });
    gate.add(mesh({ geo: bake(parts), material: 0xC0392B, x: 0, y: 0, z: 0, cast: true }));
    put({ group: gate, object: mesh({ geo: new BoxGeometry(GATE_W * 2 + 1.0, 0.2, 0.3), material: 0x2B1A14, x: 0, y: 0, z: 0, cast: true }), x: 0, y: FY + 3.55, z });
    const sign = new Mesh(new PlaneGeometry(3.4, 0.85), new MeshBasicMaterial({ map: signTex({ width: 512, height: 128, bg: '#8E2B2B', text: '鮨  Floe Sushi', size: 66 }), transparent: true }));
    put({ group: gate, object: sign, x: 0, y: FY + 3.0, z: z + 0.22 });
    const noren = canvasTex(256, 128, (context, width, height) =>
    {
        for (let i = 0; i < NOREN_STEP_COUNT; i++)
        {
            context.fillStyle = '#1F3A5F';
            context.fillRect(i * 64 + 2, 0, 60, height);
        }

        context.fillStyle = '#F7F1E3';
        context.font = `800 64px ${FONT}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText('すし', width / 2, height / 2 + 6);
    });
    const cloth                                            = put({ group: gate, object: new Mesh(new PlaneGeometry(GATE_W * 2 - 0.2, 0.9), new MeshLambertMaterial({ map: noren.tex, transparent: true, side: DoubleSide })), x: 0, y: FY + 2.4, z });
    const big: [number, number, number, number, boolean][] = [[-(GATE_W + 0.95), FY + 2.4, z + 0.3, 2.1, true], [GATE_W + 0.95, FY + 2.4, z + 0.3, 2.1, true]];
    lanterns(gate, big);

    hiLo({ group: gate, build: () =>
    {
        const group  = new Group();
        const snow   = new Build();
        const build2 = torii((GATE_W + 0.15) * 2, FY, snow);
        build2.addAll(signBoard(3.25, 0.72), at({ x: 0, y: FY + 3.0, z: 0.22 }));
        build2.addAll(norenRod(GATE_W * 2 + 0.3), at({ x: 0, y: FY + 2.88, z: 0 }));

        for (const [x, y] of big)
        {
            build2.add({ geo: G.box, color: HALL.ink, x, y: y + 1.08, z: 0.3, rot: null, scale: [0.016, 0.9, 0.016] });
            build2.add({ geo: rbox({ width: 0.06, height: 0.06, depth: 0.22, radius: 0.02 }), color: HALL.ink, x, y: FY + 3.93, z: 0.25 });
        }

        lanternsHigh(gate, group, big);
        group.add(build2.mesh(), snowLayer(snow.mesh({ cast: false })));

        return group;
    }, keep: [sign, cloth] });
}

// ---------- the garden ----------
const GARDEN_Z = 18.4;
const garden   = piece(0, GARDEN_Z);

const PINES          = [[-8.4, 22.9], [8.6, 21.9], [-8.4, 16.8], [8.6, 17.0]];
const AUTUMN: Swatch = [0, 0, 0, 1];
const PINE_PAINT     = apart(() => ({ trunk: mat(0x7A5236), pads: seasonal(PAL.pine), drift: seasonalSnow(PAL.drift) }), dice(0xC10D));

{
    // two stone lanterns either side of a stepping-stone path down to the street
    for (const x of [-3.4, 3.4])
    {
        const group = new Group();
        put({ group: garden, object: group, x, y: 0, z: 17.8 });
        group.add(mesh({ geo: new BoxGeometry(0.7, 0.2, 0.7), material: 0x9AA4AC, x: 0, y: 0.1, z: 0, cast: true }));
        const point = mesh({ geo: G.cyl, material: 0xA7B0B8, x: 0, y: 0.6, z: 0, cast: true });
        point.scale.set(0.16, 0.8, 0.16);
        group.add(point);
        group.add(mesh({ geo: new BoxGeometry(0.55, 0.42, 0.55), material: STONE_LAMP, x: 0, y: 1.2, z: 0, cast: true }));
        const mesh3 = mesh({ geo: G.cone, material: 0x8A949C, x: 0, y: 1.62, z: 0, cast: true });
        mesh3.scale.set(0.62, 0.42, 0.62);
        mesh3.rotation.y = Math.PI / 4;
        group.add(mesh3);
    }

    const stones: Part[] = [];

    for (let i = 0; i < HALL_STONES_COUNT; i++)
    {
        stones.push({ geo: G.cyl, at: [rand(-0.3, 0.3), 0.04, Z1 + 1.4 + i * 0.95 - GARDEN_Z], rot: [0, rand(0, 3), 0], scale: [rand(.42, .55), 0.08, rand(.38, .5)] });
    }

    garden.add(mesh({ geo: bake(stones), material: 0xB9C2C9, x: 0, y: 0, z: 0, cast: true }));
    // little pines in the corners, dressed for the season like the big ones
    const pines: Part[] = [];
    const snow: Part[]  = [];

    for (const [x, z] of PINES)
    {
        pines.push({ geo: G.cone, at: [x, 0.55, z - GARDEN_Z], scale: [0.55, 1.1, 0.55] });
        snow.push({ geo: G.cone, at: [x, 0.85, z - GARDEN_Z], scale: [0.34, 0.5, 0.34] });
    }

    garden.add(mesh({ geo: bake(pines), material: PINE_PAINT.pads, x: 0, y: 0, z: 0, cast: true }));
    garden.add(mesh({ geo: bake(snow), material: PINE_PAINT.drift }));

    hiLo({ group: garden, build: () =>
    {
        const group2  = new Group();
        const stone   = new Build();
        const glowing = new Build();
        const cap     = new Build();

        applyStone2();

        const trunk = new Build();
        const pads  = new Build();
        const drift = new Build();
        const gold  = new Build();

        for (const [i, [x, z]] of PINES.entries())
        {
            const spot = { x, z: z - GARDEN_Z, ry: i * 1.9 + 0.4 };
            niwaki({ trunk, pads, drift, ...spot });
            goldenTips({ tips: gold, ...spot });
        }

        group2.add(stone.mesh(), glowing.mesh({ cast: false, material: STONE_LAMP }), snowLayer(cap.mesh({ cast: false })));
        group2.add(trunk.mesh({ cast: true, material: PINE_PAINT.trunk }), pads.mesh({ cast: true, material: PINE_PAINT.pads }), drift.mesh({ cast: false, material: PINE_PAINT.drift }), seasonLayer(gold.mesh({ cast: false }), AUTUMN));

        return group2;

        function applyStone2()
        {
            for (const x of [-3.4, 3.4])
            {
                const matrix = at({ x, y: 0, z: 17.8 - GARDEN_Z });
                const lit    = new Build();
                const sn     = new Build();
                stone.addAll(toro(lit, sn), matrix);
                glowing.addAll(lit, matrix);
                cap.addAll(sn, matrix);
            }

            for (const stone2 of stones)
            {
                steppingStone({ build: stone, x: stone2.at[0], z: stone2.at[2], ry: stone2.rot![1], sx: stone2.scale![0], sz: stone2.scale![2], color: 0xB9C2C9 });
            }
        }
    } });
}

// ---------- the takeout kiosk's booth (its counter is the takeout window's, in counters.ts) ----------
const { x0: KX0, x1: KX1, z0: KZ0, z1: KZ1 } = KIOSK_BOOTH;
const kiosk                                  = piece(11.4, KIOSK.z);

{

    const side     = BOARD_SIDE;
    const width    = KX1 - KX0;
    const distance = KZ1 - KZ0;
    put({ group: kiosk, object: new Mesh(new BoxGeometry(width, 0.3, distance), [side, side, boards(width, distance), side, side, side]), x: (KX0 + KX1) / 2, y: 0, z: KIOSK.z }).receiveShadow = true;
    const kerb: Part[] = [];
    const kx0          = KX0 - 0.15; // round the corner of the east wall's kerb

    for (const z of [KZ0, KZ1])
    {
        kerb.push({ geo: G.box, at: [(kx0 + KX1) / 2 - kiosk.position.x, KERB_H / 2, z - KIOSK.z], scale: [KX1 - kx0, KERB_H, 0.3] });
        shojiWall({ group: kiosk, width: KX1 - KX0 - 0.1, height: 0.75, depth: 0.18, x: (KX0 + KX1 - 0.1) / 2, z });
    }

    kiosk.add(mesh({ geo: bake(kerb), material: 0x9AA4AC, x: 0, y: 0, z: 0, cast: true }));
    const material2 = roofMat.clone();
    material2.transparent = true;
    const mesh4 = mesh({ geo: new BoxGeometry(3.0, 0.12, distance + 0.4), material: material2, x: 0, y: 0, z: 0, cast: true });
    mesh4.rotation.z = -0.25;
    put({ group: kiosk, object: mesh4, x: 11.4, y: FY + 2.7, z: KIOSK.z });
    slabs.push({ s: mesh4, m: material2, near: point2 => point2.x > NEAR_POINT2_X_THRESHOLD && point2.z > 1 && point2.z < NEAR_POINT2_Z_LIMIT, hi: [] });
    const posts: Part[] = [];

    for (const z of [KZ0, KZ1])
    {
        posts.push({ geo: G.cyl, at: [1.3, FY + 1.25, z - KIOSK.z], scale: [0.12, 2.5, 0.12] });
    }

    kiosk.add(mesh({ geo: bake(posts), material: 0x6B2E22, x: 0, y: 0, z: 0, cast: true }));
    const sign = new Mesh(new PlaneGeometry(1.9, 0.5), new MeshBasicMaterial({ map: signTex({ width: 256, height: 72, bg: '#C0392B', text: 'Takeout', size: 40 }) }));
    sign.rotation.y = Math.PI / 2;
    put({ group: kiosk, object: sign, x: 12.75, y: FY + 2.25, z: KIOSK.z });
    // High: as the restaurant's, its boards, kerb, shoji, tiled roof and posts; a board behind the sign
    const roofSlab = slabs[slabs.length - 1];
    hiLo({ group: kiosk, build: () =>
    {
        const group2 = new Group();
        const build2 = new Build();
        const ox     = kiosk.position.x;

        for (const z of [KZ0, KZ1])
        {
            kerbRun({ build: build2, width: KX1 - kx0, depth: 0.3, height: KERB_H, x: (kx0 + KX1) / 2 - ox, z: z - KIOSK.z });
        }

        for (const z of [KZ0, KZ1])
        {
            build2.addAll(hallPost({ radius: 0.12, y0: FY, stone: KERB_H, top: FY + 2.42 }), at({ x: 12.7 - ox, y: 0, z: z - KIOSK.z }));
        }

        build2.addAll(signBoard(1.8, 0.42), at({ x: 12.75 - ox, y: FY + 2.25, z: 0, ry: Math.PI / 2 }));
        const boards = floorBoards({ width, distance, top: FY, rx: width * 5 / (X1 - X0), ry: distance * 4 / (Z1 - Z0) }).mesh({ cast: false });
        boards.position.x = (KX0 + KX1) / 2 - ox;
        group2.add(boards, build2.mesh());
        shojiHigh(kiosk, group2);
        slopeHigh({ to: group2, slab: roofSlab, len: distance + 0.4, depth: 3.0, ry: Math.PI / 2, ridge: [-(distance + 0.4) / 2, (distance + 0.4) / 2], lift: 0.14 });

        return group2;
    }, keep: [sign] });
}

// No snow (or seeds, or leaves) inside the restaurant, its courtyard included, or under the kiosk's roof.
shelter({ x0: X0 - 0.6, x1: X1 + 0.6, z0: Z0 - 0.6, z1: Z1 + 0.6, top: FY + 4.3, on: () => roof.visible });
shelter({ x0: 9.9, x1: 12.9, z0: KZ0 - 0.2, z1: KZ1 + 0.2, top: FY + 2.8, on: () => kiosk.visible });
export const hallPieces = [floor, frame, walls, roof, gate, garden];

export function showKiosk()
{
    kiosk.visible = true;

    return [kiosk];
}

export function updRoof(dt: number, point2: XZ, all: boolean)
{
    if (!roof.visible)
    {
        return;
    }

    for (const slab2 of slabs)
    {
        const want = !all && slab2.near(point2) ? 0.12 : 1;
        slab2.m.opacity += (want - slab2.m.opacity) * Math.min(1, dt * 8);
        slab2.m.depthWrite = slab2.s.castShadow = slab2.m.opacity > UPD_ROOF_M_OPACITY_THRESHOLD;
        fade(slab2.hi, slab2.m.opacity);
    }

    for (const tip2 of tips)
    {
        tip2.m.opacity = Math.min(tip2.of[0].m.opacity, tip2.of[1].m.opacity);
        tip2.m.depthWrite = tip2.t.castShadow = tip2.m.opacity > UPD_ROOF_M_OPACITY_THRESHOLD;
        fade(tip2.hi, tip2.m.opacity);
    }
}

function fade(hi: Fader[], object: number)
{
    const winter = amount(SNOWY);
    const oh     = Math.pow(object, 1.5);

    for (const fader of hi)
    {
        const factor = fader.snow ? oh * winter : oh;
        fader.m.opacity = factor;
        fader.m.depthWrite = factor > FADE_FACTOR_THRESHOLD;

        if (fader.snow)
        {
            fader.s.visible = factor > FADE_FACTOR_THRESHOLD_2;
        }
        else
        {
            fader.s.castShadow = factor > FADE_FACTOR_THRESHOLD;
        }
    }
}

export function showHall()
{
    hallPieces.forEach(group2 =>
    {
        group2.visible = true;
    });
    lamps.forEach(pointLight => scene.add(pointLight));
}
