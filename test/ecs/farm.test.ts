// The farm in the simulation alone, with nothing to draw it.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { hireFarmer, isRipe, plantPatch, plantTerrace, type Cell, type Farm } from '../../src/ecs/farm';
import { createGame, type Game } from '../../src/ecs/game';
import { addGoods, landedIn, total, totalOf, type Kind } from '../../src/ecs/goods';
import { CAPACITY } from '../../src/ecs/marketPlan';
import { hirePorter, riceWith } from '../../src/ecs/porter';
import type { Entity } from '../../src/vendor/koota/index';
import { FACTS } from './delivery';

const TICK = 1 / 60;

let game: Game;
let farm: Farm;

beforeEach(() =>
{
    game = createGame(() => 0.5);
    ({ farm } = game);
    // the terraces can be walked on from stage 2
    game.places.stage.n = 2;
});

afterEach(() => game.stop());

function run(seconds: number, { calm = false } = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { steer: () => null, upstairs: true, away: false, calm, market: () => FACTS });
    }
}

function fill(stock: Entity, kind: Kind, pieces: number)
{
    for (let i = 0; i < pieces; i++)
    {
        addGoods({ world: game.world, stock, cargo: { kind } });
    }
}

const standAt = ({ x, z }: Cell) => Object.assign(game.player, { x, z });

function ripenOnly(...cells: Cell[])
{
    for (const cell of farm.cells)
    {
        cell.grow = cells.includes(cell) ? 1 : -Infinity;
    }
}

it('the patch becomes part of the first terrace when that is planted, and grows with it', () =>
{
    const patch = plantPatch(farm);
    expect(patch).toHaveLength(6);
    expect(plantTerrace(farm, 0)).toHaveLength(12);
    expect(patch.some(cell => cell.fixed)).toBe(false);
    run(30.1);
    expect(farm.cells.every(isRipe)).toBe(true);
});

it("the player can't harvest the clump the farmer is on their way to, and it's the farmer's", () =>
{
    const [cell] = plantTerrace(farm, 0);
    hireFarmer(farm);
    ripenOnly(cell);
    run(TICK);
    expect(cell.taken).toBe(true);
    standAt(cell);
    run(8);
    expect(game.player).toMatchObject({ x: cell.x, z: cell.z });
    expect(total(game.hands.arms)).toBe(0);
    expect([cell.taken, total(game.stores.fieldStack)]).toEqual([false, 1]);
});

it('the farmer waits with a clump while the stack is full, and goes on once there is room', () =>
{
    const [cell] = plantTerrace(farm, 0);
    const farmer = hireFarmer(farm);
    fill(game.stores.fieldStack, 'rice', CAPACITY.fieldStack);
    ripenOnly(cell);
    run(8);
    expect([farmer.state, cell.taken, isRipe(cell)]).toEqual(['cut', true, true]);
    hirePorter(farm);
    run(0.5);
    expect([farmer.state, cell.taken]).toEqual(['seek', false]);
});

it('arms full of fish the kitchen has no room for give one up for each bag: to the pile, or away if that is full', () =>
{
    const [first, second] = plantTerrace(farm, 0);
    fill(game.hands.arms, 'fish', CAPACITY.arms);
    fill(game.stores.fishTray, 'fish', CAPACITY.fishTray);
    ripenOnly(first);
    standAt(first);
    run(1);
    expect([totalOf(game.hands.arms, 'rice'), total(game.stores.pile)]).toEqual([1, 1]);
    fill(game.stores.pile, 'fish', CAPACITY.pile - 1);
    ripenOnly(second);
    standAt(second);
    run(1);
    expect([totalOf(game.hands.arms, 'rice'), totalOf(game.hands.arms, 'fish'), total(game.stores.pile)]).toEqual([2, CAPACITY.arms - 2, CAPACITY.pile]);
});

it("counts the porter's bags that are still in the air, and loses none on the way to the pot", () =>
{
    const porter = hirePorter(farm);
    fill(game.stores.fieldStack, 'rice', 5);
    run(TICK);
    expect([riceWith(farm), landedIn(porter.back), total(game.stores.fieldStack)]).toEqual([1, 0, 4]);

    for (let i = 0; i < 20 / TICK; i++)
    {
        run(TICK);
        expect(total(game.stores.fieldStack) + riceWith(farm) + total(game.stores.ricePot)).toBe(5);
    }

    expect(landedIn(game.stores.ricePot)).toBe(5);
    expect(porter.state).toBe('load');
});

it('during a scene nothing grows and nobody works', () =>
{
    const [cell] = plantTerrace(farm, 0);
    const farmer = hireFarmer(farm);
    ripenOnly(cell);
    run(5, { calm: true });
    expect([farmer.state, cell.grow, farm.cells[1].grow]).toEqual(['seek', 1, -Infinity]);
});
