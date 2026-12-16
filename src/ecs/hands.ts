// What the player does with their hands: picking up, putting down, collecting cash and paying.
import type { Entity, World } from '../vendor/koota/index';
import { addStock, Cargo, lastIn, moveGoods, removeGoods, roomIn, stockOf, total, type Kind, type Toss } from './goods';
import { CAPACITY, COUNTER_DROP, DROP_REACH, FIELD_STACK, FISH_DROP, PILE, RICE_DROP, SLED_DROP, type Spot } from './marketPlan';
import { earn, valueOf, type Wallet } from './money';
import type { Farm } from './farm';
import type { Places } from './floorPlan';
import type { Restaurant } from './restaurant';
import type { Stores, Tills } from './stores';

const HANDLING = 0.06;
const COUNTING = 0.025;
const PAYING   = 0.03;

// The most parts a price is paid in.
const PARTS = 45;

const PICK_UP: Toss  = { duration: 0.22, height: 0.7 };
const PUT_DOWN: Toss = { duration: 0.25, height: 0.8 };
const POCKET: Toss   = { duration: 0.22, height: 0.6 };

const PILE_REACH  = 1.45;
const STACK_REACH = 0.9;
const CASH_REACH  = 1.5;

// Where they are, and what there is to carry between.
interface Market {
    places:     Places;
    player:     Spot;
    stores:     Stores;
    tills:      Tills;
    farm:       Farm;
    restaurant: Restaurant;
}

interface Drop {
    at:     Spot;
    into:   keyof Stores;
    kind:   Kind;
    isOpen: (market: Market) => boolean;
}

const DROPS: Drop[] = [
    { at: FISH_DROP, into: 'fishTray', kind: 'fish', isOpen: ({ restaurant }) => restaurant.open },
    { at: RICE_DROP, into: 'ricePot', kind: 'rice', isOpen: ({ restaurant }) => restaurant.open },
    { at: COUNTER_DROP, into: 'counter', kind: 'fish', isOpen: ({ tills, restaurant }) => tills.counter.open && !restaurant.open },
    { at: SLED_DROP, into: 'sled', kind: 'fish', isOpen: ({ tills, restaurant }) => tills.sled.open && !restaurant.open },
];

export interface Hands {
    world:   World;
    arms:    Entity;
    // Bills on their way to the player. They're spent the moment they land.
    pocket:  Entity;
    // Seconds before each can be done again.
    wait:    { pick: number; drop: number; cash: number; pay: number };
    // After throwing things away they pick nothing up until they've stepped out of everything's reach.
    tossed:  boolean;
    inReach: boolean;
    // What they've done this tick, for the views to sound and draw.
    did:     { picked: number; put: number; pocketed: number };
}

export interface Price {
    cost:  number;
    paid:  number;
    done?: boolean;
}

export const newHands = (world: World): Hands => ({
    world, arms:    addStock(world, CAPACITY.arms), pocket:  addStock(world, Infinity),
    wait:    { pick: 0, drop: 0, cash: 0, pay: 0 }, tossed:  false, inReach: false,
    did:     { picked: 0, put: 0, pocketed: 0 },
});

const isNear = (from: Spot, to: Spot, reach: number) => (from.x - to.x) ** 2 + (from.z - to.z) ** 2 < reach * reach;

export function startHands(hands: Hands)
{
    hands.did.picked = 0;
    hands.did.put = 0;
    hands.did.pocketed = 0;
}

// Whether they may pick up here. Asking counts as being in reach.
export function reach(hands: Hands, within: boolean)
{
    hands.inReach ||= within;

    return within && !hands.tossed;
}

export function settleHands(hands: Hands)
{
    hands.tossed &&= hands.inReach;
    hands.inReach = false;
}

export function pickUp(hands: Hands, { player, stores, farm }: Market, dt: number)
{
    const { wait } = hands;
    wait.pick -= dt;

    if (reach(hands, isNear(player, PILE, PILE_REACH)))
    {
        pickFrom(hands, stores.pile);
    }

    if (reach(hands, farm.built && isNear(player, FIELD_STACK, STACK_REACH)))
    {
        pickFrom(hands, stores.fieldStack);
    }

    restHands(hands, 'pick');
}

function pickFrom({ world, arms, wait, did }: Hands, stock: Entity)
{
    let goods = lastIn(stock);

    while (goods !== null && wait.pick <= 0 && roomIn(arms) > 0)
    {
        wait.pick += HANDLING;
        moveGoods({ world, goods, to: arms, toss: PICK_UP });
        did.picked++;
        goods = lastIn(stock);
    }
}

export function putDown(hands: Hands, market: Market, dt: number)
{
    const { places, player, stores } = market;
    hands.wait.drop -= dt;

    for (const drop of DROPS)
    {
        if (!places.level.down && drop.isOpen(market) && isNear(player, drop.at, DROP_REACH))
        {
            putIn(hands, stores[drop.into], drop.kind);
        }
    }

    restHands(hands, 'drop');
}

function putIn({ world, arms, wait, did }: Hands, stock: Entity, kind: Kind)
{
    let goods = lastIn(arms, kind);

    while (goods !== null && wait.drop <= 0 && roomIn(stock) > 0)
    {
        wait.drop += HANDLING;
        moveGoods({ world, goods, to: stock, toss: PUT_DOWN });
        did.put++;
        goods = lastIn(arms, kind);
    }
}

export function collectCash(hands: Hands, { at, tills, wallet }: { at: Spot; tills: Tills; wallet: Wallet }, dt: number)
{
    for (const till of Object.values(tills))
    {
        if ((till.open || total(till.cash) > 0) && isNear(at, till.at, CASH_REACH))
        {
            hands.wait.cash -= dt;
            emptyTill(hands, till.cash, wallet);
            restHands(hands, 'cash');
        }
    }
}

function emptyTill({ world, pocket, wait }: Hands, cash: Entity, wallet: Wallet)
{
    let bill = lastIn(cash);

    while (bill !== null && wait.cash <= 0)
    {
        wait.cash += COUNTING;
        wallet.inFlight += valueOf(bill.get(Cargo)!);
        moveGoods({ world, goods: bill, to: pocket, toss: POCKET });
        bill = lastIn(cash);
    }
}

// Spends the bills that have reached the player, in the order they landed.
export function pocketCash({ pocket, did }: Hands, wallet: Wallet)
{
    for (const bill of stockOf(pocket).landed.slice())
    {
        const value = valueOf(bill.get(Cargo)!);
        wallet.inFlight -= value;
        earn(wallet, value);
        removeGoods(bill);
        did.pocketed++;
    }
}

export function waitToPay({ wait }: Hands, dt: number)
{
    wait.pay -= dt;
}

// One part of a price, if it's time for the next. Big prices are paid in bigger parts, so all take about as long.
export function payPart({ wait }: Hands, price: Price, wallet: Wallet)
{
    if (wallet.money <= 0 || wait.pay > 0 || price.done)
    {
        return false;
    }

    wait.pay += PAYING;
    const part = Math.min(Math.max(1, Math.ceil(price.cost / PARTS)), wallet.money, price.cost - price.paid);
    wallet.money -= part;
    price.paid += part;

    return true;
}

// Waiting for nothing doesn't save up time: the next thing is never done twice as fast.
export function restHands({ wait }: Hands, task: keyof Hands['wait'])
{
    wait[task] = Math.max(0, wait[task]);
}
