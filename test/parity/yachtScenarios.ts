import { GONG_PAD } from '../../src/ecs/cellarPlan';
import { CELLAR_Y, FY, GAMES, KITCHEN, LOANS, LOO, SALON, SHIP, UPPER } from '../../src/ecs/floorPlan';
import { bought, FLOE_SUSHI, MARKET } from '../helpers';
import { AT_PILE, type Act, type Scenario, type Stop } from './scenarios';

// About as many ticks as go by in a second.
const SECOND = 49;

const aboard = (x: number, z: number) => ({ x: SHIP.x + x, z: SHIP.z + z, y: UPPER });
const below  = ({ x, z }: Stop) => ({ x, z, y: CELLAR_Y });
const middle = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) => below({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 });

// On the waiter's way, by the restroom's door, and by neither.
const BY_WAITER   = aboard(-2, SALON.side - 1.3);
const BY_RESTROOM = aboard(1.38, 2.34);
const BY_TABLES   = aboard(-3.5, 0);

// Right beside the market's bin.
const MARKET_BIN = { x: 2.65, z: -5.2, y: FY };
const RESTAURANT = [...MARKET, 'sushi', ...FLOE_SUSHI];

const at    = (seconds: number) => Math.round(seconds * SECOND);
const click = (seconds: number, button: string): Act => ({ at: at(seconds), click: button });
const go    = (seconds: number, spot: Stop): Act => ({ at: at(seconds), go: spot });
const tap   = (seconds: number, key: string, held = 3): Act => ({ at: at(seconds), tap: key, held });

export const YACHT_SCENARIOS: Record<string, Scenario> = {
    'champagne, and a cry in the restroom': {
        save:       { money: 5000, tiles: bought('pack', 'roulette', 'blackjack', 'slots') },
        stops:      [BY_WAITER],
        ticks:      150 * SECOND,
        seed:       14,
        standStill: true,
        withTables: true,
        withYacht:  true,
        acts:       [
            ...[14, 20, 26, 27, 33].map(seconds => click(seconds, '#sip')), tap(38.5, 'a', 60),
            go(41, BY_WAITER), tap(45, 'Escape'), go(62, BY_TABLES), go(63, BY_WAITER), click(76, '#sip'), go(78, BY_TABLES),
            go(80, BY_RESTROOM), click(81, '#cry'), go(82, GAMES.slots), click(83, '#slotsAsk .k-main'), ...[84, 87, 90, 93, 96].map(seconds => click(seconds, '#pull')),
            go(100, BY_RESTROOM), click(101, '#cry'), go(114, GAMES.slots), click(115, '#slotsAsk .k-main'), ...[116, 119, 122, 125].map(seconds => click(seconds, '#pull')),
            go(129, BY_RESTROOM), click(130, '#cry'), tap(133.5, 'a', 100),
        ],
    },
    'throwing things away, and a coin tossed at the gong': {
        save: {
            money:  900_000, tiles:  bought(...RESTAURANT, 'dohyo'), fugu:   2, level:  1, learnt: ['gong'], hands:  { rice: 3, mush: 1 },
            ring:   { beaten: 2, tier: 2, sparred: true, hires: { washer: true, cook: true }, den: { book: true, way: true, door: true, met: { eddie: true, harry: true, tommy: true }, eddie: { boss: 2, cut: 3 } } },
        },
        stops:      [middle(LOO)],
        ticks:      60 * SECOND,
        standStill: true,
        withScenes: true,
        withYacht:  true,
        acts:       [
            tap(1, 'a', 40), go(4, middle(LOANS)), tap(5, 'a', 40), go(8, below({ x: KITCHEN.x0 + 1, z: KITCHEN.z1 - 1 })), go(12, below({ x: GONG_PAD.x, z: GONG_PAD.z })),
            tap(10, 'e'), tap(14, 'e'), tap(17, 'e'), tap(22, 'e', 30), tap(24, 'a', 30),
        ],
    },
    'a coin for a player who prefers less motion': {
        save: {
            money:  900_000, tiles:  bought(...RESTAURANT, 'dohyo'), fugu:   2, level:  1, learnt: ['gong'],
            ring:   { beaten: 3, tier: 2, sparred: true, hires: { washer: true, cook: true }, den: { book: true, way: true, door: true, met: { eddie: true, harry: true, tommy: true }, eddie: { boss: 3, cut: 5 } } },
        },
        stops:      [below({ x: GONG_PAD.x, z: GONG_PAD.z })],
        ticks:      20 * SECOND,
        standStill: true,
        lessMotion: true,
        withYacht:  true,
        acts:       [tap(11.5, 'e'), tap(11.8, 'e'), click(14, '#coin')],
    },
    'throwing fish in the bin': {
        save:       { money: 500, tiles: bought('pack', 'turret', 'runner'), pile: 20, back: 4 },
        stops:      [MARKET_BIN],
        ticks:      30 * SECOND,
        standStill: true,
        withYacht:  true,
        acts:       [tap(2, 'e'), go(4, AT_PILE), go(9, MARKET_BIN), tap(10, 'e', 60), tap(13, 'e'), go(15, { x: -1, z: 0 }), go(17, AT_PILE)],
    },
};
