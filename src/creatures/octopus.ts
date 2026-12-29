import type { RikishiModel } from '../rikishi';
import { type Beast, trunkOf } from './beast';
import { boneAt, chainOf, numbered, swing } from './bones';
import { crouchOf } from './numbers';

const DEGREE = Math.PI / 180;

const ARM   = { count: 4, length: 0.1, x: -0.32 };
const SKIRT = { count: 5, length: 0.12, x: -0.25 };

const FIRST_OF_SKIRT = -0.3;
const LIFTED         = 0.8;

// Where the four under his belt hang, in degrees from his front.
const UNDER_THE_BELT = [-150, -100, 100, 150];

export function octopus(body: RikishiModel): Beast
{
    const arms  = body.arms.map(({ el }) => chainOf({ from: boneAt(el, [0, -0.2, 0.01]), ...ARM }));
    const skirt = UNDER_THE_BELT.map(degrees => underTheBelt(body, degrees * DEGREE));

    return {
        hung: {
            ...trunkOf(body), ...numbered('tentacleRight', arms[0]), ...numbered('tentacleLeft', arms[1]), ...numbered('skirtBackLeft', skirt[0]),
            ...numbered('skirtSideLeft', skirt[1]), ...numbered('skirtSideRight', skirt[2]), ...numbered('skirtBackRight', skirt[3]),
        },
        anim(time)
        {
            const lift  = LIFTED * crouchOf(body.hips.position.y);
            const speed = 2.6 * (1 + body.agitate * 1.5);
            const reach = 0.12 * (1 + body.agitate * 0.4);

            skirt.forEach((joints, i) => joints.forEach((joint, index) =>
            {
                const phase = i * 1.7;
                swing(joint, -lift - reach * Math.sin(time * speed + index * 0.9 + phase), 0.08 * Math.sin(time * 1.7 + index + phase));
            }));

            arms.forEach((joints, i) => joints.forEach((joint, index) =>
            {
                const side = i ? 1 : -1;
                swing(joint, -0.14 * Math.sin(time * 3.1 + index * 0.8 + i * 2), side * 0.12 * Math.sin(time * 2.2 + index));
            }));
        },
    };
}

function underTheBelt({ hips, item }: RikishiModel, angle: number)
{
    const from   = boneAt(hips, [Math.sin(angle) * 0.3 * item, -0.1, Math.cos(angle) * 0.28 * item], [0, angle, 0]);
    const joints = chainOf({ from, ...SKIRT });
    joints[0].x = joints[0].bone.rotation.x = FIRST_OF_SKIRT;

    return joints;
}
