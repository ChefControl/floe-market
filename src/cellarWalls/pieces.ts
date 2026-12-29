import type { Object3D } from 'three';
import { CY } from '../cellarFloor';
import { copyIn, meshesOf, partOf, pieceOf } from '../models';
import { placed } from '../models/places';

const QUARTER = Math.PI / 2;

// Along x and looking to +z, or along z and looking to +x.
export interface Line { alongX: boolean; at: number }
export interface Stretch extends Line { from: number; to: number }
export interface Piece { name: string; part: string; width: number; paint?: string }

export function spotOn({ alongX, at }: Line, along: number)
{
    if (alongX)
    {
        return { x: along, y: CY, z: at };
    }

    return { x: at, y: CY, z: along, turn: QUARTER };
}

export function stretched({ name, part, width, paint }: Piece, stretch: Stretch)
{
    const { from, to } = stretch;
    const piece        = paint ? partOf(copyIn(name, paint), part) : pieceOf(name, part);
    piece.scale.x = (to - from) / width;

    return placed(piece, spotOn(stretch, (from + to) / 2));
}

// As many as come closest to their own width, side by side.
export function inARow(piece: Piece, { alongX, at, from, to }: Stretch)
{
    const count              = Math.max(1, Math.round((to - from) / piece.width));
    const step               = (to - from) / count;
    const pieces: Object3D[] = [];

    for (let i = 0; i < count; i++)
    {
        pieces.push(stretched(piece, { alongX, at, from: from + i * step, to: from + (i + 1) * step }));
    }

    return pieces;
}

export function withoutShadow(group: Object3D)
{
    for (const mesh of meshesOf(group))
    {
        mesh.castShadow = false;
    }

    return group;
}
