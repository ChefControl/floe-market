// Getting about in the cellar: what stands in the way, what doesn't, and the ways between.
import { describe, expect, it } from 'vitest';
import { cellarBoxes, FLAP_REACH, isFlapOpen } from '../../src/ecs/cellarBoxes';
import { STALL_CAP } from '../../src/ecs/cellarNumbers';
import { RING } from '../../src/ecs/cellarFurniture';
import * as plan from '../../src/ecs/cellarPlan';
import { ARENA, DEN, DOORS, keepOnFloor, KITCHEN, LIFT_ROOM, PREP, ROOMS, walkable } from '../../src/ecs/floorPlan';
import { totalOf } from '../../src/ecs/goods';
import { keepClearBelow } from '../../src/ecs/obstacles';
import { cellarRoute } from '../cellarRoute';
import { RING_DONE } from '../saves';
import { inTheCellar, type Playing } from './playing';

interface Spot { x: number; z: number }

const { BAR, BAR_PAD, BAR_PLACES, BAR_SPOTS, cellarWay, COUNTER, COUNTER_PAD, FLAP, fromBar, inSquare, roomAt } = plan;

const NONE     = { rice: 1, fish: 1, mush: 0 };
const ALL_SIX  = { rice: 6, fish: 6, mush: 6 };
const WITH_DEN = { ring: { beaten: 2, lines: { mush: { n: 1 } } } };
const A_STEP   = 0.05;
const A_WAY_IN = 1.5;

const blocksOf = ({ game }: Playing, machines = NONE) => cellarBoxes(game, { machines, isPlayer: true });

// Where somebody at this spot is let stand.
function letStand(play: Playing, { x, z }: Spot, machines = NONE)
{
    const spot   = { x, z };
    const floors = walkable(play.game.places);
    keepOnFloor(spot, floors);
    keepClearBelow(spot, blocksOf(play, machines).map(([bx, bz, hx, hz]) => ({ x: bx, z: bz, hx, hz })), floors);

    return spot;
}

const distance = (one: Spot, other: Spot) => Math.hypot(one.x - other.x, one.z - other.z);
const isFree   = (play: Playing, spot: Spot) => distance(letStand(play, spot), spot) < 1e-6;
const middleOf = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 });

// A step at a time, as they'd go if nothing stopped them.
function walkStraight(play: Playing, { x, z }: Spot, steps: number)
{
    for (let i = 0; i < steps; i++)
    {
        const { player } = play.game;
        play.stand({ x: player.x + x * A_STEP, z: player.z + z * A_STEP });
        play.run(1 / 60);
    }

    return play.game.player;
}

// Every spot on the way from one place to the next, round the furniture.
function* wayBetween({ from, to, blocks }: { from: Spot; to: Spot; blocks: ReturnType<typeof blocksOf> })
{
    const PIECES = 40;
    let here     = { x: from.x, z: from.z };

    for (const stop of cellarWay(here, to))
    {
        for (const turn of cellarRoute({ boxes: blocks, first: here, second: stop, walls: ROOMS[roomAt(stop)] }))
        {
            for (let i = 0; i <= PIECES; i++)
            {
                yield { x: here.x + (turn.x - here.x) * i / PIECES, z: here.z + (turn.z - here.z) * i / PIECES };
            }

            here = turn;
        }
    }
}

describe('the kitchen and the prep hall', () =>
{
    it("a wall stops the player a body's width short of it", () =>
    {
        const { play } = inTheCellar();
        play.stand({ x: 16, z: 3 });
        expect(walkStraight(play, { x: 0, z: -1 }, 90).z).toBeCloseTo(PREP.z0 + 0.2, 5);
    });

    it.each([{ x: 20.2, z: 2.25 }, { x: 20.2, z: 7.7 }, { x: 20.5, z: 8.8 }])('wedged in at $x, $z they are let out to one clear spot, and kept there', corner =>
    {
        const { play }   = inTheCellar();
        const { player } = play.game;
        play.stand(corner);
        play.run(1 / 30);
        const spot = { x: player.x, z: player.z };
        play.run(0.3);
        expect(distance(player, spot)).toBeLessThan(1e-6);
        expect([isFree(play, spot), roomAt(spot)]).toEqual([true, 'prep']);
    });

    it("nobody going through is on the bowl counter's circle", () =>
    {
        const blocks = blocksOf(inTheCellar().play);
        const ends   = [plan.LADDER_FOOT, BAR_PAD, plan.BIN_PADS.rice, plan.BENCH_PAD, plan.POT_PAD];

        for (const from of ends)
        {
            for (const to of ends)
            {
                for (const spot of from === to ? [] : wayBetween({ from, to, blocks }))
                {
                    expect(distance(spot, COUNTER_PAD), `from ${from.x}, ${from.z} to ${to.x}, ${to.z}`).toBeGreaterThan(COUNTER_PAD.r + 0.3);
                }
            }
        }
    });

    it('walking past the counter takes no bowls, and walking up to it does', () =>
    {
        const { play, fight } = inTheCellar();
        const { arms }        = play.game.hands;
        const prep            = DOORS.find(({ b: to }) => to === 'prep')!;
        const craft           = DOORS.find(({ b: to }) => to === 'craft')!;
        const from            = { x: KITCHEN.x1 - 0.3, z: middleOf(prep).z };
        const to              = { x: middleOf(craft).x, z: KITCHEN.z1 - 0.3 };
        fight.counter = Array(20).fill(false);

        for (let i = 0; i <= 80; i++)
        {
            play.stand({ x: from.x + (to.x - from.x) * i / 80, z: from.z + (to.z - from.z) * i / 80 });
            play.run(1 / 60);
        }

        expect(totalOf(arms, 'bowl')).toBe(0);
        play.stand({ x: COUNTER_PAD.x - 0.8, z: COUNTER_PAD.z });
        const player = walkStraight(play, { x: 1, z: 0 }, 60);
        expect(player.x).toBeLessThan(COUNTER.x - 0.5);
        expect(distance(player, COUNTER_PAD)).toBeLessThan(COUNTER_PAD.r);
        expect(totalOf(arms, 'bowl')).toBeGreaterThan(0);
    });

    it('a metre is clear in front of every doorway, on both sides', () =>
    {
        const { play }        = inTheCellar({ ring: RING_DONE });
        const inWay: string[] = [];
        Object.assign(play.game.places.found, { grow: true, den: true });

        for (const { a: one, b: other, x0, x1, z0, z1 } of DOORS)
        {
            const isAcrossX = x1 - x0 < z1 - z0;

            for (let along = 0.15; along <= 0.85; along += 0.1)
            {
                for (const out of [-1, -0.5, 0.5, 1])
                {
                    const spot = isAcrossX
                        ? { x: (out < 0 ? x0 : x1) + out, z: z0 + (z1 - z0) * along }
                        : { x: x0 + (x1 - x0) * along, z: (out < 0 ? z0 : z1) + out };

                    if (distance(letStand(play, spot, ALL_SIX), spot) > 1e-6)
                    {
                        inWay.push(`${one}-${other} at ${spot.x.toFixed(1)}, ${spot.z.toFixed(1)}`);
                    }
                }
            }
        }

        expect(inWay).toEqual([]);
    });

    it('every leg of the work has a clear way, round all the furniture and six of every machine', () =>
    {
        const blocks   = cellarBoxes(inTheCellar({ ring: RING_DONE }).play.game, { machines: ALL_SIX, isPlayer: false });
        const isInside = ({ x, z }: Spot) => blocks.some(([bx, bz, hx, hz]) => Math.abs(x - bx) < hx - 0.01 && Math.abs(z - bz) < hz - 0.01);
        const pad      = (ing: 'rice' | 'fish' | 'mush') => plan.machinePad(ing, 5);
        const stops    = [
            plan.LADDER_FOOT, plan.BIN_PADS.rice, pad('rice'), plan.BIN_PADS.fish, pad('fish'), pad('mush'), plan.POT_PAD, COUNTER_PAD, BAR_PAD,
            plan.GONG_PAD, plan.WATCH, plan.BENCH_PAD, plan.BIN_PADS.rice,
        ];
        expect(stops.filter(isInside)).toEqual([]);

        for (let i = 1; i < stops.length; i++)
        {
            for (const spot of wayBetween({ from: stops[i - 1], to: stops[i], blocks }))
            {
                expect(isInside(spot), `from stop ${i - 1} to ${i}, at ${spot.x.toFixed(2)}, ${spot.z.toFixed(2)}`).toBe(false);
            }
        }
    });
});

describe('the rooms', () =>
{
    const { play } = inTheCellar();

    const canWalkOn = (spot: Spot) =>
    {
        const kept = { x: spot.x, z: spot.z };
        keepOnFloor(kept, walkable(play.game.places));

        return distance(kept, spot) < 1e-6;
    };

    it('are apart, but for the doorways, and the ones not opened yet stay shut', () =>
    {
        const SHUT = ['grow', 'den', 'loans', 'vip', 'cards'];
        expect([{ x: (ARENA.x1 + KITCHEN.x0) / 2, z: 2 }, { x: (KITCHEN.x1 + PREP.x0) / 2, z: 2 }, { x: 16, z: -4 }].filter(canWalkOn)).toEqual([]);

        for (const door of DOORS)
        {
            expect(canWalkOn(middleOf(door)), `${door.a} to ${door.b}`).toBe(!SHUT.includes(door.b));
        }
    });

    it('hold what belongs in them', () =>
    {
        const rooms = {
            office:  [plan.DESK_PAD], arena:   [RING, BAR_PAD, plan.GONG_PAD, plan.WATCH], kitchen: [plan.POT_PAD, COUNTER_PAD],
            prep:    [plan.BIN_PADS.rice, plan.machinePad('rice', 5), plan.machinePad('fish', 5)], grow:    [plan.machinePad('mush', 5)], landing: [plan.LADDER_PAD],
        };

        for (const [room, spots] of Object.entries(rooms))
        {
            expect(spots.map(roomAt)).toEqual(spots.map(() => room));
        }
    });

    it('from the bins to the soup bar the way is through the kitchen, not the landing', () =>
    {
        expect(new Set(cellarWay(plan.BIN_PADS.rice, BAR_PAD).map(roomAt))).toEqual(new Set(['prep', 'kitchen', 'arena']));
    });

    it.each(['rice', 'fish'] as const)('the %s comes down behind the wall, and is reached only right up at it', ing =>
    {
        const pad  = plan.BIN_PADS[ing];
        const edge = { x: PREP.x1, z: pad.z };
        expect([plan.LIFTS[ing], plan.STORES[ing], plan.BINS[ing]].filter(({ x }) => x <= LIFT_ROOM.x0)).toEqual([]);
        expect([plan.LIFTS[ing], plan.STORES[ing]].filter(canWalkOn)).toEqual([]);
        keepOnFloor(edge, walkable(play.game.places));
        expect(distance(edge, pad)).toBeLessThan(pad.r);
        expect(pad.x - pad.r).toBeGreaterThan(PREP.x1 - 0.8);
    });

    it('the chutes run downhill, from the dumbwaiters to the stores', () =>
    {
        const { from, to, y0: top, y1: bottom } = plan.CHUTE;
        expect(top).toBeGreaterThan(bottom);
        expect([to > LIFT_ROOM.x0, from < plan.LIFTS.rice.x, from < plan.LIFTS.fish.x]).toEqual([true, true, true]);
        expect(Math.abs(to - plan.STORES.rice.x)).toBeLessThan(0.3);
    });
});

describe('the soup bar', () =>
{
    it('has a place on its counters for every bowl, none crowding the next', () =>
    {
        expect(BAR_PLACES).toHaveLength(STALL_CAP);

        for (const [i, place] of BAR_PLACES.entries())
        {
            expect([fromBar(place), inSquare(place)]).toEqual([0, false]);
            expect(Math.min(...BAR_PLACES.map((other, j) => (i === j ? Infinity : distance(place, other))))).toBeGreaterThan(0.25);
            // nothing is set out on the flap
            expect(place.x > BAR.x0 + BAR.d || place.z < FLAP.z0).toBe(true);
        }

        // and no fan steps up to buy at it
        expect(BAR_SPOTS.filter(({ z }) => z >= FLAP.z0)).toEqual([]);
        // they all keep the same step back from it
        expect(BAR_SPOTS.map(spot => fromBar(spot).toFixed(2))).toEqual(BAR_SPOTS.map(() => '0.35'));
    });

    it.each([{ x: -1, z: 0 }, { x: 0, z: -1 }, { x: 0, z: 1 }])('is served from inside: its counters stop a player going $x, $z', way =>
    {
        const { play } = inTheCellar();
        expect(inSquare(BAR_PAD)).toBe(true);
        play.stand(BAR_PAD);
        const { x, z } = walkStraight(play, way, 90);
        expect(x).toBeGreaterThan(BAR.x0 + BAR.d);
        expect(z).toBeGreaterThan(BAR.z0 + BAR.d);
        expect(z).toBeLessThanOrEqual(ARENA.z1 + 1e-6);
    });

    it('is entered from the kitchen, and left that way', () =>
    {
        const { play } = inTheCellar();
        play.stand({ x: KITCHEN.x0 + 0.6, z: 5.5 });
        expect(inSquare(walkStraight(play, { x: -1, z: 0 }, 20))).toBe(true);
        const rooms = cellarWay(BAR_PAD, plan.GONG_PAD).map(roomAt);
        expect(rooms).toContain('kitchen');
        expect(rooms).toContain('landing');
        expect(cellarWay(plan.POT_PAD, plan.WATCH).some(inSquare)).toBe(false);
    });

    describe('its flap', () =>
    {
        const z = (FLAP.z0 + FLAP.z1) / 2 + 0.1;

        function standingAt(spot: Spot)
        {
            const { play, cellar } = inTheCellar();
            play.stand(spot);
            play.run(1);

            return cellar;
        }

        it('stays shut for a player further off, or serving inside', () =>
        {
            expect(standingAt({ x: BAR.x0 - FLAP_REACH.out - 0.3, z }).flap).toBe(0);
            expect(standingAt({ x: BAR_PAD.x, z: BAR_PAD.z + BAR_PAD.r * 0.9 }).flap).toBe(0);
        });

        it('opens for one passing well out from it, so it is found', () =>
        {
            expect(isFlapOpen(standingAt({ x: BAR.x0 - FLAP_REACH.out + 0.2, z: FLAP.z0 - 0.5 }))).toBe(true);
        });

        it('lets the player straight through, both ways, and shuts after them', () =>
        {
            const { play, cellar } = inTheCellar();
            play.stand({ x: BAR.x0 - 3, z });
            play.run(1);
            const steps = 80;
            // never held up on the way in
            expect(walkStraight(play, { x: 1, z: 0 }, steps).x).toBeCloseTo(BAR.x0 - 3 + steps * A_STEP, 1);
            expect(inSquare(play.game.player)).toBe(true);
            expect(walkStraight(play, { x: -1, z: 0 }, steps).x).toBeLessThan(BAR.x0 - 0.5);
            play.stand({ x: BAR.x0 - 2, z: 5 });
            play.run(1);
            expect(cellar.flap).toBe(0);
        });
    });
});

describe('the Undertow, for who has beaten two', () =>
{
    const { play } = inTheCellar(WITH_DEN);

    it.each(['eddie', 'harry', 'tommy'] as const)('%s can be stood in front of, and his table is in the way', who =>
    {
        expect(play.game.places.found.den).toBe(true);
        expect([isFree(play, plan.BOOTH_PADS[who]), isFree(play, plan.DESKS[who])]).toEqual([true, false]);
    });

    it("Harry's office is through the club's west wall", () =>
    {
        const door = DOORS.find(({ b: to }) => to === 'loans')!;
        expect([roomAt(plan.BOOTH_PADS.harry), isFree(play, middleOf(door)), isFree(play, plan.LEDGER.desk)]).toEqual(['loans', true, false]);
        const [onTheWay] = cellarWay(plan.DRINK_PAD, plan.BOOTH_PADS.harry);
        expect([roomAt(onTheWay), distance(onTheWay, middleOf(door)) < A_WAY_IN]).toEqual(['den', true]);
    });

    it('the bar, its stools, the tables and the bandstand are in the way', () =>
    {
        const bar = { x: (plan.DEN_BAR.x0 + plan.DEN_BAR.x1) / 2, z: plan.DEN_BAR.front - 0.2 };
        const all = [bar, ...Object.values(plan.DEN_TABLES), plan.STAGE, ...Object.values(plan.BAND), plan.BAR_STOOLS[0]];
        expect(all.filter(spot => isFree(play, spot))).toEqual([]);
        expect(isFree(play, plan.DRINK_PAD)).toBe(true);
    });

    it('there is room to walk in, between the tables, to the bar and to the far end', () =>
    {
        const { z } = middleOf({ ...plan.CLUB_DOOR, x0: 0, x1: 0 });
        const way   = [
            { x: DEN.x1 - 0.5, z }, { x: DEN.x1 - 1.0, z }, { x: DEN.x1 - 1.3, z: plan.LOUNGE.z - 0.5 }, { x: DEN.x1 - 2.6, z: DEN.z0 + 3.4 },
            { x: (plan.ARCHES[0] + plan.ARCHES[1]) / 2, z: DEN.z0 + 2.8 }, { x: middleOf(DEN).x, z: DEN.z1 - 0.3 },
        ];
        expect(way.filter(spot => !isFree(play, spot))).toEqual([]);
    });

    it.each([-0.1, 0.3])('walking along the bandstand, drifting %f, nobody is thrown to its far end (report 29)', drift =>
    {
        const length = Math.hypot(1, drift);
        let here     = letStand(play, { x: -5.1, z: 12.9 });
        let furthest = 0;

        for (let i = 0; i < 20; i++)
        {
            const next = letStand(play, { x: here.x - 0.06 / length, z: here.z + 0.06 * drift / length });
            furthest = Math.max(furthest, distance(here, next));
            here = next;
        }

        expect(furthest).toBeLessThanOrEqual(0.2);
        expect(here.x).toBeGreaterThan(-6);
    });
});
