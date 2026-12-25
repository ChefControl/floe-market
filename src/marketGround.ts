import { Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, type Vector3 } from 'three';
import { apart, dice, high, quietly, seasonLayer } from './kit';
import { BAY, PIER } from './layout';
import { addFloes, rockFloes } from './floes';
import { scatter } from './props';
import { canvasTex, scene } from './render';
import { floorOf, pilings, type Post } from './dockBoards';
import { standing } from './modelPlaces';
import { cloudShadows, foamRing, foamStrip, SEA_Y, seaGeometry, seaMaterial, updSea } from './sea';
import type { Swatch } from './season';
import { FY } from './util';
import './ground';

const CANVAS_TEX_STEP_COUNT = 8;
const WORLD_X_THRESHOLD     = 7.5;
const POST_FOOT             = -0.3;
const POST_TALL             = 0.52;
const FALLEN: Swatch        = [0, 0, 0, 1];
const PETALS: Swatch        = [0, 1, 0, 0];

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
addFloes();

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
        hi.add(seasonLayer(scatter({ width: width - 0.5, distance: distance - 0.5, y: FY + 0.004, count: Math.round(width * distance / 1.1), colors: [0xE0812E, 0xC2562B, 0xF2B640, 0xB8642C] }).mesh({ cast: false }), FALLEN));
        hi.add(seasonLayer(scatter({ width: width - 0.5, distance: distance - 0.5, y: FY + 0.004, count: Math.round(width * distance / 1.6), colors: [0xFF9EC4, 0xFFB7D3, 0xF78FB3] }).mesh({ cast: false }), PETALS));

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
                hi.add(seasonLayer(scatter({ width: width - 0.3, distance: distance - 0.3, y: 0.004, count: Math.round(width * distance / 1.1), colors: [0xE0812E, 0xC2562B, 0xF2B640, 0xB8642C] }).mesh({ cast: false }), FALLEN));
                hi.add(seasonLayer(scatter({ width: width - 0.3, distance: distance - 0.3, y: 0.004, count: Math.round(width * distance / 1.6), colors: [0xFF9EC4, 0xFFB7D3, 0xF78FB3] }).mesh({ cast: false }), PETALS));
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
