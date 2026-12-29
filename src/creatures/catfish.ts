import { Vector3 } from 'three';
import { slimeFx } from '../fx';
import type { RikishiModel } from '../rikishi';
import { type Beast, trunkOf } from './beast';
import { boneAt, chainOf, numbered, swing } from './bones';
import { crouchOf, hash } from './numbers';

const HALF       = 0.5;
const TAIL_LIFTS = 0.2;
const SIDES      = [-1, 1];
const dripsFrom  = new Vector3();

export function catfish(body: RikishiModel): Beast
{
    const whiskers = SIDES.map(side => whiskerOn(body, side));
    const barbels  = SIDES.map(side => barbelOn(body, side));
    const tail     = chainOf({ from: boneAt(body.hips, [0, -0.05, -0.34 * body.item], [0.55, 0, 0]), count: 3, length: 0.17, x: 0.18 });
    let nextDrip   = 0;

    return {
        hung: {
            ...trunkOf(body), ...numbered('tail', tail), ...numbered('whiskerLeft', whiskers[0]), ...numbered('whiskerRight', whiskers[1]),
            ...numbered('barbelLeft', barbels[0]), ...numbered('barbelRight', barbels[1]),
        },
        anim(time, dt)
        {
            const lift = TAIL_LIFTS * crouchOf(body.hips.position.y);

            SIDES.forEach((side, i) =>
            {
                whiskers[i].forEach((joint, index) => swing(joint, 0.12 * Math.sin(time * 2 + index * 0.7 + side), side * 0.06 * Math.sin(time * 1.6 + index + side)));
                barbels[i].forEach((joint, index) => swing(joint, 0.05 * Math.sin(time * 2 + index * 0.7 + side + 2), 0));
            });

            tail.forEach((joint, index) => swing(joint, lift, 0.22 * Math.sin(time * 2.4 - index * 0.8) * (1 + body.agitate)));

            nextDrip -= dt;

            if (nextDrip < 0 && body.visible)
            {
                nextDrip = 0.35 + hash(time) * 0.6;
                drip(body, time);
            }
        },
    };
}

// Long ones from the corners of his mouth, out in front of his chest.
function whiskerOn({ neck }: RikishiModel, side: number)
{
    const from = boneAt(neck, [side * 0.24, 0.055, 0.21], [0, side * -0.1, side * 1.5]);

    return chainOf({ from, count: 6, length: 0.095, x: -0.12, z: side * -0.1 });
}

function barbelOn({ neck }: RikishiModel, side: number)
{
    const from = boneAt(neck, [side * 0.07, 0.03, 0.325], [-1.15, 0, side * 0.3]);

    return chainOf({ from, count: 3, length: 0.06, x: 0, z: side * 0.04 });
}

function drip({ arms, bellyAt }: RikishiModel, time: number)
{
    const arm  = arms[hash(time * 7) > HALF ? 0 : 1];
    const from = hash(time * 3) > HALF ? arm.hand : bellyAt;
    slimeFx(from.getWorldPosition(dripsFrom));
}
