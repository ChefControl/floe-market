import { boost, mods } from './economy';
import { BAR_PAD, BIN_PADS, cellarWay, COOK_AT, COUNTER_PAD, homeOf, type Ing, LEDGE, machinePad, MAX_MACHINES, POT_PAD } from './cellarPlan';
import type { Kind } from './creatures';
import { FACE } from './icons/bosses';
import type { XZ } from './util';

const WORST_SHORT_RIGHT_SHORT_THRESHOLD = 0.5;
const FORECAST_THRESHOLD                = 0.5;
const REHEARSE_STEP_COUNT               = 400;
const REHEARSE_STEP_COUNT_2             = 4000;
const STALL_LOW_STALL_LENGTH            = 6;
const UPD_WORKER_WORKER2_IDLE_THRESHOLD = 2.5;
const UPD_WORKER_THRESHOLD              = 0.3;

export type { Ing };
export const ING: Ing[]                = ['rice', 'fish', 'mush'];
export const ICON: Record<Ing, string> = { rice: '🍚', fish: '🐟', mush: '🍄' };

export const WANT: Record<Ing, string> = { rice: '🌾', fish: '🐟', mush: '🍄' };
export const NAME: Record<Ing, string> = { rice: 'rice', fish: 'fish', mush: 'mushrooms' };

export const CHIP = 1000;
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

export const bossOf = (i: number) => (i < 0 ? PRACTICE : BOSSES[i]);

export const TIERS = [
    { name: 'The Dock Cellar', seats: 24 },
    { name: 'The Back-Alley Ring', seats: 48 },
    { name: 'The Underground Arena', seats: 90 },
    { name: 'The Grand Hall Below', seats: 150 },
];

export const WALK_IN = 6;

export const PER_BATCH    = 4;
export const  BATCH       = 20;
export const  POT_CAP     = 40;
export const  COUNTER_CAP = 40;
export const  STALL_CAP   = 30;
export const  LEDGE_CAP   = 24;
export const  LADLE       = 0.1;

export const SLIDE       = 12;
export const  SLIDE_COST = 150;
export const  SLIDE_BEAT = 2;

export const FAST_SLIDE = 18;
export const  FAST_COST = 1700;
export const  FAST_BEAT = 4;

export const RESTO_SHARE = 0.12;

export const HALL_SHARE = 0.5;
export const  HALL_COST = 1000;

export const MAMA_COST  = 200;
export const  MAMA_BEAT = 2;

export const BONUS_S     = 70;
export const BONUS_TIERS = [{ min: 12, pct: 50, name: 'Perfect pot' }, { min: 9, pct: 35, name: 'Hearty' }, { min: 6, pct: 20, name: 'Tasty' }, { min: 0, pct: 0, name: 'Bland' }];
// Chips a bowl sells for (mushroom bowls pay double), and what Mr. Fugu leaves of it until he's bought out.
export const PRICE = 0.9;
export const  CUT  = 0.7;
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

export const MACH_COST: Record<Ing, number> = { rice: 10, fish: 12, mush: 15 };
export const  MACH_STEP                     = 1.45;
export const TIER_COST                      = [0, 120, 900, 2500];
export const  TIER_BEAT                     = [0, 2, 3, 4];
export const BUYOUT                         = 7000;

export const BOUT = { prep: 20, sit: 5, fight: 15, pay: 7 };

export const LANDS = 2.3;
// How much faster a local fight's result plays out after the fall, while a boss called in by the gong waits on it.
export const HURRY = 1.6;

export const FINISHER_PAY = 8.5;
export const  EPIC_PAY    = 11;

export const epic = (bout2: Bout = fight2.bout, right: Rush | null = fight2.rush) => !!right && bout2.finish === 'grand' && (right.fin ? right.fin.pushed === 2 : right.slam === 2);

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

export const SLAM = { bonus: [0, 0.03, 0.06] };

export const FINISH = { at: 12, settle: 0.4, push: 3, need: 12, half: 6, back: 1, before: 0.45, slowFor: 0.35, slow: 0.25, holdFor: 1.2, perfect: 0.15, fast: 1.6 };

export interface Fin { t: number; step: 'push' | 'move' | 'slammed'; n: number; pushed: number; holdAt: number; held: number; slam: number }

const ARRIVE       = 0.6;
export const REACH = 6;

const HIRE_LOAD        = 12;
const  HIRE_LOAD_UP    = 36;
const  PICKER_BASKET   = 4;
const  ATTENDANT_BOWLS = 30;
const  SET_OFF         = 0.95;

const WALK   = 3.0;
const  DWELL = 0.35;

const HAND_STEP = 0.07;

export interface Machine { items: number[]; coming: number; ready: number; p: number }
export interface Line { n: number; up: 0 | 1; m: Machine[] }
export type Carry = { k: Ing; ready: boolean; n: number } | { k: 'bowl'; bowls: boolean[] };
type Act = 'pick' | 'ledge' | 'bin' | 'fill' | 'drop' | 'cook' | 'take' | 'stall';
interface Step { to: XZ; act: Act; k?: Ing; i?: number; n?: number; done?: boolean }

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

const line = (count: number): Line => ({ n: count, up: 0, m: [] });

const freshBout = (count: number): Bout => ({ phase: 'prep', t: 0, win: false, tug: 0, noise: 0, n: count, crowd: -1, came: 0, fed: 0, finish: 'push' });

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
export const sold = { n: 0 };

export const kitchenRate = () => fight2.cooked.length / Math.max(0.25, 1 - fight2.full.length / 60);

export const strength = () => sides().yours;

export const seats = () => TIERS[fight2.tier].seats;

export const crowdNow = () =>
{
    const count     = Math.round(seats() * Math.min(1, 0.45 * boost('street')));
    const  scandal2 = fight2.den.scandal;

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

function syncMachines()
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

function updMachines(dt: number)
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

// ---------- the pot ----------
function cookBatch(bowls: number)
{
    for (const ing of inPot())
    {
        fight2.pantry[ing] -= PER_BATCH;
    }

    const enabled = growOpen();

    for (let i = 0; i < bowls; i++)
    {
        fight2.pot.push(enabled);
    }

    fight2.cooked.push(fight2.t);

    if (real)
    {
        on.cooked();
    }
}

export const RESTO_OPENS = 5;

export const restoShare = () => (fight2.hall ? HALL_SHARE : RESTO_SHARE);

export const restoOpen = () => fight2.mama;

export const restoLevel = () => (restoOpen() ? Math.max(mods.street, RESTO_OPENS) : Math.min(mods.street, RESTO_OPENS - 1));

export const restoWants = () => restoOpen() && fight2.slide && !fight2.rush && !fight2.called && !fight2.quiet && potFull() && inPot().every(ing => fight2.pantry[ing] >= LEDGE_CAP - PER_BATCH);

export const canCookNow = () => canCook() && (!potFull() || restoWants());

function toResto(bowls: number)
{
    for (const ing of inPot())
    {
        fight2.pantry[ing] -= PER_BATCH;
    }

    const got = bowlPrice(growOpen()) * restoShare() * bowls;
    fight2.resto += bowls;
    fight2.cooked.push(fight2.t);
    fight2.earned.push([fight2.t, got]);
    made += got;

    if (real)
    {
        on.cooked();
        on.resto(bowls, got);
        on.earn(got, 'resto');
    }
}

function tendPot(timer: { cookT: number }, dt: number, bowls = batchBowls())
{
    timer.cookT -= dt;

    if (timer.cookT > 0)
    {
        return true;
    }

    timer.cookT = 0.5;

    if (canCook() && !potFull())
    {
        cookBatch(bowls);

        return true;
    }

    if (canCook() && restoWants())
    {
        toResto(bowls);

        return true;
    }

    return false;
}

// The pot ladles its bowls out onto the counter, one at a time, while the counter has room.
function ladle(dt: number)
{
    fight2.potT -= dt;

    while (fight2.potT <= 0 && fight2.pot.length && fight2.counter.length < COUNTER_CAP)
    {
        fight2.counter.push(fight2.pot.shift()!);
        fight2.potT += fight2.hires.cook ? LADLE / 2 : LADLE;

        if (real)
        {
            poured.n++;
        }
    }

    if (fight2.potT < 0)
    {
        fight2.potT = 0;
    }
}

function slideBowls(dt: number)
{
    if (!fight2.slide)
    {
        return;
    }

    fight2.slideAcc = Math.min(fight2.slideAcc + dt * (fight2.fast ? FAST_SLIDE : SLIDE), 2);

    while (fight2.slideAcc >= 1 && fight2.counter.length && fight2.stall.length < STALL_CAP)
    {
        fight2.stall.push(fight2.counter.shift()!);
        fight2.slideAcc -= 1;
        openDoors();

        if (real)
        {
            slid.n++;
        }
    }

    if (!fight2.counter.length || fight2.stall.length >= STALL_CAP)
    {
        fight2.slideAcc = Math.min(fight2.slideAcc, 1);
    }
}

// Bowls sent down the slide so far (in the real cellar), for drawing them going down it.
export const slid = { n: 0 };

// ---------- the fans ----------
function sell(count: number)
{
    let got = 0;

    for (let i = 0; i < count && fight2.stall.length; i++)
    {
        got += bowlPrice(fight2.stall.shift()!);
        fight2.fed.push(fight2.t);

        if (real)
        {
            sold.n++;
        }
    }

    fight2.earned.push([fight2.t, got]);
    made += got;

    if (real && got)
    {
        on.earn(got, 'bowls');
    }

    return got;
}

function updFans()
{
    const bout2 = fight2.bout;

    if (fight2.rush || fight2.quiet || bout2.phase !== 'prep')
    {
        return;
    }

    if (bout2.crowd < 0)
    {
        bout2.crowd = crowdNow();
    }

    const due = Math.min(bout2.crowd, Math.floor(bout2.crowd * Math.min(1, bout2.t / (BOUT.prep * ARRIVE)) + 1e-9));

    while (bout2.came < due)
    {
        bout2.came++;
        fight2.queue.push(fight2.t);
    }

    let count = 0;

    while (count < fight2.queue.length && count < fight2.stall.length && fight2.t - fight2.queue[count] >= REACH - 1e-9)
    {
        count++;
    }

    if (count)
    {
        fight2.queue.splice(0, count);
        sell(count);
        bout2.fed += count;
    }
}

export function sides()
{
    const right = fight2.rush;

    return right ? { yours: right.turned, theirs: right.n - right.turned } : { yours: fight2.bout.fed, theirs: 0 };
}

export const FIX = { caught: [0.05, 0.15, 0.3, 0.5, 0.7], scandal: [1, 1, 2, 2, 3] };

export const keptHome = (boss: Boss, cut: number) => Math.round(boss.crowd * cut / 10);
export const fixFee   = (boss: Boss, cut: number) => boss.stake * cut;

export const fixOn = () =>
{
    const eddie2 = fight2.den.eddie;

    return nextBoss() && !practiceDue() && eddie2.boss === fight2.beaten && eddie2.cut > 0 ? eddie2 : null;
};

export function setFix({ cut, caught }: { cut: number; caught: boolean })
{
    if (!nextBoss() || practiceDue() || fight2.rush || fight2.called || fixOn())
    {
        return false;
    }

    fight2.den.eddie = { boss: fight2.beaten, cut: clamp(Math.round(cut), 1, 5), caught };

    return true;
}

function startRush(kept = 0, fix: Rush['fix'] = null)
{
    // (his crowd comes in, doors shut or not)
    fight2.quiet = false;
    fight2.rush = {
        boss:     practiceDue() ? -1 : fight2.beaten, n:        nextBoss()!.crowd - kept, turned:   0, walk:     WALK_IN, t:        0, lastTurn: 0, short:    { rice: 0, fish: 0, mush: 0 },
        dryT:     0, done:     false, win:      false, fix, kept, slam:     -1, fin:      null,
    };
    // his crowd takes the floor (a local bout's called off)
    fight2.queue = [];
    fight2.bout = { ...freshBout(fight2.bout.n), crowd: 0 };

    if (real)
    {
        on.rush(fight2.rush);
    }
}

export const canRing = () => !!nextBoss() && !fight2.rush && !fight2.called;

export function ringGong()
{
    if (!canRing())
    {
        return false;
    }

    if (real)
    {
        on.gong();
    }

    if (!seeOut())
    {
        callIn();
    }

    return true;
}

function seeOut()
{
    const bout2 = fight2.bout;

    if (fight2.quiet || (bout2.phase !== 'fight' && bout2.phase !== 'pay'))
    {
        return false;
    }

    fight2.called = true;

    if (bout2.phase === 'fight')
    {
        bout2.tug = 1;
        fightOver();
    }

    return true;
}

function callIn()
{
    const boss = nextBoss()!;

    const entry = fixOn();
    const  fix  = entry ? { cut: entry.cut, caught: entry.caught } : null;
    fight2.den.eddie = { boss: -1, cut: 0, caught: false };

    if (fix?.caught)
    {
        fight2.den.scandal = { cut: fix.cut, bouts: FIX.scandal[fix.cut - 1] };
    }

    startRush(fix && !fix.caught ? keptHome(boss, fix.cut) : 0, fix);
    fc.clear();
}

function updRush(dt: number)
{
    const right = fight2.rush;

    if (!right || right.done)
    {
        return;
    }

    if (right.walk > 0)
    {
        right.walk = Math.max(0, right.walk - dt);

        return;
    }

    right.t += dt;
    const count = Math.min(fight2.stall.length, right.n - right.turned);

    const rushNow = right;
advanceFight2();

function advanceFight2()
{
if (count)
    {
        sell(count);
        rushNow.turned += count;
        rushNow.lastTurn = rushNow.t;
    }

    if (!fight2.stall.length)
    {
        rushNow.dryT += dt;

        if (!canCook())
        {
            for (const ing of inPot())
            {
                if (fight2.pantry[ing] < PER_BATCH)
                {
                    rushNow.short[ing] += dt;
                }
            }
        }
    }
}

    if (right.turned >= right.n || right.t >= bossOf(right.boss).bell)
    {
    // the stall shuts and his crowd sits down: as many turned as his strength (💪), and the champion wins
        right.done = true;
        right.win = right.turned >= toBeat(bossOf(right.boss), right.n);
        toSeats(right.win, finishOf(right));
    }
}

function toSeats(win: boolean, finish: Finish = 'push')
{
    const bout2 = fight2.bout;
    bout2.phase = 'sit';
    bout2.t = 0;
    bout2.win = win;
    bout2.tug = 0;
    bout2.finish = finish;

    if (real)
    {
        on.bout('sit');
    }
}

function bossResult(right: Rush)
{
    if (!real)
    {
        return;
    }

    if (right.win && right.boss < 0)
    {
    // practice: his prize, and the first boss is next
        fight2.practice = false;
        fight2.sparred = true;
        on.earn(PRACTICE.prize * (1 + SLAM.bonus[Math.max(0, right.slam)]), 'prize');
    }
    else if (right.win)
    {
        const boss = BOSSES[right.boss];
        fight2.beaten++;
        on.earn(boss.prize * (1 + SLAM.bonus[Math.max(0, right.slam)]), 'prize');

        if (fight2.beaten === 1)
        {
            revealGrowRoom();
        }

        if (fight2.beaten === 2)
        {
            on.den();
        }
    }

    on.rushEnd(right);
}

export const TIGHT = 0.1;

export function finishOf(right: Rush): Finish
{
    const need = toBeat(bossOf(right.boss), right.n);

    if (right.win)
    {
        if (grand(right))
        {
            return 'grand';
        }

        if (right.turned >= need + Math.ceil((right.n - need + 1) / 3))
        {
            return 'push';
        }

        return 'tight';
    }

    if (right.turned * 2 < need)
    {
        return 'heavy';
    }

    if (need - right.turned <= Math.round(need * TIGHT))
    {
        return 'tight';
    }

    return 'push';
}

export const grand = (right: Rush) =>
{
    const need = toBeat(bossOf(right.boss), right.n);

    return right.win && right.turned >= right.n - Math.floor((right.n - need + 1) / 3);
};

export function finish()
{
    const right  = fight2.rush;
    const  bout2 = fight2.bout;

    if (!right?.fin)
    {
        return null;
    }

    if (bout2.phase === 'fight')
    {
        return right.fin;
    }

    return bout2.phase === 'pay' && (right.fin.step !== 'slammed' || bout2.t < right.fin.holdAt + FINISH.before + 0.6) ? right.fin : null;
}

export function push()
{
    const fin2 = finish();

    if (!fin2 || fin2.step !== 'push')
    {
        return null;
    }

    fin2.n = Math.min(FINISH.need, fin2.n + 1);

    if (fin2.n >= FINISH.need)
    {
        toMove(fin2);
    }

    return fin2.n;
}

export const slamOn = (fin2 = finish()) => !!fin2 && fin2.step === 'move' && fight2.bout.phase === 'pay' && fin2.holdAt >= 0 && fight2.bout.t >= fin2.holdAt - FINISH.slowFor;

export const slamLanded = (fin2 = finish()) => !!fin2 && fin2.step === 'slammed' && fin2.slam > 0 && fight2.bout.t >= fin2.holdAt + FINISH.before;

export function slamDown()
{
    const fin2 = finish();

    if (!fin2 || !slamOn(fin2))
    {
        return null;
    }

    // (seconds of the player's from the moment it holds: before it, by the slow motion still to run)
    const distance = fin2.held >= 0 ? fin2.held : (fin2.holdAt - fight2.bout.t) / FINISH.slow;
    slamWith(fin2, distance <= FINISH.perfect ? 2 : 1);

    return fin2.slam;
}

export const finishers = { hitsOf: (_R: Rush, _f: Finish) => LANDS };

function toMove(fin2: Fin)
{
    fin2.step = 'move';

    const choosePushed = (): number =>
    {
        if (fin2.n >= FINISH.need)
        {
            return 2;
        }

        if (fin2.n >= FINISH.half)
        {
            return 1;
        }

        return 0;
    };

    fin2.pushed = choosePushed();

    if (fin2.pushed > 0)
    {
        fight2.bout.finish = 'grand';
    }

    fight2.bout.t = BOUT.fight;
    fightOver();
    fin2.holdAt = Math.max(FINISH.slowFor + 0.3, finishers.hitsOf(fight2.rush!, fight2.bout.finish) - FINISH.before);
}

function slamWith(fin2: Fin, other: number)
{
    fin2.step = 'slammed';
    fin2.slam = other;
    const right = fight2.rush!;

    const chooseSlam = (): number =>
    {
        if (fin2.pushed === 2 && other === 2)
        {
            return 2;
        }

        if (fin2.pushed >= 1 && other >= 1)
        {
            return 1;
        }

        return 0;
    };

    right.slam = chooseSlam();

    if (real && right.slam > 0)
    {
        on.earn(bossOf(right.boss).prize * SLAM.bonus[right.slam], 'prize');
    }
}

export function ringRate()
{
    const fin2   = fight2.rush?.fin;
    const  bout2 = fight2.bout;

    if (!fin2)
    {
        return 1;
    }

    if (bout2.phase === 'fight')
    {
        return 0;
    }

    if (bout2.phase !== 'pay' || fin2.holdAt < 0)
    {
        return 1;
    }

    if (fin2.step === 'move')
    {
        if (bout2.t >= fin2.holdAt)
        {
            return 0;
        }

        if (bout2.t >= fin2.holdAt - FINISH.slowFor)
        {
            return FINISH.slow;
        }

        return 1;
    }

    return fin2.step === 'slammed' && bout2.t < fin2.holdAt + FINISH.before ? FINISH.fast : 1;
}

function updFinish(dt: number)
{
    const right  = fight2.rush;
    const  bout2 = fight2.bout;

    if (!right)
    {
        return;
    }

    if (bout2.phase === 'fight' && !right.fin && right.win && bout2.t >= FINISH.at)
    {
        right.fin = { t: 0, step: 'push', n: 0, pushed: 0, holdAt: -1, held: -1, slam: -1 };
    }

    const fin2 = right.fin;

    if (!fin2)
    {
        return;
    }

    fin2.t += dt;

    const finisher = fin2;
advanceFin2();

function advanceFin2()
{
if (finisher.step === 'push' && bout2.phase === 'fight' && finisher.t > FINISH.settle)
    {
        finisher.n = Math.max(0, finisher.n - FINISH.back * Math.min(dt, finisher.t - FINISH.settle));

        if (finisher.t >= FINISH.settle + FINISH.push)
        {
            toMove(finisher);
        }
    }
    else if (finisher.step === 'move' && bout2.phase === 'pay' && finisher.holdAt >= 0 && bout2.t >= finisher.holdAt)
    {
        finisher.held = Math.max(0, finisher.held) + dt;

        if (finisher.held > FINISH.holdFor)
        {
            slamWith(finisher, 0);
        }
    }
}
}

export const worstShort = (right: Rush) => ING.filter(ing => right.short[ing] > WORST_SHORT_RIGHT_SHORT_THRESHOLD).sort((ing, second) => right.short[second] - right.short[ing])[0] ?? null;

export const toBeat = (boss: Boss, crowd2 = boss.crowd) => Math.min(crowd2, Math.floor(crowd2 * (boss.share ?? 0.5)) + 1);

export const needRate = (boss: Boss, crowd2 = boss.crowd) => Math.ceil(Math.max(0, toBeat(boss, crowd2) - STALL_CAP) * 60 / boss.bell / BATCH);

function revealGrowRoom()
{
    fight2.lines.mush.n = Math.max(fight2.lines.mush.n, 1);
    syncMachines();

    for (const machine of fight2.lines.mush.m)
    {
        machine.ready = mach('mush').cap;
    }

    fight2.pantry.mush = Math.max(fight2.pantry.mush, PER_BATCH);
    on.grow();
}

// ---------- the forecast ----------
export interface Forecast { boss: Boss; turned: number; worst: Ing | null; at: number }

export interface You { x: number; z: number; speed: number; cap: number; carry: Carry | null }
// Where the player is now, for the forecast (the game sets it; without it, the forecast is the crew alone).
export const you = { now: (): You | null => null };

const fc = new Map<string, { t: number; i: number; v: Forecast }>();

export function forecast(kept = 0, { bonus = 0, need }: { bonus?: number; need?: number } = {}): Forecast | null
{
    const boss = nextBoss();

    if (!boss || fight2.rush || fight2.called)
    {
        return null;
    }

    const key   = `${kept}|${bonus}|${need ?? ''}`;
    const  was0 = fc.get(key);

    if (was0 && was0.i === fight2.beaten && was0.v.boss === boss && fight2.t - was0.t < FORECAST_THRESHOLD && fight2.t >= was0.t)
    {
        return was0.v;
    }

    const me   = you.now();
    const runs = [rehearse({ boss, kept, bonus, me, atPot: false })];

    if (me && handsFree() && !(need !== undefined && runs[0].turned < need))
    {
        runs.push(rehearse({ boss, kept, bonus, me, atPot: true }));
    }

    const forecast2 = runs.reduce((first, second) => (second.turned < first.turned ? second : first));
    fc.set(key, { t: fight2.t, i: fight2.beaten, v: forecast2 });

    return forecast2;
}

let made = 0;

const IDLE_S = 300;

export function idleRate()
{
    if (fight2.rush || fight2.called)
    {
        return 0;
    }

    const was    = fight2;
    const  made0 = made;
    fight2 = structuredClone(was);
    real = false;

    try
    {
        for (let time2 = 0; time2 < IDLE_S; time2 += 0.05)
        {
            step(0.05);
        }

        return (made - made0) / IDLE_S;
    }
    finally
    {
        fight2 = was;
        real = true;
        made = made0;
    }
}

const handsFree = () => !!(fight2.hires.washer && fight2.hires.salter && (!!fight2.hires.attendant || fight2.slide) && (!growOpen() || fight2.hires.picker));

function rehearse({ boss, kept, bonus, me, atPot }: { boss: Boss; kept: number; bonus: number; me: You | null; atPot: boolean }): Forecast
{
    const was = fight2;
    fight2 = structuredClone(was);
    real = false;

    try
    {
        const addWorker2 = () =>
{
if (bonus)
        {
            fight2.bonus = { pct: bonus, t: BONUS_S };
        }

        if (me)
        {
            // (a little slower than they walk: nobody plays a rush perfectly, and "Ready" has to be a promise the gong keeps)
            const worker2: Worker = { ...worker('washer'), role: 'you', x: me.x, z: me.z, speed: me.speed, cap: me.cap, carry: me.carry ? structuredClone(me.carry) : null, stay: atPot };
            // first, whatever's in their arms where it goes
            const carry2 = worker2.carry;

            if (carry2?.k === 'bowl')
            {
                worker2.steps = [{ to: BAR_PAD, act: 'stall' }];
            }
            else if (carry2?.ready)
            {
                worker2.steps = [{ to: ledgeSpot(carry2.k), act: 'ledge', k: carry2.k }];
            }
            else
            {
                worker2.carry = null;
            }

            if (atPot)
            {
                worker2.steps.push({ to: POT_PAD, act: 'cook' });
            }

            fight2.crew.push(worker2);
        }
};
addWorker2();

        if (seeOut())
        {
            fight2.den.eddie = { boss: -1, cut: 0, caught: false };

            for (let index = 0; index < REHEARSE_STEP_COUNT && fight2.called; index++)
            {
                step(0.05);
            }

            fight2.rush!.n -= kept;
            fight2.rush!.kept = kept;
        }
        else
        {
            startRush(kept);
        }

        for (let index2 = 0; index2 < REHEARSE_STEP_COUNT_2 && !fight2.rush!.done; index2++)
        {
            step(0.05);
        }

        const right = fight2.rush!;

        return { boss, turned: right.turned, worst: worstShort(right), at: right.t };
    }
    finally
    {
        fight2 = was;
        real = true;
    }
}

export function hire(role: Role)
{
    if (fight2.hires[role])
    {
        return;
    }

    fight2.hires[role] = true;
    fight2.crew.push(worker(role));
}

function worker(role: WorkerRole): Worker
{
    const at = role === 'you' ? { x: 0, z: 0 } : homeOf(role, fight2.slide);

    return { role, x: at.x, z: at.z, h: 0, moving: false, path: [], steps: [], carry: null, dwell: 0, cooking: 0, cookT: 0, idle: 0 };
}

const lineOf = (worker2: Worker) => (worker2.role === 'you' ? undefined : HIRES[worker2.role].line);

export const carryCap = (worker2: Worker) => worker2.cap ?? (HIRE_LOAD + HIRE_LOAD_UP * (lineOf(worker2) ? fight2.lines[lineOf(worker2)!].up : 1)) * (worker2.role === 'picker' ? PICKER_BASKET : 1);

function ledgeSpot(ing: Ing): XZ
{
    return { x: LEDGE[ing].x, z: POT_PAD.z - 0.3 };
}

function planLine(worker2: Worker, ing: Ing): Step[] | null
{
    const ms   = fight2.lines[ing].m;
    const  cap = carryCap(worker2);

    if (!ms.length || (ing === 'mush' && !growOpen()))
    {
        return null;
    }

    return finishOrder();

function finishOrder()
{
if (fight2.pantry[ing] < LEDGE_CAP * SET_OFF)
    {
        const makeOrder = () =>
{
const collectFilter = () =>
        {
            const result = [];

            for (const candidate of ms.map((machine, i) => [i, doneCount(ing, machine)]))
            {
                const [, distance] = candidate;

                if (distance > 0)
                {
                    result.push(candidate);
                }
            }

            return result;
        };

        const order = collectFilter().sort((first, second) => second[1] - first[1]);
        const total = order.reduce((total2, [, distance]) => total2 + distance, 0);
return { order, total };
};
const { order, total } = makeOrder();

        if (total && (total >= Math.min(cap, ing === 'mush' ? 2 : 3) || fight2.pantry[ing] < PER_BATCH))
        {
            const makeSteps = () =>
{
const steps: Step[] = [];
            const addAddPick = () =>
{
let want            = cap;

            const addPick = () =>
{
for (const [i] of order)
            {
                if (want <= 0)
                {
                    break;
                }

                steps.push({ to: machinePad(ing, i, ms.length), act: 'pick', k: ing, i });
                want -= doneCount(ing, ms[i]);
            }

            steps.push({ to: ledgeSpot(ing), act: 'ledge', k: ing });
};
addPick();
};
addAddPick();
return steps;
};
const steps = makeSteps();

            return steps;
        }
    }

    if (ing === 'mush')
    {
        return null;
    }

    // fetch raw ones from the bin, and fill as many machines as one armful covers
    const collectFilter2 = () =>
    {
        const result = [];

        for (const candidate of ms.map((machine, i) => [i, freeCount(ing, machine) - machine.coming]))
        {
            const [, item] = candidate;

            if (item > 0)
            {
                result.push(candidate);
            }
        }

        return result;
    };

    const order = collectFilter2().sort((first, second) => second[1] - first[1]);

    if (!order.length)
    {
        return null;
    }

    const plan: [number, number][] = [];
    let left                       = cap;

    addPlan();

function addPlan()
{
for (const [i, item] of order)
    {
        if (left <= 0)
        {
            break;
        }

        const count = Math.min(left, item);
        plan.push([i, count]);
        ms[i].coming += count;
        left -= count;
    }
}

    const steps: Step[] = [{ to: BIN_PADS[ing], act: 'bin', k: ing, n: cap - left }];

    return finishFill();

function finishFill()
{
for (const [i, count2] of plan)
    {
        steps.push({ to: machinePad(ing, i, ms.length), act: 'fill', k: ing, i, n: count2 });
    }

    steps.push({ to: machinePad(ing, plan[plan.length - 1][0], ms.length), act: 'drop' });

    return steps;
}
}
}

const planBowls = (): Step[] => [{ to: COUNTER_PAD, act: 'take' }, { to: BAR_PAD, act: 'stall' }];

function thinkYou(worker2: Worker): Step[] | null
{
    const opts: [number, () => Step[] | null][] = [];
    const stallLow                              = fight2.stall.length < STALL_LOW_STALL_LENGTH;
    const  rush                                 = !!fight2.rush && !fight2.rush.done;

    addFight22();

function addFight22()
{
if (!fight2.hires.attendant && !fight2.slide && fight2.counter.length && fight2.stall.length < STALL_CAP)
    {
        opts.push([3 + (stallLow ? 4 : 0) + (rush ? 4 : 0) + fight2.counter.length * 0.2, planBowls]);
    }

    if (!fight2.hires.cook && canCook() && !potFull())
    {
        opts.push([3 + (fight2.counter.length < BATCH ? 3 : 0), () => [{ to: POT_PAD, act: 'cook' }]]);
    }

    for (const ing of inPot())
    {
        const chooseThinkYou = () =>
        {
            if (ing === 'rice')
            {
                return 'washer';
            }

            if (ing === 'fish')
            {
                return 'salter';
            }

            return 'picker';
        };

        if (fight2.hires[chooseThinkYou()])
        {
            continue;
        }

        const choosePush = () =>
        {
            if (ing === 'rice')
            {
                return 0.2;
            }

            if (ing === 'fish')
            {
                return 0.1;
            }

            return 0;
        };

        opts.push([2 + (fight2.pantry[ing] < 2 ? 3 : 0) + (choosePush()), () => planLine(worker2, ing)]);
    }
}

    opts.sort((first, second) => second[0] - first[0]);

    for (const [, callback] of opts)
    {
        const point = callback();

        if (point)
        {
            return point;
        }
    }

    return null;
}

function think(worker2: Worker): Step[] | null
{
    // ready ones still in their arms go to the ledge first, when there's room for them
    const carry2 = worker2.carry;

    if (carry2 && carry2.k !== 'bowl' && carry2.ready)
    {
        return fight2.pantry[carry2.k] < LEDGE_CAP ? [{ to: ledgeSpot(carry2.k), act: 'ledge', k: carry2.k }] : null;
    }

    if (worker2.role === 'you')
    {
        return thinkYou(worker2);
    }

    const ing = lineOf(worker2);

    if (ing)
    {
        return planLine(worker2, ing);
    }

    if (worker2.role === 'cook')
    {
        return [{ to: COOK_AT, act: 'cook' }];
    }

    // (the attendant carries bowls till the bowl line's in, then works its motor)
    return !fight2.slide && fight2.counter.length && fight2.stall.length < STALL_CAP ? planBowls() : null;
}

function doAct(worker2: Worker, st: Step): boolean
{
    const ing = st.k!;
    const  ms = st.k ? fight2.lines[ing].m : [];

    switch (st.act)
    {
        case 'pick': {
            const makeMachine2 = () =>
{
const makeMachine = () =>
{
const machine = ms[st.i!];
            const makeHave = () =>
{
const  have   = worker2.carry && worker2.carry.k !== 'bowl' ? worker2.carry.n : 0;
return have;
};
const have = makeHave();
return { machine, have };
};
const { machine, have } = makeMachine();
            const count   = Math.min(carryCap(worker2) - have, doneCount(ing, machine));
return { machine, have, count };
};
const { machine, have, count } = makeMachine2();

            if (count <= 0)
            {
                return true;
            }

            const applyMush = () =>
{
if (ing === 'mush')
            {
                machine.ready -= count;
            }
            else
            {
                let left = count;
                machine.items = machine.items.filter(item => !(item >= 1 && left-- > 0));
            }

            worker2.carry = { k: ing, ready: true, n: have + count };
};
applyMush();

            return true;
        }
        case 'ledge': {
            // (what doesn't fit on the ledge stays in their arms, for when there's room)
            if (!worker2.carry || worker2.carry.k === 'bowl')
            {
                return true;
            }

            const carried = worker2.carry;
const applyPut = () =>
{
const put = Math.min(carried.n, LEDGE_CAP - fight2.pantry[ing]);
            fight2.pantry[ing] += put;
            carried.n -= put;

            if (carried.n <= 0)
            {
                worker2.carry = null;
            }
};
applyPut();

            return true;
        }
        case 'bin':
            worker2.carry = { k: ing, ready: false, n: st.n! };

            return true;
        case 'fill': {
            const machine2 = ms[st.i!];
            machine2.coming = Math.max(0, machine2.coming - st.n!);

            if (!worker2.carry || worker2.carry.k === 'bowl')
            {
                return true;
            }

            const carried = worker2.carry;
const addPut = () =>
{
const put = Math.min(freeCount(ing, machine2), st.n!, carried.n);

            for (let j = 0; j < put; j++)
            {
                machine2.items.push(0);
            }

            carried.n -= put;

            if (carried.n <= 0)
            {
                worker2.carry = null;
            }
};
addPut();

            return true;
        }
        case 'drop':
            worker2.carry = null;

            return true;

        case 'cook':
            worker2.cooking = worker2.role === 'cook' || worker2.stay ? Infinity : 3.5;

            return true;
        case 'take': {
            const count2 = Math.min(worker2.cap ?? ATTENDANT_BOWLS, fight2.counter.length, STALL_CAP - fight2.stall.length);

            if (!count2)
            {
                return false;
            }

            worker2.carry = { k: 'bowl', bowls: fight2.counter.splice(0, count2) };

            return true;
        }
        case 'stall':
            if (worker2.carry?.k === 'bowl')
            {
                const carried = worker2.carry;
const addRoom = () =>
{
const room = STALL_CAP - fight2.stall.length;
                fight2.stall.push(...carried.bowls.slice(0, room));
                fight2.counter.unshift(...carried.bowls.slice(room));

                if (room > 0 && carried.bowls.length)
                {
                    openDoors();
                }
};
addRoom();
            }

            worker2.carry = null;

            return true;
    }
}

const load = (worker2: Worker) =>
{
    const chooseLoad = () =>
    {
        if (!worker2.carry)
        {
            return 0;
        }

        if (worker2.carry.k === 'bowl')
        {
            return worker2.carry.bowls.length;
        }

        return worker2.carry.n;
    };

    return (chooseLoad());
};

function updWorker(worker2: Worker, dt: number)
{
    worker2.moving = false;

    if (worker2.cooking > 0)
    {
        worker2.cooking -= dt;

        if (worker2.role === 'cook' || worker2.stay)
        {
            tendPot(worker2, dt);
        }
        else if (!tendPot(worker2, dt))
        {
            worker2.cooking = 0;
        }

        return;
    }

    if (worker2.dwell > 0)
    {
        worker2.dwell -= dt;

        return;
    }

    return finishAdvanceWorker22();

function finishAdvanceWorker22()
{
if (!worker2.path.length)
    {
        if (worker2.steps.length)
        {
            const step2 = worker2.steps.shift()!;

            if (step2.done)
            {
                // (a job called off still sends back what was promised to the machines)
                const advanceBefore = () =>
{
const before    = load(worker2);
                const  ledge    = ING.reduce((total2, ing) => total2 + fight2.pantry[ing], 0);
                const  machines = fight2.lines.rice.m.concat(fight2.lines.fish.m).reduce((total2, machine) => total2 + machine.items.length, 0);

                if (!doAct(worker2, step2))
                {
                    for (const step3 of worker2.steps)
                    {
                        if (step3.act === 'fill')
                        {
                            fight2.lines[step3.k!].m[step3.i!].coming = Math.max(0, fight2.lines[step3.k!].m[step3.i!].coming - step3.n!);
                        }
                    }

                    worker2.steps = [];
                }

                // (the player picks things up and puts them down one at a time, as cellarHands.ts has them do)
                const moved = worker2.role !== 'you' ? 0 : Math.max(Math.abs(load(worker2) - before), Math.abs(ING.reduce((total2, ing) => total2 + fight2.pantry[ing], 0) - ledge),
                    Math.abs(fight2.lines.rice.m.concat(fight2.lines.fish.m).reduce((total2, machine) => total2 + machine.items.length, 0) - machines));
                worker2.dwell = DWELL + moved * HAND_STEP;
};
advanceBefore();

                return;
            }

            step2.done = true;
            worker2.steps.unshift(step2);
            worker2.path = cellarWay(worker2, step2.to);

            return;
        }

        const advanceWorker2 = () =>
{
const plan = think(worker2);

        if (plan)
        {
            worker2.steps = plan;
            worker2.idle = 0;
        }
        else
        {
            worker2.idle += dt;

            if (worker2.idle > UPD_WORKER_WORKER2_IDLE_THRESHOLD && worker2.role !== 'you')
            {
                worker2.idle = 0;
                const home = homeOf(worker2.role, fight2.slide);

                if (Math.hypot(worker2.x - home.x, worker2.z - home.z) > UPD_WORKER_THRESHOLD)
                {
                    worker2.path = cellarWay(worker2, home);
                }
            }
        }
};
advanceWorker2();

        return;
    }

    advanceWorker22();

function advanceWorker22()
{
const point     = worker2.path[0];
    const  dx       = point.x - worker2.x;
    const  dz       = point.z - worker2.z;
    const  distance = Math.hypot(dx, dz);
    const  value    = (worker2.speed ?? WALK * boost('cellarcrew')) * dt;
    worker2.moving = true;

    if (distance <= value)
    {
        worker2.x = point.x;
        worker2.z = point.z;
        worker2.path.shift();
    }
    else
    {
        worker2.x += dx / distance * value;
        worker2.z += dz / distance * value;
        worker2.h = Math.atan2(dx, dz);
    }
}
}
}

// ---------- the bouts: locals as the free show between boss nights ----------
const rnd   = () => (fight2.seed = (fight2.seed * 16807) % 2147483647) / 2147483647;
const ease  = (factor: number) => factor * factor * (3 - 2 * factor);
const clamp = (value: number, first: number, second: number) => Math.max(first, Math.min(second, value));

function updBout(dt: number)
{
    const bout2  = fight2.bout;
    const  right = fight2.rush;

    // (the doors still shut: no local fight yet, its preparation waiting at its start)
    if (fight2.quiet && !right)
    {
        bout2.t = 0;

        return;
    }

    // (a win's finish holds and slows the ring's clock while its scene plays)
    bout2.t += dt * ringRate();
    updFinish(dt);

    // (a boss called in by the gong waits on this local's result: after the fall it hurries)
    if (fight2.called && bout2.phase === 'pay' && bout2.t > LANDS)
    {
        bout2.t += dt * (HURRY - 1);
    }

    // (a boss's preparation lasts until his bell: updRush)
    advanceBout22();

function advanceBout22()
{
if (bout2.phase === 'prep' && !right && bout2.t >= BOUT.prep)
    {
    // the stall shuts: the hungry go home, and the champion wins the free show
        fight2.queue = [];
        toSeats(true);
    }
    else if (bout2.phase === 'sit' && bout2.t >= BOUT.sit)
    {
        bout2.phase = 'fight';
        bout2.t = 0;
        bout2.noise = rnd() * 6;

        if (real)
        {
            on.bout('fight');
        }
    }
    else if (bout2.phase === 'fight' && !right?.fin)
    {

        const advanceBout2 = () =>
{
const { yours, theirs } = sides();
        const  all              = Math.max(1, yours + theirs);
        const  line             = all * (right ? bossOf(right.boss).share ?? 0.5 : 0.5);
        const lean              = (yours - line) / all * 0.7;
        // (a tight one goes the other way first: the winner's driven back to his own straw, and turns it there at the end)
        const factor  = bout2.t / BOUT.fight;
        const  target = (bout2.win ? 1 : -1) * (bout2.finish === 'tight' ? -0.85 : 1);
        const  wobble = Math.sin(bout2.t * 1.7 + bout2.noise) * 0.4 * (1 - factor);
        bout2.tug = clamp(lean + wobble + (target - lean) * ease(clamp((factor - 0.35) / 0.6, 0, 1)), -1, 1);

        if (bout2.t >= BOUT.fight)
        {
            fightOver();
        }
};
advanceBout2();
    }
    else if (bout2.phase === 'pay' && bout2.t >= payLen())
    {
    // the fans go home, and the next ones come in (or the boss the gong called, his crowd)
        const advanceFight22 = () =>
{
fight2.rush = null;
        fight2.queue = [];
        fight2.bout = freshBout(bout2.n);

        if (fight2.called)
        {
            fight2.called = false;
            callIn();
        }
        else if (real)
        {
            on.bout('prep');
        }
};
advanceFight22();
    }
}
}

function fightOver()
{
    const bout2  = fight2.bout;
    const  right = fight2.rush;
    bout2.phase = 'pay';
    bout2.t = 0;
    bout2.n++;

    if (right)
    {
        bossResult(right);
    }
    // (a local bout over: one fewer for a scandal to last)
    else if (fight2.den.scandal.bouts > 0)
    {
        fight2.den.scandal.bouts--;
    }

    if (real)
    {
        on.bout('pay');
    }
}

export function step(dt: number)
{
    fight2.t += dt;

    if (fight2.bonus.t > 0 && (fight2.bonus.t -= dt) <= 0)
    {
        fight2.bonus = { pct: 0, t: 0 };
    }

    syncMachines();
    updMachines(dt);
    ladle(dt);
    slideBowls(dt);

    for (const worker2 of fight2.crew)
    {
        updWorker(worker2, dt);
    }

    updFans();
    updRush(dt);
    // once a second, note whether the pot sat idle with nowhere to put its bowls
    fight2.fullAcc += dt;

    addFight2();

function addFight2()
{
if (fight2.fullAcc >= 1)
    {
        fight2.fullAcc -= 1;

        if (potFull() && canCook())
        {
            fight2.full.push(fight2.t);
        }
    }

    const old = fight2.t - 60;

    for (const first of [fight2.fed, fight2.cooked, fight2.full])
    {
        while (first.length && first[0] < old)
        {
            first.shift();
        }
    }

    while (fight2.earned.length && fight2.earned[0][0] < old)
    {
        fight2.earned.shift();
    }
}

    updBout(dt);
}

export function fillMachine(ing: Ing, i: number)
{
    const machine = fight2.lines[ing].m[i];

    if (!machine || ing === 'mush' || freeCount(ing, machine) - machine.coming <= 0)
    {
        return false;
    }

    machine.items.push(0);

    return true;
}

export function takeReady(ing: Ing, i: number)
{
    const machine = fight2.lines[ing].m[i];

    if (!machine || doneCount(ing, machine) <= 0)
    {
        return false;
    }

    if (ing === 'mush')
    {
        machine.ready--;
    }
    else
    {
        machine.items.splice(machine.items.findIndex(item => item >= 1), 1);
    }

    return true;
}

export function toLedge(ing: Ing)
{
    if (fight2.pantry[ing] >= LEDGE_CAP)
    {
        return false;
    }

    fight2.pantry[ing]++;

    return true;
}

export function playerAtPot(dt: number)
{
    tendPot(fight2, dt);
}

export const takeBowl = (): boolean | undefined => fight2.counter.shift();

export function toStall(enabled: boolean)
{
    if (fight2.stall.length >= STALL_CAP)
    {
        return false;
    }

    fight2.stall.push(enabled);
    openDoors();

    return true;
}

function openDoors()
{
    if (!fight2.quiet)
    {
        return;
    }

    fight2.quiet = false;

    if (fight2.rush)
    {
        return;
    }

    fight2.bout = freshBout(fight2.bout.n);

    if (real)
    {
        on.bout('prep');
    }
}

export const machineCost = (ing: Ing) => Math.round(MACH_COST[ing] * MACH_STEP ** Math.max(0, fight2.lines[ing].n - 1));

export function addMachine(ing: Ing)
{
    const line2 = fight2.lines[ing];

    if (line2.n >= MAX_MACHINES)
    {
        return;
    }

    line2.n++;
    syncMachines();
}

export function upgradeLine(ing: Ing)
{
    const line2 = fight2.lines[ing];
    line2.up = 1;

    for (const machine of line2.m)
    {
        if (ing !== 'mush')
        {
            machine.items = machine.items.slice(0, MACH[ing][1].cap);
        }
    }
}

export function setTier(time2: number)
{
    fight2.tier = Math.max(fight2.tier, time2);
}

export function buyOut()
{
    fight2.boughtOut = true;
}

export function buySlide()
{
    fight2.slide = true;
}

export function buyFastSlide()
{
    fight2.fast = true;
}

export function buyMama()
{
    fight2.mama = true;
}

export function buyHall()
{
    fight2.hall = true;
}

export function saveFight(): Fight
{
    const fight3 = structuredClone(fight2);

    // (and a fix that held on it holds again next time: the player's paid for it)
    if (fight3.rush?.fix && !fight3.rush.fix.caught)
    {
        fight3.den.eddie = { boss: fight3.rush.boss, cut: fight3.rush.fix.cut, caught: false };
    }

    if (fight3.rush)
    {
        fight3.rush = null;
        fight3.queue = [];
        fight3.bout = freshBout(fight3.bout.n);
    }

    fight3.called = false;

    return fight3;
}

const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function showFrom(value: unknown): ShowRun | null
{
    const partial = value as Partial<ShowRun> | null;

    if (!partial || typeof partial !== 'object' || !isNum(partial.step) || !Array.isArray(partial.got) || !Array.isArray(partial.lines))
    {
        return null;
    }

    const nums = ({ first, count, lo, hi }: { first: unknown; count: number; lo: number; hi: number }) => (Array.isArray(first) ? first.filter(isNum).slice(0, count).map(x => clamp(x, lo, hi)) : []);

    return {
        step:  clamp(Math.floor(partial.step), 0, 4),
        got:   [0, 1, 2, 3].map(j => nums({ first: partial.got![j], count: 16, lo: -1, hi: 60 })),
        lines: nums({ first: partial.lines, count: 3, lo: 0, hi: 1 }),
    };
}

export function fightFrom(raw: unknown): Fight
{
    const second = blank();

    if (!raw || typeof raw !== 'object')
    {
        return second;
    }

    try
    {
        const partial = structuredClone(raw) as Partial<Fight>;
        const num     = (value: unknown, distance = 0) => (isNum(value) ? value : distance);
        const list    = <Item>(value: unknown, ok: (x: unknown) => boolean): Item[] => (Array.isArray(value) ? value.filter(ok) as Item[] : []);

        const collectMap = (): Iterable<readonly [PropertyKey, true]> =>
        {
            const result = [];

            for (const role2 of (Object.keys(HIRES) as Role[]).filter(role2 => partial.hires?.[role2]))
            {
                result.push([role2, true] as const);
            }

            return result;
        };

        const fight3: Fight = {
            ...second,
            t:         Math.max(0, num(partial.t)),
            beaten:    clamp(Math.floor(num(partial.beaten)), 0, BOSSES.length), tier:      clamp(Math.floor(num(partial.tier)), 0, TIERS.length - 1),
            boughtOut: !!partial.boughtOut, practice:  partial.practice === true, sparred:   partial.sparred === true, quiet:     partial.quiet === true,
            hires:     Object.fromEntries(collectMap()),
            pantry:    Object.fromEntries(ING.map(ing => [ing, clamp(Math.floor(num(partial.pantry?.[ing])), 0, LEDGE_CAP)])) as Record<Ing, number>,
            pot:       list<boolean>(partial.pot, x => typeof x === 'boolean').slice(0, POT_CAP),
            counter:   list<boolean>(partial.counter, x => typeof x === 'boolean').slice(0, COUNTER_CAP),
            stall:     list<boolean>(partial.stall, x => typeof x === 'boolean').slice(0, STALL_CAP),
            queue:     list<number>(partial.queue, isNum),
            fed:       list<number>(partial.fed, isNum), cooked:    list<number>(partial.cooked, isNum), full:      list<number>(partial.full, isNum),
            fullAcc:   num(partial.fullAcc), earned:    list<[number, number]>(partial.earned, x => Array.isArray(x) && x.every(isNum)),
            seed:      clamp(Math.floor(num(partial.seed, 3)), 1, 2147483646), cookT:     0,
            bonus:     BONUS_TIERS.some(x => x.pct && x.pct === partial.bonus?.pct) && num(partial.bonus?.t) > 0 ? { pct: partial.bonus!.pct, t: clamp(num(partial.bonus?.t), 0, BONUS_S) } : second.bonus,
            show:      showFrom(partial.show),
            slide:     partial.slide === true, slideAcc:  0, fast:      partial.slide === true && partial.fast === true, // (a game saved before she was bought had her open with the slide)
            mama:      partial.slide === true && (typeof partial.mama === 'boolean' ? partial.mama : true), hall:      partial.hall === true, resto:     Math.max(0, Math.floor(num(partial.resto))),
            piles:     { bar: Math.max(0, num(partial.piles?.bar)), mama: Math.max(0, num(partial.piles?.mama)) },
            den:       {
                // (a game saved before the doorman's door: the way's open already, if the second boss was beaten)
                book:  typeof partial.den?.book === 'boolean' ? partial.den.book : num(partial.beaten) >= 2,
                way:   typeof partial.den?.way === 'boolean' ? partial.den.way : num(partial.beaten) >= 2,
                door:  partial.den?.door === true, monte: { bout: Math.floor(num(partial.den?.monte?.bout, -1)), played: clamp(Math.floor(num(partial.den?.monte?.played)), 0, 99) },
                eddie: num(partial.den?.eddie?.cut) >= 1
                    ? { boss: clamp(Math.floor(num(partial.den?.eddie?.boss, -1)), -1, BOSSES.length - 1), cut: clamp(Math.round(num(partial.den?.eddie?.cut)), 1, 5), caught: partial.den?.eddie?.caught === true }
                    : second.den.eddie,
                scandal: { cut: clamp(Math.round(num(partial.den?.scandal?.cut)), 0, 5), bouts: clamp(Math.floor(num(partial.den?.scandal?.bouts)), 0, 3) },
                loan:    { owed: Math.max(0, num(partial.den?.loan?.owed)), total: Math.max(0, num(partial.den?.loan?.total), num(partial.den?.loan?.owed)) },

                met: partial.den?.met && typeof partial.den.met === 'object'
                    ? { eddie: partial.den.met.eddie === true, harry: partial.den.met.harry === true, tommy: partial.den.met.tommy === true }
                    : {
                        eddie: num(partial.den?.eddie?.cut) >= 1 || num(partial.den?.scandal?.bouts) > 0,
                        harry: num(partial.den?.loan?.owed) > 0,
                        tommy: num(partial.den?.monte?.bout, -1) >= 0,
                    },
            },
        };

        const addBout2 = () =>
{
for (const ing of ING)
        {
            const partial2 = (partial.lines?.[ing] ?? {}) as Partial<Line>;
            fight3.lines[ing] = {
                n:  clamp(Math.floor(num(partial2.n, second.lines[ing].n)), 0, MAX_MACHINES), up: partial2.up ? 1 : 0,
                m:  list<Partial<Machine>>(partial2.m, x => !!x && typeof x === 'object').map(partial3 => ({
                    items: list<number>(partial3.items, isNum).map(point => clamp(point, 0, 1)), coming: 0, ready: Math.max(0, Math.floor(num(partial3.ready))), p: clamp(num(partial3.p), 0, 1),
                })),
            };
        }

        // a bout carries on where it was; a rush cut short by closing the page is called off (no win, no loss)
        if (partial.bout && ['prep', 'sit', 'fight', 'pay'].includes(partial.bout.phase))
        {
            const bout2 = partial.bout;
            fight3.bout = { ...second.bout, phase:  bout2.phase, t:      num(bout2.t), win:    !!bout2.win, tug:    clamp(num(bout2.tug), -1, 1), noise:  num(bout2.noise), n:      num(bout2.n),
                crowd:  Math.floor(num(bout2.crowd, -1)), came:   Math.floor(num(bout2.came)), fed:    Math.floor(num(bout2.fed)), finish: FINISHES.includes(bout2.finish) ? bout2.finish : 'push' };
        }

        // the crew start their jobs over, from where they stand
        for (const role of Object.keys(fight3.hires) as Role[])
        {
            const partial3 = list<Partial<Worker>>(partial.crew, x => !!x && typeof x === 'object').find(x => x.role === role);
            const  at      = worker(role);
            fight3.crew.push(partial3 && isNum(partial3.x) && isNum(partial3.z) ? { ...at, x: partial3.x, z: partial3.z } : at);
        }
};
addBout2();

        return fight3;
    }
    catch
    {
        return second;
    }
}
