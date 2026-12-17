// The cellar's turn in a tick: worked, or left to earn while the player's up on the dock.
import { CELLAR_STAGE } from './floorPlan';
import type { Cellar } from './cellar';
import { playCellar } from './cellarDay';
import { isInScene, type ClubWay } from './clubWay';
import { CHIP } from './cellarNumbers';
import { payLoan } from './chips';
import { usualIncome } from './forecast';
import { earn } from './money';
import type { StageShow } from './stageShow';

export interface Surroundings {
    show:    StageShow;
    clubWay: ClubWay;
}

// Up on the dock with no boss in: the cellar isn't played out, it earns what it usually does.
export const isResting = ({ fight, places }: Cellar, { now }: StageShow) => !places.level.down && !now && !fight.rush && !fight.called;

export function runCellar(cellar: Cellar, { show, clubWay }: Surroundings, dt: number)
{
    if (cellar.places.stage.n !== CELLAR_STAGE)
    {
        return;
    }

    cellar.doing = whatNow(cellar, show, clubWay);

    if (cellar.doing === 'resting')
    {
        earnUpstairs(cellar, dt);

        return;
    }

    cellar.upstairs.rate = null;
    cellar.upstairs.owed = 0;

    if (cellar.doing === 'working')
    {
        playCellar(cellar, dt);
    }
}

function whatNow(cellar: Cellar, show: StageShow, clubWay: ClubWay)
{
    if (isResting(cellar, show))
    {
        return 'resting';
    }

    // (a scene in the club holds everything up, the fights too)
    return isInScene(clubWay) ? 'waiting' : 'working';
}

// Paid in whole chips.
function earnUpstairs(cellar: Cellar, dt: number)
{
    const { upstairs, fight, wallet, watch } = cellar;
    upstairs.rate ??= usualIncome(cellar);
    upstairs.owed += upstairs.rate * dt;

    if (upstairs.owed >= 1)
    {
        const got = upstairs.owed - payLoan(fight.den.loan, upstairs.owed);
        earn(wallet, Math.round(got * CHIP));
        upstairs.owed = 0;
        watch.earnedUp?.(got);
    }
}
