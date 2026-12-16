// One delivery, played the same way by the browser's game and by a game with no browser (nodeDelivery.ts).
import type { Game } from '../../src/ecs/game';
import { Cargo, stockOf } from '../../src/ecs/goods';
import { saveGoods, saveHands, saveMoney, type SavedGoods } from '../../src/ecs/marketSave';
import { COUNTER_DROP, PILE_STAND, type Spot } from '../../src/ecs/marketPlan';
import type { Entity } from '../../src/vendor/koota/index';

const STEPS = [1 / 60, 1 / 30, 0, 1 / 60];
const TICKS = 2400;

export const SAVED: SavedGoods = { pile: 20, field: 0, c1: 3, c2: 0, fish: 0, rice: 0 };
export const RUNNERS           = 3;

// What's on the counter's till at the start.
export const BILLS = [4, 4, 4, 4, 4, 4, 4, 2];

// Where the player stands, and from which tick: they help carry, then collect the cash.
const ROUTE: { from: number; at: Spot }[] = [
    { from: 0, at: PILE_STAND }, { from: 60, at: COUNTER_DROP }, { from: 160, at: PILE_STAND }, { from: 230, at: COUNTER_DROP }, { from: 400, at: { x: 5.3, z: 6.4 } },
];

const contents = (stock: Entity) => [stockOf(stock).landed.map(nameOf), stockOf(stock).inbound.map(nameOf)];
const nameOf   = (goods: Entity) => goods.get(Cargo)!.kind;

export function watchDelivery(game: Game, tick: (dt: number) => void)
{
    const ticks: string[] = [];

    for (let i = 0; i < TICKS; i++)
    {
        Object.assign(game.player, ROUTE.find(({ from }) => from === i)?.at);
        tick(STEPS[i % STEPS.length]);
        ticks.push(JSON.stringify([game.crew.runners.map(runnerNow), Object.values(game.stores).map(contents), playerNow(game), allSaved(game)]));
    }

    return { ticks, saved: allSaved(game) };
}

const allSaved = (game: Game) => ({
    ...saveGoods(game),
    ...saveHands(game.hands, game.places),
    ...saveMoney(game),
});

function playerNow({ player, hands, wallet }: Game)
{
    return [player.x, player.y, player.z, hands.wait, contents(hands.arms), contents(hands.pocket), wallet];
}

function runnerNow({ pose, job }: Game['crew']['runners'][number])
{
    return [pose, job.state, job.target, job.t, job.wait, job.bags, contents(job.pack)];
}
