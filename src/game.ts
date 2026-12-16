import { updAmbience } from './ambience';
import { hushWorld, updAudio } from './audio';
import { updCasino } from './casino';
import { showing, updCookButton, updShow } from './chanko';
import { updBakes } from './characters';
import { drawCustomers } from './counters';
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
import { coinUp, updCoin } from './gong';
import { meetPlaying } from './meet';
import { offerPlaying, updOffer } from './offer';
import { updRoomTone } from './roomTone';
import { updNeeds } from './needs';
import { inputVec } from './input';
import { currentFight } from './fight';
import { blockCellar } from './cellar';
import { afterPickUp, afterPutDown, beforeHands, soundPocket, updPlayer } from './playerUpdate';
import { rainIntensity, updHouse } from './rain';
import { cook, drawRestaurant } from './restaurant';
import { drawFarm } from './rice';
import { updRing } from './ring';
import { updRingSound } from './ringSound';
import { drawRunners, marketFacts } from './runner';
import { current, SEASON_INFO, updSeason } from './season';
import { seasonSting } from './sfx';
import { updShop } from './shop';
import { simulation } from './simulation';
import { wayPlaying } from './southDoor';
import { player } from './player';
import { updPops } from './pop';
import { updSpotlight } from './spotlight';
import { staging, updLadder, updStage } from './stage';
import { updTutorial } from './tutorial';
import { toast } from './ui';
import { paused } from './uiKit';
import { updStars } from './unlocks';
import { updBeach } from './beach';
import { updFloes } from './world';
import type { Entity } from './vendor/koota/index';

export function tick(dt: number)
{
    // the cooking show at the pot (chanko.ts): everything holds still but the show
    if (showing())
    {
        updShow(dt);

        return;
    }

    // a dialog of the UI kit over the game, dimming it (uiKit.ts): everything waits for the player
    if (paused())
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

    simulation.tick(dt, { upstairs: world, away, calm: held, market: marketFacts, steer: inputVec, legacy: { beforePlayer, beforeHands, afterPickUp, afterPutDown, afterHands: updPlayer, afterReeling, beforeRunners, cook, afterRunners, afterCustomers, afterFlights } });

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

        advanceEnvironment();
        advanceStage();
        advanceSound();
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

        if (stage.n === CELLAR_STAGE)
        {
            updRing(dt);

            if (live)
            {
                updRingSound(dt);
            }

            updLadder(dt);
            updCookButton();
        }
    }

    function afterCustomers()
    {
        if (world)
        {
            drawCustomers(dt);
        }

        updStars();
    }

    function advanceEnvironment()
    {
        if (world)
        {
            updHorizon(dt);
            updFloes(simulation.clock.time, player.g.position);
        }

        if (held)
        {
            return;
        }

        if (updSeason(dt, player.g.position, level.down ? 1 : rainIntensity()) && !level.down)
        {
            toast(SEASON_INFO[current()].news, 'season');
            seasonSting(current());
        }

        if (world)
        {
            updFarm(dt);
        }
    }

    function advanceStage()
    {
        updStage(dt);

        if (live)
        {
            updSpotlight(dt);
        }

        updShop();

        if (!held)
        {
            updTutorial(dt);
        }

        if (live)
        {
            updLooks(dt);
            updBakes(dt);
        }

        if (world)
        {
            updRoof(dt, player.g.position, staging());
        }

        updOffer(dt);
    }

    function advanceSound()
    {
        hushWorld(offerPlaying() || wayPlaying() || meetPlaying());

        if (live)
        {
            updAudio(dt, player.g.position);
            updAmbience();
            updMusic(dt);
            updRoomTone();
        }
    }
}
