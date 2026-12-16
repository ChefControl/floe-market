// Goods, the stocks that hold them, and goods in the air. A thing in the air already belongs to the stock it's going to.
import { relation, trait, type Entity, type World } from '../vendor/koota/index';

export type Kind = 'fish' | 'rice' | 'box' | 'bowl' | 'rrice' | 'cfish' | 'mush' | 'plate' | 'bill';

export interface CargoData {
    kind:   Kind;
    // Dollars, for what has a price of its own.
    value?: number;
    mush?:  boolean;
}

interface StockData {
    cap:     number;
    // In order: the last one is taken first.
    landed:  Entity[];
    inbound: Entity[];
    // Goes up with every change, so a view knows when to look again.
    changes: number;
}

export interface FlightData {
    elapsed:  number;
    duration: number;
    height:   number;
    // Which place in the stock it was promised when it took off.
    place:    number;
}

export const Cargo  = trait((): CargoData => ({ kind: 'fish' }));
export const Stock  = trait((): StockData => ({ cap: 0, landed: [], inbound: [], changes: 0 }));
export const Flight = trait((): FlightData => ({ elapsed: 0, duration: 0, height: 0, place: 0 }));
export const In     = relation({ exclusive: true });

const Air = trait(() => ({ flying: [] as Entity[], landed: [] as Entity[] }));

export interface Toss {
    duration: number;
    height:   number;
}

export function prepareGoods(world: World)
{
    world.add(Air);
}

export const addStock = (world: World, cap: number) => world.spawn(Stock({ cap, landed: [], inbound: [], changes: 0 }));

export function stockOf(stock: Entity)
{
    // Koota gives a destroyed entity's number to a later one
    const data = stock.isAlive() ? stock.get(Stock) : undefined;

    if (!data)
    {
        throw new Error('Not a stock');
    }

    return data;
}

export function total(stock: Entity)
{
    const { landed, inbound } = stockOf(stock);

    return landed.length + inbound.length;
}

export const landedIn = (stock: Entity) => stockOf(stock).landed.length;
export const roomIn   = (stock: Entity) => stockOf(stock).cap - total(stock);

export function totalOf(stock: Entity, kind: Kind)
{
    let found = 0;

    for (const goods of stockOf(stock).landed)
    {
        if (goods.get(Cargo)!.kind === kind)
        {
            found++;
        }
    }

    return found;
}

export function lastIn(stock: Entity, kind?: Kind)
{
    const { landed } = stockOf(stock);

    for (let i = landed.length - 1; i >= 0; i--)
    {
        if (kind === undefined || landed[i].get(Cargo)!.kind === kind)
        {
            return landed[i];
        }
    }

    return null;
}

export function addGoods({ world, stock, cargo }: { world: World; stock: Entity; cargo: CargoData })
{
    const data  = stockOf(stock);
    const goods = world.spawn(Cargo(cargo), In(stock));
    data.landed.push(goods);
    data.changes++;

    return goods;
}

// New goods, tossed in from outside. The caller checks for room: some things have to fit, full or not.
export function tossIn({ world, stock, cargo, toss }: { world: World; stock: Entity; cargo: CargoData; toss: Toss })
{
    stockOf(stock);
    const goods = world.spawn(Cargo(cargo));
    takeOff({ world, goods, to: stock, toss });

    return goods;
}

export function moveGoods({ world, goods, to, toss }: { world: World; goods: Entity; to: Entity; toss: Toss })
{
    stockOf(to);
    detach(goods);
    takeOff({ world, goods, to, toss });
}

// Puts goods straight into another stock, without a flight.
export function placeIn(goods: Entity, to: Entity)
{
    const data = stockOf(to);
    detach(goods);
    goods.add(In(to));
    data.landed.push(goods);
    data.changes++;
}

export function removeGoods(goods: Entity)
{
    detach(goods);
    goods.destroy();
}

export function clearLanded(stock: Entity)
{
    for (const goods of stockOf(stock).landed.slice())
    {
        removeGoods(goods);
    }
}

export function retireStock(stock: Entity)
{
    if (stockOf(stock).inbound.length)
    {
        throw new Error('Goods are still on their way to this stock');
    }

    clearLanded(stock);
    stock.destroy();
}

export const flyingGoods = (world: World): readonly Entity[] => world.get(Air)!.flying;

// Moves everything in the air on, and returns what landed, in order. The list is reused by the next call.
export function moveFlights(world: World, dt: number): readonly Entity[]
{
    const { flying, landed } = world.get(Air)!;
    landed.length = 0;

    for (let i = 0; i < flying.length; i++)
    {
        const goods  = flying[i];
        const flight = goods.get(Flight)!;
        flight.elapsed += dt;

        if (flight.elapsed / flight.duration >= 1)
        {
            flying.splice(i--, 1);
            land(goods);
            landed.push(goods);
        }
    }

    return landed;
}

function takeOff({ world, goods, to, toss }: { world: World; goods: Entity; to: Entity; toss: Toss })
{
    const data = stockOf(to);
    goods.add(In(to), Flight({ elapsed: 0, duration: toss.duration, height: toss.height, place: total(to) }));
    data.inbound.push(goods);
    data.changes++;
    world.get(Air)!.flying.push(goods);
}

function land(goods: Entity)
{
    const data = stockOf(goods.targetFor(In)!);
    data.inbound.splice(data.inbound.indexOf(goods), 1);
    data.landed.push(goods);
    data.changes++;
    goods.remove(Flight);
}

function detach(goods: Entity)
{
    const stock = goods.isAlive() ? goods.targetFor(In) : undefined;

    if (stock === undefined || goods.has(Flight))
    {
        throw new Error('Only goods that have landed in a stock can be taken');
    }

    const data = stockOf(stock);
    data.landed.splice(data.landed.indexOf(goods), 1);
    data.changes++;
    goods.remove(In(stock));
}
