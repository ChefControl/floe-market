// One game. It keeps its own order, so the browser and Node can't put it together differently.
import { createWorld, type World } from '../vendor/koota/index';
import { moveFlights, prepareGoods } from './goods';
import { moveRunners, type Crew, type MarketFacts } from './runners';
import { addStores, type Stores } from './stores';
import type { Entity } from '../vendor/koota/index';

type Step = (dt: number) => void;

// What the browser still works out for itself, in the gaps between the steps that have moved here. Node has none of it.
export interface LegacySteps {
    beforeRunners: Step;
    afterRunners:  Step;
    afterFlights:  (dt: number, landed: readonly Entity[]) => void;
}

export interface TickInput {
    // False while a scene plays, and while the player is down in the cellar.
    crewWorks: boolean;
    // Asked for when the runners' turn comes: the steps before them may just have bought something.
    market:    () => MarketFacts;
    legacy?:   LegacySteps;
}

export interface Game {
    world:  World;
    stores: Stores;
    crew:   Crew;
    tick:   (dt: number, input: TickInput) => void;
    stop:   () => void;
}

const NOTHING_OPEN: MarketFacts = { restaurantOpen: false, counterOpen: false, sledOpen: false, farmerHired: false, trainingBoost: 1, crewBoost: 1 };

export function createGame(): Game
{
    const world = createWorld();
    prepareGoods(world);
    const stores     = addStores(world);
    const crew: Crew = { world, stores, runners: [], facts: NOTHING_OPEN };

    return { world, stores, crew, tick, stop: () => world.destroy() };

    function tick(dt: number, { crewWorks, market, legacy }: TickInput)
    {
        legacy?.beforeRunners(dt);

        if (crewWorks)
        {
            crew.facts = market();
            moveRunners(crew, dt);
        }

        legacy?.afterRunners(dt);
        const landed = moveFlights(world, dt);
        legacy?.afterFlights(dt, landed);
    }
}
