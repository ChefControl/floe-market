import { Group } from 'three';
import { bushReach, bushSize, type Bush, clearSpot, type Clear } from './woods/bushSpots';
import { isHigh, onQuality } from './graphics';
import { apart, dice } from './kit';
import { between } from './ecs/luck';
import { BEACH, HOUSE_PATH_Z, QUAY } from './layout';
import { followSeasons } from './models/paint';
import { plainerOnLow } from './models/places';
import { type Finished, joined, meshesOf, pieceOf, type Solid } from './models';
import { pineAt, type PinePart } from './woods/pines';
import { scene } from './render';
import { snowHue } from './season';
import { collarShape, snowOf } from './ground/driftShapes';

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
const WOODS                  = 104;

const BUSH = apart(() => pieceOf('snowBush', 'body') as Solid, dice(0xB054));
followSeasons(BUSH.material as Finished, 'snowBush').color = snowHue;

interface Tree { x: number; z: number; scale: number; turn: number }
interface Mound { x: number; z: number; rolls: [number, number, number] }
interface Batch { trees: Tree[]; mounds: Mound[]; isClear: Clear }

// The same woods on every start, for every player.
const luck = dice(WOODS);
const roll = (least: number, most: number) => between(luck, least, most);

const newBatch = (isClear: Clear): Batch => ({ trees: [], mounds: [], isClear });

function addTree({ trees }: Batch, x: number, z: number)
{
    const scale = roll(.8, 1.3);
    trees.push({ x, z, scale, turn: roll(0, 6) });
}

function addMound({ mounds }: Batch, x: number, z: number)
{
    mounds.push({ x, z, rolls: [roll(0, 1), roll(0, 1), roll(0, 1)] });
}

const PATCH = 14;
const LUCK  = 0x7E3E5;

// In patches of ground, so the ones off screen (and outside the sun's shadow) aren't drawn at all.
function patchesOf<Thing extends { x: number; z: number }>(things: Thing[])
{
    const patches = new Map<string, Thing[]>();

    for (const thing of things)
    {
        const key   = `${Math.floor(thing.x / PATCH)},${Math.floor(thing.z / PATCH)}`;
        const patch = patches.get(key) ?? [];
        patch.push(thing);
        patches.set(key, patch);
    }

    return [...patches.values()];
}

function batchGroup({ trees, mounds, isClear }: Batch)
{
    return apart(() =>
    {
        const whole = new Group();

        for (const patch of patchesOf(trees))
        {
            whole.add(plainerOnLow(pines(patch, 'tree'), pines(patch, 'low')));
            whole.add(snowOf(patch.map(({ x, z, scale }) => collarShape({ x, z, reach: scale * 1.05, tall: 0.24 * scale }))));
        }

        for (const patch of bushes(mounds, isClear))
        {
            whole.add(patch);
        }

        return whole;
    }, dice(LUCK));
}

function pines(trees: Tree[], part: PinePart)
{
    const group = new Group();

    for (const tree of trees)
    {
        group.add(pineAt(part, { ...tree, y: 0 }));
    }

    return group;
}

// Low goes without their shadow: a patch's would be one more thing to draw.
function bushes(mounds: Mound[], isClear: Clear)
{
    const patches = [];

    for (const patch of patchesOf(mounds.flatMap(mound => bushOf(mound, isClear))))
    {
        const whole = joined(new Group().add(...patch.map(bushAt)));

        for (const mesh of meshesOf(whole))
        {
            const cast = () =>
            {
                mesh.castShadow = isHigh();
            };

            cast();
            onQuality(cast);
        }

        patches.push(whole);
    }

    return patches;
}

function bushOf({ x, z, rolls }: Mound, isClear: Clear): Bush[]
{
    const scale = bushSize(rolls);
    const spot  = clearSpot({ x, z, reach: bushReach(scale), isClear });

    return spot ? [{ x: spot[0], z: spot[1], scale }] : [];
}

// Turned by where it stands, so that they don't all look alike.
const turnAt = (x: number, z: number) => (x * 1.7 + z * 2.3) % (Math.PI * 2);

function bushAt({ x, z, scale }: Bush)
{
    const bush = BUSH.clone();
    bush.position.set(x, 0, z);
    bush.rotation.y = turnAt(x, z);
    bush.scale.set(...scale);

    return bush;
}

// Pines by themselves, each with a turn of its own unless it's given one.
export function treeGroup(spots: [x: number, z: number, scale: number, turn?: number][])
{
    const batch = newBatch(() => true);

    for (const [x, z, scale, turn = turnAt(x, z)] of spots)
    {
        batch.trees.push({ x, z, scale, turn });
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

const both  = newBatch((x, z) => treeOK1(x, z) && treeOK2(x, z));
const only1 = newBatch(treeOK1);
const only2 = newBatch(treeOK2);

{ let i = 0;

    for (let  placed = 0; i < WORLD_TREE_SPOTS_COUNT && placed < WORLD_PLACED_LIMIT; i++)
    {
        const x        = roll(-44, 34);
        const z        = roll(-8, 40);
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

        addTree(chooseBatch(), x, z);
        placed++;
    }
}

for (let i = 0; i < WORLD_STEP_COUNT; i++)
{
    const x        = roll(-36, 30);
    const z        = roll(-6, 34);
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
