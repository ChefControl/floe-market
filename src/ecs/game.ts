// One game. It keeps its own order, so the browser and Node can't put it together differently.
import { createWorld, type World } from '../vendor/koota/index';
import { moveFlights, prepareGoods } from './goods';
import { collectCash, newHands, pickUp, pocketCash, putDown, settleHands, startHands, type Hands } from './hands';
import { newWallet, type Wallet } from './money';
import { newPlaces, type Places } from './floorPlan';
import type { Spot } from './marketPlan';
import { newObstacles, type Obstacles } from './obstacles';
import { addPlayer, movePlayer, type Player } from './player';
import { moveRunners, type Crew, type MarketFacts } from './runners';
import { addStores, addTills, type Stores, type Tills } from './stores';
import type { Entity } from '../vendor/koota/index';

type Step = (dt: number) => void;

// What the browser still works out for itself, in the gaps between the steps that have moved here. Node has none of it.
export interface LegacySteps {
    beforePlayer:  Step;
    beforeHands:   Step;
    afterPickUp:   Step;
    afterPutDown:  Step;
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
    tills:     Tills;
    wallet:    Wallet;
    hands:     Hands;
    crew:      Crew;
    places:    Places;
    player:    Player;
    obstacles: Obstacles;
    tick:      (dt: number, input: TickInput) => void;
    stop:      () => void;
}

const NOTHING_OPEN: MarketFacts = { restaurantOpen: false, counterOpen: false, sledOpen: false, fieldBuilt: false, farmerHired: false, trainingBoost: 1, crewBoost: 1 };

export function createGame(): Game
{
    const world = createWorld();
    prepareGoods(world);
    const stores     = addStores(world);
    const tills      = addTills(world);
    const wallet     = newWallet();
    const hands      = newHands(world);
    const places     = newPlaces();
    const obstacles  = newObstacles();
    const player     = addPlayer(world);
    const crew: Crew = { world, stores, runners: [], facts: NOTHING_OPEN };

    return { world, stores, tills, wallet, hands, crew, places, player, obstacles, tick, stop: () => world.destroy() };

    function tick(dt: number, { steer, crewWorks, market, legacy }: TickInput)
    {
        startHands(hands);
        legacy?.beforePlayer(dt);
        movePlayer(player, { steer: steer(), surroundings: { places, obstacles } }, dt);
        workHands(dt, { market, legacy });
        legacy?.beforeRunners(dt);

        if (crewWorks)
        {
            crew.facts = market();
            moveRunners(crew, dt);
        }

        legacy?.afterRunners(dt);
        const landed = moveFlights(world, dt);
        pocketCash(hands, wallet);
        legacy?.afterFlights(dt, landed);
    }

    // Down in the cellar, what the player does with their hands is still the browser's.
    function workHands(dt: number, { market, legacy }: Pick<TickInput, 'market' | 'legacy'>)
    {
        const { down } = places.level;
        const around   = { at: player, stores, market: down ? NOTHING_OPEN : market() };
        legacy?.beforeHands(dt);

        if (!down)
        {
            pickUp(hands, around, dt);
        }

        legacy?.afterPickUp(dt);
        putDown(hands, around, dt);
        legacy?.afterPutDown(dt);

        if (!down)
        {
            collectCash(hands, { at: player, tills, wallet }, dt);
        }

        settleHands(hands);
    }
}
