// The presents at her door: the tile they're paid for on, and how many have been left.
import { FY } from './floorPlan';
import { newPile, pileBoxes, pileUp, type GiftPile } from './giftPile';
import type { Price } from './hands';
import type { Spot } from './marketPlan';
import type { Obstacles } from './obstacles';

export const GIFT_COST = 100;

export interface Presents {
    // How many have been left so far.
    given: number;
    tile:  Price & { x: number; y: number; z: number; half: number };
    // Whether the player is standing on the tile.
    under: boolean;
    pile:  GiftPile;
    watch: { given?: () => void };
}

export const newPresents = (): Presents => ({ given: 0, tile: { x: 20.3, y: FY, z: 7.6, half: 0.7, cost: GIFT_COST, paid: 0 }, under: false, pile: newPile(), watch: {} });

export const isOnTile = ({ tile }: Presents, at: Spot) => Math.abs(at.x - tile.x) < tile.half && Math.abs(at.z - tile.z) < tile.half;

interface AtHerDoor { presents: Presents; obstacles: Obstacles }

export function givePresent(door: AtHerDoor)
{
    const { presents } = door;
    presents.tile.paid = 0;
    leavePresents(door, presents.given + 1);
    presents.watch.given?.();
}

// However many have been left by now, piled up at the wall.
export function leavePresents({ presents, obstacles }: AtHerDoor, given: number)
{
    presents.given = given;
    pileUp(presents.pile, given);
    obstacles.boxes.presents = pileBoxes(presents.pile);
}
