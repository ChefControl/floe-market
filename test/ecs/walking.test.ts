// Where the player can and can't go in the market and the restaurant.
import { describe, expect, it } from 'vitest';
import { BIN_SPOTS } from '../../src/ecs/bins';
import { GAMES, groundY, HATCH_AT, keepOnFloor, KIOSK_BOOTH, SALON, SHIP, TERRACES, walkable } from '../../src/ecs/floorPlan';
import { RAIN_PAD } from '../../src/ecs/home';
import { HALL_BOX } from '../../src/ecs/marketPlan';
import { PASS } from '../../src/ecs/restaurantPlan';
import { FAN, QUAY_CRATES, TICKET_BOOTH } from '../../src/ecs/salonPlan';
import { KORKI_STATUE } from '../../src/ecs/upgradePlan';
import { bought } from '../saves';
import { Playing, RESTAURANT } from './playing';

const EAST      = { x: 1, z: 0 };
const WEST      = { x: -1, z: 0 };
const NORTH     = { x: 0, z: -1 };
const SOUTH     = { x: 0, z: 1 };
const NORTHWEST = { x: -1, z: -1 };

function normal({ x, z }: { x: number; z: number })
{
    const length = Math.hypot(x, z) || 1;

    return { x: x / length, z: z / length };
}

// Where somebody who steps in there ends up.
function from(play: Playing, x: number, z: number)
{
    play.stand({ x, z });
    play.run(0.02);

    return play.game.player;
}

it('stays on the deck', () =>
{
    const play = new Playing();
    play.walk(NORTHWEST);
    play.run(5);
    expect(play.game.player.x).toBeCloseTo(-7.4);
    expect(play.game.player.z).toBeCloseTo(-6.25);
});

it("can't get to Korki's statue, which stands off the deck", () =>
{
    const { market: { x, z } } = KORKI_STATUE;
    expect(from(new Playing(), x, z).z).toBeLessThan(z - 1);
});

it('is pushed out of the chopping block by the nearest side', () =>
{
    const play = new Playing();
    expect(from(play, 0.5, -5.5).z).toBeCloseTo(-4.8);
    expect(from(play, -0.3, -5.5).x).toBeCloseTo(-0.5);
});

describe('at her house', () =>
{
    it.each([{ stage: 1, tiles: [], from: 7.8 }, { stage: 2, tiles: ['sushi'], from: 9.6 }])('the path across the road is open in stage $stage, and the house is not', ({ tiles, from: start }) =>
    {
        const play = new Playing({ tiles: bought(...tiles) });

        for (const x of [start, 9.6, 15, RAIN_PAD.x])
        {
            expect(from(play, x, RAIN_PAD.z).x).toBeCloseTo(x);
        }

        expect(from(play, 30, RAIN_PAD.z).x).toBeLessThan(24);
        // off the path is snow, not floor
        expect(from(play, 15, 3).z).toBeGreaterThan(RAIN_PAD.z - 0.5);
    });

    it('nobody can stand in the pile of presents', () =>
    {
        const spot = { x: 23.5, z: 7.5 };
        expect(from(new Playing(), spot.x, spot.z)).toMatchObject(spot);
        const { x, z } = from(new Playing({ presents: 40 }), spot.x, spot.z);
        expect(Math.hypot(x - spot.x, z - spot.z)).toBeGreaterThan(0.3);
    });
});

describe('the bins', () =>
{
    const { places, upgrades } = new Playing({ tiles: bought(...RESTAURANT, 'dohyo'), fugu: 2 }).game;

    it.each(BIN_SPOTS)('at $x, $z stands on its floor, well away from the hatch', spot =>
    {
        const { x, y, z, down } = spot;
        const kept              = { x, z };
        keepOnFloor(kept, walkable({ ...places, level: { ...places.level, down } }));
        expect(kept).toEqual({ x, z });
        expect(groundY(places, { point: spot, down })).toBeCloseTo(y, 1);
        expect(down || Math.hypot(x - HATCH_AT.x, z - HATCH_AT.z) >= 3).toBe(true);
    });

    it.each(BIN_SPOTS.filter(({ down }) => !down))('at $x, $z is out of reach of every tile, so E never means both', ({ x, z, stage }) =>
    {
        for (const tile of upgrades.all.filter(upgrade => upgrade.stage <= 2 && upgrade.stage >= stage))
        {
            const away = { x: Math.max(0, Math.abs(x - tile.x) - tile.half), z: Math.max(0, Math.abs(z - tile.z) - tile.half) };
            expect(Math.hypot(away.x, away.z), tile.id).toBeGreaterThan(1.1);
        }
    });
});

describe('on the quay and the casino yacht', () =>
{
    const aboard = () => new Playing({ tiles: bought('roulette', 'blackjack', 'slots') });

    // Pressing on that way for three seconds.
    function pressOn(play: Playing, start: { x: number; z: number }, way: { x: number; z: number })
    {
        play.stand(start);
        play.walk(way);
        play.run(3);
        play.walk(null);

        return play.game.player;
    }

    it.each([TICKET_BOOTH, QUAY_CRATES])('the player walks round what stands at $x, $z', ({ x, z, w, d }) =>
    {
        const spot = from(aboard(), x, z);
        expect(Math.abs(spot.x - x) > w / 2 || Math.abs(spot.z - z) > d / 2).toBe(true);
    });

    it.each(['roulette', 'blackjack', 'slots'] as const)('the %s is in the way, and not walked through to the back wall', name =>
    {
        expect(pressOn(aboard(), GAMES[name], NORTH).z).toBeGreaterThan(SHIP.z - SHIP.beam + 1.2);
    });

    it('so are the bar along the stern and the machines by the door', () =>
    {
        const play = aboard();
        expect(pressOn(play, { x: SHIP.x - 5.5, z: SHIP.z + 0.5 }, WEST).x).toBeGreaterThan(SHIP.x + SALON.x0 + 1.4);
        expect(pressOn(play, { x: SHIP.x + SALON.x1 - 0.7, z: SHIP.z - 0.3 }, NORTH).z).toBeGreaterThan(SHIP.z - 1.2);
    });

    it('the way from the door past every game is clear, and the waiter and the fan keep off it', () =>
    {
        const play                              = aboard();
        const { player, casino: { champagne } } = play.game;
        const isOnTheWay                        = ({ x, z }: { x: number; z: number }) => Math.abs(z - (GAMES.roulette.z - SHIP.z)) <= 1.2 && x >= GAMES.roulette.x - SHIP.x - 1.2;
        expect(isOnTheWay(FAN)).toBe(false);

        for (let lap = 0; lap < 3; lap++)
        {
            play.stand({ x: SHIP.x + SALON.x1 - 0.4, z: SHIP.z });

            for (const pad of [GAMES.slots, GAMES.blackjack, GAMES.roulette])
            {
                const toPad = () => ({ x: pad.x - player.x, z: pad.z - player.z });
                play.input.steer = () => normal(toPad());
                play.runUntil(() => Math.hypot(toPad().x, toPad().z) < 0.1, 5);
                expect(isOnTheWay(champagne.waiter)).toBe(false);
            }
        }
    });
});

describe('in the restaurant', () =>
{
    const open = (...tiles: string[]) => new Playing({ tiles: bought('sushi', ...tiles) });

    it('is kept out of the bar, the kitchen line and the register desk', () =>
    {
        const play = open();
        expect(from(play, 0, 9.0).z).toBeCloseTo(11.25);
        expect(from(play, -5.0, 9.0).x).toBeCloseTo(-6.45);
        expect(from(play, 0, 2.4).z).toBeCloseTo(1.8);
        expect(from(play, -6.1, 2.6).x).toBeCloseTo(-6.3);
        expect(from(play, 6.5, 14.0).z).toBeCloseTo(13.7);
    });

    it('walks out through the gate to the garden, but not through the walls', () =>
    {
        const play       = open();
        const { player } = play.game;
        play.walk(SOUTH);
        play.stand({ x: 0, z: 14.5 });
        play.run(2);
        expect(player.z).toBeGreaterThan(16.2);
        expect(player.y).toBeCloseTo(0.02, 1);
        play.stand({ x: 5, z: 14.5 });
        play.run(1);
        expect(player.z).toBeCloseTo(15.1);
    });

    it('walks into the kiosk once it is built, up to the counter, but not out of it', () =>
    {
        const shut = open();
        shut.walk(EAST);
        shut.stand({ x: 9.0, z: 3.2 });
        shut.run(1);
        expect(shut.game.player.x).toBeCloseTo(HALL_BOX.x1 - 0.4);

        const play       = open('kiosk');
        const { player } = play.game;
        play.walk(EAST);
        play.stand({ x: 9.0, z: 3.2 });
        play.run(2);
        expect(player.x).toBeCloseTo(11.5);
        expect(player.y).toBeCloseTo(0.15, 2);
        play.walk(null);
        expect(from(play, 11, 1.6).z).toBeCloseTo(KIOSK_BOOTH.z0 + 0.45);
        expect(from(play, 11, 4.9).z).toBeCloseTo(KIOSK_BOOTH.z1 - 0.45);
    });

    it('goes over the bridge through the farm door, and steps up the terraces', () =>
    {
        const play       = open();
        const { player } = play.game;
        play.walk(WEST);
        play.stand({ x: -9.0, z: 3.2 });
        play.runUntil(() => player.x < -16.6, 10);
        expect(player.z).toBeCloseTo(3.2);
        play.walk(null);
        play.run(1);
        expect(player.y).toBeCloseTo(TERRACES[1].top);
        play.stand({ x: -23, z: 1 });
        play.run(1);
        expect(player.y).toBeCloseTo(TERRACES[2].top);
    });

    it("is kept out of the garden's tables and the serving counter", () =>
    {
        const play     = open('tables');
        const { x, z } = from(play, 4.5, 19.9);
        expect(Math.abs(x - 4.5) > 0.44 || Math.abs(z - 19.9) > 0.87).toBe(true);
        const front = PASS.z + PASS.d / 2;
        expect(from(play, PASS.x, front + 0.1).z).toBeCloseTo(front + 0.3);
    });

    it("is kept out of Korki's statue in the garden", () =>
    {
        const { x, z } = KORKI_STATUE.garden;
        expect(from(open('korki'), x, z + 0.2).z).toBeCloseTo(z + 0.8);
    });
});
