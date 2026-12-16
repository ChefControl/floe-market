import { expect, it } from 'vitest';
import { play, ringModules } from '../bot';
import { bought, FLOE_SUSHI, loadGame, MARKET } from '../helpers';
import { gameReader } from './gameState';
import { withFixedLuck } from './luck';
import { Recorder } from './recording';
import { expectSameAsRecorded } from './sameAsRecorded';

const SEED         = 1;
const STEP         = 0.05;
const TICKS_A_SEC  = 20;
const DETAIL_EVERY = 12_000;
const HOUR         = 3600;
const HALF_HOUR    = 1800;
const TIME_LIMIT   = 300_000;

it('an hour from a fresh game plays as recorded', async () =>
{
    const { game, luck } = await withFixedLuck(SEED, () => loadGame());
    const reader         = await gameReader(game, luck);
    const recorder       = new Recorder({ hashEvery: TICKS_A_SEC, detailEvery: DETAIL_EVERY });

    play({ game2: game, seconds: HOUR, dt: STEP, onTick: () => recorder.add(reader.now()) });

    expect(game.layout.stage.n).toBe(2);
    expectSameAsRecorded('long play from fresh', recorder);
}, TIME_LIMIT);

it('half an hour in the cellar plays as recorded', async () =>
{
    const { game, luck } = await withFixedLuck(SEED, () => loadGame({
        tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(4.6), ring: { sparred: false, practice: true, quiet: true },
    }));
    const reader   = await gameReader(game, luck);
    const recorder = new Recorder({ hashEvery: TICKS_A_SEC, detailEvery: DETAIL_EVERY });
    const ring     = await ringModules();
    (await import('../../src/headless')).headless.on = true;

    play({ game2: game, seconds: HALF_HOUR, dt: STEP, ring, onTick: () => recorder.add(reader.now()) });

    expect(ring.fight.currentFight().beaten).toBeGreaterThan(0);
    expectSameAsRecorded('long play in the cellar', recorder);
}, TIME_LIMIT);
