import { boost } from './economy';
import type { Ing } from './cellarPlan';
import type { Kind } from './creatures';
import { FACE } from './icons/bosses';
import type { XZ } from './util';
import type { Forecast } from './fightRound';

export const fightState = {
    get current()
    {
        return fight2;
    },
    set current(value)
    {
        fight2 = value;
    },
    get real()
    {
        return real;
    },
    set real(value)
    {
        real = value;
    },
};
export const WORST_SHORT_RIGHT_SHORT_THRESHOLD = 0.5;
export const FORECAST_THRESHOLD                = 0.5;
export const REHEARSE_STEP_COUNT               = 400;
export const REHEARSE_STEP_COUNT_2             = 4000;
export const STALL_LOW_STALL_LENGTH            = 6;
export const UPD_WORKER_WORKER2_IDLE_THRESHOLD = 2.5;
export const UPD_WORKER_THRESHOLD              = 0.3;
export type { Ing } from './cellarPlan';
export const ING: Ing[]                = ['rice', 'fish', 'mush'];
export const ICON: Record<Ing, string> = { rice: '🍚', fish: '🐟', mush: '🍄' };
export const WANT: Record<Ing, string> = { rice: '🌾', fish: '🐟', mush: '🍄' };
export const NAME: Record<Ing, string> = { rice: 'rice', fish: 'fish', mush: 'mushrooms' };
export const CHIP                      = 1000;
export interface MachineKind { name: string; cap: number; time: number }

export const MACH: Record<Ing, [MachineKind, MachineKind]> = {
    rice: [{ name: 'Drying rack', cap: 6, time: 8 }, { name: 'Steam baskets', cap: 10, time: 5 }],
    fish: [{ name: 'Salt barrel', cap: 6, time: 8 }, { name: 'Smokehouse', cap: 10, time: 5 }],

    mush: [{ name: 'Mushroom bed', cap: 6, time: 1.5 }, { name: 'Glowing shelf', cap: 9, time: 0.75 }],
};

export interface Boss {
    face: string; name: string; crowd: number; bell: number; prize: number;

    kind?: Kind;

    opens: string;

    share?: number;

    stake: number;
}

export const BOSSES: Boss[] = [
    { face: FACE.octopus, name: 'Hakkaku', crowd: 100, bell: 30, prize: 100, stake: 20, kind: 'octopus', opens: 'grow room, the attendant' },
    { face: FACE.crab, name: 'Yokobashiri', crowd: 210, bell: 30, prize: 250, stake: 30, share: 0.495, kind: 'crab', opens: 'Back-Alley Ring, bowl slide, steam baskets, a way south' },
    { face: FACE.catfish, name: 'Dobu', crowd: 498, bell: 45, prize: 300, stake: 70, share: 0.8, kind: 'catfish', opens: 'Underground Arena, smokehouse, the cook' },
    { face: FACE.shark, name: 'Samehada', crowd: 571, bell: 45, prize: 800, stake: 300, share: 0.935, kind: 'shark', opens: 'Grand Hall Below, glowing shelves, faster belt' },
    { face: FACE.puffer, name: 'Fukure', crowd: 1100, bell: 60, prize: 1500, stake: 600, share: 0.74, kind: 'puffer', opens: "Mama's dining hall, buy back all his chips" },
];
export const PRACTICE: Boss = { face: FACE.practice, name: 'Sparring partner', crowd: 40, bell: 30, prize: 35, stake: 10, opens: '' };
export const bossOf         = (i: number) => (i < 0 ? PRACTICE : BOSSES[i]);

export const TIERS = [
    { name: 'The Dock Cellar', seats: 24 },
    { name: 'The Back-Alley Ring', seats: 48 },
    { name: 'The Underground Arena', seats: 90 },
    { name: 'The Grand Hall Below', seats: 150 },
];
export const WALK_IN     = 6;
export const PER_BATCH   = 4;
export const BATCH       = 20;
export const POT_CAP     = 40;
export const COUNTER_CAP = 40;
export const STALL_CAP   = 30;
export const LEDGE_CAP   = 24;
export const LADLE       = 0.1;
export const SLIDE       = 12;
export const SLIDE_COST  = 150;
export const SLIDE_BEAT  = 2;
export const FAST_SLIDE  = 18;
export const FAST_COST   = 1700;
export const FAST_BEAT   = 4;
export const RESTO_SHARE = 0.12;
export const HALL_SHARE  = 0.5;
export const HALL_COST   = 1000;
export const MAMA_COST   = 200;
export const MAMA_BEAT   = 2;
export const BONUS_S     = 70;
export const BONUS_TIERS = [{ min: 12, pct: 50, name: 'Perfect pot' }, { min: 9, pct: 35, name: 'Hearty' }, { min: 6, pct: 20, name: 'Tasty' }, { min: 0, pct: 0, name: 'Bland' }];
// Chips a bowl sells for (mushroom bowls pay double), and what Mr. Fugu leaves of it until he's bought out.
export const PRICE = 0.9;
export const CUT   = 0.7;
export type Role = 'washer' | 'salter' | 'picker' | 'cook' | 'attendant';
export type WorkerRole = Role | 'you';

export const HIRES: Record<Role, { line?: Ing; name: string; cost: number; beat: number }> = {
    washer:    { line: 'rice', name: 'Rice washer', cost: 15, beat: 0 },
    salter:    { line: 'fish', name: 'Fish salter', cost: 20, beat: 0 },
    picker:    { line: 'mush', name: 'Mushroom picker', cost: 100, beat: 1 },
    // (serving's taken off the player's hands before the pot is: the pot's theirs)
    attendant: { name: 'Attendant', cost: 190, beat: 1 },
    cook:      { name: 'Cook', cost: 340, beat: 3 },
};
export const UPS: Record<Ing, { cost: number; beat: number }> = { rice: { cost: 350, beat: 2 }, fish: { cost: 400, beat: 3 }, mush: { cost: 4000, beat: 4 } };
export const MACH_COST: Record<Ing, number>                   = { rice: 10, fish: 12, mush: 15 };
export const MACH_STEP                                        = 1.45;
export const TIER_COST                                        = [0, 120, 900, 2500];
export const TIER_BEAT                                        = [0, 2, 3, 4];
export const BUYOUT                                           = 7000;
export const BOUT                                             = { prep: 20, sit: 5, fight: 15, pay: 7 };
export const LANDS                                            = 2.3;
// How much faster a local fight's result plays out after the fall, while a boss called in by the gong waits on it.
export const HURRY        = 1.6;
export const FINISHER_PAY = 8.5;
export const EPIC_PAY     = 11;
export const epic         = (bout2: Bout = fight2.bout, right: Rush | null = fight2.rush) => !!right && bout2.finish === 'grand' && (right.fin ? right.fin.pushed === 2 : right.slam === 2);

export const payLen = (bout2: Bout = fight2.bout, right: Rush | null = fight2.rush) =>
{
    const choosePayLen = () =>
    {
        if (epic(bout2, right))
        {
            return EPIC_PAY;
        }

        if (right && bout2.finish !== 'push')
        {
            return FINISHER_PAY;
        }

        return BOUT.pay;
    };

    return (choosePayLen());
};

export const SLAM   = { bonus: [0, 0.03, 0.06] };
export const FINISH = { at: 12, settle: 0.4, push: 3, need: 12, half: 6, back: 1, before: 0.45, slowFor: 0.35, slow: 0.25, holdFor: 1.2, perfect: 0.15, fast: 1.6 };
export interface Fin { t: number; step: 'push' | 'move' | 'slammed'; n: number; pushed: number; holdAt: number; held: number; slam: number }
export const ARRIVE          = 0.6;
export const REACH           = 6;
export const HIRE_LOAD       = 12;
export const HIRE_LOAD_UP    = 36;
export const PICKER_BASKET   = 4;
export const ATTENDANT_BOWLS = 30;
export const SET_OFF         = 0.95;
export const WALK            = 3.0;
export const DWELL           = 0.35;
export const HAND_STEP       = 0.07;
export interface Machine { items: number[]; coming: number; ready: number; p: number }
export interface Line { n: number; up: 0 | 1; m: Machine[] }
export type Carry = { k: Ing; ready: boolean; n: number } | { k: 'bowl'; bowls: boolean[] };
type Act = 'pick' | 'ledge' | 'bin' | 'fill' | 'drop' | 'cook' | 'take' | 'stall';
export interface Step { to: XZ; act: Act; k?: Ing; i?: number; n?: number; done?: boolean }

export interface Worker {
    role: WorkerRole; x: number; z: number; h: number; moving: boolean;

    speed?: number; cap?: number; stay?: boolean;
    path: XZ[]; steps: Step[]; carry: Carry | null;
    dwell: number; cooking: number; cookT: number; idle: number;
}

export interface Rush {

    boss: number; n: number; turned: number; walk: number; t: number; lastTurn: number;

    short: Record<Ing, number>; dryT: number;
    done: boolean; win: boolean;

    fix: { cut: number; caught: boolean } | null; kept: number;

    slam: number;

    fin: Fin | null;
}
export type Phase = 'prep' | 'sit' | 'fight' | 'pay';

export interface Bout {
    phase: Phase; t: number; win: boolean; tug: number; noise: number; n: number; crowd: number; came: number; fed: number;

    finish: Finish;
}
export type Finish = 'push' | 'tight' | 'heavy' | 'grand';
export const FINISHES: Finish[] = ['push', 'tight', 'heavy', 'grand'];

export interface Fight {
    t: number;
    beaten: number; tier: number; boughtOut: boolean;

    practice: boolean;
    // The practice fight's been won (so it's never owed again).
    sparred:  boolean;

    quiet: boolean;

    called: boolean;
    lines:  Record<Ing, Line>;
    hires:  Partial<Record<Role, boolean>>;
    crew:   Worker[];

    pantry: Record<Ing, number>;
    pot: boolean[]; potT: number;
    counter: boolean[]; stall: boolean[];

    queue: number[];
    fed: number[]; cooked: number[]; full: number[]; fullAcc: number;
    earned: [number, number][];
    rush:   Rush | null;
    bout:   Bout;

    seed: number; cookT: number;

    bonus: { pct: number; t: number };

    slide: boolean; slideAcc: number; fast: boolean;

    mama: boolean; hall: boolean;

    resto: number;

    piles: Record<Pile, number>;
    // A cooking show left half way (chanko.ts), to carry on from, never to start over: null when there's none.
    show:  ShowRun | null;

    den: Den;
}

export interface Den {
    book: boolean; way: boolean; door: boolean; monte: { bout: number; played: number };

    eddie: { boss: number; cut: number; caught: boolean };

    scandal: { cut: number; bouts: number };
    loan:    Loan;

    met: { eddie: boolean; harry: boolean; tommy: boolean };
}
export interface ShowRun { step: number; got: number[][]; lines: number[] }
// Hammerhead Harry's loan (loan.ts): chips still owed (0: none), and what was owed when it was made.
export interface Loan { owed: number; total: number }
export type Pile = 'bar' | 'mama';
const line             = (count: number): Line => ({ n: count, up: 0, m: [] });
export const freshBout = (count: number): Bout => ({ phase: 'prep', t: 0, win: false, tug: 0, noise: 0, n: count, crowd: -1, came: 0, fed: 0, finish: 'push' });

export function blank(): Fight
{
    return {
        t:         0, beaten:    0, tier:      0, boughtOut: false, practice:  false, sparred:   false, quiet:     false, called:    false,
        lines:     { rice: line(1), fish: line(1), mush: line(0) }, hires:     {}, crew:      [],
        pantry:    { rice: 0, fish: 0, mush: 0 }, pot:       [], potT:      0, counter:   [], stall:     [],
        queue:     [], fed:       [], cooked:    [], full:      [], fullAcc:   0, earned:    [],
        rush:      null, bout:      freshBout(0),
        seed:      3, cookT:     0, bonus:     { pct: 0, t: 0 }, show:      null, slide:     false, slideAcc:  0, fast:      false, mama:      false, hall:      false, resto:     0, piles:     { bar: 0, mama: 0 },
        den:       {
            book:    false, way:     false, door:    false, monte:   { bout: -1, played: 0 }, eddie:   { boss: -1, cut: 0, caught: false }, scandal: { cut: 0, bouts: 0 },
            loan:    { owed: 0, total: 0 }, met:     { eddie: false, harry: false, tommy: false },
        },
    };
}

let fight2: Fight = blank();

export function currentFight()
{
    return fight2;
}

// False while a forecast runs its copy: nothing it does is real, so nothing's paid or shown.
let real = true;

// What the game does when something happens down here (set by the cellar's modules; quiet in a forecast).
export const on = {

    earn: (_chips: number, _why: 'bowls' | 'prize' | 'resto') =>
    {},

    cooked: () =>
    {},

    resto: (_bowls: number, _chips: number) =>
    {},

    gong: () =>
    {},

    rush: (_r: Rush) =>
    {},
    rushEnd: (_r: Rush) =>
    {},

    bout: (_phase: Phase) =>
    {},

    grow: () =>
    {},

    den: () =>
    {},

    built: (_what: Built) =>
    {},
};
export type Built = { line: Ing; all?: boolean } | { role: Role } | { tier: number } | { slide: true };

export function resetFight(fight3: Fight = blank())
{
    fight2 = fight3;
    syncMachines();
    fc.clear();
}

// ---------- reading it ----------
export const mach     = (ing: Ing) => MACH[ing][fight2.lines[ing].up];
export const growOpen = () => fight2.beaten >= 1;
export const inPot    = () => ING.filter(ing => ing !== 'mush' || growOpen());
export const nextBoss = (): Boss | undefined => (practiceDue() ? PRACTICE : BOSSES[fight2.beaten]);

export function owedPractice({ won }: { won: boolean })
{
    if (won)
    {
        fight2.sparred = true;
    }

    if (!fight2.sparred && fight2.beaten === 0)
    {
        fight2.practice = true;
    }
}

export const practiceDue = () => fight2.practice && fight2.beaten === 0;
export const canCook     = () => inPot().every(ing => fight2.pantry[ing] >= PER_BATCH);
// Bowls in the player's batch now: more while the cooking show's bonus lasts.
export const batchBowls = () => Math.round(BATCH * (1 + (fight2.bonus.t > 0 ? fight2.bonus.pct : 0) / 100));
// Whether the cooking show can start (or carry on from where it was left): not while its bonus lasts.
export const canShow = () => fight2.bonus.t <= 0;
// Cooking shows played to the end since the game started (the tutorial's lesson at the pot is learnt by one).
export const showsDone = { n: 0 };

export function showResult(stars: number)
{
    const tier = BONUS_TIERS.find(x => stars >= x.min)!;
    showsDone.n++;
    fight2.bonus = tier.pct ? { pct: tier.pct, t: BONUS_S } : { pct: 0, t: 0 };
    fight2.show = null;

    return tier;
}

export const potFull = () => fight2.pot.length + batchBowls() > POT_CAP;
// Bowls ladled out of the pot onto the counter so far (in the real cellar, not a forecast's), for drawing them flying.
export const poured = { n: 0 };
// Bowls sold at the stall so far (in the real cellar), for drawing each one hopping to the fan who bought it.
export const sold        = { n: 0 };
export const kitchenRate = () => fight2.cooked.length / Math.max(0.25, 1 - fight2.full.length / 60);
export const strength    = () => sides().yours;
export const seats       = () => TIERS[fight2.tier].seats;

export const crowdNow = () =>
{
    const count    = Math.round(seats() * Math.min(1, 0.45 * boost('street')));
    const scandal2 = fight2.den.scandal;

    // (fewer while the papers have Eddie's fix: eddie.ts)
    return scandal2.bouts > 0 ? Math.round(count * (1 - scandal2.cut / 10)) : count;
};

export const listPrice = (enabled: boolean) => PRICE * (enabled ? 2 : 1) * boost('bowls');
export const bowlPrice = (enabled: boolean) => listPrice(enabled) * (fight2.boughtOut ? 1 : CUT);
export const perMinute = () => fight2.earned.reduce((total2, [, value]) => total2 + value, 0);

export const lineCap = (ing: Ing) =>
{
    const machineKind = mach(ing);

    return fight2.lines[ing].n * machineKind.cap / machineKind.time * 60;
};

export const potWaits = (): Ing | null => (canCook() ? null : inPot().find(ing => fight2.pantry[ing] < PER_BATCH) ?? null);
// ---------- machines ----------
const fresh = (): Machine => ({ items: [], coming: 0, ready: 0, p: 0 });

export function syncMachines()
{
    for (const ing of ING)
    {
        const line2 = fight2.lines[ing];

        while (line2.m.length < line2.n)
        {
            line2.m.push(fresh());
        }

        line2.m.length = line2.n;
    }
}

export const doneCount = (ing: Ing, machine: Machine) => (ing === 'mush' ? machine.ready : machine.items.filter(item => item >= 1).length);
export const freeCount = (ing: Ing, machine: Machine) => (ing === 'mush' ? 0 : mach(ing).cap - machine.items.length);

export function lineRoom(ing: Ing)
{
    if (ing === 'mush')
    {
        return 0;
    }

    const line2 = fight2.lines[ing];
    let count   = 0;

    for (let i = 0; i < line2.n; i++)
    {
        const machine = line2.m[i];
        count += mach(ing).cap - (machine.items.length - doneCount(ing, machine)) - machine.coming;
    }

    return Math.max(0, count);
}

export function updMachines(dt: number)
{
    for (const ing of ING)
    {
        const machineKind = mach(ing);

        const advanceMachine = () =>
        {
            for (const machine of fight2.lines[ing].m)
            {
                if (ing === 'mush')
                {
                    if (machine.ready < machineKind.cap)
                    {
                        machine.p += dt / machineKind.time;

                        if (machine.p >= 1)
                        {
                            machine.p = 0;
                            machine.ready++;
                        }
                    }
                }
                else
                {
                    for (let i = 0; i < machine.items.length; i++)
                    {
                        machine.items[i] = Math.min(1, machine.items[i] + dt / machineKind.time);
                    }
                }
            }
        };

        advanceMachine();
    }
}

export function sides()
{
    const right = fight2.rush;

    return right ? { yours: right.turned, theirs: right.n - right.turned } : { yours: fight2.bout.fed, theirs: 0 };
}

export const fc = new Map<string, { t: number; i: number; v: Forecast }>();
