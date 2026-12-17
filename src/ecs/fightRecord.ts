// Everything that's remembered about the cellar: its kitchen, its crew and the fight. It's saved as it is here.
import type { Ing } from './cellarPlan';
import type { Role, WorkerRole } from './cellarNumbers';
import type { Spot } from './marketPlan';

// The finish of a won fight: pushed, then slammed.
export interface Fin { t: number; step: 'push' | 'move' | 'slammed'; n: number; pushed: number; holdAt: number; held: number; slam: number }
export interface Machine { items: number[]; coming: number; ready: number; p: number }
export interface Line { n: number; up: 0 | 1; m: Machine[] }
export type Carry = { k: Ing; ready: boolean; n: number } | { k: 'bowl'; bowls: boolean[] };
type Act = 'pick' | 'ledge' | 'bin' | 'fill' | 'drop' | 'cook' | 'take' | 'stall';
export interface Step { to: Spot; act: Act; k?: Ing; i?: number; n?: number; done?: boolean }

export interface Worker {
    role: WorkerRole; x: number; z: number; h: number; moving: boolean;

    speed?: number; cap?: number; stay?: boolean;
    path: Spot[]; steps: Step[]; carry: Carry | null;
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

const line              = (count: number): Line => ({ n: count, up: 0, m: [] });
export const newMachine = (): Machine => ({ items: [], coming: 0, ready: 0, p: 0 });
export const freshBout  = (count: number): Bout => ({ phase: 'prep', t: 0, win: false, tug: 0, noise: 0, n: count, crowd: -1, came: 0, fed: 0, finish: 'push' });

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

export function syncMachines({ lines }: Fight)
{
    for (const { m: machines, n: owned } of Object.values(lines))
    {
        while (machines.length < owned)
        {
            machines.push(newMachine());
        }

        machines.length = owned;
    }
}
