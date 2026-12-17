// The bot plays two long games on the rules alone, compared second by second with how they went before.
import { expect, it } from 'vitest';
import { play, ringOf } from '../bot';
import { createGame, type Game } from '../../src/ecs/game';
import { seededLuck } from '../../src/ecs/luck';
import { restore } from '../../src/ecs/save';
import { migrate } from '../../src/ecs/saveData';
import { bought, FLOE_SUSHI, MARKET, saveText, type SaveFixture } from '../saves';
import { seeded } from '../setup';
import { WHILE_LOADING } from './luck';
import { Recorder } from './recording';
import { expectSameAsRecorded } from './sameAsRecorded';
import { stateOf } from './state';

const SEED         = 1;
const SEEDS        = 2 ** 32;
const STEP         = 0.05;
const TICKS_A_SEC  = 20;
const DETAIL_EVERY = 1200;
const HOUR         = 3600;
const HALF_HOUR    = 1800;
const TIME_LIMIT   = 60_000;

// The luck the rules draw on once the game has loaded is counted.
function startGame(save?: SaveFixture)
{
    const ruling = seeded(SEED);
    const luck   = { draws: 0, next: seededLuck(WHILE_LOADING * SEEDS) };
    const game   = createGame(() => luck.next());

    if (save)
    {
        restore(game, migrate(JSON.parse(saveText(save))));
    }

    luck.next = () =>
    {
        luck.draws++;

        return ruling();
    };

    return { game, luck };
}

// The whole game, but for the lessons: how long one has been in view depends on the screen.
function rulesNow(game: Game)
{
    const { lessons, ...state } = stateOf(game) as Record<string, unknown>;
    expect(lessons).toBeDefined();

    return state;
}

function playRecorded(name: string, { save, seconds }: { save?: SaveFixture; seconds: number })
{
    const { game, luck } = startGame(save);
    const recorder       = new Recorder({ hashEvery: 1, detailEvery: DETAIL_EVERY });
    const ring           = save ? ringOf(game) : undefined;
    let ticks            = 0;

    const onTick = () =>
    {
        ticks++;

        if (ticks % TICKS_A_SEC === 0)
        {
            recorder.add({ draws: luck.draws, ...rulesNow(game) });
        }
    };

    play({ game, seconds, dt: STEP, ring, onTick });
    expectSameAsRecorded(name, recorder);

    return game;
}

it('an hour from a fresh game plays as recorded', () =>
{
    expect(playRecorded('an hour from a fresh game', { seconds: HOUR }).places.stage.n).toBe(2);
}, TIME_LIMIT);

it('half an hour in the cellar plays as recorded', () =>
{
    const save: SaveFixture = {
        tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(4.6), ring: { sparred: false, practice: true, quiet: true },
    };
    expect(playRecorded('half an hour in the cellar', { save, seconds: HALF_HOUR }).cellar.fight.beaten).toBeGreaterThan(0);
}, TIME_LIMIT);
