import { gameSession } from './ecs/session';

// Browser fixtures supply a seeded scene stream. Keep reading it at draw time so
// changing a fixture's next result does not rebuild a currently active shoe.
export const casinoSession = gameSession();
casinoSession.useRandomSource(() => Math.random());
