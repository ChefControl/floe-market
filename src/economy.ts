import { Upgrades } from './ecs/progress';
import { gameWorld } from './ecs/session';
import {multiplier,nextCost,type ModId} from './ecs/economy';
export * from './ecs/economy';
/** Levels bought of each. */
export const mods: Record<ModId, number> = gameWorld().get(Upgrades)!;

/** How much an upgrade multiplies its effect by now (1 before the first level). */
export const boost=(id:ModId)=>multiplier(id,mods[id]);
export const modCost=(id:ModId)=>nextCost(id,mods[id]);
/** A base price times multipliers, in whole dollars. */
export const priced = (base: number, k: number) => Math.round(base * k);

export { Upgrades };
