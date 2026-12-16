// Everything one game is made of, before it runs. What happens to it each tick is in game.ts.
import { createWorld, type World } from '../vendor/koota/index';
import { newCasino, type Casino } from './casino';
import { newCellar, type Cellar } from './cellar';
import { newClubTables, type ClubTables } from './clubTables';
import { newClubWay, type ClubWay } from './clubWay';
import { newCooking, type Cooking } from './cooking';
import { openTrade, type Trade } from './customers';
import { newMods, type Mods } from './economy';
import { newFarm, type Farm } from './farm';
import { startFishing, type Fishing } from './fishing';
import { newPlaces, type Places } from './floorPlan';
import { prepareGoods } from './goods';
import { newGong, type Gong } from './gong';
import { newHands, type Hands } from './hands';
import { newHome, type Home } from './home';
import { newLadder, type Ladder } from './ladder';
import { newLessons, type Lessons } from './lessons';
import type { Luck } from './luck';
import { newWallet, type Wallet } from './money';
import { newObstacles, type Obstacles } from './obstacles';
import { isTaken, newOffer, type Offer } from './offer';
import { newPlayer, type Player } from './player';
import { newPresents, type Presents } from './presents';
import { newRestaurant, type Restaurant } from './restaurant';
import { newRally, type Rally } from './rally';
import type { Crew } from './runners';
import { newSeasons, type Seasons } from './season';
import { addStores, addTills, type Stores, type Tills } from './stores';
import { newShow, type StageShow } from './stageShow';
import { newTakings, type Takings } from './takings';
import { newUpgrades, type Upgrades } from './upgrades';

interface Base {
    // Seconds played since the game was opened.
    clock:     { time: number };
    luck:      Luck;
    world:     World;
    stores:    Stores;
    tills:     Tills;
    wallet:    Wallet;
    hands:     Hands;
    mods:      Mods;
    reviews:   number[];
    takings:   Takings;
    places:    Places;
    player:    Player;
    season:    Seasons;
    obstacles: Obstacles;
}

export interface Parts extends Base {
    trade:      Trade;
    fishing:    Fishing;
    farm:       Farm;
    restaurant: Restaurant;
    crew:       Crew;
    show:       StageShow;
    casino:     Casino;
    cellar:     Cellar;
    gong:       Gong;
    cooking:    Cooking;
    clubWay:    ClubWay;
    club:       ClubTables;
    ladder:     Ladder;
    offer:      Offer;
    lessons:    Lessons;
    upgrades:   Upgrades;
    presents:   Presents;
    home:       Home;
    rally:      Rally;
}

export function newParts(luck: Luck): Parts
{
    const base                                 = newBase(luck);
    const { world, stores, tills, mods }       = base;
    const { reviews, takings, places, player } = base;
    const trade                                = openTrade({ world, luck, mods, reviews, takings, places, player }, { stores, tills });
    const farm                                 = newFarm({ world, stores, mods });
    const restaurant                           = newRestaurant({ world, luck, mods, reviews, takings, places, stores, register: tills.register, kiosk: trade.counters.takeout });

    const show   = newShow();
    const offer  = newOffer();
    const cellar = newCellar(base);

    return {
        ...base, trade, farm, restaurant, show, cellar, offer,
        cooking:  newCooking(luck, cellar),
        gong:     newGong(),
        clubWay:  newClubWay(),
        club:     newClubTables(cellar, luck),
        lessons:  newLessons(),
        ladder:   newLadder(),
        upgrades: newUpgrades({ places, reviews, show, cellar, offerTaken: () => isTaken(offer) }),
        presents: newPresents(),
        home:     newHome(),
        rally:    newRally(),
        casino:   newCasino({ luck, places, player, wallet: base.wallet }),
        fishing:  startFishing({ world, luck, mods, pile: stores.pile }),
        crew:     { world, stores, runners: [], mods, tills, farm, restaurant },
    };
}

function newBase(luck: Luck): Base
{
    const world = createWorld();
    prepareGoods(world);

    return {
        clock:     { time: 0 },
        luck,
        world,
        stores:    addStores(world),
        tills:     addTills(world),
        wallet:    newWallet(),
        hands:     newHands(world),
        mods:      newMods(),
        reviews:   [],
        takings:   newTakings(),
        places:    newPlaces(),
        player:    newPlayer(),
        season:    newSeasons(),
        obstacles: newObstacles(),
    };
}
