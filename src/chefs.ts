// Draws the chefs and the cooks. What the chefs do is decided in src/ecs/kitchen.ts.
import { Person } from './characters';
import { TAKEOUT } from './counters';
import { platePrice, type Chef } from './ecs/kitchen';
import { BAR, BAR_H, CHEF_SPOTS } from './ecs/restaurantPlan';
import { Holder } from './holder';
import { newBox, newPlate } from './items';
import { dice, quietly } from './kit';
import { copyOf } from './models';
import { placed } from './models/places';
import { pooled } from './pooled';
import { scene } from './render';
import { simulation } from './simulation';
import { FISH_DROP, KITCHEN, RICE_DROP } from './sushiBar';
import { FY, V } from './util';

const HANDS_OVER = -0.9;
const SWING      = 0.35;
const IN_FRONT   = 0.86;
const BOARD_TOP  = BAR_H + 0.04;
const BOARD_LUCK = 0xB0A2D;

interface ChefView {
    chef:  Chef;
    g:     Person;
    board: Holder;
}

// The two at the kitchen line only toss things to the chefs. `t` is what's left of their swing.
interface Cook { g: Person; t: number }

const { restaurant } = simulation;

export const chefs: ChefView[] = [];
export const cooks: Cook[]     = [];

const boardOf = (chef: Chef) => chefs.find(view => view.chef === chef)!.board;

Object.assign(restaurant.kitchenWatch, {
    tossed: () =>
    {
        for (const cook of cooks)
        {
            cook.t = SWING;
        }
    },
    boxed: (chef, box) =>
    {
        const model = newBox({ value: TAKEOUT.price, premium: restaurant.premium });
        model.position.copy(boardOf(chef).slot(0));
        TAKEOUT.stock.show(box, model);
    },
    plated: (chef, plate) =>
    {
        const board = boardOf(chef);
        const model = newPlate({ value: platePrice(restaurant), premium: restaurant.premium });
        model.position.copy(board.slot(0));
        board.show(plate, model);
    },
} satisfies typeof restaurant.kitchenWatch);

// The one who has just been hired.
export function showChef()
{
    const { x, side } = CHEF_SPOTS[chefs.length];
    const chef        = restaurant.chefs[chefs.length];
    const person      = new Person(0xF4F6F8, 'chef');
    person.position.set(x, FY, BAR.z);
    person.rotation.y = side < 0 ? Math.PI : 0;

    for (const arm of person.arms)
    {
        arm.rotation.x = HANDS_OVER;
    }

    person.add(chefBoard());
    scene.add(person);
    const middle = V(x, FY + BOARD_TOP, BAR.z + side * IN_FRONT);
    chefs.push({ chef, g: person, board: new Holder(() => middle, chef.board) });

    return person;
}

const chefBoard = () => quietly(() => pooled(placed(copyOf('chefCuttingBoard'), { x: 0, y: BAR_H, z: IN_FRONT })), dice(BOARD_LUCK));

export function addCooks()
{
    return [FISH_DROP, RICE_DROP].map(at =>
    {
        const person = new Person(0xF4F6F8, 'chef');
        person.position.set(at.x, FY, KITCHEN.z + KITCHEN.d / 2 + 0.65);
        person.rotation.y = Math.PI;
        scene.add(person);
        cooks.push({ g: person, t: 0 });

        return person;
    });
}

export function drawKitchen(dt: number)
{
    for (const cook of cooks)
    {
        drawCook(cook, dt);
    }

    for (const { chef, g: person } of chefs)
    {
        person.arms[1].rotation.x = chef.state === 'slice' ? HANDS_OVER - Math.abs(Math.sin(chef.t * 18)) * 0.7 : HANDS_OVER;
    }
}

// A throwing swing while tossing, otherwise hands over the counter.
function drawCook(cook: Cook, dt: number)
{
    cook.t = Math.max(0, cook.t - dt);
    cook.g.arms[1].rotation.x = cook.t > 0 ? HANDS_OVER - Math.sin((1 - cook.t / SWING) * Math.PI) * 1.6 : HANDS_OVER;
    cook.g.arms[0].rotation.x = HANDS_OVER;
}
