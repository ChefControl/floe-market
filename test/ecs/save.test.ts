import { describe, expect, it } from 'vitest';
import { createGame } from '../../src/ecs/game';
import { restore, saveGame } from '../../src/ecs/save';
import { migrate, VERSION, type SaveData } from '../../src/ecs/saveData';
import { OLD_SAVES } from '../oldSaves';
import { readRecording, rounded } from '../parity/recording';
import { IDLE } from './idle';
import { runInNode } from './inNode';

const TICK   = 1 / 30;
const PLAYED = 300;

const TIME_LIMIT = 60_000;

const HOST = { savedAt: 0, look: null };
const KIND = Object.entries(OLD_SAVES);

const savedBy = (game: ReturnType<typeof createGame>) => JSON.parse(JSON.stringify(saveGame(game, HOST))) as SaveData;

function load(saved: unknown)
{
    const game = createGame(() => 0.5);
    restore(game, migrate(saved));

    return game;
}

// Once a boss has been beaten, loading takes the practice fight as done too.
const withPractice = (saved: SaveData) => ({ ...saved, ring: saved.ring && { ...saved.ring, sparred: true } });

interface Loaded { save: string; saved: SaveData }

// What the browser saved right after loading each of them, as recorded.
function savedInBrowser(old: unknown)
{
    const raw = JSON.stringify(old);

    for (const detail of Object.values(readRecording('old saves').details) as unknown as Loaded[])
    {
        if (detail.save === raw)
        {
            return detail.saved;
        }
    }

    throw new Error('That save was never recorded');
}

const inBrowser = KIND.map(([, old]) => ({ ...savedInBrowser(old), look: null }));

it('every old save comes back in plain Node as it does in the browser', async () =>
{
    const { browser, saved } = await runInNode('nodeSaves', Object.values(OLD_SAVES)) as { browser: boolean; saved: SaveData[] };
    expect(browser).toBe(false);
    expect(JSON.parse(JSON.stringify(saved, rounded))).toEqual(inBrowser);
}, TIME_LIMIT);

describe('a save, in the simulation alone', () =>
{
    it.each(KIND)('%s: loses nothing when it is saved and loaded again', (_, old) =>
    {
        const first  = load(old);
        const saved  = savedBy(first);
        const second = load(saved);
        expect(withPractice(savedBy(second))).toEqual(withPractice(saved));
        expect(saved.v).toBe(VERSION);
        first.stop();
        second.stop();
    });

    it.each(KIND)('%s: can be played on', (_, old) =>
    {
        const game = load(old);

        for (let i = 0; i < PLAYED; i++)
        {
            game.tick(TICK, { ...IDLE, upstairs: !game.places.level.down, away: game.places.level.down });
        }

        expect(Number.isFinite(game.wallet.money)).toBe(true);
        expect(migrate(savedBy(game))).toMatchObject({ v: VERSION, fugu: game.offer.answer });
        game.stop();
    });

    it('makes sense of tiles out of order, twice over, or without the ones they need', () =>
    {
        const tiles = [{ id: 'dohyo', done: true }, { id: 'net', done: true, paid: 1e12 }, { id: 'pack', paid: 5 }, { id: 'pack', done: true }, { id: 'chef', done: true }, { id: 'sushi', done: true }];
        const game  = load({ v: 7, money: 1e12, cash: -5, plates: 1e9, rice: '7', tiles });
        const saved = savedBy(game);
        expect(saved.cash).toBe(0);
        expect(saved.money + saved.till!).toBe(1e12);
        const again = load(saved);
        expect(withPractice(savedBy(again))).toEqual(withPractice(saved));
        game.stop();
        again.stop();
    });

    it('saves what is in the air and in their hands, half way through a busy day', () =>
    {
        const game = load(OLD_SAVES['in the middle of the market']);

        for (let i = 0; i < PLAYED; i++)
        {
            game.tick(TICK, IDLE);
            const saved = savedBy(game);
            const again = load(saved);
            expect(savedBy(again)).toMatchObject({ money: saved.money, pile: saved.pile, c1: saved.c1, c2: saved.c2, back: saved.back });
            again.stop();
        }

        game.stop();
    });

    it('refuses what was never a save', () =>
    {
        for (const raw of [null, [], 'a word', 12])
        {
            expect(() => migrate(raw)).toThrow('not a save');
        }
    });
});
