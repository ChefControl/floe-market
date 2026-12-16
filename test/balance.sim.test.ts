import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { mmss, play, ringModules, STYLE } from './bot';
import { bought as tiles, FLOE_SUSHI, loadGame, MARKET } from './helpers';

describe.runIf(process.env.SIM)('balance', () =>
{
    it('plays a fresh game', async () =>
    {
        const ring = process.env.SIM_STAGE === '3';
        const game = await loadGame(ring ? {
            tiles:   tiles(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu:    2, level:   1, reviews: Array(20).fill(4.6),
            ring:    { sparred: false, practice: true, quiet: true },
        } : undefined);
        const minutes = Number(process.env.SIM_MINUTES ?? 60);
        const env2    = process.env;

        // (the cellar's played without its looks, the same game many times faster: headless.ts; SIM_FULL=1 draws it all)
        if (ring && env2.SIM_FULL !== '1')
        {
            (await import('../src/headless')).headless.on = true;
        }

        const tryhard                                         = env2.SIM_TRY === '1';
        const style                                           = { show: tryhard ? 12 : Number(env2.SIM_SHOW ?? STYLE.show), showSecs: Number(env2.SIM_SHOW_SECS ?? STYLE.showSecs), slam: env2.SIM_SLAM !== '0', help: env2.SIM_HELP !== '0', skip: env2.SIM_SKIP?.split(','), tryhard, riceHands: env2.SIM_RICE !== '0' };
        const { bought, samples, trace, fights, best, books } = play({ game2: game, seconds: minutes * 60, dt: 0.05, ring: ring ? await ringModules() : undefined, style });
        const out: string[]                                   = [];
        const log                                             = (label: string) => out.push(label);
        let prev                                              = 0;
        log('PURCHASES');

        for (const purchase of bought)
        {
            log(`${mmss(purchase.t).padStart(6)}  +${mmss(purchase.t - prev).padStart(5)}  ${purchase.id.padEnd(9)} $${String(purchase.cost).padStart(7)}  left $${purchase.money}  ★${purchase.rating.toFixed(1)}`);
            prev = purchase.t;
        }

        if (fights.length)
        {
            log('\nBOSS FIGHTS: bell over at, who, turned of his crowd (needed; the gong forecast as rung), bell used, bar empty');

            for (const fight of fights)
            {
                log(`${mmss(fight.t).padStart(6)}  ${fight.boss.padEnd(16)} ${fight.win ? 'WIN ' : 'LOSE'} ${String(fight.turned).padStart(4)}/${fight.n} (need ${fight.need}; forecast ${fight.forecast})  ${fight.bell.toFixed(1)} s  dry ${fight.dry.toFixed(1)} s${fight.waited ? '  (rung in a local fight)' : ''}${fight.bonus ? `  bonus +${fight.bonus}%` : ''}${fight.slam > 0 ? `  slam ${fight.slam === 2 ? 'perfect' : 'good'}` : ''}`);
            }
        }

        if (ring)
        {
            log(`\nBOOKS (chips): style ${JSON.stringify(style)}`);
            log(`  earned: bowls ${Math.round(books.bowls)}, prizes ${Math.round(books.prize)}, Mama Moray's ${Math.round(books.resto)}`);
            log(`  spent: ${Object.entries(books.spent).sort((first, second) => second[1] - first[1]).map(([key, value]) => `${key} ${Math.round(value)}`).join(', ')}`);
            log(`  cooking shows: ${books.shows} (${books.showSecs} s of real time); till the buyout, stood by the pot ${Math.round(books.wait)} s, ${Math.round(books.idle)} s of it with the pot unable to cook`);

            for (const line of books.lines)
            {
                log('  ' + line);
            }

            const ends = bought.filter(second => second.id.startsWith('beat ') || second.id === 'buyout');
            const at   = (time: number) => samples.reduce((sample, sample2) => (sample2.t <= time + 1e-6 ? sample2 : sample), samples[0]);
            log('\nSTRETCHES: to, minutes, bowls 🐡/min, spent 🐡/min, held at the end 🐡, stood idle; its local fights: how many, fans each, share fed, bowls left over');
            let from = samples[0];

            for (const end of ends)
            {
                const to    = at(end.t);
                const model = Math.max(1e-6, (to.t - from.t) / 60);
                const ls    = books.locals.filter(local => local.t > from.t && local.t <= to.t);
                const avg   = (callback: (left2: typeof ls[0]) => number) => (ls.length ? ls.reduce((total, left2) => total + callback(left2), 0) / ls.length : 0);
                log(`  ${end.id.replace('beat ', '').padEnd(12)} ${mmss(to.t - from.t).padStart(5)}  ${String(Math.round((to.bowls - from.bowls) / model)).padStart(5)}  ${String(Math.round((to.spent - from.spent) / model)).padStart(5)}  ${String(Math.round(to.money / 1000)).padStart(6)}  ${String(Math.round((to.idle - from.idle) / (model * 60) * 100)).padStart(3)}%` +
          `   ${String(ls.length).padStart(2)} × ${String(Math.round(avg(left2 => left2.crowd))).padStart(3)} fans, ${Math.round(avg(left2 => left2.fed / left2.crowd) * 100)}% fed, ${Math.round(avg(left2 => left2.left))} left`);
                from = to;
            }
        }

        if (best.size)
        {
            log(`best forecasts: ${[...best].map(([second, count2]) => `${second} ${count2}`).join(', ')}`);
        }

        log(`\nEVERY MINUTE: money, earned in that minute, rating, stage${ring ? '; seconds of it stood by the pot, and of those with the pot unable to cook' : ''}`);
        let last  = 0;
        let lastS = samples[0];

        for (const sample of samples.filter((_, i) => i % 6 === 5))
        {
            log(`${mmss(sample.t).padStart(6)}  $${String(Math.round(sample.money)).padStart(8)}  +$${String(Math.round(sample.earned - last)).padStart(7)}/min  ★${sample.rating.toFixed(1)}  stage ${sample.stage}` +
        (ring ? `  by pot ${String(Math.round(sample.wait - lastS.wait)).padStart(2)} s, idle ${String(Math.round(sample.idle - lastS.idle)).padStart(2)} s  gong ${sample.fc}` : ''));
            last = sample.earned;
            lastS = sample;
        }

        const restaurant2 = game.restaurant;
        const rc          = game.rice;
        const pl          = game.player;
        log(`\nEND STATE: arms fish ${pl.back.count('fish')} rice ${pl.back.count('rice')} (cap ${pl.back.cap}), pile ${game.stations.pile.totalCount}, ` +
      `tray ${restaurant2.fishTray.totalCount}, pot ${restaurant2.ricePot.totalCount}, stack ${rc.fieldStack.totalCount}, ripe ${game.simulation.farm.cells.filter(cell => cell.grow >= 1 && !cell.taken).length}, ` +
      `register ${restaurant2.register.totalCount}, chefs ${game.simulation.restaurant.chefs.map(chef => chef.state).join('/')}, belt ${restaurant2.beltSlots.filter(slot => slot.totalCount > 0).length}, ` +
      `diners ${game.simulation.restaurant.diners.length}, takeout stock ${game.counters.TAKEOUT.stock.totalCount}, player at ${pl.g.position.x.toFixed(1)},${pl.g.position.z.toFixed(1)}`);
        log('LAST PLANS\n' + trace.join('\n'));
        expect(out.length).toBeGreaterThan(0);
        writeFileSync(process.env.SIM_OUT ?? `${tmpdir()}/floe-sim.txt`, out.join('\n') + '\n');
    }, 3_600_000);
});
