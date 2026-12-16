// One game. It keeps its own order, so the browser and Node can't put it together differently.
import { createWorld, type World } from '../vendor/koota/index';
import { moveFlights, prepareGoods } from './goods';
import { collectCash, newHands, pickUp, pocketCash, putDown, settleHands, startHands, type Hands } from './hands';
import { newWallet, type Wallet } from './money';
import { openTrade, runTrade, type Trade } from './customers';
import { newMods, type Mods } from './economy';
import { chopFish, fishFromPad, moveFish, reelIn, startFishing, workMachines, type Fishing } from './fishing';
import { growRice, harvestByHand, moveFarmer, newFarm, type Farm } from './farm';
import type { Luck } from './luck';
import { movePorter } from './porter';
import { newTakings, updTakings, type Takings } from './takings';
import { newPlaces, type Places } from './floorPlan';
import type { Spot } from './marketPlan';
import { newObstacles, type Obstacles } from './obstacles';
import { newPlayer, movePlayer, type Player } from './player';
import { moveRunners, type Crew, type MarketFacts } from './runners';
import { addStores, addTills, type Stores, type Tills } from './stores';
import type { Entity } from '../vendor/koota/index';

type Step = (dt: number) => void;

// What the browser still works out for itself, in the gaps between the steps that have moved here. Node has none of it.
export interface LegacySteps {
    beforePlayer:   Step;
    beforeHands:    Step;
    afterPickUp:    Step;
    afterPutDown:   Step;
    afterHands:     Step;
    afterReeling:   Step;
    beforeRunners:  Step;
    afterRunners:   Step;
    afterCustomers: Step;
    afterFlights:   (dt: number, landed: readonly Entity[]) => void;
}

export interface TickInput {
    // Which way the player is pressed to go, asked for when their turn comes.
    steer:    () => Spot | null;
    // Whether the market is played out: not while the player is down in the cellar.
    upstairs: boolean;
    // In the cellar with no show on: the market earns what it usually does.
    away:     boolean;
    // A scene is playing. Nobody works, and nobody new comes.
    calm:     boolean;
    // Asked for when the runners' turn comes: the steps before them may just have bought something.
    market:   () => MarketFacts;
    legacy?:  LegacySteps;
}

export interface Game {
    world:     World;
    stores:    Stores;
    tills:     Tills;
    wallet:    Wallet;
    hands:     Hands;
    mods:      Mods;
    reviews:   number[];
    takings:   Takings;
    trade:     Trade;
    fishing:   Fishing;
    farm:      Farm;
    crew:      Crew;
    places:    Places;
    player:    Player;
    obstacles: Obstacles;
    tick:      (dt: number, input: TickInput) => void;
    stop:      () => void;
}

const NOTHING_OPEN: MarketFacts = { restaurantOpen: false, counterOpen: false, sledOpen: false, fieldBuilt: false, farmerHired: false, trainingBoost: 1, crewBoost: 1 };

export function createGame(luck: Luck): Game
{
    const world = createWorld();
    prepareGoods(world);
    const stores            = addStores(world);
    const tills             = addTills(world);
    const wallet            = newWallet();
    const hands             = newHands(world);
    const places            = newPlaces();
    const obstacles         = newObstacles();
    const mods              = newMods();
    const takings           = newTakings();
    const reviews: number[] = [];
    const player            = newPlayer();
    const trade             = openTrade({ world, luck, mods, reviews, takings, places, player }, { stores, tills });
    const fishing           = startFishing({ world, luck, mods, pile: stores.pile });
    const farm              = newFarm({ world, stores, mods });
    const crew: Crew        = { world, stores, runners: [], facts: NOTHING_OPEN };

    return { world, mods, reviews, takings, trade, fishing, farm, stores, tills, wallet, hands, crew, places, player, obstacles, tick, stop: () => world.destroy() };

    function tick(dt: number, { steer, upstairs, away, calm, market, legacy }: TickInput)
    {
        fishing.time += dt;
        startHands(hands);
        updTakings(takings, { away, stage: places.stage.n, wallet }, dt);
        legacy?.beforePlayer(dt);
        movePlayer(player, { steer: steer(), surroundings: { places, obstacles } }, dt);
        workHands(dt, { market, legacy });
        legacy?.afterHands(dt);
        workFishing(dt, { upstairs, away, calm, legacy });
        legacy?.beforeRunners(dt);

        if (upstairs && !calm)
        {
            crew.facts = market();
            moveRunners(crew, dt);
            workFarm(dt);
        }

        legacy?.afterRunners(dt);

        if (upstairs)
        {
            runTrade(trade, calm, dt);
        }

        legacy?.afterCustomers(dt);
        const landed = moveFlights(world, dt);
        pocketCash(hands, wallet);
        legacy?.afterFlights(dt, landed);
    }

    function workFishing(dt: number, { upstairs, away, calm, legacy }: Pick<TickInput, 'upstairs' | 'away' | 'calm' | 'legacy'>)
    {
        if (upstairs)
        {
            moveFish(fishing, dt);
            reelIn(fishing, dt);
        }

        legacy?.afterReeling(dt);

        if (!away && !calm)
        {
            workMachines(fishing, dt);
        }

        if (upstairs && !calm)
        {
            chopFish(fishing, dt);
        }
    }

    function workFarm(dt: number)
    {
        const { farmer, porter } = farm;
        growRice(farm, dt);

        if (farmer)
        {
            moveFarmer(farm, farmer, dt);
        }

        if (porter)
        {
            movePorter(farm, porter, dt);
        }
    }

    // Down in the cellar, what the player does with their hands is still the browser's.
    function workHands(dt: number, { market, legacy }: Pick<TickInput, 'market' | 'legacy'>)
    {
        const { down } = places.level;
        const around   = { at: player, stores, market: down ? NOTHING_OPEN : market() };
        legacy?.beforeHands(dt);

        if (!down)
        {
            fishFromPad(fishing, player, dt);
            pickUp(hands, around, dt);
        }

        legacy?.afterPickUp(dt);

        if (!down)
        {
            harvestByHand(farm, hands, player, dt);
        }

        putDown(hands, around, dt);
        legacy?.afterPutDown(dt);

        if (!down)
        {
            collectCash(hands, { at: player, tills, wallet }, dt);
        }

        settleHands(hands);
    }
}
