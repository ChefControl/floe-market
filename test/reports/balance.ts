// npm run sim:balance: the bot plays, and this says when it bought what, how its money grew and how its fights went.
import { totalOf, total } from '../../src/ecs/goods';
import { mmss, play, ringOf, STYLE } from '../bot';
import { bought as tiles, FLOE_SUSHI, MARKET } from '../saves';
import { A_MOMENT, everyMinute, gameFrom, report } from './report';

const ring = process.env.SIM_STAGE === '3';
const game = gameFrom(ring ? {
    tiles:   tiles(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu:    2, level:   1, reviews: Array(20).fill(4.6),
    ring:    { sparred: false, practice: true, quiet: true },
} : undefined);
const minutes = Number(process.env.SIM_MINUTES ?? 60);
const env2    = process.env;

const tryhard                                         = env2.SIM_TRY === '1';
const style                                           = { show: tryhard ? 12 : Number(env2.SIM_SHOW ?? STYLE.show), showSecs: Number(env2.SIM_SHOW_SECS ?? STYLE.showSecs), slam: env2.SIM_SLAM !== '0', help: env2.SIM_HELP !== '0', skip: env2.SIM_SKIP?.split(','), tryhard, riceHands: env2.SIM_RICE !== '0' };
const { bought, samples, trace, fights, best, books } = play({ game, seconds: minutes * 60 + A_MOMENT, dt: 0.05, ring: ring ? ringOf(game) : undefined, style });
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

for (const sample of everyMinute(samples))
{
    log(`${mmss(sample.t).padStart(6)}  $${String(Math.round(sample.money)).padStart(8)}  +$${String(Math.round(sample.earned - last)).padStart(7)}/min  ★${sample.rating.toFixed(1)}  stage ${sample.stage}` +
(ring ? `  by pot ${String(Math.round(sample.wait - lastS.wait)).padStart(2)} s, idle ${String(Math.round(sample.idle - lastS.idle)).padStart(2)} s  gong ${sample.fc}` : ''));
    last = sample.earned;
    lastS = sample;
}

const { hands: { arms }, stores, tills, farm, restaurant, player } = game;
log(`\nEND STATE: arms fish ${totalOf(arms, 'fish')} rice ${totalOf(arms, 'rice')} (cap ${arms.cap}), pile ${total(stores.pile)}, ` +
  `tray ${total(stores.fishTray)}, pot ${total(stores.ricePot)}, stack ${total(stores.fieldStack)}, ripe ${farm.cells.filter(cell => cell.grow >= 1 && !cell.taken).length}, ` +
  `register ${total(tills.register.cash)}, chefs ${restaurant.chefs.map(chef => chef.state).join('/')}, belt ${restaurant.belt.slots.filter(slot => total(slot) > 0).length}, ` +
  `diners ${restaurant.diners.length}, takeout stock ${total(game.trade.counters.takeout.stock)}, player at ${player.x.toFixed(1)},${player.z.toFixed(1)}`);
log('LAST PLANS\n' + trace.join('\n'));
report(out);
