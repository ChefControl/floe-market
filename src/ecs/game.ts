// One game. It keeps its own order, so the browser and Node can't put it together differently.
import { setUpBeach } from './beachPlan';
import { blockCellar, swingFlap } from './cellarBoxes';
import { runCasino } from './casino';
import { sailIn } from './casinoBoat';
import { workBelow } from './cellarHands';
import { runCellar } from './cellarTurn';
import { runChampagne } from './champagne';
import { scoopChips } from './chips';
import { shortenSteps } from './closeness';
import { runClubTables } from './clubTables';
import { callForBook, isInScene, meetHosts, runClubWay } from './clubWay';
import { runCooking } from './cooking';
import { runTrade } from './customers';
import { growRice, harvestByHand, moveFarmer, type Farm } from './farm';
import { chopFish, fishFromPad, moveFish, reelIn, workMachines } from './fishing';
import { ringRate } from './finish';
import { moveFlights, type Goods } from './goods';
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
import { isBelow, isHeldUp } from './pauses';
import { movePlayer } from './player';
import { movePorter } from './porter';
import { lookUnderfoot, payUnderfoot } from './purchase';
import { runRestaurant } from './restaurant';
import { showResult } from './resultCard';
import { runRestroom } from './restroom';
import { moveRunners } from './runners';
import { moveShow } from './stageChange';
import { isChanging } from './stageShow';
import { updTakings } from './takings';
import { openByRating } from './upgrades';

type Step = (dt: number) => void;

// What the browser draws between the steps, as each of them has left things. Node has none of it.
export interface DrawingSteps {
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
    afterFlights:   (dt: number, landed: readonly Goods[]) => void;
    afterSeasons:   Step;
    afterShow:      Step;
    afterLessons:   Step;
    afterOffer:     Step;
}

// What only the player, or their screen, can say.
export interface TickInput {
    // Which way the player is pressed to go, asked for when their turn comes.
    steer:          () => Spot | null;
    // Whether they're holding Buy, asked for when it's time to pay.
    buying:         () => boolean;
    // Whether they prefer less motion, asked for while something grand plays.
    hurry:          () => boolean;
    // Whether the lesson is where they can see it.
    sees:           () => boolean;
    // Whether nothing is open in front of them, asked when somebody wants a word with them.
    listening:      () => boolean;
    // To measure the cellar alone.
    withoutMarket?: boolean;
    drawing?:       DrawingSteps;
}

interface Turn extends TickInput {
    // Whether the market is played out: not while the player is down in the cellar.
    upstairs: boolean;
    away:     boolean;
    calm:     boolean;
}

export interface Game extends Parts {
    tick: (dt: number, input: TickInput) => void;
}

export function createGame(luck: Luck): Game
{
    const parts = newParts(luck);

    return { ...parts, tick: (dt, input) => tick(parts, input, dt) };
}

function tick(parts: Parts, input: TickInput, dt: number)
{
    if (parts.cooking.show)
    {
        playShow(parts, input, dt);
    }
    else
    {
        const away = isBelow(parts);
        playGame(parts, { ...input, away, upstairs: !away && !input.withoutMarket, calm: isHeldUp(parts) }, dt);
    }
}

// Everything holds still but the cooking game at the pot.
function playShow({ cooking }: Parts, { drawing }: TickInput, dt: number)
{
    drawing?.beforeCooking(dt);
    runCooking(cooking, dt);
    drawing?.afterCooking(dt);
}

function playGame(parts: Parts, input: Turn, dt: number)
{
    const { trade, upgrades }         = parts;
    const { upstairs, calm, drawing } = input;
    startTick(parts, input, dt);
    playPlayer(parts, input, dt);
    workFishing(parts, input, dt);
    drawing?.beforeRunners(dt);
    workCrew(parts, input, dt);
    drawing?.afterRunners(dt);
    workCellar(parts, input, dt);

    if (upstairs)
    {
        runTrade(trade, calm, dt);
    }

    drawing?.afterCustomers(dt);
    openByRating(upgrades);
    landGoods(parts, input, dt);
    playScenes(parts, input, dt);
}

// The stage changing, the lessons, and Mr. Fugu with his offer.
function playScenes(parts: Parts, input: Turn, dt: number)
{
    const { calm, drawing } = input;
    moveShow(parts, input.hurry, dt);
    drawing?.afterShow(dt);

    if (!calm)
    {
        runLessons(parts, input.sees, dt);
    }

    drawing?.afterLessons(dt);
    runOffer(parts, input.listening, dt);
    drawing?.afterOffer(dt);
}

function startTick(parts: Parts, { away, buying, drawing }: Turn, dt: number)
{
    const { clock, hands, takings, places, wallet } = parts;
    clock.time += dt;
    startHands(hands);
    updTakings(takings, { away, stage: places.stage.n, wallet }, dt);
    runCoin(parts, buying, dt);
    drawing?.beforePlayer(dt);
}

function playPlayer(parts: Parts, input: Turn, dt: number)
{
    const { player, places, obstacles } = parts;

    if (places.level.down)
    {
        blockCellar(parts);
    }

    movePlayer(player, { steer: input.steer(), surroundings: { places, obstacles } }, dt);
    workHands(parts, input, dt);
    buyUnderfoot(parts, input, dt);
    input.drawing?.afterHands(dt);
}

function workCellar(parts: Parts, input: Turn, dt: number)
{
    if (input.calm)
    {
        return;
    }

    runCellar(parts.cellar, parts, dt);
    swingFlap(parts, dt);
    input.drawing?.afterCellar(dt);
    workClub(parts, input, dt);
    moveLadder(parts, dt);
}

function workClub(parts: Parts, { drawing }: Turn, dt: number)
{
    const { clubWay, club, casino, cellar, places } = parts;
    const isOn                                      = places.stage.n === CELLAR_STAGE && cellar.doing !== 'resting';
    const isInTheClub                               = isInScene(clubWay);

    if (isOn && !clubWay.scene)
    {
        shortenSteps(parts, dt);
        callForBook(parts);
        runClubTables(club, { visit: casino.visits.n, sitsOut: !!clubWay.meeting }, dt);
        meetHosts(parts);
    }

    drawing?.afterTables(dt);

    if (isOn)
    {
        runClubWay(parts, dt);
    }

    if (places.stage.n === CELLAR_STAGE && !isInTheClub)
    {
        showResult(cellar, dt * ringRate(cellar.fight), dt);
    }

    drawing?.afterClub(dt);
    moveKnocked(parts, dt);
}

function landGoods({ air, restaurant, hands, wallet, season }: Parts, { calm, drawing }: Turn, dt: number)
{
    const landed = moveFlights(air, dt);
    startSlicing(restaurant);
    pocketCash(hands, wallet);
    drawing?.afterFlights(dt, landed);

    if (!calm)
    {
        runSeasons(season, dt);
    }

    drawing?.afterSeasons(dt);
}

function buyUnderfoot(parts: Parts, { buying, drawing }: Turn, dt: number)
{
    lookUnderfoot(parts);
    drawing?.beforePaying(dt);
    payUnderfoot(parts, buying, dt);
}

function workCrew({ crew, farm, restaurant }: Parts, { upstairs, calm }: Turn, dt: number)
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

function workFishing(parts: Parts, input: Turn, dt: number)
{
    const { fishing, clock, places }               = parts;
    const { upstairs, away, calm, steer, drawing } = input;

    if (upstairs)
    {
        moveFish(fishing, clock.time, dt);
        reelIn(fishing, dt);
    }

    if (upstairs && !calm && places.casinoBoat.open)
    {
        runChampagne(parts.casino, dt);
        runRestroom(parts, steer, dt);
        bringBoatIn(parts, input, dt);
    }

    drawing?.afterReeling(dt);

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

// At once for who'd rather have less motion, or when the stage changes round it.
function bringBoatIn({ casino, show }: Parts, { hurry }: Turn, dt: number)
{
    sailIn(casino, hurry() || isChanging(show) ? Infinity : dt);
}

// The casino, her house and the beach.
function passTheTime(parts: Parts, { upstairs, calm, drawing }: Turn, dt: number)
{
    const isOn = upstairs && !calm;

    if (isOn)
    {
        runCasino(parts.casino, dt);
        cryAtHome(parts.home, parts.player, dt);
        moveRally(parts, dt);
        setUpBeach(parts);
    }

    drawing?.afterCasino(dt);

    // (the ball's hit from where it was drawn)
    if (isOn)
    {
        settleRally(parts, dt);
    }
}

function workHands(parts: Parts, { drawing }: Turn, dt: number)
{
    const { places, player, tills, wallet, hands, fishing, cellar } = parts;
    const { down }                                                  = places.level;
    drawing?.beforeHands(dt);

    if (down)
    {
        workBelow(cellar, dt);
    }
    else
    {
        fishFromPad(fishing, player, dt);
        pickUp(hands, parts, dt);
    }

    drawing?.afterPickUp(dt);

    if (!down)
    {
        harvestByHand(parts, dt);
    }

    putDown(hands, parts, dt);
    drawing?.afterPutDown(dt);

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
