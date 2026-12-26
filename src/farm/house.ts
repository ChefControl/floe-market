import { apart, dice } from '../kit';
import { copyOf, joined, pieceOf, without } from '../models';
import { placed, standing, still } from '../models/places';
import { shelter } from '../season';
import { piece } from './piece';

export const HOUSE = { x: -18.6, z: 9.8 };

const LUCK       = 0xFA54;
const EAVES      = { x: 2.42, z: 1.95, top: 3.8 };
const WHEEL      = { x: 3.3, y: 0, z: -0.4 };
const AXLE       = 1.05;
const TURN_SPEED = 0.8;
const RACKS      = { x: -14.5, z: 12.4 };
const RACK_ROWS  = [-1.4, 0, 1.4];

export const house = piece(HOUSE.x, HOUSE.z);
// South of the stream and clear of the water wheel.
export const racks = piece(RACKS.x, RACKS.z);

const wheel = apart(() => joined(pieceOf('waterWheel', 'wheel')), dice(LUCK));
wheel.position.set(WHEEL.x, AXLE, WHEEL.z);

apart(() =>
{
    house.add(still([copyOf('farmhouse'), placed(without(copyOf('waterWheel'), 'wheel'), WHEEL)]), wheel);
    racks.add(standing('dryingRack', RACK_ROWS.map(z => ({ x: 0, y: 0, z }))));
}, dice(LUCK + 1));

shelter({ x0: HOUSE.x - EAVES.x, x1: HOUSE.x + EAVES.x, z0: HOUSE.z - EAVES.z, z1: HOUSE.z + EAVES.z, top: EAVES.top, on: () => house.visible });

export function turnWheel(dt: number)
{
    wheel.rotation.z += dt * TURN_SPEED;
}
