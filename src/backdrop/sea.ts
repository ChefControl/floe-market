import { Group, type InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { dice, seasonLayer } from '../kit';
import { backdrop } from '../landscape';
import { many, placed } from '../models/places';
import { copyIn, copyOf, joined, meshesOf, without } from '../models';
import { amount, FLOE_SIZE, onBlend, type Swatch } from '../season';

const MELTED = 0.01;
// How tall each of the two was made, in the sizes the icebergs are told in.
const BERG_SIZE = { big: 2.4, small: 0.7 };
// The sailboats are out in summer only.
const SUMMER: Swatch = [0, 0, 1, 0];

const matrix   = new Matrix4();
const rotation = new Quaternion();
const point    = new Vector3();
const vector   = new Vector3();
const UP       = new Vector3(0, 1, 0);

interface Boat { x: number; z: number; turn: number; size: number; paint?: 'red' | 'white' | 'slate'; masts?: 2 }

// Clear of the casino yacht's way in from the north-west (casino/yachtWay.ts), and of the islands and the icebergs.
const BOATS: Boat[] = [
    { x: -27, z: -44, turn: 0.4, size: 1.0 },
    { x: -62, z: -24, turn: 2.6, size: 1.15, paint: 'red', masts: 2 },
    { x: -6, z: -58, turn: -0.3, size: 1.0, paint: 'white' },
    { x: -46, z: -56, turn: 3.4, size: 0.9, paint: 'slate' },
    { x: -80, z: -44, turn: 0.9, size: 1.2, masts: 2 },
    { x: -12, z: -34, turn: 2.2, size: 0.7, paint: 'red' },
];

export function addBoats()
{
    const fleet = new Group();

    for (const { x, z, turn, size, paint, masts } of BOATS)
    {
        const boat = placed(paint ? copyIn('sailboat', paint) : copyOf('sailboat'), { x, y: 0, z, turn: -turn });
        boat.scale.setScalar(size);
        fleet.add(masts ? boat : without(boat, 'mizzen'));
    }

    for (const boats of meshesOf(joined(fleet)))
    {
        backdrop.boats.add(seasonLayer(boats, SUMMER));
    }
}

interface Berg { x: number; z: number; size: number; turn: number }

export function addBergs()
{
    const roll            = dice(0x1CEB6);
    const places          = [[-21, -47, 2.6], [-17, -53, 1.6], [-49, -36, 2.2], [-55, -42, 3.0], [-8, -50, 1.4], [-38, -50, 1.9], [-70, -30, 2.4]];
    const broken: Berg[]  = [];
    const biggest: Berg[] = [];

    for (const [i, [x, z, size]] of places.entries())
    {
        biggest.push({ x, z, size: size / BERG_SIZE.big, turn: i * 2.3 + roll() });

        if (i % 2 === 0)
        {
            broken.push(
                { x: x + size * 2.4, z: z + size * 0.9, size: size * 0.34 / BERG_SIZE.small, turn: i + 1.1 },
                { x: x - size * 1.6, z: z + size * 1.9, size: size * 0.22 / BERG_SIZE.small, turn: i + 4.2 },
            );
        }
    }

    backdrop.bergs.add(bergsOf('big', biggest), bergsOf('small', broken));
    placeBergs();
    onBlend(placeBergs);
}

// Not merged: each shrinks about its own middle.
function bergsOf(part: 'big' | 'small', spots: Berg[])
{
    const bergs = many('iceberg', part, spots.length);
    bergs.userData.spots = spots;

    return bergs;
}

// They melt with the floes.
function placeBergs()
{
    const factor = amount(FLOE_SIZE);
    backdrop.bergs.visible = factor > MELTED;

    for (const bergs of backdrop.bergs.children as InstancedMesh[])
    {
        for (const [i, { x, z, size, turn }] of (bergs.userData.spots as Berg[]).entries())
        {
            rotation.setFromAxisAngle(UP, turn);
            bergs.setMatrixAt(i, matrix.compose(point.set(x, 0, z), rotation, vector.setScalar(size * factor)));
        }

        bergs.instanceMatrix.needsUpdate = true;
        bergs.computeBoundingSphere();
    }
}
