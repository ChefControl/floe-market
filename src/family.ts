import { BufferGeometry, CylinderGeometry, DoubleSide, Group, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { compact, detail, quietly } from './kit';
import { copyGeo, G, mesh, paint, painted } from './render';
import { FLOWERS_STEP_COUNT, Hood, MAMA_STEP_COUNT, QUEEN, TIER_DISTANCE_THRESHOLD, TIER_DISTANCE_THRESHOLD_2, TIER_DISTANCE_THRESHOLD_3, TWEED, cloth, curl, eddie, frownGeo, harry, lidGeo, put, shapeDice, type Host, whisker } from './familyModels';

export { type Host, QUEEN, Hood, fine, finePiece } from './familyModels';

function tommy()
{
    const hood    = new Hood({ coat: TWEED, lapel: 0x57422B, shirt: 0xA8402F, hand: 0x6F6A52 });
    const SKIN    = 0x6F6A52;
    const BELLY   = 0xC9BE98;
    const LIP     = 0x57523F;
    const LID     = 0x5C5744;
    const WHISKER = new MeshLambertMaterial({ color: 0xB3AC90, transparent: true, opacity: 0.75 });
    const scarf   = put(hood.body, mesh({ geo: new TorusGeometry(0.13, 0.04, 6, 14), material: 0xA8402F, x: 0, y: 0.9, z: 0.02 }));
    scarf.rotation.x = Math.PI / 2;
    const head2 = hood.head;
    addSphere();

    function addSphere()
    {
        put(head2, mesh({ geo: G.cyl, material: SKIN, x: 0, y: 0.05, z: 0.02, cast: true })).scale.set(0.15, 0.22, 0.14);
        put(head2, mesh({ geo: G.sphere, material: SKIN, x: 0, y: 0.26, z: 0.03, cast: true })).scale.set(0.27, 0.2, 0.25);
        put(head2, mesh({ geo: G.sphere, material: BELLY, x: 0, y: 0.17, z: 0.07 })).scale.set(0.21, 0.11, 0.2);
        put(head2, mesh({ geo: G.sphere, material: 0x2A1E18, x: 0, y: 0.215, z: 0.235 })).scale.set(0.16, 0.02, 0.05);
        put(head2, mesh({ geo: G.sphere, material: LIP, x: 0, y: 0.233, z: 0.24 })).scale.set(0.175, 0.026, 0.05);

        for (const scale2 of [-1, 1])
        {
            put(head2, mesh({ geo: G.sphere, material: 0xD9C35A, x: scale2 * 0.15, y: 0.35, z: 0.2 })).scale.setScalar(0.04);
            put(head2, mesh({ geo: G.sphere, material: 0x111111, x: scale2 * 0.153, y: 0.348, z: 0.236 })).scale.set(0.016, 0.022, 0.008);
            const lid = put(head2, mesh({ geo: lidGeo, material: LID, x: scale2 * 0.15, y: 0.35, z: 0.2 }));
            lid.scale.setScalar(0.046);
            lid.rotation.set(0.35, 0, scale2 * 0.55);
            whisker({ parent: head2, material: WHISKER, pts: curl({ scale: scale2, x0: 0.15, y0: 0.23, z0: 0.245, len: 0.2, drop: 0.17, waves: 3 }), radius: 0.008 });
            whisker({ parent: head2, material: WHISKER, pts: curl({ scale: scale2, x0: 0.05, y0: 0.17, z0: 0.235, len: 0.07, drop: 0.1, waves: 2 }), radius: 0.006 });
            const fin = put(head2, mesh({ geo: G.cone, material: 0x5C5744, x: scale2 * 0.29, y: 0.22, z: 0 }));
            fin.scale.set(0.05, 0.12, 0.02);
            fin.rotation.z = -scale2 * 1.25;
        }

        for (const radius2 of [0.6, -0.4])
        {
            const plaster = put(head2, mesh({ geo: G.box, material: 0xE9D3A8, x: -0.15, y: 0.39, z: 0.19 }));
            plaster.scale.set(0.08, 0.022, 0.01);
            plaster.rotation.set(-0.5, -0.6, radius2);
        }
    }

    addCap();

    function addCap()
    {
        const cap = put(head2, mesh({ geo: G.sphere, material: 0x4D533E, x: 0, y: 0.44, z: 0, cast: true }));
        cap.scale.set(0.28, 0.1, 0.27);
        cap.rotation.x = -0.1;
        const peak = put(head2, mesh({ geo: G.sphere, material: 0x3E4232, x: 0, y: 0.41, z: 0.2 }));
        peak.scale.set(0.21, 0.02, 0.12);
        peak.rotation.x = 0.18;
        const band = put(head2, mesh({ geo: new TorusGeometry(1, 0.06, 6, 24), material: 0x2E3226, x: 0, y: 0.47, z: 0 }));
        band.rotation.x = Math.PI / 2;
        band.scale.set(0.272, 0.262, 0.2);
        const card = put(head2, mesh({ geo: new PlaneGeometry(0.1, 0.14), material: new MeshLambertMaterial({ map: QUEEN, side: DoubleSide }), x: 0.15, y: 0.53, z: 0.19 }));
        card.rotation.set(-0.15, 0.45, -0.16);
    }

    return hood;
}

export function mama()
{
    const EEL    = 0x7E9A3A;
    const THROAT = 0xB4C46A;
    const SPOT   = 0xDCD47A;
    const CHEEK  = 0xE88A8A;
    const APRON  = 0xF6F2EA;
    const hood   = new Hood({ coat: 0x7A3E8E, lapel: 0x5A2A6E, shirt: APRON, hand: EEL });
    // (a little rounder than the men: the coat's her dress, let out)
    hood.body.children[0].scale.set(1.3, 1, 1.22);
    // the apron, its bib and its strings
    const apron = put(hood.body, mesh({ geo: G.sphere, material: APRON, x: 0, y: 0.5, z: 0.215 }));
    apron.scale.set(0.24, 0.3, 0.06);
    put(hood.body, mesh({ geo: G.sphere, material: APRON, x: 0, y: 0.78, z: 0.235 })).scale.set(0.13, 0.12, 0.03);

    addPearl();

    function addPearl()
    {
        for (const scale2 of [-1, 1])
        {
            const strap = put(hood.body, mesh({ geo: G.box, material: APRON, x: scale2 * 0.1, y: 0.87, z: 0.2 }));
            strap.scale.set(0.03, 0.12, 0.1);
            strap.rotation.x = -0.5;
        }

        put(hood.body, mesh({ geo: G.box, material: APRON, x: 0, y: 0.62, z: 0 })).scale.set(0.6, 0.03, 0.5);
        // the pearls, round her neck
        const PEARL = new MeshLambertMaterial({ color: 0xF6EEE2, emissive: 0x2A2620 });

        for (let i = 0; i < MAMA_STEP_COUNT; i++)
        {
            const angle = -1.2 + (2.4 * i) / 10;
            put(hood.body, mesh({ geo: G.sphere, material: PEARL, x: Math.sin(angle) * 0.15, y: 0.9 - Math.cos(angle) * 0.035, z: Math.cos(angle) * 0.15 + 0.03 })).scale.setScalar(0.022);
        }
    }

    const group = put(hood.head, new Group());
    put(group, mesh({ geo: G.cyl, material: EEL, x: 0, y: 0.15, z: 0, cast: true })).scale.set(0.17, 0.32, 0.16);
    drawScarf();

    function drawScarf()
    {
        put(group, mesh({ geo: G.cyl, material: THROAT, x: 0, y: 0.13, z: 0.05 })).scale.set(0.13, 0.27, 0.12);
        put(group, mesh({ geo: G.sphere, material: EEL, x: 0, y: 0.37, z: 0.07, cast: true })).scale.set(0.19, 0.16, 0.28);
        const jaw = put(group, mesh({ geo: G.sphere, material: THROAT, x: 0, y: 0.3, z: 0.1 }));
        jaw.scale.set(0.15, 0.06, 0.24);

        for (const [first, y] of [[0.5, 0.06], [-0.7, 0.13], [1.3, 0.21], [-1.4, 0.03]])
        {
            const sp = put(group, mesh({ geo: G.sphere, material: SPOT, x: Math.sin(first) * 0.17, y, z: Math.cos(first) * 0.16 }));
            sp.scale.set(0.022, 0.022, 0.006);
            sp.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(Math.sin(first), 0, Math.cos(first)).normalize());
        }

        // a wide smile (a frown's arc the other way up), and rosy cheeks
        addSmile();

        function addSmile()
        {
            const smile = put(group, mesh({ geo: frownGeo, material: 0x3A1A1A, x: 0, y: 0.33, z: 0.33 }));
            smile.scale.set(1.15, 0.55, 1);
            smile.rotation.set(-0.25, 0, Math.PI);

            for (const scale3 of [-1, 1])
            {
                put(group, mesh({ geo: G.sphere, material: CHEEK, x: scale3 * 0.12, y: 0.35, z: 0.27 })).scale.set(0.04, 0.025, 0.02);
            }

            const glint = new MeshBasicMaterial({ color: 0xFFFFFF });

            for (const scale4 of [-1, 1])
            {
                const x = scale4 * 0.085;
                put(group, mesh({ geo: G.sphere, material: 0xF4E27A, x, y: 0.44, z: 0.28 })).scale.setScalar(0.04);
                put(group, mesh({ geo: G.sphere, material: 0x111111, x, y: 0.44, z: 0.316 })).scale.set(0.016, 0.02, 0.006);
                put(group, mesh({ geo: G.sphere, material: glint, x: x + 0.008, y: 0.447, z: 0.321 })).scale.setScalar(0.005);
                const lid = put(group, mesh({ geo: lidGeo, material: EEL, x, y: 0.44, z: 0.28 }));
                lid.scale.setScalar(0.046);
                lid.rotation.x = -0.75;

                // (three lashes off each lid's edge)
                for (const factor of [-1, 0, 1])
                {
                    const lash = put(group, mesh({ geo: G.box, material: 0x1A1A1A, x: x + scale4 * 0.02 + factor * 0.014, y: 0.478, z: 0.3 }));
                    lash.scale.set(0.004, 0.022, 0.004);
                    lash.rotation.z = -scale4 * 0.4 - factor * 0.3;
                }
            }
        }

        // the headscarf: a flowered cloth over the top of her head and down to her neck behind, knotted on top
        const FLOWERS = cloth((context, width, hh) =>
        {
            context.fillStyle = '#D85A8A';
            context.fillRect(0, 0, width, hh);

            for (const [fx, fy, col] of [[14, 14, '#F6E27A'], [46, 22, '#FFFFFF'], [26, 46, '#F6E27A'], [54, 54, '#FFFFFF'], [6, 38, '#FFFFFF']] as const)
            {
                context.fillStyle = col;

                for (let index2 = 0; index2 < FLOWERS_STEP_COUNT; index2++)
                {
                    const angle2 = (index2 / 5) * Math.PI * 2;
                    context.beginPath();
                    context.arc(fx + Math.cos(angle2) * 4, fy + Math.sin(angle2) * 4, 3, 0, Math.PI * 2);
                    context.fill();
                }

                context.fillStyle = '#E8902A';
                context.beginPath();
                context.arc(fx, fy, 2, 0, Math.PI * 2);
                context.fill();
            }
        }, 3, 2);
        const scarf = put(group, mesh({ geo: lidGeo, material: FLOWERS, x: 0, y: 0.42, z: 0.02, cast: true }));
        scarf.scale.set(0.205, 0.17, 0.27);
        scarf.rotation.x = -0.3;
        put(group, mesh({ geo: G.sphere, material: FLOWERS, x: 0, y: 0.3, z: -0.12 })).scale.set(0.17, 0.16, 0.12);

        for (const scale5 of [-1, 1])
        {
            const knot = put(group, mesh({ geo: G.sphere, material: FLOWERS, x: scale5 * 0.06, y: 0.6, z: -0.02 }));
            knot.scale.set(0.08, 0.05, 0.05);
            knot.rotation.z = scale5 * 0.6;
        }

        put(group, mesh({ geo: G.sphere, material: FLOWERS, x: 0, y: 0.6, z: -0.02 })).scale.setScalar(0.04);
    }

    return hood;
}

export const family: Record<Host, Hood> = { eddie: eddie(), harry: harry(), tommy: tommy() };
type Detail = 'high' | 'low' | 'shadow';
const BALL: Record<Detail, [number, number][]> = {
    // (above 25 cm: on High as built, on Low half the sides, but no fewer than 10 by 7)
    high:   [[Infinity, Infinity], [12, 8], [9, 6], [6, 4]],
    low:    [[10, 7], [9, 6], [7, 5], [5, 3]],
    shadow: [[6, 4], [6, 4], [5, 3], [4, 3]],
};

const tier = (distance: number) =>
{
    const chooseTier = () =>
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

    return (chooseTier());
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

    addRenderOrder();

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
