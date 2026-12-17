// Per-device progress: what's saved, migration, damaged saves, and multiple tabs.
import { describe, expect, it, vi } from 'vitest';
import { loadGame } from './helpers';

const KEY       = 'floe-market-v1';
const AUTOSAVES = 2500;
const stored    = () => JSON.parse(localStorage.getItem(KEY)!);

describe('loading', () =>
{
    it('backs up an unreadable save instead of overwriting it', async () =>
    {
        const game = await loadGame('{broken');
        expect(localStorage.getItem('floe-market-backup')).toBe('{broken');
        game.saveMod.save();
        expect(stored().v).toBe(7);
        expect(localStorage.getItem('floe-market-backup')).toBe('{broken');
    });

    it('keeps going when storage is unavailable', async () =>
    {
        const game = await loadGame({ money: 3 });
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() =>
        {
            throw new Error('denied');
        });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() =>
        {
            throw new Error('quota');
        });
        vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() =>
        {
            throw new Error('denied');
        });
        expect(() => game.saveMod.save()).not.toThrow();
        expect(() => game.saveMod.wipeSave()).not.toThrow();
        expect(game.saveMod.load()).toBe(false);
    });
});

describe('several tabs', () =>
{
    it('stops saving once another tab has saved', async () =>
    {
        const game = await loadGame({ money: 5 });
        game.saveMod.save();
        localStorage.setItem(KEY, 'newer progress from another tab');
        game.saveMod.save();
        expect(localStorage.getItem(KEY)).toBe('newer progress from another tab');
        expect(game.saveMod.isStale()).toBe(true);
        expect(document.getElementById('stale')!.hidden).toBe(false);
    });
});

describe('storage durability', () =>
{
    it('asks the browser to keep storage once the player has made progress', async () =>
    {
        const storage = { persisted: vi.fn().mockResolvedValue(false), persist: vi.fn().mockResolvedValue(true) };
        Object.defineProperty(navigator, 'storage', { value: storage, configurable: true });
        const game = await loadGame({ money: 5 });
        game.saveMod.save();
        expect(storage.persisted).not.toHaveBeenCalled();
        game.unlocks.tiles[0].paid = 1;
        game.saveMod.save();
        game.saveMod.save();
        await vi.waitFor(() => expect(storage.persist).toHaveBeenCalledOnce());
    });

    it('saves by itself every few seconds', async () =>
    {
        const game = await loadGame({ money: 5 });
        vi.useFakeTimers();
        game.saveMod.startAutosave();
        game.wallet.money = 6;
        vi.advanceTimersByTime(AUTOSAVES - 1);
        expect(stored().money).toBe(5);
        vi.advanceTimersByTime(1);
        expect(stored().money).toBe(6);
        game.wallet.money = 7;
        vi.advanceTimersByTime(AUTOSAVES);
        expect(stored().money).toBe(7);
    });
});
