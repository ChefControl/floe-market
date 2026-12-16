// How the next fight would go, and what the cellar usually makes: both played out on a copy, which is then forgotten.
import { READY } from './cellarHands';
import { BONUS_S, ING, type Boss } from './cellarNumbers';
import { BAR_PAD, POT_PAD, type Ing } from './cellarPlan';
import { nextBoss, rehearsalOf, type Cellar } from './cellar';
import { handsFree, ledgeSpot, newWorker } from './cellarCrew';
import { playCellar } from './cellarDay';
import type { Carry, Fight, Step } from './fightRecord';
import { Cargo, stockOf, total } from './goods';
import { seeOut } from './bout';
import { forgetFix, startRush, worstShort } from './rush';

const STEP           = 0.05;
const AN_IDLE_WHILE  = 300;
const GOOD_FOR       = 0.5;
const LAST_OUT_STEPS = 400;
const FIGHT_STEPS    = 4000;

type Ready = Exclude<Carry, { k: 'bowl' }>;

export interface Forecast { boss: Boss; turned: number; worst: Ing | null; at: number }

// A night to think through: how many Eddie keeps at home, and what the cooking show would add.
interface Night { kept?: number; bonus?: number; need?: number }

// Null when nobody's next, or he's in already.
export function forecastNight(cellar: Cellar, { kept = 0, bonus = 0, need }: Night): Forecast | null
{
    const { fight, forecasts } = cellar;
    const boss                 = nextBoss(fight);

    if (!boss || fight.rush || fight.called)
    {
        return null;
    }

    const key  = `${kept}|${bonus}|${need ?? ''}`;
    const last = forecasts.get(key);

    if (last && last.beaten === fight.beaten && last.forecast.boss === boss && fight.t - last.t < GOOD_FOR && fight.t >= last.t)
    {
        return last.forecast;
    }

    const forecast = worseOf(cellar, { boss, kept, bonus, need });
    forecasts.set(key, { t: fight.t, beaten: fight.beaten, forecast });

    return forecast;
}

// With the crew's hands free, the player might just stay at the pot. It promises the worse of the two.
function worseOf(cellar: Cellar, night: Night & { boss: Boss })
{
    const helping = rehearse(cellar, { ...night, atPot: false });

    if (!cellar.places.level.down || !handsFree(cellar.fight) || (night.need !== undefined && helping.turned < night.need))
    {
        return helping;
    }

    const cooking = rehearse(cellar, { ...night, atPot: true });

    return cooking.turned < helping.turned ? cooking : helping;
}

function rehearse(cellar: Cellar, { boss, kept = 0, bonus = 0, atPot }: Night & { boss: Boss; atPot: boolean }): Forecast
{
    const trial     = rehearsalOf(cellar);
    const { fight } = trial;

    if (bonus)
    {
        fight.bonus = { pct: bonus, t: BONUS_S };
    }

    if (cellar.places.level.down)
    {
        joinCrew(cellar, fight, { atPot });
    }

    callHim(trial, kept);

    for (let i = 0; i < FIGHT_STEPS && !fight.rush!.done; i++)
    {
        playCellar(trial, STEP);
    }

    const rush = fight.rush!;

    return { boss, turned: rush.turned, worst: worstShort(rush), at: rush.t };
}

function callHim(trial: Cellar, kept: number)
{
    const { fight } = trial;

    if (!seeOut(trial))
    {
        startRush(trial, kept, null);

        return;
    }

    forgetFix(fight);

    for (let i = 0; i < LAST_OUT_STEPS && fight.called; i++)
    {
        playCellar(trial, STEP);
    }

    fight.rush!.n -= kept;
    fight.rush!.kept = kept;
}

// What the kitchen makes in a second with the crew alone, right after the player's gone up.
export function usualIncome(cellar: Cellar)
{
    if (cellar.fight.rush || cellar.fight.called)
    {
        return 0;
    }

    const trial = rehearsalOf(cellar);

    for (let time = 0; time < AN_IDLE_WHILE; time += STEP)
    {
        playCellar(trial, STEP);
    }

    return (trial.made - cellar.made) / AN_IDLE_WHILE;
}

// ---------- the player's part ----------

// (a little slower than they walk: nobody plays a rush perfectly, and "Ready" has to be a promise the gong keeps)
function joinCrew({ player, hands }: Cellar, fight: Fight, { atPot }: { atPot: boolean })
{
    const carried = carriedBy(stockOf(hands.arms));
    const steps   = firstSteps(carried);

    if (atPot)
    {
        steps.push({ to: POT_PAD, act: 'cook' });
    }

    fight.crew.push({
        ...newWorker(fight, 'washer'), role:  'you', x:     player.x, z:     player.z, speed: player.speed,
        cap:   Math.max(1, stockOf(hands.arms).cap - total(hands.arms) + countIn(carried)), carry: carried, stay:  atPot, steps,
    });
}

// Whatever's in their arms goes where it belongs first.
function firstSteps(carried: Carry | null): Step[]
{
    if (!carried)
    {
        return [];
    }

    return [carried.k === 'bowl' ? { to: BAR_PAD, act: 'stall' } : { to: ledgeSpot(carried.k), act: 'ledge', k: carried.k }];
}

function countIn(carried: Carry | null)
{
    if (!carried)
    {
        return 0;
    }

    return carried.k === 'bowl' ? carried.bowls.length : carried.n;
}

// Bowls before all else, then the ready ones they have most of.
function carriedBy({ landed, inbound }: ReturnType<typeof stockOf>): Carry | null
{
    const cargo            = [...landed, ...inbound].map(goods => goods.get(Cargo)!);
    const bowls            = cargo.filter(({ kind }) => kind === 'bowl');
    let most: Ready | null = null;

    if (bowls.length)
    {
        return { k: 'bowl', bowls: bowls.map(({ mush }) => !!mush) };
    }

    for (const ing of ING)
    {
        const { length: count } = cargo.filter(({ kind }) => kind === READY[ing]);

        if (count > (most?.n ?? 0))
        {
            most = { k: ing, ready: true, n: count };
        }
    }

    return most;
}
