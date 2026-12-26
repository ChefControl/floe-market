import { Box3, Frustum, Matrix4, Vector3 } from 'three';
import { casinoBoat, SALON, SHIP, UPPER } from './layout';
import { camera, shadowSize, sun, sunOff } from './render';
import { FY } from './util';

const STEP   = 0.5;
const MARGIN = 0.5;
const UP     = new Vector3(0, 1, 0);

const shadowCam = sun.shadow.camera;
const yacht     = new Box3(
    new Vector3(SHIP.x - SHIP.half, FY, SHIP.z - SHIP.beam),
    new Vector3(SHIP.x + SHIP.half, UPPER + SALON.h, SHIP.z + SHIP.beam),
);

const view    = new Frustum();
const seen    = new Matrix4();
const towards = new Vector3();
const across  = new Vector3();
const along   = new Vector3();
const corner  = new Vector3();
const reach   = { left: 0, right: 0, top: 0, bottom: 0 };

// The sun's shadows end some way from the player. That edge would show on the yacht, so they reach all of it while it's on screen.
export function shadeYacht()
{
    reach.right = reach.top = shadowSize.reach;
    reach.left = reach.bottom = -shadowSize.reach;

    if (casinoBoat.open && isOnScreen())
    {
        stretchOverYacht();
    }

    fitShadows();
}

function isOnScreen()
{
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

    return view.intersectsBox(yacht);
}

function stretchOverYacht()
{
    towards.copy(sunOff).normalize();
    across.crossVectors(UP, towards).normalize();
    along.crossVectors(towards, across);

    for (const x of [yacht.min.x, yacht.max.x])
    {
        for (const y of [yacht.min.y, yacht.max.y])
        {
            for (const z of [yacht.min.z, yacht.max.z])
            {
                stretchTo(corner.set(x, y, z).sub(sun.target.position));
            }
        }
    }
}

function stretchTo(point: Vector3)
{
    const right = point.dot(across);
    const top   = point.dot(along);
    reach.left   = Math.min(reach.left, stepped(right - MARGIN));
    reach.right  = Math.max(reach.right, stepped(right + MARGIN));
    reach.bottom = Math.min(reach.bottom, stepped(top - MARGIN));
    reach.top    = Math.max(reach.top, stepped(top + MARGIN));
}

// In steps, so that it isn't refitted every frame as the camera eases.
const stepped = (distance: number) => Math.round(distance / STEP) * STEP;

function fitShadows()
{
    const { left, right, top, bottom } = shadowCam;

    if (left === reach.left && right === reach.right && top === reach.top && bottom === reach.bottom)
    {
        return;
    }

    Object.assign(shadowCam, reach);
    shadowCam.updateProjectionMatrix();
}
