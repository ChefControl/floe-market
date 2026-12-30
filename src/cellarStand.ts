import { BACK_STAND as BACK, WEST_STAND as WEST } from './ecs/cellarFurniture';
import { Group, type Vector3 } from 'three';
import { quietly } from './kit';
import { type CellarRoom, DOORS } from './layout';
import { CY, RING, add, cellar, compute, later } from './cellarFloor';
import { ringCordon } from './cellarRing/cordon';
import { refundSign } from './cellarStand/refundSign';
import { raiseRichBox } from './cellarStand/richBox';
import { ringLamp } from './cellarStand/ringLamp';
import { hangRoomSigns } from './cellarStand/roomSigns';
import { raiseStands } from './cellarStand/steps';
import { lightArena } from './cellarWalls/lanterns';

export const door = (to: CellarRoom) => DOORS.find(time => time.b === to)!;
later(() =>
{
    hangRoomSigns();
    lightArena();
});

export const PIT_STEPS = [{ out: 0.28, top: 0.42 }, { out: 0.74, top: 0.22 }];
later(() => quietly(() =>
{
    const group = add(cellar, new Group());
    group.position.copy(RING);
    group.add(ringCordon(), ringLamp(), refundSign());
}));
export interface Place { pos: Vector3; h: number; part: 'base' | 'bleachers' | 'tier' | 'vip' }
export const places: Place[] = [];
// A stand's tiers: three when it's all built, the highest at the back wall, stepping down towards the ring.
const TIERS = 3;

function stand({ part, along, a0, a1, wall, out, from, tiers, gap }: { part: Place['part']; along: 'x' | 'z'; a0: number; a1: number; wall: number; out: number; from: number; tiers: number; gap: number })
{
    const chooseFace = () =>
    {
        if (along === 'x')
        {
            if (out > 0)
            {
                return 0;
            }

            return Math.PI;
        }

        if (out > 0)
        {
            return Math.PI / 2;
        }

        return -Math.PI / 2;
    };

    const face = chooseFace();

    for (let i = from; i < from + tiers; i++)
    {
        const height   = 0.3 + (TIERS - 1 - i) * 0.42;
        const at       = wall + out * (0.45 + i * 0.85);
        const len      = Math.abs(a1 - a0);
        const mid      = (a0 + a1) / 2;
        const [cx, cz] = along === 'x' ? [mid, at] : [at, mid];

        for (let index3 = -len / 2 + 0.4; index3 < len / 2 - 0.2; index3 += gap)
        {
            const [px, pz] = along === 'x' ? [cx + index3, cz] : [cx, cz + index3];
            places.push({ pos: compute(px, CY + height, pz), h: face, part });
        }
    }
}

stand({ part: 'base', along: 'x', a0: BACK.a0, a1: BACK.a1, wall: BACK.wall, out: 1, from: 0, tiers: 2, gap: 0.62 });
stand({ part: 'bleachers', along: 'z', a0: WEST.a0, a1: WEST.a1, wall: WEST.wall, out: 1, from: 0, tiers: 2, gap: 0.62 });
stand({ part: 'tier', along: 'x', a0: BACK.a0, a1: BACK.a1, wall: BACK.wall, out: 1, from: 2, tiers: 1, gap: 0.62 });
stand({ part: 'tier', along: 'z', a0: WEST.a0, a1: WEST.a1, wall: WEST.wall, out: 1, from: 2, tiers: 1, gap: 0.62 });
later(() =>
{
    raiseStands();
    raiseRichBox();
});
