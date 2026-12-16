// A place at a game: sitting down, stepping away in the middle of a round, and how long the round waits.
import type { Spot } from './marketPlan';

const REACH = 0.95;

// Seconds a round waits for a player who stepped off its pad mid-play, before it's played out without them.
export const GRACE = 10;

export interface SeatWatch {
    // Whether the game's card may be open: the player can shut it, and it stays shut till they step off.
    card?:     (wanted: boolean) => boolean;
    // Whether they're being asked to play.
    question?: (asking: boolean) => void;
    sat?:      (how: { first: boolean; back: boolean }) => void;
    gotUp?:    () => void;
    // They've left a round on the table.
    missed?:   () => void;
}

export interface Seat {
    at:      Spot;
    reach:   number;
    // Whether they're asked first, rather than play as soon as they stand there.
    asks:    boolean;
    open:    boolean;
    playing: boolean;
    taken:   boolean;
    wait:    number;
    // The visit it last greeted them on.
    greeted: number;
    here:    () => boolean;
    isLive:  () => boolean;
    // Plays out whatever is on the table without them.
    finish:  () => void;
    watch:   SeatWatch;
}

type SeatPlan = Pick<Seat, 'at' | 'here' | 'isLive' | 'finish'> & Partial<Pick<Seat, 'reach' | 'asks'>>;

export const newSeat = ({ reach = REACH, asks = false, ...plan }: SeatPlan): Seat => ({
    ...plan, reach, asks, open: false, playing: !asks, taken: false, wait: 0, greeted: -1, watch: {},
});

export function sitDown(seat: Seat)
{
    seat.playing = true;
}

const isNear = ({ at, reach }: Seat, { x, z }: Spot) => (x - at.x) ** 2 + (z - at.z) ** 2 < reach * reach;

export function updSeat(seat: Seat, { player, visit }: { player: Spot; visit: number }, dt: number)
{
    if (!seat.open)
    {
        return;
    }

    const near = seat.here() && isNear(seat, player);
    askToPlay(seat, { near });
    const wanted = near && seat.playing;
    const taken  = seat.watch.card?.(wanted) ?? wanted;

    if (taken !== seat.taken)
    {
        seat.taken = taken;
        changeSeat(seat, visit);
    }
    else if (seat.wait > 0)
    {
        waitForThem(seat, dt);
    }
}

// A round they left is theirs to come back to, without being asked again.
function askToPlay(seat: Seat, { near }: { near: boolean })
{
    if (!seat.asks)
    {
        return;
    }

    if (!near)
    {
        seat.playing = false;
    }
    else if (seat.wait > 0)
    {
        seat.playing = true;
    }

    seat.watch.question?.(near && !seat.playing);
}

function changeSeat(seat: Seat, visit: number)
{
    if (seat.taken)
    {
        const first = seat.greeted !== visit;
        const back  = seat.wait > 0;
        seat.wait = 0;
        seat.greeted = visit;
        seat.watch.sat?.({ first, back });

        return;
    }

    seat.watch.gotUp?.();

    if (seat.isLive())
    {
        seat.wait = GRACE;
        seat.watch.missed?.();
    }
    else
    {
        seat.finish();
    }
}

function waitForThem(seat: Seat, dt: number)
{
    if (seat.isLive())
    {
        seat.wait -= dt;
    }
    else
    {
        seat.wait = 0;
    }

    if (seat.wait <= 0)
    {
        seat.wait = 0;
        seat.finish();
    }
}
