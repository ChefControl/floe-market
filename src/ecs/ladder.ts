// The ladder between the dock and the cellar. Standing on either end of it a moment takes the player across.
import { LADDER_FOOT, LADDER_PAD } from './cellarPlan';
import { CELLAR_STAGE, FY, HATCH_AT, setLevel } from './floorPlan';
import { stowCarried } from './cellarHands';
import type { Parts } from './parts';
import { emptyArms } from './stageChange';

const HATCH_REACH = 0.55;
const LINGER      = 0.4;

// Seconds into the climb, with the screen dark: across, and free to walk again.
const ACROSS_AT = 0.35;
const THERE_AT  = 0.6;

const ON_DOCK = { x: HATCH_AT.x, y: FY, z: HATCH_AT.z + 1.2 };

export interface Ladder {
    climb:  { t: number; down: boolean; moved: boolean } | null;
    linger: number;
    // They've been off it since the last climb, so standing on it climbs again.
    armed:  boolean;
    watch:  { left?: () => void; crossed?: ({ down }: { down: boolean }) => void };
}

export const newLadder = (): Ladder => ({ climb: null, linger: 0, armed: true, watch: {} });

// Somebody who was down there when the game was saved.
export function startBelow({ player, places, ladder }: Parts)
{
    Object.assign(player, LADDER_FOOT);
    setLevel(places, { down: true });
    ladder.armed = false;
}

export function moveLadder(parts: Parts, dt: number)
{
    const { ladder, places, player, show } = parts;

    if (ladder.climb)
    {
        climb(parts, ladder.climb, dt);

        return;
    }

    if (places.stage.n !== CELLAR_STAGE || show.now || player.holds.size)
    {
        return;
    }

    if (!isOnLadder(parts))
    {
        ladder.armed = true;
        ladder.linger = 0;

        return;
    }

    ladder.linger += ladder.armed ? dt : 0;

    if (ladder.linger >= LINGER)
    {
        ladder.linger = 0;
        ladder.climb = { t: 0, down: !places.level.down, moved: false };
        player.holds.add('ladder');
        player.moving = false;
        ladder.watch.left?.();
    }
}

function isOnLadder({ places, player }: Parts)
{
    const { x, z, reach } = places.level.down ? { ...LADDER_PAD, reach: LADDER_PAD.r } : { ...HATCH_AT, reach: HATCH_REACH };

    return (player.x - x) ** 2 + (player.z - z) ** 2 < reach ** 2;
}

function climb(parts: Parts, now: NonNullable<Ladder['climb']>, dt: number)
{
    const { ladder, player } = parts;
    now.t += dt;

    if (now.t >= ACROSS_AT && !now.moved)
    {
        now.moved = true;
        cross(parts, now);
    }

    if (now.t >= THERE_AT)
    {
        ladder.climb = null;
        ladder.armed = false;
        player.holds.delete('ladder');
    }
}

// What's in their arms stays on the level they're leaving.
function cross(parts: Parts, { down }: { down: boolean })
{
    const { cellar, player, places, ladder } = parts;

    if (down)
    {
        emptyArms(parts);
        Object.assign(player, LADDER_FOOT, { h: 0 });
    }
    else
    {
        stowCarried(cellar);
        Object.assign(player, ON_DOCK, { h: Math.PI });
    }

    setLevel(places, { down });
    ladder.watch.crossed?.({ down });
}
