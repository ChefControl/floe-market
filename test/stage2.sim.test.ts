// Stage 2's pacing: the balance bot plays a fresh game, and every minute of Floe Sushi says what it earned and what held
// the restaurant up (docs/balance.md, "Reading the bottleneck"). Slow, so it only runs on demand:
//   SIM=1 SIM_OUT=s2.txt npx vitest run test/stage2.sim.test.ts
// SIM_MINUTES (default 50) to play longer; SIM_RICE=0 leaves the rice to the farmer and the runners once there's a farmer;
// to try a price list without editing it, S2_SET='{"farmer":{"cost":6000}}' changes tiles (`stars: 0` drops a rating
// requirement) and S2_ORDER=paddy,farmer,... puts stage 2's tiles in that order.
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { mmss, play, STYLE } from './bot';
import { loadGame } from './helpers';

/** Each minute's ticks, and how many of them saw: chefs idle and diners waiting with no rice in the kitchen, every seat
 *  taken, a chef idle, the player carrying rice or out on the farm; runner-ticks, and of those, a runner with nothing
 *  to do (at a full tray, or at the pile with nothing to fetch); and diners waiting, summed. */
interface Minute { n: number; rice: number; seats: number; chef: number; hands: number; runN: number; runIdle: number; waiting: number }

describe.runIf(process.env.SIM)('stage 2 pacing', () => {
  it('plays a fresh game', async () => {
    const game = await loadGame(), env2 = process.env;
    if (env2.S2_SET) for (const [id, record] of Object.entries(JSON.parse(env2.S2_SET) as Record<string, Record<string, unknown>>)) {
      const tile = game.unlocks.tiles.find(x => x.id === id)!;
      Object.assign(tile, record);
      if (record.stars === 0) delete (tile as { stars?: number }).stars;
    }
    if (env2.S2_ORDER) {
      const tiles2 = game.unlocks.tiles, picked = env2.S2_ORDER.split(',').map(id => tiles2.find(x => x.id === id)!);
      for (const x of picked) tiles2.splice(tiles2.indexOf(x), 1);
      tiles2.splice(tiles2.findIndex(x => x.id === 'sushi') + 1, 0, ...picked);
    }
    const restaurant2 = game.restaurant, { runners } = game.runner, point = game.player.g.position, per = new Map<number, Minute>();
    const onTick = (time: number) => {
      if (!restaurant2.sushi.built) return;
      const model = Math.floor(time / 60), x = per.get(model) ?? { n: 0, rice: 0, seats: 0, chef: 0, hands: 0, runN: 0, runIdle: 0, waiting: 0 };
      per.set(model, x);
      x.n++;
      const waiting = restaurant2.sushi.diners.filter(diner2 => diner2.state === 'wait').length, idle = restaurant2.sushi.chefs.some(chef2 => chef2.state === 'idle');
      x.waiting += waiting;
      if (idle && waiting && restaurant2.ricePot.count2 === 0 && restaurant2.sushi.portions <= 0) x.rice++;
      if (idle) x.chef++;
      if (restaurant2.sushi.seats.every(seat => seat.diner)) x.seats++;
      if (game.player.back.count('rice') > 0 || point.x < -10.2) x.hands++;
      for (const runner2 of runners) { x.runN++; if ((runner2.state === 'unload' && !restaurant2.fishTray.hasRoom()) || (runner2.state === 'load' && runner2.wait > 0.5)) x.runIdle++; }
    };
    const minutes = Number(env2.SIM_MINUTES ?? 50);
    const { bought, samples } = play({ game2: game, seconds: minutes * 60, dt: 0.05, ring: undefined, style: { ...STYLE, riceHands: env2.SIM_RICE !== '0' }, onTick });
    const out: string[] = [], open = bought.find(purchase => purchase.id === 'sushi')?.t ?? 0;
    out.push(`TILES: when, since the one before, what, price, rating (Floe Sushi opened at ${mmss(open)})`);
    let prev = 0;
    for (const purchase of bought.filter(second => game.unlocks.tiles.some(x => x.id === second.id) && second.id !== 'korki')) {
      out.push(`${mmss(purchase.t).padStart(6)}  +${mmss(purchase.t - prev).padStart(5)}  ${purchase.id.padEnd(9)} $${String(purchase.cost).padStart(8)}  ★${purchase.rating.toFixed(1)}`);
      prev = purchase.t;
    }
    out.push('\nEVERY MINUTE: earned, rating; share of it the chefs had no rice, every seat was taken, a chef stood idle, the player carried rice; runners idle; diners waiting; bought');
    let last = 0;
    for (const sample of samples.filter((_, i) => i % 6 === 5)) {
      const model = Math.floor(sample.t / 60), x = per.get(model), pc = (value: number, count2 = x?.n ?? 1) => `${String(Math.round(100 * value / Math.max(1, count2))).padStart(3)}%`;
      const buys = bought.filter(second => Math.floor(second.t / 60) === model).map(second => second.id).join(' ');
      out.push(`${mmss(sample.t).padStart(6)}  +$${String(Math.round(sample.earned - last)).padStart(8)}  ★${sample.rating.toFixed(1)}` +
        (x ? `  no rice ${pc(x.rice)}  seats full ${pc(x.seats)}  chef idle ${pc(x.chef)}  hands on rice ${pc(x.hands)}  runners idle ${pc(x.runIdle, x.runN)}  waiting ${(x.waiting / x.n).toFixed(1)}` : '') +
        `  ${buys}`);
      last = sample.earned;
    }
    expect(out.length).toBeGreaterThan(0);
    writeFileSync(env2.SIM_OUT ?? `${tmpdir()}/floe-sim2.txt`, out.join('\n') + '\n');
  }, 3_600_000);
});
