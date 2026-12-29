import { Matrix4, Vector3 } from 'three';
import type { RikishiModel } from '../rikishi';
import { shoulderOf } from '../rikishi/weight';
import { ballAt, ballGrown } from './ball';
import type { Beast } from './beast';
import { boneAt } from './bones';

const BLOWS_UP = 7;
const GOES_OFF = 2.5;
const SHOULDER = 0.06;
// How far out his quills are when he's calm: their tips lie just inside the ball.
const CALM = 0.74;

export function puffer(body: RikishiModel): Beast
{
    const { spine, neck, hips, arms, item } = body;
    const ball                              = boneAt(spine, [0, 0, 0]);
    const quills                            = boneAt(spine, [0, 0, 0]);
    const head                              = boneAt(neck, [0, -0.06, 0.08]);
    const fins                              = arms.map(({ s: side }) => finOn(head, side));
    const tail                              = boneAt(hips, [0, -0.02, -0.33 * item], [-0.15, 0, 0]);

    function swell(breath: number)
    {
        const { puff, agitate } = body;
        const grown             = 1 + 0.012 * breath;
        const bristle           = CALM + (1 - CALM) * puff + 0.09 * agitate * (1 - puff);
        ball.position.set(0, ballAt('up', puff), ballAt('out', puff));
        ball.scale.set(ballGrown('wide', puff), ballGrown('tall', puff), ballGrown('deep', puff)).multiplyScalar(grown);
        quills.position.copy(ball.position);
        quills.scale.copy(ball.scale).multiplyScalar(bristle / CALM);
    }

    // The head goes out onto the front of the ball, and his arms to its sides.
    function makeRoom(breath: number)
    {
        const { puff } = body;
        neck.position.set(0, 0.74 - 0.12 * puff + 0.008 * breath, 0.03 + 0.07 * puff);
        neck.rotation.x += 0.12 * (1 - puff);
        head.scale.setScalar(1 + 0.4 * puff);

        for (const { s: side, sh } of arms)
        {
            sh.position.x = side * (shoulderOf(item) + SHOULDER + 0.26 * puff);
        }
    }

    return {
        hung: { ball, quills, head, finRight: fins[0], finLeft: fins[1], forearmRight: arms[0].el, forearmLeft: arms[1].el, tail },
        anim(time, dt)
        {
            const speed  = body.puffTo > body.puff ? BLOWS_UP : GOES_OFF;
            const breath = Math.sin(time * 1.7);
            body.puff += (body.puffTo - body.puff) * Math.min(1, dt * speed);
            swell(breath);
            makeRoom(breath);

            fins.forEach((fin, i) =>
            {
                fin.rotation.x = 0.35 * Math.sin(time * 11 + i * 1.3) + 0.1;
            });

            tail.rotation.y = 0.28 * Math.sin(time * 2.3) * (1 + body.agitate);
        },
    };
}

// It points out and back from his cheek, its face to the front.
function finOn(head: RikishiModel['neck'], side: number)
{
    const root  = boneAt(head, [side * 0.57, 0.04, -0.08]);
    const along = new Vector3(side * 0.85, 0.15, -0.5).normalize();
    const face  = new Vector3(0, 1, 0).cross(along).normalize();
    root.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(along.clone().cross(face), along, face));

    return boneAt(root, [0, 0, 0]);
}
