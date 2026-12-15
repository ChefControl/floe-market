// Boot sequence, render loop, autosave triggers and restart. One test: main.ts registers window-level
// listeners that would otherwise pile up across tests.
import { expect, it, vi } from 'vitest';
import { loadGame } from './helpers';

const $ = (id: string) => document.getElementById(id)!;
const stored = () => localStorage.getItem('floe-market-v1') ?? '';

it('boots from a save, renders, autosaves and restarts', async () => {
  const g = await loadGame({ money: 7 }, { main: true });
  expect($('hint').hidden).toBe(false); // how to walk, the first time on this device
  expect(stored()).toContain('"v":7'); // claims the save at once, so older tabs step aside

  // render loop
  const render = vi.spyOn(g.render.renderer, 'render');
  expect($('loading').classList.contains('done')).toBe(false); // up until the first frame is drawn
  g.frame()!(16);
  expect($('loading').classList.contains('done')).toBe(true); // fading out
  g.frame()!(32);
  expect(render).toHaveBeenCalledTimes(2);
  await vi.waitFor(() => expect(document.getElementById('loading')).toBeNull());
  expect($('cashN').textContent).toBe('7');
  expect(g.render.camera.position.y).toBeGreaterThan(10);

  // on Potato, 30 frames a second at most: a frame that comes too soon after the last is skipped
  const { choose } = await import('../src/graphics');
  choose('potato');
  render.mockClear();
  for (let t = 48; t <= 176; t += 16) g.frame()!(t);
  expect(render).toHaveBeenCalledTimes(4); // at 64, 96, 128 and 160
  choose('auto');

  // errors surface on screen
  window.dispatchEvent(new ErrorEvent('error', { message: 'boom' }));
  expect($('errMsg').textContent).toBe('Something broke: boom');
  // but not another site's, which the browser hides: that's only kept for a report
  $('err').style.display = 'none';
  window.dispatchEvent(new ErrorEvent('error', { message: 'Script error.' }));
  expect($('err').style.display).toBe('none');
  expect((await import('../src/errors')).recentErrors.slice(-1)[0]).toBe('Something broke: Script error.');

  // saves whenever the page may be going away
  g.wallet.money = 8;
  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
  expect(stored()).toContain('"money":8');
  g.wallet.money = 9;
  window.dispatchEvent(new Event('pagehide'));
  expect(stored()).toContain('"money":9');
  for (const persisted of [true, false]) {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted }));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted }));
    const { gameSession } = await import('../src/ecs/session');
    const { Clock } = await import('../src/ecs/session');
    const clock = gameSession().world.get(Clock)!;
    const before = clock.frame;
    g.frame()!(performance.now() + 100);
    expect(clock.frame).toBe(before + 1);
  }
  g.wallet.money = 11;
  window.dispatchEvent(new Event('beforeunload'));
  expect(stored()).toContain('"money":11');

  // another tab saving takes over: this one stops saving and says so
  window.dispatchEvent(new StorageEvent('storage', { key: 'floe-market-v1', newValue: 'other tab' }));
  expect($('stale').hidden).toBe(false);
  expect(document.activeElement).toBe(document.querySelector('#stale button')); // it's a dialog: focus goes there

  // restart: first tap arms, it disarms after 2.5s; a double-tap is ignored, a deliberate second tap erases
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  const btn = $('restart');
  btn.click();
  expect($('restartText').textContent).toBe('Tap again to erase progress');
  vi.advanceTimersByTime(2500);
  expect($('restartText').textContent).toBe('Restart');
  btn.click();
  btn.click();
  expect(stored()).not.toBe('');
  vi.advanceTimersByTime(700);
  vi.spyOn(console, 'error').mockImplementation(() => {}); // jsdom can't reload; it logs instead
  btn.click();
  expect(stored()).toBe('');
});

it('requests the next frame even if a renderer callback throws once', async () => {
  const g = await loadGame({}, { main: true });
  const next = vi.fn();
  vi.stubGlobal('requestAnimationFrame', next);
  vi.spyOn(g.render.renderer, 'render').mockImplementationOnce(() => { throw Error('render failure'); });
  expect(() => g.frame()!(performance.now() + 65)).toThrow('render failure');
  expect(next).toHaveBeenCalledTimes(1);
  next.mock.calls[0][0](performance.now() + 130);
  expect(next).toHaveBeenCalledTimes(2);
});
