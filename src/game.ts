import { updAmbience } from './ambience';
import { hushWorld, updAudio } from './audio';
import { updCasino } from './casino';
import { afterCooking, beforeCooking, showing, updCookButton } from './chanko';
import { updBakes } from './characters';
import { drawCustomers } from './counters';
import { reduce as prefersLessMotion } from './doorModel';
import { updFarm } from './farm';
import { updFx } from './fx';
import { drawGarden } from './garden';
import { headless } from './headless';
import { updRoof } from './hall';
import { drawBlock, drawFish, drawHarpoon, drawHooks } from './fishing';
import { drawGoods, updArcs } from './holder';
import { updHorizon } from './horizon';
import { updKorki } from './korki';
import { CELLAR_STAGE, level, stage } from './layout';
import { updLooks } from './looks';
import { updMusic } from './music';
import { cardUp, coinUp, updCoin } from './gong';
import { meetPlaying } from './meet';
import { listening, offerPlaying, readyOffer, updOffer } from './offer';
import { updRoomTone } from './roomTone';
import { updNeeds } from './needs';
import { buyHeld, inputVec } from './input';
import { currentFight } from './fight';
import { blockCellar } from './cellar';
import { afterPickUp, afterPutDown, beforeHands, beforePaying, soundPocket, updPlayer } from './playerUpdate';
import { rainIntensity, updHouse } from './rain';
import { drawRestaurant } from './restaurant';
import { updCroupier } from './rouletteTable';
import { drawFarm } from './rice';
import { drawClub, drawPastClub, drawRing } from './ring';
import { updRingSound } from './ringSound';
import { drawRunners } from './runner';
import { current, drawSeason, SEASON_INFO } from './season';
import { seasonSting } from './sfx';
import { updShop } from './shop';
import { simulation } from './simulation';
import { wayPlaying } from './southDoor';
import { player } from './player';
import { updPops } from './pop';
import { updSpotlight } from './spotlight';
import { staging } from './stage';
import { drawShow } from './stageScenes';
import { readyLessons } from './tutorial';
import { toast } from './ui';
import { paused } from './uiKit';
import { updBeach } from './beach';
import { updFloes } from './world';
import type { Entity } from './vendor/koota/index';

export function tick(dt: number)
{
    // a dialog of the UI kit over the game, dimming it (uiKit.ts): everything waits for the player, but the cooking show
    if (paused() && !showing())
    {
        return;
    }

    advanceGame(dt);
}

function advanceGame(dt: number)
{

    const coin = coinUp();
    const held = offerPlaying() || coin;
    // (the balance sims leave out what only draws, moves or sounds: headless.ts)
    const live = !headless.on;

    const away      = stage.n === CELLAR_STAGE && level.down && !staging();
    const world     = live && !away;
    const crewWorks = world && !held;

    simulation.tick(dt, { upstairs: world, away, calm: held, steer: inputVec, buying: buyHeld, hurry: prefersLessMotion, reading: cardUp, listening, drawing: { beforeCooking, afterCooking, beforePlayer, beforeHands, afterPickUp, afterPutDown, beforePaying, afterHands: updPlayer, afterReeling, afterCasino, beforeRunners, afterRunners, ...CELLAR_STEPS, afterCustomers, afterFlights, afterSeasons, afterShow, afterLessons, afterOffer } });

    function beforePlayer()
    {
        if (coin)
        {
            updCoin(dt);
        }

        if (level.down)
        {
            const { rice, fish, mush } = currentFight().lines;
            blockCellar({ rice: rice.n, fish: fish.n, mush: mush.n });
        }
    }

    function beforeRunners()
    {
        if (held)
        {
            return;
        }

        if (!away)
        {
            drawHarpoon(dt);
        }

        if (world)
        {
            drawBlock();
        }
    }

    function afterRunners()
    {
        if (crewWorks)
        {
            drawRunners(dt);
        }

        if (!held)
        {
            workAfterRunners();
        }

    }

    function afterFlights(_: number, landed: readonly Entity[])
    {
        drawGoods(landed);
        updArcs(dt);
        soundPocket();

        if (live)
        {
            updPops(dt);
            updFx(dt);
        }

        if (world)
        {
            updHorizon(dt);
            updFloes(simulation.clock.time, player.g.position);
        }
    }

    function afterShow()
    {
        drawShow();
        advanceStage();
    }

    function afterReeling()
    {
        if (world)
        {
            drawFish(dt);
            drawHooks(dt);
        }

        if (crewWorks)
        {
            updCasino(dt);
        }
    }

    function afterCasino()
    {
        if (crewWorks)
        {
            updCroupier(dt);
            updKorki(dt);
            updHouse(dt);
            updBeach(dt);
        }
    }

    function workAfterRunners()
    {
        if (world)
        {
            drawFarm(dt);
            drawRestaurant(dt);
            updNeeds(dt);
            drawGarden(dt);
        }

    }

    function afterCustomers()
    {
        if (stage.n === CELLAR_STAGE && !held)
        {
            updCookButton();
        }

        if (world)
        {
            drawCustomers(dt);
        }
    }

    function afterSeasons()
    {
        if (held)
        {
            return;
        }

        drawSeason(dt, player.g.position, level.down ? 1 : rainIntensity());

        if (world)
        {
            updFarm(dt);
        }
    }

    function advanceStage()
    {
        if (live)
        {
            updSpotlight(dt);
        }

        updShop();

        if (!held)
        {
            readyLessons(dt);
        }
    }

    function afterLessons()
    {
        if (live)
        {
            updLooks(dt);
            updBakes(dt);
        }

        if (world)
        {
            updRoof(dt, player.g.position, staging());
        }

        readyOffer(dt);
    }

    function afterOffer()
    {
        updOffer(dt);
        advanceSound(dt);
    }
}

simulation.season.watch.turned = () =>
{
    if (!level.down)
    {
        toast(SEASON_INFO[current()].news, 'season');
        seasonSting(current());
    }
};

function advanceSound(dt: number)
{
    hushWorld(offerPlaying() || wayPlaying() || meetPlaying());

    if (!headless.on)
    {
        updAudio(dt, player.g.position);
        updAmbience();
        updMusic(dt);
        updRoomTone();
    }
}

// The cellar is drawn in three goes, around what the club decides in between.
const inCellarStage = (draw: (dt: number) => void) => (dt: number) =>
{
    if (stage.n === CELLAR_STAGE)
    {
        draw(dt);
    }
};

const CELLAR_STEPS = { afterCellar: inCellarStage(drawRing), afterTables: inCellarStage(drawClub), afterClub: inCellarStage(finishCellar) };

function finishCellar(dt: number)
{
    drawPastClub(dt);

    if (!headless.on)
    {
        updRingSound(dt);
    }
}
