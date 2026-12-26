import {
    BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ColorManagement, ConeGeometry, CylinderGeometry,
    DirectionalLight, Euler, ExtrudeGeometry, Fog, HemisphereLight, LinearSRGBColorSpace, Material, Matrix4, Mesh,
    MeshLambertMaterial, Object3D, PCFShadowMap, PerspectiveCamera, Quaternion, Scene, ShapeGeometry, SphereGeometry,
    TorusGeometry, Vector3, WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glBack, glGone, view3d } from './errors';
import { highBuilt, isHigh, isPotato, lowAfterLoss, onQuality } from './graphics';
import { V } from './util';
import { viewSize } from './viewSize';

const PLACE_FLOAT64_ARRAY_COUNT        = 16;
const PORTRAIT_CAMERA_ASPECT_THRESHOLD = 0.8;
const SLIDE_VIEW_X_THRESHOLD           = 0.5;
const SLIDE_VIEW_Y_THRESHOLD           = 0.5;

const UPDATE_STYLE = true;

ColorManagement.enabled = false;

export const canvas = document.getElementById('game') as HTMLCanvasElement;

// (a stencil buffer for the hole under Mr. Fugu's hatch, fugu.ts, which shows the shaft below the deck through it)
export const renderer = (() =>
{
    try
    {
    // (Potato smooths no edges: smoothing takes several times the drawing's memory, and it's only chosen as the view's made)
        return new WebGLRenderer({ canvas, antialias: highBuilt, stencil: true });
    }
    catch (error)
    {
    // the browser won't give the game a 3D view (errors.ts): the game can't go on, but the dialog says why
        glGone('start', (error as Error).message);
        throw error;
    }
})();

const LOST_WAIT = 3;
let lostT: ReturnType<typeof setTimeout> | undefined;

const waitForIt = () =>
{
    lostT = setTimeout(() => (document.hidden ? waitForIt() : glGone('lost')), LOST_WAIT * 1000);
};

canvas.addEventListener('webglcontextlost', () =>
{
    if (document.hidden)
    {
        view3d.lostHidden++;
    }
    else
    {
        view3d.lost++;
        lowAfterLoss();
    }

    clearTimeout(lostT);
    waitForIt();
});
canvas.addEventListener('webglcontextrestored', () =>
{
    clearTimeout(lostT);
    glBack();
});

export const gpu = (() =>
{
    const gl    = renderer.getContext();
    const plain = String(gl.getParameter(gl.RENDERER) ?? '');

    if (plain && plain !== 'WebKit WebGL')
    {
        return plain.slice(0, 120);
    }

    const ext = gl.getExtension('WEBGL_debug_renderer_info');

    return String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) ?? plain).slice(0, 120);
})();
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = LinearSRGBColorSpace;
// the fish on the chopping block is cut with a clipping plane (fishing.ts)
renderer.localClippingEnabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

export const scene = new Scene();
scene.background = new Color(0xCFEAF5);

export class Placed
{

    walkedAt = -1;

    movedAt = -1;

    in: Placed | null | undefined = null;

    px = NaN; py = NaN; pz = NaN; qx = NaN; qy = NaN; qz = NaN; qw = NaN; sx = NaN; sy = NaN; sz = NaN;

    held: Float64Array | null = null;
}
declare module 'three'
{
    interface Object3D {

        placed?: Placed;
    }
}

let placePass = 0;

export function placementPass()
{
    return placePass;
}

const placeAll    = Object3D.prototype.updateMatrixWorld;
const buildMatrix = Object3D.prototype.updateMatrix;

const posedAs = (object: Object3D, placed2: Placed) =>
{
    const first       = object.position;
    const quaternion2 = object.quaternion;
    const scale2      = object.scale;

    return placed2.px === first.x && placed2.py === first.y && placed2.pz === first.z && placed2.qx === quaternion2.x && placed2.qy === quaternion2.y && placed2.qz === quaternion2.z && placed2.qw === quaternion2.w
    && placed2.sx === scale2.x && placed2.sy === scale2.y && placed2.sz === scale2.z;
};

const pose = (object: Object3D, placed2: Placed) =>
{
    const first       = object.position;
    const quaternion2 = object.quaternion;
    const scale2      = object.scale;
    placed2.px = first.x;
    placed2.py = first.y;
    placed2.pz = first.z;
    placed2.qx = quaternion2.x;
    placed2.qy = quaternion2.y;
    placed2.qz = quaternion2.z;
    placed2.qw = quaternion2.w;
    placed2.sx = scale2.x;
    placed2.sy = scale2.y;
    placed2.sz = scale2.z;
};

Object3D.prototype.updateMatrix = function (this: Object3D)
{
    const placed2 = this.placed;

    if (placed2 && (this.parent?.placed !== placed2.in || !posedAs(this, placed2)))
    {
        placed2.px = NaN;
    }

    buildMatrix.call(this);
};

function place({ object, force, up }: { object: Object3D; force: boolean; up: Placed | undefined })
{
    const placed2 = object.placed ??= new Placed();
    placed2.walkedAt = placePass;

    if (object.matrixAutoUpdate)
    {
        if (!posedAs(object, placed2))
        {
            buildMatrix.call(object);
            pose(object, placed2);
        }

        // (three.js's pivot moves the matrix too, unseen: one with a pivot is built again next time)
        if (object.pivot !== null)
        {
            placed2.px = NaN;
        }
    }
    else
    {
    // a matrix set by hand: placed whenever it's changed, marked or not (as it was when everything was placed)
        const elements2    = object.matrix.elements;
        const float64Array = placed2.held ??= new Float64Array(16).fill(NaN);
        placed2.px = NaN;

        for (let i = 0; i < PLACE_FLOAT64_ARRAY_COUNT; i++)
        {
            if (elements2[i] !== float64Array[i])
            {
                float64Array.set(elements2);
                object.matrixWorldNeedsUpdate = true;
                break;
            }
        }
    }

    const marked = object.matrixWorldNeedsUpdate;

    applyPlaced2();

    function applyPlaced2()
    {
        if (marked || force || placed2.in !== up || (up && up.movedAt > placed2.movedAt))
        {
            const point = object.parent;

            if (point)
            {
                object.matrixWorld.multiplyMatrices(point.matrixWorld, object.matrix);
            }
            else
            {
                object.matrixWorld.copy(object.matrix);
            }

            if (marked)
            {
                object.matrixWorldNeedsUpdate = false;
            }

            placed2.in = up;
            placed2.movedAt = placePass;
        }

        for (const object2 of object.children)
        {
            if (!object2.matrixWorldAutoUpdate)
            {
                continue;
            }

            if (!object2.visible)
            {
                if (!object2.matrixWorldNeedsUpdate)
                {
                    object2.matrixWorldNeedsUpdate = true;
                }
            }
            else if (object2.updateMatrixWorld !== placeAll)
            {
                object2.updateMatrixWorld(placed2.movedAt === placePass);
            } // one that places itself its own way
            else
            {
                place({ object: object2, force, up: placed2 });
            }
        }
    }
}

scene.updateMatrixWorld = (force = false) =>
{
    placePass++;
    place({ object: scene, force, up: undefined });
};

export const fog = new Fog(0xCFEAF5, 34, 70);
scene.fog = fog;

export const camera = new PerspectiveCamera(40, 1, 0.1, 200);

export const OFF     = V(5, 15, 12);
export const CAM_YAW = Math.atan2(OFF.x, OFF.z);

let camK = 1;

export function cameraScale()
{
    return camK;
}

function resize()
{
    const width2  = viewSize.w;
    const height2 = viewSize.h;
    renderer.setSize(width2, height2, !UPDATE_STYLE);
    camera.aspect = width2 / height2;
    const portrait = camera.aspect < PORTRAIT_CAMERA_ASPECT_THRESHOLD;
    camK = portrait ? 1.28 : 1;
    camera.fov = portrait ? 46 : 40;
    camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize);
resize();

export function slideView(x: number, y: number)
{
    if (Math.abs(x) < SLIDE_VIEW_X_THRESHOLD && Math.abs(y) < SLIDE_VIEW_Y_THRESHOLD)
    {
        if (camera.view?.enabled)
        {
            camera.clearViewOffset();
        }

        return;
    }

    const width2  = viewSize.w;
    const height2 = viewSize.h;
    camera.setViewOffset(width2, height2, x, y, width2, height2);
}

export const sky  = { bg: new Color(0xCFEAF5), hemi: 0.78 * Math.PI, sun: 0.62 * Math.PI };
export const hemi = new HemisphereLight(0xEAF7FF, 0xA9BCCB, 0.78 * Math.PI);
scene.add(hemi);
export const sun = new DirectionalLight(0xFFFFFF, 0.62 * Math.PI);

export const sunOff = V(-5, 14, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
sun.shadow.bias = -0.0006;
scene.add(sun);
scene.add(sun.target);

// How many dots across the shadows are drawn, and how far from the player they reach, in metres.
export const shadowSize = { px: 1024, reach: 14 };

export function fitRenderer()
{
    const high   = isHigh();
    const potato = isPotato();
    const px     = high ? shadowSize.px : shadowSize.px / 2;

    const chooseMin = (): number =>
    {
        if (high)
        {
            return 2;
        }

        if (potato)
        {
            return 1;
        }

        return 1.5;
    };

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, chooseMin()));
    sun.shadow.radius = high ? 3 : 1;
    sun.castShadow = !potato;

    if (sun.shadow.mapSize.x !== px || potato)
    {
        sun.shadow.mapSize.set(px, px);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
    }
}

fitRenderer();
onQuality(fitRenderer);

// ---------- materials / meshes ----------
const matCache = new Map<number, MeshLambertMaterial>();

export function mat(color2: number)
{
    let material = matCache.get(color2);

    if (!material)
    {
        material = new MeshLambertMaterial({ color: color2 });
        matCache.set(color2, material);
    }

    return material;
}

export function mesh({ geo, material: model, x = 0, y = 0, z = 0, cast = false }: { geo: BufferGeometry; material: number | Material | Material[]; x?: number; y?: number; z?: number; cast?: boolean })
{
    const mesh2 = new Mesh(geo, typeof model === 'number' ? mat(model) : model);
    mesh2.position.set(x, y, z);
    mesh2.castShadow = cast;
    mesh2.receiveShadow = true;

    return mesh2;
}

export interface CanvasTex {
    tex:    CanvasTexture;
    canvas: HTMLCanvasElement;
    ctx:    CanvasRenderingContext2D;
}
export type Draw = (context: CanvasRenderingContext2D, width2: number, height2: number) => void;

export const ctx2d = (canvas2: HTMLCanvasElement) => canvas2.getContext('2d', { willReadFrequently: true })!;

export function canvasTex(width2: number, height2: number, draw: Draw): CanvasTex
{
    const canvas2 = document.createElement('canvas');
    canvas2.width = width2;
    canvas2.height = height2;
    const ctx = ctx2d(canvas2);
    draw(ctx, width2, height2);
    const tex = new CanvasTexture(canvas2);
    tex.anisotropy = 4;

    return { tex, canvas: canvas2, ctx };
}

export function rr({ context, x, y, width: width2, height: height2, radius: radius2 }: { context: CanvasRenderingContext2D; x: number; y: number; width: number; height: number; radius: number })
{
    context.beginPath();
    context.moveTo(x + radius2, y);
    context.arcTo(x + width2, y, x + width2, y + height2, radius2);
    context.arcTo(x + width2, y + height2, x, y + height2, radius2);
    context.arcTo(x, y + height2, x, y, radius2);
    context.arcTo(x, y, x + width2, y, radius2);
    context.closePath();
}

export const FONT = '"Floe Emoji","Baloo 2","Trebuchet MS",system-ui,sans-serif';

export const MINCHO = '"Shippori Mincho B1","Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif';

export function write({ context, text, x, y, size, color, font = FONT }: { context: CanvasRenderingContext2D; text: string; x: number; y: number; size: number; color: string; font?: string })
{
    context.fillStyle = color;
    context.font = `800 ${size}px ${font}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, x, y);
}

export const EMOJI = '"Floe Emoji",serif';

export interface Part {
    geo:    BufferGeometry;
    at:     [x: number, y: number, z: number];
    rot?:   [x: number, y: number, z: number];
    scale?: [x: number, y: number, z: number];
}
const tmpM = new Matrix4();
const tmpQ = new Quaternion();
const tmpE = new Euler();
const tmpP = new Vector3();
const tmpS = new Vector3();

export const copyGeo = (geo: BufferGeometry) =>
    geo instanceof ShapeGeometry || geo instanceof ExtrudeGeometry ? geo.clone() : new BufferGeometry().copy(geo);

// Bakes many copies of simple shapes into one geometry, so a whole batch of props draws as one mesh.
export function bake(parts: Part[])
{
    return mergeGeometries(parts.map(part =>
    {
        tmpQ.setFromEuler(tmpE.set(...(part.rot ?? [0, 0, 0])));
        tmpM.compose(tmpP.set(...part.at), tmpQ, tmpS.set(...(part.scale ?? [1, 1, 1])));

        return copyGeo(part.geo).applyMatrix4(tmpM);
    }));
}

export const painted = new MeshLambertMaterial({ vertexColors: true });
const tmpC           = new Color();

export function paint<Item extends BufferGeometry>(geo: Item, color2: number)
{
    tmpC.setHex(color2);
    const count2 = geo.attributes.position.count;
    const values = new Float32Array(count2 * 3);

    for (let i = 0; i < count2; i++)
    {
        values.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
    }

    geo.setAttribute('color', new BufferAttribute(values, 3));

    return geo;
}

export const bakePainted = (parts: (Part & { c: number })[]) =>
    bake(parts.map(part => ({ ...part, geo: paint(copyGeo(part.geo), part.c) })));

// shared geometry
const geometries = {
    sphere:   new SphereGeometry(1, 14, 10),
    tail:     new ConeGeometry(0.2, 0.36, 4),
    fillet:   new CylinderGeometry(0.19, 0.19, 0.08, 14),
    log:      new CylinderGeometry(0.15, 0.17, 1, 7),
    rope:     new CylinderGeometry(0.025, 0.025, 1, 5),
    body:     new CylinderGeometry(0.22, 0.3, 0.6, 10),
    head:     new SphereGeometry(0.2, 12, 10),
    hoodBack: new SphereGeometry(0.235, 12, 10),
    hood:     new TorusGeometry(0.19, 0.065, 6, 14),
    leg:      new BoxGeometry(0.13, 0.3, 0.15),
    arm:      new BoxGeometry(0.1, 0.34, 0.12),
    eye:      new SphereGeometry(0.03, 6, 4),
    cone:     new ConeGeometry(1, 1, 8),
    cyl:      new CylinderGeometry(1, 1, 1, 10),
    box:      new BoxGeometry(1, 1, 1),
};

export { geometries as G };
