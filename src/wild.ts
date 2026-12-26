import { Color, Group, InstancedMesh, type Material, MeshLambertMaterial, Object3D } from 'three';
import { apart, dice } from './kit';
import { copyOf, type Finished, isMissing, meshesOf } from './models';
import { followSeasons } from './models/paint';
import { lawnHeight } from './propsSpring';
import { scene } from './render';
import { amount, onBlend, onSeason, PAL, seasonal, snowHue, SNOWY, type Swatch } from './season';
import { GRASSES, type Plant, plantsOf, ROSES, SASAS } from './wild/spots';

const LUCK        = 0x3A5A;
const GROUND      = -0.02;
const GRASS_DEPTH = 0.01;
// A little lighter than the lawn, or the grass gets lost in it.
const GRASS_LIGHT = 1.08;
const HALF_TURNED = 0.5;
// How far the snow covers the grass, so that only the tallest tips show in winter.
const SNOW_DEPTH = 0.3;

const FLOWERING: Swatch = [0, 1, 1, 0];
const WITH_HIPS: Swatch = [1, 0, 0, 1];

const spot  = new Object3D();
const light = new Color();

// Grass, dwarf bamboo and beach roses all over the lawn of stage 2, in the same places for everybody.
export const wild = apart(() => new Group().add(grass(), ...SASAS.map(bush), ...ROSES.map(rose)), dice(LUCK));
wild.visible = false;
scene.add(wild);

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
        group.add(planted({ geometry, material, plants: plantsOf(name), y: GROUND - GRASS_DEPTH }));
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
        const plants = planted({ geometry: mesh.geometry, material, plants: plantsOf(name), y: GROUND });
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

interface Planting { geometry: InstancedMesh['geometry']; material: Material; plants: Plant[]; y: number }

function planted({ geometry, material, plants, y }: Planting)
{
    const mesh = new InstancedMesh(geometry, material, plants.length);

    for (const [i, plant] of plants.entries())
    {
        spot.position.set(plant.x, y + lawnHeight(plant.x, plant.z), plant.z);
        spot.rotation.y = plant.turn;
        spot.scale.setScalar(plant.size);
        spot.updateMatrix();
        mesh.setMatrixAt(i, spot.matrix);
        mesh.setColorAt(i, light.setScalar(plant.light));
    }

    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();

    return mesh;
}
