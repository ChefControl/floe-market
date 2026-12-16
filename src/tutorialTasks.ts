// The lessons of the game being played (src/ecs/lessons.ts), and what this device remembers of them.
import { BOSSES, currentFight } from './fight';
import { CELLAR_STAGE } from './layout';
import { LESSONS, STEPS, type Lesson, type Step } from './ecs/lessonPlan';
import * as rules from './ecs/lessons';
import { unlock } from './sfx';
import { simulation } from './simulation';
import { staging } from './stageView';
import { WORDS } from './tutorialWords';
import { banner, confetti, toast } from './ui';
import { price } from './util';

export { type Lesson } from './ecs/lessonPlan';
export { type Goal } from './ecs/lessonFacts';

const KEY = 'floe-market-tutorial';

// Seconds the banner for a finished tutorial stays up.
const CHEER = 4;

const { lessons } = simulation;

// Forgets what this device has learnt (the demo build, which keeps nothing, so every visit starts over).
export function forgetLessons()
{
    try
    {
        localStorage.removeItem(KEY);
    }
    catch
    {
        // storage unavailable: there's nothing kept
    }
}

lessons.watch.learnt = learnt =>
{
    try
    {
        localStorage.setItem(KEY, JSON.stringify([...learnt]));
    }
    catch
    {
        // storage unavailable: the save still has it
    }
};

function keptLessons(): unknown[]
{
    try
    {
        const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');

        return Array.isArray(kept) ? kept : [];
    }
    catch
    {
        // storage unavailable or garbled
        return [];
    }
}

let isRead = false;

// Read on first use, so a save's lessons (loaded before the first tick) add to the device's rather than replace them.
function readDevice()
{
    if (isRead)
    {
        return;
    }

    isRead = true;

    for (const id of keptLessons())
    {
        if (LESSONS.includes(id as Lesson))
        {
            lessons.learnt.add(id as Lesson);
        }
    }
}

export function loadLessons(ids: readonly unknown[] | null)
{
    readDevice();
    rules.loadLessons(simulation, ids);
}

export const learntLessons = () => rules.learntNow(lessons);
// The cellar's basics are known: its entry needs only a reminder where to start (stage.ts).
export const cellarKnown = () => rules.isComplete(lessons, CELLAR_STAGE);

// A lesson as the page shows it: where it points, and what it says.
export interface Shown { id: Lesson; step: Step; say: () => [string, string?] }

const shown = new Map<Step, Shown>();

for (const step of STEPS)
{
    shown.set(step, { id: step.id, step, say: WORDS[step.id as keyof typeof WORDS] });
}

export const lesson = {
    get now()
    {
        return lessons.now && shown.get(lessons.now)!;
    },
    get goal()
    {
        return lessons.goal;
    },
    get viewed()
    {
        return lessons.viewed;
    },
    set viewed(seconds)
    {
        lessons.viewed = seconds;
    },
};

// ---------- the banner for the last of the basics learnt ----------
let cheer = 0;

lessons.watch.completed = stage =>
{
    banner('Well done', 'Tutorial complete', whatNext(stage));
    confetti();
    unlock();
    cheer = CHEER;
};

function whatNext(stage: number)
{
    if (stage !== CELLAR_STAGE)
    {
        return 'The rest is up to you. Go make it big!';
    }

    return currentFight().beaten === 0 ? `Now take on ${BOSSES[0].name} ${BOSSES[0].face}` : 'Four more bosses to go';
}

// What's to save up for next is said once, as it starts, and then shown by the cash.
lessons.watch.saving = ({ name, need }) => toast(`Next goal: ${name}, ${price(need)}`, 'goal', 3000);

// Before the lessons are gone through: what the device knows, and the banner put away (the stage-up has it to itself).
export function readyLessons(dt: number)
{
    readDevice();

    if (cheer > 0)
    {
        cheer -= dt;

        if (cheer <= 0 && !staging())
        {
            banner(null);
        }
    }
}
