import { startSession, type Session } from './ecs/session';
import { simulate } from './ecs/simulation';
import { market, type Start } from './ecs/market';

function start(session: Session, options: Start) {
  try {
    const { systems, ...data } = market(session, options);
    return Object.assign(session, data, { tick: simulate(session, systems) });
  } catch (error) {
    session.stop();
    throw error;
  }
}
export function createGame(options: Start = {}) {
  return start(startSession(options.seed, options.reducedMotion), options);
}
