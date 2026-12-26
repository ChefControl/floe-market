import { Color, Group, InstancedMesh, type Material, MeshLambertMaterial, Object3D } from 'three';
import { apart, dice } from './kit';
import { copyOf, type Finished, isMissing, meshesOf } from './models';
import { followSeasons } from './models/paint';
import { lawnHeight } from './propsSpring';
import { scene } from './render';
import { amount, onBlend, onSeason, PAL, seasonal, snowHue, SNOWY, type Swatch } from './season';
import { GRASSES, type Lawn, plantsOf, ROSES, SASAS } from './wild/spots';

const LUCK        = 0x3A5A;
const GROUND      = -0.02;
const GRASS_DEPTH = 0.01;
// A little lighter than the lawn, or the grass gets lost in it.
const GRASS_LIGHT = 1.08;
const HALF_TURNED = 0.5;
// How far the snow covers the grass, so that only the tallest tips show in winter.
const SNOW_DEPTH = 0.3;

const FLOWERING: Swatch = [0, 1, 1, 0];
const WITH_HIPS: Swatch = [0, 0, 0, 1];

const spot  = new Object3D();
const light = new Color();

const beds: Bed[] = [];

// Grass, dwarf bamboo and beach roses all over the lawn, in the same places for everybody.
export const wild = apart(() => new Group().add(grass(), ...SASAS.map(bush), ...ROSES.map(rose)), dice(LUCK));
scene.add(wild);
plantLawn('market');

export function plantLawn(lawn: Lawn)
{
    for (const bed of beds)
    {
        plant(bed, lawn);
    }
}

function grass()
{
    const group = new Group();

    if (isMissing(GRASSES[0]))
    {
        return group;
    }

    const material = grassPaint();

    for (const name of GRASSES)
    {
        const [{ geometry }] = meshesOf(copyOf(name));
        group.add(newBed({ geometry, material, name, y: GROUND - GRASS_DEPTH }));
    }

    buryInWinter(group);

    return group;
}

function buryInWinter(group: Group)
{
    const sink = () =>
    {
        group.position.y = -SNOW_DEPTH * amount(SNOWY);
    };

    sink();
    onBlend(sink);
}

// All eight share a picture that only shades, so the lawn's own colours show in every season.
function grassPaint()
{
    const [first]  = meshesOf(copyOf(GRASSES[0]));
    const material = seasonal(PAL.ground.map(brighter) as Swatch);
    material.map = (first.material as MeshLambertMaterial).map;

    return material;
}

function brighter(colour: number)
{
    return new Color(colour).multiplyScalar(GRASS_LIGHT).getHex();
}

function rose(name: string)
{
    const plant = bush(name);
    inSeason(plant.getObjectByName('flowers'), FLOWERING);
    inSeason(plant.getObjectByName('hips'), WITH_HIPS);

    return plant;
}

function bush(name: string)
{
    const group  = new Group();
    const meshes = meshesOf(copyOf(name));

    if (!meshes.length)
    {
        return group;
    }

    const material = bushPaint(meshes[0].material as Finished, name);

    for (const mesh of meshes)
    {
        const plants = newBed({ geometry: mesh.geometry, material, name, y: GROUND });
        plants.name = mesh.name;
        group.add(plants);
    }

    return group;
}

function bushPaint(from: Finished, name: string)
{
    const material = from.clone();
    material.color = snowHue;

    return followSeasons(material, name);
}

function inSeason(part: Object3D | undefined, when: Swatch)
{
    if (!part)
    {
        return;
    }

    const show = () =>
    {
        part.visible = amount(when) > HALF_TURNED;
    };

    show();
    onSeason(show);
    onBlend(show);
}

interface Bed { mesh: InstancedMesh; name: string; y: number }

function newBed({ geometry, material, name, y }: { geometry: InstancedMesh['geometry']; material: Material; name: string; y: number })
{
    const most = Math.max(plantsOf('market', name).length, plantsOf('restaurant', name).length);
    const mesh = new InstancedMesh(geometry, material, most);
    mesh.castShadow = mesh.receiveShadow = true;
    beds.push({ mesh, name, y });

    return mesh;
}

function plant({ mesh, name, y }: Bed, lawn: Lawn)
{
    const plants = plantsOf(lawn, name);
    mesh.count   = plants.length;

    for (const [i, { x, z, turn, size, light: shade }] of plants.entries())
    {
        spot.position.set(x, y + heightOf(lawn, x, z), z);
        spot.rotation.y = turn;
        spot.scale.setScalar(size);
        spot.updateMatrix();
        mesh.setMatrixAt(i, spot.matrix);
        mesh.setColorAt(i, light.setScalar(shade));
    }

    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    mesh.computeBoundingSphere();
}

// The rice terrace's hill comes with the restaurant.
function heightOf(lawn: Lawn, x: number, z: number)
{
    if (lawn === 'market')
    {
        return 0;
    }

    return lawnHeight(x, z);
}
