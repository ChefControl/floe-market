// One game. It keeps its own order, so the browser and Node can't put it together differently.
import { createWorld, type World } from '../vendor/koota/index';
import { moveFlights, prepareGoods } from './goods';
import { newPlaces, type Places } from './floorPlan';
import type { Spot } from './marketPlan';
import { newObstacles, type Obstacles } from './obstacles';
import { addPlayer, movePlayer, type Player } from './player';
import { moveRunners, type Crew, type MarketFacts } from './runners';
import { addStores, type Stores } from './stores';
import type { Entity } from '../vendor/koota/index';

type Step = (dt: number) => void;

// What the browser still works out for itself, in the gaps between the steps that have moved here. Node has none of it.
export interface LegacySteps {
    beforePlayer:  Step;
    beforeRunners: Step;
    afterRunners:  Step;
    afterFlights:  (dt: number, landed: readonly Entity[]) => void;
}

export interface TickInput {
    // Which way the player is pressed to go, asked for when their turn comes.
    steer:     () => Spot | null;
    // False while a scene plays, and while the player is down in the cellar.
    crewWorks: boolean;
    // Asked for when the runners' turn comes: the steps before them may just have bought something.
    market:    () => MarketFacts;
    legacy?:   LegacySteps;
}

export interface Game {
    world:     World;
    stores:    Stores;
    crew:      Crew;
    places:    Places;
    player:    Player;
    obstacles: Obstacles;
    tick:      (dt: number, input: TickInput) => void;
    stop:      () => void;
}

const NOTHING_OPEN: MarketFacts = { restaurantOpen: false, counterOpen: false, sledOpen: false, farmerHired: false, trainingBoost: 1, crewBoost: 1 };

export function createGame(): Game
{
    const world = createWorld();
    prepareGoods(world);
    const stores     = addStores(world);
    const places     = newPlaces();
    const obstacles  = newObstacles();
    const player     = addPlayer(world);
    const crew: Crew = { world, stores, runners: [], facts: NOTHING_OPEN };

    return { world, stores, crew, places, player, obstacles, tick, stop: () => world.destroy() };

    function tick(dt: number, { steer, crewWorks, market, legacy }: TickInput)
    {
        legacy?.beforePlayer(dt);
        movePlayer(player, { steer: steer(), surroundings: { places, obstacles } }, dt);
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
