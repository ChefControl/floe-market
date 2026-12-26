import { Vector3 } from 'three';
import { apart, dice } from '../kit';
import { TERRACE_Z, TERRACES } from '../layout';
import { pieceOf } from '../models';
import { still } from '../models/places';
import { piece } from './piece';
import { field, running } from './water';
import { pourAt } from './waterPaint';

const LUCK     = 0x7E44A;
const PARTS    = ['bottom', 'middle', 'top'];
const MIDDLE_Z = (TERRACE_Z.z0 + TERRACE_Z.z1) / 2;
const DEPTH    = TERRACE_Z.z1 - TERRACE_Z.z0;
const BANKS    = 0.5;
// How high the water stands over the mud.
const WATER = 0.07;

// The gap in the front wall, which the water runs through.
const GAP = { from: 1.8, past: 0.11, wide: 0.84 };
// How it drops over the edge: this far out, and this much of the way down.
const DROP = [{ out: 0, down: 0 }, { out: 0.06, down: 0.08 }, { out: 0.12, down: 0.35 }, { out: 0.16, down: 0.7 }, { out: 0.18, down: 1.03 }];

export const terracePieces = TERRACES.map((_, i) => apart(() => terrace(i), dice(LUCK + i)));

function terrace(i: number)
{
    const { x0, x1, top } = TERRACES[i];
    const width           = x1 - x0;
    const group           = piece((x0 + x1) / 2, MIDDLE_Z);
    const water           = field(width - BANKS, DEPTH - BANKS);
    water.position.set(-0.05, top + WATER, 0);
    group.add(still([pieceOf('riceTerrace', PARTS[i])]), water);

    if (i)
    {
        group.add(spill(width / 2, top, TERRACES[i - 1].top));
        pourAt(x1 + GAP.past + DROP[DROP.length - 1].out, MIDDLE_Z);
    }

    return group;
}

// Out through the wall and down to the terrace below. The bottom one drains under the path (stream.ts).
function spill(edge: number, top: number, below: number)
{
    const line = [new Vector3(GAP.from, top + WATER, 0)];

    for (const { out, down } of DROP)
    {
        line.push(new Vector3(edge + GAP.past + out, top + WATER - (top - below) * down, 0));
    }

    return running(line, GAP.wide);
}
