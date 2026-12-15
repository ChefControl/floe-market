import { CY, parts, showDen, showGrowRoom, showVenue, updBarFlap } from './cellar';
import { pileUp, updPiles } from './chipPiles';
import { BAR, GONG } from './cellarPlan';
import { openRing, updDohyo } from './dohyo';
import { CHIP, currentFight, fightFrom, idleRate, on, resetFight, step } from './fight';
import { front } from './front';
import { cardUp, showCard, updGong, walkIn } from './gong';
import { DOORS, HATCH_AT, level, PREP, stage } from './layout';
import { cellarAway } from './levelCull';
import { collect } from './loan';
import { updOffice } from './office';
import { updUndertow } from './undertow';
import { player } from './player';
import { pointAt } from './pointers';
import { popIn } from './pop';
import { built, slideParts, updRingKitchen } from './ringKitchen';
import { headless } from './headless';
import { updResto } from './resto';
import { crowd, react } from './ringSound';
import { requestSave } from './deviceSave';
import { meetPlaying } from './meet';
import { callFugu, dressDoor, updSouthDoor, wayPlaying } from './southDoor';
import { chime, fanfare, gong, levelUp } from './sfx';
import { spotlight } from './spotlight';
import { staging } from './stageView';
import { inHall, updSwarm } from './swarm';
import { popText } from './ui';
import { showProgress, visibleTiles } from './upgradeTiles';
import { FY } from './util';
import { addMoney } from './wallet';

const RING_STAGE_N_VALUE     = 3;
const UPD_RING_TAKINGS_LIMIT = 10;

// Chips taken at the soup bar since the last "+🐡" over it (one a second, not one a bowl).
let takings  = 0;
let takingsT = 0;

on.earn = (chips, why) =>
{
    // (while there's a loan of Harry's to pay off, he takes his share of the stall's sales: loan.ts)
    if (why === 'bowls')
    {
        chips -= collect(chips);
    }

    if (why === 'bowls')
    {
        pileUp('bar', chips);
        takings += chips;

        return;
    }

    if (why === 'resto')
    {
        pileUp('mama', chips);

        return;
    }

    addMoney(Math.round(chips * CHIP));

    if (level.down)
    {
        popText(`+🐡 ${Math.round(chips).toLocaleString('en-US')}`, { x: GONG.x, y: CY + 2.6, z: GONG.z });
    }
};

let roarT  = 0;
let rangAt = -Infinity;

on.gong = () =>
{
    gong({ x: GONG.x, y: CY, z: GONG.z });
    rangAt = currentFight().t;
};

on.rush = rush2 =>
{

    roarT = Math.max(0.05, 1.1 - (currentFight().t - rangAt));
    walkIn(rush2);
};

on.rushEnd = rush2 =>
{
    // (its fanfare comes with the card, once the loser's down)
    showCard(rush2, () =>
    {
        if (rush2.win)
        {
            fanfare(3);
            chime();
        }
        else
        {
            levelUp();
        }
    });

    // a boss beaten: one more on the stage chip, and what he opened on offer (quietly: the card says what's new)
    if (rush2.win)
    {
        showProgress();
        visibleTiles(true);
    }

    requestSave();
};

on.grow = () =>
{
    showGrowRoom(true);
    popIn(parts.grow);
    const door = DOORS.find(distance => distance.b === 'grow')!;
    // (no toast: Hakkaku's card says it, "🔓 New: grow room, mushroom bowls…")
    pointAt({ x: (door.x0 + door.x1) / 2, y: CY, z: PREP.z0 - 0.3 }, '🍄', () => level.down);
};

let denDue = false;

on.den = () =>
{
    denDue = true;
};

on.built = what =>
{
    const affectedParts = () =>
    {
        if ('slide' in what)
        {
            return [slideParts];
        }

        if (!('tier' in what))
        {
            return built(what);
        }

        if (what.tier === 1)
        {
            return [parts.bleachers];
        }

        if (what.tier === 2)
        {
            return [parts.tier];
        }

        return [parts.vip];
    };

    const os = affectedParts();
    os.forEach(popIn);
    // (asked again as the close-up starts: it waits till the player's stopped buying, spotlight.ts)
    const free = () => !currentFight().rush && !player.held && !staging();

    if (free())
    {
        spotlight(os, { when: free });
    }
};

function dress()
{
    showVenue(currentFight().tier);
    showGrowRoom(currentFight().beaten >= 1);
    showDen(currentFight().beaten >= 2 && currentFight().den.way);
    dressDoor();
    denDue = false;
    front.boughtOut = currentFight().boughtOut;
}

export function openCellar()
{
    resetFight();
    // (just come down: the doors shut till the first soup's out, and a practice fight before the first boss)
    currentFight().quiet = true;
    currentFight().practice = true;
    dress();
    openRing();
}

export function loadCellar(raw: unknown)
{
    resetFight(fightFrom(raw));
    dress();
    openRing();
}

let idle        = -1;
let owed        = 0;
let paid        = 0;
let popT        = 0;
const POP_EVERY = 3;
const POP_NEAR  = 10;
// (and isn't drawn, a boss in or not, unless the stage-up's show is taking the player down)
cellarAway.now = () => stage.n === RING_STAGE_N_VALUE && !level.down && !staging();

export const restingUp = () => !level.down && !staging() && !currentFight().rush && !currentFight().called;

function upstairs(dt: number)
{
    if (idle < 0)
    {
        idle = idleRate();
        popT = POP_EVERY;
    }

    owed += idle * dt;

    if (owed >= 1)
    {
        const got = owed - collect(owed);
        addMoney(Math.round(got * CHIP));
        paid += got;
        owed = 0;
    }

    if ((popT -= dt) > 0)
    {
        return;
    }

    popT = POP_EVERY;
    const point = player.g.position;

    if (paid >= 1 && Math.hypot(point.x - HATCH_AT.x, point.z - HATCH_AT.z) < POP_NEAR)
    {
        popText(`+🐡 ${Math.round(paid).toLocaleString('en-US')}`, { x: HATCH_AT.x, y: FY + 1.4, z: HATCH_AT.z });
    }

    paid = 0;
}

export function updRing(dt: number)
{
    // (the gong's side of the HUD goes on up top: the 💪 chip giving way to the season's, a card or banner timing out)
    if (restingUp())
    {
        upstairs(dt);
        updGong(dt);

        return;
    }

    idle = -1;
    owed = 0;

    const meeting = meetPlaying();

    if (wayPlaying() || meeting)
    {
        updRingKitchen(dt);
        updBarFlap(dt, null);
        updDohyo(dt);
        updSwarm(dt);

        if (meeting)
        {
            updUndertow({ dt, held: true });
        }

        updSouthDoor(dt);
        updResto(dt);

        return;
    }

    advanceAdvanceCharge();

    function advanceAdvanceCharge()
    {
        step(dt);
        // the crowd's as loud as there are fans in the hall to make it: 60 or more is all of it, none is silence
        crowd.size = Math.min(1, inHall() / 60);
        takingsT -= dt;

        if (takingsT <= 0)
        {
            takingsT = 1;

            if (takings > 0 && level.down)
            {
                popText(`+🐡 ${takings < UPD_RING_TAKINGS_LIMIT ? takings.toFixed(1).replace(/\.0$/, '') : Math.round(takings)}`, { x: BAR.x, y: CY + 2.9, z: BAR.z });
            }

            takings = 0;
        }

        advanceCharge();

        function advanceCharge()
        {
            if (roarT > 0 && (roarT -= dt) <= 0)
            {
                react('charge');
            }

            // (the balance sims leave out the kitchen, the wrestlers and the crowd as drawn: headless.ts)
            if (!headless.on)
            {
                updRingKitchen(dt);
            }

            updBarFlap(dt, level.down ? player.g.position : null);

            if (!headless.on)
            {
                updDohyo(dt);
            }

            updOffice(dt);

            if (denDue && !currentFight().rush && !cardUp() && level.down && !player.held && !staging())
            {
                denDue = false;
                callFugu();
            }

            updUndertow({ dt });
            updSouthDoor(dt);
            updResto(dt);

            if (!headless.on)
            {
                updSwarm(dt);
                updPiles();
            }
        }

        updGong(dt);
    }
}
