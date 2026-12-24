export { FLOE_SIZE } from './season';
import { oldLook, type Spot } from './oldLooks';
import { Group, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { roadOn } from './backdrop';
import { ROAD1_X, ROAD2_X, ROAD_HALF } from './ecs/marketPlan';
import { at as atXZ, Build, quietly, seasonLayer } from './kit';
import { BEACH, HOUSE_PATH_Z, QUAY } from './layout';
import { fenceLog, logSnow } from './props';
import { bake, G, mat, mesh, scene, type Part } from './render';
import { bush, pineTier, pineTrunk, road as roadProp } from './propsWorld';
import { PAL, seasonal } from './season';
import { FY, rand } from './util';
import { GAP_Z_THRESHOLD, GROUP_Z_THRESHOLD, HOUSE_PATH_X_THRESHOLD, MESH_STEP_COUNT, NEXT_THRESHOLD, ROAD_Z_LIMIT, SNOWY, TREE_OK_X_LIMIT, TREE_OK_X_THRESHOLD, TREE_OK_X_THRESHOLD_2, TREE_OK_X_THRESHOLD_3, TREE_OK_X_THRESHOLD_4, TREE_OK_X_THRESHOLD_5, TREE_OK_X_THRESHOLD_6, TREE_OK_X_THRESHOLD_7, TREE_OK_Z_LIMIT, TREE_OK_Z_LIMIT_2, TREE_OK_Z_THRESHOLD, TREE_OK_Z_THRESHOLD_2, TREE_OK_Z_THRESHOLD_3, TREE_OK_Z_THRESHOLD_4, TREE_OK_Z_THRESHOLD_5, WORLD_PLACED_LIMIT, WORLD_STEP_COUNT, WORLD_THRESHOLD, WORLD_TREE_SPOTS_COUNT, WORLD_X_THRESHOLD_2, WORLD_X_THRESHOLD_3, WORLD_X_THRESHOLD_4, WORLD_Z_LIMIT, WORLD_Z_THRESHOLD, WORLD_Z_THRESHOLD_2, deck1, deck2, high } from './marketGround';

export { ROAD1_X, ROAD2_X, ROAD_HALF };

export { planks, updFloes } from './marketGround';

export const gapLogs: Object3D[]  = [];
export const quayLogs: Object3D[] = [];
// Fence south of the restaurant's line: gone in stage 2. Logs stand on the deck, so the group shrinks into it.
const fence1 = new Group();
scene.add(fence1);
// The logs that stay put are baked into one mesh for the whole fence and one for fence1 (two draw calls, not ~80).
const logs: Part[]                                                                             = [];
const logs1: Part[]                                                                            = [];
const hiLogs: { x: number; z: number; h: number; into: Part[] | Object3D; along: 'x' | 'z' }[] = [];

function log({ x, z, into, along }: { x: number; z: number; into: Part[] | null; along: 'x' | 'z' })
{
    const height         = rand(.78, .98);
    const at: Part['at'] = [x, FY + height / 2 - 0.05, z];

    if (into)
    {
        into.push({ geo: G.log, at, scale: [1, height, 1] });
        hiLogs.push({ x, z, h: height, into, along });

        return null;
    }

    const group = quietly(() => new Group());
    scene.add(group);
    const left = mesh({ geo: G.log, material: 0xB0724A, x: at[0], y: at[1], z: at[2], cast: true });
    left.scale.y = height;
    group.add(left);
    hiLogs.push({ x, z, h: height, into: group, along });

    return group;
}

for (let z = -6.2; z <= WORLD_Z_LIMIT; z += 0.5)
{
    if (z > QUAY.z0 && z < QUAY.z1 + 0.15)
    {
        quayLogs.push(log({ x: -7.85, z, into: null, along: 'z' })!);
    }
    else
    {
        log({ x: -7.85, z, into: z > WORLD_Z_THRESHOLD ? logs1 : logs, along: 'z' });
    }
}

for (let x = -7.35; x <= WORLD_X_THRESHOLD_2; x += 0.5)
{
    if (x > WORLD_X_THRESHOLD_3 && x < WORLD_X_THRESHOLD_4)
    {
        continue;
    }

    log({ x, z: 7.85, into: logs1, along: 'x' });
}

for (let z = -6.2; z < WORLD_Z_THRESHOLD_2; z += 0.5)
{
    if (Math.abs(z - HOUSE_PATH_Z) < WORLD_THRESHOLD)
    {
        continue;
    } // the gap for the path to her house

    const gap = z > -2.3 && z < GAP_Z_THRESHOLD;

    const chooseInto = (): Part[] | null =>
    {
        if (gap)
        {
            return null;
        }

        if (z > GROUP_Z_THRESHOLD)
        {
            return logs1;
        }

        return logs;
    };

    const group = log({ x: 7.85, z, into: chooseInto(), along: 'z' });

    if (group)
    {
        gapLogs.push(group);
    }
}

const lowFence  = mesh({ geo: bake(logs), material: 0xB0724A, x: 0, y: 0, z: 0, cast: true });
const lowFence1 = mesh({ geo: bake(logs1), material: 0xB0724A, x: 0, y: 0, z: 0, cast: true });
scene.add(lowFence);
fence1.add(lowFence1);

{
    // lashed to the next log along, if it's in the same mesh and right beside it
    const wood  = new Map<Part[] | Object3D, Build>();
    const snow  = new Map<Part[] | Object3D, Build>();
    const spots = new Map<Part[] | Object3D, Spot[]>();
    hiLogs.forEach((hiLog, i) =>
    {
        const count2 = hiLogs[i + 1];
        const next   = count2 && count2.into === hiLog.into && count2.along === hiLog.along && Math.hypot(count2.x - hiLog.x, count2.z - hiLog.z) < NEXT_THRESHOLD;
        const matrix = atXZ({ x: hiLog.x, y: FY - 0.05, z: hiLog.z });

        if (!wood.has(hiLog.into))
        {
            wood.set(hiLog.into, new Build());
            snow.set(hiLog.into, new Build());
            spots.set(hiLog.into, []);
        }

        spots.get(hiLog.into)!.push({ x: hiLog.x, y: FY - 0.05, z: hiLog.z, tall: hiLog.h, tied: next ?? false, along: hiLog.along });
        quietly(() =>
        {
            wood.get(hiLog.into)!.addAll(fenceLog(hiLog.h, next ? 0.5 : 0, hiLog.along), matrix);
            snow.get(hiLog.into)!.addAll(logSnow(hiLog.h), matrix);
        });
    });

    const lowOf = (into: Part[] | Object3D) =>
    {
        if (into === logs)
        {
            return lowFence;
        }

        if (into === logs1)
        {
            return lowFence1;
        }

        return (into as Object3D).children[0];
    };

    const parentOf = (into: Part[] | Object3D) =>
    {
        if (into === logs)
        {
            return scene;
        }

        if (into === logs1)
        {
            return fence1;
        }

        return into as Object3D;
    };

    for (const [into, second] of wood)
    {
        const low  = lowOf(into);
        const logs = high(parentOf(into), () =>
        {
            const group2 = new Group();
            group2.add(second.mesh(), seasonLayer(snow.get(into)!.mesh({ cast: false }), SNOWY));

            return group2;
        }, low);
        oldLook('fenceLog', { parent: parentOf(into), old: [low, logs], spots: spots.get(into)! });
    }
}

// ---------- roads ----------
const dashGeo = new PlaneGeometry(0.12, 0.9);
const dashMat = new MeshBasicMaterial({ color: 0xE8EEF2 });

function road(x: number)
{
    const group2 = new Group();
    group2.position.x = x;
    scene.add(group2);
    const mesh4 = mesh({ geo: new PlaneGeometry(ROAD_HALF * 2, 130), material: 0x6B7785 });
    mesh4.rotation.x = -Math.PI / 2;
    group2.add(mesh4);
    const dashes: Part[] = [];

    for (let z = -64; z < ROAD_Z_LIMIT; z += 2.2)
    {
        dashes.push({ geo: dashGeo, at: [0, 0.01, z], rot: [-Math.PI / 2, 0, 0] });
    }

    const lines = new Mesh(bake(dashes), dashMat);
    group2.add(lines);
    const low = quietly(() => new Group());
    low.add(mesh4, lines);
    group2.add(low);
    high(group2, () =>
    {
        const hi                  = new Group();
        const { road: tar, snow } = roadProp(130, ROAD_HALF, [HOUSE_PATH_Z]);
        hi.add(tar.mesh({ cast: false }), seasonLayer(snow.mesh({ cast: false }), SNOWY));

        return hi;
    }, low);

    return group2;
}

const road1 = road(ROAD1_X);
const road2 = road(ROAD2_X);
road2.visible = false;
// past its two ends, each carries on, bends east and joins the road behind the hills (backdrop.ts)
road1.add(roadOn(ROAD1_X));
road2.add(roadOn(ROAD2_X));
const TIERS: [radius: number, height: number, y: number][] = [[0.75, 0.9, 0.75], [0.58, 0.8, 1.3], [0.4, 0.7, 1.8]];

export const TREE_MATS: Material[] = [
    mat(0x7A5236), seasonal(PAL.pine), seasonal(PAL.pine2), seasonal(PAL.drift), seasonal(PAL.bush),
];
type Batch = Part[][];
const newBatch = (): Batch => TREE_MATS.map(() => []);

function addTree({ batch, x, z, scale: scale2, radius = rand(0, 6) }: { batch: Batch; x: number; z: number; scale: number; radius?: number })
{
    batch[0].push({ geo: G.cyl, at: [x, 0.25 * scale2, z], scale: [.12 * scale2, .5 * scale2, .12 * scale2] });
    TIERS.forEach(([rad, height, y], i) =>
    {
        batch[1 + i % 2].push({ geo: G.cone, at: [x, y * scale2, z], rot: [0, radius, 0], scale: [rad * scale2, height * scale2, rad * scale2] });
        batch[3].push({ geo: G.cone, at: [x, (y + height * .28) * scale2, z], rot: [0, radius, 0], scale: [rad * .62 * scale2, height * .46 * scale2, rad * .62 * scale2] });
    });
}

function addMound(batch: Batch, x: number, z: number)
{
    batch[4].push({ geo: G.sphere, at: [x, 0, z], scale: [rand(.6, 1.6), rand(.25, .5), rand(.6, 1.4)] });
}

const TREE_PATCH = 14;

function batchGroup(batch: Batch)
{
    const group2 = new Group();
    batch.forEach((parts, i) =>
    {
        if (!parts.length)
        {
            return;
        }

        const mesh4 = mesh({ geo: bake(parts), material: TREE_MATS[i], x: 0, y: 0, z: 0, cast: i < MESH_STEP_COUNT });
        group2.add(mesh4);
    });
    const low = quietly(() => new Group());

    // (a batch the luck left with no trees has nothing to move, and three.js logs an error for an empty add)
    if (group2.children.length)
    {
        low.add(...group2.children);
    }

    group2.add(low);
    high(group2, () =>
    {
    // baked in patches of ground, so the ones off screen (and outside the sun's shadow) aren't drawn at all
        const hi      = new Group();
        const patches = new Map<string, { trunks: Build; needles: Build[]; drift: Build; bushes: Build }>();

        const patch = (part: Part) =>
        {
            const key = `${Math.floor(part.at[0] / TREE_PATCH)},${Math.floor(part.at[2] / TREE_PATCH)}`;
            let time2 = patches.get(key);

            if (!time2)
            {
                patches.set(key, time2 = { trunks: new Build(), needles: [new Build(), new Build()], drift: new Build(), bushes: new Build() });
            }

            return time2;
        };

        for (const part of batch[0])
        {
            pineTrunk(patch(part).trunks, part);
        }

        for (const i of [1, 2])
        {
            for (const part2 of batch[i])
            {
                const time2 = patch(part2);
                pineTier({ needles: time2.needles[i - 1], drift: time2.drift, part: part2, stagger: i === 2 });
            }
        }

        for (const part3 of batch[4])
        {
            bush(patch(part3).bushes, part3);
        }

        for (const { trunks, needles, drift, bushes } of patches.values())
        {
            if (!trunks.empty)
            {
                hi.add(trunks.mesh());
            }

            needles.forEach((build2, i) =>
            {
                if (!build2.empty)
                {
                    hi.add(build2.mesh({ cast: true, material: TREE_MATS[1 + i] as MeshLambertMaterial }));
                }
            });

            if (!drift.empty)
            {
                hi.add(drift.mesh({ cast: false, material: TREE_MATS[3] as MeshLambertMaterial }));
            }

            if (!bushes.empty)
            {
                hi.add(bushes.mesh({ cast: false, material: TREE_MATS[4] as MeshLambertMaterial }));
            }
        }

        return hi;
    }, low);

    return group2;
}

export function treeGroup(spots: [x: number, z: number, scale: number, radius?: number][])
{
    const batch = newBatch();

    for (const [x, z, scale2, radius] of spots)
    {
        addTree({ batch, x, z, scale: scale2, radius });
    }

    return batchGroup(batch);
}

const housePath = (x: number, z: number) => x > HOUSE_PATH_X_THRESHOLD && z > HOUSE_PATH_Z - 4 && z < HOUSE_PATH_Z + 4.5;
const quay      = (x: number, z: number) => x > QUAY.x0 - 1.5 && x < -7 && z < QUAY.z1 + 1.2;

function treeOK1(x: number, z: number)
{
    if (x > -8.8 && x < TREE_OK_X_THRESHOLD && z > -7.2 && z < TREE_OK_Z_THRESHOLD)
    {
        return false;
    }

    if (quay(x, z))
    {
        return false;
    }

    if (x > TREE_OK_X_THRESHOLD_2 && x < TREE_OK_X_THRESHOLD_3)
    {
        return false;
    }

    if (housePath(x, z))
    {
        return false;
    }

    if (x > -5 && x < TREE_OK_X_THRESHOLD_4 && z > TREE_OK_Z_THRESHOLD_2 && z < TREE_OK_Z_LIMIT)
    {
        return false;
    }

    return z > -6.2;
}

// In the way on the beach, where the player walks.
const onTheSand = (x: number, z: number) => x > BEACH.x0 - 0.5 && x < BEACH.x1 + 0.5 && z < BEACH.z1 + 0.5;

function treeOK2(x: number, z: number)
{
    if (onTheSand(x, z))
    {
        return false;
    }

    if (x > -8.8 && x < TREE_OK_X_THRESHOLD && z > -7.2 && z < 2)
    {
        return false;
    }

    if (quay(x, z))
    {
        return false;
    }

    if (housePath(x, z))
    {
        return false;
    }

    return finishTreeOK2();

    function finishTreeOK2()
    {
        if (x > -11.6 && x < TREE_OK_X_THRESHOLD_5 && z > TREE_OK_Z_THRESHOLD_3 && z < TREE_OK_Z_THRESHOLD_4)
        {
            return false;
        }

        if (x > TREE_OK_X_THRESHOLD_6 && x < TREE_OK_X_THRESHOLD_7)
        {
            return false;
        }

        if (x > -3 && x < TREE_OK_X_LIMIT && z > TREE_OK_Z_LIMIT && z < TREE_OK_Z_LIMIT_2)
        {
            return false;
        }

        if (x > -40 && x < -10.2 && z > -7 && z < TREE_OK_Z_THRESHOLD_5)
        {
            return false;
        }

        return z > -6.2;
    }
}

const both                                                                     = newBatch();
const only1                                                                    = newBatch();
const only2                                                                    = newBatch();
export const treeSpots: { x: number; z: number; one: boolean; two: boolean }[] = [];

{ let i = 0;

    for (let  placed = 0; i < WORLD_TREE_SPOTS_COUNT && placed < WORLD_PLACED_LIMIT; i++)
    {
        const x        = rand(-44, 34);
        const z        = rand(-8, 40);
        const enabled  = treeOK1(x, z);
        const enabled2 = treeOK2(x, z);

        if (!enabled && !enabled2)
        {
            continue;
        }

        const chooseBatch = (): Batch =>
        {
            if (enabled && enabled2)
            {
                return both;
            }

            if (enabled)
            {
                return only1;
            }

            return only2;
        };

        addTree({ batch: chooseBatch(), x, z, scale: rand(.8, 1.3) });
        treeSpots.push({ x, z, one: enabled, two: enabled2 });
        placed++;
    }
}

for (let i = 0; i < WORLD_STEP_COUNT; i++)
{
    const x        = rand(-36, 30);
    const z        = rand(-6, 34);
    const first    = treeOK1(x, z);
    const enabled3 = treeOK2(x, z);

    const chooseAddMound = (): Batch =>
    {
        if (first && enabled3)
        {
            return both;
        }

        if (first)
        {
            return only1;
        }

        return only2;
    };

    if (first || enabled3)
    {
        addMound(chooseAddMound(), x, z);
    }
}

const trees1 = batchGroup(only1);
const trees2 = batchGroup(only2);
scene.add(batchGroup(both), trees1, trees2);
trees2.visible = false;
export const stage1Only = { fence: fence1, road: road1, trees: trees1 };
export const stage2Only = { road: road2, trees: trees2 };

export function swapDecks()
{
    deck1.visible = false;
    deck2.visible = true;
}

export const openQuayGap = () => quayLogs.forEach(object =>
{
    object.visible = false;
});

export const closeGap = () => gapLogs.forEach(object =>
{
    object.visible = true;
});
