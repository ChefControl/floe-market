// One simulation step for everything in the world. main.ts adds the camera and rendering on top;
// tests call tick() directly to drive the game without a render loop.
import { updAmbience } from './ambience';
import { hushWorld, updAudio } from './audio';
import { updCasino } from './casino';
import { showing, updCookButton, updShow } from './chanko';
import { updBakes } from './characters';
import { traffic, postCustomers } from './counters';
import { updFarm } from './farm';
import { updFx } from './fx';
import { updGarden } from './garden';
import { headless } from './headless';
import { updRoof } from './hall';
import { fleet } from './fishing';
import { drawFlight } from './holder';
import { updHorizon } from './horizon';
import { updKorki } from './korki';
import { level } from './layout';
import { updLooks } from './looks';
import { updMusic } from './music';
import { coinUp, updCoin } from './gong';
import { meetPlaying } from './meet';
import { offerPlaying, updOffer } from './offer';
import { updRoomTone } from './roomTone';
import { updNeeds } from './needs';
import { updPlayer } from './playerUpdate';
import { rainK, updHouse } from './rain';
import { updRestaurant } from './restaurant';
import { updRice } from './rice';
import { updRing } from './ring';
import { updRingSound } from './ringSound';
import { inputVec } from './input';
import { crew } from './runner';
import { current, SEASON_INFO, drawSeason } from './season';
import { seasonSting } from './sfx';
import { updShop } from './shop';
import { wayPlaying } from './southDoor';
import { playerPosition } from './player';
import { updPops } from './pop';
import { updSpotlight } from './spotlight';
import { staging, updLadder, updStage } from './stage';
import { updTutorial } from './tutorial';
import { toast } from './ui';
import { paused } from './uiKit';
import { updAuto, updStars } from './unlocks';
import { updBeach } from './beach';
import { updFloes } from './world';

import { gameSession } from './ecs/session';
import { simulate } from './ecs/simulation';
import { player } from './player';

// The browser owns the view adapters for the lifetime of this page.
gameSession().reducedMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const tick = simulate(gameSession(), {
  showing,
  show: updShow,
  paused,
  coinUp,
  offerPlaying,
  staging,
  accelerated: () => headless.on,
  actor: player.entity!,
  coin: updCoin,
  player: updPlayer,
  fleet,
  input: inputVec,
  casino: updCasino,
  korki: updKorki,
  house: updHouse,
  beach: updBeach,
  auto: updAuto,
  crew,
  rice: updRice,
  restaurant: updRestaurant,
  needs: updNeeds,
  garden: updGarden,
  cellar(dt, live) {
    updRing(dt);
    if (live) updRingSound(dt);
    updLadder(dt);
    updCookButton();
  },
  traffic,
  postCustomers,
  stars: () => updStars(),
  flightView: drawFlight,
  effects(dt) {
    updPops(dt);
    updFx(dt);
  },
  scenery(dt, time) {
    updHorizon(dt);
    updFloes(time, playerPosition);
  },
  season(dt, turn, blending) {
    drawSeason(dt, playerPosition, level.down ? 1 : rainK, turn, blending);
    if (turn && !level.down) {
      toast(SEASON_INFO[current()].news, 'season');
      seasonSting(current());
    }
  },
  farm: updFarm,
  stage: updStage,
  spotlight: updSpotlight,
  shop: () => updShop(),
  tutorial: updTutorial,
  looks(dt) {
    updLooks(dt);
    updBakes(dt);
  },
  roof(dt) {
    updRoof(dt, playerPosition, staging());
  },
  offer(dt) {
    updOffer(dt);
    hushWorld(offerPlaying() || wayPlaying() || meetPlaying());
  },
  audio(dt) {
    updAudio(dt, playerPosition);
    updAmbience();
    updMusic(dt);
    updRoomTone();
  },
});
