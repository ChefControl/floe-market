import { BufferGeometry, Mesh, Vector3 } from 'three';
import { CLUB_WAY } from './ecs/cellarPlan';
import { ARENA, CARDS, CRAFT, DEN, GROW, KITCHEN, LANDING, LIFT_ROOM, LOANS, LOO, OFFICE_ROOM, PREP, RESTO, VIP, WING } from './layout';
import { CY, add, box, cellar, floor, later, parts, type Rect } from './cellarFloor';
import { TALL, WALL, denWall, line, reach, stands, stoneWall, tallWall, wall } from './cellarWalls';
import { lightNeon } from './cellarWalls/club';
import { raiseFrames } from './cellarWalls/frames';
import { openGate } from './cellarWalls/gate';
import { lowWall, raiseLowWalls } from './cellarWalls/low';
import { officeWall } from './cellarWalls/office';
import { digTunnels } from './cellarWalls/tunnels';
import { beamSpots } from './cellarWalls/timber';
import { castNone, standing } from './models/places';

later(() =>
{
    // the ground under it all, so nothing shows the void past a floor's edge
    box({ parent: cellar, color: 0x2A201A, x: (LOANS.x0 + LIFT_ROOM.x1) / 2, y: CY - 0.3, z: (ARENA.z0 + DEN.z1) / 2, sx: LIFT_ROOM.x1 - LOANS.x0 + 4, sy: 0.5, sz: DEN.z1 - ARENA.z0 + 4, cast: false });

    floor({ radius: ARENA, tex: 'earth' });
    floor({ radius: LANDING, tex: 'flags' });
    floor({ radius: OFFICE_ROOM, tex: 'parquet' });
    floor({ radius: KITCHEN, tex: 'boards' });
    floor({ radius: PREP, tex: 'flags' });
    tallWall(ARENA, 'n');
    tallWall(ARENA, 'w');
    wall({ radius: ARENA, side: 's' });
    officeWall();
    wall({ radius: OFFICE_ROOM, side: 'w', off: 0.3 });
    applyWall3();

    // Eddie's room, through the club's south wall (the club's wall between them)
    floor({ radius: VIP, tex: 'parquet', pad: 0.3, parent: parts.den });

    applyArena();
    raiseFrames();
    raiseLowWalls();
    lightNeon();

    function applyWall3()
    {
        wall({ radius: OFFICE_ROOM, side: 'e', off: 0.3 });
        wall({ radius: LANDING, side: 'n', off: 0.3 });
        wall({ radius: LANDING, side: 'w', off: 0.3 });
        wall({ radius: LANDING, side: 'e', off: 0.3 });
        wall({ radius: KITCHEN, side: 'n', off: 0.3 });
        wall({ radius: KITCHEN, side: 'w', off: 0.3 });
        wall({ radius: KITCHEN, side: 'e', off: 0.3 });
        applyWall2();

        // Tommy's card room, through the club's west wall south of the office (the club's wall and the office's between)
        floor({ radius: CARDS, tex: 'denBoards', pad: 0.3, parent: parts.den });

        for (const side of ['w', 's'] as const)
        {
            denWall(CARDS, side);
        }

        function applyWall2()
        {
            wall({ radius: KITCHEN, side: 's', off: 0.3 });
            // the cookware shop, through the hearth room's south wall
            floor({ radius: CRAFT, tex: 'boards' });
            wall({ radius: CRAFT, side: 'w', off: 0.3 });
            wall({ radius: CRAFT, side: 'e', off: 0.3 });
            wall({ radius: CRAFT, side: 's', off: 0.3 });
            wall({ radius: PREP, side: 'e', off: 0.3 });
            wall({ radius: PREP, side: 's' });
            // the lift room behind the prep hall's east wall, where nobody goes: just the dumbwaiters
            floor({ radius: LIFT_ROOM, tex: 'flags' });
            wall({ radius: LIFT_ROOM, side: 'n', off: 0.3 });
            wall({ radius: LIFT_ROOM, side: 'e' });
            wall({ radius: LIFT_ROOM, side: 's', off: 0.3 });

            buildGate();

            function buildGate()
            {
                stoneWall();
                wall({ radius: PREP, side: 'n', off: 0.3, parent: parts.grow });

                openGate();
                applyWall();

                // Harry's office, through the club's west wall (the club's wall between them)
                floor({ radius: LOANS, tex: 'parquet', pad: 0.3, parent: parts.den });

                for (const side of ['n', 'w', 's'] as const)
                {
                    denWall(LOANS, side);
                }

                function applyWall()
                {
                    floor({ radius: GROW, tex: 'earth', pad: 0.3, parent: parts.grow });
                    tallWall(GROW, 'n', parts.grow);
                    wall({ radius: GROW, side: 'e', off: 0.1, parent: parts.grow });

                    stands(RESTO, 'n', RESTO.z0 - line(ARENA, 's', 0.1));
                    // (each floor out to the middle of the walls it shares and to the outer walls' faces, so they meet without overlapping)
                    floor({ radius: { x0: RESTO.x0 + 0.2, x1: RESTO.x1, z0: ARENA.z1 + 0.6, z1: RESTO.z1 }, tex: 'boards' });
                    floor({ radius: { x0: WING.x0, x1: WING.x1 - 0.2, z0: WING.z0, z1: WING.z1 - 0.2 }, tex: 'boards' });
                    floor({ radius: { x0: LOO.x0 + 0.2, x1: LOO.x1, z0: LOO.z0, z1: LOO.z1 - 0.2 }, tex: 'looTiles' });
                    wall({ radius: RESTO, side: 'w' });
                    wall({ radius: RESTO, side: 's', off: 0.3 });
                    wall({ radius: LOO, side: 'w' });
                    wall({ radius: LOO, side: 's' });
                    wall({ radius: WING, side: 'w', off: 0.3 });
                    wall({ radius: WING, side: 'e' });
                    wall({ radius: WING, side: 's' });

                    floor({ radius: { x0: DEN.x1 + 0.3, x1: LOO.x0 - 0.1, z0: CLUB_WAY.z0 - 0.1, z1: CLUB_WAY.z1 + 0.1 }, tex: 'denBoards', pad: 0, parent: parts.den });

                    for (const z of [CLUB_WAY.z0 - 0.1, CLUB_WAY.z1 + 0.1])
                    {
                        lowWall({ parent: parts.den, alongX: true, at: z, from: CLUB_WAY.x0 + 0.1, to: CLUB_WAY.x1 - 0.1 });
                    }

                    floor({ radius: DEN, tex: 'denBoards', pad: 0.3, parent: parts.den });

                    for (const side of ['n', 'w', 'e', 's'] as const)
                    {
                        denWall(DEN, side);
                    }
                }
            }
        }
    }

    function applyArena()
    {
        for (const side of ['w', 'e', 's'] as const)
        {
            denWall(VIP, side);
        }

        add(cellar, castNone(standing('ceilingBeam', beamSpots())));

        digTunnels();
    }
});
export const GROUND = { cut: WALL + 0.06, bank: TALL - 0.02 };

const SKY = new Vector3(0.3, 1, 0.5).normalize();

export const skyLight = (normal: Vector3) => 0.35 + 0.65 * Math.max(0, normal.dot(SKY));

export function bake(geometry2: BufferGeometry)
{
    const point   = geometry2.attributes.position;
    const color2  = geometry2.attributes.color;
    const vector  = new Vector3();
    const second  = new Vector3();
    const vector2 = new Vector3();

    for (let i = 0; i < point.count; i += 3)
    {
        vector.fromBufferAttribute(point, i + 1).sub(vector2.fromBufferAttribute(point, i));
        second.fromBufferAttribute(point, i + 2).sub(vector2);
        vector2.crossVectors(vector, second).normalize();
        const factor = skyLight(vector2);

        for (let j = i; j < i + 3; j++)
        {
            color2.setXYZ(j, color2.getX(j) * factor, color2.getY(j) * factor, color2.getZ(j) * factor);
        }
    }
}

export type Box = { x0: number; x1: number; z0: number; z1: number };

export const dug = (radius: Rect): Box =>
{
    const partial = reach.get(radius) ?? {};

    return { x0: radius.x0 - (partial.w ?? 0.3), x1: radius.x1 + (partial.e ?? 0.3), z0: radius.z0 - (partial.n ?? 0.3), z1: radius.z1 + (partial.s ?? 0.3) };
};

export const within = (second: Box, x: number, z: number) => x > second.x0 && x < second.x1 && z > second.z0 && z < second.z1;
export const ground = {} as Record<'open' | 'nearDen' | 'nearDenShut' | 'hidden' | 'denHidden' | 'rocks' | 'denRocks' | 'denRocksShut' | 'kerb' | 'growKerb' | 'growGlow' | 'growRocks' | 'denKerb' | 'shutKerb', Mesh>;
