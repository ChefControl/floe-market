import { BoxGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, RepeatWrapping, type Vector3 } from 'three';
import { apart, at as atXZ, Build, detail, dice, jitter, quietly, seasonLayer } from './kit';
import { BAY, PIER } from './layout';
import { bollard, deckBoards, FLOES, lifeRing, piling, pilingSnow, ropeCoil, scatter } from './props';
import { canvasTex, G, mat, mesh, scene } from './render';
import { oldLook, type Spot } from './oldLooks';
import { cloudShadows, foamRing, foamStrip, seaGeometry, seaMaterial, updSea } from './sea';
import { amount, FLOE_SIZE, onBlend, PAL, seasonal, type Swatch } from './season';
import { FY, rand } from './util';

export { FLOE_SIZE } from './season';
const CANVAS_TEX_STEP_COUNT         = 8;
const ANGLE_STEP_COUNT              = 70;
const ANGLE_STEP_COUNT_2            = 420;
const WORLD_SCALE_COUNT             = 9;
const WORLD_FACTOR_THRESHOLD        = 0.01;
const WORLD_X_THRESHOLD             = 7.5;
export const WORLD_Z_LIMIT          = 8;
export const WORLD_Z_THRESHOLD      = 1.3;
export const WORLD_X_THRESHOLD_2    = 7.9;
export const WORLD_X_THRESHOLD_3    = 1.7;
export const WORLD_X_THRESHOLD_4    = 4.3;
export const WORLD_Z_THRESHOLD_2    = 7.6;
export const WORLD_THRESHOLD        = 0.5;
export const GAP_Z_THRESHOLD        = 0.3;
export const GROUP_Z_THRESHOLD      = 1.3;
export const NEXT_THRESHOLD         = 0.6;
export const ROAD_Z_LIMIT           = 64;
export const MESH_STEP_COUNT        = 3;
export const HOUSE_PATH_X_THRESHOLD = 8.2;
export const TREE_OK_X_THRESHOLD    = 8.8;
export const TREE_OK_Z_THRESHOLD    = 8.8;
export const TREE_OK_X_THRESHOLD_2  = 8.2;
export const TREE_OK_X_THRESHOLD_3  = 11.4;
export const TREE_OK_X_THRESHOLD_4  = 8.6;
export const TREE_OK_Z_THRESHOLD_2  = 8.4;
export const TREE_OK_Z_LIMIT        = 20;
export const TREE_OK_X_THRESHOLD_5  = 13.2;
export const TREE_OK_Z_THRESHOLD_3  = 0.5;
export const TREE_OK_Z_THRESHOLD_4  = 23.4;
export const TREE_OK_X_THRESHOLD_6  = 12.6;
export const TREE_OK_X_THRESHOLD_7  = 15.8;
export const TREE_OK_X_LIMIT        = 3;
export const TREE_OK_Z_LIMIT_2      = 46;
export const TREE_OK_Z_THRESHOLD_5  = 13.4;
export const WORLD_TREE_SPOTS_COUNT = 900;
export const WORLD_PLACED_LIMIT     = 96;
export const WORLD_STEP_COUNT       = 40;
export const SNOWY: Swatch          = [1, 0, 0, 0];
const FALLEN: Swatch                = [0, 0, 0, 1];
const PETALS: Swatch                = [0, 1, 0, 0];

// Adds what's drawn only on High (graphics.ts) to `to`, built off the game's luck, with its Low version (if any).
export function high(to: Object3D, build: () => Object3D, low?: Object3D | null)
{
    const object = quietly(build);
    to.add(object);
    detail(low ?? null, object);

    return object;
}

// ---------- textures ----------
export function planks({ first, second, rx, ry }: { first: string; second: string; rx: number; ry: number })
{
    const canvasTex2 = canvasTex(256, 256, (context, width) =>
    {
        for (let i = 0; i < CANVAS_TEX_STEP_COUNT; i++)
        {
            context.fillStyle = i % 2 ? first : second;
            context.fillRect(0, i * 32, width, 32);
            context.fillStyle = 'rgba(95,52,30,.35)';
            context.fillRect(0, i * 32, width, 2);
            context.fillRect((i * 97 + 40) % 256, i * 32, 2, 32);
        }
    });
    canvasTex2.tex.wrapS = canvasTex2.tex.wrapT = RepeatWrapping;
    canvasTex2.tex.repeat.set(rx, ry);

    return canvasTex2.tex;
}

const waterTex = canvasTex(4, 256, (context, width, height) =>
{
    const canvasGradient = context.createLinearGradient(0, 0, 0, height);
    canvasGradient.addColorStop(0, '#1E8FC0');
    canvasGradient.addColorStop(.75, '#36BEDB');
    canvasGradient.addColorStop(1, '#86E3F0');
    context.fillStyle = canvasGradient;
    context.fillRect(0, 0, width, height);
});
const ground = mesh({ geo: new PlaneGeometry(220, 220, 55, 55), material: seasonal(PAL.ground) });
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);
const GROUND_TILE = 11;
apart(() =>
{
    const roll  = dice(0x6A0D);
    const angle = canvasTex(256, 256, (context, width, height) =>
    {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, width, height);

        // (each mark drawn again across the edges it runs over, so the tile meets itself)
        const wrap = ({ x, y, radius, callback }: { x: number; y: number; radius: number; callback: (x: number, y: number) => void }) =>
        {
            for (const dx of [-width, 0, width])
            {
                for (const dy of [-height, 0, height])
                {
                    if (x + dx > -radius && x + dx < width + radius && y + dy > -radius && y + dy < height + radius)
                    {
                        callback(x + dx, y + dy);
                    }
                }
            }
        };

        for (let i = 0; i < ANGLE_STEP_COUNT; i++)
        {
            const x      = roll() * width;
            const y      = roll() * height;
            const radius = 8 + roll() * 26;
            const first  = 0.025 + roll() * 0.04;
            wrap({ x, y, radius, callback: (px, py) =>
            {
                const canvasGradient = context.createRadialGradient(px, py, 0, px, py, radius);
                canvasGradient.addColorStop(0, `rgba(70,62,40,${first})`);
                canvasGradient.addColorStop(1, 'rgba(70,62,40,0)');
                context.fillStyle = canvasGradient;
                context.beginPath();
                context.arc(px, py, radius, 0, Math.PI * 2);
                context.fill();
            } });
        }

        // tufts: short strokes leaning this way and that
        context.lineCap = 'round';

        for (let i = 0; i < ANGLE_STEP_COUNT_2; i++)
        {
            const x    = roll() * width;
            const y    = roll() * height;
            const left = 2 + roll() * 4;
            const lean = (roll() - 0.5) * 1.2;
            context.strokeStyle = `rgba(40,58,30,${0.05 + roll() * 0.08})`;
            context.lineWidth = 1 + roll();
            wrap({ x, y, radius:   6, callback: (px, py) =>
            {
                context.beginPath();
                context.moveTo(px, py);
                context.lineTo(px + Math.sin(lean) * left, py - Math.cos(lean) * left);
                context.stroke();
            } });
        }
    });
    angle.tex.wrapS = angle.tex.wrapT = RepeatWrapping;
    angle.tex.repeat.set(220 / GROUND_TILE, 220 / GROUND_TILE);
    angle.tex.anisotropy = 4;
    const material2 = ground.material as MeshLambertMaterial;
    material2.map = angle.tex;
    material2.vertexColors = true;
    // the broad drifts: a coarse grid of heights, smoothed, as how light or dark the ground is at each corner
    const geo           = ground.geometry;
    const pos           = geo.attributes.position;
    const count2        = 12;
    const grid          = Array.from({ length: (count2 + 1) ** 2 }, () => roll());
    const at            = (i: number, j: number) => grid[Math.min(count2, i) * (count2 + 1) + Math.min(count2, j)];
    const col: number[] = [];

    addPos();

    geo.setAttribute('color', new Float32BufferAttribute(col, 3));

    function addPos()
    {
        for (let index = 0; index < pos.count; index++)
        {
            const progress = (pos.getX(index) / 220 + 0.5) * count2;
            const width    = (pos.getY(index) / 220 + 0.5) * count2;
            const i        = Math.floor(progress);
            const j        = Math.floor(width);
            const fu       = progress - i;
            const fw       = width - j;
            const su       = fu * fu * (3 - 2 * fu);
            const sw       = fw * fw * (3 - 2 * fw);
            const factor   = (at(i, j) * (1 - su) + at(i + 1, j) * su) * (1 - sw) + (at(i, j + 1) * (1 - su) + at(i + 1, j + 1) * su) * sw;
            const second   = 0.93 + factor * 0.07;
            col.push(second, second, second * 0.985);
        }
    }
}, dice(0x6A0E));
const SEA   = { ...BAY.sea, x1: BAY.x1, z1: BAY.shore };
const SHADE = 34;

function pinned(planeGeometry: PlaneGeometry, z0: number, z1: number)
{
    const point = planeGeometry.attributes.position;
    const uv    = planeGeometry.attributes.uv;
    const cz    = (z0 + z1) / 2;

    // (lying flat, its own y runs north: the shore's at v 0)
    for (let i = 0; i < point.count; i++)
    {
        uv.setY(i, (SEA.z1 - (cz - point.getY(i))) / SHADE);
    }

    return planeGeometry;
}

// Low: a flat sea with a strip of foam along the shore and down the dock's side.
const flatSea = quietly(() => new Group());
scene.add(flatSea);
const bayW  = SEA.x1 - BAY.x0;
const bayD  = SEA.z1 - BAY.z0;
const water = new Mesh(pinned(new PlaneGeometry(bayW, bayD), BAY.z0, SEA.z1), new MeshLambertMaterial({ map: waterTex.tex }));
water.rotation.x = -Math.PI / 2;
water.position.set((BAY.x0 + SEA.x1) / 2, 0.01, (BAY.z0 + SEA.z1) / 2);
water.receiveShadow = true;
flatSea.add(water);
const foamMat = new MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: .75 });
const foam    = new Mesh(new PlaneGeometry(bayW, 0.35), foamMat);
foam.rotation.x = -Math.PI / 2;
foam.position.set((BAY.x0 + SEA.x1) / 2, 0.02, -6.62);
flatSea.add(foam);
const sideFoam = new Mesh(new PlaneGeometry(0.35, bayD), foamMat);
sideFoam.rotation.x = -Math.PI / 2;
sideFoam.position.set(SEA.x1, 0.02, (BAY.z0 + SEA.z1) / 2);
flatSea.add(sideFoam);
const SEA_Y = 0.045;

function rolling({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number })
{
    const planeGeometry = seaGeometry(x1 - x0, z1 - z0);
    const sea           = new Mesh(z0 === SEA.z0 && x0 === SEA.x0 ? planeGeometry : pinned(planeGeometry, z0, z1), seaMaterial(waterTex.tex));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set((x0 + x1) / 2, SEA_Y, (z0 + z1) / 2);
    sea.receiveShadow = true;

    return sea;
}

high(scene, () =>
{
    const group = new Group();
    group.add(rolling({ x0: SEA.x0, x1: SEA.x1, z0: SEA.z0, z1: SEA.z1 }));
    // (the rest of the bay on dice of its own, so nothing built after it changes: west of it, and out to sea beyond both)
    group.add(...apart(() => [rolling({ x0: BAY.x0, x1: SEA.x0, z0: SEA.z0, z1: SEA.z1 }), rolling({ x0: BAY.x0, x1: SEA.x1, z0: BAY.z0, z1: SEA.z0 })], dice(0xBA7)));

    for (const lap of [0, 0.32])
    {
        const shore = foamStrip(bayW, 0.3, lap);
        shore.position.set((BAY.x0 + SEA.x1) / 2, SEA_Y + 0.07 + lap * 0.02, -6.62);
        shore.rotation.z = Math.PI; // its wobbling edge out to sea
        const side = foamStrip(bayD, 0.3, lap);
        side.position.set(SEA.x1, SEA_Y + 0.07 + lap * 0.02, (BAY.z0 + SEA.z1) / 2);
        side.rotation.z = -Math.PI / 2;
        group.add(shore, side);
    }

    group.add(cloudShadows(FY + 0.013));

    return group;
}, flatSea);
// Low: flat white discs. High: slabs of ice with rounded edges and snow on top, rocking on the swell in a ring of foam.
const floes: { m: Mesh; hi: Group; ph: number; sx: number; sz: number }[] = [];

for (let i = 0; i < WORLD_SCALE_COUNT; i++)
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

// the floes melt away by summer and start to form again in autumn (season.ts FLOE_SIZE)
onBlend(() =>
{
    const factor = amount(FLOE_SIZE);

    for (const floe of floes)
    {
        floe.m.scale.x = floe.sx * factor;
        floe.m.scale.z = floe.sz * factor;
        floe.m.visible = factor > WORLD_FACTOR_THRESHOLD;
        floe.hi.scale.set(factor, 1, factor);
        floe.hi.visible = factor > WORLD_FACTOR_THRESHOLD;
    }
});

export function updFloes(time: number, at: Vector3)
{
    for (const floe of floes)
    {
        const bob = Math.sin(time * 1.3 + floe.ph);
        floe.m.position.y = 0.03 + bob * 0.03;
        floe.hi.position.y = SEA_Y + 0.03 + bob * 0.03;
        floe.hi.rotation.x = Math.sin(time * 0.9 + floe.ph * 2) * 0.05;
        floe.hi.rotation.z = Math.cos(time * 1.1 + floe.ph) * 0.05;
    }

    updSea(time, at);
}

const deckSide = mat(0x9C6644);

function deck({ width, distance, z, rx, ry }: { width: number; distance: number; z: number; rx: number; ry: number })
{
    const group = quietly(() => new Group());
    group.position.z = z;
    scene.add(group);
    const top   = new MeshLambertMaterial({ map: planks({ first: '#C3875D', second: '#CF946A', rx, ry }) });
    const mesh3 = new Mesh(new BoxGeometry(width, 0.3, distance), [deckSide, deckSide, top, deckSide, deckSide, deckSide]);
    mesh3.receiveShadow = true;
    group.add(mesh3);
    high(group, () =>
    {
        const hi     = new Group();
        const boards = deckBoards({ width, distance, top: FY, rx, ry }).mesh({ cast: false });
        hi.add(boards);
        oldLook('deckPlanks', { parent: group, old: [mesh3, boards], size: { width, distance, top: FY } });
        hi.add(seasonLayer(scatter({ width: width - 0.5, distance: distance - 0.5, y: FY + 0.004, count: Math.round(width * distance / 1.1), colors: [0xE0812E, 0xC2562B, 0xF2B640, 0xB8642C] }).mesh({ cast: false }), FALLEN));
        hi.add(seasonLayer(scatter({ width: width - 0.5, distance: distance - 0.5, y: FY + 0.004, count: Math.round(width * distance / 1.6), colors: [0xFF9EC4, 0xFFB7D3, 0xF78FB3] }).mesh({ cast: false }), PETALS));

        return hi;
    }, mesh3);

    return group;
}

function addPosts({ group, wood, snow, low, spots }: { group: Group; wood: Build; snow: Build; low: Object3D; spots: Spot[] })
{
    const woodMesh = wood.mesh();
    const snowMesh = seasonLayer(snow.mesh({ cast: false }), SNOWY);
    group.add(woodMesh, snowMesh);
    oldLook('dockPiling', { parent: scene, old: [low, woodMesh, snowMesh], spots });
}

function addDeco(group: Group)
{
    const deco     = new Build();
    const bollards = [-2.6, 5.3, 6.9].map(x => ({ x, y: FY, z: -6.38, turn: x }));
    addBollards(deco, bollards);
    deco.addAll(ropeCoil(), atXZ({ x: 4.85, y: FY, z: -6.0 }));
    deco.addAll(lifeRing(), atXZ({ x: 7.6, y: FY + 0.62, z: -4.6, ry: Math.PI / 2 }));
    const decoMesh = deco.mesh();
    group.add(decoMesh);
    oldLook('bollard', { parent: scene, old: [decoMesh], spots: bollards });
    oldLook('ropeCoil', { parent: scene, old: [], spots: [{ x: 4.85, y: FY, z: -6.0 }] });
    oldLook('lifeRing', { parent: scene, old: [], spots: [{ x: 7.6, y: FY + 0.62, z: -4.6, turn: -Math.PI / 2 }] });
}

function addBollards(deco: Build, spots: Spot[])
{
    for (const spot of spots)
    {
        deco.addAll(bollard(), atXZ(spot));
    }
}

// The stage 1 dock, and the stage 2 dock (its north half; the restaurant takes the rest). Only one shows at a time.
export const deck1 = deck({ width: 16, distance: 14.5, z: 0.75, rx: 4, ry: 4 });
export const deck2 = deck({ width: 16, distance: 8, z: -2.5, rx: 4, ry: 2 });
deck2.visible = false;
const posts = quietly(() => new Group());
scene.add(posts);
const postSpots: Spot[] = [];

for (let x = -7.5; x <= WORLD_X_THRESHOLD; x += 2.5)
{
    const point = mesh({ geo: G.cyl, material: 0x8A5A3B, x, y: -0.1, z: -6.65, cast: true });
    point.scale.set(0.18, 0.6, 0.18);
    posts.add(point);
}

high(scene, () =>
{
    const group = new Group();
    const wood  = new Build();
    const snow  = new Build();
    const PH    = 0.52;

    for (let x = -7.5; x <= WORLD_X_THRESHOLD; x += 2.5)
    {
        postSpots.push({ x, y: -0.3, z: -6.65, tall: PH });
        wood.addAll(piling(PH), atXZ({ x, y: -0.3, z: -6.65 }));
        snow.addAll(pilingSnow(PH), atXZ({ x, y: -0.3, z: -6.65 }));
        const ring = foamRing(0.32);
        ring.position.set(x, SEA_Y + 0.05, -6.65);
        group.add(ring);
    }

    addPosts({ group, wood, snow, low: posts, spots: postSpots });
    addDeco(group);

    return group;
}, posts);

{
    const { x0, x1, edge, ramp, row, arm } = PIER;
    const winner                           = x1 - x0;
    const SLAB                             = 0.15;

    const stretch = ({ x, z, width, distance, y, tilt, leaves }: { x: number; z: number; width: number; distance: number; y: number; tilt: number; leaves: boolean }) =>
    {
        const group = quietly(() => new Group());
        group.position.set(x, y, z);
        group.rotation.x = tilt;
        scene.add(group);
        const rx    = width / 4;
        const ry    = Math.round(distance / row) / 8;
        const top   = new MeshLambertMaterial({ map: planks({ first: '#C3875D', second: '#CF946A', rx, ry }) });
        const mesh3 = new Mesh(new BoxGeometry(width, SLAB, distance), [deckSide, deckSide, top, deckSide, deckSide, deckSide]);
        mesh3.position.y = -SLAB / 2;
        mesh3.receiveShadow = true;
        group.add(mesh3);
        high(group, () =>
        {
            const hi = new Group();
            // the clouds' shadows pass over it as over the dock (their sheet over the dock lies under its boards)
            const boards = deckBoards({ width, distance, top: 0, rx, ry }).mesh({ cast: false });
            oldLook('deckPlanks', { parent: group, old: [mesh3, boards], size: { width, distance, top: 0 } });
            hi.add(boards, cloudShadows(0.013, { w: width, d: distance }));

            if (leaves)
            {
                hi.add(seasonLayer(scatter({ width: width - 0.3, distance: distance - 0.3, y: 0.004, count: Math.round(width * distance / 1.1), colors: [0xE0812E, 0xC2562B, 0xF2B640, 0xB8642C] }).mesh({ cast: false }), FALLEN));
                hi.add(seasonLayer(scatter({ width: width - 0.3, distance: distance - 0.3, y: 0.004, count: Math.round(width * distance / 1.6), colors: [0xFF9EC4, 0xFFB7D3, 0xF78FB3] }).mesh({ cast: false }), PETALS));
            }

            return hi;
        }, mesh3);
    };

    const cx   = (x0 + x1) / 2;
    const rise = PIER.y - FY;
    const stem = edge - ramp - arm.z1;
    stretch({ x: cx, z: edge - ramp / 2, width: winner, distance: Math.hypot(ramp, rise), y: (FY + PIER.y) / 2, tilt: Math.atan2(rise, ramp), leaves: false });
    stretch({ x: cx, z: edge - ramp - stem / 2, width: winner, distance: stem, y: PIER.y, tilt: 0, leaves: true });
    stretch({ x: (arm.x0 + x1) / 2, z: (arm.z1 + arm.z0) / 2, width: x1 - arm.x0, distance: arm.z1 - arm.z0, y: PIER.y, tilt: 0, leaves: true });
    // its pilings: down both sides of the stem, round the arm's corners and along it
    const out                    = 0.05;
    const at: [number, number][] = [
        [x0 - out, -8.0], [x1 + out, -8.0], [x0 - out, -10.3], [x1 + out, -10.3],
        [x1 + out, arm.z0 - out], [2.5, arm.z0 - out], [arm.x0 - out, arm.z0 - out], [1.9, arm.z1 + out], [arm.x0 - out, arm.z1 + out],
    ];
    const posts = quietly(() => new Group());
    scene.add(posts);

    for (const [x, z] of at)
    {
        const mesh3 = mesh({ geo: G.cyl, material: 0x8A5A3B, x, y: -0.1 + rise, z, cast: true });
        mesh3.scale.set(0.18, 0.6, 0.18);
        posts.add(mesh3);
    }

    high(scene, () =>
    {
        const group = new Group();
        const wood  = new Build();
        const snow  = new Build();
        const PH    = 0.52 + rise;
        const spots = at.map(([x, z]) => ({ x, y: -0.3, z, tall: PH }));

        for (const [x, z] of at)
        {
            wood.addAll(piling(PH), atXZ({ x, y: -0.3, z }));
            snow.addAll(pilingSnow(PH), atXZ({ x, y: -0.3, z }));
            const ring = foamRing(0.32);
            ring.position.set(x, SEA_Y + 0.05, z);
            group.add(ring);
        }

        addPosts({ group, wood, snow, low: posts, spots });
        const deco     = new Build();
        const bollards = [0.95, 3.4].map(x => ({ x, y: PIER.y, z: arm.z0 + 0.13, turn: x }));
        addBollards(deco, bollards);

        const decoMesh = deco.mesh();
        group.add(decoMesh);
        oldLook('bollard', { parent: scene, old: [decoMesh], spots: bollards });

        return group;
    }, posts);
}
