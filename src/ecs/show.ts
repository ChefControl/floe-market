export const scoring = (cuts = 5, STIR_S = 5) => [
  (got: number[]) => Math.round((got.slice(0, cuts).reduce((a, x) => a + Math.max(0, x), 0) / cuts) * 3),
  (got: number[]) => (got.length ? Math.round((got.reduce((a, x) => a + x, 0) / got.length) * 3) : 0),
  (got: number[]) => Math.round(got.reduce((a, x) => a + x, 0)),
  (got: number[]) => {
    const f = (got[1] ?? 0) / STIR_S;
    return f >= 0.75 ? 3 : f >= 0.5 ? 2 : f >= 0.25 ? 1 : 0;
  },
];

import type { ShowRun, fightSystem } from './fight';
import type { Session } from './session';

export const STIR_S = 5,
  STIR_GRACE = 0.6,
  STIR_BAND = 0.15;
export const CUT_V = 0.72 / 4.2,
  STEW_R = 0.78;
const CLEAN = 0.024,
  RAGGED = 0.075;
export const GOOD = 0.05;
export type Cut = 'cabbage' | 'carrot' | 'tofu' | 'fish';
/** What's laid on the board, in the order it comes under the knife: what goes in the stew with the fish (a napa
 *  cabbage, a carrot, a block of tofu: the stew's own cabbage, carrot and tofu), then the block of tuna; each `d` across
 *  the board and cut into pieces `lens` long: the vegetables in half, the tuna in thirds. The piece off each one's end
 *  is what's thrown in; the rest waits in the basket, and is tipped in after the throws. */
export const ROW: { k: Cut; lens: number[]; d: number }[] = [
  { k: 'cabbage', lens: [0.1, 0.1], d: 0.16 },
  { k: 'carrot', lens: [0.1, 0.1], d: 0.08 },
  { k: 'tofu', lens: [0.1, 0.1], d: 0.13 },
  { k: 'fish', lens: [0.15, 0.15, 0.15], d: 0.17 },
];
/** The gap between one thing and the next along the board. */
const ROW_GAP = 0.03;
/** Every piece along the row (its middle, from the row's start, and its length), which thing it's part of, and which
 *  of its pieces it is (0: the end that's cut off and thrown in). */
export const PIECES = (() => {
  const out: { item: number; n: number; x: number; len: number }[] = [];
  let x = 0;
  ROW.forEach((r, item) => {
    r.lens.forEach((len, n) => {
      out.push({ item, n, x: x + len / 2, len });
      x += len;
    });
    x += ROW_GAP;
  });
  return out;
})();
/** Every line to cut: one through each thing (`i`: the piece left of it, the end it cuts off), and where it is along
 *  the row. */
export const LINES = PIECES.flatMap((p, i) =>
  PIECES[i + 1]?.item === p.item ? [{ i, x: p.x + p.len / 2 }] : [],
);
/** Where the row's start is from the knife as the cut begins (its first line a little way off), and how long the cut
 *  lasts: till its last line has gone by. */
export const ROW_FROM = 0.22 - LINES[0].x;
const CUT_S = (ROW_FROM + LINES[LINES.length - 1].x + RAGGED) / CUT_V;
/** Seconds into the cut each line comes under the knife (for the tests). */
export const cutTimes = () => LINES.map((l) => (ROW_FROM + l.x) / CUT_V);

export type CookInput =
  | { kind: 'press' | 'release' }
  | { kind: 'aim'; x: number; z: number }
  | { kind: 'takeLadle'; x: number; z: number; angle?: number }
  | { kind: 'circle'; angle: number | null };

export function newShow(): ShowRun {
  return { step: 0, got: [LINES.map(() => -1), [], [], [0, 0]], lines: [] };
}

export const cookState = () => ({
  phase: 'banner' as 'banner' | 'play' | 'after' | 'result',
  t: 0,
  chop: 0,
  wait: 0,
  flight: null as { x: number; z: number; t: number } | null,
  pouring: false,
  held: 0,
  level: 0,
  on: false,
  speed: 0,
  acc: 0,
  last: null as number | null,
  boil: 0,
});

/** All distances are world metres relative to the pot. Screen projection, pointer
 * capture, the ladle mesh and the instructional cards belong to the adapter. */
export function cooking(
  session: Session,
  fight: ReturnType<typeof fightSystem>,
  run: ShowRun,
  activity: { show: ReturnType<typeof cookState> | null },
) {
  const [cuts, throws, pours, stir] = run.got;
  const random = session.stream('cooking');
  const count = ROW.length + (fight.growOpen() ? 2 : 1);
  while (run.lines.length < 3) run.lines.push(0.42 + random() * 0.36);
  while (cuts.length < LINES.length) cuts.push(-1);
  if (stir.length < 2) stir.splice(0, stir.length, 0, 0);
  const state = cookState();
  function begin() {
    if (!session.active || (activity.show && activity.show !== state)) return false;
    activity.show = state;
    fight.F.show = run;
    return true;
  }
  const stars = scoring();
  const band = () => 0.5 + Math.sin(stir[0] * 0.8) * 0.08;
  function land() {
    if (!state.flight) return;
    const d = Math.hypot(state.flight.x, state.flight.z) / STEW_R;
    throws.push(d < 0.35 ? 1 : d < 1 ? 0.6 : 0);
    state.flight = null;
    // The basket tips in any pieces left by the cuts.
    const n = cuts.filter((x) => x > 0).length;
    state.wait = throws.length < count ? 0.64 : 0.3 + (n ? 0.5 + (n - 1) * 0.14 : 0);
  }
  function stopPour() {
    if (!state.pouring) return;
    const d = Math.abs(state.level - run.lines[pours.length]);
    pours.push(d < 0.025 ? 1 : d < 0.07 ? 0.6 : d < 0.13 ? 0.2 : 0);
    state.pouring = false;
    state.wait = 0.6;
  }
  function input(action: CookInput) {
    if (!session.active || activity.show !== state || fight.F.show !== run || state.phase !== 'play')
      return false;
    switch (action.kind) {
      case 'press':
        if (run.step === 0 && state.chop <= 0.4) {
          state.chop = 1;
          let best = -1,
            err = RAGGED;
          LINES.forEach((l, j) => {
            const d = Math.abs(ROW_FROM + l.x - CUT_V * state.t);
            if (cuts[j] < 0 && d < err) {
              best = j;
              err = d;
            }
          });
          if (best >= 0) cuts[best] = err < CLEAN ? 1 : err < GOOD ? 0.6 : 0.2;
          return true;
        }
        if (run.step === 2 && pours.length < 3 && !state.pouring && state.wait <= 0) {
          state.pouring = true;
          state.held = state.level = 0;
          return true;
        }
        return false;
      case 'release':
        if (!state.pouring) return false;
        stopPour();
        return true;
      case 'aim':
        if (
          run.step !== 1 ||
          state.wait > 0 ||
          state.flight ||
          throws.length >= count ||
          !Number.isFinite(action.x) ||
          !Number.isFinite(action.z)
        )
          return false;
        state.flight = { x: action.x, z: action.z, t: 0 };
        return true;
      case 'takeLadle':
        if (
          run.step !== 3 ||
          !(Math.hypot(action.x, action.z) <= STEW_R) ||
          (action.angle !== undefined && !Number.isFinite(action.angle))
        )
          return false;
        state.on = true;
        state.last = action.angle ?? null;
        return true;
      case 'circle': {
        if (!state.on || (action.angle !== null && !Number.isFinite(action.angle))) return false;
        if (state.last !== null && action.angle !== null) {
          const d = action.angle - state.last;
          state.acc += Math.min(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))), 1);
        }
        state.last = action.angle;
        return true;
      }
      default:
        return false;
    }
  }
  function complete() {
    run.step++;
    state.phase = 'after';
    state.t = state.wait = 0;
  }
  function leave() {
    if (activity.show !== state) return;
    activity.show = null;
    if (state.phase !== 'play') return;
    land();
    stopPour();
    if ((run.step === 1 && throws.length >= count) || (run.step === 2 && pours.length >= 3)) complete();
  }
  function finish() {
    if (
      !session.active ||
      activity.show !== state ||
      state.phase === 'result' ||
      run.step !== 4 ||
      fight.F.show !== run
    )
      return;
    state.phase = 'result';
    const total = stars.reduce((n, score, i) => n + score(run.got[i]), 0);
    return { total, tier: fight.showResult(total) };
  }
  function tick(dt: number) {
    if (!session.active || activity.show !== state || fight.F.show !== run) return;
    state.t += dt;
    if (state.phase === 'after') {
      if (state.t > 0.9) {
        if (run.step === 4) return finish();
        state.t = 0;
        state.phase = 'banner';
      }
      return;
    }
    if (run.step === 4) return finish();
    if (state.phase === 'banner') {
      if (state.t > 0.85) {
        state.phase = 'play';
        state.t = 0;
      }
      return;
    }
    if (run.step === 0) {
      state.chop = Math.max(0, state.chop - dt * 5.5);
      LINES.forEach((l, j) => {
        if (cuts[j] < 0 && (ROW_FROM + l.x - CUT_V * state.t < -RAGGED || state.t > CUT_S + 0.3)) cuts[j] = 0;
      });
      if (cuts.every((x) => x >= 0) && (state.wait += dt) > 0.6) complete();
    } else if (run.step === 1) {
      if (state.flight) {
        if ((state.flight.t += dt / 0.55) >= 1) land();
      } else if ((state.wait -= dt) <= 0 && throws.length >= count) complete();
    } else if (run.step === 2) {
      if (state.pouring) {
        state.held += dt;
        state.level = Math.min(1, state.level + (0.16 + 0.6 * state.held) * dt);
        if (state.level >= 1) stopPour();
      } else if ((state.wait -= dt) <= 0 && pours.length >= 3) complete();
    } else if (state.on) {
      stir[0] += dt;
      const inst = state.acc / Math.max(0.001, dt);
      state.acc = 0;
      state.speed += (inst - state.speed) * Math.min(1, dt * 2);
      state.speed *= Math.exp(-dt * 0.3);
      state.boil = Math.min(1.15, state.speed / (Math.PI * 2 * 1.6));
      if (stir[0] > STIR_GRACE && stir[0] <= STIR_GRACE + STIR_S && Math.abs(state.boil - band()) < STIR_BAND)
        stir[1] += dt;
      if (stir[0] >= STIR_GRACE + STIR_S) complete();
    }
  }
  return { state, begin, band, input, leave, tick, finish };
}
