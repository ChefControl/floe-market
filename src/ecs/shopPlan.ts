// The squares upgrades are sold at, and which one the player's on.
import { BENCH_PAD } from './cellarPlan';
import { CELLAR_STAGE, type Places, type StageN } from './floorPlan';
import { MARKET_SQUARE, SUSHI_SQUARE, type Spot } from './marketPlan';
import { isChanging, type StageShow } from './stageShow';

export const SHOP_HALF = 0.95;

// `shed` is the fertilizer's, which sells only that.
export interface ShopSquare extends Spot { stage: StageN; shed: boolean }

export const SHOPS: ShopSquare[] = [
    { ...MARKET_SQUARE, stage: 1, shed: false },
    { ...SUSHI_SQUARE, stage: 2, shed: false },
    { x: BENCH_PAD.x, z: BENCH_PAD.z, stage: CELLAR_STAGE, shed: false },
    { x: -13.6, z: 7.25, stage: 2, shed: true },
];

interface Scene { places: Places; show: StageShow }

export const isShopOpen = ({ places: { stage, shedYard, level }, show }: Scene, shop: ShopSquare) =>
    shop.stage === stage.n && !isChanging(show) && (!shop.shed || shedYard.open) && (shop.stage === CELLAR_STAGE) === level.down;

export function shopUnder(scene: Scene & { player: Spot })
{
    const { x, z } = scene.player;

    return SHOPS.find(shop => isShopOpen(scene, shop) && Math.abs(x - shop.x) < SHOP_HALF && Math.abs(z - shop.z) < SHOP_HALF) ?? null;
}
