// Where the player stands, for tests to read and to put them somewhere else: it moves them and the body that's drawn.
import { Vector3 } from 'three';
import type * as cellarModule from '../src/cellar';
import { keepClearBelow } from '../src/ecs/obstacles';
import type { placePlayer } from '../src/player';

interface Place { x: number; y: number; z: number }

export class Standing extends Vector3
{
    constructor(walker: Place, place: typeof placePlayer)
    {
        super();

        for (const axis of ['x', 'y', 'z'] as const)
        {
            Object.defineProperty(this, axis, {
                get: () => walker[axis],
                set: (value: number) =>
                {
                    place({ x: walker.x, y: walker.y, z: walker.z, [axis]: value });
                },
            });
        }
    }

    override clone(): this
    {
        return new Vector3(this.x, this.y, this.z) as this;
    }
}

type Machines = Record<'rice' | 'fish' | 'mush', number>;

// Pushes a spot out of whatever's in the player's way there, down in the cellar.
export function clearBelow(point: { x: number; z: number }, { cellar, layout, machines }: { cellar: typeof cellarModule; layout: typeof import('../src/layout'); machines?: Machines })
{
    const boxes = cellar.cellarBoxes({ machines, player: true }).map(([x, z, hx, hz]) => ({ x, z, hx, hz }));
    keepClearBelow(point, boxes, layout.walkable());
}
