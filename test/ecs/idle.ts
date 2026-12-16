import type { TickInput } from '../../src/ecs/game';

// A player upstairs who does nothing, with the market played out as usual.
export const IDLE: TickInput = { steer: () => null, buying: () => false, hurry: () => false, upstairs: true, away: false, calm: false, reading: () => false, listening: () => true };
