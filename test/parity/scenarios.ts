import { BAR_PAD, BIN_PADS, CHIP_SPOT, COUNTER_PAD, GONG_PAD, machinePad, POT_PAD } from '../../src/ecs/cellarPlan';
import { CELLAR_Y, HATCH_AT, LANDING } from '../../src/layout';
import { bought, FLOE_SUSHI, MARKET, RING_DONE, type SaveFixture } from '../helpers';

export interface Stop { x: number; z: number; y?: number }

// Something done on one tick: a button clicked, if it's there to click, a key held for some ticks, a drag, or somewhere else to stand.
export interface Act { at: number; click?: string; tap?: string; held?: number; drag?: Drag; go?: Stop }

// A drag over an element, from one place in the game's world some of the way to another.
export interface Drag { over: string; from: Place; to: Place; share: number }
export type Place = [x: number, y: number, z: number];

export interface Scenario {
    save:        SaveFixture;
    stops:       Stop[];
    ticks:       number;
    // Luck that takes it where it's meant to go, where the usual luck doesn't.
    seed?:       number;
    holdBuy?:    boolean;
    // No new customers for this long, so a run is about the player and the crew.
    quietFor?:   number;
    standStill?: boolean;
    // They answer words as they come up. With slower words, the same press would answer something else.
    readsAlong?: boolean;
    // The stop where Buy is pressed once, such as to ring the gong.
    pressBuyAt?: number;
    // Also records what's on the screen while a stage changes.
    withShow?:   boolean;
    lessMotion?: boolean;
    acts?:       Act[];
    // Also records the casino's tables.
    withTables?: boolean;
    // Also records the offer, the way into the club, its booths, the cooking show and the lessons.
    withScenes?: boolean;
    // Also records the beach game, her house and the season.
    withBeach?:  boolean;
    // Also records the waiter and the restroom on the yacht, the coin toss, and what's in the player's arms.
    withYacht?:  boolean;
}

const LADDER = { x: LANDING.x1 - 1.95, z: (LANDING.z0 + LANDING.z1) / 2 };

export const ON_PAD     = { x: -4.5, z: -5.2 };
export const AT_PILE    = { x: 2.1, z: -3.9 };
export const AT_COUNTER = { x: 3, z: 6.65 };
export const AT_CASH    = { x: 5.3, z: 6.55 };
const SLED_TILE         = { x: 6.55, z: -1 };
const NET_TILE          = { x: -1.9, z: -4.4 };
const RICE_PATCH        = { x: -14, z: 1 };
const FISH_TRAY         = { x: 2.6, z: 1.05 };
const RICE_POT          = { x: -2.6, z: 1.05 };
const AT_REGISTER       = { x: 5, z: 13.2 };
const EAST_ROAD         = { x: 10.4, z: 6.05 };
const BEHIND_BAR        = { x: 0, z: 9 };
const MARKET_FLOOR      = { x: 0, z: 0 };

const inCellar        = (at: Stop) => ({ x: at.x, z: at.z, y: CELLAR_Y });
const FULL_RESTAURANT = [...MARKET, 'sushi', ...FLOE_SUSHI];

const OPENING: Scenario = {
    save:     { money: 12_040, tiles: bought(...MARKET, 'korki'), pile: 12, back: 5, c1: 6, c1c: 40, c2: 5, c2c: 60, reviews: Array(20).fill(4.6), learnt: [] },
    stops:    [AT_PILE, { x: -1.6, z: 1.4 }, FISH_TRAY],
    ticks:    1800,
    holdBuy:  true,
    withShow: true,
};
const GOING_DOWN: Scenario = {
    save:     { money: 1_000_700, tiles: bought(...FULL_RESTAURANT), fugu: 2, pile: 9, back: 6, fish: 12, rice: 12, plates: 4, cash: 600, reviews: Array(20).fill(4.6), learnt: [] },
    stops:    [AT_PILE, { x: HATCH_AT.x, z: HATCH_AT.z + 1.65 }],
    ticks:    1800,
    holdBuy:  true,
    withShow: true,
};
const BUYING_OUT: Scenario = {
    save:     { money: 7_000_500, tiles: bought(...FULL_RESTAURANT, 'dohyo'), fugu: 2, level: 1, till: 4200, ring: RING_DONE, learnt: [] },
    stops:    [BIN_PADS.rice, { x: 7.55, z: -5.25 }].map(inCellar),
    ticks:    1500,
    holdBuy:  true,
    withShow: true,
};

export const SCENARIOS: Record<string, Scenario> = {
    'opening the restaurant':                  OPENING,
    'opening the restaurant with less motion': { ...OPENING, lessMotion: true },
    'buying into the ring':                    GOING_DOWN,
    'buying into the ring with less motion':   { ...GOING_DOWN, lessMotion: true },
    'buying Mr Fugu out':                      BUYING_OUT,
    'buying Mr Fugu out with less motion':     { ...BUYING_OUT, lessMotion: true },
    'fresh market':                            {
        save: { learnt: [] }, stops: [ON_PAD, AT_PILE, AT_COUNTER, AT_CASH], ticks: 4800,
    },
    'market with a crew': {
        save:    { money: 1500, tiles: bought('pack', 'turret', 'runner', 'boots'), pile: 12, c1: 4 },
        stops:   [AT_PILE, AT_COUNTER, AT_CASH, SLED_TILE, NET_TILE],
        ticks:   4800,
        holdBuy: true,
    },
    'new restaurant': {
        save:    { money: 900, tiles: bought(...MARKET, 'sushi'), fish: 6, rice: 6, pile: 9 },
        stops:   [AT_PILE, FISH_TRAY, RICE_PATCH, RICE_POT, AT_REGISTER],
        ticks:   4800,
        holdBuy: true,
    },
    'full restaurant': {
        save:  { money: 200, tiles: bought(...FULL_RESTAURANT), reviews: Array(20).fill(5), fish: 30, rice: 30, plates: 6, field: 10, mods: { crew: 2, promo: 3 } },
        stops: [AT_PILE, FISH_TRAY, AT_REGISTER],
        ticks: 6000,
    },
    'on the road': {
        save: { tiles: bought('pack', 'sled') }, stops: [EAST_ROAD], ticks: 2400, standStill: true,
    },
    'cellar kitchen and fight': {
        save: {
            money: 900_000, tiles: bought(...FULL_RESTAURANT, 'dohyo'), fugu:  2, level: 1,
            ring:  { beaten: 2, tier: 2, hires: { washer: true, salter: true, picker: true }, pantry: { rice: 9, fish: 9, mush: 9 }, counter: [true, false, true], stall: Array(12).fill(false) },
        },
        stops:      [BIN_PADS.rice, machinePad('rice', 0, 1), BIN_PADS.fish, machinePad('fish', 0, 1), POT_PAD, COUNTER_PAD, BAR_PAD, GONG_PAD, COUNTER_PAD, BAR_PAD, CHIP_SPOT].map(inCellar),
        ticks:      6600,
        standStill: true,
        pressBuyAt: 7,
    },
    'dock above the cellar': {
        save:  { money: 50_000, tiles: bought(...FULL_RESTAURANT, 'dohyo'), reviews: Array(20).fill(5), fugu: 2, level: 0, fish: 9, rice: 9, ring: { beaten: 3 } },
        stops: [AT_PILE, AT_REGISTER, BEHIND_BAR],
        ticks: 4800,
    },
    'quiet market route': {
        save:       { money: 3700, tiles: bought('runner'), pile: 8, learnt: [] },
        stops:      [{ x: -1.5, z: -2 }, ON_PAD, MARKET_FLOOR, AT_PILE],
        ticks:      600,
        quietFor:   120,
        standStill: true,
    },
    'quiet restaurant route': {
        save: { money: 3700, tiles: bought('sushi'), learnt: [] }, stops: [BEHIND_BAR, ON_PAD, AT_PILE, FISH_TRAY], ticks: 600, quietFor: 120, standStill: true,
    },
    'quiet cellar route': {
        save:       { money: 3700, tiles: bought('sushi', 'dohyo'), fugu: 2, level: 1, ring: { quiet: true }, learnt: [] },
        stops:      [...[BIN_PADS.rice, machinePad('rice', 0, 1), LADDER].map(inCellar), HATCH_AT],
        ticks:      600,
        quietFor:   120,
        standStill: true,
    },
};
