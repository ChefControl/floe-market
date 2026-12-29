import { CRATES, CROCK, DONABE, POTS, SHELF, SHOWCASE, STEAMERS, TANSU } from '../ecs/cellarFurniture';
import { BENCH } from '../ecs/cellarPlan';
import { quietly } from '../kit';
import { CELLAR_Y, CRAFT } from '../layout';
import { copyOf } from '../models';
import { castAsOne, castNone, placed, still } from '../models/places';
import type { XZ } from '../util';
import { ledgerCover, notice, stamps } from './words';

const COUNTER_TOP  = 0.85;
const CHEST_TOP    = 0.76;
const NOTICE_UP    = 1.75;
const RACK_X       = CRAFT.x0 + 0.08;
const RAILS_FRONT  = 0.035;
const NEAR_HALF    = 0.5;
const NOTICE_ALONG = 0.3;
const CAT          = { x: TANSU.x + 0.22, z: TANSU.z + 0.05 };

export const shopGoods = () => quietly(() =>
{
    const crates = put('porcelainCrates', CRATES);
    const things = put('counterThings', { x: BENCH.x, z: BENCH.z + NEAR_HALF }, COUNTER_TOP);
    const board  = put('fireNotice', { x: RACK_X + RAILS_FRONT, z: BENCH.z + NOTICE_ALONG }, NOTICE_UP);
    const cat    = put('luckyCat', CAT, CHEST_TOP);
    const words  = [stamps(crates), ledgerCover(things), notice(board)];

    return [castAsOne(still([...furniture(), crates])), castNone(still([things, board, cat])), ...words];
});

const furniture = () => [
    put('cookwareCounter', BENCH),
    put('cookwareRack', { x: RACK_X, z: BENCH.z }),
    put('crockeryShelves', SHELF),
    put('foodShowcase', SHOWCASE),
    put('shopSteamers', STEAMERS),
    put('donabePots', DONABE),
    put('utensilCrock', CROCK),
    put('shopStockpots', POTS),
    put('tansuChest', TANSU),
];

const put = (name: string, { x, z }: XZ, up = 0) => placed(copyOf(name), { x, y: CELLAR_Y + up, z });
