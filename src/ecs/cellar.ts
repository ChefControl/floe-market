// The cellar: what it's made of, and what can be read off it. What happens in it each tick is in cellarDay.ts.
import type { Goods } from './goods';
import type { Ing } from './cellarPlan';
import { BATCH, BONUS_S, BONUS_TIERS, BOSSES, BOUT, CUT, EPIC_PAY, FINISHER_PAY, HALL_SHARE, ING, LEDGE_CAP, MACH, PER_BATCH, POT_CAP, PRACTICE, PRICE, RESTO_SHARE, TIERS, type Boss } from './cellarNumbers';
import { boostOf, type Mods } from './economy';
import { blank, freshBout, syncMachines, type Bout, type Fight, type Phase, type Pile, type Rush } from './fightRecord';
import type { Places } from './floorPlan';
import type { Forecast } from './forecast';
import type { Hands } from './hands';
import type { Wallet } from './money';
import type { Player } from './player';
import type { ResultCard } from './resultCard';

// Somewhere the player's hands take from or put into.
export type Place = { at: 'bin'; ing: 'rice' | 'fish' } | { at: 'machine'; ing: Ing; i: number } | { at: 'ledge'; ing: Ing } | { at: 'counter' } | { at: 'bar'; i: number };

export interface CellarWatch {
    cooked?:    () => void;
    resto?:     (bowls: number, chips: number) => void;
    gong?:      () => void;
    rush?:      (rush: Rush) => void;
    rushEnd?:   (rush: Rush) => void;
    bout?:      (phase: Phase) => void;
    // The card with the result can be seen now.
    result?:    (rush: Rush) => void;
    grow?:      () => void;
    // Chips brought in, and how many of them are left once the loan's had its share.
    earned?:    (why: Income, chips: number, kept: number) => void;
    // Chips earned while the player's up on the dock.
    earnedUp?:  (chips: number) => void;
    scooped?:   (pile: Pile, chips: number) => void;
    // The player's hands. Goods handed in are gone right after this.
    picked?:    (goods: Goods, from: Place) => void;
    handedIn?:  (goods: Goods, to: Place) => void;
    thrownOut?: (goods: Goods) => void;
}

export type Income = 'bowls' | 'prize' | 'resto';

export interface Cellar {
    fight:     Fight;
    mods:      Mods;
    places:    Places;
    player:    Player;
    hands:     Hands;
    wallet:    Wallet;
    // Resting while the player's up on the dock, or waiting for a scene in the club.
    doing:     'working' | 'resting' | 'waiting';
    // Chips the kitchen has made since the game was opened.
    made:      number;
    // Bowls ladled out, sold and sent down the slide since the game was opened, cooking shows played to the end, and chips scooped up.
    counts:    { poured: number; sold: number; slid: number; shows: number; scooped: Record<Pile, number> };
    // What it makes while the player's up on the dock. The rate is worked out as they get there.
    upstairs:  { rate: number | null; owed: number };
    forecasts: Map<string, { t: number; beaten: number; forecast: Forecast }>;
    // Played on a copy, to see how a fight would go. Nothing in it is paid, and no boss is beaten.
    rehearsal: boolean;
    // How far up the soup bar's flap is, 0 to 1.
    flap:      number;
    // How the last fight went, while they have it up to read.
    result:    ResultCard | null;
    watch:     CellarWatch;
}

export const newCellar = ({ mods, places, player, hands, wallet }: Pick<Cellar, 'mods' | 'places' | 'player' | 'hands' | 'wallet'>): Cellar => ({
    mods, places, player, hands, wallet, fight:     blank(), doing:     'working', made:      0,
    counts:    { poured: 0, sold: 0, slid: 0, shows: 0, scooped: { bar: 0, mama: 0 } },
    upstairs:  { rate: null, owed: 0 }, forecasts: new Map(), rehearsal: false, flap:      0, result:    null, watch:     {},
});

export const rehearsalOf = (cellar: Cellar): Cellar => ({
    ...cellar, fight: structuredClone(cellar.fight), counts: structuredClone(cellar.counts), rehearsal: true, watch: {},
});

export function setFight(cellar: Cellar, fight: Fight)
{
    cellar.fight = fight;
    cellar.places.found.grow = growOpen(fight);
    cellar.places.found.den = fight.den.way && fight.beaten >= 2;
    syncMachines(fight);
    cellar.forecasts.clear();
}

// Just come down: the doors are shut till the first soup's out, and there's a practice fight before the first boss.
export function openCellar(cellar: Cellar)
{
    setFight(cellar, blank());
    cellar.fight.quiet = true;
    cellar.fight.practice = true;
}

// ---------- the bosses ----------
export const isPracticeDue = ({ practice, beaten }: Fight) => practice && beaten === 0;
export const nextBoss      = (fight: Fight): Boss | undefined => (isPracticeDue(fight) ? PRACTICE : BOSSES[fight.beaten]);
export const growOpen      = ({ beaten }: Fight) => beaten >= 1;

export function owePractice(fight: Fight, { won }: { won: boolean })
{
    if (won)
    {
        fight.sparred = true;
    }

    if (!fight.sparred && fight.beaten === 0)
    {
        fight.practice = true;
    }
}

export function sides({ rush, bout }: Fight)
{
    return rush ? { yours: rush.turned, theirs: rush.n - rush.turned } : { yours: bout.fed, theirs: 0 };
}

export const epic = (bout: Bout, rush: Rush | null) => !!rush && bout.finish === 'grand' && (rush.fin ? rush.fin.pushed === 2 : rush.slam === 2);

export function payLen(bout: Bout, rush: Rush | null)
{
    if (epic(bout, rush))
    {
        return EPIC_PAY;
    }

    if (rush && bout.finish !== 'push')
    {
        return FINISHER_PAY;
    }

    return BOUT.pay;
}

// ---------- the kitchen ----------
export const machineKind = ({ lines }: Fight, ing: Ing) => MACH[ing][lines[ing].up];
export const inPot       = (fight: Fight) => ING.filter(ing => ing !== 'mush' || growOpen(fight));
export const canCook     = (fight: Fight) => inPot(fight).every(ing => fight.pantry[ing] >= PER_BATCH);
// Bowls in the player's batch now: more while the cooking show's bonus lasts.
export const batchBowls = ({ bonus }: Fight) => Math.round(BATCH * (1 + (bonus.t > 0 ? bonus.pct : 0) / 100));
// Whether the cooking show can start (or carry on from where it was left): not while its bonus lasts.
export const canShow  = ({ bonus }: Fight) => bonus.t <= 0;
export const potFull  = (fight: Fight) => fight.pot.length + batchBowls(fight) > POT_CAP;
export const potWaits = (fight: Fight): Ing | null => (canCook(fight) ? null : inPot(fight).find(ing => fight.pantry[ing] < PER_BATCH) ?? null);

export function rewardShow({ fight, counts }: Cellar, stars: number)
{
    const tier = BONUS_TIERS.find(({ min }) => stars >= min)!;
    counts.shows++;
    fight.bonus = tier.pct ? { pct: tier.pct, t: BONUS_S } : { pct: 0, t: 0 };
    fight.show = null;

    return tier;
}

// ---------- selling ----------
export const seats = ({ tier }: Fight) => TIERS[tier].seats;

export function crowdNow({ fight, mods }: Cellar)
{
    const count       = Math.round(seats(fight) * Math.min(1, 0.45 * boostOf(mods, 'street')));
    const { scandal } = fight.den;

    // (fewer while the papers have Eddie's fix: eddie.ts)
    return scandal.bouts > 0 ? Math.round(count * (1 - scandal.cut / 10)) : count;
}

export const listPrice = ({ mods }: Cellar, mushrooms: boolean) => PRICE * (mushrooms ? 2 : 1) * boostOf(mods, 'bowls');
export const bowlPrice = (cellar: Cellar, mushrooms: boolean) => listPrice(cellar, mushrooms) * (cellar.fight.boughtOut ? 1 : CUT);

// ---------- Mama Moray's ----------
export const RESTO_OPENS = 5;
export const restoShare  = ({ hall }: Fight) => (hall ? HALL_SHARE : RESTO_SHARE);
export const restoLevel  = ({ fight, mods }: Cellar) => (fight.mama ? Math.max(mods.street, RESTO_OPENS) : Math.min(mods.street, RESTO_OPENS - 1));
export const restoWants  = (fight: Fight) => fight.mama && fight.slide && !fight.rush && !fight.called && !fight.quiet && potFull(fight) && inPot(fight).every(ing => fight.pantry[ing] >= LEDGE_CAP - PER_BATCH);

// The doors open with the first soup.
export function openDoors({ fight, watch }: Cellar)
{
    if (!fight.quiet)
    {
        return;
    }

    fight.quiet = false;

    if (!fight.rush)
    {
        fight.bout = freshBout(fight.bout.n);
        watch.bout?.('prep');
    }
}
