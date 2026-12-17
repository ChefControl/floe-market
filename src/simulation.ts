// The one game the browser plays. The modules that draw it read it from here.
import type { Seen } from './seen';
import { createGame, type Game } from './ecs/game';
import { addStock as addStockTo } from './ecs/goods';
import { seededLuck } from './ecs/luck';

const SEEDS = 2 ** 32;

// The rules' own luck, new with every visit. What's drawn takes Math.random, so it never changes what happens.
export const luck = { next: seededLuck(Math.random() * SEEDS) };

export const simulation: Seen<Game> = createGame(() => luck.next());

export const addStock = (cap: number) => addStockTo(simulation.air, cap);
