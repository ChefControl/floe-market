// How the market's goods go into a save, and where they go when it's loaded.
import { Cargo, roomIn, stockOf, total, totalOf, type CargoData, type Kind } from './goods';
import type { Hands } from './hands';
import type { Places } from './floorPlan';
import { cashIn, type Wallet } from './money';
import type { Crew, MarketFacts } from './runners';
import type { Stores, Tills } from './stores';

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

export type Placing = Record<Exclude<keyof Stores, 'takeout'>, number>;

// How many to put where. What doesn't fit on the fish tray goes on the pile, and rice on the field stack.
export function placeGoods({ stores, saved, facts }: { stores: Stores; saved: SavedGoods; facts: MarketFacts }): Placing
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
export function saveMoney({ wallet, tills, restaurantOpen }: { wallet: Wallet; tills: Tills; restaurantOpen: boolean })
{
    const { counter, sled, takeout, register } = tills;
    const money                                = wallet.money + wallet.inFlight;
    const leftBehind                           = restaurantOpen ? cashIn(counter.cash) + cashIn(sled.cash) : 0;

    return {
        money,
        best:  Math.max(wallet.best, money),
        c1c:   counter.open ? cashIn(counter.cash) : 0,
        c2c:   sled.open ? cashIn(sled.cash) : 0,
        cash:  cashIn(register.cash) + leftBehind,
        tcash: cashIn(takeout.cash),
    };
}
