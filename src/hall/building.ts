import { Group, type Object3D } from 'three';
import { dice, quietly } from '../kit';
import { copyOf, joined, partOf } from '../models';
import type { XZ } from '../util';
import { GLOW, lightUp } from './glow';
import { beamLanterns } from './lanterns';
import { MID, piece } from './piece';
import { roofSide } from './roof';

const LUCK = 0x4A11;

// From here the player is under that side of the roof, or behind it.
const WEST_OF_ALL = -13;
const NORTH       = { from: -7.5, to: 7.5 };
const SOUTH_FROM  = 10;
const ALONG       = { from: -1, to: 18 };
const WEST_TO     = -6.5;
const EAST_FROM   = 6;

const isAlong = ({ z }: XZ) => z > ALONG.from && z < ALONG.to;

const SIDES = [
    { name: 'North', isNear: ({ x, z }: XZ) => x > WEST_OF_ALL && z > NORTH.from && z < NORTH.to },
    { name: 'South', isNear: ({ x, z }: XZ) => x > WEST_OF_ALL && z > SOUTH_FROM },
    { name: 'West', isNear: (point: XZ) => point.x < WEST_TO && isAlong(point) },
    { name: 'East', isNear: (point: XZ) => point.x > EAST_FROM && isAlong(point) },
];

export const floor = piece(0, MID);
export const frame = piece(0, MID);
export const walls = piece(0, MID);
export const roof  = piece(0, MID);

quietly(() =>
{
    const model = copyOf('tiledRoof');
    const paper = partOf(model, 'paper');
    lightUp([paper], GLOW.shoji);
    floor.add(oneOf(partOf(model, 'body'), partOf(model, 'floor')));
    frame.add(oneOf(partOf(model, 'posts')));
    walls.add(oneOf(partOf(model, 'walls'), paper));

    for (const { name, isNear } of SIDES)
    {
        roof.add(...roofSide({ tiles: partOf(model, `roof${name}`), snow: partOf(model, `snow${name}`), isNear }));
    }

    roof.add(beamLanterns());
}, dice(LUCK));

function oneOf(...parts: Object3D[])
{
    return joined(new Group().add(...parts));
}
