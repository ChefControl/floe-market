import { GAMES } from '../../src/ecs/floorPlan';
import { bought } from '../helpers';
import type { Act, Scenario } from './scenarios';

// About as many ticks as go by in a second.
const SECOND = 49;

const ON_DECK = { x: GAMES.roulette.x + 1.3, y: GAMES.roulette.y, z: GAMES.roulette.z };
const PASSES  = bought('pack', 'roulette', 'blackjack', 'slots');

const click = (seconds: number, ...buttons: string[]): Act[] => buttons.map((button, i) => ({ at: Math.round(seconds * SECOND) + i, click: button }));
const go    = (seconds: number, spot: Act['go']): Act => ({ at: Math.round(seconds * SECOND), go: spot });

// Presses whatever a hand has got to, over and over: buttons that aren't there are left alone.
function playHands({ from, hands }: { from: number; hands: number })
{
    const acts: Act[] = [];

    for (let hand = 0; hand < hands; hand++)
    {
        const at    = from + hand * 11;
        const moves = [['#hit'], ['#double', '#stand'], ['#split', '#stand'], ['#stand']][hand % 4];
        acts.push(...click(at, '#deal'), ...click(at + 4, hand % 2 ? '#insureYes' : '#insureNo'), ...click(at + 4.5, ...moves), ...click(at + 6, '#stand'), ...click(at + 7, '#stand'));
    }

    return acts;
}

function pulls({ from, count }: { from: number; count: number })
{
    const acts: Act[] = [];

    for (let i = 0; i < count; i++)
    {
        acts.push(...click(from + i * 3, '#pull'));
    }

    return acts;
}

export const CASINO_SCENARIOS: Record<string, Scenario> = {
    'a visit to the roulette table': {
        save:       { money: 2000, tiles: PASSES }, stops:      [GAMES.roulette], ticks:      68 * SECOND, standStill: true, withTables: true,
        acts:       [
            ...click(0.5, '#rouletteAsk .k-main'), ...click(1, '#roulette [data-stake="2"]', '#spin'),
            ...click(9, '[data-bet="green"]', '#roulette [data-stake="all"]', '#roulette [data-stake="undo"]', '#spin'), go(11, ON_DECK), go(12, GAMES.roulette),
            ...click(17, '[data-bet="black"]', '#spin'), go(18, ON_DECK), go(26, GAMES.roulette), ...click(27, '#rouletteAsk .k-main'),
            ...click(28, '[data-bet="red"]', '#spin'), ...click(36, '#spin'), ...click(44, '#spin'), ...click(52, '#spin'), ...click(60, '#roulette [data-stake="all"]', '#spin'),
        ],
    },
    'a visit to the blackjack table': {
        save:       { money: 5000, tiles: PASSES }, stops:      [GAMES.blackjack], ticks:      160 * SECOND, standStill: true, withTables: true,
        acts:       [
            ...click(0.5, '#blackjackAsk .k-main'), ...click(1, '#blackjack [data-stake="2"]'), ...click(12, '#cutBtn'),
            ...playHands({ from: 20, hands: 10 }),
            ...click(130, '#deal'), go(133, ON_DECK), go(137, GAMES.blackjack), ...click(139, '#stand'), ...click(146, '#deal'), go(148.5, ON_DECK),
        ],
    },
    'a visit to the slot machine': {
        save:       { money: 3000, tiles: PASSES }, stops:      [GAMES.slots], ticks:      62 * SECOND, standStill: true, withTables: true,
        acts:       [
            ...click(0.5, '#slotsAsk .k-main'), ...click(1, '#pull'), ...click(4, '#slots [data-stake="2"]', '#pull'), ...click(7, '#pull'), go(7.5, ON_DECK), go(8, GAMES.slots),
            ...click(11, '#pull'), go(11.5, ON_DECK), go(16, GAMES.slots), ...click(17, '#slotsAsk .k-main'), ...pulls({ from: 18, count: 13 }), ...click(58, '#slots [data-stake="all"]', '#pull'),
        ],
    },
};

// Played with and without graphics too, for what the others never do. It isn't recorded.
export const MORE_CASINO: Record<string, Scenario> = {
    'a pair split at the blackjack table': {
        save:       { money: 5000, tiles: PASSES },
        stops:      [GAMES.blackjack],
        ticks:      90 * SECOND,
        standStill: true,
        seed:       10,
        acts:       [
            ...click(0.5, '#blackjackAsk .k-main'), ...click(1, '#blackjack [data-stake="2"]'), ...click(12, '#cutBtn'),
            ...[20, 31, 42, 53, 64, 75].flatMap(at => [...click(at, '#deal'), ...click(at + 4, '#insureNo'), ...click(at + 4.5, '#split'), ...click(at + 7, '#stand'), ...click(at + 9, '#stand')]),
        ],
    },
};
