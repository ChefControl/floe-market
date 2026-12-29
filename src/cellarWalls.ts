import { Group, type Object3D } from 'three';
import { LIFTS, TUNNEL_W, TUNNELS } from './ecs/cellarPlan';
import { ARENA, DEN, DOORS, LOANS, PREP } from './layout';
import { G, mesh } from './render';
import { CY, LANTERN_PAPER, LANTERN_RED, ON_THRESHOLD, add, cellar, parts, type Rect, type Side } from './cellarFloor';
import { GATE_X, shutGate } from './cellarWalls/gate';
import { type ClubWall, clubWall } from './cellarWalls/club';
import { lowWall } from './cellarWalls/low';
import { pileWall } from './cellarWalls/timber';

// Where along a room's side the doorways go through it, so its wall leaves them open.
function gaps(radius: Rect, side: Side): [number, number][]
{
    const on = (first2: number, second: number) => Math.abs(first2 - second) < ON_THRESHOLD;
    // (only along this room's own side: the arena's west wall is in line with the club's, south of it)
    const alongside = (time: (typeof DOORS)[number]) => side === 'n' || side === 's' ? time.x1 > radius.x0 && time.x0 < radius.x1 : time.z1 > radius.z0 && time.z0 < radius.z1;

    const collectMap = (): ConcatArray<[number, number]> =>
    {
        const result = [];

        for (const time of TUNNELS.filter(time => time.side === side))
        {
            result.push([time.at - TUNNEL_W / 2, time.at + TUNNEL_W / 2] as [number, number]);
        }

        return result;
    };

    const doors = DOORS.filter(time =>
    {
        const chooseFilter = () =>
        {
            if (side === 'n')
            {
                return on(time.z1, radius.z0);
            }

            if (side === 's')
            {
                return on(time.z0, radius.z1);
            }

            if (side === 'w')
            {
                return on(time.x1, radius.x0);
            }

            return on(time.x0, radius.x1);
        };

        return alongside(time) && chooseFilter();
    });

    return doors.map((time): [number, number] => (side === 'n' || side === 's' ? [time.x0 - 0.3, time.x1 + 0.3] : [time.z0 - 0.3, time.z1 + 0.3]))
    // (and the fans' tunnels, through the arena's back walls, and the lift room's trays, through the prep hall's east wall)
        .concat(radius === ARENA ? collectMap() : [])
        .concat(radius === PREP && side === 'e' ? Object.values(LIFTS).map(point => [point.z - 0.4, point.z + 0.4] as [number, number]) : []);
}

function spans(radius: Rect, side: Side): [number, number][]
{
    const along                   = side === 'n' || side === 's';
    let first2                    = (along ? radius.x0 : radius.z0) - 0.3;
    const out: [number, number][] = [];

    for (const [g0, g1] of gaps(radius, side).sort((x, y) => x[0] - y[0]))
    {
        if (g0 > first2)
        {
            out.push([first2, g0]);
        }

        first2 = g1;
    }

    const end = (along ? radius.x1 : radius.z1) + 0.3;

    if (end > first2)
    {
        out.push([first2, end]);
    }

    return out;
}

export const line = (radius: Rect, side: Side, off: number) =>
{
    if (side === 'n')
    {
        return radius.z0 - off;
    }

    if (side === 's')
    {
        return radius.z1 + off;
    }

    if (side === 'w')
    {
        return radius.x0 - off;
    }

    return radius.x1 + off;
};

export const WALL    = 1.1;
export const TALL    = 6.4;
const PILE_REACH     = 1.1;
export const FRAME_H = 2.0;
export const reach   = new Map<Rect, Partial<Record<Side, number>>>();

export const stands = (radius: Rect, side: Side, off: number) =>
{
    const partial = reach.get(radius) ?? reach.set(radius, {}).get(radius)!;
    partial[side] = Math.max(partial[side] ?? 0, off);
};

export function tallWall(radius: Rect, side: 'n' | 'w', parent: Object3D = cellar)
{
    stands(radius, side, PILE_REACH);
    const line = side === 'n' ? { alongX: true, at: radius.z0 } : { alongX: false, at: radius.x0 };
    add(parent, pileWall({ line, stretches: spans(radius, side), openings: gaps(radius, side) }));
}

export function stoneWall()
{
    const z = line(PREP, 'n', 0.3);
    stands(PREP, 'n', 0.3);
    shutGate(z);

    for (const scale3 of [-1, 1])
    {
        lantern({ parent: parts.hidden, x: GATE_X + scale3 * 1.35, y: CY + 2.3, z: z + 0.35, red: false });
    }
}

export function wall({ radius, side, off = 0.1, parent = cellar }: { radius: Rect; side: Side; off?: number; parent?: Object3D })
{
    stands(radius, side, off);
    const along = side === 'n' || side === 's';
    const at    = line(radius, side, off);

    for (const [a0, a1] of spans(radius, side))
    {
        lowWall({ parent, alongX: along, at, from: a0, to: a1 });
    }
}

export function denWall(radius: Rect, side: Side)
{
    const between = (radius === DEN && (side === 'w' || side === 's')) || (radius === LOANS && side === 's');
    const off     = side === 'n' || between ? 0.3 : 0.1;
    const at      = line(radius, side, off);
    stands(radius, side, off);

    for (const [from, to] of spans(radius, side))
    {
        clubWall({ alongX: side === 'n' || side === 's', at, from, to, kind: clubWallKind(radius, side), isLit: radius === DEN && side !== 'n', hasNeon: radius === DEN && side === 's' });
    }
}

function clubWallKind(radius: Rect, side: Side): ClubWall
{
    if (side === 'n' || (radius !== DEN && side === 'w'))
    {
        return 'tall';
    }

    return radius === DEN && side === 'w' ? 'panelled' : 'low';
}

// ---------- lanterns along the walls ----------
export function lantern({ parent, x, y, z, red }: { parent: Object3D; x: number; y: number; z: number; red: boolean })
{
    const group = add(parent, new Group());
    group.position.set(x, y, z);
    add(group, mesh({ geo: G.sphere, material: red ? LANTERN_RED : LANTERN_PAPER })).scale.set(0.24, 0.31, 0.24);

    for (const scale2 of [-1, 1])
    {
        add(group, mesh({ geo: G.cyl, material: 0x1B2430, x: 0, y: scale2 * 0.29, z: 0 })).scale.set(0.13, 0.05, 0.13);
    }

    add(group, mesh({ geo: G.rope, material: 0x1B2430, x: 0, y: 0.6, z: 0 })).scale.y = 0.6;
}
