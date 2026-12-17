// Teaching the player the game: which lesson is up, how far they've got with it, and what they've learnt.
import { CELLAR_STAGE } from './floorPlan';
import type { Goal, Outlook } from './lessonFacts';
import { LESSONS, STEPS, type Lesson, type Progress, type Step } from './lessonPlan';
import type { Spot } from './marketPlan';
import type { Parts } from './parts';
import { isReading } from './resultCard';
import { isChanging } from './stageShow';

// How far they have to have moved for a card that waits for that.
const A_STEP = 0.3;

// Lessons that came after the cellar's first ones.
const NEWER: Lesson[] = ['arrive', 'fed'];

export interface LessonWatch {
    learnt?:    (learnt: Set<Lesson>) => void;
    // The last of a stage's basics, learnt by playing.
    completed?: (stage: number) => void;
    saving?:    (goal: Goal) => void;
}

export interface Lessons {
    learnt:   Set<Lesson>;
    now:      Step | null;
    // Seconds the lesson has been in view.
    viewed:   number;
    goal:     Goal | null;
    // Where they were as it came up.
    from:     Spot;
    progress: Progress;
    // Whether a fight's on, and whether the last one was lost.
    inFight:  boolean;
    hasLost:  boolean;
    // The buying lesson whose goal it is.
    saving:   Step | null;
    outlook:  Outlook;
    watch:    LessonWatch;
}

export const newLessons = (): Lessons => ({
    learnt:   new Set(), now:      null, viewed:   0, goal:     null, from:     { x: 0, z: 0 }, inFight:  false, hasLost:  false, saving:   null, outlook:  { t: -Infinity, isGood: false }, watch:    {},
    progress: { cashBefore: 0, hasPractised: false, isReading: false },
});

// ---------- what's learnt ----------
export function learn(lessons: Lessons, ids: readonly unknown[])
{
    const { learnt, watch } = lessons;
    const before            = learnt.size;

    for (const id of LESSONS)
    {
        if (ids.includes(id))
        {
            learnt.add(id);
        }
    }

    if (learnt.size !== before)
    {
        watch.learnt?.(learnt);
    }
}

export const learntNow = ({ learnt }: Lessons) => LESSONS.filter(id => learnt.has(id));

// For a save from before the lessons, or before some of them: what it has done counts as learnt.
export function loadLessons(parts: Parts, ids: readonly unknown[] | null)
{
    const { lessons } = parts;

    if (!ids)
    {
        learn(lessons, knownOf(parts, STEPS));

        return;
    }

    learn(lessons, ids);
    const below = STEPS.filter(({ stage }) => stage === CELLAR_STAGE);

    if (!below.some(({ id }) => ids.includes(id)))
    {
        learn(lessons, knownOf(parts, below));
    }
    else if (!NEWER.some(id => ids.includes(id)))
    {
        learn(lessons, knownOf(parts, STEPS.filter(({ id }) => NEWER.includes(id))));
    }
}

function knownOf(parts: Parts, steps: Step[])
{
    const known: Lesson[] = [];

    for (const step of steps)
    {
        if (step.known(parts))
        {
            known.push(step.id);
        }
    }

    return known;
}

// Whether all the basics of a stage are learnt.
const stageOf = ({ stage }: Step): number => stage ?? 1;

export const isComplete = ({ learnt }: Lessons, stage: number) => STEPS.every(step => stageOf(step) !== stage || !!step.later || learnt.has(step.id));

// ---------- every tick ----------
const isDue = ({ learnt }: Lessons, { id, after }: Step) => !learnt.has(id) && (!after || learnt.has(after));

const isLive = ({ places, show }: Parts, step: Step) => stageOf(step) === places.stage.n && !isChanging(show) && (!step.stage || places.level.down);

// `sees` says whether the lesson is where they can see it.
export function runLessons(parts: Parts, sees: () => boolean, dt: number)
{
    const { lessons, player, cellar } = parts;

    if (sees())
    {
        readLesson(lessons, player, dt);
    }

    noteFight(parts);
    lessons.progress.isReading = isReading(cellar);
    finishNow(parts);
    finishEarly(parts);
    saveUp(parts);
    const next = STEPS.find(step => isLive(parts, step) && isDue(lessons, step) && step.at(parts, lessons.progress)) ?? null;

    if (next !== lessons.now)
    {
        startLesson(parts, next);
    }
}

// The practice fight being over, once it's been due, means it was won.
function noteFight({ lessons, cellar: { fight } }: Parts)
{
    const { progress } = lessons;
    progress.hasPractised ||= fight.practice;

    if (!fight.rush && lessons.inFight)
    {
        lessons.hasLost = !(fight.beaten > 0 || (progress.hasPractised && !fight.practice));
    }

    lessons.inFight = !!fight.rush;
}

function finishNow(parts: Parts)
{
    const { now, viewed, progress } = parts.lessons;

    if (now && (now.done?.(parts, progress) || (now.read && viewed >= now.read)))
    {
        finish(parts.lessons, now);
    }
}

// Anything bought before its turn counts when its turn comes, in order, and so does anything done in the cellar, down there.
function finishEarly(parts: Parts)
{
    const { lessons } = parts;

    for (const step of STEPS)
    {
        if ((step.goal || (step.stage === CELLAR_STAGE && isLive(parts, step))) && step.done && isDue(lessons, step) && step.done(parts, lessons.progress))
        {
            finish(lessons, step);
        }
    }
}

function finish(lessons: Lessons, step: Step)
{
    const stage = stageOf(step);
    learn(lessons, [step.id]);

    if (!step.later && isComplete(lessons, stage))
    {
        lessons.watch.completed?.(stage);
    }
}

// What's to save up for next.
function saveUp(parts: Parts)
{
    const { lessons, wallet } = parts;
    const step                = STEPS.find(next => next.goal && isDue(lessons, next) && isLive(parts, next)) ?? null;
    lessons.goal = step?.goal!(parts) ?? null;

    if (step === lessons.saving)
    {
        return;
    }

    lessons.saving = step;

    if (lessons.goal && wallet.money < lessons.goal.need)
    {
        lessons.watch.saving?.(lessons.goal);
    }
}

function startLesson({ lessons, player, wallet }: Parts, next: Step | null)
{
    lessons.now = next;
    lessons.viewed = 0;
    lessons.from = { x: player.x, z: player.z };

    if (next?.id === 'cash')
    {
        lessons.progress.cashBefore = wallet.money + wallet.inFlight;
    }
}

function readLesson(lessons: Lessons, { x, z }: Spot, dt: number)
{
    const { now, from } = lessons;

    if (!now?.moved || Math.hypot(x - from.x, z - from.z) > A_STEP)
    {
        lessons.viewed += dt;
    }
}
