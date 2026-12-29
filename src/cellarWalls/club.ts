import type { Object3D } from 'three';
import { box, CY, glow, parts } from '../cellarFloor';
import { CARDS, DEN, VIP } from '../layout';
import { pieceOf } from '../models';
import { placed } from '../models/places';
import { FRAMES } from './frames';
import { inARow, type Piece, spotOn, type Stretch } from './pieces';

const TALL: Piece  = { name: 'clubWall', part: 'tallPanel', width: 1.8 };
const LOW: Piece   = { name: 'clubWall', part: 'lowPanel', width: 1.8 };
const PANEL: Piece = { name: 'clubWall', part: 'clubPanel', width: 1.8, fewest: 2 };

const NEON_HEIGHT = 1.2;
const NEON_SHORT  = 0.5;
const SAME_PLACE  = 0.25;

// How far out from its room each wall stands.
const THIN  = 0.1;
const THICK = 0.3;

const TALL_POSTS = [
    { x: DEN.x1 + THICK, z: DEN.z0 - THICK },
    { x: CARDS.x0 - THIN, z: DEN.z0 - THICK },
    { x: CARDS.x0 - THIN, z: CARDS.z1 + THICK },
    { x: VIP.x0 - THIN, z: DEN.z1 + THICK },
    { x: VIP.x0 - THIN, z: VIP.z1 + THICK },
];

export type ClubWall = 'tall' | 'panelled' | 'low';

interface Run extends Stretch { kind: ClubWall; isLit: boolean; hasNeon: boolean }

const PIECES: Record<ClubWall, Piece> = { tall: TALL, panelled: PANEL, low: LOW };
const runs: Run[]                     = [];

export function clubWall(run: Run)
{
    runs.push(run);
}

// Every piece of them, once they're all known, so walls that meet share a post.
export function clubWalls()
{
    const pieces: Object3D[] = TALL_POSTS.map(({ x, z }) => placed(pieceOf('clubWall', 'tallPost'), { x, y: CY, z }));
    const taken              = [...TALL_POSTS, ...FRAMES.flatMap(frame => frame.posts)];

    for (const run of runs)
    {
        pieces.push(...inARow(PIECES[run.kind], run), ...postsOf(run, taken), ...lampsOf(run));
    }

    return pieces;
}

const panelsIn = ({ from, to }: Stretch) => Math.max(1, Math.round((to - from) / LOW.width));

function postsOf(run: Run, taken: { x: number; z: number }[])
{
    const posts: Object3D[] = [];

    if (run.kind === 'tall')
    {
        return posts;
    }

    const count = panelsIn(run);

    for (let i = 0; i <= count; i++)
    {
        const spot = spotOn(run, run.from + ((run.to - run.from) * i) / count);

        if (taken.some(place => Math.hypot(place.x - spot.x, place.z - spot.z) < SAME_PLACE))
        {
            continue;
        }

        taken.push(spot);
        posts.push(placed(pieceOf('clubWall', 'lowPost'), spot));
    }

    return posts;
}

// Over every other joint.
function lampsOf(run: Run)
{
    const lamps: Object3D[] = [];
    const count             = run.isLit ? panelsIn(run) : 0;

    for (let i = 1; i < count; i += 2)
    {
        lamps.push(placed(pieceOf('clubWall', 'lamp'), { ...spotOn(run, run.from + ((run.to - run.from) * i) / count), turn: 0 }));
    }

    return lamps;
}

export function lightNeon()
{
    const pink = glow(0xFFA8D0, 0xFF2E86);

    for (const { hasNeon, at, from, to } of runs)
    {
        if (hasNeon)
        {
            box({ parent: parts.den, color: pink, x: (from + to) / 2, y: CY + NEON_HEIGHT, z: at, sx: to - from - NEON_SHORT, sy: 0.035, sz: 0.035, cast: false });
        }
    }
}
