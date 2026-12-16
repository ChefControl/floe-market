// Prices and upgrades of the game being played (src/ecs/economy.ts), for the parts that haven't moved to src/ecs.
import { boostOf, nextCost, type ModId } from './ecs/economy';
import { simulation } from './simulation';

export { FISH_PRICE, SUSHI_PRICE, PREMIUM, MODS, MOD, priced, type Mod, type ModId } from './ecs/economy';

export const { mods } = simulation;

export const boost   = (id: ModId) => boostOf(mods, id);
export const modCost = (id: ModId) => nextCost(mods, id);
