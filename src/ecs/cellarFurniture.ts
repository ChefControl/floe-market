// Where the furniture stands in the cellar, besides what the work there needs (cellarPlan.ts).
import { BAR, BIN_PADS, DEN_TABLES, OFFICE_MIDDLE } from './cellarPlan';
import { ARENA, CRAFT, OFFICE_ROOM, PREP } from './floorPlan';
import type { Spot } from './marketPlan';

// The ring: half its side, and the straw bales round its foot.
export const RING = { x: -4.4, z: -1.4, half: 3.3, foot: 0.6 };

// The stands along the back and the west, the cushions by the ring and the drums.
export const BACK_STAND = { a0: RING.x - 5.6, a1: RING.x + 5.6, wall: ARENA.z0 + 0.1 };
export const WEST_STAND = { a0: RING.z - 3.7, a1: RING.z + 3.7, wall: ARENA.x0 + 0.1 };
export const VIP_Z      = RING.z + RING.half + RING.foot + 0.7;
export const DRUMS      = [{ x: -9.9, z: RING.z - 2.6 }, { x: -9.9, z: RING.z + 2.6 }];
export const KOMO       = { x: ARENA.x1 - 0.35, z: -3.75 };

// The bowl line's way down behind the bar.
export const LINE_RAMP = { x: ARENA.x1 - 0.4, z0: BAR.z0 - 2.25, foot: BAR.z0 - 1.75, z1: BAR.z0 + 0.15 };

// The prep hall's sacks, and the cookware shop.
export const SACKS    = { x: PREP.x1 - 0.42, z: (BIN_PADS.rice.z + BIN_PADS.fish.z) / 2 };
export const TANSU    = { x: CRAFT.x0 + 0.95, z: CRAFT.z0 + 0.25 };
export const CRATES   = { x: 8.3, z: CRAFT.z0 + 0.42 };
export const DONABE   = { x: 9.95, z: CRAFT.z0 + 0.4 };
export const SHELF    = { x: CRAFT.x1 - 0.45, z: 9.75 };
export const SHOWCASE = { x: 8.85, z: 10.05 };
export const STEAMERS = { x: 7.7, z: CRAFT.z1 - 0.4 };
export const POTS     = { x: 9.3, z: CRAFT.z1 - 0.4 };
export const CROCK    = { x: CRAFT.x0 + 0.4, z: CRAFT.z1 - 0.3 };

// Mr. Fugu's office.
export const DAIS    = { x0: OFFICE_MIDDLE.x - 1.8, x1: OFFICE_MIDDLE.x + 1.8, z0: OFFICE_ROOM.z0, z1: OFFICE_MIDDLE.z + 0.85, h: 0.18 };
export const VAULT   = { x: OFFICE_ROOM.x1 - 0.75, z: OFFICE_ROOM.z0 + 0.65 };
export const GUESTS  = [{ x: OFFICE_MIDDLE.x - 0.75, z: DAIS.z1 + 0.75 }, { x: OFFICE_MIDDLE.x + 0.75, z: DAIS.z1 + 0.75 }];
export const CABINET = { x: OFFICE_ROOM.x1 - 0.45, z: -7.3 };
export const TANK    = { x: OFFICE_ROOM.x0 + 0.45, z: -8.4 };
export const PLANT   = { x: OFFICE_ROOM.x1 - 0.5, z: OFFICE_ROOM.z1 - 0.5 };
export const RACK    = { x: 9.65, z: OFFICE_ROOM.z1 - 0.45 };

// The club: a stool either side of the round table at the lounge's rail.
export const RAIL_STOOLS: Spot[] = [-0.62, 0.62].map(dx => ({ x: DEN_TABLES.rail.x + dx, z: DEN_TABLES.rail.z }));
