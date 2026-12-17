// Buying at an upgrade square: stood on it for the moment it takes, and put back where they were.
import { MOD, type ModId } from '../src/ecs/economy';
import { SHOPS } from '../src/ecs/shopPlan';
import { lookForSale } from '../src/ecs/upgrades';
import type { loadGame } from './helpers';

type Loaded = Awaited<ReturnType<typeof loadGame>>;

function standingAt(game: Loaded, { x, z }: { x: number; z: number }, act: () => boolean)
{
    const { player } = game.simulation;
    const before     = { x: player.x, z: player.z };
    Object.assign(player, { x, z });
    const isDone = act();
    Object.assign(player, before);

    return isDone;
}

export function buyMod(game: Loaded, id: ModId)
{
    const { stage, shed = false } = MOD[id];
    const square                  = SHOPS.find(shop => shop.stage === stage && shop.shed === shed)!;

    return standingAt(game, square, () => game.shop.buyMod(id));
}

export function buyAtTheBench(game: Loaded, tile: Loaded['unlocks']['tiles'][number])
{
    return standingAt(game, SHOPS[2], () => game.unlocks.buyFromMenu(tile));
}

export const tilesOnFloor = ({ simulation }: Loaded) => lookForSale(simulation.upgrades);
