// How the market's goods go into a save, and where they go when it's loaded.
import { Cargo, roomIn, stockOf, total, totalOf, type CargoData, type Kind } from './goods';
import type { Hands } from './hands';
import type { Places } from './floorPlan';
import { cashIn } from './money';
import type { Counter } from './customers';
import { filletsComing } from './fishing';
import type { Parts } from './parts';
import { riceWith } from './porter';
import type { Restaurant } from './restaurant';
import type { Crew } from './runners';
import type { Stores } from './stores';

export interface SavedGoods {
    pile:  number;
    field: number;
    c1:    number;
    c2:    number;
    fish:  number;
    rice:  number;
}

export function saveGoods(parts: Parts): SavedGoods
{
    const { crew, stores, tills, trade, fishing, farm, restaurant } = parts;
    const onCounter                                                 = total(stores.counter);
    const onSled                                                    = total(stores.sled);
    // What's left on the market's closed counters belongs to the restaurant.
    const leftBehind = restaurant.open ? onCounter + onSled : 0;

    return {
        pile:  Math.min(stockOf(stores.pile).cap, total(stores.pile) + filletsComing(fishing) + carried(crew, 'fish')),
        field: total(stores.fieldStack) + riceWith(farm) + carried(crew, 'rice'),
        c1:    tills.counter.open ? onCounter + inCustomersHands(trade.counters.counter) : 0,
        c2:    tills.sled.open ? onSled + inCustomersHands(trade.counters.sled) : 0,
        fish:  total(stores.fishTray) + withChefs(restaurant, 'fish') + leftBehind,
        rice:  total(stores.ricePot) + withChefs(restaurant, 'rice'),
    };
}

// What they're holding isn't paid for yet, so it goes back on the counter.
export function inCustomersHands({ queue }: Counter)
{
    let held = 0;

    for (const customer of queue)
    {
        held += total(customer.hands);
    }

    return held;
}

// What's on the chefs' boards or on its way there.
export function withChefs({ chefs }: Restaurant, kind: Kind)
{
    let found = 0;

    for (const { board } of chefs)
    {
        const { landed, inbound } = stockOf(board);

        for (const goods of landed.concat(inbound))
        {
            found += goods.get(Cargo)!.kind === kind ? 1 : 0;
        }
    }

    return found;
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

export type Placing = Record<Exclude<keyof Stores, 'takeout'>, number>;

// How many to put where. What doesn't fit on the fish tray goes on the pile, and rice on the field stack.
export function placeGoods({ stores, tills, farm, restaurant }: Parts, saved: SavedGoods): Placing
{
    const placing: Placing = { pile: 0, counter: 0, sled: 0, fishTray: 0, ricePot: 0, fieldStack: 0 };
    let fish               = saved.pile;
    let rice               = saved.field;

    if (restaurant.open)
    {
        placing.fishTray = Math.min(saved.fish, roomIn(stores.fishTray));
        placing.ricePot = Math.min(saved.rice, roomIn(stores.ricePot));
        fish += saved.fish - placing.fishTray;
        rice += saved.rice - placing.ricePot;
    }
    else
    {
        placing.counter = Math.min(saved.c1, roomIn(stores.counter));
        placing.sled = tills.sled.open ? Math.min(saved.c2, roomIn(stores.sled)) : 0;
        fish += tills.sled.open ? 0 : saved.c2;
    }

    placing.pile = Math.min(fish, roomIn(stores.pile));
    placing.fieldStack = farm.built ? Math.min(rice, roomIn(stores.fieldStack)) : 0;

    return placing;
}

// What can be carried in the cellar. A bowl with mushrooms counts apart.
export const CELLAR_GOODS = ['rice', 'fish', 'rrice', 'cfish', 'mush', 'bowl', 'mbowl'] as const;

export type Carried = Record<typeof CELLAR_GOODS[number], number>;

export interface SavedHands {
    // Fish, with whatever else is carried up in the market, and rice apart.
    back:     number;
    backRice: number;
    hands:    Carried;
}

// Counts what's still on its way into their arms too. Down in the cellar, all they carry is the cellar's.
export function saveHands({ arms }: Hands, { level }: Places): SavedHands
{
    const { landed, inbound } = stockOf(arms);
    const saved: SavedHands   = { back: 0, backRice: 0, hands: { rice: 0, fish: 0, rrice: 0, cfish: 0, mush: 0, bowl: 0, mbowl: 0 } };

    for (const goods of landed.concat(inbound))
    {
        const cargo = goods.get(Cargo)!;

        if (level.down)
        {
            addBelow(saved.hands, cargo);
        }
        else if (cargo.kind === 'rice')
        {
            saved.backRice++;
        }
        else
        {
            saved.back++;
        }
    }

    return saved;
}

function addBelow(carried: Carried, { kind, mush }: CargoData)
{
    const name = kind === 'bowl' && mush ? 'mbowl' : kind;

    if (name in carried)
    {
        carried[name as keyof Carried]++;
    }
}

// Money on its way to the player is theirs. Cash left on the market's closed counters belongs to the restaurant.
export function saveMoney({ wallet, tills, restaurant }: Parts)
{
    const { counter, sled, takeout, register } = tills;
    const money                                = wallet.money + wallet.inFlight;
    const leftBehind                           = restaurant.open ? cashIn(counter.cash) + cashIn(sled.cash) : 0;

    return {
        money,
        best:  Math.max(wallet.best, money),
        c1c:   counter.open ? cashIn(counter.cash) : 0,
        c2c:   sled.open ? cashIn(sled.cash) : 0,
        cash:  cashIn(register.cash) + leftBehind,
        tcash: cashIn(takeout.cash),
    };
}
