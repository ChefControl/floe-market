import type { World } from '../vendor/koota/index';
import { SeasonState } from './progress';
import { SEASON_LEN } from './personal';

export const BLEND = 6;
export function seasonTurn(w: World, dt: number) {
  const season = w.get(SeasonState)!;
  season.t += dt;
  const turn = season.t >= SEASON_LEN;
  if (turn) {
    season.t -= SEASON_LEN;
    season.from = season.i;
    season.i = (season.i + 1) % 4;
    season.k = 0;
  }
  season.k = Math.min(1, season.k + dt / BLEND);
  return turn;
}
