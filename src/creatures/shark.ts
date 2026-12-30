import type { RikishiModel } from '../rikishi';
import { type Beast, trunkOf } from './beast';
import { boneAt } from './bones';

export function shark(body: RikishiModel): Beast
{
    const tail = boneAt(body.hips, [0, -0.03, -0.34 * body.item], [-0.25, 0, 0]);

    return {
        hung: { ...trunkOf(body), tail },
        anim(time)
        {
            tail.rotation.y = 0.3 * Math.sin(time * 2.2) * (1 + body.agitate);
        },
    };
}
