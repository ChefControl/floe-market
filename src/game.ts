import { beginTick, gameSession, onGameStart, startSession, type Session } from './ecs/session';
import { Calm, Stage } from './ecs/progress';
import { market, type Start } from './ecs/market';

type Step = (dt: number) => void;
type Flag = () => boolean;
interface Systems {
  showing?: Flag;
  paused?: Flag;
  coinUp?: Flag;
  offerPlaying?: Flag;
  accelerated?: Flag;
  staging?: Flag;
  show?: Step;
  tills?: (dt: number, away: boolean) => void;
  coin?: Step;
  player: Step;
  fish?: (dt: number, time: number) => void;
  hooks?: Step;
  casino?: Step;
  korki?: Step;
  house?: Step;
  beach?: Step;
  auto?: Step;
  chopper?: Step;
  runners: Step;
  rice?: Step;
  restaurant?: Step;
  needs?: Step;
  garden?: Step;
  cellar?: (dt: number, live: boolean) => void;
  counters?: Step;
  stars?: Step;
  flights: Step;
  effects?: Step;
  scenery?: (dt: number, time: number) => void;
  season?: Step;
  farm?: Step;
  stage?: Step;
  spotlight?: Step;
  shop?: Step;
  tutorial?: Step;
  looks?: Step;
  roof?: Step;
  offer?: Step;
  audio?: Step;
}
const idle = () => false;
const loops = new WeakMap<Session, Step>();

// Keep the eligibility decisions at their original points. Accelerated balance
// runs deliberately skip surface work. Omitting renderers never enables that mode.
export function attachSystems(session: Session, s: Systems) {
  if (loops.has(session)) throw Error('Game already started');
  function step(dt: number) {
    if (!session.active) return;
    if (!Number.isFinite(dt) || dt < 0) throw RangeError('Invalid time step');
    if (s.showing?.()) {
      s.show?.(dt);
      return;
    }
    if (s.paused?.()) return;
    const coin = s.coinUp?.() ?? false,
      held = !!s.offerPlaying?.() || coin;
    const live = !s.accelerated?.();
    const { time, away, surface } = beginTick(session, dt, live, s.staging ?? idle);
    s.tills?.(dt, away);
    if (coin) s.coin?.(dt);
    s.player(dt);
    if (surface) {
      s.fish?.(dt, time);
      s.hooks?.(dt);
    }
    if (!held) {
      if (surface) {
        s.casino?.(dt);
        s.korki?.(dt);
        s.house?.(dt);
        s.beach?.(dt);
      }
      if (!away) s.auto?.(dt);
      if (surface) {
        s.chopper?.(dt);
        s.runners(dt);
        s.rice?.(dt);
        s.restaurant?.(dt);
        s.needs?.(dt);
        s.garden?.(dt);
      }
      if (session.world.get(Stage)!.n === 3) s.cellar?.(dt, live);
    }
    session.world.get(Calm)!.on = held;
    if (surface) s.counters?.(dt);
    s.stars?.(dt);
    s.flights(dt);
    if (live) s.effects?.(dt);
    if (surface) s.scenery?.(dt, time);
    if (!held) {
      s.season?.(dt);
      if (surface) s.farm?.(dt);
    }
    s.stage?.(dt);
    if (live) s.spotlight?.(dt);
    s.shop?.(dt);
    if (!held) s.tutorial?.(dt);
    if (live) s.looks?.(dt);
    if (surface) s.roof?.(dt);
    s.offer?.(dt);
    if (live) s.audio?.(dt);
  }
  loops.set(session, step);
  session.onStop(() => loops.delete(session));
  return step;
}

function start(session: Session, options: Start) {
  try {
    const {systems, ...data} = market(session, options);
    return Object.assign(session, data, { tick: attachSystems(session, systems) });
  } catch (error) {
    session.stop();
    throw error;
  }
}
export function createGame(options: Start = {}) {
  return start(startSession(options.seed), options);
}

// Install the first numeric game lazily so browser boot can supply its adapters.
// A subsequent session must never dispatch into the page's retired closures.
export function restartOnNextSession() {
  return onGameStart((next) => start(next, {}));
}
export function tick(dt: number) {
  const session = gameSession();

  (loops.get(session) ?? start(session, {}).tick)(dt);
}
