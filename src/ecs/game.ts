// One game. It keeps its own order, so the browser and Node can't put it together differently.
import type { Entity } from '../vendor/koota/index';
import { runCasino } from './casino';
import { workBelow } from './cellarHands';
import { runCellar } from './cellarTurn';
import { runChampagne } from './champagne';
import { scoopChips } from './chips';
import { shortenSteps } from './closeness';
import { runClubTables } from './clubTables';
import { callForBook, meetHosts, runClubWay } from './clubWay';
import { runCooking } from './cooking';
import { runTrade } from './customers';
import { growRice, harvestByHand, moveFarmer, type Farm } from './farm';
import { chopFish, fishFromPad, moveFish, reelIn, workMachines } from './fishing';
import { moveFlights } from './goods';
import { moveKnocked, runCoin } from './gong';
import { collectCash, pickUp, pocketCash, putDown, settleHands, startHands } from './hands';
import { cryAtHome } from './home';
import { moveLadder } from './ladder';
import { CELLAR_STAGE } from './floorPlan';
import { runLessons } from './lessons';
import type { Luck } from './luck';
import type { Spot } from './marketPlan';
import { newParts, type Parts } from './parts';
import { moveRally, settleRally } from './rally';
import { runSeasons } from './season';
import { startSlicing } from './kitchen';
import { runOffer } from './offer';
import { movePlayer } from './player';
import { movePorter } from './porter';
import { lookUnderfoot, payUnderfoot } from './purchase';
import { runRestaurant } from './restaurant';
import { runRestroom } from './restroom';
import { moveRunners } from './runners';
import { moveShow } from './stageChange';
import { updTakings } from './takings';
import { openByRating } from './upgrades';

type Step = (dt: number) => void;

// What the browser still works out for itself, in the gaps between the steps that have moved here. Node has none of it.
export interface LegacySteps {
    beforeCooking:  Step;
    afterCooking:   Step;
    beforePlayer:   Step;
    beforeHands:    Step;
    afterPickUp:    Step;
    afterPutDown:   Step;
    beforePaying:   Step;
    afterHands:     Step;
    afterReeling:   Step;
    afterCasino:    Step;
    beforeRunners:  Step;
    afterRunners:   Step;
    afterCellar:    Step;
    afterTables:    Step;
    afterClub:      Step;
    afterCustomers: Step;
    afterFlights:   (dt: number, landed: readonly Entity[]) => void;
    afterSeasons:   Step;
    afterShow:      Step;
    afterLessons:   Step;
    afterOffer:     Step;
}

export interface TickInput {
    // Which way the player is pressed to go, asked for when their turn comes.
    steer:     () => Spot | null;
    // Whether the market is played out: not while the player is down in the cellar.
    upstairs:  boolean;
    // In the cellar with no show on: the market earns what it usually does.
    away:      boolean;
    // A scene is playing. Nobody works, and nobody new comes.
    calm:      boolean;
    // Whether they're holding Buy, asked for when it's time to pay.
    buying:    () => boolean;
    // Whether they prefer less motion, asked for while a stage changes.
    hurry:     () => boolean;
    // Whether the player has a card up to read, asked when somebody in the cellar wants them.
    reading:   () => boolean;
    // Whether nothing else has the player's attention, asked when somebody wants a word with them.
    listening: () => boolean;
    legacy?:   LegacySteps;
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
    if (parts.cooking.show)
    {
        playShow(parts, input, dt);
    }
    else
    {
        playGame(parts, input, dt);
    }
}

// Everything holds still but the cooking game at the pot.
function playShow({ cooking }: Parts, { legacy }: TickInput, dt: number)
{
    legacy?.beforeCooking(dt);
    runCooking(cooking, dt);
    legacy?.afterCooking(dt);
}

function playGame(parts: Parts, input: TickInput, dt: number)
{
    const { trade, upgrades }        = parts;
    const { upstairs, calm, legacy } = input;
    startTick(parts, input, dt);
    playPlayer(parts, input, dt);
    workFishing(parts, input, dt);
    legacy?.beforeRunners(dt);
    workCrew(parts, input, dt);
    legacy?.afterRunners(dt);
    workCellar(parts, input, dt);

    if (upstairs)
    {
        runTrade(trade, calm, dt);
    }

    legacy?.afterCustomers(dt);
    openByRating(upgrades);
    landGoods(parts, input, dt);
    playScenes(parts, input, dt);
}

// The stage changing, the lessons, and Mr. Fugu with his offer.
function playScenes(parts: Parts, input: TickInput, dt: number)
{
    const { calm, legacy } = input;
    moveShow(parts, input.hurry, dt);
    legacy?.afterShow(dt);

    if (!calm)
    {
        runLessons(parts, input.reading);
    }

    legacy?.afterLessons(dt);
    runOffer(parts, input.listening, dt);
    legacy?.afterOffer(dt);
}

function startTick(parts: Parts, { away, buying, legacy }: TickInput, dt: number)
{
    const { clock, hands, takings, places, wallet } = parts;
    clock.time += dt;
    startHands(hands);
    updTakings(takings, { away, stage: places.stage.n, wallet }, dt);
    runCoin(parts, buying, dt);
    legacy?.beforePlayer(dt);
}

function playPlayer(parts: Parts, input: TickInput, dt: number)
{
    const { player, places, obstacles } = parts;
    movePlayer(player, { steer: input.steer(), surroundings: { places, obstacles } }, dt);
    workHands(parts, input, dt);
    buyUnderfoot(parts, input, dt);
    input.legacy?.afterHands(dt);
}

function workCellar(parts: Parts, input: TickInput, dt: number)
{
    if (input.calm)
    {
        return;
    }

    runCellar(parts.cellar, parts, dt);
    input.legacy?.afterCellar(dt);
    workClub(parts, input, dt);
    moveLadder(parts, dt);
}

function workClub(parts: Parts, { reading, legacy }: TickInput, dt: number)
{
    const { clubWay, club, casino, cellar, places } = parts;
    const isOn                                      = places.stage.n === CELLAR_STAGE && cellar.doing !== 'resting';

    if (isOn && !clubWay.scene)
    {
        shortenSteps(parts, dt);
        callForBook(parts, reading);
        runClubTables(club, { visit: casino.visits.n, sitsOut: !!clubWay.meeting }, dt);
        meetHosts(parts, reading);
    }

    legacy?.afterTables(dt);

    if (isOn)
    {
        runClubWay(parts, reading, dt);
    }

    legacy?.afterClub(dt);
    moveKnocked(parts, dt);
}

function landGoods({ world, restaurant, hands, wallet, season }: Parts, { calm, legacy }: TickInput, dt: number)
{
    const landed = moveFlights(world, dt);
    startSlicing(restaurant);
    pocketCash(hands, wallet);
    legacy?.afterFlights(dt, landed);

    if (!calm)
    {
        runSeasons(season, dt);
    }

    legacy?.afterSeasons(dt);
}

function buyUnderfoot(parts: Parts, { buying, legacy }: TickInput, dt: number)
{
    lookUnderfoot(parts);
    legacy?.beforePaying(dt);
    payUnderfoot(parts, buying, dt);
}

function workCrew({ crew, farm, restaurant }: Parts, { upstairs, calm }: TickInput, dt: number)
{
    if (upstairs && !calm)
    {
        moveRunners(crew, dt);
        workFarm(farm, dt);
        runRestaurant(restaurant, dt);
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

function workFishing(parts: Parts, input: TickInput, dt: number)
{
    const { fishing, clock, places }              = parts;
    const { upstairs, away, calm, steer, legacy } = input;

    if (upstairs)
    {
        moveFish(fishing, clock.time, dt);
        reelIn(fishing, dt);
    }

    if (upstairs && !calm && places.casinoBoat.open)
    {
        runChampagne(parts.casino, dt);
        runRestroom(parts, steer, dt);
    }

    legacy?.afterReeling(dt);

    passTheTime(parts, input, dt);

    if (!away && !calm)
    {
        workMachines(fishing, dt);
    }

    if (upstairs && !calm)
    {
        chopFish(fishing, dt);
    }
}

// The casino, her house and the beach.
function passTheTime(parts: Parts, { upstairs, calm, legacy }: TickInput, dt: number)
{
    const isOn = upstairs && !calm;

    if (isOn)
    {
        runCasino(parts.casino, dt);
        cryAtHome(parts.home, parts.player, dt);
        moveRally(parts, dt);
    }

    legacy?.afterCasino(dt);

    // (the ball's hit from where it was drawn)
    if (isOn)
    {
        settleRally(parts, dt);
    }
}

function workHands(parts: Parts, { legacy }: TickInput, dt: number)
{
    const { places, player, tills, wallet, hands, fishing, cellar } = parts;
    const { down }                                                  = places.level;
    legacy?.beforeHands(dt);

    if (down)
    {
        workBelow(cellar, dt);
    }
    else
    {
        fishFromPad(fishing, player, dt);
        pickUp(hands, parts, dt);
    }

    legacy?.afterPickUp(dt);

    if (!down)
    {
        harvestByHand(parts, dt);
    }

    putDown(hands, parts, dt);
    legacy?.afterPutDown(dt);

    if (down)
    {
        scoopChips(cellar, dt);
    }
    else
    {
        collectCash(hands, { at: player, tills, wallet }, dt);
    }

    settleHands(hands);
}
