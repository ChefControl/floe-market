// The one game the browser plays. The modules that draw it read it from here.
import type { BlackjackRound, Shoe } from './ecs/blackjack';
import { createGame, type Game } from './ecs/game';
import { addStock as addStockTo } from './ecs/goods';
import { seededLuck } from './ecs/luck';

const SEEDS = 2 ** 32;

// The rules' own luck, new with every visit. What's drawn takes Math.random, so it never changes what happens.
export const luck = { next: seededLuck(Math.random() * SEEDS) };

type Unseen = Shoe | BlackjackRound | ReadonlySet<unknown> | ReadonlyMap<unknown, unknown> | ((...given: never[]) => unknown);

// The game as the drawing sees it: it may read everything and listen (`watch`), but only the rules change it.
type Seen<Part> = Part extends Unseen ? Part
    : Part extends unknown[] ? { [Place in keyof Part]: Seen<Part[Place]> }
    : Part extends object ? { readonly [Name in keyof Part]: Name extends 'watch' ? Part[Name] : Seen<Part[Name]> }
    : Part;

export const simulation: Seen<Game> = createGame(() => luck.next());

export const addStock = (cap: number) => addStockTo(simulation.air, cap);
