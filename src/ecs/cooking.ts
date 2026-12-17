// The cooking game at the pot: its four steps in order, their stars and the bonus they earn. Everything else waits while it's on.
import { canShow, growOpen, rewardShow, type Cellar } from './cellar';
import { POT_PAD } from './cellarPlan';
import { LINE_FROM, LINE_TO, LINES, SEASONINGS } from './cookingPlan';
import * as steps from './cookingSteps';
import type { ShowRun } from './fightRecord';
import { CELLAR_STAGE } from './floorPlan';
import { between, type Luck } from './luck';
import type { Spot } from './marketPlan';

// The game opens and closes in this, and the camera comes and goes with it.
export const OPEN_S = 0.5;
const BANNER_S      = 0.85;
const SCORED_S      = 0.9;

export const STEPS = ['Cut', 'Throw', 'Season', 'Stir'] as const;

export type ShowPhase = 'in' | 'intro' | 'banner' | 'play' | 'after' | 'result' | 'out';

export interface CookingWatch extends steps.StepWatch {
    phase?:  (show: Show) => void;
    closed?: () => void;
}

export interface Show {
    phase:  ShowPhase;
    t:      number;
    // Which step it's at. How many are behind them is in the run, which is kept if they leave.
    i:      number;
    run:    ShowRun;
    cut:    steps.CutStep;
    toss:   steps.ThrowStep;
    season: steps.SeasonStep;
    stir:   steps.StirStep;
    prize:  ReturnType<typeof rewardShow> | null;
}

export interface Cooking {
    luck:   Luck;
    cellar: Cellar;
    show:   Show | null;
    watch:  CookingWatch;
}

export const newCooking = (luck: Luck, cellar: Cellar): Cooking => ({ luck, cellar, show: null, watch: {} });

const freshRun = (): ShowRun => ({ step: 0, got: [LINES.map(() => -1), [], [], []], lines: [] });

export function isAtPot({ cellar: { places, player } }: Cooking)
{
    return places.stage.n === CELLAR_STAGE && places.level.down && Math.hypot(player.x - POT_PAD.x, player.z - POT_PAD.z) < POT_PAD.r;
}

// Opens the game, or carries on the one they left. Says whether it could.
export function openShow(cooking: Cooking)
{
    const { cellar: { fight }, luck } = cooking;

    if (cooking.show || !isAtPot(cooking) || !canShow(fight))
    {
        return false;
    }

    const run     = fight.show ?? freshRun();
    const { got } = run;
    drawLines(run, luck);
    cooking.show = {
        phase:  'in', t:      0, i:      run.step, run, prize:  null,
        cut:    steps.newCut(got[0]), toss:   steps.newThrow(got[1]), season: steps.newSeason(got[2], run.lines), stir:   steps.newStir(got[3]),
    };

    cooking.show.toss.hands = handsFor(cooking, run);

    return true;
}

const handsFor = ({ cellar: { fight } }: Cooking, { got }: ShowRun) => steps.handsFrom(got[0], growOpen(fight) ? 'grown' : 'none');

// Where each pour should stop is a little different every time.
function drawLines({ lines }: ShowRun, luck: Luck)
{
    while (lines.length < SEASONINGS.length)
    {
        lines.push(between(luck, LINE_FROM, LINE_TO));
    }
}

export const isStepDone = ({ run }: Show, step: number) => step < run.step;
export const starsOf    = (show: Show, step: number) => (isStepDone(show, step) ? steps.STARS[step](show.run.got[step]) : 0);

export function totalStars(show: Show)
{
    let total = 0;

    for (const step of STEPS.keys())
    {
        total += starsOf(show, step);
    }

    return total;
}

function goOn({ watch }: Cooking, show: Show, phase: ShowPhase)
{
    show.phase = phase;
    show.t = 0;
    watch.phase?.(show);
}

// From the ready card. It's kept from here on: leaving now carries on later from where it was left.
export function startCooking(cooking: Cooking)
{
    if (cooking.show?.phase === 'intro')
    {
        startStep(cooking, cooking.show);
    }
}

function startStep(cooking: Cooking, show: Show)
{
    const { toss, run } = show;
    cooking.cellar.fight.show = run;

    if (show.i >= STEPS.length)
    {
        finishShow(cooking, show);

        return;
    }

    const isThrow = STEPS[show.i] === 'Throw';

    if (isThrow)
    {
        toss.hands = handsFor(cooking, run);
    }

    goOn(cooking, show, 'banner');

    if (isThrow)
    {
        steps.offerNext(toss, cooking.watch);
    }
}

function finishShow(cooking: Cooking, show: Show)
{
    show.i = STEPS.length - 1;
    show.prize = rewardShow(cooking.cellar, totalStars(show));
    goOn(cooking, show, 'result');
}

// Out of it, at any point. What's in the air lands first, and a pour stops where it is.
export function leaveShow(cooking: Cooking)
{
    const { show } = cooking;

    if (!show || show.phase === 'out')
    {
        return;
    }

    if (show.phase === 'play' && endStep(show, cooking.watch))
    {
        show.run.step = show.i + 1;
    }

    goOn(cooking, show, 'out');
}

// Says whether the step is done, left as it is now.
function endStep({ i, toss, season }: Show, watch: CookingWatch)
{
    switch (STEPS[i])
    {
        case 'Throw':
            steps.land(toss, watch);

            return toss.got.length >= toss.hands.length;
        case 'Season':
            steps.stopPour(season, watch);

            return season.got.length >= SEASONINGS.length;
        case 'Cut':
        case 'Stir':
            return false;
    }
}

export function runCooking(cooking: Cooking, dt: number)
{
    const { show } = cooking;

    if (!show)
    {
        return;
    }

    show.t += dt;
    steps.moveHop(show.toss, dt);
    runPhase(cooking, show, dt);
}

function runPhase(cooking: Cooking, show: Show, dt: number)
{
    switch (show.phase)
    {
        case 'in':
            if (show.t >= OPEN_S)
            {
                goOn(cooking, show, 'intro');
            }

            break;
        case 'banner':
            if (show.t > BANNER_S)
            {
                goOn(cooking, show, 'play');
            }

            break;
        case 'play':
            playStep(cooking, show, dt);
            break;
        case 'after':
            if (show.t > SCORED_S)
            {
                show.i++;
                startStep(cooking, show);
            }

            break;
        case 'out':
            if (show.t >= OPEN_S)
            {
                cooking.show = null;
                cooking.watch.closed?.();
            }

            break;
        case 'intro':
        case 'result':
            break;
    }
}

function playStep(cooking: Cooking, show: Show, dt: number)
{
    if (runStep(show, cooking.watch, dt))
    {
        show.run.step = show.i + 1;
        goOn(cooking, show, 'after');
    }
}

function runStep({ i, cut, toss, season, stir }: Show, watch: CookingWatch, dt: number)
{
    switch (STEPS[i])
    {
        case 'Cut':
            return steps.runCut(cut, watch, dt);
        case 'Throw':
            return steps.runThrow(toss, watch, dt);
        case 'Season':
            return steps.runSeason(season, watch, dt);
        case 'Stir':
            return steps.runStir(stir, dt);
    }
}

// ---------- what the player does ----------
function playing({ show }: Cooking, step: typeof STEPS[number])
{
    return show?.phase === 'play' && STEPS[show.i] === step ? show : null;
}

export function cutNow(cooking: Cooking)
{
    const show = playing(cooking, 'Cut');

    if (show)
    {
        steps.chop(show.cut, cooking.watch);
    }
}

// Throws what's in hand, to land there.
export function throwNow(cooking: Cooking, target: Spot)
{
    const show = playing(cooking, 'Throw');

    if (show)
    {
        steps.throwAt(show.toss, target);
    }
}

// Says whether it's begun to pour.
export function startPour(cooking: Cooking)
{
    const show = playing(cooking, 'Season');

    return !!show && steps.pour(show.season);
}

export function endPour(cooking: Cooking)
{
    const show = playing(cooking, 'Season');

    if (show)
    {
        steps.stopPour(show.season, cooking.watch);
    }
}

// Says whether the ladle's in hand.
export function takeLadle(cooking: Cooking, at: Spot)
{
    const show = playing(cooking, 'Stir');

    return !!show && steps.takeLadle(show.stir, at);
}

export function stirRound(cooking: Cooking, turn: number)
{
    const show = playing(cooking, 'Stir');

    if (show)
    {
        steps.stirBy(show.stir, turn);
    }
}
