import { createHash } from 'node:crypto';
import { expect } from 'vitest';
import type { Layout } from '../src/ecs/layout';
import type { SaveData } from '../src/ecs/snapshot';
import { cellarPlan } from '../src/ecs/cellarPlan';
import reference from './ecsDecisions.json' with { type: 'json' };

export const seed = 1;
type Input = { x: number; z: number; y: number };
type Driver = {
  layout: Layout;
  move(p: Input): void;
  tick(dt: number): void;
  read(): SaveData;
  position(): number[];
};
export function trace(stage: number, driver: Driver) {
  const l = driver.layout,
    pad = cellarPlan(l);
  const deck = (x: number, z: number) => ({ x, z, y: 0.15 });
  const below = (p: { x: number; z: number }) => ({ x: p.x, z: p.z, y: l.CELLAR_Y });
  const route =
    stage === 1
      ? [deck(-1.5, -2), deck(-4.5, -5.2), deck(0, 0), deck(2.1, -3.9)]
      : stage === 2
        ? [deck(0, 9), deck(-4.5, -5.2), deck(2.1, -3.9), deck(2.6, 1.05)]
        : [
            below(pad.BIN_PADS.rice),
            below(pad.machinePad('rice', 0, 1)),
            below({ x: l.LANDING.x1 - 1.95, z: (l.LANDING.z0 + l.LANDING.z1) / 2 }),
            deck(l.HATCH_AT.x, l.HATCH_AT.z),
          ];
  const initial = driver.read(),
    results: string[] = [],
    events: string[] = [],
    prefix: Input[] = [];
  const expected = reference[stage - 1];
  expect(initial).toEqual(expected.initial);
  const steps = [1 / 30, 1 / 60, 0, 1 / 60];
  let prev = '';
  for (const point of route) {
    prefix.push(point);
    driver.move(point);
    for (let i = 0; i < 150; i++) {
      const dt = steps[i % steps.length];
      driver.tick(dt);
      const saved = driver.read(),
        position = driver.position();
      const outcome = JSON.stringify([
        saved.money,
        saved.back,
        saved.c1,
        saved.pile,
        saved.fish,
        saved.level,
        saved.hands,
        saved.learnt,
      ]);
      if (outcome !== prev) {
        events.push(results.length + ' ' + outcome);
        prev = outcome;
      }
      const hash = createHash('sha256')
        .update(JSON.stringify([position, saved]))
        .digest('hex');
      if (hash !== expected.results[results.length])
        throw Error(
          'First divergence ' +
            JSON.stringify({
              stage,
              seed,
              prefix,
              tick: results.length,
              step: i,
              dt,
              position,
              outcome,
              hash,
              expected: expected.results[results.length],
            }),
        );
      results.push(hash);
      if (stage === 2 && results.length === 1) expect(position[2]).toBe(11.25);
    }
  }
  if (stage === 1) expect(driver.read().learnt).toContain('fish');
  if (stage === 3) {
    expect(driver.read().level).toBe(1);
    expect(events.some((e) => JSON.parse(e.substring(e.indexOf(' ') + 1))[5] === 0)).toBe(true);
  }
  expect(results).toHaveLength(600);
  expect(events).toEqual(expected.events);
}
