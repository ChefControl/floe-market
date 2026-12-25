import type { Object3D } from 'three';
import { apart, dice } from '../kit';
import { type Finished, pieceOf, type Solid } from '../models';
import { followSeasons } from '../models/paint';
import { snowHue } from '../season';

const LUCK = 0x9143E;

export type PinePart = 'tree' | 'low' | 'far';

export interface PineSpot { x: number; y: number; z: number; scale: number; turn: number }

const parts = apart(() => ({ tree: only('tree'), low: only('low'), far: only('far') }), dice(LUCK));

// One material for every pine there is, so that they all turn with the season together.
followSeasons(parts.tree.material as Finished, 'pineTree').color = snowHue;
parts.low.material = parts.far.material = parts.tree.material;

function only(part: PinePart)
{
    return pieceOf('pineTree', part) as Solid;
}

// `low` is the plainer pine, and `far` the one for the hills.
export function pineAt(part: PinePart, { x, y, z, scale, turn }: PineSpot): Object3D
{
    const pine = parts[part].clone();
    pine.position.set(x, y, z);
    pine.rotation.y = turn;
    pine.scale.setScalar(scale);

    return pine;
}
