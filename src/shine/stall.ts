// The front stall's two lanterns, which shine by day too. What they throw on the ground is in shine/stallLight.ts.
import type { Group, Object3D } from 'three';
import { FRONT_STALL } from '../ecs/marketPlan';
import { apart, dice } from '../kit';
import { placed } from '../models/places';
import { copyOf, isMissing, meshesOf, partOf } from '../models';
import { halo, lightOn, noShine, shineByDayToo } from '../shine';
import { FY, V } from '../util';

const SHINE_LUCK = 0x5419B;

const MARKS = ['lampLeft', 'lampRight'];

// Small enough that they end before the figures on the price board.
const HALO_BY_DAY  = { reach: 0.46, power: 0.32, cover: 0.6, follows: 'always' } as const;
const HALO_AT_DUSK = { reach: 0.5, power: 0.55, cover: 0.7 };

// On the counter's front and the posts, from a step before it.
const FRONT  = V(0, -0.9, 0.8);
const REACH  = V(1.7, 1.15, 1.7);
const BY_DAY = { reach: REACH, power: 0.7, cover: 0.85, follows: 'always' } as const;
const DUSK   = { reach: REACH, power: 0.6, cover: 0.85 };

export function lightStall(board: Group)
{
    if (isMissing('priceBoard'))
    {
        return;
    }

    board.updateMatrixWorld(true);
    board.attach(apart(() => shineOf(board), dice(SHINE_LUCK)));
}

function shineOf(board: Group)
{
    const shine  = noShine();
    const model  = placed(copyOf('priceBoard'), board.position);
    const things = [...finishedIn(model, 'Wood'), ...meshesOf(counter())];
    model.updateMatrixWorld(true);

    for (const mark of MARKS)
    {
        const at    = partOf(model, mark).getWorldPosition(V(0, 0, 0));
        const front = at.clone().add(FRONT);
        halo(shine, { at, ...HALO_BY_DAY });
        halo(shine, { at, ...HALO_AT_DUSK });
        lightOn(shine, things, { at: front, ...BY_DAY });
        lightOn(shine, things, { at: front, ...DUSK });
    }

    return shineByDayToo(shine);
}

function counter()
{
    const model = placed(copyOf('marketStall'), { ...FRONT_STALL, y: FY });
    model.updateMatrixWorld(true);

    return model;
}

const finishedIn = (model: Object3D, finish: string) => meshesOf(model).filter(({ material }) => material.name === finish);
