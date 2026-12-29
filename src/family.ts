import { BufferGeometry, CylinderGeometry, type Material, Matrix4, Mesh, MeshLambertMaterial, type Object3D, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { compact, detail, quietly } from './kit';
import { copyGeo, mesh, paint, painted } from './render';
import { wearing } from './family/wear';
import { type Hood, TIER_DISTANCE_THRESHOLD, TIER_DISTANCE_THRESHOLD_2, TIER_DISTANCE_THRESHOLD_3, put, shapeDice, type Host } from './familyModels';

export { type Host, QUEEN, Hood, fine, finePiece } from './familyModels';

export const family: Record<Host, Hood> = { eddie: wearing('eddieEel'), harry: wearing('harryShark'), tommy: wearing('tommyCatfish') };

export const mama = () => wearing('mamaMoray');

type Detail = 'high' | 'low' | 'shadow';
const BALL: Record<Detail, [number, number][]> = {
    // (above 25 cm: on High as built, on Low half the sides, but no fewer than 10 by 7)
    high:   [[Infinity, Infinity], [12, 8], [9, 6], [6, 4]],
    low:    [[10, 7], [9, 6], [7, 5], [5, 3]],
    shadow: [[6, 4], [6, 4], [5, 3], [4, 3]],
};

const tier = (distance: number) =>
{
    if (distance >= TIER_DISTANCE_THRESHOLD)
    {
        return 0;
    }

    if (distance >= TIER_DISTANCE_THRESHOLD_2)
    {
        return 1;
    }

    if (distance >= TIER_DISTANCE_THRESHOLD_3)
    {
        return 2;
    }

    return 3;
};

const shapes = new WeakMap<BufferGeometry, Map<string, BufferGeometry>>();

function shapeFor(geo: BufferGeometry, detail: Detail, across: number)
{
    if (!(geo instanceof SphereGeometry || geo instanceof TorusGeometry || geo instanceof CylinderGeometry))
    {
        return geo;
    }

    const time2 = tier(across);
    const key   = `${detail}${time2}`;
    let all     = shapes.get(geo);

    if (!all)
    {
        shapes.set(geo, all = new Map<string, BufferGeometry>());
    }

    let point = all.get(key);

    if (point)
    {
        return point;
    }

    point = quietly(() =>
    {
        if (geo instanceof SphereGeometry)
        {
            const first          = geo.parameters;
            let [width, height2] = BALL[detail][time2];

            if (detail === 'low' && time2 === 0)
            {
                width = Math.max(width, Math.round(first.widthSegments / 2));
                height2 = Math.max(height2, Math.round(first.heightSegments / 2));
            }

            return width >= first.widthSegments && height2 >= first.heightSegments ? geo : new SphereGeometry(first.radius, Math.min(width, first.widthSegments), Math.min(height2, first.heightSegments), first.phiStart, first.phiLength, first.thetaStart, first.thetaLength);
        }

        if (geo instanceof TorusGeometry)
        {
            const parameters2 = geo.parameters;
            const most        = { high: [6, 16], low: [4, 10], shadow: [3, 8] }[detail];

            return parameters2.radialSegments <= most[0] && parameters2.tubularSegments <= most[1] ? geo : new TorusGeometry(parameters2.radius, parameters2.tube, Math.min(parameters2.radialSegments, most[0]), Math.min(parameters2.tubularSegments, most[1]), parameters2.arc);
        }

        const parameters3 = (geo).parameters;
        const most        = { high: 12, low: 8, shadow: 6 }[detail];

        return parameters3.radialSegments <= most ? geo : new CylinderGeometry(parameters3.radiusTop, parameters3.radiusBottom, parameters3.height, most, 1, parameters3.openEnded, parameters3.thetaStart, parameters3.thetaLength);
    }, shapeDice);
    all.set(key, point);

    return point;
}

const SMALL = 0.12;
const ROD   = 0.03;
const size  = new Vector3();

const big = (geometry2: BufferGeometry) =>
{
    geometry2.computeBoundingBox();
    const vector3Tuple = geometry2.boundingBox!.getSize(size).toArray().sort((first, second) => first - second);

    return vector3Tuple[2] >= SMALL && vector3Tuple[1] >= ROD;
};

function castAs(mesh2: Mesh, shadow: BufferGeometry[])
{
    // (its drawing's its own: never merged with others, batch.ts)
    mesh2.userData.noBatch = true;

    if (!shadow.length)
    {
        mesh2.castShadow = false;

        return;
    }

    const own = mesh2.geometry.index!.count;

    for (const geometry2 of shadow)
    {
        paint(geometry2, 0);
    }

    const all = mergeGeometries([mesh2.geometry, ...shadow]);
    shadow.forEach(geometry3 => geometry3.dispose());
    mesh2.geometry.dispose();
    mesh2.geometry = all;
    all.setDrawRange(0, own);
    mesh2.onBeforeShadow = () => all.setDrawRange(own, Infinity);
    mesh2.onAfterShadow = () => all.setDrawRange(0, own);
}

const plain = (material2: Material | Material[]): material2 is MeshLambertMaterial => !Array.isArray(material2) && material2 instanceof MeshLambertMaterial
  && !material2.map && !material2.transparent && !material2.vertexColors && material2.emissive.getHex() === 0;

export function flatten(root: Object3D, keep: Set<Object3D> = new Set())
{
    root.updateMatrixWorld(true);
    const toRoot = root.matrixWorld.clone().invert();
    const m4     = new Matrix4();

    const placed = (mesh2: Mesh, attrs: string[], detail?: Detail) =>
    {
        m4.multiplyMatrices(toRoot, mesh2.matrixWorld);
        let geo = mesh2.geometry;

        if (detail)
        {
            if (!geo.boundingSphere)
            {
                geo.computeBoundingSphere();
            }

            geo = shapeFor(geo, detail, 2 * geo.boundingSphere!.radius * m4.getMaxScaleOnAxis());
        }

        // (each corner kept once, by index: one new geometry, as a copy without one took; one that had none gets one)
        const geometry2 = geo.index ? new BufferGeometry().copy(geo) : copyGeo(geo);

        if (!geometry2.index)
        {
            geometry2.setIndex(Array.from({ length: geometry2.attributes.position.count }, (_, i) => i));
        }

        for (const key2 of Object.keys(geometry2.attributes))
        {
            if (!attrs.includes(key2))
            {
                geometry2.deleteAttribute(key2);
            }
        }

        geometry2.applyMatrix4(m4);

        if (m4.determinant() < 0)
        {
            const ix = geometry2.index!.array;

            for (let i = 0; i < ix.length; i += 3)
            {
                const time2 = ix[i + 1];
                ix[i + 1] = ix[i + 2];
                ix[i + 2] = time2;
            }
        }

        return geometry2;
    };

    const flat: Mesh[]  = [];
    const finer: Mesh[] = [];
    const alike         = new Map<Material, Mesh[]>();

    const walk = ({ object, isFine }: { object: Object3D; isFine: boolean }) =>
    {
        for (const object2 of object.children)
        {
            if (keep.has(object2))
            {
                continue;
            }

            const mesh2   = object2 as Mesh;
            const enabled = isFine || !!object2.userData.fine;

            if (!mesh2.isMesh || object2.children.length)
            {
                walk({ object: object2, isFine: enabled });
                continue;
            }

            if (enabled)
            {
                if (plain(mesh2.material))
                {
                    finer.push(mesh2);
                }
            }
            else if (plain(mesh2.material))
            {
                flat.push(mesh2);
            }
            else if (!Array.isArray(mesh2.material) && !(mesh2.material as MeshLambertMaterial).vertexColors)
            {
                (alike.get(mesh2.material) ?? alike.set(mesh2.material, []).get(mesh2.material)!).push(mesh2);
            }
        }
    };

    walk({ object: root, isFine: false });

    addFlat();

    addRenderOrder();

    function addFlat()
    {
        if (flat.length)
        {
            const colour = (mesh2: Mesh) => (mesh2.material as MeshLambertMaterial).color.getHex();
            // Low's: made just as the one mesh was, on the game's luck
            const geos = flat.map(mesh2 => paint(placed(mesh2, ['position', 'normal'], 'low'), colour(mesh2)));
            const low  = put(root, mesh({ geo: mergeGeometries(geos), material: painted, x: 0, y: 0, z: 0, cast: true }));
            geos.forEach(geometry2 => geometry2.dispose());
            quietly(() =>
            {
                const collectMap = () =>
                {
                    const result = [];

                    for (const mesh2 of flat.filter(mesh2 => mesh2.castShadow))
                    {
                        result.push(placed(mesh2, ['position', 'normal'], 'shadow'));
                    }

                    return result;
                };

                castAs(low, collectMap().filter(big));
                // High's, and its finer pieces
                const all  = [...flat.filter(mesh2 => !mesh2.userData.lowOnly), ...finer];
                const hg   = all.map(mesh2 => paint(placed(mesh2, ['position', 'normal'], 'high'), colour(mesh2)));
                const high = put(root, mesh({ geo: mergeGeometries(hg), material: painted, x: 0, y: 0, z: 0, cast: true }));
                hg.forEach(geometry2 => geometry2.dispose());

                const collectMap2 = () =>
                {
                    const result = [];

                    for (const mesh2 of all.filter(mesh2 => mesh2.castShadow))
                    {
                        result.push(placed(mesh2, ['position', 'normal'], 'shadow'));
                    }

                    return result;
                };

                castAs(high, collectMap2());
                // (both with their normals and colours in bytes, as the kit's are; and High's let go of on Potato, kit.ts)
                low.userData.baked = high.userData.baked = true;
                detail(low, high);
                compact(low.geometry);
                compact(high.geometry);
            }, shapeDice);

            for (const mesh2 of [...flat, ...finer])
            {
                mesh2.removeFromParent();
            }
        }
        else
        {
            for (const mesh3 of finer)
            {
                mesh3.removeFromParent();
            }
        }
    }

    function addRenderOrder()
    {
        for (const [mat, ms] of alike)
        {
            if (ms.length < 2)
            {
                continue;
            }

            const uv     = ms.every(mesh4 => mesh4.geometry.attributes.uv);
            const geos   = ms.map(mesh4 => placed(mesh4, uv ? ['position', 'normal', 'uv'] : ['position', 'normal']));
            const merged = mergeGeometries(geos);
            geos.forEach(geometry2 => geometry2.dispose());

            if (!merged)
            {
                continue;
            }

            const mesh4 = mesh({ geo: merged, material: mat, x: 0, y: 0, z: 0, cast: ms[0].castShadow });
            mesh4.renderOrder = ms[0].renderOrder;

            for (const mesh5 of ms)
            {
                mesh5.removeFromParent();
            }

            put(root, mesh4);
        }
    }
}

export function settle({ hood, walks = false, keep = [] }: { hood: Hood; walks?: boolean; keep?: Object3D[] })
{
    const values = new Set(keep);
    flatten(hood.head, values);

    for (const arm of hood.arms)
    {
        flatten(arm, values);
    }

    flatten(hood.body, new Set([hood.head, ...hood.arms, ...keep]));

    if (walks)
    {
        for (const left of hood.legs)
        {
            flatten(left, values);
        }
    }
    else
    {
        flatten(hood, new Set([hood.body, ...keep]));
    }
}
