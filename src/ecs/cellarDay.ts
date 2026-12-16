// What happens in the cellar each tick, in order. A forecast plays the very same thing on a copy.
import { moveBout, moveFans } from './bout';
import { canCook, potFull, type Cellar } from './cellar';
import { moveWorker } from './cellarCrew';
import { ladle, runMachines, slideBowls } from './cellarKitchen';
import { syncMachines, type Fight } from './fightRecord';
import { moveRush } from './rush';

// Seconds it remembers what was sold and cooked for.
const A_MINUTE = 60;

export function playCellar(cellar: Cellar, dt: number)
{
    const { fight } = cellar;
    fight.t += dt;
    wearOffBonus(fight, dt);
    syncMachines(fight);
    runMachines(fight, dt);
    ladle(cellar, dt);
    slideBowls(cellar, dt);

    for (const worker of fight.crew)
    {
        moveWorker(cellar, worker, dt);
    }

    moveFans(cellar);
    moveRush(cellar, dt);
    noteFullPot(fight, dt);
    forgetOldSales(fight);
    moveBout(cellar, dt);
}

function wearOffBonus(fight: Fight, dt: number)
{
    if (fight.bonus.t > 0)
    {
        fight.bonus.t -= dt;

        if (fight.bonus.t <= 0)
        {
            fight.bonus = { pct: 0, t: 0 };
        }
    }
}

// Once a second, notes whether the pot sat idle with nowhere to put its bowls.
function noteFullPot(fight: Fight, dt: number)
{
    fight.fullAcc += dt;

    if (fight.fullAcc >= 1)
    {
        fight.fullAcc -= 1;

        if (potFull(fight) && canCook(fight))
        {
            fight.full.push(fight.t);
        }
    }
}

function forgetOldSales({ t: now, fed, cooked, full, earned }: Fight)
{
    const old = now - A_MINUTE;

    for (const times of [fed, cooked, full])
    {
        while (times.length && times[0] < old)
        {
            times.shift();
        }
    }

    while (earned.length && earned[0][0] < old)
    {
        earned.shift();
    }
}
