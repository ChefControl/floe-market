// The casino yacht: its three games, and the visits the player pays it.
import { Shoe } from './blackjack';
import { isPlaying, playOut, runBlackjack, type BlackjackTable } from './blackjackTable';
import { newChampagne, type Champagne } from './champagne';
import { aboard, GAMES, type Places } from './floorPlan';
import type { Luck } from './luck';
import type { Wallet } from './money';
import type { Player } from './player';
import { runRoulette, stopWheel, type RouletteTable } from './roulette';
import { newRestroom, type Restroom } from './restroom';
import type { Account } from './rounds';
import { newSeat, updSeat, type Seat } from './seats';
import { runSlots, stopReels, type SlotMachine } from './slots';

export interface Casino {
    luck:      Luck;
    places:    Places;
    player:    Player;
    account:   Account;
    // How many times they've stepped off, so each game greets them once a visit.
    visits:    { n: number; aboard: boolean };
    roulette:  RouletteTable;
    blackjack: BlackjackTable;
    slots:     SlotMachine;
    champagne: Champagne;
    restroom:  Restroom;
}

export function newCasino({ luck, places, player, wallet }: { luck: Luck; places: Places; player: Player; wallet: Wallet }): Casino
{
    const seatAt = (game: keyof typeof GAMES, rest: Pick<Seat, 'isLive' | 'finish'>) => newSeat({ at: GAMES[game], asks: true, here: () => !places.level.down, ...rest });

    const casino: Casino = {
        luck, places, player,
        account:   { wallet, losses: { down: 0 } },
        visits:    { n: 0, aboard: false },
        roulette:  { seat: seatAt('roulette', { isLive: () => !!casino.roulette.spin, finish: () => stopWheel(casino, { rushed: true }) }), owed: 0, spin: null, watch: {} },
        blackjack: {
            seat:      seatAt('blackjack', { isLive: () => isPlaying(casino.blackjack) || casino.blackjack.shuffling, finish: () => playOut(casino) }),
            owed:      0, shoe:      null, round:     null, queue:     [], waiting:   false, ending:    false, shuffling: false, watch:     {},
        },
        slots:     { seat: seatAt('slots', { isLive: () => !!casino.slots.pull, finish: () => stopReels(casino) }), owed: 0, pull: null, watch: {} },
        champagne: newChampagne(),
        restroom:  newRestroom(),
    };

    return casino;
}

// Shuffled as it's taken out, so when that happens is the caller's to say: it uses up luck.
export function takeOutShoe({ luck, blackjack }: Casino)
{
    blackjack.shoe = new Shoe(luck);
}

export function runCasino(casino: Casino, dt: number)
{
    const { places, player, visits, roulette, blackjack, slots } = casino;

    if (!places.casinoBoat.open)
    {
        return;
    }

    noteVisit(casino);
    updSeat(roulette.seat, { player, visit: visits.n }, dt);
    runRoulette(casino, dt);
    updSeat(blackjack.seat, { player, visit: visits.n }, dt);
    runBlackjack(casino, dt);
    updSeat(slots.seat, { player, visit: visits.n }, dt);
    runSlots(casino, dt);
}

function noteVisit({ places, player, visits }: Casino)
{
    const isAboard = aboard(places, player);

    if (visits.aboard && !isAboard)
    {
        visits.n++;
    }

    visits.aboard = isAboard;
}
