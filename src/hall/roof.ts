import type { Object3D } from 'three';
import { type Finished, joined, meshesOf, type Solid } from '../models';
import { amount, capLight, SNOWY } from '../season';
import type { XZ } from '../util';

const FAINT      = 0.04;
const FADE_SPEED = 8;
const SOLID_FROM = 0.95;
const UNSEEN     = 0.01;

type IsNear = (point: XZ) => boolean;

interface Side {
    tiles:  Solid[];
    snow:   Solid[];
    isNear: IsNear;
    // How much of it is there, from FAINT to 1.
    solid:  number;
}

const sides: Side[] = [];

// One side of a roof, which fades by itself while the player is near enough to be hidden by it.
export function roofSide({ tiles, snow, isNear }: { tiles: Object3D; snow: Object3D; isNear: IsNear })
{
    const side = { tiles: seeThrough(tiles), snow: seeThrough(snow), isNear, solid: 1 };

    for (const cap of side.snow)
    {
        (cap.material as Finished).color = capLight;
        cap.castShadow = false;
    }

    sides.push(side);

    return [...side.tiles, ...side.snow];
}

function seeThrough(part: Object3D)
{
    const meshes = meshesOf(joined(part));

    for (const mesh of meshes)
    {
        mesh.material = mesh.material.clone();
        mesh.material.transparent = true;
    }

    return meshes;
}

export function fadeRoofs(dt: number, point: XZ, all: boolean)
{
    const winter = amount(SNOWY);

    for (const side of sides)
    {
        const wanted = !all && side.isNear(point) ? FAINT : 1;
        side.solid += (wanted - side.solid) * Math.min(1, dt * FADE_SPEED);
        drawTiles(side.tiles, side.solid);
        drawSnow(side.snow, side.solid * winter);
    }
}

function drawTiles(tiles: Solid[], solid: number)
{
    for (const mesh of tiles)
    {
        mesh.material.opacity = solid;
        mesh.material.depthWrite = mesh.castShadow = solid > SOLID_FROM;
    }
}

function drawSnow(snow: Solid[], solid: number)
{
    for (const mesh of snow)
    {
        mesh.material.opacity = solid;
        mesh.material.depthWrite = solid > SOLID_FROM;
        mesh.visible = solid > UNSEEN;
    }
}
