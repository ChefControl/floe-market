import { type Object3D, Vector3 } from 'three';
import { pieceOf } from '../models';
import { placed } from '../models/places';
import { heading } from './water';

const STONES = ['stoneA', 'stoneB', 'stoneC'];
const LONG   = 0.9;

export interface Kerb {
    // How far off the middle of the water the stones lie.
    off:   number;
    side:  number;
    // No stone where something else stands.
    clear: (spot: Vector3) => boolean;
}

// Stones in a row beside running water, round its bends too.
export function kerb(line: Vector3[], { off, side, clear }: Kerb)
{
    const beside = line.map((point, i) => besideIt(point, heading(line, i), off * side));
    const total  = lengthOf(beside);
    const count  = Math.max(1, Math.round(total / LONG));
    const every  = total / count;
    const stones = [];

    for (let i = 0; i < count; i++)
    {
        const from = pointAlong(beside, i * every);
        const to   = pointAlong(beside, (i + 1) * every);
        const spot = from.clone().lerp(to, 0.5);

        if (clear(spot))
        {
            stones.push(stone(i, spot, to.sub(from)));
        }
    }

    return stones;
}

function besideIt(point: Vector3, ahead: Vector3, off: number)
{
    return new Vector3(point.x - ahead.z * off, 0, point.z + ahead.x * off);
}

function stone(i: number, { x, z }: Vector3, way: Vector3): Object3D
{
    const turned = i % 2 * Math.PI;
    const model  = placed(pieceOf('channelKerb', STONES[i % STONES.length]), { x, y: 0, z, turn: Math.atan2(way.x, way.z) + turned });
    model.scale.z = way.length() / LONG;

    return model;
}

function lengthOf(line: Vector3[])
{
    let total = 0;

    for (let i = 1; i < line.length; i++)
    {
        total += line[i].distanceTo(line[i - 1]);
    }

    return total;
}

function pointAlong(line: Vector3[], far: number)
{
    let left = far;

    for (let i = 1; i < line.length; i++)
    {
        const step = line[i].distanceTo(line[i - 1]);

        if (left <= step)
        {
            return line[i - 1].clone().lerp(line[i], left / step);
        }

        left -= step;
    }

    return line[line.length - 1].clone();
}
