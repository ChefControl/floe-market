import { gameSession } from './ecs/session';

export const casinoSession = gameSession();
export const casinoRandom = casinoSession.stream('casino');
