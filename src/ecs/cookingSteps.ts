// The cooking game's four steps, scored from what the player does and when. The browser only draws them.
import { BULLSEYE, CLEAN, CUT_S, CUT_V, FLY_S, GOOD, HOP_S, LINES, PIECES, POURS, RAGGED, ROW, ROW_FROM, SEASONINGS, STEW_R, STIR_BAND, STIR_GRACE, STIR_S, TIP } from './cookingPlan';
import { POT } from './cellarPlan';
import type { Spot } from './marketPlan';

const LIFT_RATE  = 5.5;
const KNIFE_UP   = 0.4;
const CUT_OVER   = 0.3;
const SWEEP_S    = 0.6;
const LANDED_S   = 0.3;
const SEASONED_S = 0.6;
const POUR_SPEED = 0.16;
const POUR_PULL  = 0.6;
const FULL_BOIL  = Math.PI * 2 * 1.6;
const MOST_BOIL  = 1.15;
const MOST_TURN  = 1;
const STIR_STARS = [{ share: 0.75, stars: 3 }, { share: 0.5, stars: 2 }, { share: 0.25, stars: 1 }];
const MOST_STARS = 3;

export interface StepWatch {
    // A tap of the knife: which line it cut and how well, or nothing.
    cut?:      (hit: { line: number; score: number } | null) => void;
    missed?:   (line: number) => void;
    // What's to be thrown next hops up onto the board.
    offered?:  (hand: Hand) => void;
    grabbed?:  (hand: Hand) => void;
    landed?:   (hand: Hand, at: Spot, score: number) => void;
    // What's left in the basket goes in after the last throw.
    tipped?:   () => void;
    poured?:   () => void;
    seasoned?: (how: { score: number; over: boolean }) => void;
}

// ---------- the cut ----------
export interface CutStep { time: number; chop: number; end: number; got: number[] }

const UNCUT = -1;

export const newCut = (got: number[]): CutStep =>
{
    while (got.length < LINES.length)
    {
        got.push(UNCUT);
    }

    return { time: 0, chop: 0, end: 0, got };
};

// How far a line still has to go to the knife. Below 0 it's past it.
export const toKnife = ({ time }: CutStep, line: number) => ROW_FROM - CUT_V * time + LINES[line].x;

export const isCutOver = ({ got }: CutStep) => got.every(score => score >= 0);

// Moves the row on, and says whether the step's over.
export function runCut(cut: CutStep, watch: StepWatch, dt: number)
{
    cut.time += dt;
    cut.chop = Math.max(0, cut.chop - dt * LIFT_RATE);

    for (const [line, score] of cut.got.entries())
    {
        if (score < 0 && toKnife(cut, line) < -RAGGED)
        {
            cut.got[line] = 0;
            watch.missed?.(line);
        }
    }

    if (cut.time > CUT_S + CUT_OVER)
    {
        giveUpTheRest(cut);
    }

    if (!isCutOver(cut))
    {
        return false;
    }

    cut.end += dt;

    return cut.end > SWEEP_S;
}

function giveUpTheRest({ got }: CutStep)
{
    for (const [line, score] of got.entries())
    {
        got[line] = Math.max(0, score);
    }
}

// The knife comes down on the nearest line, if there's one near enough.
export function chop(cut: CutStep, watch: StepWatch)
{
    if (cut.chop > KNIFE_UP)
    {
        return;
    }

    cut.chop = 1;
    const line = nearestLine(cut);

    if (line === null)
    {
        return;
    }

    const away = Math.abs(toKnife(cut, line));

    if (away >= RAGGED)
    {
        watch.cut?.(null);

        return;
    }

    cut.got[line] = cutScore(away);
    watch.cut?.({ line, score: cut.got[line] });
}

function nearestLine(cut: CutStep)
{
    let best: number | null = null;

    for (const [line, score] of cut.got.entries())
    {
        if (score < 0 && (best === null || Math.abs(toKnife(cut, line)) < Math.abs(toKnife(cut, best))))
        {
            best = line;
        }
    }

    return best;
}

function cutScore(away: number)
{
    if (away < CLEAN)
    {
        return 1;
    }

    return away < GOOD ? 0.6 : 0.2;
}

// ---------- the throw ----------

// What goes in with one throw: some of the pieces, joined where a line was missed, or the mushroom or the rice.
export interface Hand { pieces: number[]; what: 'pieces' | 'mush' | 'rice' }

export interface ThrowStep {
    got:    number[];
    hands:  Hand[];
    // Which hand is up.
    i:      number;
    doing:  'hop' | 'ready' | 'fly' | 'wait' | 'tip';
    // How far through the hop or the flight, 0 to 1.
    t:      number;
    wait:   number;
    target: Spot | null;
    isDone: boolean;
}

export const newThrow = (got: number[]): ThrowStep => ({ got, hands: [], i: got.length, doing: 'ready', t: 0, wait: 0, target: null, isDone: false });

// A piece of each thing, and what it's still joined to; then the mushroom, once they're grown, and the rice.
export function handsFrom(cut: number[], mushrooms: 'grown' | 'none'): Hand[]
{
    const hands: Hand[] = [];

    for (const item of ROW.keys())
    {
        hands.push({ pieces: firstPiece(cut, item), what: 'pieces' });
    }

    if (mushrooms === 'grown')
    {
        hands.push({ pieces: [], what: 'mush' });
    }

    hands.push({ pieces: [], what: 'rice' });

    return hands;
}

function firstPiece(cut: number[], item: number)
{
    const end              = LINES.findIndex((line, i) => PIECES[line.i].item === item && cut[i] > 0);
    const joined: number[] = [];

    for (const [i, piece] of PIECES.entries())
    {
        if (piece.item === item && (end < 0 || i <= LINES[end].i))
        {
            joined.push(i);
        }
    }

    return joined;
}

// The pieces nobody throws: they're tipped in together at the end.
export function piecesLeft({ hands }: ThrowStep)
{
    const thrown         = new Set(hands.flatMap(hand => hand.pieces));
    const left: number[] = [];

    for (const i of PIECES.keys())
    {
        if (!thrown.has(i))
        {
            left.push(i);
        }
    }

    return left;
}

export function offerNext(toss: ThrowStep, watch: StepWatch)
{
    if (toss.i < toss.hands.length)
    {
        toss.doing = 'hop';
        toss.t = 0;
        watch.offered?.(toss.hands[toss.i]);

        return;
    }

    const left = piecesLeft(toss).length;

    if (!left)
    {
        toss.isDone = true;

        return;
    }

    toss.doing = 'tip';
    toss.t = -(left - 1) * TIP.apart / TIP.seconds;
    watch.tipped?.();
}

// What hops onto the board or into the pot goes on hopping whatever the game is showing.
export function moveHop(toss: ThrowStep, dt: number)
{
    if (toss.doing === 'hop')
    {
        toss.t = Math.min(1, toss.t + dt / HOP_S);
    }
    else if (toss.doing === 'tip')
    {
        toss.t = Math.min(1, toss.t + dt / TIP.seconds);
    }
}

export function runThrow(toss: ThrowStep, watch: StepWatch, dt: number)
{
    switch (toss.doing)
    {
        case 'hop':
            grabHand(toss, watch);
            break;
        case 'tip':
            toss.isDone ||= toss.t >= 1;
            break;
        case 'fly':
            toss.t = Math.min(1, toss.t + dt / FLY_S);

            if (toss.t >= 1)
            {
                land(toss, watch);
            }

            break;
        case 'wait':
            toss.wait -= dt;

            if (toss.wait <= 0)
            {
                toss.i++;
                offerNext(toss, watch);
            }

            break;
        case 'ready':
            break;
    }

    return toss.isDone;
}

function grabHand(toss: ThrowStep, watch: StepWatch)
{
    if (toss.t >= 1)
    {
        toss.doing = 'ready';
        watch.grabbed?.(toss.hands[toss.i]);
    }
}

export function throwAt(toss: ThrowStep, { x, z }: Spot)
{
    if (toss.doing === 'ready')
    {
        toss.doing = 'fly';
        toss.target = { x, z };
        toss.t = 0;
    }
}

function throwScore({ x, z }: Spot)
{
    const distance = Math.hypot(x - POT.x, z - POT.z) / STEW_R;

    if (distance >= 1)
    {
        return 0;
    }

    return distance < BULLSEYE ? 1 : 0.6;
}

export function land(toss: ThrowStep, watch: StepWatch)
{
    const { target } = toss;

    if (toss.doing !== 'fly' || !target)
    {
        return;
    }

    const score = throwScore(target);
    toss.got.push(score);
    toss.target = null;
    toss.doing = 'wait';
    toss.wait = LANDED_S;
    watch.landed?.(toss.hands[toss.i], target, score);
}

// ---------- the seasoning ----------
export interface SeasonStep {
    got:    number[];
    // Where each pour should stop, and how far it has come.
    lines:  number[];
    levels: number[];
    i:      number;
    doing:  'ready' | 'pour' | 'wait';
    held:   number;
    wait:   number;
}

// One poured before they left went in about to its line.
export const newSeason = (got: number[], lines: number[]): SeasonStep => ({
    got, lines, levels: lines.map((line, i) => (i < got.length ? line : 0)), i: got.length, doing: 'ready', held: 0, wait: 0,
});

export function runSeason(season: SeasonStep, watch: StepWatch, dt: number)
{
    if (season.doing === 'pour')
    {
        pourOn(season, watch, dt);
    }
    else if (season.doing === 'wait')
    {
        season.wait -= dt;

        if (season.wait <= 0)
        {
            season.i++;
            season.held = 0;
            season.doing = 'ready';
        }
    }

    return season.i >= SEASONINGS.length;
}

// The longer it's held, the faster it pours.
function pourOn(season: SeasonStep, watch: StepWatch, dt: number)
{
    const { i, levels } = season;
    season.held += dt;
    levels[i] = Math.min(1, levels[i] + (POUR_SPEED + POUR_PULL * season.held) * dt);
    watch.poured?.();

    if (levels[i] >= 1)
    {
        stopPour(season, watch);
    }
}

// Says whether it's begun to pour.
export function pour(season: SeasonStep)
{
    if (season.doing !== 'ready')
    {
        return false;
    }

    season.doing = 'pour';
    season.held = 0;

    return true;
}

export function stopPour(season: SeasonStep, watch: StepWatch)
{
    if (season.doing !== 'pour')
    {
        return;
    }

    const { i, levels, lines } = season;
    const score                = pourScore(Math.abs(levels[i] - lines[i]));
    season.got.push(score);
    season.doing = 'wait';
    season.wait = SEASONED_S;
    watch.seasoned?.({ score, over: levels[i] > lines[i] });
}

const pourScore = (away: number) => POURS.find(({ within }) => away < within)?.score ?? 0;

// ---------- the stir ----------

// `got` is how long it's been stirred, and how much of that at a good simmer.
export interface StirStep { got: number[]; turned: number; speed: number; isOn: boolean }

export function newStir(got: number[]): StirStep
{
    if (got.length < 2)
    {
        got.splice(0, got.length, 0, 0);
    }

    return { got, turned: 0, speed: 0, isOn: false };
}

// The simmer to keep drifts a little, slowly.
export const simmer   = ({ got }: StirStep) => 0.5 + Math.sin(got[0] * 0.8) * 0.08;
export const boilNow  = ({ speed }: StirStep) => Math.max(0, Math.min(MOST_BOIL, speed / FULL_BOIL));
export const simmers  = (stir: StirStep) => Math.abs(boilNow(stir) - simmer(stir)) < STIR_BAND;
export const isScored = ({ isOn, got }: StirStep) => isOn && got[0] > STIR_GRACE;

// The first press has to be on the soup: that's where the ladle is.
export function takeLadle(stir: StirStep, { x, z }: Spot)
{
    stir.isOn ||= Math.hypot(x - POT.x, z - POT.z) <= STEW_R;

    return stir.isOn;
}

export function stirBy(stir: StirStep, turn: number)
{
    if (stir.isOn)
    {
        stir.turned += Math.min(Math.abs(turn), MOST_TURN);
    }
}

// Nothing counts till the ladle's taken up. The speed is smoothed, so an uneven circle doesn't jolt the boil.
export function runStir(stir: StirStep, dt: number)
{
    const { got } = stir;

    if (stir.isOn)
    {
        got[0] += dt;
    }

    const speed = stir.turned / Math.max(dt, 1e-3);
    stir.turned = 0;
    stir.speed += (speed - stir.speed) * Math.min(1, dt * 2);
    stir.speed *= Math.exp(-dt * 0.3);

    if (isScored(stir) && got[0] <= STIR_GRACE + STIR_S && simmers(stir))
    {
        got[1] += dt;
    }

    return got[0] >= STIR_GRACE + STIR_S;
}

// ---------- the stars ----------
const sum = (scores: number[]) =>
{
    let total = 0;

    for (const score of scores)
    {
        total += Math.max(0, score);
    }

    return total;
};

export const STARS = [
    (got: number[]) => Math.round(sum(got.slice(0, LINES.length)) / LINES.length * MOST_STARS),
    (got: number[]) => (got.length ? Math.round(sum(got) / got.length * MOST_STARS) : 0),
    (got: number[]) => Math.round(sum(got)),
    (got: number[]) => STIR_STARS.find(({ share }) => (got[1] ?? 0) / STIR_S >= share)?.stars ?? 0,
];
