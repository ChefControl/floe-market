// The same game twice, side by side: once with everything that draws it, and once with the rules alone.
import { expect, it, vi } from 'vitest';
import { createGame, type Game } from '../src/ecs/game';
import { BIN_PADS, GONG_PAD, LADDER_FOOT, POT_PAD } from '../src/ecs/cellarPlan';
import { GAMES } from '../src/ecs/floorPlan';
import { strikeGong } from '../src/ecs/gong';
import { seededLuck } from '../src/ecs/luck';
import { COUNTER_DROP, PAD, PILE, SLED_DROP } from '../src/ecs/marketPlan';
import { standAt } from '../src/ecs/player';
import { spinWheel } from '../src/ecs/roulette';
import { restore } from '../src/ecs/save';
import { migrate } from '../src/ecs/saveData';
import { sitDown } from '../src/ecs/seats';
import { bought, FLOE_SUSHI, loadGame, MARKET, RING_DONE, type SaveFixture } from './helpers';

const SAME_LUCK  = 0.37;
const SEEDS      = 2 ** 32;
const TICK       = 1 / 60;
const TICKS      = 3600;
const LOOK_EVERY = 60;
const SAVE_KEY   = 'floe-market-v1';
const TIME_LIMIT = 120_000;

// A button in the drawn game, and the command it gives in the other one.
interface Act { button: string; command: (game: Game) => unknown }

// Where the player's put, and what they do there, a second apart.
interface Stop { at: { x: number; y?: number; z: number }; does?: Act[] }

// Near the end of each stop.
const WALKS = new Set(Array.from({ length: 40 }, (_, i) => i + 800));

const SIT: Act  = { button: '#rouletteAsk .k-main', command: ({ casino }) => sitDown(casino.roulette.seat) };
const SPIN: Act = { button: '#spin', command: ({ casino }) => spinWheel(casino, { bet: 'red', stake: 250 }) };
const RING: Act = { button: '#gongGo', command: game => strikeGong(game, { isHurried: false }) };

const CELLAR_SAVE: SaveFixture = { tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), money: 5000, fugu: 2, level: 1, ring: { ...RING_DONE, beaten: 2 } };

interface Played { name: string; save: SaveFixture; stops: Stop[]; came: (game: Game) => boolean }

// `came` is whether what they did came off.
const PLAYED: Played[] = [
    {
        name:  'the first market', save:  { money: 500 }, stops: [{ at: PAD }, { at: PILE }, { at: COUNTER_DROP }, { at: SLED_DROP }],
        came:  ({ wallet }) => wallet.money > 500,
    },
    {
        name:  'Floe Sushi with everything bought', save:  { tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI), money: 5000 },
        stops: [{ at: PAD }, { at: GAMES.roulette, does: [SIT, SPIN] }],
        came:  ({ casino }) => casino.roulette.seat.greeted >= 0 && casino.roulette.spin === null,
    },
    {
        name:  'the cellar through a fight', save:  CELLAR_SAVE,
        stops: [{ at: BIN_PADS.rice }, { at: POT_PAD }, { at: GONG_PAD, does: [RING] }, { at: LADDER_FOOT }],
        came:  ({ cellar }) => cellar.fight.rush !== null,
    },
];

it.each(PLAYED)('$name goes the same way without any graphics', async ({ save, stops, came }) =>
{
    const chance                             = vi.spyOn(Math, 'random').mockReturnValue(SAME_LUCK);
    const { game, press, simulation: drawn } = await loadGame(save);
    chance.mockRestore();
    const { seesLesson }        = await import('../src/tutorial');
    const { buyHeld, inputVec } = await import('../src/input');
    const bare                  = createGame(seededLuck(SAME_LUCK * SEEDS));
    restore(bare, migrate(JSON.parse(localStorage.getItem(SAVE_KEY)!)));

    for (let i = 0; i < TICKS; i++)
    {
        const ticksThere = i % (TICKS / stops.length);
        const stop       = stops[(i - ticksThere) / (TICKS / stops.length)];

        for (const { player } of ticksThere === 0 ? [drawn, bare] : [])
        {
            standAt(player, stop.at);
        }

        const act = ticksThere % LOOK_EVERY === 0 && stop.does?.[ticksThere / LOOK_EVERY - 1];

        if (act)
        {
            document.querySelector<HTMLButtonElement>(act.button)!.click();
            act.command(bare);
        }

        press('d', WALKS.has(ticksThere) ? 'keydown' : 'keyup');

        game.tick(TICK);
        bare.tick(TICK, { steer: inputVec, buying: buyHeld, hurry: () => false, sees: seesLesson, listening: () => true });

        if (i % LOOK_EVERY === 0)
        {
            expect(stateOf(drawn), `tick ${i}`).toEqual(stateOf(bare));
        }
    }

    expect(came(bare)).toBe(true);
}, TIME_LIMIT);

// Everything in a game but who's listening to it. What's met twice is only named.
function stateOf(game: Game)
{
    const met = new Map<object, string>();

    return plain(game, '', met);
}

function plain(value: unknown, path: string, met: Map<object, string>): unknown
{
    if (typeof value === 'function')
    {
        return 'function';
    }

    if (typeof value !== 'object' || value === null)
    {
        return value;
    }

    if (met.has(value))
    {
        return `same as ${met.get(value)}`;
    }

    met.set(value, path);

    if (value instanceof Set || value instanceof Map)
    {
        return [...value].map((item, i) => plain(item, `${path}[${i}]`, met));
    }

    const entries = Object.entries(value).filter(([name]) => !/watch$/i.test(name));
    const copied  = entries.map(([name, part]) => [name, plain(part, `${path}.${name}`, met)]);

    return Object.fromEntries(copied);
}
