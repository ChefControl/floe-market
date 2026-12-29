import type { RikishiModel } from '../rikishi';
import type { Beast } from './beast';
import { boneAt } from './bones';
import { clamp01, crouchOf } from './numbers';

const RIGHT_CLAW = 1.15;
const HUGE_CLAW  = 2.2;
const SNAPS      = 0.92;

// In a squat his side legs fold up, so their tips stay on the clay.
const ROOT_SINKS = 0.35;
const TIP_LIFTS  = 1.1;

const SIDE_LEGS = [
    { name: 'FrontLeft', side: -1, z: 0.06, phase: 0 },
    { name: 'BackLeft', side: -1, z: -0.16, phase: 1.3 },
    { name: 'FrontRight', side: 1, z: 0.06, phase: 0.6 },
    { name: 'BackRight', side: 1, z: -0.16, phase: 1.9 },
];

export function crab(body: RikishiModel): Beast
{
    const { neck, spine, hips, bellyAt, arms, item } = body;
    const [right, left]                              = arms;
    const jaws                                       = [jawOn(right.el, RIGHT_CLAW), jawOn(left.el, HUGE_CLAW)];
    const mouth                                      = [-1, 1].map(side => boneAt(neck, [side * 0.035, 0.03, 0.235]));

    const legs = SIDE_LEGS.map(({ name, side, z, phase }) =>
    {
        const root = boneAt(hips, [side * 0.35 * item, 0.03, z * item]);
        const tip  = boneAt(root, [side * 0.26, 0.104, 0]);

        return { name, side, phase, root, tip };
    });

    return {
        hung: {
            chest:      spine, belly:      bellyAt, head:       neck, mouthLeft:  mouth[0], mouthRight: mouth[1],
            clawRight:  right.el, clawLeft:   left.el, jawRight:   jaws[0], jawLeft:    jaws[1],
            ...Object.fromEntries(legs.flatMap(({ name, root, tip }) => [[`leg${name}`, root], [`tip${name}`, tip]])),
        },
        anim(time, _, pose)
        {
            const low = crouchOf(hips.position.y);

            for (const { side, phase, root, tip } of legs)
            {
                root.rotation.z = side * (0.08 * Math.sin(time * 7 + phase) - low * ROOT_SINKS);
                tip.rotation.z = side * (low * TIP_LIFTS - 0.1 * Math.sin(time * 7 + phase + 1));
            }

            jaws.forEach((jaw, i) =>
            {
                const bend   = i ? pose.a1e : pose.a0e;
                const isShut = Math.sin(time * 3.3 + i * 2) > SNAPS;
                jaw.rotation.x = 0.05 + (isShut ? 0 : 0.08 + 0.55 * clamp01(bend / 1.4));
            });

            mouth.forEach((half, i) =>
            {
                half.rotation.x = Math.sin(time * 9 + i * Math.PI) * 0.25;
            });
        },
    };
}

const jawOn = (elbow: RikishiModel['neck'], size: number) => boneAt(elbow, [0, -0.22 - 0.08 * size, 0.01 - 0.025 * size]);
