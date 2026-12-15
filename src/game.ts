import { updAmbience } from './ambience';
import { hushWorld, updAudio } from './audio';
import { updCasino } from './casino';
import { showing, updCookButton, updShow } from './chanko';
import { updBakes } from './characters';
import { calm, COUNTERS, postCustomers, updCounter, updLeaving } from './counters';
import { updFarm } from './farm';
import { updTills } from './front';
import { updFx } from './fx';
import { updGarden } from './garden';
import { headless } from './headless';
import { updRoof } from './hall';
import { updChopper, updFish, updHooks } from './fishing';
import { updFlights } from './holder';
import { updHorizon } from './horizon';
import { updKorki } from './korki';
import { level, stage } from './layout';
import { updLooks } from './looks';
import { updMusic } from './music';
import { coinUp, updCoin } from './gong';
import { meetPlaying } from './meet';
import { offerPlaying, updOffer } from './offer';
import { updRoomTone } from './roomTone';
import { updNeeds } from './needs';
import { updPlayer } from './playerUpdate';
import { rainIntensity, updHouse } from './rain';
import { updRestaurant } from './restaurant';
import { updRice } from './rice';
import { updRing } from './ring';
import { updRingSound } from './ringSound';
import { updRunners } from './runner';
import { current, SEASON_INFO, updSeason } from './season';
import { seasonSting } from './sfx';
import { updShop } from './shop';
import { wayPlaying } from './southDoor';
import { player } from './player';
import { updPops } from './pop';
import { updSpotlight } from './spotlight';
import { staging, updLadder, updStage } from './stage';
import { updTutorial } from './tutorial';
import { toast } from './ui';
import { paused } from './uiKit';
import { updAuto, updStars } from './unlocks';
import { updBeach } from './beach';
import { updFloes } from './world';

const AWAY_STAGE_N_VALUE = 3;
const TICK_STAGE_N_VALUE = 3;

let time = 0;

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

    time += dt;

    const coin = coinUp();
    const held = offerPlaying() || coin;
    // (the balance sims leave out what only draws, moves or sounds: headless.ts)
    const live = !headless.on;

    const away  = stage.n === AWAY_STAGE_N_VALUE && level.down && !staging();
    const world = live && !away;
    updTills({ dt, away });

    advanceAdvanceUpdFish();

    function advanceAdvanceUpdFish()
    {
        if (coin)
        {
            updCoin(dt);
        }

        updPlayer(dt);

        advanceUpdFish();

        function advanceUpdFish()
        {
            if (world)
            {
                updFish(dt, time);
            }

            if (world)
            {
                updHooks(dt);
            }

            if (!held)
            {
                const advanceUpdCasino = () =>
                {
                    if (world)
                    {
                        updCasino(dt);
                    }

                    if (world)
                    {
                        updKorki(dt);
                    }

                    if (world)
                    {
                        updHouse(dt);
                    }

                    if (world)
                    {
                        updBeach(dt);
                    }

                    if (!away)
                    {
                        updAuto(dt);
                    }

                    if (world)
                    {
                        updChopper(dt);
                    }

                    if (world)
                    {
                        updRunners(dt);
                    }

                    if (world)
                    {
                        updRice(dt);
                    }

                    if (world)
                    {
                        updRestaurant(dt);
                    }

                    if (world)
                    {
                        updNeeds(dt);
                    }
                };

                advanceUpdCasino();

                if (world)
                {
                    updGarden(dt);
                }

                // stage 3: the ring under the dock, and the ladder down to it
                if (stage.n === TICK_STAGE_N_VALUE)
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

            calm.on = held;

            if (world)
            {
                COUNTERS.forEach(counter => updCounter(counter, dt));
            }

            if (world)
            {
                updLeaving(dt);
            }
        }

        advanceAdvanceSeason();

        function advanceAdvanceSeason()
        {
            if (world)
            {
                postCustomers(dt);
            }

            updStars();
            updFlights(dt);

            if (live)
            {
                updPops(dt);
            }

            if (live)
            {
                updFx(dt);
            }

            if (world)
            {
                updHorizon(dt);
            }

            if (world)
            {
                updFloes(time, player.g.position);
            }

            advanceSeason();

            function advanceSeason()
            {
                if (!held)
                {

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

                // (both levels' upgrades: the cellar's too)
                if (live)
                {
                    updLooks(dt);
                }

                if (live)
                {
                    updBakes(dt);
                }

                if (world)
                {
                    updRoof(dt, player.g.position, staging());
                }

                updOffer(dt);

                hushWorld(offerPlaying() || wayPlaying() || meetPlaying());
            }

            if (live)
            {
                updAudio(dt, player.g.position);
            }

            if (live)
            {
                updAmbience();
            }

            if (live)
            {
                updMusic(dt);
            }
        }

        if (live)
        {
            updRoomTone();
        }
    }
}
