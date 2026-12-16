// The rice porter: from the stack on the path, in through the farm door, to the pot in the kitchen.
import type { Entity } from '../vendor/koota/index';
import { boostOf } from './economy';
import { paceOf, type Farm } from './farm';
import { addStock, landedIn, lastIn, moveGoods, roomIn, total, type Toss } from './goods';
import { CAPACITY, STACK_STAND, STACK_TO_POT, type Spot } from './marketPlan';
import { updWalk, type Stride } from './walk';

const WALKS        = 3.3;
const EACH_BAG     = 0.08;
const NOTHING_MORE = 1.2;

const PICK_UP: Toss  = { duration: 0.25, height: 0.7 };
const PUT_DOWN: Toss = { duration: 0.25, height: 0.8 };

const TO_STACK = STACK_TO_POT.slice(0, -1).reverse().concat(STACK_STAND);

export interface Porter extends Stride, Spot {
    back:  Entity;
    state: 'toStack' | 'load' | 'toPot' | 'unload';
    t:     number;
    // Time spent at the stack without picking anything up.
    wait:  number;
    path:  Spot[];
}

export function hirePorter(farm: Farm)
{
    farm.porter = { ...STACK_STAND, h: 0, speed: WALKS, moving: false, back: addStock(farm.world, CAPACITY.porter), state: 'load', t: 0, wait: 0, path: [] };

    return farm.porter;
}

export const riceWith = ({ porter }: Farm) => (porter ? total(porter.back) : 0);

export function movePorter(farm: Farm, porter: Porter, dt: number)
{
    porter.speed = WALKS * paceOf(farm.mods);

    switch (porter.state)
    {
        case 'toStack':
        case 'toPot':
            walkPath(porter, dt);
            break;
        case 'load':
            load(farm, porter, dt);
            break;
        case 'unload':
            unload(farm, porter, dt);
            break;
    }
}

function walkPath(porter: Porter, dt: number)
{
    if (updWalk(porter, porter, porter.path[0], dt))
    {
        porter.path.shift();
    }

    if (!porter.path.length)
    {
        porter.state = porter.state === 'toStack' ? 'load' : 'unload';
        porter.wait = 0;
    }
}

function load(farm: Farm, porter: Porter, dt: number)
{
    const { fieldStack } = farm.stores;
    const { back }       = porter;
    porter.h = 0;
    porter.t -= dt;
    porter.wait += dt;

    if (porter.t <= 0 && roomIn(back) > 0 && landedIn(fieldStack))
    {
        moveBag(farm, porter, { from: fieldStack, to: back, toss: PICK_UP });
        porter.wait = 0;
    }

    const gaveUp = porter.wait > NOTHING_MORE && !landedIn(fieldStack);

    if (roomIn(back) <= 0 || (total(back) > 0 && gaveUp))
    {
        porter.state = 'toPot';
        porter.path = STACK_TO_POT.slice();
    }
}

function unload(farm: Farm, porter: Porter, dt: number)
{
    const { ricePot } = farm.stores;
    const { back }    = porter;
    porter.h = 0;
    porter.t -= dt;

    if (porter.t <= 0 && landedIn(back) && roomIn(ricePot) > 0)
    {
        moveBag(farm, porter, { from: back, to: ricePot, toss: PUT_DOWN });
    }

    if (!total(back))
    {
        porter.state = 'toStack';
        porter.path = TO_STACK.slice();
    }
}

function moveBag({ world, mods }: Farm, porter: Porter, { from, to, toss }: { from: Entity; to: Entity; toss: Toss })
{
    porter.t = EACH_BAG / boostOf(mods, 'crew');
    moveGoods({ world, goods: lastIn(from)!, to, toss });
}
