// The stage 3 tests' game: the ring bought and the player down in the cellar (stage3*.test.ts). Stage 3's tests are in
// four files so CI can run them side by side: each one loads the game for every test, and in one file they took over
// eight minutes.
import { bought, FLOE_SUSHI, loadGame, MARKET, type SaveFixture } from './helpers';

export const elementById = (id: string) => document.getElementById(id)!;
export const SUSHI = [...MARKET, 'sushi', ...FLOE_SUSHI];

/** A game in stage 3 (the ring bought), down in the cellar unless `level` says otherwise. */
export async function ring(save: SaveFixture = {}) {
  const game = await loadGame({ tiles: bought(...SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(5), ...save });
  const [cellar, plan, fight, dohyo, gong, swarm, front, stage, ringSound] = await Promise.all([
    import('../src/cellar'), import('../src/cellarPlan'), import('../src/fight'), import('../src/dohyo'), import('../src/gong'),
    import('../src/swarm'), import('../src/front'), import('../src/stage'), import('../src/ringSound'),
  ]);
  const at = (point: { x: number; z: number }) => game.player.g.position.set(point.x, cellar.CY, point.z);
  /** The cellar now (fight.ts swaps its state object, so always read it fresh). */
  const compute = () => fight.currentFight();
  /** Stands on a tile with the money for it until it's bought (or, for a room's upgrade, at the crafting bench, and
   *  taps it in its room's tab). */
  const buy = (id: string) => {
    const tile = game.unlocks.tiles.find(x => x.id === id)!;
    if (tile.menu) {
      at(plan.ROOM_MENUS[tile.menu]);
      game.run(0.1);
      // (the bench's menu opens folded, as its Craft button: tap it open, then the room's tab)
      if (document.getElementById('shop')!.hidden) document.getElementById('craft')!.click();
      document.querySelector<HTMLButtonElement>(`#shopTabs [data-tab="${tile.menu}"]`)?.click();
      // (a computer's list: its price button; a touch screen's cards: pick its card, then buy it)
      const price = document.querySelector<HTMLButtonElement>(`#shopRows [data-tile="${id}"] button.cost`);
      if (!price) document.querySelector<HTMLButtonElement>(`#shopRows [data-tile="${id}"]`)?.click();
      const button = price ?? document.querySelector<HTMLButtonElement>('#shopPick .buy');
      if (!button || button.disabled || (!price && !document.querySelector(`#shopRows [data-tile="${id}"][aria-pressed="true"]`))) throw new Error(`${id} isn't on sale in its menu`);
      button.click();
      game.run(0.1);
      return tile;
    }
    at(tile);
    game.press('e');
    const count = tile.line ? compute().lines[tile.line].n : -1;
    game.runUntil(() => (tile.line ? compute().lines[tile.line].n > count : tile.done), 15);
    game.press('e', 'keyup');
    game.run(0.1);
    return tile;
  };
  return { g: game, cellar, plan, fight, dohyo, gong, swarm, front, stage, ringSound, at, F: compute, buy };
}
/** The stage 3 upgrades on offer now: on tiles, and in the rooms' menus. */
export const offered = (game: Awaited<ReturnType<typeof loadGame>>) =>
  [...game.unlocks.visibleTiles().filter(tile => tile.stage === 3), ...game.unlocks.menuOffer()].map(tile => tile.id);

export { elementById as $ };
