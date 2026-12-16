// The lessons in their order: where each sends the player, and when it's learnt. What they say is in src/tutorialWords.ts.
import { canShow, growOpen } from './cellar';
import { PER_BATCH } from './cellarNumbers';
import { BAR_PAD, BENCH_PAD, BIN_PADS, CHIP_SPOT, GONG_PAD, machinePad, MAMA_CHIPS, POT_PAD, WATCH } from './cellarPlan';
import { PILE_REACH } from './chips';
import { filletsComing } from './fishing';
import { CELLAR_STAGE, CELLAR_Y, FY } from './floorPlan';
import { total } from './goods';
import { bowlsOut, bowlStep, carriesRaw, cheapest, down, goalFor, hasBoughtBelow, hasLevel, hasPlayed, hasServed, hasWon, kitchenStep, levelGoal, lockedNow, lookAhead, PREPPED, prepStep, reached, readyOf, up, upgradeBy, type Goal, type Target } from './lessonFacts';
import { COUNTER_DROP, PAD, PILE } from './marketPlan';
import type { Parts } from './parts';

export type Lesson = 'fish' | 'pick' | 'sell' | 'cash' | 'buy' | 'shop' | 'harpoon' | 'stars'
  | 'arrive' | 'bins' | 'prep' | 'pot' | 'bowls' | 'fed' | 'cook' | 'gong' | 'bench' | 'chips' | 'power' | 'grow'
  | 'scoop' | 'mamaChips';

// ('power' was a tip for later, before the fans card said it: kept, so a save's copy of it isn't dropped)
export const LESSONS: Lesson[] = [
    'fish', 'pick', 'sell', 'cash', 'buy', 'shop', 'harpoon', 'stars',
    'arrive', 'bins', 'prep', 'pot', 'bowls', 'fed', 'cook', 'gong', 'bench', 'chips', 'power', 'grow', 'scoop', 'mamaChips',
];

// Seconds a card has to be seen to count as read.
const READ   = 9;
const GLANCE = 7;

// What's happened since the lesson came up.
export interface Progress {
    // All they had, with what was on its way to them.
    cashBefore:   number;
    hasPractised: boolean;
    // Whether they have a card up to read.
    isReading:    boolean;
}

export interface Step {
    id:     Lesson;
    stage?: typeof CELLAR_STAGE;
    after?: Lesson;
    // Where to go, or null while there's nothing there yet: no cash to collect, nothing to afford.
    at:     (parts: Parts, progress: Progress) => Target | null;
    done?:  (parts: Parts, progress: Progress) => boolean;
    // Learnt by having it in view this long instead.
    read?:  number;
    plain?: boolean;
    // (with `read`) Its time counts only once the player's moved from where they were when it came up.
    moved?: boolean;
    // A tip for later, when it comes up: not one of the basics the tutorial is complete without.
    later?: boolean;
    // Stays up while the player stands there (buying needs holding there). The others step aside for the player.
    stay?:  boolean;
    // Whether a game from before this lesson has done it already.
    known:  (parts: Parts) => boolean;
    goal?:  (parts: Parts) => Goal | null;
}

const never = () => false;

const MARKET_STEPS: Step[] = [
    { id: 'fish', at: () => up(PAD, PAD.r), done: ({ fishing, stores }) => filletsComing(fishing) > 0 || total(stores.pile) > 0, known: hasPlayed },
    { id: 'pick', after: 'fish', at: () => up(PILE, 1.45), done: ({ hands }) => total(hands.arms) > 0, known: hasPlayed },
    {
        id:    'sell', after: 'pick', at:    () => up(COUNTER_DROP, 1),
        done:  ({ trade: { counters: { counter } } }) => total(counter.stock) > 0 || counter.queue.some(({ hands }) => total(hands) > 0), known: hasPlayed,
    },
    {
        id:    'cash', after: 'sell', at:    ({ tills }) => (total(tills.counter.cash) ? up(tills.counter.at, 1.5) : null),
        done:  ({ wallet }, { cashBefore }) => wallet.money + wallet.inFlight > cashBefore, known: hasPlayed,
    },
    // the first upgrade: Bigger arms, the cheapest
    {
        id:    'buy', after: 'cash', stay:  true, goal:  parts => goalFor(cheapest(parts)), at:    parts => reached(parts, goalFor(cheapest(parts))),
        done:  ({ upgrades }) => upgrades.all.some(({ paid }) => paid > 0), known: hasPlayed,
    },
    // a level at the square: learnt by buying it, not just by looking
    { id: 'shop', after: 'buy', stay: true, goal: levelGoal, at: parts => reached(parts, levelGoal(parts)), done: hasLevel, known: parts => parts.places.stage.n > 1 || hasLevel(parts) },
    // a machine that works for the player: the last of the basics
    {
        id:    'harpoon', after: 'shop', stay:  true, goal:  parts => goalFor(upgradeBy(parts, 'turret')), at:    parts => reached(parts, goalFor(upgradeBy(parts, 'turret'))),
        done:  parts => upgradeBy(parts, 'turret').done, known: parts => hasPlayed(parts) || upgradeBy(parts, 'turret').done,
    },
    {
        id: 'stars', after: 'buy', read: READ, later: true,
        at(parts)
        {
            const upgrade = lockedNow(parts);

            return upgrade ? { x: upgrade.x, y: upgrade.y ?? FY, z: upgrade.z, r: 0 } : null;
        },
        known: ({ places, upgrades }) => places.stage.n > 1 || upgrades.all.some(({ stars, open, done }) => !!stars && (open || done)),
    },
];

// What's new down in the cellar, in order, done first and explained as it happens.
const KITCHEN_STEPS: Step[] = [
    { id: 'arrive', stage: CELLAR_STAGE, read: GLANCE, moved: true, plain: true, stay: true, at: ({ player }) => ({ x: player.x, y: CELLAR_Y, z: player.z, r: 0 }), known: hasServed },
    { id: 'bins', stage: CELLAR_STAGE, after: 'arrive', at: () => down(BIN_PADS.rice), done: carriesRaw, known: hasServed },
    // both lines, until there's a batch's worth of each ready: the pot takes rice and fish
    {
        id:    'prep', stage: CELLAR_STAGE, after: 'bins', stay:  true, at:    parts => prepStep(parts)?.at ?? null,
        done:  parts => PREPPED.every(ing => readyOf(parts, ing) >= PER_BATCH) || parts.cellar.fight.cooked.length > 0, known: hasServed,
    },
    { id: 'pot', stage: CELLAR_STAGE, after: 'prep', stay: true, at: () => down(POT_PAD), done: ({ cellar: { fight } }) => fight.cooked.length > 0 || bowlsOut(fight) > 0, known: hasServed },
    // the bowls out of the pot, off the counter, out on the stall (whose first bowl opens the doors)
    { id: 'bowls', stage: CELLAR_STAGE, after: 'pot', at: parts => bowlStep(parts)?.at ?? null, done: ({ cellar: { fight, counts } }) => fight.stall.length > 0 || counts.sold > 0, known: hasServed },
    // the first fan fed: what fans and 💪 are (and the 💪 by the cash glows)
    { id: 'fed', stage: CELLAR_STAGE, after: 'bowls', read: GLANCE, at: ({ cellar: { counts } }) => (counts.sold > 0 ? down(BAR_PAD, 0) : null), known: hasServed },
];

const isQuiet = ({ cellar: { fight } }: Parts) => !fight.rush && !fight.called;

const canCookNow = (parts: Parts) =>
{
    const { fight } = parts.cellar;

    return canShow(fight) && !fight.rush && (lookAhead(parts) || !!fight.show);
};

const CELLAR_STEPS: Step[] = [
    {
        id:    'scoop', stage: CELLAR_STAGE, after: 'fed', later: true, at:    parts => (parts.cellar.fight.piles.bar > 0 && isQuiet(parts) ? down(CHIP_SPOT, PILE_REACH) : null),
        done:  ({ cellar: { counts } }) => counts.scooped.bar > 0, known: never,
    },
    { id: 'chips', stage: CELLAR_STAGE, after: 'scoop', read: READ, later: true, at: () => down(CHIP_SPOT, 0), known: hasServed },
    {
        id:    'mamaChips', stage: CELLAR_STAGE, after: 'scoop', later: true, at:    parts => (parts.cellar.fight.piles.mama > 0 && isQuiet(parts) ? down(MAMA_CHIPS, PILE_REACH) : null),
        done:  ({ cellar: { counts } }) => counts.scooped.mama > 0, known: never,
    },
    {
        id:    'cook', stage: CELLAR_STAGE, after: 'fed', stay:  true, later: true,
        at:    parts => (canCookNow(parts) ? down(POT_PAD) : null),
        done:  ({ cellar: { counts } }) => counts.shows > 0, known: ({ cellar: { fight } }) => fight.bonus.t > 0 || !!fight.show,
    },
    {
        id: 'gong', stage: CELLAR_STAGE, after: 'fed',
        at(parts)
        {
            const { rush } = parts.cellar.fight;

            if (rush?.done)
            {
                return down(WATCH);
            }

            if (!rush && lookAhead(parts))
            {
                return down(GONG_PAD);
            }

            return kitchenStep(parts)?.at ?? (rush ? down(BAR_PAD) : null);
        },
        done: (parts, { hasPractised, isReading }) => !isReading && hasWon(parts, hasPractised), known: ({ cellar: { fight } }) => fight.beaten > 0,
    },
    // its prize spent at the shop counter (the hands its card says to hire): the last of the basics
    { id: 'bench', stage: CELLAR_STAGE, after: 'gong', stay: true, at: () => down(BENCH_PAD, 0.95), done: hasBoughtBelow, known: hasBoughtBelow },
    {
        id:    'grow', stage: CELLAR_STAGE, after: 'gong', read:  READ, later: true,
        at:    ({ cellar: { fight } }) => (growOpen(fight) && fight.lines.mush.n > 0 ? down(machinePad('mush', 0, fight.lines.mush.n), 0) : null),
        known: ({ cellar: { fight } }) => fight.beaten > 1 || !!fight.hires.picker,
    },
];

export const STEPS = [...MARKET_STEPS, ...KITCHEN_STEPS, ...CELLAR_STEPS];
