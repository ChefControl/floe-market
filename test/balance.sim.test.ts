// Balance simulation: a bot plays a fresh game and reports when it could afford each upgrade, how money and
// earnings grow. Slow, so it only runs on demand, writing its report to SIM_OUT (or a temp file):
//   SIM=1 SIM_MINUTES=60 SIM_OUT=sim.txt npx vitest run test/balance.sim.test.ts
// SIM_STAGE=3 plays the ring instead, from just after buying in (broke, with stage 2's rating, the doors shut and the
// practice fight to come, as openCellar leaves it).
//   SIM=1 SIM_STAGE=3 SIM_MINUTES=40 SIM_OUT=sim3.txt npx vitest run test/balance.sim.test.ts
// How the bot plays the cellar (bot.ts's STYLE): SIM_SHOW=0..12 the cooking show's stars it earns (0: never
// plays it), SIM_SHOW_SECS its real seconds, SIM_SLAM=0 never slams, SIM_HELP=0 never helps a hired line,
// SIM_RICE=0 (stage 2) leaves the rice to the farmer and the runners once there's a farmer;
// SIM_SKIP=cellarcrew,street5,tier3 never buys those (a level's id with the level it stops at), SIM_TRY=1 plays to win
// as fast as it can (bot.ts's Style.tryhard: buys by the numbers, the show aced before every boss; SIM_DEBUG=1 logs
// its sums). The cellar's played
// headless (src/headless.ts) unless SIM_FULL=1, and stops ten seconds after the buyout.
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { mmss, play, ringModules, STYLE } from './bot';
import { bought as tiles, FLOE_SUSHI, loadGame, MARKET } from './helpers';

describe.runIf(process.env.SIM)('balance', () => {
  it('plays a fresh game', async () => {
    const ring = process.env.SIM_STAGE === '3';
    const game = await loadGame(ring ? {
      tiles: tiles(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(4.6),
      ring: { sparred: false, practice: true, quiet: true },
    } : undefined);
    const minutes = Number(process.env.SIM_MINUTES ?? 60), env2 = process.env;
    // (the cellar's played without its looks, the same game many times faster: headless.ts; SIM_FULL=1 draws it all)
    if (ring && env2.SIM_FULL !== '1') (await import('../src/headless')).headless.on = true;
    const tryhard = env2.SIM_TRY === '1';
    const style = { show: tryhard ? 12 : Number(env2.SIM_SHOW ?? STYLE.show), showSecs: Number(env2.SIM_SHOW_SECS ?? STYLE.showSecs), slam: env2.SIM_SLAM !== '0', help: env2.SIM_HELP !== '0', skip: env2.SIM_SKIP?.split(','), tryhard, riceHands: env2.SIM_RICE !== '0' };
    const { bought, samples, trace, fights, best, books } = play({ game2: game, seconds: minutes * 60, dt: 0.05, ring: ring ? await ringModules() : undefined, style });
    const out: string[] = [];
    const log = (label: string) => out.push(label);
    let prev = 0;
    log('PURCHASES');
    for (const purchase of bought) {
      log(`${mmss(purchase.t).padStart(6)}  +${mmss(purchase.t - prev).padStart(5)}  ${purchase.id.padEnd(9)} $${String(purchase.cost).padStart(7)}  left $${purchase.money}  ★${purchase.rating.toFixed(1)}`);
      prev = purchase.t;
    }
    if (fights.length) {
      log('\nBOSS FIGHTS: bell over at, who, turned of his crowd (needed; the gong forecast as rung), bell used, bar empty');
      for (const fight of fights) log(`${mmss(fight.t).padStart(6)}  ${fight.boss.padEnd(16)} ${fight.win ? 'WIN ' : 'LOSE'} ${String(fight.turned).padStart(4)}/${fight.n} (need ${fight.need}; forecast ${fight.forecast})  ${fight.bell.toFixed(1)} s  dry ${fight.dry.toFixed(1)} s${fight.waited ? '  (rung in a local fight)' : ''}${fight.bonus ? `  bonus +${fight.bonus}%` : ''}${fight.slam > 0 ? `  slam ${fight.slam === 2 ? 'perfect' : 'good'}` : ''}`);
    }
    if (ring) {
      log(`\nBOOKS (chips): style ${JSON.stringify(style)}`);
      log(`  earned: bowls ${Math.round(books.bowls)}, prizes ${Math.round(books.prize)}, Mama Moray's ${Math.round(books.resto)}`);
      log(`  spent: ${Object.entries(books.spent).sort((first, second) => second[1] - first[1]).map(([key, value]) => `${key} ${Math.round(value)}`).join(', ')}`);
      log(`  cooking shows: ${books.shows} (${books.showSecs} s of real time); till the buyout, stood by the pot ${Math.round(books.wait)} s, ${Math.round(books.idle)} s of it with the pot unable to cook`);
      for (const line of books.lines) log('  ' + line);
      // each stretch, from one boss beaten (or the buy-in) to the next (or the buyout): how long, chips a minute from
      // bowls, spent a minute, what was held at its end, and the share of it stood by the pot with the pot unable to cook
      const ends = bought.filter(second => second.id.startsWith('beat ') || second.id === 'buyout');
      const at = (time: number) => samples.reduce((sample, sample2) => (sample2.t <= time + 1e-6 ? sample2 : sample), samples[0]);
      log('\nSTRETCHES: to, minutes, bowls 🐡/min, spent 🐡/min, held at the end 🐡, stood idle; its local fights: how many, fans each, share fed, bowls left over');
      let from = samples[0];
      for (const end of ends) {
        const to = at(end.t), model = Math.max(1e-6, (to.t - from.t) / 60);
        const ls = books.locals.filter(local => local.t > from.t && local.t <= to.t), avg = (callback: (left2: typeof ls[0]) => number) => (ls.length ? ls.reduce((total, left2) => total + callback(left2), 0) / ls.length : 0);
        log(`  ${end.id.replace('beat ', '').padEnd(12)} ${mmss(to.t - from.t).padStart(5)}  ${String(Math.round((to.bowls - from.bowls) / model)).padStart(5)}  ${String(Math.round((to.spent - from.spent) / model)).padStart(5)}  ${String(Math.round(to.money / 1000)).padStart(6)}  ${String(Math.round((to.idle - from.idle) / (model * 60) * 100)).padStart(3)}%` +
          `   ${String(ls.length).padStart(2)} × ${String(Math.round(avg(left2 => left2.crowd))).padStart(3)} fans, ${Math.round(avg(left2 => left2.fed / left2.crowd) * 100)}% fed, ${Math.round(avg(left2 => left2.left))} left`);
        from = to;
      }
    }
    if (best.size) log(`best forecasts: ${[...best].map(([second, count2]) => `${second} ${count2}`).join(', ')}`);
    log(`\nEVERY MINUTE: money, earned in that minute, rating, stage${ring ? '; seconds of it stood by the pot, and of those with the pot unable to cook' : ''}`);
    let last = 0, lastS = samples[0];
    for (const sample of samples.filter((_, i) => i % 6 === 5)) {
      log(`${mmss(sample.t).padStart(6)}  $${String(Math.round(sample.money)).padStart(8)}  +$${String(Math.round(sample.earned - last)).padStart(7)}/min  ★${sample.rating.toFixed(1)}  stage ${sample.stage}` +
        (ring ? `  by pot ${String(Math.round(sample.wait - lastS.wait)).padStart(2)} s, idle ${String(Math.round(sample.idle - lastS.idle)).padStart(2)} s  gong ${sample.fc}` : ''));
      last = sample.earned; lastS = sample;
    }
    const restaurant2 = game.restaurant, rc = game.rice, pl = game.player;
    log(`\nEND STATE: arms fish ${pl.back.count('fish')} rice ${pl.back.count('rice')} (cap ${pl.back.cap}), pile ${game.stations.pile.count2}, ` +
      `tray ${restaurant2.fishTray.count2}, pot ${restaurant2.ricePot.count2}, stack ${rc.fieldStack.count2}, ripe ${rc.field.cells.filter(cell => cell.grow >= 1 && !cell.taken).length}, ` +
      `register ${restaurant2.register.count2}, chefs ${restaurant2.sushi.chefs.map(chef => chef.state).join('/')}, belt ${restaurant2.sushi.slots.filter(Boolean).length}, ` +
      `diners ${restaurant2.sushi.diners.length}, takeout stock ${game.counters.TAKEOUT.stock.count2}, player at ${pl.g.position.x.toFixed(1)},${pl.g.position.z.toFixed(1)}`);
    log('LAST PLANS\n' + trace.join('\n'));
    expect(out.length).toBeGreaterThan(0);
    writeFileSync(process.env.SIM_OUT ?? `${tmpdir()}/floe-sim.txt`, out.join('\n') + '\n');
  }, 3_600_000);
});
