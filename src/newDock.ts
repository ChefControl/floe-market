import type { Object3D } from 'three';
import { BINS } from './bin';
import { boardsFor } from './dockBoards';
import { dressFishingCorner } from './dockFishing';
import { copyOf, joined, loadModels, partOf } from './dockModels';
import { dressSigns } from './dockSigns';
import { dressStreet, loadStreetPictures } from './dockStreet';
import { note } from './errors';
import { quietly } from './kit';
import { keepOldLooks, type OldLook, replaceLooks, type Spot } from './oldLooks';
import { standing, still } from './dockPlaces';

const MODELS = [
    'deckPlanks', 'choppingTable', 'tunaFish', 'cleaver', 'harpoonTurret', 'harpoonDart', 'ropeCoil', 'dockPiling', 'iceTray', 'headBucket',
    'bollard', 'pedalBin', 'fishFillet', 'fishNet', 'sled', 'billboard', 'giantPhone', 'korkiStatue', 'marketStall', 'radio', 'fuguHatch',
    'flyerSheet', 'banknote', 'tvAdScreen', 'bloggerCamera', 'shutWindowBoard', 'adPosters', 'priceBoard', 'lifeRing', 'fenceLog', 'newsBox',
];

// Models that stand where the old look stood, with nothing else to do.
const STANDING = [
    'bollard', 'ropeCoil', 'lifeRing', 'choppingTable', 'headBucket', 'iceTray', 'fishNet', 'newsBox', 'giantPhone', 'tvAdScreen',
    'bloggerCamera', 'shutWindowBoard',
];

const PEDAL_BINS = 3;
const FIRST_TURN = 0.75;
const NECK       = 0.32;
const SHAFT      = 0.2;
const TWIST      = 2.4;

export async function buildNewDock()
{
    try
    {
        await Promise.all([loadModels(MODELS), loadStreetPictures()]);
    }
    catch (cause)
    {
        note(`The new dock's models are missing (npm run art): ${String(cause)}`);
        keepOldLooks();

        return;
    }

    quietly(dressDock);
}

function dressDock()
{
    replaceLooks('deckPlanks', layFloor);
    replaceLooks('dockPiling', drivePosts);

    for (const name of STANDING)
    {
        replaceLooks(name, look => standing(name, look));
    }

    dressFishingCorner();
    dressStreet();
    dressSigns();
    dressBins();
}

function layFloor({ parent, size }: OldLook)
{
    const floor = boardsFor(size!);
    floor.position.y = size!.top;

    for (const mesh of floor.children)
    {
        mesh.castShadow = false;
    }

    parent.add(floor);
}

function drivePosts({ parent, spots = [] }: OldLook)
{
    parent.add(still(spots.map(postAt)));
}

function postAt({ x, y, z, tall = 1 }: Spot, i: number)
{
    const post = copyOf('dockPiling');
    partOf(post, 'shaft').scale.y = (tall - NECK) / SHAFT;
    partOf(post, 'head').position.y = tall - NECK;
    partOf(post, 'snow').position.y = tall;
    post.position.set(x, y, z);
    post.rotation.y = i * TWIST;

    return post;
}

function dressBins()
{
    for (const bin of BINS.slice(0, PEDAL_BINS))
    {
        const model = copyOf('pedalBin');
        bin.pedal = partOf(model, 'pedal');
        bin.g.clear();
        bin.lid.clear();
        bin.lid.add(joined(lidOf(model)));
        bin.g.add(model, bin.lid);
    }

    BINS[0].g.rotation.y = FIRST_TURN;
}

function lidOf(model: Object3D)
{
    const lid = partOf(model, 'lid');
    lid.removeFromParent();
    lid.position.set(0, 0, 0);

    return lid;
}
