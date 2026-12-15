import type { Fight, Forecast, Bout, Line } from './fight';
import { trait } from '../vendor/koota/index';

const line = (n: number): Line => ({ n, up: 0, m: [] });
/** A bout's preparation, from the start (how many fans come is worked out as it starts: -1). */
export const freshBout = (n: number): Bout => ({
  phase: 'prep',
  t: 0,
  win: false,
  tug: 0,
  noise: 0,
  n,
  crowd: -1,
  came: 0,
  fed: 0,
  finish: 'push',
});
export function blank(): Fight {
  return {
    t: 0,
    beaten: 0,
    tier: 0,
    boughtOut: false,
    practice: false,
    sparred: false,
    quiet: false,
    called: false,
    lines: { rice: line(1), fish: line(1), mush: line(0) },
    hires: {},
    crew: [],
    pantry: { rice: 0, fish: 0, mush: 0 },
    pot: [],
    potT: 0,
    counter: [],
    stall: [],
    queue: [],
    fed: [],
    cooked: [],
    full: [],
    fullAcc: 0,
    earned: [],
    rush: null,
    bout: freshBout(0),
    seed: 3,
    cookT: 0,
    bonus: { pct: 0, t: 0 },
    show: null,
    slide: false,
    slideAcc: 0,
    fast: false,
    mama: false,
    hall: false,
    resto: 0,
    piles: { bar: 0, mama: 0 },
    den: {
      book: false,
      way: false,
      door: false,
      monte: { bout: -1, played: 0 },
      eddie: { boss: -1, cut: 0, caught: false },
      scandal: { cut: 0, bouts: 0 },
      loan: { owed: 0, total: 0 },
      met: { eddie: false, harry: false, tommy: false },
    },
  };
}
// Only the public live binding is visible to saves, UI and income systems.
export const Cellar = trait(() => ({
  fight: blank(),
  forecasts: new Map<string, { t: number; i: number; v: Forecast }>(),
}));

export function fightSnapshot(state:Fight): Fight {
  const f = structuredClone(state);
  // (and a fix that held on it holds again next time: the player's paid for it)
  if (f.rush?.fix && !f.rush.fix.caught) f.den.eddie = { boss: f.rush.boss, cut: f.rush.fix.cut, caught: false };
  if (f.rush) { f.rush = null; f.queue = []; f.bout = freshBout(f.bout.n); }
  f.called = false;
  return f;
}
