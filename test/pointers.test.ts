// Pointing out new upgrades: a message saying what's on offer now, and an arrow at the edge of the screen that
// leads the way to it until the player has seen it.
import { describe, expect, it, vi } from 'vitest';
import { bought, loadGame, MARKET } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;
type Game = Awaited<ReturnType<typeof loadGame>>;

/** Loads a game, with the arrows' module and a camera that looks at a spot from the usual angle. */
async function setup(save: Parameters<typeof loadGame>[0]) {
  const game = await loadGame(save);
  vi.useFakeTimers();
  const pointers = await import('../src/pointers');
  const { camera, OFF } = game.render;
  const look = (x: number, z: number) => {
    camera.position.set(x + OFF.x, OFF.y, z + OFF.z);
    camera.lookAt(x, 0, z);
    camera.updateMatrixWorld();
  };
  return { g: game, upd: pointers.updPointers, look };
}
const tile = (game: Game, id: string) => game.unlocks.tiles.find(tile2 => tile2.id === id)!;
const arrows = () => [...document.querySelectorAll<HTMLElement>('.ptr')];

describe('new upgrades', () => {
  it('are announced, and pointed to while off-screen until the player has seen them', async () => {
    const { g, upd, look } = await setup({ tiles: bought('korki') });
    g.unlocks.visibleTiles(); // what's on offer from the start isn't news
    expect(elementById('toast').textContent).toBe('');
    expect(arrows()).toHaveLength(0);

    g.unlocks.applyUnlock({ id: 'pack' });
    g.unlocks.visibleTiles();
    expect(elementById('toast').textContent).toBe('Bigger arms unlocked');
    vi.advanceTimersByTime(2000); // its turn
    expect(elementById('toast').textContent).toBe('New upgrade: Casino boat ticket');

    const roulette = tile(g, 'roulette');
    look(roulette.x + 30, roulette.z); // it's off to the left
    upd(0.1);
    const [element] = arrows();
    expect(element.hidden).toBe(false);
    expect(element.textContent).toBe('🎟️');
    const [x] = element.style.transform.match(/-?[\d.]+/g)!.map(Number);
    expect(x).toBe(34); // on the left edge
    expect(Math.abs(Number((element.firstChild as HTMLElement).style.transform.match(/-?[\d.]+/)![0]))).toBeGreaterThan(2); // pointing left

    look(roulette.x, roulette.z); // in view: no arrow, and after a moment it's seen
    upd(0.6);
    expect(element.hidden).toBe(true);
    upd(0.6);
    upd(0);
    expect(arrows()).toHaveLength(0);
  });

  it('points the other way to something behind the camera, and keeps clear of the HUD', async () => {
    const { g, upd, look } = await setup({ tiles: bought('korki') });
    g.unlocks.visibleTiles();
    g.unlocks.applyUnlock({ id: 'pack' });
    g.unlocks.visibleTiles();
    const roulette = tile(g, 'roulette');
    vi.spyOn(elementById('hud'), 'getBoundingClientRect').mockReturnValue({ left: 0, right: 1024, bottom: 120 } as DOMRect);
    // the camera looks at a spot well beyond the tile, so it's behind
    g.render.camera.position.set(roulette.x, 15, roulette.z - 3);
    g.render.camera.lookAt(roulette.x, 0, roulette.z - 40);
    g.render.camera.updateMatrixWorld();
    upd(0.1);
    const [element] = arrows();
    const [, y] = element.style.transform.match(/-?[\d.]+/g)!.map(Number);
    expect(y).toBeGreaterThan(400); // the bottom of the screen, towards the camera's back
    look(roulette.x, roulette.z + 40); // now it's off the top, where the HUD is
    upd(0.1);
    expect(Number(element.style.transform.match(/-?[\d.]+/g)![1])).toBe(120 + 34); // just under the HUD
  });

  it('stop pointing once the tile has been bought', async () => {
    const { g, upd, look } = await setup({ tiles: bought('korki') });
    g.unlocks.visibleTiles();
    g.unlocks.applyUnlock({ id: 'pack' });
    g.unlocks.visibleTiles();
    look(100, 100);
    upd(0.1);
    expect(arrows()).toHaveLength(1);
    g.unlocks.applyUnlock({ id: 'roulette', silent: true }); // (moored at once: its games are on its deck)
    g.unlocks.visibleTiles();
    upd(0.1);
    expect(arrows().map(element => element.textContent)).toEqual(['🏃', '🎰', '🃏']); // the next one's, and the boat's games
  });

  it('come out together with one message; the gold tile has its own', async () => {
    const { g } = await setup({ tiles: bought(...MARKET.filter(id => id !== 'net'), 'korki') });
    g.unlocks.visibleTiles();
    g.unlocks.applyUnlock({ id: 'net' });
    g.unlocks.visibleTiles();
    expect(elementById('toast').textContent).toBe('Ice net unlocked');
    vi.advanceTimersByTime(2000);
    expect(elementById('toast').textContent).toBe('Floe Sushi is ready to open');
    vi.advanceTimersByTime(2000);
    expect(elementById('toast').classList.contains('on')).toBe(false); // nothing more: the gold tile isn't "new upgrade" news
    expect(arrows().map(element => element.textContent)).toEqual(['🏯']); // but it's pointed to

    g.unlocks.applyUnlock({ id: 'sushi', silent: true });
    g.run(0.1);
    g.unlocks.visibleTiles();
    expect(elementById('toast').textContent).toBe('New upgrades: Rice terrace, More seats, Second chef');
  });
});
