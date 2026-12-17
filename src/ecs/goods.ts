// Goods, the stocks that hold them, and goods in the air. A thing in the air already belongs to the stock it's going to.
import type { Diner } from './diners';

export type Kind = 'fish' | 'rice' | 'box' | 'bowl' | 'rrice' | 'cfish' | 'mush' | 'plate' | 'bill';

export interface CargoData {
    kind:   Kind;
    // Dollars, for what has a price of its own.
    value?: number;
    mush?:  boolean;
}

interface Flight {
    elapsed:  number;
    duration: number;
    height:   number;
    // Which place in the stock it was promised when it took off.
    place:    number;
}

export interface Goods {
    cargo:  CargoData;
    // Where it is, or where it's flying to. Nowhere once it's gone.
    stock:  Stock | null;
    flight: Flight | null;
    // The garden diner it was made for, until it's on their table.
    diner:  Diner | null;
}

export interface Stock {
    air:     Air;
    cap:     number;
    // In order: the last one is taken first.
    landed:  Goods[];
    inbound: Goods[];
    // Goes up with every change, so a view knows when to look again.
    changes: number;
    isGone:  boolean;
}

// What's flying in one game, and what landed this tick.
export interface Air {
    flying: Goods[];
    landed: Goods[];
    // Told when goods are gone for good.
    watch:  { gone?: (goods: Goods) => void };
}

export interface Toss {
    duration: number;
    height:   number;
}

export const newAir = (): Air => ({ flying: [], landed: [], watch: {} });

export const addStock = (air: Air, cap: number): Stock => ({ air, cap, landed: [], inbound: [], changes: 0, isGone: false });

export const total  = ({ landed, inbound }: Stock) => landed.length + inbound.length;
export const roomIn = (stock: Stock) => stock.cap - total(stock);

export function totalOf(stock: Stock, kind: Kind)
{
    let found = 0;

    for (const { cargo } of stock.landed)
    {
        if (cargo.kind === kind)
        {
            found++;
        }
    }

    return found;
}

export function lastIn({ landed }: Stock, kind?: Kind)
{
    for (let i = landed.length - 1; i >= 0; i--)
    {
        if (kind === undefined || landed[i].cargo.kind === kind)
        {
            return landed[i];
        }
    }

    return null;
}

export function addGoods(stock: Stock, cargo: CargoData)
{
    const goods = newGoods(cargo);
    putDown(goods, stock);

    return goods;
}

// New goods, tossed in from outside. The caller checks for room: some things have to fit, full or not.
export function tossIn(stock: Stock, cargo: CargoData, toss: Toss)
{
    const goods = newGoods(cargo);
    takeOff(goods, stock, toss);

    return goods;
}

export function moveGoods(goods: Goods, to: Stock, toss: Toss)
{
    checkStock(to);
    detach(goods);
    takeOff(goods, to, toss);
}

// Puts goods straight into another stock, without a flight.
export function placeIn(goods: Goods, to: Stock)
{
    checkStock(to);
    detach(goods);
    putDown(goods, to);
}

export function removeGoods(goods: Goods)
{
    const { air } = detach(goods);
    air.watch.gone?.(goods);
}

export function clearLanded(stock: Stock)
{
    for (const goods of stock.landed.slice())
    {
        removeGoods(goods);
    }
}

export function retireStock(stock: Stock)
{
    checkStock(stock);

    if (stock.inbound.length)
    {
        throw new Error('Goods are still on their way to this stock');
    }

    clearLanded(stock);
    stock.isGone = true;
}

// Moves everything in the air on, and returns what landed, in order. The list is reused by the next call.
export function moveFlights({ flying, landed }: Air, dt: number): readonly Goods[]
{
    landed.length = 0;

    for (let i = 0; i < flying.length; i++)
    {
        const goods  = flying[i];
        const flight = goods.flight!;
        flight.elapsed += dt;

        if (flight.elapsed / flight.duration >= 1)
        {
            flying.splice(i--, 1);
            land(goods, goods.stock!);
            landed.push(goods);
        }
    }

    return landed;
}

const newGoods = (cargo: CargoData): Goods => ({ cargo, stock: null, flight: null, diner: null });

function checkStock({ isGone }: Stock)
{
    if (isGone)
    {
        throw new Error('That stock is gone');
    }
}

function putDown(goods: Goods, stock: Stock)
{
    checkStock(stock);
    goods.stock = stock;
    stock.landed.push(goods);
    stock.changes++;
}

function takeOff(goods: Goods, to: Stock, { duration, height }: Toss)
{
    checkStock(to);
    goods.stock = to;
    goods.flight = { elapsed: 0, duration, height, place: total(to) };
    to.inbound.push(goods);
    to.changes++;
    to.air.flying.push(goods);
}

function land(goods: Goods, stock: Stock)
{
    stock.inbound.splice(stock.inbound.indexOf(goods), 1);
    stock.landed.push(goods);
    stock.changes++;
    goods.flight = null;
}

function detach(goods: Goods)
{
    const { stock, flight } = goods;

    if (!stock || flight)
    {
        throw new Error('Only goods that have landed in a stock can be taken');
    }

    stock.landed.splice(stock.landed.indexOf(goods), 1);
    stock.changes++;
    goods.stock = null;

    return stock;
}
