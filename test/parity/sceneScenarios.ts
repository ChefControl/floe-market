import { BENCH_PAD, BIN_PADS, BOOTH_PADS, COUNTER_PAD, DRINK_PAD, machinePad, POT_PAD, BAR_PAD, CHIP_SPOT, CLUB_DOOR, POT, STALL, GUS } from '../../src/ecs/cellarPlan';
import { CELLAR_Y, HATCH_AT, OFFICE_ROOM } from '../../src/ecs/floorPlan';
import { bought, FLOE_SUSHI, MARKET } from '../helpers';
import { CELLAR_SCENARIOS } from './cellarScenarios';
import { AT_CASH, AT_COUNTER, AT_PILE, ON_PAD, type Act, type Place, type Scenario, type Stop } from './scenarios';

// About as many ticks as go by in a second.
const SECOND = 49;

const RESTAURANT = [...MARKET, 'sushi', ...FLOE_SUSHI];
const CREW       = { washer: true, salter: true, picker: true, attendant: true, cook: true };
// Nobody in the club has met them, and they don't know the way.
const STRANGER       = { book: false, way: false, door: false, met: { eddie: false, harry: false, tommy: false } };
const BY_HATCH       = { x: HATCH_AT.x, z: HATCH_AT.z + 1.2 };
const ON_DECK        = { x: 0, z: 0 };
const BIGGER_ARMS    = { x: -1.3, z: 6.0 };
const UPGRADE_SQUARE = { x: 0.9, z: 5.4 };
const AT_DESK        = { x: (OFFICE_ROOM.x0 + OFFICE_ROOM.x1) / 2, z: -5.55 };
const BY_STALL       = { x: STALL.x1 + 2.3, z: (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2 };

const below = ({ x, z }: Stop) => ({ x, z, y: CELLAR_Y });

interface Often { from: number; to: number; every: number }

const ticksOf = ({ from, to, every }: Often) => Array.from({ length: Math.floor((to - from) * SECOND / every) }, (_, i) => Math.round(from * SECOND) + i * every);

const taps   = (key: string, often: Often & { held?: number }): Act[] => ticksOf(often).map(at => ({ at, tap: key, held: often.held }));
const clicks = (button: string, often: Often): Act[] => ticksOf(often).map(at => ({ at, click: button }));
const go     = (seconds: number, spot: Stop): Act => ({ at: Math.round(seconds * SECOND), go: spot });

// A throw goes on this many times as far as it's dragged.
const THROW           = 2.7;
const ON_BOARD: Place = [POT.x, CELLAR_Y + 0.99, POT.z + 1.38];
// In the middle of the pot, near its rim, and past it.
const AIMS = [0, 0.45, 0.2, 1.6, 0.1];

const throws = (often: Often): Act[] => ticksOf(often).map((at, i) =>
    ({ at, drag: { over: '#showPlay', from: ON_BOARD, to: [POT.x + AIMS[i % AIMS.length], CELLAR_Y + 1.37, POT.z], share: 1 / THROW } }));

const ANSWER = (which: number) => `#offerPick:not([hidden]) button:nth-child(${which})`;

export const SCENE_SCENARIOS: Record<string, Scenario> = {
    'turning Mr Fugu down, then taking his offer': {
        readsAlong: true,
        save:       { money: 999_950, tiles: bought(...RESTAURANT), reviews: Array(20).fill(4.6), learnt: [] },
        stops:      [BY_HATCH],
        ticks:      120 * SECOND,
        standStill: true,
        withShow:   true,
        withScenes: true,
        acts:       [
            ...taps('z', { from: 1, to: 110, every: 11 }),
            ...clicks(ANSWER(1), { from: 1, to: 14, every: 31 }), ...clicks(ANSWER(2), { from: 16, to: 52, every: 97 }),
            go(56, ON_DECK), go(58, HATCH_AT), ...clicks(ANSWER(1), { from: 60, to: 110, every: 61 }),
        ],
    },
    'the way into the club, and everybody in it': {
        save:       { money: 900_000, tiles: bought(...RESTAURANT, 'dohyo'), fugu: 2, level: 1, learnt: [], ring: { beaten: 2, tier: 2, slide: true, sparred: true, hires: CREW, stall: Array(30).fill(true), den: STRANGER } },
        stops:      [below(AT_DESK)],
        ticks:      150 * SECOND,
        standStill: true,
        withScenes: true,
        acts:       [
            ...taps('z', { from: 1, to: 20, every: 13 }), ...clicks('#wayPocket', { from: 14, to: 20, every: 30 }),
            go(22, below(BY_STALL)), go(24, below({ x: STALL.x1 + 0.25, z: BY_STALL.z })), go(37, below({ x: CLUB_DOOR.x - 1.5, z: BY_STALL.z })),
            go(40, below(BOOTH_PADS.eddie)), ...taps('z', { from: 41, to: 56, every: 13 }), ...clicks('#eddie [data-cut="3"]', { from: 57, to: 58, every: 30 }), ...clicks('#eddieFix', { from: 59, to: 60, every: 30 }),
            go(62, below(BOOTH_PADS.harry)), ...taps('z', { from: 63, to: 78, every: 13 }), ...clicks('#loansBorrow', { from: 79, to: 80, every: 30 }), ...clicks('#loansRepay', { from: 84, to: 85, every: 30 }),
            ...clicks('#loansBorrow', { from: 87, to: 88, every: 30 }),
            go(90, below(BOOTH_PADS.tommy)), ...taps('z', { from: 91, to: 106, every: 13 }), ...clicks('#monteAsk .k-main', { from: 107, to: 108, every: 30 }),
            ...clicks('#monteDeal', { from: 109, to: 111, every: 30 }), ...clicks('[data-card="1"]', { from: 112, to: 124, every: 30 }), ...clicks('#monteDeal', { from: 126, to: 127, every: 30 }),
            go(128, below({ x: BOOTH_PADS.tommy.x, z: BOOTH_PADS.tommy.z + 2 })),
            go(141, below(DRINK_PAD)), ...clicks('[data-drink="house"]', { from: 142, to: 143, every: 30 }),
        ],
    },
    'a pot cooked by hand': {
        save:       { money: 5000, tiles: bought(...RESTAURANT, 'dohyo'), fugu: 2, level: 1, learnt: [], ring: { beaten: 1, tier: 1, sparred: true, hires: CREW, pantry: { rice: 24, fish: 24, mush: 24 } } },
        stops:      [below(POT_PAD)],
        ticks:      100 * SECOND,
        seed:       14,
        standStill: true,
        withScenes: true,
        acts:       [
            ...clicks('#cook', { from: 1, to: 2, every: 40 }), ...clicks('#showGo', { from: 3, to: 4, every: 40 }),
            ...taps(' ', { from: 5, to: 20, every: 37, held: 4 }), ...throws({ from: 14, to: 19, every: 23 }), ...clicks('#showShut', { from: 20, to: 21, every: 40 }),
            ...clicks('#cook', { from: 24, to: 25, every: 40 }), ...clicks('#showGo', { from: 26, to: 27, every: 40 }),
            ...taps(' ', { from: 36, to: 43, every: 110, held: 66 }), ...taps(' ', { from: 45, to: 56, every: 14 }), ...throws({ from: 27, to: 34, every: 23 }), ...clicks('#showBack', { from: 60, to: 98, every: 40 }),
        ],
    },
    'the first lessons in the market': {
        save:       { money: 100 },
        stops:      [ON_PAD, AT_PILE, AT_COUNTER, AT_CASH, BIGGER_ARMS, UPGRADE_SQUARE, { x: 0, z: 0 }, ON_PAD],
        ticks:      120 * SECOND,
        holdBuy:    true,
        withScenes: true,
    },
    'the first lessons in the cellar': {
        save:  { money: 4000, tiles: bought(...RESTAURANT, 'dohyo'), fugu: 2, level: 1, learnt: ['fish', 'pick', 'sell', 'cash', 'buy', 'shop', 'harpoon', 'stars'], ring: { quiet: true, practice: true } },
        stops: [
            BIN_PADS.rice, machinePad('rice', 0, 1), BIN_PADS.fish, machinePad('fish', 0, 1), machinePad('rice', 0, 1), POT_PAD, machinePad('fish', 0, 1), POT_PAD,
            COUNTER_PAD, BAR_PAD, BAR_PAD, CHIP_SPOT, CHIP_SPOT, POT_PAD, BENCH_PAD,
        ].map(below),
        ticks:      165 * SECOND,
        withScenes: true,
    },
};

// Played with and without graphics too, for what the others never do. They aren't recorded.
export const MORE_SCENES: Record<string, Scenario> = {
    'telling Mr Fugu not now': {
        readsAlong: true,
        save:       { money: 5000, tiles: bought(...RESTAURANT), reviews: Array(20).fill(4.6), learnt: [] },
        stops:      [BY_HATCH],
        ticks:      30 * SECOND,
        standStill: true,
        withScenes: true,
        acts:       [...taps('z', { from: 1, to: 25, every: 11 }), ...clicks(ANSWER(2), { from: 4, to: 12, every: 31 })],
    },
    'shopping in the market, and a new look': {
        save:       { money: 5000, tiles: bought('pack', 'turret') },
        stops:      [UPGRADE_SQUARE, ON_PAD],
        ticks:      12 * SECOND,
        standStill: true,
        acts:       [
            ...clicks('#shop [data-mod="fillets"]', { from: 1, to: 3, every: 40 }), ...clicks('#gear', { from: 7, to: 8, every: 40 }), ...clicks('#lookOpen', { from: 8, to: 9, every: 40 }),
            ...clicks('#lookDone', { from: 10, to: 11, every: 40 }),
        ],
    },
    'shopping in the cellar, and a drink for Gus': {
        save:       { money: 900_000, tiles: bought(...RESTAURANT, 'dohyo'), fugu: 2, level: 1, ring: { beaten: 2, tier: 2, sparred: true, den: { book: true, way: true, door: true } } },
        stops:      [below(BENCH_PAD), below({ x: GUS.x, z: GUS.z + 0.8 })],
        ticks:      12 * SECOND,
        standStill: true,
        acts:       [...clicks('#shop [data-key="tile:rack"]', { from: 1, to: 2, every: 40 }), ...clicks('#shop .buy', { from: 2, to: 5, every: 40 }), ...taps('e', { from: 7, to: 9, every: 20, held: 4 }), ...clicks('#buyGus', { from: 9, to: 11, every: 40 })],
    },
    'seasoning and stirring a pot left half done': {
        save: {
            money: 5000, tiles: bought(...RESTAURANT, 'dohyo'), fugu:  2, level: 1,
            ring:  { beaten: 1, tier: 1, sparred: true, hires: CREW, pantry: { rice: 24, fish: 24, mush: 24 }, show: { step: 2, got: [[1, 1, 1, 1, 1], [1, 1, 1, 1, 1], [], []], lines: [] } },
        },
        stops:      [below(POT_PAD)],
        ticks:      45 * SECOND,
        standStill: true,
        withScenes: true,
        acts:       [...clicks('#cook', { from: 1, to: 2, every: 40 }), ...clicks('#showGo', { from: 3, to: 4, every: 40 }), ...taps(' ', { from: 5, to: 16, every: 90, held: 50 }), ...taps(' ', { from: 18, to: 44, every: 8 })],
    },
    'a fight whose card is tapped away': {
        ...CELLAR_SCENARIOS['a fight won and finished by hand'],
        acts: [...CELLAR_SCENARIOS['a fight won and finished by hand'].acts!, ...clicks('#fightCard', { from: 30, to: 88, every: 20 })],
    },
};
