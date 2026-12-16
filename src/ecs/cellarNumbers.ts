// What everything in the cellar costs, holds and takes, and who the bosses are.
import type { Ing } from './cellarPlan';

export type Monster = 'octopus' | 'crab' | 'catfish' | 'shark' | 'puffer';

// Our own drawings, in the part of the font nobody else uses.
export const FACE = {
    octopus: '', crab: '', catfish: '', shark: '', puffer: '', practice: '',
} as const;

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

    kind?: Monster;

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

// Seconds into each winning finisher that he's hit, by who's beaten: the slam is timed to it, and so is the drawing.
export const HITS: Record<Monster | 'partner', { tight: number; grand: number; epic: number }> = {
    octopus: { tight: 1.892, grand: 2.085, epic: 5.505 },
    crab:    { tight: 1.83, grand: 2.73, epic: 5.397 },
    catfish: { tight: 1.733, grand: 1.96, epic: 4.23 },
    shark:   { tight: 2.91, grand: 2.95, epic: 5.433 },
    puffer:  { tight: 2.07, grand: 3.093, epic: 4.117 },
    partner: { tight: 2.688, grand: 2.379, epic: 5.463 },
};
// How much faster a local fight's result plays out after the fall, while a boss called in by the gong waits on it.
export const HURRY           = 1.6;
export const FINISHER_PAY    = 8.5;
export const EPIC_PAY        = 11;
export const SLAM            = { bonus: [0, 0.03, 0.06] };
export const FINISH          = { at: 12, settle: 0.4, push: 3, need: 12, half: 6, back: 1, before: 0.45, slowFor: 0.35, slow: 0.25, holdFor: 1.2, perfect: 0.15, fast: 1.6 };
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

export const machineCost = (ing: Ing, owned: number) => Math.round(MACH_COST[ing] * MACH_STEP ** Math.max(0, owned - 1));
