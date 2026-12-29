import type { Vector3 } from 'three';
import { CY, RING } from './cellar';
import { bulbsAt } from './bulbString';
import { TUNNELS } from './ecs/cellarPlan';
import type { Spot } from './models/places';
import { buildFineFloor, buildRawWalkway, buildRing } from './cellarRing';
import { banners, FINE, PLAIN, scroll } from './cellarStreet/banners';
import { arenaBoard } from './cellarStreet/board';
import { clutter } from './cellarStreet/clutter';
import { cushions, navyCushion, purpleCushion } from './cellarStreet/cushions';
import { tinPatches } from './cellarStreet/tin';
import { cladding } from './cellarWalls/timber';
import { ARENA } from './layout';
import { LANTERNS, add, compute, glow, look, sag, tracks, wire } from './cellarMaterials';

const NX     = (ARENA.x0 + ARENA.x1) / 2;
const NZ     = ARENA.z0 - 0.1;
const ALWAYS = 99;

// What each level of the arena's upgrade puts up, and which level takes it down again.
export function buildStreet()
{
    onWalls({ from: 1, to: 3 }).add(tinPatches(), arenaBoard());
    hangBulbs();
    look({ track: tracks.street, from: 2, to: 3, x: RING.x - 4.5, y: CY, z: RING.z + 3.5 }).add(...clutter());

    buildRing();
    onWalls({ from: 3, to: 6 }).add(cladding('planks'));
    buildRawWalkway();
    onSeats({ from: 3, to: 7 }).add(...cushions(navyCushion));

    onWalls({ from: 4, to: 6, y: 3 }).add(banners(PLAIN));
    onWalls({ from: 6, to: ALWAYS, y: 3 }).add(banners(FINE));
    look({ track: tracks.street, from: 4, to: ALWAYS, x: TUNNELS.find(({ side }) => side === 'n')!.at, y: CY + 5.2, z: NZ }).add(scroll());

    buildFineFloor();
    onWalls({ from: 6, to: ALWAYS }).add(cladding('panels'));
    onSeats({ from: 7, to: ALWAYS }).add(...cushions(purpleCushion));
}

interface Levels { from: number; to: number; y?: number }

const onWalls = ({ from, to, y = 0 }: Levels) => look({ track: tracks.street, from, to, x: NX, y: CY + y, z: NZ });
const onSeats = ({ from, to }: Levels) => look({ track: tracks.street, from, to, x: ARENA.x0 + 2, y: CY + 1, z: ARENA.z0 + 2 });

// Bare bulbs on a wire from lantern to lantern.
function hangBulbs()
{
    const group2        = look({ track: tracks.street, from: 1, to: 99, x: NX, y: CY + 4.4, z: NZ });
    const offsetY       = CY + 4.45;
    const bulbs: Spot[] = [];

    const run = (side: 'n' | 'w', hooks: number[]) =>
    {
        const pt             = (first2: number, y: number) => side === 'n' ? compute(first2, y, ARENA.z0 + 0.06) : compute(ARENA.x0 + 0.06, y, first2);
        const pts: Vector3[] = [];

        for (let i = 0; i + 1 < hooks.length; i++)
        {
            const span = sag({ vector: pt(hooks[i], offsetY), second: pt(hooks[i + 1], offsetY), drop: 0.28, count: 8 });
            pts.push(...(i ? span.slice(1) : span));

            for (const factor of [2, 4, 6])
            {
                const { x, y, z } = span[factor];
                bulbs.push({ x, y, z, turn: side === 'n' ? 0 : Math.PI / 2 });
            }
        }

        wire({ object: group2, pts, radius: 0.01, color: 0x1A1614 });
    };

    run('n', [ARENA.x0 + 0.2, ...LANTERNS.n, ARENA.x1 - 0.2]);
    run('w', [ARENA.z0 + 0.2, ...LANTERNS.w, ARENA.z1 - 0.2]);
    add(group2, bulbsAt(bulbs, glow(0xFFF1C8, 0xFFC872)));
}
