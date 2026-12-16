// One game. It keeps its own order, so the browser and Node can't put it together differently.
import type { Entity } from '../vendor/koota/index';
import { runTrade } from './customers';
import { growRice, harvestByHand, moveFarmer, type Farm } from './farm';
import { chopFish, fishFromPad, moveFish, reelIn, workMachines } from './fishing';
import { moveFlights } from './goods';
import { collectCash, pickUp, pocketCash, putDown, settleHands, startHands } from './hands';
import type { Luck } from './luck';
import type { Spot } from './marketPlan';
import { newParts, NOTHING_OPEN, type Parts } from './parts';
import { movePlayer } from './player';
import { movePorter } from './porter';
import { runRestaurant } from './restaurant';
import { moveRunners, type MarketFacts } from './runners';
import { updTakings } from './takings';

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
    cook:           Step;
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

export interface Game extends Parts {
    tick: (dt: number, input: TickInput) => void;
    stop: () => void;
}

export function createGame(luck: Luck): Game
{
    const parts = newParts(luck);

    return { ...parts, tick: (dt, input) => tick(parts, input, dt), stop: () => parts.world.destroy() };
}

function tick(parts: Parts, input: TickInput, dt: number)
{
    const { clock, hands, player, places, obstacles, takings, wallet, trade, world } = parts;
    const { steer, upstairs, away, calm, legacy }                                    = input;
    clock.time += dt;
    startHands(hands);
    updTakings(takings, { away, stage: places.stage.n, wallet }, dt);
    legacy?.beforePlayer(dt);
    movePlayer(player, { steer: steer(), surroundings: { places, obstacles } }, dt);
    workHands(parts, input, dt);
    legacy?.afterHands(dt);
    workFishing(parts, input, dt);
    legacy?.beforeRunners(dt);
    workCrew(parts, input, dt);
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

function workCrew({ crew, farm, restaurant }: Parts, { upstairs, calm, market, legacy }: TickInput, dt: number)
{
    if (upstairs && !calm)
    {
        crew.facts = market();
        moveRunners(crew, dt);
        workFarm(farm, dt);
        runRestaurant(restaurant, legacy?.cook, dt);
    }
}

function workFarm(farm: Farm, dt: number)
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

function workFishing({ fishing, clock }: Parts, { upstairs, away, calm, legacy }: TickInput, dt: number)
{
    if (upstairs)
    {
        moveFish(fishing, clock.time, dt);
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

// Down in the cellar, what the player does with their hands is still the browser's.
function workHands(parts: Parts, { market, legacy }: TickInput, dt: number)
{
    const { places, player, stores, tills, wallet, hands, fishing } = parts;
    const { down }                                                  = places.level;
    const around                                                    = { at: player, stores, market: down ? NOTHING_OPEN : market() };
    legacy?.beforeHands(dt);

    if (!down)
    {
        fishFromPad(fishing, player, dt);
        pickUp(hands, around, dt);
    }

    legacy?.afterPickUp(dt);

    if (!down)
    {
        harvestByHand(parts, dt);
    }

    putDown(hands, around, dt);
    legacy?.afterPutDown(dt);

    if (!down)
    {
        collectCash(hands, { at: player, tills, wallet }, dt);
    }

    settleHands(hands);
}
