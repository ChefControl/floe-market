// The balance sims play the cellar headless (src/headless.ts: what only draws, moves or sounds left out of the tick).
// That's only worth it while it's the same game: the bot's first minutes down there, played both ways, buy the same
// things at the same moments and fight the same fights.
import { describe, expect, it } from 'vitest';
import { play, ringModules, STYLE } from './bot';
import { bought as tiles, FLOE_SUSHI, loadGame, MARKET } from './helpers';

async function run(headless: boolean) {
  const game = await loadGame({
    tiles: tiles(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(4.6),
    ring: { sparred: false, practice: true, quiet: true },
  });
  (await import('../src/headless')).headless.on = headless;
  try {
    const { bought, fights } = play({ game2: game, seconds: 6 * 60, dt: 0.05, ring: await ringModules(), style: STYLE });
    return { bought: bought.map(purchase => `${purchase.t.toFixed(2)} ${purchase.id}`), fights: fights.map(fought => `${fought.t.toFixed(2)} ${fought.boss} ${fought.turned}/${fought.n} ${fought.win}`) };
  } finally {
    (await import('../src/headless')).headless.on = false;
  }
}

describe('the headless sims', () => {
  it('play the cellar just as the whole game does', async () => {
    const full = await run(false), headless = await run(true);
    expect(full.fights.length).toBeGreaterThan(0);
    expect(headless).toEqual(full);
  }, 120_000);
});
