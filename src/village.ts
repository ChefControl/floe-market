import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three';
import { apart, dice, snowLayer } from './kit';
import { HOUSE_PATH_Z } from './layout';
import { placed } from './models/places';
import { copyIn, copyOf, joined, partOf, type Solid } from './models';
import { PAL, seasonalSnow, type Swatch } from './season';

const LANE = { x: 43, z0: -14, z1: 26, width: 2.4 };
const LINK = { x0: 25.2, z: HOUSE_PATH_Z, width: 1.6 };

// Trodden snow in winter, darker than it looks: the sun shines full on it.
const EARTH: Swatch = [0xB2C2D3, PAL.path[1], PAL.path[2], PAL.path[3]];

const LANE_HEIGHT  = 0.004;
const FRONT_GARDEN = 2;
const CHAPEL       = { behindLane: 4.75, y: -0.03 };

const MODEL = { width: 3.5, height: 2.55, depth: 4.4 };

const LAMPLIGHT = 0xFFD98A;
const LUCK      = 0x7111A;

const WEST = -1;
const EAST = 1;

type Paint = 'rose' | 'white' | 'sand' | 'blue' | 'cream' | 'paper';

interface House { z: number; side: -1 | 1; width: number; depth: number; height: number; paint: Paint; pines: 1 | 2 }

// Down the lane, each with its door to it. The width is away from the lane, the depth along it.
const HOUSES: House[] = [
    { z: -11.5, side: WEST, width: 3.4, depth: 4.6, height: 2.5, paint: 'rose', pines: 1 },
    { z: -5.2, side: WEST, width: 3.8, depth: 4.2, height: 2.7, paint: 'white', pines: 2 },
    { z: 0.6, side: WEST, width: 3.2, depth: 4.8, height: 2.4, paint: 'sand', pines: 1 },
    { z: 12.2, side: WEST, width: 3.6, depth: 4.4, height: 2.6, paint: 'blue', pines: 2 },
    { z: 18.6, side: WEST, width: 3.4, depth: 4.0, height: 2.5, paint: 'cream', pines: 1 },
    { z: 24.4, side: WEST, width: 3.8, depth: 4.6, height: 2.7, paint: 'paper', pines: 2 },
    { z: -12.8, side: EAST, width: 3.6, depth: 4.4, height: 2.6, paint: 'cream', pines: 1 },
    { z: -6.6, side: EAST, width: 3.2, depth: 4.0, height: 2.4, paint: 'blue', pines: 2 },
    { z: -0.6, side: EAST, width: 3.8, depth: 4.8, height: 2.7, paint: 'rose', pines: 1 },
    { z: 13.6, side: EAST, width: 3.4, depth: 4.6, height: 2.5, paint: 'white', pines: 2 },
    { z: 20.2, side: EAST, width: 3.6, depth: 4.2, height: 2.6, paint: 'sand', pines: 1 },
    { z: 26, side: EAST, width: 3.2, depth: 4.4, height: 2.4, paint: 'paper', pines: 2 },
];

const laneX = (z: number) => LANE.x + 1.2 * Math.sin(z / 9);

type PlantPine = (x: number, z: number, size: number) => void;

// `plant` puts a pine down with all the other far ones.
export function village(plant: PlantPine)
{
    for (const house of HOUSES)
    {
        plantBehind(house, plant);
    }

    return apart(() => new Group().add(...buildings(), lane()), dice(LUCK));
}

const middleOf = ({ z, side, width }: House) => laneX(z) + side * (LANE.width / 2 + FRONT_GARDEN + width / 2);

function plantBehind(house: House, plant: PlantPine)
{
    const { z, side, width, depth, pines } = house;
    const wall                             = middleOf(house) + side * width / 2;
    plant(wall + side * 1.6, z - depth * 0.3, 0.9);

    if (pines === 2)
    {
        plant(wall + side * 2.4, z + depth * 0.35, 1.1);
    }
}

// All the houses and the chapel, as one mesh for each paint job, one for the lit windows and two for the snow.
function buildings()
{
    const solid = new Group();
    const snow  = new Group();
    const light = new MeshBasicMaterial({ name: 'Lamp', color: LAMPLIGHT });

    for (const model of [...HOUSES.map(houseAt), chapel()])
    {
        (partOf(model, 'windows') as Solid).material = light;
        solid.add(model);
        solid.updateMatrixWorld(true);
        const cap = model.getObjectByName('snow');

        if (cap)
        {
            snow.attach(cap);
        }
    }

    return [...joined(solid).children, ...joined(snow).children.map(cap => snowLayer(cap as Mesh))];
}

function houseAt(house: House)
{
    const { z, side, width, depth, height, paint } = house;

    const model = paint === 'rose' ? copyOf('villageHouse') : copyIn('villageHouse', paint);
    // The snow looks the same whatever the paint.
    (partOf(model, 'snow') as Solid).material = (partOf(copyOf('villageHouse'), 'snow') as Solid).material;
    placed(model, { x: middleOf(house), y: 0, z, turn: -side * Math.PI / 2 });
    model.scale.set(depth / MODEL.depth, height / MODEL.height, width / MODEL.width);

    return model;
}

// At the junction, facing down her path.
const chapel = () => placed(copyOf('chapel'), { x: laneX(LINK.z) + LANE.width / 2 + CHAPEL.behindLane, y: CHAPEL.y, z: LINK.z, turn: -Math.PI / 2 });

// The lane, and her path carried on to it.
function lane()
{
    const along: [number, number][] = [];

    for (let z = LANE.z0; z <= LANE.z1; z++)
    {
        along.push([laneX(z), z]);
    }

    const corners = [...strip(along, LANE.width), ...strip([[LINK.x0, LINK.z], [laneX(LINK.z), LINK.z]], LINK.width)];
    const shape   = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(corners, 3));
    shape.setAttribute('normal', new Float32BufferAttribute(corners.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const earth = seasonalSnow(EARTH);
    // The strips are wound either way round.
    earth.side = DoubleSide;
    const mesh = new Mesh(shape, earth);
    mesh.position.y = LANE_HEIGHT;

    return mesh;
}

function strip(points: [number, number][], width: number)
{
    const corners: number[] = [];

    for (let i = 0; i < points.length - 1; i++)
    {
        const [x0, z0] = points[i];
        const [x1, z1] = points[i + 1];
        const length   = Math.hypot(x1 - x0, z1 - z0);
        const nx       = -(z1 - z0) / length * width / 2;
        const nz       = (x1 - x0) / length * width / 2;
        corners.push(x0 - nx, 0, z0 - nz, x0 + nx, 0, z0 + nz, x1 + nx, 0, z1 + nz, x0 - nx, 0, z0 - nz, x1 + nx, 0, z1 + nz, x1 - nx, 0, z1 - nz);
    }

    return corners;
}
