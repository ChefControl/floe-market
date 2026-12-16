import type { TickInput } from '../../src/ecs/game';

// A player who does nothing but look.
export const IDLE: TickInput = { steer: () => null, buying: () => false, hurry: () => false, sees: () => true, listening: () => true };
