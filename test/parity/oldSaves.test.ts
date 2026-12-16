import { afterEach, expect, it, vi } from 'vitest';
import { loadGame } from '../helpers';
import { OLD_SAVES } from '../oldSaves';
import { gameReader } from './gameState';
import { withFixedLuck } from './luck';
import { Recorder } from './recording';
import { expectSameAsRecorded } from './sameAsRecorded';

const SEED       = 11;
const TICK       = 1 / 30;
const PLAYED     = 120;
const TIME_LIMIT = 120_000;

afterEach(() =>
{
    vi.useRealTimers();
});

const DAMAGED = ['{broken', 'null', '[]', '"a word"'];

it('loads every old save as recorded, and plays on from it', async () =>
{
    const recorder = new Recorder({ hashEvery: 1, detailEvery: 1 });

    for (const save of [...DAMAGED, ...Object.values(OLD_SAVES).map(old => JSON.stringify(old))])
    {
        await loadInto(recorder, save);
    }

    expect(recorder.recording().ticks).toBe((DAMAGED.length + Object.keys(OLD_SAVES).length) * 2);
    expectSameAsRecorded('old saves', recorder);
}, TIME_LIMIT);

// As it has just loaded, and after a few seconds of play.
async function loadInto(recorder: Recorder, save: string)
{
    const { game, luck } = await withFixedLuck(SEED, () => loadGame(save));
    const reader         = await gameReader(game, luck);
    const look           = await roomReader(game);
    recorder.add({ save, ...reader.now(), ...look(), saved: reader.saved() });

    for (let i = 0; i < PLAYED; i++)
    {
        game.game.tick(TICK);
    }

    recorder.add({ save, ...reader.now(), ...look(), saved: reader.saved() });
}

// What's built and for sale, what things cost, and what the player knows.
async function roomReader(game: Awaited<ReturnType<typeof loadGame>>)
{
    const { offer }         = await import('../../src/offer');
    const { learntLessons } = await import('../../src/tutorial');
    const { front }         = await import('../../src/front');
    const { simulation }    = game;

    return () => ({
        tiles:  game.unlocks.tiles.map(({ id, paid, done, open }) => [id, paid, done, open]),
        lying:  simulation.upgrades.lying.map(({ id }) => id),
        prices: [game.counters.C1.price, game.counters.SLED.price, game.counters.TAKEOUT.price],
        arms:   [game.player.back.cap, simulation.player.speed],
        places: simulation.places,
        offer:  [offer.answer, offer.isWaiting],
        front:  [front.till, front.boughtOut],
        learnt: learntLessons(),
        season: [simulation.season.i, simulation.season.from, simulation.season.k],
        gifts:  [simulation.presents.given, simulation.presents.tile.paid],
        backup: localStorage.getItem('floe-market-backup'),
        stage3: localStorage.getItem('floe-market-stage3'),
        chip:   document.getElementById('season')!.textContent,
    });
}
