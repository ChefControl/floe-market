// The club's tables: Tommy's card game, Harry's desk, Eddie's room and the bar. Everything there is paid for in chips.
import { nextBoss, type Cellar } from './cellar';
import { BOOTH_PADS, DRINK_PAD, GUS, type Booth } from './cellarPlan';
import { CHIP } from './cellarNumbers';
import { inUndertow } from './floorPlan';
import { holdStake, stakeOf, type Desk, type Stake } from './loan';
import type { Luck } from './luck';
import { placesAfter, ROUNDS, startRound, SWAPS, type MonteRound } from './monte';
import { earn } from './money';
import { FIX, fixFee, fixOn, setFix } from './rush';
import { newSeat, updSeat, type Seat } from './seats';

const BAR_REACH = 0.6;
const BY_GUS    = 1.2;
const DRUNK_S   = 1.6;
const TIPSY_S   = 12;

export const DRINKS    = { tonic: { cost: 2, tipsy: 0 }, house: { cost: 10, tipsy: TIPSY_S } };
export const GUS_DRINK = 5;

export type Drink = keyof typeof DRINKS;

// ---------- Tommy's table ----------

// Seconds each part of a round takes, and one swap: slow when there are few, a blur when there are many.
export const MONTE_S = { gather: 0.4, show: 1.6, reveal: 1.4, swapSlow: 0.55, swapFast: 0.16 };

export type MontePhase = 'gather' | 'show' | 'shuffle' | 'pick' | 'reveal';

export interface MontePlay { round: MonteRound; phase: MontePhase; t: number; swap: number }

export interface TableWatch {
    phase?: (phase: MontePhase) => void;
    // A round's over. Walked off before picking, the stake stays on his table.
    over?:  (round: MonteRound, how: 'picked' | 'walked') => void;
    drunk?: (drink: Drink) => void;
}

export interface ClubTables {
    cellar:   Cellar;
    luck:     Luck;
    stake:    Stake;
    isInside: boolean;
    seats:    Record<Booth | 'bar', Seat>;
    monte:    MontePlay | null;
    // A drink on its way: which, and how long since it was poured.
    pour:     { drink: Drink; t: number } | null;
    watch:    TableWatch;
}

export const deskOf = ({ stake, cellar: { fight, wallet }, seats: { harry } }: ClubTables): Desk => ({ stake, fight, wallet, isThere: harry.taken });

export function newClubTables(cellar: Cellar, luck: Luck): ClubTables
{
    const { places } = cellar;
    const here       = () => places.level.down && places.found.den;
    const hostSeat   = (booth: Booth, plan: Partial<Seat>) => newSeat({
        at:     BOOTH_PADS[booth], here:   () => here() && cellar.fight.den.met[booth], isLive: () => false, finish: () =>
        {}, ...plan,
    });

    const tables: ClubTables = {
        cellar, luck, stake:    { held: null }, isInside: false, monte:    null, pour:     null, watch:    {},
        seats:    {
            eddie: hostSeat('eddie', {}),
            harry: hostSeat('harry', {}),
            tommy: hostSeat('tommy', { asks: true, isLive: () => !!tables.monte, finish: () => leaveRound(tables) }),
            bar:   newSeat({ at: DRINK_PAD, reach: BAR_REACH, here, isLive: () => !!tables.pour, finish: () => drinkUp(tables) }),
        },
    };

    for (const seat of Object.values(tables.seats))
    {
        seat.open = true;
    }

    return tables;
}

export const limitOf    = (tables: ClubTables) => stakeOf(deskOf(tables)) * CHIP;
export const roundsLeft = ({ cellar: { fight: { den: { monte }, bout } } }: ClubTables) => ROUNDS - (monte.bout === bout.n ? monte.played : 0);

// `sitsOut` is while one of the hosts is being introduced: only the bar goes on.
export function runClubTables(tables: ClubTables, { visit, sitsOut }: { visit: number; sitsOut: boolean }, dt: number)
{
    const { seats, cellar: { player, places } } = tables;
    const sitter                                = { player, visit };

    if (!sitsOut)
    {
        updSeat(seats.tommy, sitter, dt);
        playMonte(tables, dt);
        updSeat(seats.eddie, sitter, dt);
        noteStake(tables);
        updSeat(seats.harry, sitter, dt);
    }

    updSeat(seats.bar, sitter, dt);

    if (places.found.den)
    {
        pourOn(tables, dt);
    }
}

// The stake's the same all the while they're in there, whatever happens upstairs.
function noteStake(tables: ClubTables)
{
    const { places, player, fight } = tables.cellar;
    const isInside                  = places.level.down && places.found.den && inUndertow(player);

    if (isInside && !tables.isInside)
    {
        holdStake(tables.stake, fight);
    }

    tables.isInside = isInside;
}

export function dealMonte(tables: ClubTables, stake: number, luck = tables.luck)
{
    const { fight: { den: { monte }, bout }, wallet } = tables.cellar;
    const started                                     = !tables.seats.tommy.taken || tables.monte || roundsLeft(tables) <= 0 ? null : startRound({ stake, cash: wallet.money, limit: limitOf(tables), luck });

    if (!started)
    {
        return false;
    }

    wallet.money -= stake;
    monte.played = monte.bout === bout.n ? monte.played + 1 : 1;
    monte.bout = bout.n;
    tables.monte = { round: started.round, phase: 'gather', t: 0, swap: swapSeconds(started.round.swaps.length) };
    tables.watch.phase?.('gather');

    return true;
}

const swapSeconds = (swaps: number) => MONTE_S.swapSlow + (MONTE_S.swapFast - MONTE_S.swapSlow) * (swaps - SWAPS.min) / (SWAPS.max - SWAPS.min);

function playMonte(tables: ClubTables, dt: number)
{
    const play = tables.monte;

    if (!play)
    {
        return;
    }

    play.t += dt;

    switch (play.phase)
    {
        case 'gather':
            goOnAfter(tables, play, { seconds: MONTE_S.gather, next: 'show' });
            break;
        case 'show':
            goOnAfter(tables, play, { seconds: MONTE_S.show, next: 'shuffle' });
            break;
        case 'shuffle':
            goOnAfter(tables, play, { seconds: play.swap * play.round.swaps.length, next: 'pick' });
            break;
        case 'reveal':
            if (play.t >= MONTE_S.reveal)
            {
                tables.monte = null;
                tables.watch.over?.(play.round, 'picked');
            }

            break;
        case 'pick':
            break;
    }
}

function goOnAfter(tables: ClubTables, play: MontePlay, { seconds, next }: { seconds: number; next: MontePhase })
{
    if (play.t >= seconds)
    {
        play.phase = next;
        play.t = 0;
        tables.watch.phase?.(next);
    }
}

// The win's paid as they point at her, before the cards are turned.
export function pickMonte(tables: ClubTables, place: number)
{
    const play = tables.monte;

    if (!tables.seats.tommy.taken || play?.phase !== 'pick')
    {
        return false;
    }

    const { pay = 0 } = play.round.pick(place);

    if (pay > 0)
    {
        earn(tables.cellar.wallet, pay);
    }

    play.phase = 'reveal';
    play.t = 0;
    tables.watch.phase?.('reveal');

    return true;
}

function leaveRound(tables: ClubTables)
{
    const play = tables.monte;

    if (play)
    {
        tables.monte = null;
        tables.watch.over?.(play.round, 'walked');
    }
}

export const endPlaces = ({ swaps }: MonteRound) => placesAfter(swaps, swaps.length);

// ---------- Eddie's room ----------
export function canFix({ cellar: { fight, wallet } }: ClubTables, cut: number)
{
    const boss = nextBoss(fight);

    return !!boss && wallet.money >= fixFee(boss, cut) * CHIP;
}

// Whether he'll be caught is settled as they shake on it. They hear at the gong.
export function payForFix(tables: ClubTables, cut: number, luck = tables.luck)
{
    const { fight, wallet } = tables.cellar;
    const boss              = nextBoss(fight);

    if (!boss || !tables.seats.eddie.taken || fight.rush || fixOn(fight) || !canFix(tables, cut) || !setFix(fight, { cut, caught: luck() < FIX.caught[cut - 1] }))
    {
        return false;
    }

    wallet.money -= fixFee(boss, cut) * CHIP;

    return true;
}

// ---------- the bar ----------
export const canAfford = ({ cellar: { wallet } }: ClubTables, chips: number) => wallet.money >= chips * CHIP;

export function orderDrink(tables: ClubTables, drink: Drink)
{
    const { cost } = DRINKS[drink];

    if (tables.pour || !tables.seats.bar.taken || !canAfford(tables, cost))
    {
        return false;
    }

    tables.cellar.wallet.money -= cost * CHIP;
    tables.pour = { drink, t: 0 };

    return true;
}

const isByGus = ({ cellar: { player, places } }: ClubTables) => places.level.down && Math.hypot(player.x - GUS.x, player.z - GUS.z) < BY_GUS;

export function treatGus(tables: ClubTables)
{
    if (!isByGus(tables) || !canAfford(tables, GUS_DRINK))
    {
        return false;
    }

    tables.cellar.wallet.money -= GUS_DRINK * CHIP;

    return true;
}

function pourOn(tables: ClubTables, dt: number)
{
    if (tables.pour)
    {
        tables.pour.t += dt;

        if (tables.pour.t >= DRUNK_S)
        {
            drinkUp(tables);
        }
    }
}

// The house special goes to their legs. The tonic clears the head.
function drinkUp(tables: ClubTables)
{
    const { pour } = tables;

    if (pour)
    {
        tables.pour = null;
        tables.cellar.player.tipsy.left = DRINKS[pour.drink].tipsy;
        tables.watch.drunk?.(pour.drink);
    }
}
