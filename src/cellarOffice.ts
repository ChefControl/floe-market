import { DAIS, DRUMS as DRUM_SPOTS } from './ecs/cellarFurniture';
import { AdditiveBlending, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PointLight, type Side as Facing } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BENCH, DEN_BAR, DESKS, HEARTH, TEPPO } from './ecs/cellarPlan';
import { Fugu } from './fugu';
import { apart, dice, quietly } from './kit';
import { ARENA, DEN, GROW, PREP, RESTO } from './layout';
import { standing } from './models/places';
import { copyGeo, mesh, paint, scene } from './render';
import { BEAM_R, CY, LADDER, OCCLUDE_HEIGHT_THRESHOLD, OCCLUDE_NY_THRESHOLD, OFFICE, RING, SHOW_VENUE_TIME_LIMIT, WOOD_DARK, add, box, cellar, compute, later, log, parts } from './cellarFloor';
import { tankFish } from './cellarOffice/fish';
import { officeFurniture } from './cellarOffice/furniture';

// ---------- the teppo post, where the sparring partner slaps ----------
later(() =>
{
    log({ parent: cellar, color: 0x7A5236, x: TEPPO.x, y: CY + 1.3, z: TEPPO.z, radius: 2.2, height: 2.6 });
});
export { swimTank, tankFish } from './cellarOffice/fish';

export const boss = quietly(() => new Fugu(), dice(0xF0A2));

later(() =>
{
    boss.position.set(OFFICE.x, CY + DAIS.h, OFFICE.z - 0.8);
    boss.scale.setScalar(1.15);
    cellar.add(boss, tankFish, ...officeFurniture());
});
// ---------- the ladder up to the dock, in the daylight coming down through the hatch ----------
later(() =>
{
    cellar.add(standing('dockLadder', [LADDER]));
    const beam = add(cellar, mesh({ geo: new ConeGeometry(BEAM_R, 7.2, 20, 1, true), material: new MeshBasicMaterial({ color: 0xBFE3FF, transparent: true, opacity: 0.09, blending: AdditiveBlending, depthWrite: false }) }));
    beam.position.set(LADDER.x, CY + 3.6, LADDER.z);
    beam.renderOrder = 2;
});
// ---------- the drummers' drums (the Underground Arena's) ----------
export const DRUMS = DRUM_SPOTS.map(({ x, z }) => compute(x, CY, z));
later(() =>
{
    for (const at of DRUMS)
    {
        const group = add(parts.drums, new Group());
        group.position.set(at.x, CY, at.z);
        const mesh2 = add(group, mesh({ geo: new CylinderGeometry(0.42, 0.42, 0.55, 16), material: 0x7A3B2E, x: 0, y: 0.75, z: 0, cast: true }));
        mesh2.rotation.z = Math.PI / 2;

        for (const scale2 of [-1, 1])
        {
            add(group, mesh({ geo: new CylinderGeometry(0.43, 0.43, 0.02, 16), material: 0xF2E6CC, x: scale2 * 0.28, y: 0.75, z: 0 })).rotation.z = Math.PI / 2;
        }

        box({ parent: group, color: WOOD_DARK, x: 0, y: 0.3, z: 0, sx: 0.5, sy: 0.6, sz: 0.5 });
    }
});

export function showVenue(time: number)
{
    parts.bleachers.visible = time >= 1;
    parts.tier.visible = parts.drums.visible = time >= 2;
    parts.vip.visible = time >= SHOW_VENUE_TIME_LIMIT;
}

export function showDen(on = true)
{
    parts.den.visible = on;
    parts.denHidden.visible = !on;
    lights[9].intensity = on ? DEN_GLOW[0] : 0;
    lights[10].intensity = on ? DEN_GLOW[1] : 0;
    lights[11].intensity = on ? DEN_GLOW[2] : 0;
    lights[12].intensity = on ? DEN_GLOW[3] : 0;
}

export function showGrowRoom(on = true)
{
    parts.grow.visible = on;
    parts.hidden.visible = !on;
    lights[7].intensity = on ? GROW_GLOW : 0;
}

export const lights = [
    new PointLight(0xFFD7A0, 16, 15, 1.2), new PointLight(0xFF9A5A, 9, 10, 1.5), new PointLight(0xFF9A5A, 9, 10, 1.5),
    new PointLight(0xFF9A4A, 8, 8, 1.5), new PointLight(0xCFE8FF, 10, 7, 1.4), new PointLight(0xFFC77A, 8, 9, 1.4),
    new PointLight(0xFFD08A, 8, 9, 1.4), new PointLight(0x9CE6C8, 9, 11, 1.4), new PointLight(0xFFC98A, 7, 8, 1.4),

    ...apart(() => [new PointLight(0xB8E6DE, 12, 13, 1.3), new PointLight(0xFFA27A, 7, 8, 1.4), new PointLight(0xFFD9A0, 7, 7, 1.4), new PointLight(0xFFC4A8, 7, 7, 1.4)], dice(0xDE11)),
    // (and Mama Moray's warm light over her hall and its wing, on dice of its own too)
    ...apart(() => [new PointLight(0xFFC080, 8, 11, 1.4)], dice(0x4E572)),
];
lights[0].position.set(RING.x, CY + 5.35, RING.z);
lights[1].position.set(RING.x, CY + 3.4, ARENA.z0 + 1.5);
lights[2].position.set(ARENA.x0 + 1.5, CY + 3.4, RING.z + 1);
lights[3].position.set(HEARTH.x, CY + 1.1, HEARTH.z + 1.3);
lights[4].position.set(LADDER.x - 1.2, CY + 4, LADDER.z + 0.8);
lights[5].position.set(OFFICE.x + 1.5, CY + 3.4, OFFICE.z + 1.2);
lights[6].position.set((PREP.x0 + PREP.x1) / 2 + 1, CY + 3.2, (PREP.z0 + PREP.z1) / 2);
lights[7].position.set((GROW.x0 + GROW.x1) / 2, CY + 3.0, (GROW.z0 + GROW.z1) / 2);
lights[8].position.set(BENCH.x + 2.2, CY + 2.8, BENCH.z);
lights[9].position.set((DEN.x0 + DEN.x1) / 2 + 1, CY + 3.0, DEN.z0 + 3.2);
lights[10].position.set(DEN_BAR.x0 + 1.5, CY + 2.3, DEN.z0 + 3.4);
lights[11].position.set(DESKS.harry.x + 0.6, CY + 2.3, DESKS.harry.z + 0.5);
lights[12].position.set(DESKS.eddie.x + 1.0, CY + 2.3, DESKS.eddie.z);
lights[13].position.set(RESTO.x1 - 1.0, CY + 2.7, RESTO.z1 + 0.3);
const GROW_GLOW = lights[7].intensity;
const DEN_GLOW  = [lights[9].intensity, lights[10].intensity, lights[11].intensity, lights[12].intensity];
lights[7].intensity = lights[9].intensity = lights[10].intensity = lights[11].intensity = lights[12].intensity = 0;
lights.forEach(pointLight =>
{
    pointLight.visible = false;
    scene.add(pointLight);
});
export const CELLAR_SKY = { bg: new Color(0x1B1512), sky: 0xFFD7A8, grd: 0x4A3428, hemi: 0.4, sun: 0xFFC98F, sunI: 0.34 };
const bakedMats         = new Map<Facing, MeshLambertMaterial>();
const bakedMat          = (side: Facing) => bakedMats.get(side) ?? bakedMats.set(side, new MeshLambertMaterial({ vertexColors: true, side })).get(side)!;
const AO                = { low: 0.6, up: 0.55, under: 0.85 };

function occlude(geometry2: BufferGeometry, lift: number)
{
    const pos = geometry2.attributes.position;
    const nor = geometry2.attributes.normal;
    const col = geometry2.attributes.color;

    for (let i = 0; i < pos.count; i++)
    {
        const height = pos.getY(i) + lift;
        const ny     = nor.getY(i);

        if (ny > OCCLUDE_NY_THRESHOLD && height < OCCLUDE_HEIGHT_THRESHOLD)
        {
            continue;
        }

        const factor = Math.min(1, Math.max(0, height / AO.up));
        const item   = (AO.low + (1 - AO.low) * factor * factor * (3 - 2 * factor)) * (ny < -0.5 ? AO.under : 1);
        col.setXYZ(i, col.getX(i) * item, col.getY(i) * item, col.getZ(i) * item);
    }
}

export const plain = (material2: Material | Material[]): material2 is MeshLambertMaterial => !Array.isArray(material2) && material2 instanceof MeshLambertMaterial
  && !material2.map && !material2.transparent && material2.opacity === 1 && !material2.vertexColors && material2.emissive.getHex() === 0;

export function bakeStill(root: Object3D, keep: Set<Object3D>)
{
    root.updateMatrixWorld(true);
    const toRoot        = root.matrixWorld.clone().invert();
    const m4            = new Matrix4();
    const lift          = root.matrixWorld.elements[13] - CY;
    const bins          = new Map<string, BufferGeometry[]>();
    const baked: Mesh[] = [];

    const walk = (object: Object3D) =>
    {
        for (const object2 of object.children)
        {
            if (keep.has(object2) || !object2.visible)
            {
                continue;
            }

            const mesh2 = object2 as Mesh;

            if (!mesh2.isMesh || (mesh2 as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || object2.children.length || !plain(mesh2.material))
            {
                walk(object2);
                continue;
            }

            const geometry2 = mesh2.geometry.index ? mesh2.geometry.toNonIndexed() : copyGeo(mesh2.geometry);

            const applyBufferAttribute = () =>
            {
                for (const key2 of Object.keys(geometry2.attributes))
                {
                    if (key2 !== 'position' && key2 !== 'normal')
                    {
                        geometry2.deleteAttribute(key2);
                    }
                }

                m4.multiplyMatrices(toRoot, mesh2.matrixWorld);
                geometry2.applyMatrix4(m4);

                // (mirrored, its triangles turn inside out: turned back)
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
            };

            applyBufferAttribute();

            paint(geometry2, mesh2.material.color.getHex());
            occlude(geometry2, lift);
            const key = `${+mesh2.castShadow}${+mesh2.receiveShadow}${mesh2.material.side}`;
            (bins.get(key) ?? bins.set(key, []).get(key)!).push(geometry2);
            baked.push(mesh2);
        }
    };

    walk(root);

    for (const mesh2 of baked)
    {
        mesh2.removeFromParent();
    }

    for (const [key, geos] of bins)
    {
        const mesh3 = new Mesh(mergeGeometries(geos), bakedMat(Number(key[2]) as Facing));
        mesh3.castShadow = key[0] === '1';
        mesh3.receiveShadow = key[1] === '1';
        root.add(mesh3);
        geos.forEach(geometry2 => geometry2.dispose());
    }
}
