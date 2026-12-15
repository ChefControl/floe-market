import { BoxGeometry, Group, Mesh, MeshLambertMaterial, PointLight, RepeatWrapping, type Object3D } from 'three';
import { at, Build, detail, quietly, rbox } from './kit';
import { EAST_DOOR, FARM_DOOR, GATE_W, HALL_BOX, KIOSK_BOOTH } from './layout';
import { beam, bracket, chochin, floorBoards, HALL, kerb as kerbRun, post as hallPost, roofSlope, roofTip, shoji as shojiPanels, upturn } from './propsHall';
import { bake, canvasTex, FONT, G, mat, mesh, painted, rr, scene, type Part } from './render';
import { FY, type XZ } from './util';
import type { Swatch } from './season';
import { planks } from './world';

const SHOJI_STEP_COUNT                          = 4;
const HALL_STEP_COUNT                           = 6;
const NEAR_POINT_Z_THRESHOLD                    = 7.5;
const NEAR_POINT_Z_LIMIT                        = 10;
const NEAR_POINT_Z_LIMIT_2                      = 18;
const NEAR_POINT_X_LIMIT                        = 6;
export const NOREN_STEP_COUNT                   = 4;
export const HALL_STONES_COUNT                  = 8;
export const NEAR_POINT2_X_THRESHOLD            = 5.5;
export const NEAR_POINT2_Z_LIMIT                = 12;
export const UPD_ROOF_M_OPACITY_THRESHOLD       = 0.95;
export const FADE_FACTOR_THRESHOLD              = 0.95;
export const FADE_FACTOR_THRESHOLD_2            = 0.01;
export const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = HALL_BOX;
export const MID                                = (Z0 + Z1) / 2;
export const KIOSK                              = { x: 12.2, z: (KIOSK_BOOTH.z0 + KIOSK_BOOTH.z1) / 2, len: KIOSK_BOOTH.z1 - KIOSK_BOOTH.z0 - 0.3 };
export const KERB_H                             = 0.36;

export function piece(x: number, z: number)
{
    const group = new Group();
    group.position.set(x, 0, z);
    group.visible = false;
    scene.add(group);

    return group;
}

export function put<Item extends Object3D>({ group, object, x, y, z }: { group: Group; object: Item; x: number; y: number; z: number })
{
    object.position.set(x - group.position.x, y, z - group.position.z);
    group.add(object);

    return object;
}

export function hiLo({ group, build, keep = [], wrap = true }: { group: Group; build: () => Object3D; keep?: Object3D[]; wrap?: boolean })
{
    const lows        = group.children.filter(object => !keep.includes(object));
    const [low, high] = quietly(() =>
    {
        const low  = wrap ? new Group().add(...lows) : null;
        const high = build();

        if (low)
        {
            group.add(low);
        }

        group.add(high);

        return [low, high];
    });

    if (low)
    {
        detail(low, high);
    }
    else
    {
        lows.forEach(object => detail(object, null));
        detail(null, high);
    }
}

export const SNOWY: Swatch = [1, 0, 0, 0];
// ---------- textures ----------
const shoji = canvasTex(128, 128, (context, width, height) =>
{
    context.fillStyle = '#F7F1E3';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = '#5B3424';
    context.lineWidth = 4;

    for (let i = 1; i < SHOJI_STEP_COUNT; i++)
    {
        context.beginPath();
        context.moveTo(i * width / 4, 0);
        context.lineTo(i * width / 4, height);
        context.stroke();
        context.beginPath();
        context.moveTo(0, i * height / 4);
        context.lineTo(width, i * height / 4);
        context.stroke();
    }

    context.lineWidth = 12;
    context.strokeRect(0, 0, width, height);
});
const roofTiles = canvasTex(128, 128, (context, width, height) =>
{
    context.fillStyle = '#3B4652';
    context.fillRect(0, 0, width, height);

    for (let x = 0; x < width; x += 16)
    {
        context.fillStyle = x % 32 ? '#4A5866' : '#435160';
        context.fillRect(x, 0, 12, height);
    }

    context.fillStyle = 'rgba(0,0,0,.25)';

    for (let y = 0; y < height; y += 32)
    {
        context.fillRect(0, y, width, 3);
    }
});
roofTiles.tex.wrapS = roofTiles.tex.wrapT = RepeatWrapping;
export const roofMat = new MeshLambertMaterial({ map: roofTiles.tex });

export function signTex({ width, height, bg, text, size }: { width: number; height: number; bg: string; text: string; size: number })
{
    return canvasTex(width, height, context =>
    {
        context.fillStyle = bg;
        rr({ context, x: 4, y: 4, width: width - 8, height: height - 8, radius: 18 });
        context.fill();
        context.strokeStyle = '#F2C14E';
        context.lineWidth = 6;
        rr({ context, x: 12, y: 12, width: width - 24, height: height - 24, radius: 12 });
        context.stroke();
        context.fillStyle = '#FFF4E6';
        context.font = `800 ${size}px ${FONT}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(text, width / 2, height / 2 + 4);
    }).tex;
}

export const glowMats: MeshLambertMaterial[] = [];

function glow(color: number, emissive: number)
{
    const material = new MeshLambertMaterial({ color, emissive, emissiveIntensity: 0.12 });
    glowMats.push(material);

    return material;
}

const RED               = glow(0xE0392B, 0xB0250F);
const PAPER             = glow(0xFFF1D6, 0xFFC46A);
export const STONE_LAMP = glow(0xFFE2A8, 0xFFB050);
const SHOJI_PAPER       = quietly(() => glow(HALL.paper, 0x4A3010));
// Warm lights over the bar and the gate, off until dusk.
export const lamps = [new PointLight(0xFFB46A, 0, 13, 1.4), new PointLight(0xFFB46A, 0, 13, 1.4)];
lamps[0].position.set(0, 3.2, 9);
lamps[1].position.set(0, 3.2, 16.8);

export function lanterns(group: Group, at: [x: number, y: number, z: number, scale: number, red: boolean][])
{
    const bodies: [Part[], Part[]] = [[], []];
    const caps: Part[]             = [];

    for (const [x, y, z, scale2, red] of at)
    {
        const lx = x - group.position.x;
        const lz = z - group.position.z;
        bodies[red ? 0 : 1].push({ geo: G.sphere, at: [lx, y, lz], scale: [0.22 * scale2, 0.29 * scale2, 0.22 * scale2] });

        for (const distance of [-1, 1])
        {
            caps.push({ geo: G.cyl, at: [lx, y + distance * 0.27 * scale2, lz], scale: [0.12 * scale2, 0.05 * scale2, 0.12 * scale2] });
        }
    }

    bodies.forEach((part, i) =>
    {
        if (part.length)
        {
            group.add(mesh({ geo: bake(part), material: i ? PAPER : RED, x: 0, y: 0, z: 0, cast: true }));
        }
    });
    group.add(mesh({ geo: bake(caps), material: 0x1B2430 }));
}

export function lanternsHigh(group: Group, to: Group, at: [x: number, y: number, z: number, scale: number, red: boolean][])
{
    const red   = new Build();
    const cream = new Build();
    const trim  = new Build();

    for (const [x, y, z, scale2, enabled] of at)
    {
        chochin({ body: enabled ? red : cream, trim, scale: scale2, x: x - group.position.x, y, z: z - group.position.z, red: enabled });
    }

    if (!red.empty)
    {
        to.add(red.mesh({ cast: true, material: RED }));
    }

    if (!cream.empty)
    {
        to.add(cream.mesh({ cast: true, material: PAPER }));
    }

    to.add(trim.mesh({ cast: false }));
}

export function shojiHigh(group: Group, to: Group)
{
    const paper = new Build();
    const wood  = new Build();

    for (const shojiRun of shojiRuns)
    {
        if (shojiRun.g !== group)
        {
            continue;
        }

        shojiPanels({ paper, wood, len: Math.max(shojiRun.w, shojiRun.d), height: shojiRun.h, time: Math.min(shojiRun.w, shojiRun.d), matrix: at({ x: shojiRun.x - group.position.x, y: KERB_H, z: shojiRun.z - group.position.z, ry: shojiRun.d > shojiRun.w ? Math.PI / 2 : 0 }) });
    }

    to.add(paper.mesh({ cast: false, material: SHOJI_PAPER }), wood.mesh());
}

type Run = [width: number, depth: number, x: number, z: number];
export const boards                                                                    = (width: number, distance: number) => new MeshLambertMaterial({ map: planks({ first: '#7A4A30', second: '#86533A', rx: width * 5 / (X1 - X0), ry: distance * 4 / (Z1 - Z0) }) });
export const BOARD_SIDE                                                                = mat(0x6B4130);
const shojiRuns: { g: Group; w: number; h: number; d: number; x: number; z: number }[] = [];

export function shojiWall({ group, width, height, depth: distance, x, z }: { group: Group; width: number; height: number; depth: number; x: number; z: number })
{
    shojiRuns.push({ g: group, w: width, h: height, d: distance, x, z });
    const canvasTexture = shoji.tex.clone();
    canvasTexture.wrapS = canvasTexture.wrapT = RepeatWrapping;
    canvasTexture.repeat.set(Math.max(width, distance) / 2, height / 2.4);
    canvasTexture.needsUpdate = true;
    put({ group, object: mesh({ geo: new BoxGeometry(width, height, distance), material: new MeshLambertMaterial({ map: canvasTexture }), x: 0, y: 0, z: 0, cast: true }), x, y: KERB_H + height / 2, z });
}

export const floor = piece(0, MID);

{
    const side = BOARD_SIDE;
    put({ group: floor, object: new Mesh(new BoxGeometry(X1 - X0, 0.3, Z1 - Z0), [side, side, boards(X1 - X0, Z1 - Z0), side, side, side]), x: 0, y: 0, z: MID }).receiveShadow = true;
    // a raised stone kerb round three sides, open at the gate, the farm door and into the kiosk's booth; walls stand on it
    const kerb: Part[] = [];
    const runs: Run[]  = [];

    const factorAt = ({ width, distance, x, z }: { width: number; distance: number; x: number; z: number }) =>
    {
        kerb.push({ geo: G.box, at: [x, KERB_H / 2, z - MID], scale: [width, KERB_H, distance] });
        runs.push([width, distance, x, z - MID]);
    };

    const fw = X1 + 0.15 - GATE_W;
    factorAt({ width: fw, distance: 0.3, x: -(GATE_W + fw / 2), z: Z1 });
    factorAt({ width: fw, distance: 0.3, x: GATE_W + fw / 2, z: Z1 });
    factorAt({ width: 0.3, distance: FARM_DOOR.z0 - Z0, x: X0, z: (Z0 + FARM_DOOR.z0) / 2 });
    factorAt({ width: 0.3, distance: Z1 - FARM_DOOR.z1, x: X0, z: (FARM_DOOR.z1 + Z1) / 2 });
    factorAt({ width: 0.3, distance: EAST_DOOR.z0 - KIOSK_BOOTH.z1, x: X1, z: (KIOSK_BOOTH.z1 + EAST_DOOR.z0) / 2 });
    factorAt({ width: 0.3, distance: Z1 - EAST_DOOR.z1, x: X1, z: (EAST_DOOR.z1 + Z1) / 2 });

    // the north side meets the dock, so it only has kerb (and wall) beyond the dock's fences
    for (const scale2 of [-1, 1])
    {
        factorAt({ width: X1 + 0.15 - 7.85, distance: 0.3, x: scale2 * (7.85 + X1 + 0.15) / 2, z: Z0 });
    }

    floor.add(mesh({ geo: bake(kerb), material: 0x9AA4AC, x: 0, y: 0, z: 0, cast: true }));
    // the step out through the gate
    put({ group: floor, object: mesh({ geo: new BoxGeometry(GATE_W * 2, 0.15, 0.9), material: 0x8E979E, x: 0, y: 0, z: 0, cast: true }), x: 0, y: 0.075, z: Z1 + 0.45 });
    // High: real boards with gaps between them, and the kerb in dressed stone blocks under a capstone
    hiLo({ group: floor, build: () =>
    {
        const group = new Group();
        const stone = new Build();

        for (const [width, distance, x, z] of runs)
        {
            kerbRun({ build: stone, width, depth: distance, height: KERB_H, x, z });
        }

        stone.add({ geo: rbox({ width: GATE_W * 2, height: 0.15, depth: 0.9, radius: 0.04 }), color: HALL.step, x: 0, y: 0.075, z: Z1 + 0.45 - MID });
        group.add(floorBoards({ width: X1 - X0, distance: Z1 - Z0, top: FY, rx: 5, ry: 4 }).mesh({ cast: false }), stone.mesh());

        return group;
    } });
}

export const frame = piece(0, MID);

{
    const posts: Part[]                   = [];
    const spots: [x: number, z: number][] = [];

    const post = (x: number, z: number) =>
    {
        posts.push({ geo: G.cyl, at: [x, FY + 1.7, z - MID], scale: [0.16, 3.4, 0.16] });
        spots.push([x, z - MID]);
    };

    for (const x of [X0, -7.9, 7.9, X1])
    {
        post(x, Z0);
    }

    for (let i = 0; i <= HALL_STEP_COUNT; i++)
    {
        const x = X0 + i * (X1 - X0) / 6;

        if (Math.abs(x) > GATE_W + 0.4)
        {
            post(x, Z1);
        }
    }

    for (const z of [5.0, 8.5, 12.0])
    {
        post(X0, z);
        post(X1, z);
    }

    frame.add(mesh({ geo: bake(posts), material: 0x6B2E22, x: 0, y: 0, z: 0, cast: true }));
    const beams: Part[] = [
        { geo: G.box, at: [0, FY + 3.4, Z0 - MID], scale: [X1 - X0 + 0.3, 0.3, 0.24] },
        { geo: G.box, at: [0, FY + 3.4, Z1 - MID], scale: [X1 - X0 + 0.3, 0.3, 0.24] },
        { geo: G.box, at: [X0, FY + 3.4, 0], scale: [0.24, 0.3, Z1 - Z0 + 0.3] },
        { geo: G.box, at: [X1, FY + 3.4, 0], scale: [0.24, 0.3, Z1 - Z0 + 0.3] },
    ];
    frame.add(mesh({ geo: bake(beams), material: 0x4A2418, x: 0, y: 0, z: 0, cast: true }));

    hiLo({ group: frame, build: () =>
    {
        const second = new Build();
        const z0     = Z0 - MID;
        const z1     = Z1 - MID;
        const top    = FY + 3.25;

        for (const [x, z] of spots)
        {
            second.addAll(hallPost({ radius: 0.16, y0: FY, stone: KERB_H, top }), at({ x, y: 0, z }));

            if (z === z0 || z === z1)
            {
                second.addAll(bracket(0.75), at({ x, y: top - 0.045, z }));
            }

            if (x === X0 || x === X1)
            {
                second.addAll(bracket(0.75), at({ x, y: top - 0.045, z, ry: Math.PI / 2 }));
            }
        }

        for (const z of [z0, z1])
        {
            second.addAll(beam(X1 - X0 + 0.3, 0.3, 0.24), at({ x: 0, y: FY + 3.4, z }));
        }

        for (const x of [X0, X1])
        {
            second.addAll(beam(Z1 - Z0 + 0.3, 0.3, 0.24), at({ x, y: FY + 3.4, z: 0, ry: Math.PI / 2 }));
        }

        const group = new Group();
        group.add(second.mesh());

        return group;
    } });
}

type Slab = { s: Mesh; m: MeshLambertMaterial; near: (point: XZ) => boolean; hi: Fader[] };
export type Fader = { s: Mesh; m: MeshLambertMaterial; snow?: boolean };
export const slabs: Slab[]                                                              = [];
export const tips: { t: Mesh; m: MeshLambertMaterial; of: [Slab, Slab]; hi: Fader[] }[] = [];

export function slopeHigh({ to, slab, len, depth, ry, ridge, lift }: { to: Group; slab: Slab; len: number; depth: number; ry: number; ridge: [number, number]; lift: number })
{
    const holder = new Group();
    holder.position.copy(slab.s.position);
    holder.rotation.copy(slab.s.rotation);
    const snow     = new Build();
    const tiles    = roofSlope({ len, depth, ridge, snow });
    const material = painted.clone();
    const sm       = painted.clone();
    material.transparent = sm.transparent = true;
    const mesh2 = tiles.mesh({ cast: true, material });
    const mesh3 = snow.mesh({ cast: false, material: sm });

    for (const mesh4 of [mesh2, mesh3])
    {
        upturn({ mesh: mesh4, len, depth, lift });
        mesh4.rotation.y = ry;
        holder.add(mesh4);
    }

    slab.hi.push({ s: mesh2, m: material }, { s: mesh3, m: sm, snow: true });
    to.add(holder);
}

const cosine                                            = Math.cos(0.42);
const INNER                                             = { x0: X0 + 0.1 + 1.5 * cosine, x1: X1 + 0.55 - 0.85 * cosine, z0: Z0 + 0.1 + 1.5 * cosine - MID, z1: Z1 + 0.55 - 0.85 * cosine - MID };
export const roof                                       = piece(0, MID);
const hung: [number, number, number, number, boolean][] = [];

{
    // Tiled slopes round an open courtyard; the south and east ones are narrow.
    const slab = ({ width, distance, x, z, rx, rz, near }: { width: number; distance: number; x: number; z: number; rx: number; rz: number; near: (point: XZ) => boolean }) =>
    {
        const material = roofMat.clone();
        material.transparent = true;
        const mesh2 = mesh({ geo: new BoxGeometry(width, 0.14, distance), material, x: 0, y: 0, z: 0, cast: true });
        mesh2.rotation.set(rx, 0, rz);
        put({ group: roof, object: mesh2, x, y: FY + 3.85, z });
        slabs.push({ s: mesh2, m: material, near, hi: [] });
    };

    slab({ width: 22.6, distance: 3.0, x: 0, z: Z0 + 0.1, rx: -0.42, rz: 0, near: point => point.z < NEAR_POINT_Z_THRESHOLD && point.z > -7.5 && point.x > -13 });
    slab({ width: 22.6, distance: 1.7, x: 0, z: Z1 + 0.55, rx: 0.42, rz: 0, near: point => point.z > NEAR_POINT_Z_LIMIT && point.x > -13 });
    slab({ width: 3.0, distance: 16.6, x: X0 + 0.1, z: MID, rx: 0, rz: 0.42, near: point => point.x < -6.5 && point.z > -1 && point.z < NEAR_POINT_Z_LIMIT_2 });
    slab({ width: 1.7, distance: 16.6, x: X1 + 0.55, z: MID, rx: 0, rz: -0.42, near: point => point.x > NEAR_POINT_X_LIMIT && point.z > -1 && point.z < NEAR_POINT_Z_LIMIT_2 });

    // upturned tips on the corners, each fading with the slopes it joins (north 0, south 1, west 2, east 3)
    for (const [x, z, first, second] of [[X0 - 1.1, Z0 - 1.1, 0, 2], [X1 + 1.1, Z0 - 1.1, 0, 3], [X0 - 1.1, Z1 + 1.1, 1, 2], [X1 + 1.1, Z1 + 1.1, 1, 3]])
    {
        const material = new MeshLambertMaterial({ color: 0x2B333B, transparent: true });
        const mesh2    = mesh({ geo: G.cone, material, x: 0, y: 0, z: 0, cast: true });
        mesh2.rotation.z = (x < 0 ? 1 : -1) * 0.7;
        mesh2.scale.set(0.16, 0.5, 0.16);
        put({ group: roof, object: mesh2, x, y: FY + 3.55, z });
        tips.push({ t: mesh2, m: material, of: [slabs[first], slabs[second]], hi: [] });
    }

    // lanterns hung from the beams, red and cream in turn
    const at = hung;
    let i    = 0;

    for (let x = X0 + 1.2; x <= X1 - 1.0; x += 2.2)
    {
        at.push([x, FY + 3.0, Z0, 0.8, i++ % 2 === 0]);
        at.push([x, FY + 3.0, Z1, 0.8, i % 2 === 0]);
    }

    for (let z = Z0 + 1.8; z <= Z1 - 1.0; z += 2.2)
    {
        at.push([X0, FY + 3.0, z, 0.8, i++ % 2 === 0]);
        at.push([X1, FY + 3.0, z, 0.8, i % 2 === 0]);
    }

    lanterns(roof, at);

    hiLo({ group: roof, build: () =>
    {
        const group              = new Group();
        const { x0, x1, z0, z1 } = INNER;
        slopeHigh({ to: group, slab: slabs[0], len: 22.6, depth: 3.0, ry: Math.PI, ridge: [-x1, -x0], lift: 0.3 });
        slopeHigh({ to: group, slab: slabs[1], len: 22.6, depth: 1.7, ry: 0, ridge: [x0, x1], lift: 0.3 });
        slopeHigh({ to: group, slab: slabs[2], len: 16.6, depth: 3.0, ry: -Math.PI / 2, ridge: [z0, z1], lift: 0.3 });
        slopeHigh({ to: group, slab: slabs[3], len: 16.6, depth: 1.7, ry: Math.PI / 2, ridge: [-z1, -z0], lift: 0.3 });
        const tip = roofTip();

        for (const tip2 of tips)
        {
            const material2 = painted.clone();
            material2.transparent = true;
            const mesh3 = tip.mesh({ cast: true, material: material2 });
            mesh3.position.copy(tip2.t.position);
            mesh3.rotation.y = Math.atan2(-Math.sign(mesh3.position.z), Math.sign(mesh3.position.x));
            group.add(mesh3);
            tip2.hi.push({ s: mesh3, m: material2 });
        }

        lanternsHigh(roof, group, hung);

        return group;
    }, keep: [], wrap: false });
}

export const walls = piece(0, MID);
