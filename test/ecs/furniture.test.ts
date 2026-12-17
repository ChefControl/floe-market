// What's in the player's way, with nothing drawn: each thing from the moment it's there.
import { beforeEach, expect, it } from 'vitest';
import { TOWER, UMBRELLAS } from '../../src/ecs/beachPlan';
import { cellarBoxes, isFlapOpen } from '../../src/ecs/cellarBoxes';
import { RING } from '../../src/ecs/cellarFurniture';
import { addMachine } from '../../src/ecs/cellarKitchen';
import { BAR, FLAP, LADDER_FOOT, machineAt } from '../../src/ecs/cellarPlan';
import { openCellar } from '../../src/ecs/cellar';
import { createGame, type Game } from '../../src/ecs/game';
import { CHOP } from '../../src/ecs/marketPlan';
import { leavePresents } from '../../src/ecs/presents';
import { give } from '../../src/ecs/purchase';
import { setSeason } from '../../src/ecs/season';
import type { UnlockId } from '../../src/ecs/upgradePlan';
import { upgradeOf } from '../../src/ecs/upgrades';
import { IDLE } from './idle';

const TICK   = 1 / 60;
const SUMMER = 2;
const AUTUMN = 3;

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
});

// Where somebody who steps in there ends up.
function stepInto({ x, z }: { x: number; z: number })
{
    Object.assign(game.player, { x, z });
    game.tick(TICK, IDLE);

    return { x: game.player.x, z: game.player.z };
}

const isBlocked = (spot: { x: number; z: number }) => Math.hypot(stepInto(spot).x - spot.x, game.player.z - spot.z) > 0.01;

const buy = (id: UnlockId) => give(game, upgradeOf(game.upgrades, id), { silent: true });

function goBelow()
{
    game.places.stage.n = 3;
    game.places.level.down = true;
    openCellar(game.cellar);
    Object.assign(game.player, LADDER_FOOT);
    game.tick(TICK, IDLE);
}

it('the chopping block and the bins are there from the start', () =>
{
    expect(isBlocked(CHOP)).toBe(true);
    expect(isBlocked({ x: 2.65, z: -5.95 })).toBe(true);
});

it("the casino's tables are in the way once they're bought", () =>
{
    const { boxes } = game.obstacles;
    expect([boxes.roulette, boxes.salon, boxes.blackjack, boxes.slots].flat()).toEqual([]);
    buy('roulette');
    const [table] = boxes.roulette;
    expect(isBlocked(table)).toBe(true);
    buy('blackjack');
    buy('slots');
    expect([boxes.blackjack.length, boxes.slots.length]).toEqual([1, 1]);
});

it('the presents at her door take up more room as they pile up, and then no more', () =>
{
    const widthAt = (given: number) =>
    {
        leavePresents(game, given);

        return game.obstacles.boxes.presents[0].hx;
    };

    expect(game.obstacles.boxes.presents).toEqual([]);
    const first = widthAt(1);
    const full  = widthAt(1000);
    expect(full).toBeGreaterThan(first);
    expect(widthAt(2000)).toBe(full);
    expect(game.presents.pile.gifts.length).toBeLessThan(1000);
});

it("the umbrellas are on the beach while the regular's out, and the tower always", () =>
{
    buy('sushi');
    setSeason(game.season, { index: SUMMER, silent: true });
    game.tick(TICK, IDLE);
    expect([isBlocked(UMBRELLAS[1]), isBlocked(TOWER)]).toEqual([true, true]);
    setSeason(game.season, { index: AUTUMN, silent: true });
    game.tick(TICK, IDLE);
    expect([isBlocked(UMBRELLAS[1]), isBlocked(TOWER)]).toEqual([false, true]);
});

it('the ring is in the way in the cellar, and each machine from when it is set up', () =>
{
    goBelow();
    expect(isBlocked(RING)).toBe(true);
    const second = machineAt('rice', 1);
    expect(isBlocked(second)).toBe(false);
    addMachine(game.cellar.fight, 'rice');
    expect(isBlocked(second)).toBe(true);
});

it("the soup bar's flap opens for the player, and never for anybody else", () =>
{
    goBelow();
    const flap = { x: BAR.x0 + BAR.d / 2, z: (FLAP.z0 + FLAP.z1) / 2 + 0.1 };
    expect(isBlocked(flap)).toBe(true);
    Object.assign(game.player, { x: BAR.x0 - 0.8, z: flap.z });

    for (let i = 0; i < 0.5 / TICK; i++)
    {
        game.tick(TICK, IDLE);
    }

    expect(isFlapOpen(game.cellar)).toBe(true);
    expect(isBlocked(flap)).toBe(false);
    const forCrew = cellarBoxes(game, { machines: { rice: 1, fish: 1, mush: 0 }, isPlayer: false });
    expect(forCrew.some(([x, z, hx, hz]) => Math.abs(flap.x - x) < hx && Math.abs(flap.z - z) < hz)).toBe(true);
});
