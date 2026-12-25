import { Group, type Material, type MeshLambertMaterial } from 'three';
import { Build, high, quietly } from './kit';
import { BEACH, HOUSE_PATH_Z, QUAY } from './layout';
import { bake, G, mat, mesh, scene, type Part } from './render';
import { bush, pineTier, pineTrunk } from './propsWorld';
import { PAL, seasonal } from './season';
import { rand } from './util';

const MESH_STEP_COUNT        = 3;
const HOUSE_PATH_X_THRESHOLD = 8.2;
const TREE_OK_X_THRESHOLD    = 8.8;
const TREE_OK_Z_THRESHOLD    = 8.8;
const TREE_OK_X_THRESHOLD_2  = 8.2;
const TREE_OK_X_THRESHOLD_3  = 11.4;
const TREE_OK_X_THRESHOLD_4  = 8.6;
const TREE_OK_Z_THRESHOLD_2  = 8.4;
const TREE_OK_Z_LIMIT        = 20;
const TREE_OK_X_THRESHOLD_5  = 13.2;
const TREE_OK_Z_THRESHOLD_3  = 0.5;
const TREE_OK_Z_THRESHOLD_4  = 23.4;
const TREE_OK_X_THRESHOLD_6  = 12.6;
const TREE_OK_X_THRESHOLD_7  = 15.8;
const TREE_OK_X_LIMIT        = 3;
const TREE_OK_Z_LIMIT_2      = 46;
const TREE_OK_Z_THRESHOLD_5  = 13.4;
const WORLD_TREE_SPOTS_COUNT = 900;
const WORLD_PLACED_LIMIT     = 96;
const WORLD_STEP_COUNT       = 40;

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

export const trees1 = batchGroup(only1);
export const trees2 = batchGroup(only2);
scene.add(batchGroup(both), trees1, trees2);
trees2.visible = false;
