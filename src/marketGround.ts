import { Group, type Material, Mesh, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, type Vector3 } from 'three';
import { apart, dice, high, quietly, seasonLayer } from './kit';
import { BAY, PIER, QUAY } from './layout';
import { addFloes, rockFloes } from './sea/floes';
import { scatter } from './props';
import { canvasTex, scene } from './render';
import { floorOf, pilings, type Post } from './dock/boards';
import { standing } from './models/places';
import { cloudShadows, foamRing, SEA_Y, seaGeometry, seaMaterial, updSea, WASH_WIDE, washStrip } from './sea';
import { PAINT } from './sea/look';
import { paintLowSea } from './sea/low';
import type { Swatch } from './season';
import { FY } from './util';
import './ground';

const CANVAS_TEX_STEP_COUNT = 8;
const WORLD_X_THRESHOLD     = 7.5;
const STRIPS_THROWS         = 48;
const POST_FOOT             = -0.3;
const POST_TALL             = 0.52;
const FALLEN: Swatch        = [0, 0, 0, 1];
const SEEDS: Swatch         = [0, 1, 0, 0];
// The pines' gold, and here and there the bushes' rust.
const LEAVES = [0xF2B640, 0xE3A233, 0xF2B640, 0xF6C95E, 0xB8642C];
// What drops off the pines in spring.
const SEED_GREENS = [0xC3DE7E, 0xDDEFA0, 0xA9CB62];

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

const SEA   = { ...BAY.sea, x1: BAY.x1, z1: BAY.shore };
const SHADE = 34;
const TILE  = 16;

// Low's sea is one picture: it deepens from the shore out, and runs on sideways.
const waterTex = apart(() => canvasTex(512, 1024, (context, width, height) => paintLowSea(context, { width, height, paint: PAINT })), dice(0x10A5EA));
waterTex.tex.wrapS = RepeatWrapping;

function pinned(planeGeometry: PlaneGeometry, z0: number, z1: number)
{
    const point = planeGeometry.attributes.position;
    const uv    = planeGeometry.attributes.uv;
    const cz    = (z0 + z1) / 2;

    // (lying flat, its own y runs north: the shore's at v 0)
    for (let i = 0; i < point.count; i++)
    {
        uv.setXY(i, point.getX(i) / TILE, (SEA.z1 - (cz - point.getY(i))) / SHADE);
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
const foamMat = new MeshLambertMaterial({ color: 0xFFFFFF, transparent: true, opacity: .75 });
const foam    = new Mesh(new PlaneGeometry(bayW, 0.35), foamMat);
foam.rotation.x = -Math.PI / 2;
foam.position.set((BAY.x0 + SEA.x1) / 2, 0.02, -6.62);
flatSea.add(foam);
const sideFoam = new Mesh(new PlaneGeometry(0.35, bayD), foamMat);
sideFoam.rotation.x = -Math.PI / 2;
sideFoam.position.set(SEA.x1, 0.02, (BAY.z0 + SEA.z1) / 2);
flatSea.add(sideFoam);

function rolling({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }, material: Material)
{
    const sea = new Mesh(seaGeometry(x1 - x0, z1 - z0), material);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set((x0 + x1) / 2, SEA_Y, (z0 + z1) / 2);
    sea.receiveShadow = true;

    return sea;
}

high(scene, () =>
{
    const group    = new Group();
    const material = seaMaterial();
    skipThrows();
    group.add(rolling({ x0: SEA.x0, x1: SEA.x1, z0: SEA.z0, z1: SEA.z1 }, material));
    // (the rest of the bay on dice of its own, so nothing built after it changes: west of it, and out to sea beyond both)
    group.add(...apart(() => [rolling({ x0: BAY.x0, x1: SEA.x0, z0: SEA.z0, z1: SEA.z1 }, material), rolling({ x0: BAY.x0, x1: SEA.x1, z0: BAY.z0, z1: SEA.z0 }, material), ...washes()], dice(0xBA7)));
    group.add(cloudShadows(FY + 0.013));

    return group;
}, flatSea);
addFloes();

// The scenery's dice are thrown as often as when there were strips of foam here, so what's built after looks the same.
function skipThrows()
{
    for (let i = 0; i < STRIPS_THROWS; i++)
    {
        Math.random();
    }
}

// Where the bay ends at a bank, not at a dock's wall: down its east side, and along the grass in the west.
function washes()
{
    const east = washStrip(bayD);
    east.rotation.z = -Math.PI / 2;
    east.position.set(SEA.x1 + WASH_WIDE / 2, SEA_Y, (BAY.z0 + SEA.z1) / 2);
    const west = washStrip(QUAY.x1 - BAY.x0);
    west.position.set((BAY.x0 + QUAY.x1) / 2, SEA_Y, SEA.z1 + WASH_WIDE / 2);

    return [east, west];
}

export function updFloes(time: number, at: Vector3)
{
    rockFloes(time);
    updSea(time, at);
}

function deck({ width, distance, z }: { width: number; distance: number; z: number })
{
    const group = quietly(() => new Group());
    group.position.z = z;
    scene.add(group);
    group.add(floorOf({ width, distance, top: FY }));
    high(group, () =>
    {
        const hi = new Group();
        hi.add(seasonLayer(scatter({ width: width - 0.5, distance: distance - 0.5, y: FY + 0.004, count: Math.round(width * distance / 1.1), colors: LEAVES, every: 2 }).mesh({ cast: false }), FALLEN));
        hi.add(seasonLayer(scatter({ width: width - 0.5, distance: distance - 0.5, y: FY + 0.004, count: Math.round(width * distance / 1.6), colors: SEED_GREENS }).mesh({ cast: false }), SEEDS));

        return hi;
    });

    return group;
}

// Posts standing in the sea, each with a ring of foam round it on High.
function addPosts(spots: Post[])
{
    scene.add(pilings(spots));
    high(scene, () =>
    {
        const group = new Group();

        for (const { x, z } of spots)
        {
            const ring = foamRing(0.32);
            ring.position.set(x, SEA_Y + 0.05, z);
            group.add(ring);
        }

        return group;
    });
}

// The stage 1 dock, and the stage 2 dock (its north half; the restaurant takes the rest). Only one shows at a time.
export const deck1 = deck({ width: 16, distance: 14.5, z: 0.75 });
export const deck2 = deck({ width: 16, distance: 8, z: -2.5 });
deck2.visible = false;

{
    const spots: Post[] = [];

    for (let x = -7.5; x <= WORLD_X_THRESHOLD; x += 2.5)
    {
        spots.push({ x, y: POST_FOOT, z: -6.65, tall: POST_TALL });
    }

    addPosts(spots);
    scene.add(
        standing('bollard', [-2.6, 5.3, 6.9].map(x => ({ x, y: FY, z: -6.38, turn: x }))),
        standing('ropeCoil', [{ x: 4.85, y: FY, z: -6.0 }]),
        standing('lifeRing', [{ x: 7.6, y: FY + 0.62, z: -4.6, turn: -Math.PI / 2 }]),
    );
}

{
    const { x0, x1, edge, ramp, arm } = PIER;
    const winner                      = x1 - x0;

    const stretch = ({ x, z, width, distance, y, tilt, leaves }: { x: number; z: number; width: number; distance: number; y: number; tilt: number; leaves: boolean }) =>
    {
        const group = quietly(() => new Group());
        group.position.set(x, y, z);
        group.rotation.x = tilt;
        scene.add(group);
        group.add(floorOf({ width, distance, top: 0 }));
        high(group, () =>
        {
            const hi = new Group();
            // the clouds' shadows pass over it as over the dock (their sheet over the dock lies under its boards)
            hi.add(cloudShadows(0.013, { w: width, d: distance }));

            if (leaves)
            {
                hi.add(seasonLayer(scatter({ width: width - 0.3, distance: distance - 0.3, y: 0.004, count: Math.round(width * distance / 1.1), colors: LEAVES, every: 2 }).mesh({ cast: false }), FALLEN));
                hi.add(seasonLayer(scatter({ width: width - 0.3, distance: distance - 0.3, y: 0.004, count: Math.round(width * distance / 1.6), colors: SEED_GREENS }).mesh({ cast: false }), SEEDS));
            }

            return hi;
        });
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
    addPosts(at.map(([x, z]) => ({ x, y: POST_FOOT, z, tall: POST_TALL + rise })));
    scene.add(standing('bollard', [0.95, 3.4].map(x => ({ x, y: PIER.y, z: arm.z0 + 0.13, turn: x }))));
}
