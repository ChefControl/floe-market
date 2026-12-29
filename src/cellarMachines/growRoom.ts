import { CELLAR_Y, GROW } from '../layout';
import { type Spot, standing } from '../models/places';
import { onFloor } from './onFloor';

const WEST = GROW.x0 + 0.4;
const EAST = GROW.x1 - 0.4;
const BACK = GROW.z0 + 0.5;

const TOADSTOOLS: Spot[] = [
    { x: WEST, y: CELLAR_Y, z: BACK, turn: 0 },
    { x: EAST, y: CELLAR_Y, z: BACK, turn: 1.6 },
    { x: EAST, y: CELLAR_Y, z: GROW.z1 - 0.6, turn: 3.1 },
    { x: WEST, y: CELLAR_Y, z: GROW.z1 - 1.7, turn: 4.7 },
];

const ALONG_THE_WALL = GROW.z0 + 0.15;
const PIPES          = [onFloor({ x: GROW.x0 + 1.2, z: ALONG_THE_WALL }), onFloor({ x: GROW.x1 - 1.2, z: ALONG_THE_WALL })];

export const growRoomCorners = () => [standing('glowToadstools', TOADSTOOLS), standing('growPipes', PIPES)];
