import { vi } from 'vitest';
import { WHEEL } from '../src/roulette';
import { type Card, type Suit } from '../src/blackjack';
import { bought, loadGame } from './helpers';

export const $ = (id: string) => document.getElementById(id)!;
export const click = (sel: string) => document.querySelector<HTMLButtonElement>(sel)!.click();
export const button = (sel: string) => document.querySelector<HTMLButtonElement>(sel)!;
/** Whether a button's greyed: the player can't afford it (a tap only shakes the cash, uiKit.ts). */
export const greyed = (b: HTMLButtonElement) => b.dataset.state === 'broke' && !b.disabled;
/** A card: 1 is an ace, 11 to 13 the faces. */
export const c = (rank: number, suit: Suit = '♠'): Card => ({ rank, suit });
export const saved = () => JSON.parse(localStorage.getItem('floe-market-v1')!).money;

export type Game = Awaited<ReturnType<typeof loadGame>>;
/** Stands the player on a game's pad and presses Play, on a save with the boat (and `more` games) bought. */
export async function at(game: 'roulette' | 'blackjack' | 'slots', money: number, ...more: string[]) {
  const g = await loadGame({ money, tiles: bought('roulette', ...more) });
  (await import('../src/ecs/session')).gameSession().useRandomSource(() => Math.random());
  const p = g.layout.GAMES[game];
  g.placePlayer(p.x, p.z);
  g.run(0.05);
  g.play();
  return g;
}
export const walkAway = (g: Game) => { g.placePlayer(-15.7, -4.4); g.run(0.05); };
/** Makes the next spin land on pocket `n`. */
export const rig = (n: number) => vi.spyOn(Math, 'random').mockReturnValue((WHEEL.indexOf(n as typeof WHEEL[number]) + 0.5) / 37);
