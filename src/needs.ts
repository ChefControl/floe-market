import { cooks } from './chefs';
import { Sprite, SpriteMaterial, type Object3D } from 'three';
import { drawNeed, type OrderIcon } from './bubble';
import { pileHasRoom } from './fishing';
import { canvasTex, scene } from './render';
import { fishTray, ricePot } from './restaurant';
import { staging } from './stageView';
import { PAD } from './stations';
import { FY } from './util';
import { simulation } from './simulation';

// Seconds something has to stay short before its bubble comes up, so a moment between deliveries shows nothing.
export const NEED_AFTER = 1.5;

const SIZE = 0.8;
const GROW = 0.2;

function needSprite(icon: OrderIcon, label: string)
{
    const canvasTex2 = canvasTex(128, 128, (context, width, height) => drawNeed({ context, width, height, icon, label }));
    const sprite2    = new Sprite(new SpriteMaterial({ map: canvasTex2.tex, depthTest: false }));
    sprite2.renderOrder = 5;
    sprite2.visible = false;

    return sprite2;
}

interface Need {
    sprite: Sprite;

    t:     number;
    short: () => boolean;
}

export const asks: Need[] = [
    { sprite: needSprite('fish', '?'), t: 0, short: () => !fishTray.items.length },
    // a bag of rice makes two plates, so an open bag still has one in it
    { sprite: needSprite('rice', '?'), t: 0, short: () => !simulation.restaurant.portions && !ricePot.items.length },
];

function show(need: Need, on: boolean, dt: number)
{
    need.t = on && need.short() ? need.t + dt : 0;
    const sprite2 = need.sprite;
    const grown   = (need.t - NEED_AFTER) / GROW;
    sprite2.visible = grown >= 0;

    if (sprite2.visible)
    {
        sprite2.scale.setScalar(SIZE * Math.min(1, 0.3 + 0.7 * grown));
    }
}

export function updNeeds(dt: number)
{
    // chefs only stand idle when there's nothing to make a plate from: a full belt keeps them holding one instead
    const waiting = !staging() && simulation.restaurant.open && simulation.restaurant.chefs.some(chef => chef.state === 'idle');
    asks.forEach((need, i) =>
    {
        const cook: Object3D | undefined = cooks[i]?.g;

        if (cook && need.sprite.parent !== cook)
        {
            cook.add(need.sprite);
            need.sprite.position.set(0, 1.95, 0);
        }

        show(need, waiting && !!cook, dt);
    });
}

export const pileFull: Need = { sprite: needSprite('fish', 'full'), t: 0, short: () => !pileHasRoom() };
pileFull.sprite.position.set(PAD.x, FY + 2.1, PAD.z);
scene.add(pileFull.sprite);

// The fishing pad's bubble, every frame: `fishing` while the player's standing on the pad, up in the world.
export function updPileFull(dt: number, fishing: boolean)
{
    show(pileFull, fishing, dt);
}
