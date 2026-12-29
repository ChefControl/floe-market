import { CatmullRomCurve3, Group, TubeGeometry, Vector3 } from 'three';
import { RING_FOOT, RING_HALF } from '../cellarFloor';
import { Build } from '../kit';
import { standing } from '../models/places';

export const CORDON = RING_HALF + RING_FOOT + 0.15;

const GAP         = 1;
const CHAIN_Y     = 0.95;
const CHAIN_SAG   = 0.25;
const LINKS       = 10;
const CHAIN_COLOR = 0x9AA0A6;

type Corner = [x: number, z: number];

// Two runs of posts, open east and west for the wrestlers.
const NORTH: Corner[] = [[-CORDON, -GAP], [-CORDON, -CORDON], [0, -CORDON], [CORDON, -CORDON], [CORDON, -GAP]];
const SOUTH: Corner[] = [[CORDON, GAP], [CORDON, CORDON], [0, CORDON], [-CORDON, CORDON], [-CORDON, GAP]];

// Round the middle of the ring.
export function ringCordon()
{
    const chain = new Build();
    hang(chain, NORTH);
    hang(chain, SOUTH);
    const posts = standing('ringCordon', [...NORTH, ...SOUTH].map(([x, z]) => ({ x, y: 0, z })));

    return new Group().add(posts, chain.mesh({ cast: false }));
}

function hang(chain: Build, posts: Corner[])
{
    for (let i = 1; i < posts.length; i++)
    {
        chain.add({ geo: new TubeGeometry(new CatmullRomCurve3(sagging(posts[i - 1], posts[i])), 16, 0.022, 4), color: CHAIN_COLOR, x: 0, y: 0, z: 0 });
    }
}

function sagging([x0, z0]: Corner, [x1, z1]: Corner)
{
    const points: Vector3[] = [];

    for (let i = 0; i <= LINKS; i++)
    {
        const along = i / LINKS;
        points.push(new Vector3(x0 + (x1 - x0) * along, CHAIN_Y - CHAIN_SAG * 4 * along * (1 - along), z0 + (z1 - z0) * along));
    }

    return points;
}
