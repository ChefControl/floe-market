import { Box3, Frustum, type InstancedMesh, Matrix4, type Mesh, type Object3D, Ray, Sphere, Vector3 } from 'three';
import { CELLAR_Y, level } from './layout';
import { camera, scene, sun, sunOff } from './render';

const CASTS_SHADOW = true;

const ABOVE = CELLAR_Y + 15;

export const cellarAway = { now: () => false };

const PER_FRAME          = 48;
const up                 = new WeakMap<Object3D, boolean>();
const below              = new WeakMap<Object3D, boolean>();
const box                = new Box3();
const hidden: Object3D[] = [];
let next                 = 0;
let wasDown              = false;
let last                 = 0;
let nextBelow            = 0;
let wasAway              = false;

const piece = new Box3();

function bounds(object: Object3D, settled: () => boolean): boolean
{
    object.updateWorldMatrix(false, false);
    const geo = (object as Mesh).geometry;

    if (geo !== undefined)
    {
    // (an instanced mesh's own box, round all its copies, as three.js' Box3 takes it)
        const im = object as InstancedMesh;

        if (im.boundingBox !== undefined)
        {
            if (im.boundingBox === null)
            {
                im.computeBoundingBox();
            }

            piece.copy(im.boundingBox!);
        }
        else
        {
            if (geo.boundingBox === null)
            {
                geo.computeBoundingBox();
            }

            piece.copy(geo.boundingBox!);
        }

        box.union(piece.applyMatrix4(object.matrixWorld));

        if (settled())
        {
            return false;
        }
    }

    for (const object2 of object.children)
    {
        if (!bounds(object2, settled))
        {
            return false;
        }
    }

    return true;
}

// Whether something reaches down out of the world, or up out of the cellar: what it reaches so far, past ABOVE.
const reachesDown = () => box.min.y <= ABOVE;
const reachesUp   = () => box.max.y >= ABOVE;

function judge(object: Object3D)
{
    // (the effects' and the fans' instanced meshes are drawn on both levels: never measured)
    box.makeEmpty();
    const value = !(object as InstancedMesh).isInstancedMesh && bounds(object, reachesDown) && !box.isEmpty() && box.min.y > ABOVE;
    up.set(object, value);

    return value;
}

function judgeBelow(object: Object3D)
{
    // (what's marked as the cellar's own needn't be measured)
    box.makeEmpty();
    const enabled = !!object.userData.below || (!(object as InstancedMesh).isInstancedMesh && bounds(object, reachesUp) && !box.isEmpty() && box.max.y < ABOVE);
    below.set(object, enabled);

    return enabled;
}

function hideBelow()
{
    const kids = scene.children;

    if (!wasAway)
    {
        kids.forEach(judgeBelow);
        wasAway = true;
    }
    else
    {
        for (let i = 0; i < Math.min(PER_FRAME, kids.length); i++)
        {
            judgeBelow(kids[nextBelow = (nextBelow + 1) % kids.length]);
        }
    }

    for (const kid of kids)
    {
        if (kid.visible && (below.get(kid) ?? judgeBelow(kid)))
        {
            kid.visible = false;
            hidden.push(kid);
        }
    }
}

const show = () =>
{
    for (const object of hidden)
    {
        object.visible = true;
    }

    hidden.length = 0;
};

export function hideAbove(): () => void
{
    if (!level.down)
    {
        if (wasDown)
        {
            unfit();
            seenAll();
        }

        wasDown = false;
        last = 0;

        if (cellarAway.now())
        {
            hideBelow();
        }
        else
        {
            wasAway = false;
        }

        return show;
    }

    wasAway = false;
    fitShadows();
    cullFigures();
    const now = performance.now();
    const dt  = Math.min(0.1, (now - drawnAt) / 1000);
    drawnAt = now;

    addKids();

    function addKids()
    {
        for (const callback of beforeDrawing)
        {
            callback(dt);
        }

        const kids = scene.children;

        if (!wasDown)
        {
            kids.forEach(judge);
            wasDown = true;
        }
        else
        {
            for (let i = 0; i < Math.min(PER_FRAME, kids.length); i++)
            {
                judge(kids[next = (next + 1) % kids.length]);
            }
        }

        for (const kid of kids)
        {
            if (kid.visible && (up.get(kid) ?? judge(kid)) && kid.position.y > ABOVE)
            {
                kid.visible = false;
                hidden.push(kid);
            }
        }
    }

    last = hidden.length;

    return show;
}

const beforeDrawing: ((dt: number) => void)[] = [];
let drawnAt                                   = performance.now();

export const eachDrawing = (callback: (dt: number) => void) =>
{
    beforeDrawing.push(callback);
};

export const leftOut = () => last;

export const judged = (object: Object3D) => ({ up: judge(object), below: judgeBelow(object) });

const LEVELS = [0, 3.2];
const MARGIN = 2.5;
const STEP   = 0.5;
const MOST   = 24;

const CORNERS   = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
const shadowCam = sun.shadow.camera;
const kept      = { left: 0, right: 0, top: 0, bottom: 0 };
let fitted      = false;
const ray       = new Ray();
const hit       = new Vector3();
const ax        = new Vector3();
const ay        = new Vector3();
const az        = new Vector3();
const vector    = new Vector3();

function fitShadows()
{
    if (!fitted)
    {
        fitted = true;
        Object.assign(kept, { left: shadowCam.left, right: shadowCam.right, top: shadowCam.top, bottom: shadowCam.bottom });
    }

    camera.updateMatrixWorld();
    shadowCam.up.set(-camera.matrixWorld.elements[8], 0, -camera.matrixWorld.elements[10]).normalize();
    az.copy(sunOff).normalize();
    ax.copy(shadowCam.up).cross(az).normalize();
    ay.copy(az).cross(ax);
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;

    applyRay();

    function applyRay()
    {
        for (const height of LEVELS)
        {
            for (const [progress, value] of CORNERS)
            {
                ray.origin.setFromMatrixPosition(camera.matrixWorld);
                ray.direction.set(progress, value, 0.5).unproject(camera).sub(ray.origin).normalize();
                // (a corner that misses the floor, over the horizon: as far as the fog)
                const time = ray.direction.y < -1e-3 ? (CELLAR_Y + height - ray.origin.y) / ray.direction.y : 60;
                ray.at(Math.min(time, 60), hit).sub(sun.target.position);
                const px = vector.copy(hit).dot(ax);
                const py = vector.copy(hit).dot(ay);
                x0 = Math.min(x0, px);
                x1 = Math.max(x1, px);
                y0 = Math.min(y0, py);
                y1 = Math.max(y1, py);
            }
        }
    }

    // (in half-metre steps, so it isn't remade every frame as the camera eases)
    const snap   = ({ value2, up }: { value2: number; up: boolean }) => Math.max(-MOST, Math.min(MOST, (up ? Math.ceil : Math.floor)(value2 / STEP) * STEP));
    const second = { left: snap({ value2: x0 - MARGIN, up: false }), right: snap({ value2: x1 + MARGIN, up: true }), bottom: snap({ value2: y0 - MARGIN, up: false }), top: snap({ value2: y1 + MARGIN, up: true }) };

    if (second.left !== shadowCam.left || second.right !== shadowCam.right || second.top !== shadowCam.top || second.bottom !== shadowCam.bottom)
    {
        Object.assign(shadowCam, second);
        shadowCam.updateProjectionMatrix();
    }
}

function unfit()
{
    if (!fitted)
    {
        return;
    }

    fitted = false;
    Object.assign(shadowCam, kept);
    shadowCam.up.set(0, 1, 0);
    shadowCam.updateProjectionMatrix();
}

export const shadowBox = () => ({ left: shadowCam.left, right: shadowCam.right, top: shadowCam.top, bottom: shadowCam.bottom });

const figures = new Map<Object3D, boolean>();

// A figure (family.ts' Hood) that casts its shadow only while it could be seen (down in the cellar).
export function castsWhenSeen(object: Object3D)
{
    figures.set(object, CASTS_SHADOW);
}

const TALL = 2.2;
const view = new Frustum();
const vp   = new Matrix4();
const ball = new Sphere();
const lay  = new Vector3();

function casting({ object, on }: { object: Object3D; on: boolean })
{
    figures.set(object, on);
    object.traverse(object2 =>
    {
        const mesh = object2 as Mesh;

        if (!mesh.isMesh)
        {
            return;
        }

        if (on)
        {
            if (mesh.userData.castWhenSeen)
            {
                mesh.castShadow = true;
            }
        }
        else if (mesh.castShadow)
        {
            mesh.userData.castWhenSeen = true;
            mesh.castShadow = false;
        }
    });
}

function cullFigures()
{
    if (!figures.size)
    {
        return;
    }

    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    view.setFromProjectionMatrix(vp);
    // (the shadow's tip, from a figure's top: away from the sun, as far along the floor as the sun is low)
    lay.set(-sunOff.x, 0, -sunOff.z).multiplyScalar(TALL / sunOff.y);

    for (const [object, was] of figures)
    {
        object.getWorldPosition(ball.center);
        ball.center.y += TALL / 2;
        ball.center.addScaledVector(lay, 0.5);
        ball.radius = TALL / 2 + lay.length() / 2 + 0.4;
        const seen = object.visible && view.intersectsSphere(ball);

        if (seen !== was)
        {
            casting({ object, on: seen });
        }
    }
}

function seenAll()
{
    for (const [object, was] of figures)
    {
        if (!was)
        {
            casting({ object, on: true });
        }
    }
}

export const figuresCasting = () => [...figures.values()].filter(Boolean).length;
