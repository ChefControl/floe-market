import { BufferGeometry, Mesh, Vector3 } from 'three';
import { CLUB_WAY, TUNNEL_D, TUNNEL_W, TUNNELS } from './cellarPlan';
import { ARENA, CARDS, CRAFT, DEN, DOORS, GROW, KITCHEN, LANDING, LIFT_ROOM, LOANS, LOO, OFFICE_ROOM, PREP, RESTO, VIP, WING } from './layout';
import { CHIP_STEP_COUNT, CY, DIRT_STEP_COUNT, DIRT_STEP_COUNT_2, DIRT_STEP_COUNT_3, DIRT_STEP_COUNT_4, WOOD_DARK, boards, box, cellar, denBoards, earth, flags, floor, later, looTiles, parquet, parts, tiling, type Rect } from './cellarFloor';
import { FRAME_H, TALL, WALL, bars, denWall, lantern, line, officeWall, planks, reach, stands, stoneWall, tallWall, wall } from './cellarWalls';

later(() =>
{
    // the ground under it all, so nothing shows the void past a floor's edge
    box({ parent: cellar, color: 0x2A201A, x: (LOANS.x0 + LIFT_ROOM.x1) / 2, y: CY - 0.3, z: (ARENA.z0 + DEN.z1) / 2, sx: LIFT_ROOM.x1 - LOANS.x0 + 4, sy: 0.5, sz: DEN.z1 - ARENA.z0 + 4, cast: false });

    floor({ radius: ARENA, tex: earth() });
    floor({ radius: LANDING, tex: flags() });
    floor({ radius: OFFICE_ROOM, tex: parquet() });
    floor({ radius: KITCHEN, tex: boards() });
    floor({ radius: PREP, tex: flags() });
    tallWall(ARENA, 'n');
    tallWall(ARENA, 'w');
    wall({ radius: ARENA, side: 's' });
    officeWall();
    wall({ radius: OFFICE_ROOM, side: 'w', off: 0.3 });
    applyWall3();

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

        function applyWall2()
        {
            wall({ radius: KITCHEN, side: 's', off: 0.3 });
            // the cookware shop, through the hearth room's south wall
            floor({ radius: CRAFT, tex: boards() });
            wall({ radius: CRAFT, side: 'w', off: 0.3 });
            wall({ radius: CRAFT, side: 'e', off: 0.3 });
            wall({ radius: CRAFT, side: 's', off: 0.3 });
            wall({ radius: PREP, side: 'e', off: 0.3 });
            wall({ radius: PREP, side: 's' });
            // the lift room behind the prep hall's east wall, where nobody goes: just the dumbwaiters
            floor({ radius: LIFT_ROOM, tex: flags() });
            wall({ radius: LIFT_ROOM, side: 'n', off: 0.3 });
            wall({ radius: LIFT_ROOM, side: 'e' });
            wall({ radius: LIFT_ROOM, side: 's', off: 0.3 });

            applyApplyWall();

            function applyApplyWall()
            {
                stoneWall();
                wall({ radius: PREP, side: 'n', off: 0.3, parent: parts.grow });

                { // the gate, swung open into the grow room
                    const time = DOORS.find(distance2 => distance2.b === 'grow')!;
                    bars({ object: parts.grow, x: (time.x0 + time.x1) / 2, z: PREP.z0 - 0.4, width: time.x1 - time.x0 + 0.1, height: 1.75, open: Math.PI / 2 - 0.15 });
                }

                applyWall();

                function applyWall()
                {
                    floor({ radius: GROW, tex: earth(), pad: 0.3, parent: parts.grow });
                    tallWall(GROW, 'n', parts.grow);
                    wall({ radius: GROW, side: 'e', off: 0.1, parent: parts.grow });

                    stands(RESTO, 'n', RESTO.z0 - line(ARENA, 's', 0.1));
                    // (each floor out to the middle of the walls it shares and to the outer walls' faces, so they meet without overlapping)
                    floor({ radius: { x0: RESTO.x0 + 0.2, x1: RESTO.x1, z0: ARENA.z1 + 0.6, z1: RESTO.z1 }, tex: boards() });
                    floor({ radius: { x0: WING.x0, x1: WING.x1 - 0.2, z0: WING.z0, z1: WING.z1 - 0.2 }, tex: boards() });
                    floor({ radius: { x0: LOO.x0 + 0.2, x1: LOO.x1, z0: LOO.z0, z1: LOO.z1 - 0.2 }, tex: looTiles() });
                    wall({ radius: RESTO, side: 'w' });
                    wall({ radius: RESTO, side: 's', off: 0.3 });
                    wall({ radius: LOO, side: 'w' });
                    wall({ radius: LOO, side: 's' });
                    wall({ radius: WING, side: 'w', off: 0.3 });
                    wall({ radius: WING, side: 'e' });
                    wall({ radius: WING, side: 's' });

                    floor({ radius: { x0: DEN.x1 + 0.3, x1: LOO.x0 - 0.1, z0: CLUB_WAY.z0 - 0.1, z1: CLUB_WAY.z1 + 0.1 }, tex: denBoards(), pad: 0, parent: parts.den });

                    for (const z of [CLUB_WAY.z0 - 0.1, CLUB_WAY.z1 + 0.1])
                    {
                        planks({ parent: parts.den, along: true, at: z, a0: CLUB_WAY.x0 + 0.1, a1: CLUB_WAY.x1 - 0.1 });
                    }

                    floor({ radius: DEN, tex: denBoards(), pad: 0.3, parent: parts.den });

                    for (const side of ['n', 'w', 'e', 's'] as const)
                    {
                        denWall(DEN, side);
                    }
                }

                // Harry's office, through the club's west wall (the club's wall between them)
                floor({ radius: LOANS, tex: parquet(), pad: 0.3, parent: parts.den });

                for (const side of ['n', 'w', 's'] as const)
                {
                    denWall(LOANS, side);
                }
            }
        }

        // Tommy's card room, through the club's west wall south of the office (the club's wall and the office's between)
        floor({ radius: CARDS, tex: denBoards(), pad: 0.3, parent: parts.den });

        for (const side of ['w', 's'] as const)
        {
            denWall(CARDS, side);
        }
    }

    // Eddie's room, through the club's south wall (the club's wall between them)
    floor({ radius: VIP, tex: parquet(), pad: 0.3, parent: parts.den });

    applyArena();

    function applyArena()
    {
        for (const side of ['w', 'e', 's'] as const)
        {
            denWall(VIP, side);
        }

        // ceiling beams over the arena's back
        for (let x = ARENA.x0 + 1; x <= ARENA.x1; x += 2.2)
        {
            box({ parent: cellar, color: WOOD_DARK, x, y: CY + 6.3, z: ARENA.z0 + 0.7, sx: 0.25, sy: 0.3, sz: 2.4, cast: false });
        }

        for (const time2 of TUNNELS)
        {
            const west = time2.side === 'w';
            const edge = west ? ARENA.x0 : ARENA.z0;

            const put = ({ object, y, first2, so, sy, sa, color: color2, cast = false }: { object: number; y: number; first2: number; so: number; sy: number; sa: number; color: number; cast?: boolean }) =>
                west ? box({ parent: cellar, color: color2, x: edge - object, y: CY + y, z: first2, sx: so, sy, sz: sa, cast }) : box({ parent: cellar, color: color2, x: first2, y: CY + y, z: edge - object, sx: sa, sy, sz: so, cast });
            const distance2 = TUNNEL_D;
            const winner    = TUNNEL_W;
            put({ object: distance2 / 2, y: 0.01, first2: time2.at, so: distance2, sy: 0.02, sa: winner + 0.4, color: 0x2A1A12 });

            for (const scale2 of [-1, 1])
            {
                put({ object: distance2 / 2 + 0.1, y: 1.3, first2: time2.at + scale2 * (winner / 2 + 0.15), so: distance2, sy: 2.6, sa: 0.3, color: 0x2A201A });
            }

            put({ object: distance2 + 0.1, y: 1.3, first2: time2.at, so: 0.2, sy: 2.6, sa: winner + 0.6, color: 0x2A201A });
            put({ object: distance2 / 2 + 0.15, y: 2.7, first2: time2.at, so: distance2 + 0.1, sy: 0.2, sa: winner + 0.6, color: 0x2A201A });
            put({ object: 0.7, y: (FRAME_H + TALL - 0.2) / 2, first2: time2.at, so: 1.2, sy: TALL - 0.2 - FRAME_H, sa: winner + 0.1, color: 0x2A201A });

            for (const scale3 of [-1, 1])
            {
                put({ object: 0.05, y: FRAME_H / 2, first2: time2.at + scale3 * (winner / 2 + 0.05), so: 0.16, sy: FRAME_H, sa: 0.16, color: WOOD_DARK, cast: true });
            }

            put({ object: 0.05, y: FRAME_H, first2: time2.at, so: 0.2, sy: 0.2, sa: winner + 0.4, color: WOOD_DARK, cast: true });
            west ? lantern({ parent: cellar, x: edge + 0.2, y: CY + 2.75, z: time2.at, red: true }) : lantern({ parent: cellar, x: time2.at, y: CY + 2.75, z: edge + 0.2, red: true });
        }
    }
});
export const GROUND = { cut: WALL + 0.06, bank: TALL - 0.02 };

export const dirt = tiling(256, 256, (context, width2, height) =>
{
    context.fillStyle = '#3B332C';
    context.fillRect(0, 0, width2, height);

    const hash = (i: number) =>
    {
        const x = Math.sin(i * 37.719) * 43758.5453;

        return x - Math.floor(x);
    };

    // A shape drawn wrapped round the tile's edges, so it tiles without a seam.
    const wrapped = (draw: (dx: number, dy: number) => void) =>
    {
        for (const dx of [-width2, 0, width2])
        {
            for (const dy of [-height, 0, height])
            {
                draw(dx, dy);
            }
        }
    };

    drawHash2();

    function drawHash2()
    {
        for (let i = 0; i < DIRT_STEP_COUNT; i++)
        {
            context.fillStyle = i % 3 ? 'rgba(18,13,10,.22)' : 'rgba(120,104,88,.12)';
            const x      = hash(i) * width2;
            const y      = hash(i + 300) * height;
            const radius = 6 + hash(i + 600) * 18;
            wrapped((dx, dy) =>
            {
                context.beginPath();
                context.ellipse(x + dx, y + dy, radius, radius * 0.6, hash(i + 700) * Math.PI, 0, Math.PI * 2);
                context.fill();
            });
        }

        // cracks: short jagged dark lines
        context.strokeStyle = 'rgba(12,9,7,.55)';
        context.lineWidth = 1.6;

        for (let i = 0; i < DIRT_STEP_COUNT_2; i++)
        {
            const x = hash(i + 2000) * width2;
            const y = hash(i + 2100) * height;
            wrapped((dx, dy) =>
            {
                context.beginPath();
                context.moveTo(x + dx, y + dy);

                for (let index2 = 0; index2 < DIRT_STEP_COUNT_3; index2++)
                {
                    context.lineTo(x + dx + (hash(i * 7 + index2 + 2200) - 0.5) * 34 * (index2 + 1) / 2, y + dy + (hash(i * 7 + index2 + 2300) - 0.3) * 26 * (index2 + 1) / 2);
                }

                context.stroke();
            });
        }
    }

    // chips of stone: angular, lit on top, each with its shadow
    for (let i = 0; i < DIRT_STEP_COUNT_4; i++)
    {
        const x       = hash(i + 900) * width2;
        const y       = hash(i + 1200) * height;
        const radius2 = 3 + hash(i + 1500) * 7;
        const angle   = hash(i + 1600) * Math.PI;

        const chip = (ox: number, oy: number) =>
        {
            context.beginPath();

            for (let index2 = 0; index2 < CHIP_STEP_COUNT; index2++)
            {
                const angle2 = angle + (index2 / 5) * Math.PI * 2;
                const rr2    = radius2 * (0.7 + hash(i * 5 + index2 + 1700) * 0.5);
                context.lineTo(ox + Math.cos(angle2) * rr2, oy + Math.sin(angle2) * rr2 * 0.7);
            }

            context.closePath();
            context.fill();
        };

        context.fillStyle = 'rgba(10,7,5,.5)';
        wrapped((dx, dy) => chip(x + dx + 1.5, y + dy + 2.5));
        context.fillStyle = ['#5E564D', '#69604F', '#544C44'][i % 3];
        wrapped((dx, dy) => chip(x + dx, y + dy));
    }
});
const SKY = new Vector3(0.3, 1, 0.5).normalize();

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
        const factor = 0.35 + 0.65 * Math.max(0, vector2.dot(SKY));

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
export const ground = {} as Record<'open' | 'nearDen' | 'nearDenShut' | 'hidden' | 'denHidden' | 'rocks' | 'kerb' | 'growKerb' | 'denKerb' | 'shutKerb', Mesh>;
