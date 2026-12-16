// The presents at her door: the tile they're paid for on, and how many have been left.
import { FY } from './floorPlan';
import type { Price } from './hands';
import type { Spot } from './marketPlan';

export const GIFT_COST = 100;

export interface Presents {
    // How many have been left so far.
    given: number;
    tile:  Price & { x: number; y: number; z: number; half: number };
    // Whether the player is standing on the tile.
    under: boolean;
    watch: { given?: () => void };
}

export const newPresents = (): Presents => ({ given: 0, tile: { x: 20.3, y: FY, z: 7.6, half: 0.7, cost: GIFT_COST, paid: 0 }, under: false, watch: {} });

export const isOnTile = ({ tile }: Presents, at: Spot) => Math.abs(at.x - tile.x) < tile.half && Math.abs(at.z - tile.z) < tile.half;

export function givePresent(presents: Presents)
{
    presents.tile.paid = 0;
    presents.given++;
    presents.watch.given?.();
}
