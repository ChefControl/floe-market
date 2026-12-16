// One delivery, played the same way by the browser's game and by a game with no browser (nodeDelivery.ts).
import type { Game } from '../../src/ecs/game';
import { Cargo, stockOf } from '../../src/ecs/goods';
import { saveGoods, type SavedGoods } from '../../src/ecs/marketSave';
import type { MarketFacts } from '../../src/ecs/runners';
import type { Entity } from '../../src/vendor/koota/index';

const STEPS = [1 / 60, 1 / 30, 0, 1 / 60];
const TICKS = 2400;

export const SAVED: SavedGoods = { pile: 20, field: 0, c1: 3, c2: 0, fish: 0, rice: 0 };
export const RUNNERS           = 3;

export const FACTS: MarketFacts = {
    restaurantOpen: false, counterOpen: true, sledOpen: true, fieldBuilt: false, farmerHired: false, trainingBoost: 1, crewBoost: 1,
};

const NOTHING_ELSEWHERE = { beingCut: 0, withPorter: 0, atCounter: 0, atSledWindow: 0, fishWithChefs: 0, riceWithChefs: 0 };

const contents = (stock: Entity) => [stockOf(stock).landed.map(nameOf), stockOf(stock).inbound.map(nameOf)];
const nameOf   = (goods: Entity) => goods.get(Cargo)!.kind;

export function watchDelivery(game: Game, tick: (dt: number) => void)
{
    const ticks: string[] = [];

    for (let i = 0; i < TICKS; i++)
    {
        tick(STEPS[i % STEPS.length]);
        ticks.push(JSON.stringify([game.crew.runners.map(runnerNow), Object.values(game.stores).map(contents), goodsSaved(game)]));
    }

    return { ticks, saved: goodsSaved(game) };
}

const goodsSaved = (game: Game) => saveGoods({ crew: game.crew, facts: FACTS, elsewhere: NOTHING_ELSEWHERE });

function runnerNow({ pose, job }: Game['crew']['runners'][number])
{
    return [pose, job.state, job.target, job.t, job.wait, job.bags, contents(job.pack)];
}
