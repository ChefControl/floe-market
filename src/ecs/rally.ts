// The paddle game on the beach: the regular there in spring and summer, the ball going to and fro, and the best rally so far.
import type { Places } from './floorPlan';
import type { Spot } from './marketPlan';
import type { Player } from './player';
import { currentSeason, type Seasons } from './season';

const COURT_X      = 10.6;
export const HIM   = { x: COURT_X, z: -15.3 };
export const PAD   = { x: COURT_X, z: -11.3 };
export const REACH = 0.95;

const STAGE = 2;

// Seconds the ball's in the air: at first, at its fastest, and how much quicker each hit makes it.
export const T0    = 1.15;
export const T_MIN = 0.5;
const FASTER       = 0.94;

// How early it can be hit, at first and at its fastest, and how late.
const EARLY       = { slow: 0.28, fast: 0.12 };
export const LATE = 0.07;

const SERVE       = 0.8;
export const OVER = 1.4;

export type RallyState = 'idle' | 'serve' | 'toYou' | 'toHim' | 'missed';

export interface RallyWatch {
    started?: () => void;
    hit?:     (by: 'you' | 'him') => void;
    // It's over. `best` is the best there was before it.
    missed?:  (best: number) => void;
    ended?:   () => void;
}

export interface Rally {
    state:     RallyState;
    // The hits so far, how long the ball's flight is, how far into it, and how long ago it was missed.
    n:         number;
    T:         number;
    t:         number;
    over:      number;
    // Whether the regular's still saying something. He doesn't leave in the middle of it.
    isTalking: () => boolean;
    watch:     RallyWatch;
}

export const newRally = (): Rally => ({ state: 'idle', n: 0, T: T0, t: 0, over: 0, isTalking: () => false, watch: {} });

export interface Beach {
    rally:  Rally;
    places: Places;
    player: Player;
    season: Seasons;
}

export const isPlaying = ({ state }: Rally) => state !== 'idle';

export const earlyFor  = (flight: number) => EARLY.fast + (EARLY.slow - EARLY.fast) * (flight - T_MIN) / (T0 - T_MIN);
export const canHit    = ({ state, T: flight, t: time }: Rally) => state === 'toYou' && flight - time <= earlyFor(flight) && flight - time >= -LATE;
export const isOnCourt = (player: Spot) => (player.x - PAD.x) ** 2 + (player.z - PAD.z) ** 2 < REACH ** 2;

export function isBeachSeason(season: Seasons)
{
    return ['spring', 'summer'].includes(currentSeason(season));
}

export const isBeachOpen = ({ places: { stage, level } }: Beach) => stage.n >= STAGE && !level.down;

// Whether he's out. A rally under way, and his word on it, play out before he goes.
export const isHeOut = (beach: Beach) => isBeachOpen(beach) && (isBeachSeason(beach.season) || isPlaying(beach.rally) || beach.rally.isTalking());

export function moveRally(beach: Beach, dt: number)
{
    beach.places.beach.open = beach.places.stage.n >= STAGE;

    if (isHeOut(beach))
    {
        beach.rally.t += dt;
    }
}

// What comes of where the ball has got to.
export function settleRally(beach: Beach, dt: number)
{
    const { rally } = beach;

    if (!isBeachOpen(beach))
    {
        return;
    }

    switch (rally.state)
    {
        case 'serve':
            if (rally.t >= SERVE)
            {
                sendToYou(rally);
            }

            break;
        case 'toHim':
            if (rally.t >= rally.T)
            {
                sendToYou(rally);
            }

            break;
        case 'toYou':
            if (rally.T - rally.t < -LATE)
            {
                miss(beach);
            }

            break;
        case 'missed':
            rally.over += dt;

            if (rally.over >= OVER)
            {
                endRally(beach);
            }

            break;
        case 'idle':
            break;
    }
}

function sendToYou(rally: Rally)
{
    rally.state = 'toYou';
    rally.t = 0;
    rally.watch.hit?.('him');
}

function endRally({ rally, player }: Beach)
{
    rally.state = 'idle';
    player.holds.delete('rally');
    rally.watch.ended?.();
}

function miss({ rally, places }: Beach)
{
    const { best } = places.beach;
    rally.state = 'missed';
    rally.t = 0;
    places.beach.best = Math.max(best, rally.n);
    rally.watch.missed?.(best);
}

// ---------- what the player does ----------
export function startRally(beach: Beach)
{
    const { rally, player, season } = beach;

    if (isPlaying(rally) || !isBeachOpen(beach) || !isBeachSeason(season))
    {
        return;
    }

    Object.assign(rally, { state: 'serve', n: 0, T: T0, t: 0, over: 0 });
    player.holds.add('rally');
    player.moving = false;
    Object.assign(player, { x: PAD.x, z: PAD.z, h: Math.atan2(HIM.x - PAD.x, HIM.z - PAD.z) });
    rally.watch.started?.();
}

// Too early is a miss.
export function hitBall(beach: Beach)
{
    const { rally } = beach;

    if (rally.state !== 'toYou')
    {
        return;
    }

    if (rally.T - rally.t > earlyFor(rally.T))
    {
        miss(beach);

        return;
    }

    rally.n++;
    rally.T = Math.max(T_MIN, rally.T * FASTER);
    rally.state = 'toHim';
    rally.t = 0;
    rally.watch.hit?.('you');
}

// They've had enough: it's over now, with no waiting about.
export function leaveRally(beach: Beach)
{
    const { rally } = beach;

    if (isPlaying(rally) && rally.state !== 'missed')
    {
        miss(beach);
    }

    if (rally.state === 'missed')
    {
        rally.over = OVER;
    }
}
