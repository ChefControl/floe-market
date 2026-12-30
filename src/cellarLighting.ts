import { Box3, type InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, type Object3D, PointLight, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isHigh, isPotato, onQuality } from './graphics';
import { apart, dice } from './kit';
import { copyGeo, scene, sun } from './render';
import { eachDrawing } from './levelCull';
import type { XZ } from './util';
import { cellar, parts, toBuild } from './cellarFloor';
import { barFrame, moving } from './soupBar';
import { bowlTable, potMesh } from './cellarHearth';
import { gongDisc } from './gong/model';
import { bakeStill, boss, lights, plain, tankFish } from './cellarOffice';

export function showCellar()
{
    buildCellar();
    cellar.visible = true;
}

export function cellarLights(on: boolean)
{
    lit = on;
    showLamps();
}

const STAND_INS       = 4;
const SWAP            = 0.3;
const standing        = () => (isPotato() ? 2 : STAND_INS);
export const standIns = apart(() => Array.from({ length: STAND_INS }, () => new PointLight(0xFFFFFF, 0)), dice(0x1A4B5));
const holds           = standIns.map(() => ({ i: -1, k: 0 }));
standIns.forEach(pointLight =>
{
    pointLight.visible = false;
    scene.add(pointLight);
});
let lit = false;

function showLamps()
{
    const low = !isHigh();
    lights.forEach(pointLight =>
    {
        pointLight.visible = lit && !low;
    });
    standIns.forEach((pointLight, index2) =>
    {
        pointLight.visible = lit && low && index2 < standing();
    });
}

onQuality(showLamps);

export function updLamps(at: XZ, dt: number)
{
    sweepPeriodically(dt);

    if (isHigh() || !lit)
    {
        return;
    }

    const held = new Set(holds.map(hold => hold.i));
    const lit_ = lights.map((pointLight, i) =>
    {
        if (pointLight.intensity <= 0)
        {
            return -1;
        }

        const distance2 = Math.hypot(pointLight.position.x - at.x, pointLight.position.z - at.z);
        const factor    = Math.max(0, 1 - distance2 / (pointLight.distance || 20));

        return (pointLight.intensity * factor * factor + 0.01 / (1 + distance2)) * (held.has(i) ? 1.2 : 1);
    });

    const collectFilter = () =>
    {
        const result = [];

        for (const i of lit_.map((_, i) => i))
        {
            if (lit_[i] >= 0)
            {
                result.push(i);
            }
        }

        return result;
    };

    const want = collectFilter().sort((first2, second) => lit_[second] - lit_[first2]).slice(0, standing());
    // (all of them at once the first time: just come down, or just switched to Low)
    const first = holds.every(hold => hold.i < 0);

    placePointLight();

    function placePointLight()
    {
        for (const [count2, height] of holds.entries())
        {
            // (a stand-in not shown, on Potato, holds nothing: it'd take the lamp the one shown is waiting for)
            if (count2 >= standing())
            {
                height.i = -1;
                height.k = 0;
                standIns[count2].intensity = 0;
                continue;
            }

            const advanceWant = () =>
            {
                if (height.i >= 0 && want.includes(height.i))
                {
                    height.k = Math.min(1, height.k + dt / SWAP);
                }
                else if ((height.k = Math.max(0, height.k - dt / SWAP)) === 0)
                {
                    height.i = want.find(i => !holds.some(hold => hold.i === i)) ?? -1;

                    if (first)
                    {
                        height.k = 1;
                    }
                }
            };

            advanceWant();

            const pointLight = standIns[count2];
            const left       = lights[height.i];

            if (!left)
            {
                pointLight.intensity = 0;
                continue;
            }

            pointLight.color.copy(left.color);
            pointLight.distance = left.distance;
            pointLight.decay = left.decay;
            pointLight.position.copy(left.position);
            pointLight.intensity = left.intensity * height.k;
        }
    }
}

onQuality(() =>
{
    for (const hold of holds)
    {
        hold.i = -1;
        hold.k = 0;
    }
});
// (each time the cellar's drawn, round where the camera looks)
eachDrawing(dt => updLamps(sun.target.position, dt));
const SMALL = 0.5;
const ROD   = 0.08;
const box3  = new Box3();
const dims  = new Vector3();
let sweepT  = 0;

function slight(mesh2: Mesh)
{
    const geometry2 = mesh2.geometry;

    if (!geometry2.boundingBox)
    {
        geometry2.computeBoundingBox();
    }

    const vector3Tuple = box3.copy(geometry2.boundingBox!).applyMatrix4(mesh2.matrixWorld).getSize(dims).toArray().sort((first2, second) => first2 - second);

    return vector3Tuple[2] < SMALL || vector3Tuple[1] < ROD;
}

function sweepShadows()
{
    const low = !isHigh();
    cellar.updateMatrixWorld();
    cellar.traverse(object =>
    {

        if ('limbShadows' in object)
        {
            (object as { limbShadows: boolean }).limbShadows = !low;
        }

        const mesh2 = object as Mesh;

        if (!mesh2.isMesh || (mesh2 as unknown as InstancedMesh).isInstancedMesh || mesh2.onBeforeShadow !== Mesh.prototype.onBeforeShadow)
        {
            return;
        }

        if (low && mesh2.castShadow && slight(mesh2))
        {
            mesh2.castShadow = false;
            mesh2.userData.slight = true;
        }
        else if (!low && mesh2.userData.slight)
        {
            mesh2.castShadow = true;
            delete mesh2.userData.slight;
        }
    });
}

onQuality(sweepShadows);

function sweepPeriodically(dt: number)
{
    if (isHigh() || isPotato() || (sweepT -= dt) > 0)
    {
        return;
    }

    sweepT = 2;
    sweepShadows();
}

function bakeAlike(root: Object3D, keep: Set<Object3D>)
{
    root.updateMatrixWorld(true);
    const toRoot = root.matrixWorld.clone().invert();
    const m4     = new Matrix4();
    const bins   = new Map<string, Mesh[]>();

    const walk = (object: Object3D) =>
    {
        for (const object2 of object.children)
        {
            if (keep.has(object2) || !object2.visible)
            {
                continue;
            }

            const mesh2 = object2 as Mesh;

            if (!mesh2.isMesh || (mesh2 as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || object2.children.length)
            {
                walk(object2);
                continue;
            }

            const mat = mesh2.material;

            if (Array.isArray(mat) || plain(mat) || (mat as MeshLambertMaterial).vertexColors)
            {
                continue;
            }

            const key = `${mat.uuid}${+mesh2.castShadow}${+mesh2.receiveShadow}${mesh2.renderOrder}`;
            (bins.get(key) ?? bins.set(key, []).get(key)!).push(mesh2);
        }
    };

    walk(root);

    addCastShadow();

    function addCastShadow()
    {
        for (const ms of bins.values())
        {
            if (ms.length < 2)
            {
                continue;
            }

            const uv   = ms.every(mesh2 => mesh2.geometry.attributes.uv);
            const geos = ms.map(mesh2 =>
            {
                const geometry2 = mesh2.geometry.index ? mesh2.geometry.toNonIndexed() : copyGeo(mesh2.geometry);

                for (const key2 of Object.keys(geometry2.attributes))
                {
                    if (key2 !== 'position' && key2 !== 'normal' && !(uv && key2 === 'uv'))
                    {
                        geometry2.deleteAttribute(key2);
                    }
                }

                m4.multiplyMatrices(toRoot, mesh2.matrixWorld);
                geometry2.applyMatrix4(m4);

                if (m4.determinant() < 0)
                {
                    for (const bufferAttribute of [geometry2.attributes.position, geometry2.attributes.normal])
                    {
                        for (let i = 0; i < bufferAttribute.count; i += 3)
                        {
                            for (let j = 0; j < bufferAttribute.itemSize; j++)
                            {
                                const time = bufferAttribute.array[(i + 1) * bufferAttribute.itemSize + j];
                                bufferAttribute.array[(i + 1) * bufferAttribute.itemSize + j] = bufferAttribute.array[(i + 2) * bufferAttribute.itemSize + j];
                                bufferAttribute.array[(i + 2) * bufferAttribute.itemSize + j] = time;
                            }
                        }
                    }
                }

                return geometry2;
            });
            const merged = mergeGeometries(geos);
            geos.forEach(geometry2 => geometry2.dispose());

            if (!merged)
            {
                continue;
            }

            const mesh2 = new Mesh(merged, ms[0].material);
            mesh2.castShadow = ms[0].castShadow;
            mesh2.receiveShadow = ms[0].receiveShadow;
            mesh2.renderOrder = ms[0].renderOrder;

            for (const mesh3 of ms)
            {
                mesh3.removeFromParent();
            }

            root.add(mesh2);
        }
    }
}

let built = false;

export function buildCellar()
{
    if (built)
    {
        return;
    }

    built = true;
    const theirs = [cellar, ...Object.values(parts)].flatMap(group => group.children);
    apart(() =>
    {
        for (const callback of toBuild)
        {
            callback();
        }

        bakeStill(cellar, new Set<Object3D>([gongDisc, potMesh, boss, tankFish, barFrame, bowlTable.g!, ...Object.values(parts), ...theirs, ...moving]));

        for (const group of [...Object.values(parts), barFrame])
        {
            bakeStill(group, new Set(theirs));
        }

        // (and the Undertow's lamps and glows, each kind merged into one: there are dozens of them)
        bakeAlike(parts.den, new Set(theirs));
    }, dice(0xCE11A));
}
