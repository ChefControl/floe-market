import type { Object3D } from 'three';
import { CY, RING, RING_HALF, RING_TOP } from './cellar';
import { floorSheet } from './cellarFloor/sheet';
import { look, tracks } from './cellarMaterials';
import { ringWriting } from './cellarRing/writing';
import { ARENA } from './layout';
import { pieceOf } from './models';
import { placed, still } from './models/places';
import { withoutShadow } from './cellarWalls/pieces';

const MENDED   = 2;
const SALT_BOX = 3;
const RAW_WAY  = 3;
const STONES   = 5;
const FINE     = 8;
const ALWAYS   = 99;

const CORNER     = RING_HALF - 0.55;
const NORTH_EAST = { x: CORNER, z: -CORNER };
const NORTH_WEST = { x: -CORNER, z: -CORNER };
const SOUTH_WEST = { x: -CORNER, z: CORNER };

const FLOOR_EDGE   = 0.1;
const STONES_ABOVE = 0.003;

interface Levels { from: number; to: number }
interface Corner { x: number; z: number }

// From earth and bales to polished clay, by the level of the arena's upgrade.
export function buildRing()
{
    const poor = ringLook({ from: 0, to: FINE });
    poor.add(still([ringPart('scrap'), bucket('waterTin', SOUTH_WEST)]), ringWriting());

    cornerLook({ from: 0, to: SALT_BOX }).add(bucket('saltTin', NORTH_EAST));
    ringLook({ from: MENDED, to: FINE }).add(ringPart('mended'));
    cornerLook({ from: SALT_BOX, to: FINE }).add(bucket('saltBox', NORTH_EAST));

    ringLook({ from: FINE, to: ALWAYS }).add(still([
        ringPart('final'), bucket('saltLacquer', NORTH_EAST), bucket('saltLacquer', NORTH_WEST), bucket('waterWood', SOUTH_WEST),
    ]));
}

// The planks to the ring's steps, on the bare earth at first.
export function buildRawWalkway()
{
    walkLook({ from: RAW_WAY, to: STONES }).add(boards('raw'));
}

// Polished, with a deck round the ring's foot, on a floor of cut stone.
export function buildFineFloor()
{
    const { x0, x1, z0, z1 } = ARENA;
    const area               = { x0: x0 - FLOOR_EDGE, x1: x1 + FLOOR_EDGE, z0: z0 - FLOOR_EDGE, z1: z1 + FLOOR_EDGE };
    ringLook({ from: STONES, to: ALWAYS }).add(floorSheet('stoneTiles', area, CY + STONES_ABOVE), boards('deck'));
    walkLook({ from: STONES, to: ALWAYS }).add(boards('dark'));
}

const ringLook   = (levels: Levels) => look({ track: tracks.street, ...levels, x: RING.x, y: CY, z: RING.z });
const walkLook   = (levels: Levels) => look({ track: tracks.street, ...levels, x: -9.6, y: CY, z: 2.4 });
const cornerLook = (levels: Levels) => look({ track: tracks.street, ...levels, x: RING.x + CORNER, y: CY + RING_TOP, z: RING.z - CORNER });

const ringPart = (part: string) => placed(pieceOf('dohyoRing', part), { x: RING.x, y: CY, z: RING.z });
const bucket   = (part: string, { x, z }: Corner): Object3D => placed(pieceOf('ringBuckets', part), { x: RING.x + x, y: CY + RING_TOP, z: RING.z + z });
const boards   = (part: string) => withoutShadow(placed(pieceOf('plankWalkway', part), { x: RING.x, y: CY, z: RING.z }));
