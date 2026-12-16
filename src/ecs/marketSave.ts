// How the market's goods go into a save, and where they go when it's loaded.
import { roomIn, stockOf, total, totalOf, type Kind } from './goods';
import type { Crew, MarketFacts } from './runners';
import type { Stores } from './stores';

export interface SavedGoods {
    pile:  number;
    field: number;
    c1:    number;
    c2:    number;
    fish:  number;
    rice:  number;
}

// Goods that are with the parts of the game that haven't moved here yet.
export interface GoodsElsewhere {
    beingCut:      number;
    withPorter:    number;
    atCounter:     number;
    atSledWindow:  number;
    fishWithChefs: number;
    riceWithChefs: number;
}

export function saveGoods({ crew, facts, elsewhere }: { crew: Crew; facts: MarketFacts; elsewhere: GoodsElsewhere }): SavedGoods
{
    const { stores } = crew;
    const onCounter  = total(stores.counter);
    const onSled     = total(stores.sled);
    // What's left on the market's closed counters belongs to the restaurant.
    const leftBehind = facts.restaurantOpen ? onCounter + onSled : 0;

    return {
        pile:  Math.min(stockOf(stores.pile).cap, total(stores.pile) + elsewhere.beingCut + carried(crew, 'fish')),
        field: total(stores.fieldStack) + elsewhere.withPorter + carried(crew, 'rice'),
        c1:    facts.counterOpen ? onCounter + elsewhere.atCounter : 0,
        c2:    facts.sledOpen ? onSled + elsewhere.atSledWindow : 0,
        fish:  total(stores.fishTray) + elsewhere.fishWithChefs + leftBehind,
        rice:  total(stores.ricePot) + elsewhere.riceWithChefs,
    };
}

// What a runner is still being tossed isn't counted.
function carried(crew: Crew, kind: Kind)
{
    let found = 0;

    for (const { job } of crew.runners)
    {
        found += totalOf(job.pack, kind);
    }

    return found;
}

export type Placing = Record<keyof Stores, number>;

// How many to put where. What doesn't fit on the fish tray goes on the pile, and rice on the field stack.
export function placeGoods({ stores, saved, facts }: { stores: Stores; saved: SavedGoods; facts: MarketFacts & { fieldBuilt: boolean } }): Placing
{
    const placing: Placing = { pile: 0, counter: 0, sled: 0, fishTray: 0, ricePot: 0, fieldStack: 0 };
    let fish               = saved.pile;
    let rice               = saved.field;

    if (facts.restaurantOpen)
    {
        placing.fishTray = Math.min(saved.fish, roomIn(stores.fishTray));
        placing.ricePot = Math.min(saved.rice, roomIn(stores.ricePot));
        fish += saved.fish - placing.fishTray;
        rice += saved.rice - placing.ricePot;
    }
    else
    {
        placing.counter = Math.min(saved.c1, roomIn(stores.counter));
        placing.sled = facts.sledOpen ? Math.min(saved.c2, roomIn(stores.sled)) : 0;
        fish += facts.sledOpen ? 0 : saved.c2;
    }

    placing.pile = Math.min(fish, roomIn(stores.pile));
    placing.fieldStack = facts.fieldBuilt ? Math.min(rice, roomIn(stores.fieldStack)) : 0;

    return placing;
}
