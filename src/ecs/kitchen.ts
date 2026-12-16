// The chefs: they get fish and rice tossed over, slice it, and put plates on the belt, boxes on the kiosk, or orders out for the garden.
import type { Entity } from '../vendor/koota/index';
import { slotAt } from './belt';
import type { Diner } from './diners';
import { boostOf, PREMIUM, priced, SUSHI_PRICE } from './economy';
import { markFor, nextGardenOrder, shareWithGarden } from './gardenOrders';
import { addGoods, addStock, clearLanded, landedIn, lastIn, moveGoods, roomIn, stockOf, tossIn, total, type Toss } from './goods';
import { CAPACITY } from './marketPlan';
import type { Restaurant } from './restaurant';
import { BAR, CHEF_SPOTS, PLATES_PER_BAG, SLICE, slotNear } from './restaurantPlan';

const TOSS_SECONDS = 0.75;
const TOSS_GAP     = 0.08;
const TOSS_HEIGHT  = 2.2;

const FAR_TOSS: Toss  = { duration: 1.0, height: 2.6 };
const ONTO_BELT: Toss = { duration: 0.3, height: 0.5 };

// The boxes kept ready at the kiosk, over what its queue has ordered.
const SPARE_BOXES = 4;

export interface Chef {
    // The belt's place that passes in front of them.
    q:     number;
    state: 'idle' | 'fetch' | 'slice' | 'ready';
    // Seconds left to slice.
    t:     number;
    // How much faster than usual, as it was when the fish was tossed.
    quick: number;
    // What's on their board: fish and rice, then the plate.
    board: Entity;
}

// What a view is told as it happens.
export interface KitchenWatch {
    tossed?: () => void;
    boxed?:  (chef: Chef, box: Entity) => void;
    plated?: (chef: Chef, plate: Entity) => void;
}

export function hireChef({ world, chefs }: Restaurant)
{
    const { x, side } = CHEF_SPOTS[chefs.length];
    const chef: Chef  = { q: slotNear({ x, z: BAR.z + side * BAR.R }), state: 'idle', t: 0, quick: 1, board: addStock(world, CAPACITY.board) };
    chefs.push(chef);

    return chef;
}

export const sushiBoost = ({ mods, premium }: Restaurant) => boostOf(mods, 'specials') * (premium ? PREMIUM : 1);
export const platePrice = (restaurant: Restaurant) => priced(SUSHI_PRICE.plate, sushiBoost(restaurant));

export function cook(restaurant: Restaurant, dt: number)
{
    for (const chef of restaurant.chefs)
    {
        switch (chef.state)
        {
            case 'idle':
                fetch(restaurant, chef);
                break;
            case 'fetch':
                break;
            case 'slice':
                slice(restaurant, chef, dt);
                break;
            case 'ready':
                putPlateOut(restaurant, chef);
                break;
        }
    }
}

// A bag of rice makes two plates. A new one is only tossed when the open bag is used up.
function fetch(restaurant: Restaurant, chef: Chef)
{
    const { stores: { fishTray, ricePot }, kitchenWatch } = restaurant;
    const fish                                            = lastIn(fishTray);
    const rice                                            = restaurant.portions ? null : lastIn(ricePot);

    if (fish === null || (!restaurant.portions && rice === null))
    {
        return;
    }

    chef.state = 'fetch';
    chef.quick = boostOf(restaurant.mods, 'crew');
    tossToChef(restaurant, chef, fish);

    if (rice !== null)
    {
        tossToChef(restaurant, chef, rice);
        restaurant.portions = PLATES_PER_BAG;
    }

    restaurant.portions--;
    kitchenWatch.tossed?.();
}

function tossToChef({ world }: Restaurant, { board, quick }: Chef, goods: Entity)
{
    moveGoods({ world, goods, to: board, toss: { duration: (TOSS_SECONDS + total(board) * TOSS_GAP) / quick, height: TOSS_HEIGHT } });
}

// Once everything's landed on their board they start slicing, scene or no scene.
export function startSlicing({ chefs }: Restaurant)
{
    for (const chef of chefs)
    {
        if (chef.state === 'fetch' && landedIn(chef.board) && !stockOf(chef.board).inbound.length)
        {
            chef.state = 'slice';
            chef.t = SLICE / chef.quick;
        }
    }
}

function slice(restaurant: Restaurant, chef: Chef, dt: number)
{
    chef.t -= dt;

    if (chef.t > 0)
    {
        return;
    }

    clearLanded(chef.board);

    if (takeBoxTurn(restaurant))
    {
        makeBox(restaurant, chef);
    }
    else
    {
        makePlate(restaurant, chef);
    }
}

// While the kiosk wants boxes, every other one is a box.
function takeBoxTurn(restaurant: Restaurant)
{
    const { till, queue, stock } = restaurant.kiosk;
    let wanted                   = SPARE_BOXES - total(stock);

    for (const { want, got } of queue)
    {
        wanted += want - got;
    }

    if (!till.open || roomIn(stock) <= 0 || wanted <= 0)
    {
        return false;
    }

    restaurant.flip = !restaurant.flip;

    return restaurant.flip;
}

function makeBox({ world, kiosk, kitchenWatch }: Restaurant, chef: Chef)
{
    chef.state = 'idle';
    const box = tossIn({ world, stock: kiosk.stock, cargo: { kind: 'box', value: kiosk.price }, toss: FAR_TOSS });
    kitchenWatch.boxed?.(chef, box);
}

function makePlate(restaurant: Restaurant, chef: Chef)
{
    const { world, kitchenWatch } = restaurant;
    const diner                   = shareWithGarden(restaurant);
    const plate                   = addGoods({ world, stock: chef.board, cargo: { kind: 'plate', value: platePrice(restaurant) } });
    chef.state = 'ready';
    kitchenWatch.plated?.(chef, plate);

    if (diner)
    {
        sendToGarden(restaurant, chef, diner);
    }
}

// Onto the belt as soon as the place passing in front is free, or out to the garden if it's wanted there first.
function putPlateOut(restaurant: Restaurant, chef: Chef)
{
    const { world, belt } = restaurant;
    const slot            = slotAt(belt, chef.q);
    const diner           = nextGardenOrder(restaurant);

    if (diner)
    {
        sendToGarden(restaurant, chef, diner);
    }
    else if (roomIn(slot) > 0)
    {
        moveGoods({ world, goods: lastIn(chef.board)!, to: slot, toss: ONTO_BELT });
        chef.state = 'idle';
    }
}

function sendToGarden({ world, pass }: Restaurant, chef: Chef, diner: Diner)
{
    const plate = lastIn(chef.board)!;
    markFor(plate, diner);
    moveGoods({ world, goods: plate, to: pass, toss: FAR_TOSS });
    chef.state = 'idle';
}
