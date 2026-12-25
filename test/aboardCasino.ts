import { WHEEL } from '../src/ecs/roulette';
import { bought, loadGame, rigLuck } from './helpers';

export const elementById = (id: string) => document.getElementById(id)!;
export const click       = (sel: string) => document.querySelector<HTMLButtonElement>(sel)!.click();
export const button      = (sel: string) => document.querySelector<HTMLButtonElement>(sel)!;
// Whether a button's greyed: the player can't afford it (a tap only shakes the cash, uiKit.ts).
export const greyed = (second: HTMLButtonElement) => second.dataset.state === 'broke' && !second.disabled;

export const saved = () => JSON.parse(localStorage.getItem('floe-market-v1')!).money;

export type Game = Awaited<ReturnType<typeof loadGame>>;

export async function at(game: 'roulette' | 'blackjack' | 'slots', money: number, ...more: string[])
{
    const game2 = await loadGame({ money, tiles: bought('roulette', ...more) });
    const point = game2.layout.GAMES[game];
    game2.placePlayer(point.x, point.z);
    game2.run(0.05);
    game2.play();

    return game2;
}

export const walkAway = (game2: Game) =>
{
    game2.placePlayer(-15.7, -4.4);
    game2.run(0.05);
};

// The ball lands on this number.
export const rig = (count: number) => rigLuck((WHEEL.indexOf(count as typeof WHEEL[number]) + 0.5) / 37);
