import type { Object3D } from 'three';
import { cellar, CY } from '../cellarFloor';
import { pieceOf } from '../models';
import { placed, still } from '../models/places';
import { FRAMES } from './frames';
import { inARow, type Piece, spotOn, type Stretch } from './pieces';

const PANEL: Piece = { name: 'plankWall', part: 'panel', width: 1.8 };
const SHORT: Piece = { name: 'plankWall', part: 'panelShort', width: 0.6 };

const SHORTEST_PANEL = 1.2;
const SAME_PLACE     = 0.15;

interface Run extends Stretch { parent: Object3D }
interface Place { x: number; z: number }

const runs: Run[] = [];

export function lowWall(run: Run)
{
    runs.push(run);
}

// All of them at once, so walls that meet share a post.
export function raiseLowWalls()
{
    const taken = FRAMES.flatMap(frame => frame.posts);

    for (const parent of new Set([cellar, ...runs.map(run => run.parent)]))
    {
        const own = runs.filter(run => run.parent === parent);
        parent.add(still([...own.flatMap(panelsOf), ...own.flatMap(run => postsOf(run, taken))]));
    }
}

const isShort = ({ from, to }: Stretch) => to - from < SHORTEST_PANEL;

const panelsOf = (run: Run) => inARow(isShort(run) ? SHORT : PANEL, run);

function postsOf(run: Run, taken: Place[])
{
    const { from, to }      = run;
    const count             = isShort(run) ? 1 : Math.max(1, Math.round((to - from) / PANEL.width));
    const posts: Object3D[] = [];

    for (let i = 0; i <= count; i++)
    {
        const spot = spotOn(run, from + ((to - from) * i) / count);

        if (taken.some(place => Math.hypot(place.x - spot.x, place.z - spot.z) < SAME_PLACE))
        {
            continue;
        }

        taken.push(spot);
        posts.push(placed(pieceOf('plankWall', 'post'), { ...spot, y: CY }));
    }

    return posts;
}
