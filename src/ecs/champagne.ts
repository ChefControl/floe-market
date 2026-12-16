// The waiter on the yacht: where he walks with his tray, who he offers a glass, and what it does to them.
import type { Casino } from './casino';
import { inSalon, SHIP } from './floorPlan';
import { turnBetween } from './player';
import { BEAT, CHIPS, isAtTheWall, isByTheStall } from './yachtPlan';

const PACE    = 1.1;
const PAUSE_S = 2.5;

const REACH = 1.2;
// They can step this far from him with the glass. Any further, and he keeps it.
const AWAY = 2.4;

const FACING = 8;

// Seconds a glass takes.
export const GLASS_S = 5.1;

// The third glass in a row goes to their head. A minute sobers them up by one.
const TOO_MANY   = 2.5;
const ONE_MORE   = 1.5;
const SOBER_RATE = 1 / 60;
const TIPSY_S    = 5;

export interface ChampagneWatch {
    // Whether the waiter's card may be open: the player can turn him down, till they step away.
    card?:   (wanted: boolean) => boolean;
    poured?: () => void;
    drunk?:  (how: { isTipsy: boolean }) => void;
}

export interface Champagne {
    // From the middle of the ship.
    waiter:     { x: number; z: number; direction: 1 | -1; pause: number; isWalking: boolean };
    isOffering: boolean;
    // Seconds into the glass in their hand.
    glass:      { t: number } | null;
    // Glasses they haven't slept off yet.
    had:        number;
    isOneMore:  boolean;
    watch:      ChampagneWatch;
}

export const newChampagne = (): Champagne => ({
    waiter: { x: BEAT.x0, z: BEAT.z, direction: 1, pause: 0, isWalking: false }, isOffering: false, glass: null, had: 0, isOneMore: false, watch: {},
});

export const glassPrice = ({ places }: Casino) => CHIPS[places.stage.n][1];

export function runChampagne(casino: Casino, dt: number)
{
    const { champagne } = casino;
    champagne.isOffering = !!champagne.glass || isCardOpen(casino);
    champagne.isOneMore = champagne.had >= ONE_MORE;
    champagne.had = Math.max(0, champagne.had - dt * SOBER_RATE);
    walkTheBeat(champagne, dt);

    if (champagne.glass)
    {
        drink(casino, champagne.glass, dt);
    }
}

function isCardOpen(casino: Casino)
{
    const { champagne: { watch }, places, player } = casino;
    const wanted                                   = inSalon(places, player) && !isSeated(casino) && !isByTheStall(places, player) && !isAtTheWall(places, player) && distanceTo(casino) < REACH;

    return watch.card?.(wanted) ?? wanted;
}

// Busy with one of the games, or crying.
const isSeated = ({ roulette, blackjack, slots, restroom }: Casino) => roulette.seat.taken || blackjack.seat.taken || slots.seat.taken || restroom.isCrying;

const distanceTo = ({ champagne: { waiter }, player }: Casino) => Math.hypot(player.x - SHIP.x - waiter.x, player.z - SHIP.z - waiter.z);

// Up and down, with a rest at each end. He stands still for whoever he's serving.
function walkTheBeat({ waiter, isOffering }: Champagne, dt: number)
{
    waiter.isWalking = !isOffering && waiter.pause <= 0;

    if (waiter.isWalking)
    {
        waiter.x += waiter.direction * PACE * dt;
        turnAtTheEnd(waiter);
    }
    else if (!isOffering)
    {
        waiter.pause -= dt;
    }
}

function turnAtTheEnd(waiter: Champagne['waiter'])
{
    if (waiter.x >= BEAT.x0 && waiter.x <= BEAT.x1)
    {
        return;
    }

    waiter.x = Math.max(BEAT.x0, Math.min(BEAT.x1, waiter.x));
    waiter.direction = waiter.direction === 1 ? -1 : 1;
    waiter.pause = PAUSE_S;
}

function drink(casino: Casino, glass: { t: number }, dt: number)
{
    const { champagne, player } = casino;
    glass.t += dt;

    if (glass.t > GLASS_S || distanceTo(casino) > AWAY)
    {
        putBack(casino, { isEmpty: glass.t > GLASS_S });
    }
    else if (!player.moving)
    {
        const heading = Math.atan2(SHIP.x + champagne.waiter.x - player.x, SHIP.z + champagne.waiter.z - player.z);
        player.h += turnBetween(player.h, heading) * Math.min(1, dt * FACING);
    }
}

function putBack({ champagne, player }: Casino, { isEmpty }: { isEmpty: boolean })
{
    champagne.glass = null;

    if (!isEmpty)
    {
        return;
    }

    champagne.had++;
    const isTipsy = champagne.had >= TOO_MANY;

    if (isTipsy)
    {
        champagne.had = 1;
        player.tipsy.left = TIPSY_S;
    }

    champagne.watch.drunk?.({ isTipsy });
}

// ---------- what the player does ----------
export function buyGlass(casino: Casino)
{
    const { champagne, account: { wallet } } = casino;
    const price                              = glassPrice(casino);

    if (champagne.glass || !champagne.isOffering || wallet.money < price)
    {
        return;
    }

    wallet.money -= price;
    champagne.glass = { t: 0 };
    champagne.watch.poured?.();
}
