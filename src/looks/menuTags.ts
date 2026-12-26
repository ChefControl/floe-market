import { Group } from 'three';
import { drawIcon } from '../icons';
import { quietly } from '../kit';
import { picture } from '../marketAds';
import { showing, standing } from '../models/places';
import { KITCHEN } from '../restaurant';
import { FY } from '../util';

const DISHES   = ['🍤', '🍙', '🦐', '🐙', '🦑', '🦀', '🍱', '🐡', '🍥', '🍢', '🍵', '🍶'];
const RAIL_Y   = FY + 2.75;
const TAG_GAP  = 0.42;
const TAG_DROP = 0.36;

// The first tag hangs in the middle, the next beside it, and so on outwards.
export const tags = quietly(() => DISHES.map(menuTag));
export const rail = quietly(tagRail);

function tagRail()
{
    const group = new Group();
    group.position.set(KITCHEN.x, 0, KITCHEN.z);
    group.add(standing('menuRail', [{ x: 0, y: RAIL_Y, z: 0 }]), ...tags);
    group.visible = false;

    return group;
}

function menuTag(dish: string, i: number)
{
    const { m: face } = picture({ width: 0.29, height: 0.57, px: 128, draw: (context, width, height) => drawTag(context, { width, height, dish }) });
    const tag         = showing('menuTag', face);
    tag.position.set(tagX(i), RAIL_Y - TAG_DROP, 0.02);
    tag.visible = false;

    return tag;
}

function tagX(i: number)
{
    const side = i % 2 ? 1 : -1;

    return side * (0.5 + Math.floor(i / 2)) * TAG_GAP;
}

function drawTag(context: CanvasRenderingContext2D, { width, height, dish }: { width: number; height: number; dish: string })
{
    context.fillStyle = '#EAD3A6';
    context.fillRect(0, 0, width, height);
    drawIcon({ context, icon: dish, x: width / 2, y: height * 0.38, size: width * 0.76 });
    context.fillStyle = '#B83227';
    context.beginPath();
    context.arc(width / 2, height * 0.8, width * 0.14, 0, 2 * Math.PI);
    context.fill();
}
