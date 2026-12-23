import { expect, it, vi } from 'vitest';
import { loadGame } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;
const stored      = () => localStorage.getItem('floe-market-v1') ?? '';

it('boots from a save, renders, saves when the page goes away and restarts', async () =>
{
    const game = await loadGame({ money: 7 }, { main: true });
    expect(elementById('hint').hidden).toBe(false); // how to walk, the first time on this device
    expect(stored()).toContain('"savedAt":');

    // render loop
    const render = vi.spyOn(game.render.renderer, 'render');
    expect(elementById('loading').classList.contains('done')).toBe(false); // up until the first frame is drawn
    game.frame()!(16);
    expect(elementById('loading').classList.contains('done')).toBe(true); // fading out
    game.frame()!(32);
    expect(render).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(document.getElementById('loading')).toBeNull());
    expect(elementById('cashN').textContent).toBe('7');
    expect(game.render.camera.position.y).toBeGreaterThan(10);

    // on Potato, 30 frames a second at most: a frame that comes too soon after the last is skipped
    const { choose } = await import('../src/graphics');
    choose('potato');
    render.mockClear();

    for (let time = 48; time <= 176; time += 16)
    {
        game.frame()!(time);
    }

    expect(render).toHaveBeenCalledTimes(4); // at 64, 96, 128 and 160
    choose('auto');

    // errors surface on screen
    window.dispatchEvent(new ErrorEvent('error', { message: 'boom' }));
    expect(elementById('errMsg').textContent).toBe('Something broke: boom');
    // but not another site's, which the browser hides: that's only kept for a report
    elementById('err').style.display = 'none';
    window.dispatchEvent(new ErrorEvent('error', { message: 'Script error.' }));
    expect(elementById('err').style.display).toBe('none');
    expect((await import('../src/errors')).recentErrors.slice(-1)[0]).toBe('Something broke: Script error.');

    // saves whenever the page may be going away
    game.wallet.money = 8;
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(stored()).toContain('"money":8');
    game.wallet.money = 9;
    window.dispatchEvent(new Event('pagehide'));
    expect(stored()).toContain('"money":9');
    game.wallet.money = 11;
    window.dispatchEvent(new Event('beforeunload'));
    expect(stored()).toContain('"money":11');

    // another tab saving takes over: this one stops saving and says so
    window.dispatchEvent(new StorageEvent('storage', { key: 'floe-market-v1', newValue: 'other tab' }));
    expect(elementById('stale').hidden).toBe(false);
    expect(document.activeElement).toBe(document.querySelector('#stale button')); // it's a dialog: focus goes there

    // restart: first tap arms, it disarms after 2.5s; a double-tap is ignored, a deliberate second tap erases
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    const btn = elementById('restart');
    btn.click();
    expect(elementById('restartText').textContent).toBe('Tap again to erase progress');
    vi.advanceTimersByTime(2500);
    expect(elementById('restartText').textContent).toBe('Restart');
    btn.click();
    btn.click();
    expect(stored()).not.toBe('');
    vi.advanceTimersByTime(700);
    vi.spyOn(console, 'error').mockImplementation(() =>
    {}); // jsdom can't reload; it logs instead
    btn.click();
    expect(stored()).toBe('');
});

it('plays on after a frame that throws, and says so once however often it throws', async () =>
{
    const game   = await loadGame({ money: 7 }, { main: true });
    const frame  = game.frame()!;
    const errors = await import('../src/errors');
    const render = vi.spyOn(game.render.renderer, 'render');
    let queued   = 0;
    vi.stubGlobal('requestAnimationFrame', () =>
    {
        queued++;

        return 1;
    });

    // once: the next frame is still queued, and draws
    render.mockImplementationOnce(() =>
    {
        throw new Error('boom');
    });
    frame(16);
    expect(queued).toBe(1);
    expect(elementById('errMsg').textContent).toBe('Something broke: boom');
    frame(32);
    expect(render).toHaveBeenCalledTimes(2);

    // every time: one message, and the frames keep coming
    const kept = errors.recentErrors.length;
    render.mockImplementation(() =>
    {
        throw new Error('again');
    });

    for (let time = 48; time <= 112; time += 16)
    {
        frame(time);
    }

    expect(queued).toBe(7);
    expect(errors.recentErrors.length).toBe(kept + 1);
    expect(errors.recentErrors.slice(-1)[0]).toBe('Something broke: again');
});
