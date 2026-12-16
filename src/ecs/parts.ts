// Everything one game is made of, before it runs. What happens to it each tick is in game.ts.
import { createWorld, type World } from '../vendor/koota/index';
import { openTrade, type Trade } from './customers';
import { newMods, type Mods } from './economy';
import { newFarm, type Farm } from './farm';
import { startFishing, type Fishing } from './fishing';
import { newPlaces, type Places } from './floorPlan';
import { prepareGoods } from './goods';
import { newHands, type Hands } from './hands';
import type { Luck } from './luck';
import { newWallet, type Wallet } from './money';
import { newObstacles, type Obstacles } from './obstacles';
import { newPlayer, type Player } from './player';
import { newRestaurant, type Restaurant } from './restaurant';
import type { Crew, MarketFacts } from './runners';
import { addStores, addTills, type Stores, type Tills } from './stores';
import { newTakings, type Takings } from './takings';

export const NOTHING_OPEN: MarketFacts = { restaurantOpen: false, counterOpen: false, sledOpen: false, fieldBuilt: false, farmerHired: false, trainingBoost: 1, crewBoost: 1 };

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
    obstacles: Obstacles;
}

export interface Parts extends Base {
    trade:      Trade;
    fishing:    Fishing;
    farm:       Farm;
    restaurant: Restaurant;
    crew:       Crew;
}

export function newParts(luck: Luck): Parts
{
    const base                                 = newBase(luck);
    const { world, stores, tills, mods }       = base;
    const { reviews, takings, places, player } = base;

    return {
        ...base,
        trade:      openTrade({ world, luck, mods, reviews, takings, places, player }, { stores, tills }),
        fishing:    startFishing({ world, luck, mods, pile: stores.pile }),
        farm:       newFarm({ world, stores, mods }),
        restaurant: newRestaurant({ world, luck, mods, reviews, takings, places, register: tills.register }),
        crew:       { world, stores, runners: [], facts: NOTHING_OPEN },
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
        obstacles: newObstacles(),
    };
}
