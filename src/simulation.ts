// The one game the browser plays. The modules that draw it read it from here.
import { createGame } from './ecs/game';
import { addStock as addStockTo } from './ecs/goods';

export const simulation = createGame(() => Math.random());

export const addStock = (cap: number) => addStockTo(simulation.world, cap);
