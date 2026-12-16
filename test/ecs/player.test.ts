// The player in the simulation alone: walking, weaving, hopping and being held, with nothing to draw them.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { FY } from '../../src/ecs/floorPlan';
import { createGame, type Game } from '../../src/ecs/game';
import type { MarketFacts } from '../../src/ecs/runners';
import { hopTo, type Player } from '../../src/ecs/player';

const TICK                 = 1 / 60;
const NO_CREW: MarketFacts = { restaurantOpen: false, counterOpen: false, sledOpen: false, fieldBuilt: false, farmerHired: false, trainingBoost: 1, crewBoost: 1 };
const EAST                 = { x: 1, z: 0 };

let game: Game;
let player: Player;

beforeEach(() =>
{
    game = createGame(() => 0.5);
    ({ player } = game);
});

afterEach(() => game.stop());

function run(seconds: number, steer: { x: number; z: number } | null = null)
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { steer: () => steer, upstairs: true, away: false, calm: false, market: () => NO_CREW });
    }
}

it('walks the way they are steered, at their speed, turning to face it', () =>
{
    const from = player.x;
    run(1, EAST);
    expect(player.x - from).toBeCloseTo(player.speed, 6);
    expect(player.h).toBeCloseTo(Math.PI / 2, 2);
    expect(player.moving).toBe(true);
    run(TICK);
    expect(player.moving).toBe(false);
});

it('stops at the edge of the dock', () =>
{
    run(5, { x: 0, z: 1 });
    expect(player.z).toBeCloseTo(7.3, 6);
    expect(player.y).toBe(FY);
});

it('stands still until the last scene holding them lets go', () =>
{
    const { x, z } = player;
    player.holds.add('ladder').add('meet');
    run(0.5, EAST);
    player.holds.delete('ladder');
    run(0.5, EAST);
    expect([player.x, player.z]).toEqual([x, z]);
    player.holds.delete('meet');
    run(0.5, EAST);
    expect(player.x).toBeGreaterThan(x + 1);
});

it('hops where they are pushed whatever is pressed, up and back down on the way', () =>
{
    hopTo(player, { x: 1, z: -3 });
    run(0.25, EAST);
    expect(player.y).toBeGreaterThan(FY + 0.4);
    run(0.3);
    expect([player.x, player.z, player.hop]).toEqual([1, -3, null]);
    run(1);
    expect(player.y).toBeCloseTo(FY, 3);
});

it('weaves after too much champagne, until it wears off', () =>
{
    player.tipsy.left = 1;
    const { z } = player;
    run(0.2, EAST);
    expect(Math.abs(player.z - z)).toBeGreaterThan(0.1);
    run(1);
    const straight = player.z;
    run(0.5, EAST);
    expect(player.z).toBe(straight);
});

it('is put straight down on another floor instead of walking there', () =>
{
    game.places.stage.n = 3;
    game.places.level.down = true;
    run(TICK);
    expect(player.y).toBe(-30);
});

it('goes round what is in the way', () =>
{
    game.obstacles.boxes.bins.push({ x: 1, z: -2, hx: 0.5, hz: 0.5 });
    run(1, EAST);
    expect(player.x).toBeCloseTo(0.5, 6);
});
