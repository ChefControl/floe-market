import { Activity } from './activity';
import { Casino } from './casino';
import { Personal } from './personal';
import { Fishing } from './fishing';
import { createLayout } from './layout';
import { Cellar } from './cellar';
import {
  Stage,
  Level,
  Discovered,
  Yard,
  Upgrades,
  Reviews,
  Visits,
  Losses,
  Tipsy,
  Till,
  RingIncome,
  HeldStake,
  SeasonState,
  Calm,
  Wallet,
} from './progress';
import { Kitchen, Chopping } from './service';
import { Farm } from './farm';
import { Transit, trackInventory } from './inventory';
import { createWorld, trait, type Entity, type World } from '../vendor/koota/index';

export const Clock = trait(() => ({ time: 0, frame: 0 }));
export function startSession(seed = 1, reducedMotion = false) {
  let state = seed >>> 0;
  let source: (() => number) | undefined;
  function random() {
    if (!active) throw Error('Session ended');
    if (source) return source();
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  // Independent streams keep incidental activity in one system from moving another's draws.
  const streams = new Map<string, () => number>();
  function stream(name: string) {
    let next = streams.get(name);
    if (!next) {
      let value = seed >>> 0;
      for (const letter of name) value = Math.imul(value ^ letter.charCodeAt(0), 16777619) >>> 0;
      next = () => {
        if (!active) throw Error('Session ended');
        if (source) return source();
        value = (Math.imul(1664525, value) + 1013904223) >>> 0;
        return value / 4294967296;
      };
      streams.set(name, next);
    }
    return next;
  }
  const world = createWorld();
  world.add(
    Activity,
    Clock,
    Personal,
    Casino,
    Stage,
    Level,
    Discovered,
    Yard,
    Upgrades,
    Reviews,
    Visits,
    Losses,
    Tipsy,
    Till,
    RingIncome,
    HeldStake,
    SeasonState,
    Calm,
    Wallet,
    Kitchen,
    Chopping,
    Fishing,
    Farm,
    Transit,
    Cellar,
  );
  let active = true;
  const cleanup = new Set<() => void>();
  cleanup.add(trackInventory(world));
  return {
    world,
    random,
    stream,
    reducedMotion,
    paused: false,
    layout: createLayout(world, stream('layout')),
    useRandomSource(next: () => number) {
      if (!active) throw Error('Session ended');
      source = next;
    },
    get active() {
      return active;
    },
    onStop(fn: () => void) {
      if (!active) throw Error('Session ended');
      cleanup.add(fn);
      return () => cleanup.delete(fn);
    },
    guard<T extends unknown[]>(fn: (...args: T) => void, entity?: Entity) {
      return (...args: T) => {
        if (active && (entity === undefined || world.has(entity))) fn(...args);
      };
    },
    stop() {
      if (!active) return;
      active = false;
      let failure: unknown;
      for (const fn of [...cleanup].reverse()) {
        try {
          fn();
        } catch (error) {
          failure ??= error;
        }
      }
      cleanup.clear();
      world.destroy();
      if (failure) throw failure;
    },
  };
}
export type Session = ReturnType<typeof startSession>;
// The browser module graph represents one running game. Pure systems accept an explicit world.
let current: Session | undefined;
const listeners = new Set<(session: Session) => void>();
export function onGameStart(fn: (session: Session) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function gameSession(seed?: number) {
  if (!current?.active) {
    current = startSession(seed);
    for (const ready of listeners) ready(current);
  }
  return current;
}
export const gameWorld = (): World => gameSession().world;

/** Capture eligibility once, after the cooking-show and dialog guards. Systems that have to
 * see a stage change later in this tick read the stage again at their original call site. */
export function beginTick(session: Session, dt: number, live: boolean, staging: () => boolean) {
  if (!session.active) throw Error('Session ended');
  const { world } = session;
  const clock = world.get(Clock)!;
  clock.frame++;
  clock.time += dt;
  const away = world.get(Stage)!.n === 3 && world.get(Level)!.down && !staging();
  return { time: clock.time, away, surface: live && !away };
}
