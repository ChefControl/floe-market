// Fight night (stage 3): the stew kitchen under the dock and the fans who eat from it, as a simulation of plain data.
// Rice and fish come down the dumbwaiter without end; the racks dry rice and the barrels salt fish, a few at a time,
// and (once the first boss is beaten) the grow room's beds grow mushrooms. The pot takes four of each ingredient there
// is and makes a batch of 20 bowls, which go out to the stall in the arena. 💪 is how many fans were fed in this bout's
// preparation.
//
// Every bout goes the same way: the fans come in and buy soup at the stall (preparation), take their seats round the
// ring, watch the fight, and go home. Between boss nights it's a local, the free show: as many fans come as the seats
// and the arena's fix-up bring, the ones who ate sit down to watch (the hungry give up and go home), and the champion
// wins. Ring the gong and the next boss walks in with his crowd instead, a horde that floods the floor in his colour:
// each one who eats a bowl before his bell switches sides, and the fight is a tug of war between his fans and yours,
// which you win, every time, once you've turned as many as his strength (💪: more than half, for the first, more for each stronger one). Nothing in here is left to chance, so the gong can copy the whole cellar and run the
// rush ahead in the copy to say exactly how it would go (forecast). That's why it's
// all plain data: the hires' jobs are lists of steps, never closures. The player isn't in it: what they carry is
// theirs, and they hand things in through the functions at the bottom (cellarHands.ts). Only the forecast puts them in,
// as one more worker doing what a good player would (the mockup's "You"), from where they stand with what they carry.
//
// Money is Fugu Chips 🐡 down here: 1 chip is $1,000 of the same wallet.
import { boost, mods } from './economy';
import { BAR_PAD, BIN_PADS, cellarWay, COOK_AT, COUNTER_PAD, homeOf, type Ing, LEDGE, machinePad, MAX_MACHINES, POT_PAD } from './cellarPlan';
import type { Kind } from './creatures';
import { FACE } from './icons/bosses';
import type { XZ } from './util';

export type { Ing };
export const ING: Ing[] = ['rice', 'fish', 'mush'];
export const ICON: Record<Ing, string> = { rice: '🍚', fish: '🐟', mush: '🍄' };
/** What a stuck line's bubble asks for. */
export const WANT: Record<Ing, string> = { rice: '🌾', fish: '🐟', mush: '🍄' };
export const NAME: Record<Ing, string> = { rice: 'rice', fish: 'fish', mush: 'mushrooms' };

// ---------- the tables (tuned with the stage 3 bot: SIM_STAGE=3 in test/balance.sim.test.ts) ----------
/** Dollars to a chip. */
export const CHIP = 1000;
export interface MachineKind { name: string; cap: number; time: number }
/** Each line's machine, and the big upgrade that swaps them all: how many it holds, and seconds to make them ready. */
export const MACH: Record<Ing, [MachineKind, MachineKind]> = {
  rice: [{ name: 'Drying rack', cap: 6, time: 8 }, { name: 'Steam baskets', cap: 10, time: 5 }],
  fish: [{ name: 'Salt barrel', cap: 6, time: 8 }, { name: 'Smokehouse', cap: 10, time: 5 }],
  // (a bed grows one mushroom at a time, each `time` seconds, up to `cap` ready: no faster, the grow room would be the
  // weakest line the moment it opens)
  mush: [{ name: 'Mushroom bed', cap: 6, time: 1.5 }, { name: 'Glowing shelf', cap: 9, time: 0.75 }],
};
export interface Boss {
  face: string; name: string; crowd: number; bell: number; prize: number;
  /** The sea creature he is (creatures.ts), from his name; none for the sparring partner, who's a wrestler like ours. */
  kind?: Kind;
  /** What beating him opens, as his result card says it: "🔓 New: …". */
  opens: string;
  /** The share of his crowd to turn to beat him (half, if not given): above all the kitchen the boss before him left
   *  could turn, so what beating that boss opened has to be bought first, and under what the kitchen with it all turns
   *  with no cooking show (test/capacity.sim.test.ts, SIM_STEPS=window). */
  share?: number;
  /** What the Undertow's hosts measure you by while he's next (stake.ts), in chips: about a minute of what the stall
   *  takes in his stretch on the tuned run (the stage 3 bot), so it moves only when a boss is beaten. */
  stake: number;
}
/** A rush is won by carrying bowls to the stall, and since the kitchen holds the rush (the pot, the counter, the slide
 *  down to the soup bar and the ledges all full when the gong goes), a boss's crowd is all a kitchen turns in his bell
 *  with everything beating the boss before him opens bought (every machine and line upgrade, the hires, the slide and
 *  its faster belt once they're open, the Cellar crew levels open by then: two a boss beaten) and the cooking show
 *  aced (test/capacity.sim.test.ts, SIM_STEPS=bosses): Hakkaku 100, Yokobashiri 210, Dobu 498 (a 45 s bell), Samehada
 *  571 (45 s too), Fukure 1100 (60 s). His `share` is what beats him: above all the kitchen the boss before him left
 *  turns, so what that boss opened has to be bought (the attendant, the slide, the cook, the faster belt), and under
 *  what it all turns with no show (SIM_STEPS=window). Their prices set the time between bosses (tuned 2026-10-22 with
 *  the stage 3 bot: seven to nine minutes each; re-tuned 2026-10-23 with Mama's opening with the slide and her dining
 *  hall after Fukure, about 39 to the buyout). */
export const BOSSES: Boss[] = [
  { face: FACE.octopus, name: 'Hakkaku', crowd: 100, bell: 30, prize: 100, stake: 20, kind: 'octopus', opens: 'grow room, the attendant' },
  { face: FACE.crab, name: 'Yokobashiri', crowd: 210, bell: 30, prize: 250, stake: 30, share: 0.495, kind: 'crab', opens: 'Back-Alley Ring, bowl slide, steam baskets, a way south' },
  { face: FACE.catfish, name: 'Dobu', crowd: 498, bell: 45, prize: 300, stake: 70, share: 0.8, kind: 'catfish', opens: 'Underground Arena, smokehouse, the cook' },
  { face: FACE.shark, name: 'Samehada', crowd: 571, bell: 45, prize: 800, stake: 300, share: 0.935, kind: 'shark', opens: 'Grand Hall Below, glowing shelves, faster belt' },
  { face: FACE.puffer, name: 'Fukure', crowd: 1100, bell: 60, prize: 1500, stake: 600, share: 0.74, kind: 'puffer', opens: "Mama's dining hall, buy back all his chips" },
];
/** The practice fight before the first boss (once, for a player who's just come down): the champion's own sparring
 *  partner and a small crowd, so the gong's learnt on a fight that's won. His prize hires the two lines' hands, which is
 *  what it takes to beat Hakkaku. It isn't a boss: nothing's counted beaten. */
export const PRACTICE: Boss = { face: FACE.practice, name: 'Sparring partner', crowd: 40, bell: 30, prize: 35, stake: 10, opens: '' };
/** A rush's boss: one of the five, or (-1) the sparring partner. */
export const bossOf = (i: number) => (i < 0 ? PRACTICE : BOSSES[i]);
export const TIERS = [
  { name: 'The Dock Cellar', seats: 24 },
  { name: 'The Back-Alley Ring', seats: 48 },
  { name: 'The Underground Arena', seats: 90 },
  { name: 'The Grand Hall Below', seats: 150 },
];
/** A batch of the pot, the bowls the stall and the counter hold, and how many of each ingredient the ledge holds. */
/** Seconds a boss's crowd takes to walk in from the back door to the stall, before his bell starts. */
export const WALK_IN = 6;
/** A batch: four of each ingredient in the pot makes twenty bowls (five a set, as when it took one of each, before the
 *  machines held four more). The pot holds two batches, ladled out onto the counter a bowl every LADLE seconds (twice
 *  as fast with a cook ladling too); the counter holds two batches too, and the ledge six batches of each. */
export const PER_BATCH = 4, BATCH = 20, POT_CAP = 40, COUNTER_CAP = 40, STALL_CAP = 30, LEDGE_CAP = 24, LADLE = 0.1;
/** The bowl slide (a hearth room upgrade): bowls a second it sends from the counter down to the soup bar by itself. */
export const SLIDE = 12, SLIDE_COST = 150, SLIDE_BEAT = 2;
/** Its faster belt (a hearth room upgrade beating Samehada opens): bowls a second the slide sends once it's bought. By
 *  Fukure the slide's what limits a rush (the stall's 30 and SLIDE a second of his bell), so this is what beats him. */
export const FAST_SLIDE = 18, FAST_COST = 1700, FAST_BEAT = 4;
/** Mama Moray's (resto.ts), the chanko restaurant out front: what the pot can't hold goes to her. A batch cooked with
 *  the pot full and a batch to spare on the ledge of everything goes up the belt to her counter instead, and pays this share of what
 *  its bowls would at the stall (the Family keeps the rest). Never in a boss's rush, or before the doors open. */
export const RESTO_SHARE = 0.12;
/** Mama's dining hall (a hearth room upgrade beating Fukure opens): her share once it's bought, and its price. With
 *  no boss's crowd left to buy what the kitchen makes over what the stall sells, the stretch to the buyout leaned on
 *  the stall alone; this makes the kitchen's spare bowls (and so the grow room's) pay again. */
export const HALL_SHARE = 0.5, HALL_COST = 1000;
/** Mama Moray's itself (a hearth room upgrade beating Yokobashiri opens, once the slide's in: her bowls ride its line),
 *  bought as the takeout kiosk is up top: what it costs, and the bosses it waits for. Till then her place is shut. */
export const MAMA_COST = 200, MAMA_BEAT = 2;
/** The cooking show at the pot (chanko.ts), a bonus game: it takes nothing and cooks nothing, and its stars buy the pot
 *  bigger batches for a while (a cook's too): long enough to see a boss's rush through, Fukure's walk-in and his
 *  60 s bell too. */
export const BONUS_S = 70;
export const BONUS_TIERS = [{ min: 12, pct: 50, name: 'Perfect pot' }, { min: 9, pct: 35, name: 'Hearty' }, { min: 6, pct: 20, name: 'Tasty' }, { min: 0, pct: 0, name: 'Bland' }];
/** Chips a bowl sells for (mushroom bowls pay double), and what Mr. Fugu leaves of it until he's bought out. */
export const PRICE = 0.9, CUT = 0.7;
export type Role = 'washer' | 'salter' | 'picker' | 'cook' | 'attendant';
/** The player, in a forecast. */
export type WorkerRole = Role | 'you';
export const HIRES: Record<Role, { line?: Ing; name: string; cost: number; beat: number }> = {
  washer: { line: 'rice', name: 'Rice washer', cost: 15, beat: 0 },
  salter: { line: 'fish', name: 'Fish salter', cost: 20, beat: 0 },
  picker: { line: 'mush', name: 'Mushroom picker', cost: 100, beat: 1 },
  // (serving's taken off the player's hands before the pot is: the pot's theirs)
  attendant: { name: 'Attendant', cost: 190, beat: 1 },
  cook: { name: 'Cook', cost: 340, beat: 3 },
};
/** The machine upgrades: chips, and bosses to beat first. */
export const UPS: Record<Ing, { cost: number; beat: number }> = { rice: { cost: 350, beat: 2 }, fish: { cost: 400, beat: 3 }, mush: { cost: 4000, beat: 4 } };
/** Another machine: the first extra's chips, each next one 45% more. */
export const MACH_COST: Record<Ing, number> = { rice: 10, fish: 12, mush: 15 }, MACH_STEP = 1.45;
export const TIER_COST = [0, 120, 900, 2500], TIER_BEAT = [0, 2, 3, 4];
export const BUYOUT = 7000;
/** A bout's phases: preparation (the fans buy soup; on a boss night, as long as his bell), taking their seats, the
 *  fight, and the result. */
export const BOUT = { prep: 20, sit: 5, fight: 15, pay: 7 };
/** Seconds into a push-out's result that the loser lands off the mound (finishers/push.ts); a finisher's are its own
 *  (finishers.ts's landsOf). Nothing that says who won is shown before it. */
export const LANDS = 2.3;
/** How much faster a local fight's result plays out after the fall, while a boss called in by the gong waits on it. */
export const HURRY = 1.6;
/** A result's length: a push-out's (a local's, or a plain boss fight's) BOUT.pay; a finisher's (finishers.ts) longer,
 *  for the move and the getting up after it; and the epic, a perfect slam's (FINISH), longer still. */
export const FINISHER_PAY = 8.5, EPIC_PAY = 11;
/** Whether this fight's result is the epic: a win whose push went all the way (FINISH; from before it, a grand win with a
 *  perfect slam). */
export const epic = (bout2: Bout = fight2.bout, right: Rush | null = fight2.rush) => !!right && bout2.finish === 'grand' && (right.fin ? right.fin.pushed === 2 : right.slam === 2);
export const payLen = (bout2: Bout = fight2.bout, right: Rush | null = fight2.rush) => (epic(bout2, right) ? EPIC_PAY : right && bout2.finish !== 'push' ? FINISHER_PAY : BOUT.pay);
/** The slam, a win's showy finish, the player's to earn at the fight's end (FINISH): his prize, that much more, good or
 *  perfect. */
export const SLAM = { bonus: [0, 0.03, 0.06] };
/** The finish, a win's last moment made the player's (any win, whatever the fans gave it; never a loss), as a scene (gong.ts, dohyo.ts). `at` seconds into the
 *  fight, with the boss at his straw, the ring holds and the camera cuts in close: the push. Each press shoves him back,
 *  he pushes back at `back` presses a second, and `need` of them in hand drives him over (`half` is half way), for
 *  `push` seconds at most, from once the scene's bars have closed, `settle` seconds in (a press before then counts,
 *  and he doesn't push back yet): about five a second fills it. Then his own finisher, the champion's grand move against him (the epic, gone wild, for a push
 *  all the way: finishers.ts), and just before he hits the floor it slows to `slow` of its speed for its last `slowFor`
 *  seconds and holds there, him in the air, for `holdFor` seconds of the player's: a flick down (a swipe, or ↓ or S)
 *  slams him into it, perfect within `perfect` of the moment it holds, good any other time from the slow motion on.
 *  Not in time, he falls on his own. Slammed, the move runs on `fast` as quick to the landing. The slam the prize
 *  pays on: perfect for the push all the way and a perfect slam, good for half way and the slam landed. */
export const FINISH = { at: 12, settle: 0.4, push: 3, need: 12, half: 6, back: 1, before: 0.45, slowFor: 0.35, slow: 0.25, holdFor: 1.2, perfect: 0.15, fast: 1.6 };
/** A win's finish: the player's seconds into it, its step, how far he's driven (in presses) and how far it got
 *  (0 short, 1 half way, 2 all the way); in his finisher, the moment it holds at (its clock: -1 till the finisher's
 *  known, dohyo.ts), the player's seconds since it got there (-1 not yet), and how the slam went (-1 to come, 0 he fell
 *  on his own, 1 good, 2 perfect). */
export interface Fin { t: number; step: 'push' | 'move' | 'slammed'; n: number; pushed: number; holdAt: number; held: number; slam: number }
/** How much of a local bout's preparation its fans take to walk in, and seconds each takes from their tunnel to the
 *  stall: nobody's served before they're at it (swarm.ts hurries anyone who'd be late). */
const ARRIVE = 0.6;
export const REACH = 6;
/** What a hire carries at a time (more once their line is upgraded; the picker, a basket four times that), and the
 *  attendant's armful of bowls. A line's hire sets off for the ledge once it's below SET_OFF of full. */
const HIRE_LOAD = 12, HIRE_LOAD_UP = 36, PICKER_BASKET = 4, ATTENDANT_BOWLS = 30, SET_OFF = 0.95;
/** A hire's walking speed before the Cellar crew upgrade, and seconds of each job at a station. */
const WALK = 3.0, DWELL = 0.35;
/** Seconds the player takes over each thing picked up or put down (cellarHands.ts's step). */
const HAND_STEP = 0.07;

// ---------- the state ----------
/** A machine: what's in it (each item's progress, 0 to 1; for a bed, how many are ready and the next one's progress),
 *  and what's on its way to it in a hire's arms. */
export interface Machine { items: number[]; coming: number; ready: number; p: number }
export interface Line { n: number; up: 0 | 1; m: Machine[] }
export type Carry = { k: Ing; ready: boolean; n: number } | { k: 'bowl'; bowls: boolean[] };
type Act = 'pick' | 'ledge' | 'bin' | 'fill' | 'drop' | 'cook' | 'take' | 'stall';
interface Step { to: XZ; act: Act; k?: Ing; i?: number; n?: number; done?: boolean }
export interface Worker {
  role: WorkerRole; x: number; z: number; h: number; moving: boolean;
  /** The player's own walking speed and arms, in a forecast; and whether they're there to stay at the pot. */
  speed?: number; cap?: number; stay?: boolean;
  path: XZ[]; steps: Step[]; carry: Carry | null;
  dwell: number; cooking: number; cookT: number; idle: number;
}
export interface Rush {
  /** Which boss, his crowd, how many are turned; seconds left of his crowd walking in to the stall, and seconds of his
   *  bell since (it starts once they're all there). */
  boss: number; n: number; turned: number; walk: number; t: number; lastTurn: number;
  /** Seconds the pot sat waiting on each ingredient, and the stall stood empty. */
  short: Record<Ing, number>; dryT: number;
  done: boolean; win: boolean;
  /** Slick Eddie's fix on it, if one was paid for (eddie.ts): how big (tenths of his crowd), and whether he was caught
   *  (then the boss brought them all); and how many of his fans it kept home. */
  fix: { cut: number; caught: boolean } | null; kept: number;
  /** The slam, on a win: not tried (-1), missed (0), good (1) or perfect (2). */
  slam: number;
  /** A win's finish, once it's begun (FINISH). */
  fin: Fin | null;
}
export type Phase = 'prep' | 'sit' | 'fight' | 'pay';
/** A bout: its phase and how long it's been in it, who wins (known once the fans sit down), the ring's tug (-1 his,
 *  +1 the champion's), its wobble, how many bouts so far; and a local bout's fans: how many are coming, how many have,
 *  and how many ate (the ones who stay to watch). */
export interface Bout {
  phase: Phase; t: number; win: boolean; tug: number; noise: number; n: number; crowd: number; came: number; fed: number;
  /** How it ends (finishers.ts): a push-out, or by how a boss's vote went, a tight one, a heavy loss, a grand win. */
  finish: Finish;
}
/** How a fight ends: see finishOf. */
export type Finish = 'push' | 'tight' | 'heavy' | 'grand';
export const FINISHES: Finish[] = ['push', 'tight', 'heavy', 'grand'];
export interface Fight {
  t: number;
  beaten: number; tier: number; boughtOut: boolean;
  /** The practice fight's still to come (a player who's just come down: ring.ts; or a game from before it, which hasn't
   *  beaten a boss: owedPractice). */
  practice: boolean;
  /** The practice fight's been won (so it's never owed again). */
  sparred: boolean;
  /** The doors are shut: a player who's just come down, before their first soup's out on the stall (ring.ts). No fans
   *  come, and there's no local fight, until it is (or the gong's rung). */
  quiet: boolean;
  /** The gong's been rung while a local fight was on: the champion finishes it, and the boss walks in once it's over
   *  (not saved: a reload calls it off, and the gong can be rung again). */
  called: boolean;
  lines: Record<Ing, Line>;
  hires: Partial<Record<Role, boolean>>;
  crew: Worker[];
  /** Ingredients on the ledge; bowls in the pot, on the counter and on the stall (true for a mushroom bowl), each its
   *  own: cooked into the pot, ladled out onto the counter (the next one in `potT` seconds), carried to the stall. */
  pantry: Record<Ing, number>;
  pot: boolean[]; potT: number;
  counter: boolean[]; stall: boolean[];
  /** When each fan waiting at the stall walked in; and when fans were fed, batches were cooked, and the pot sat full
   *  (each kept a minute). */
  queue: number[];
  fed: number[]; cooked: number[]; full: number[]; fullAcc: number;
  earned: [number, number][];
  rush: Rush | null;
  bout: Bout;
  /** The locals' bouts' dice, and the player's turn at the pot. */
  seed: number; cookT: number;
  /** The cooking show's bonus: how much bigger the pot's batches are (percent), and for how many more seconds. */
  bonus: { pct: number; t: number };
  /** The bowl slide's bought, and how many bowls it's due to send down (it sends SLIDE a second), and its faster belt
   *  (FAST_SLIDE a second). */
  slide: boolean; slideAcc: number; fast: boolean;
  /** Mama Moray's is bought (open), and her dining hall: she pays HALL_SHARE of a bowl, not RESTO_SHARE. */
  mama: boolean; hall: boolean;
  /** Bowls sent up the belt to Mama Moray's, all told. */
  resto: number;
  /** Chips piled up to be scooped (chipPiles.ts): the fans' in the hearth room, Mama Moray's cut in her hall. */
  piles: Record<Pile, number>;
  /** A cooking show left half way (chanko.ts), to carry on from, never to start over: null when there's none. */
  show: ShowRun | null;
  /** The Undertow (undertow.ts): whether Mr. Fugu's given you his matchbook yet, whether the doorman's let you in through
   *  the out-of-order stall yet (southDoor.ts), whether its back has first opened on the club (the same, now), and
   *  the bout Tommy last played monte in and how many rounds he played in it; Slick Eddie's fix on the next boss, and the
   *  scandal if he's caught; and what's owed to Harry (loan.ts). */
  den: Den;
}
export interface Den {
  book: boolean; way: boolean; door: boolean; monte: { bout: number; played: number };
  /** The fix paid for: on which boss (-1, none), how big (1 to 5 tenths of his crowd kept home), and whether Eddie got
   *  caught. That's rolled as it's paid for (eddie.ts), outside the cellar's sim, and comes out at the gong, on his coin
   *  (gong.ts). */
  eddie: { boss: number; cut: number; caught: boolean };
  /** A fix that got out: tenths of the player's own fans who stay away, and for how many more local bouts. */
  scandal: { cut: number; bouts: number };
  loan: Loan;
  /** Which of the Family have introduced themselves (meet.ts): once each, the first time the player steps up to him. */
  met: { eddie: boolean; harry: boolean; tommy: boolean };
}
/** A cooking show under way: the step it's on (0 to 4: cut, throw, season, stir, all done), what each step's scored so
 *  far (its cuts', throws' and pours' scores, 0 to 1, a cut not yet made -1; the stir's seconds stirred and seconds in
 *  the band), and where the seasonings' lines are (rolled once a show). */
export interface ShowRun { step: number; got: number[][]; lines: number[] }
/** Hammerhead Harry's loan (loan.ts): chips still owed (0: none), and what was owed when it was made. */
export interface Loan { owed: number; total: number }
/** Where chips pile up to be scooped (chipPiles.ts): the hearth room's floor, Mama Moray's hall's. */
export type Pile = 'bar' | 'mama';

const line = (count: number): Line => ({ n: count, up: 0, m: [] });
/** A bout's preparation, from the start (how many fans come is worked out as it starts: -1). */
const freshBout = (count: number): Bout => ({ phase: 'prep', t: 0, win: false, tug: 0, noise: 0, n: count, crowd: -1, came: 0, fed: 0, finish: 'push' });
export function blank(): Fight {
  return {
    t: 0, beaten: 0, tier: 0, boughtOut: false, practice: false, sparred: false, quiet: false, called: false,
    lines: { rice: line(1), fish: line(1), mush: line(0) }, hires: {}, crew: [],
    pantry: { rice: 0, fish: 0, mush: 0 }, pot: [], potT: 0, counter: [], stall: [],
    queue: [], fed: [], cooked: [], full: [], fullAcc: 0, earned: [],
    rush: null, bout: freshBout(0),
    seed: 3, cookT: 0, bonus: { pct: 0, t: 0 }, show: null, slide: false, slideAcc: 0, fast: false, mama: false, hall: false, resto: 0, piles: { bar: 0, mama: 0 },
    den: {
      book: false, way: false, door: false, monte: { bout: -1, played: 0 }, eddie: { boss: -1, cut: 0, caught: false }, scandal: { cut: 0, bouts: 0 },
      loan: { owed: 0, total: 0 }, met: { eddie: false, harry: false, tommy: false },
    },
  };
}
/** The cellar now (a forecast swaps a copy in for a moment). */
let fight2: Fight = blank();
export function currentFight() { return fight2; }
/** False while a forecast runs its copy: nothing it does is real, so nothing's paid or shown. */
let real = true;

/** What the game does when something happens down here (set by the cellar's modules; quiet in a forecast). */
export const on = {
  /** Chips earned, from bowls sold at the stall, a boss's prize, or bowls sent up to Mama Moray's. */
  earn: (_chips: number, _why: 'bowls' | 'prize' | 'resto') => {},
  /** A batch of bowls has come out of the pot. */
  cooked: () => {},
  /** A batch of `bowls` has gone up the belt to Mama Moray's, for `chips`. */
  resto: (_bowls: number, _chips: number) => {},
  /** The gong's been rung (its boss walks in at once, or once the local fight that's on is over). */
  gong: () => {},
  /** A boss's rush has begun or ended. */
  rush: (_r: Rush) => {},
  rushEnd: (_r: Rush) => {},
  /** A bout's moved on to `phase`. */
  bout: (_phase: Phase) => {},
  /** The grow room has been found. */
  grow: () => {},
  /** The Undertow has been found (the second boss beaten). */
  den: () => {},
  /** Something bought at the shop counter has been built (unlocks.ts). */
  built: (_what: Built) => {},
};
/** Something just bought for the cellar: a line's new machine (or, `all`, every one it has: an upgrade swaps them all),
 *  a hire, or the venue's next tier. */
export type Built = { line: Ing; all?: boolean } | { role: Role } | { tier: number } | { slide: true };

/** Starts the cellar over: a fresh one, or a saved one. */
export function resetFight(fight3: Fight = blank()) {
  fight2 = fight3;
  syncMachines();
  fc.clear();
}

// ---------- reading it ----------
export const mach = (ing: Ing) => MACH[ing][fight2.lines[ing].up];
export const growOpen = () => fight2.beaten >= 1;
/** What goes in the pot: four of each ingredient there is. */
export const inPot = () => ING.filter(ing => ing !== 'mush' || growOpen());
export const nextBoss = (): Boss | undefined => (practiceDue() ? PRACTICE : BOSSES[fight2.beaten]);
/** A loaded game (save.ts) that's beaten no boss and never won the practice fight has it to come, a game from before
 *  it too. `won`: it was won before this was kept (the save's tutorial learnt the gong on it). */
export function owedPractice({ won }: { won: boolean }) {
  if (won) fight2.sparred = true;
  if (!fight2.sparred && fight2.beaten === 0) fight2.practice = true;
}
/** The gong calls in the sparring partner next, not a boss. */
export const practiceDue = () => fight2.practice && fight2.beaten === 0;
export const canCook = () => inPot().every(ing => fight2.pantry[ing] >= PER_BATCH);
/** Bowls in the player's batch now: more while the cooking show's bonus lasts. */
export const batchBowls = () => Math.round(BATCH * (1 + (fight2.bonus.t > 0 ? fight2.bonus.pct : 0) / 100));
/** Whether the cooking show can start (or carry on from where it was left): not while its bonus lasts. */
export const canShow = () => fight2.bonus.t <= 0;
/** Cooking shows played to the end since the game started (the tutorial's lesson at the pot is learnt by one). */
export const showsDone = { n: 0 };
/** The cooking show's result: `stars` of 12 buy the pot its bonus (none for a bland pot). Returns the tier. */
export function showResult(stars: number) {
  const tier = BONUS_TIERS.find(x => stars >= x.min)!;
  showsDone.n++;
  fight2.bonus = tier.pct ? { pct: tier.pct, t: BONUS_S } : { pct: 0, t: 0 };
  fight2.show = null;
  return tier;
}
/** No room in the pot for another batch. */
export const potFull = () => fight2.pot.length + batchBowls() > POT_CAP;
/** Bowls ladled out of the pot onto the counter so far (in the real cellar, not a forecast's), for drawing them flying. */
export const poured = { n: 0 };
/** Bowls sold at the stall so far (in the real cellar), for drawing each one hopping to the fan who bought it. */
export const sold = { n: 0 };
/** Batches a minute the kitchen makes: last minute's, allowing for time the pot sat idle with nowhere to put bowls. */
export const kitchenRate = () => fight2.cooked.length / Math.max(0.25, 1 - fight2.full.length / 60);
/** 💪: fans fed in this bout's preparation, a local's or a boss's (the ones who sit on the champion's side). */
export const strength = () => sides().yours;
/** Seats in the venue, and how many fans are in on a normal night: the seats, filled as the arena's fixed up. */
export const seats = () => TIERS[fight2.tier].seats;
export const crowdNow = () => {
  const count = Math.round(seats() * Math.min(1, 0.45 * boost('street'))), scandal2 = fight2.den.scandal;
  // (fewer while the papers have Eddie's fix: eddie.ts)
  return scandal2.bouts > 0 ? Math.round(count * (1 - scandal2.cut / 10)) : count;
};
/** What a bowl sells for (a mushroom bowl, `m`), before and after Mr. Fugu's cut. */
export const listPrice = (enabled: boolean) => PRICE * (enabled ? 2 : 1) * boost('bowls');
export const bowlPrice = (enabled: boolean) => listPrice(enabled) * (fight2.boughtOut ? 1 : CUT);
/** Chips earned in the last minute. */
export const perMinute = () => fight2.earned.reduce((total2, [, value]) => total2 + value, 0);
/** What a line's machines can make in a minute, kept fed. */
export const lineCap = (ing: Ing) => { const machineKind = mach(ing); return fight2.lines[ing].n * machineKind.cap / machineKind.time * 60; };
/** The ingredient the pot is waiting on, if it's waiting (for the bubble over it). */
export const potWaits = (): Ing | null => (canCook() ? null : inPot().find(ing => fight2.pantry[ing] < PER_BATCH) ?? null);

// ---------- machines ----------
const fresh = (): Machine => ({ items: [], coming: 0, ready: 0, p: 0 });
function syncMachines() {
  for (const ing of ING) {
    const line2 = fight2.lines[ing];
    while (line2.m.length < line2.n) line2.m.push(fresh());
    line2.m.length = line2.n;
  }
}
/** How many are ready to take out of a machine, and how many more raw ones it has room for. */
export const doneCount = (ing: Ing, machine: Machine) => (ing === 'mush' ? machine.ready : machine.items.filter(item => item >= 1).length);
export const freeCount = (ing: Ing, machine: Machine) => (ing === 'mush' ? 0 : mach(ing).cap - machine.items.length);
/** How many more raw ones a line (rice or fish) can take: each machine's empty spots, and the ones holding ready
 *  items (they come out as raw ones go in), less what's already on its way. What the dumbwaiter hands the player. */
export function lineRoom(ing: Ing) {
  if (ing === 'mush') return 0;
  const line2 = fight2.lines[ing];
  let count = 0;
  for (let i = 0; i < line2.n; i++) { const machine = line2.m[i]; count += mach(ing).cap - (machine.items.length - doneCount(ing, machine)) - machine.coming; }
  return Math.max(0, count);
}
function updMachines(dt: number) {
  for (const ing of ING) {
    const machineKind = mach(ing);
    for (const machine of fight2.lines[ing].m) {
      if (ing === 'mush') {
        if (machine.ready < machineKind.cap) { machine.p += dt / machineKind.time; if (machine.p >= 1) { machine.p = 0; machine.ready++; } }
      } else for (let i = 0; i < machine.items.length; i++) machine.items[i] = Math.min(1, machine.items[i] + dt / machineKind.time);
    }
  }
}

// ---------- the pot ----------
function cookBatch(bowls: number) {
  for (const ing of inPot()) fight2.pantry[ing] -= PER_BATCH;
  const enabled = growOpen();
  for (let i = 0; i < bowls; i++) fight2.pot.push(enabled);
  fight2.cooked.push(fight2.t);
  if (real) on.cooked();
}
/** Mama Moray's opens once she's bought (MAMA_COST, after the bowl slide: her bowls ride its line), so a player who's
 *  rushed the bosses and left the arena small still has somewhere for what the kitchen makes. Her place is dressed by
 *  Fix up the arena's level (resto.ts), as patched and open from this one: open, it looks this far along at least;
 *  shut, never this far. */
export const RESTO_OPENS = 5;
/** What Mama Moray pays of a bowl's price: more once her dining hall's bought. */
export const restoShare = () => (fight2.hall ? HALL_SHARE : RESTO_SHARE);
/** Whether Mama Moray's is open. */
export const restoOpen = () => fight2.mama;
/** The level of Fix up the arena her place is dressed for: its own, but open from RESTO_OPENS, and shut till then. */
export const restoLevel = () => (restoOpen() ? Math.max(mods.street, RESTO_OPENS) : Math.min(mods.street, RESTO_OPENS - 1));
/** Mama Moray's takes a batch: she's open, the pot's full, and the ledge has a batch to spare of everything that goes
 *  in, over all but a batch of its room (and the doors are open, and no boss is in or called). */
export const restoWants = () => restoOpen() && fight2.slide && !fight2.rush && !fight2.called && !fight2.quiet && potFull() && inPot().every(ing => fight2.pantry[ing] >= LEDGE_CAP - PER_BATCH);
/** Whether the pot can take a batch now: into the pot, or, with the pot full, up the belt to Mama Moray's. */
export const canCookNow = () => canCook() && (!potFull() || restoWants());
/** A batch of `bowls` cooked up the belt to Mama Moray's: the Family's price for them. */
function toResto(bowls: number) {
  for (const ing of inPot()) fight2.pantry[ing] -= PER_BATCH;
  const got = bowlPrice(growOpen()) * restoShare() * bowls;
  fight2.resto += bowls;
  fight2.cooked.push(fight2.t); fight2.earned.push([fight2.t, got]); made += got;
  if (real) { on.cooked(); on.resto(bowls, got); on.earn(got, 'resto'); }
}
/** Cooks a batch every half second while someone's at the pot, if there's four of each and room for the bowls (or
 *  Mama Moray's wants them): a full one, the player's (or the forecast's "You"), or a cook's. */
function tendPot(timer: { cookT: number }, dt: number, bowls = batchBowls()) {
  timer.cookT -= dt;
  if (timer.cookT > 0) return true;
  timer.cookT = 0.5;
  if (canCook() && !potFull()) { cookBatch(bowls); return true; }
  if (canCook() && restoWants()) { toResto(bowls); return true; }
  return false;
}

/** The pot ladles its bowls out onto the counter, one at a time, while the counter has room. */
function ladle(dt: number) {
  fight2.potT -= dt;
  while (fight2.potT <= 0 && fight2.pot.length && fight2.counter.length < COUNTER_CAP) {
    fight2.counter.push(fight2.pot.shift()!);
    fight2.potT += fight2.hires.cook ? LADLE / 2 : LADLE;
    if (real) poured.n++;
  }
  if (fight2.potT < 0) fight2.potT = 0;
}
/** The bowl slide sends bowls down from the counter to the soup bar, SLIDE a second (FAST_SLIDE with its faster belt),
 *  while there's room. */
function slideBowls(dt: number) {
  if (!fight2.slide) return;
  fight2.slideAcc = Math.min(fight2.slideAcc + dt * (fight2.fast ? FAST_SLIDE : SLIDE), 2);
  while (fight2.slideAcc >= 1 && fight2.counter.length && fight2.stall.length < STALL_CAP) { fight2.stall.push(fight2.counter.shift()!); fight2.slideAcc -= 1; openDoors(); if (real) slid.n++; }
  if (!fight2.counter.length || fight2.stall.length >= STALL_CAP) fight2.slideAcc = Math.min(fight2.slideAcc, 1);
}
/** Bowls sent down the slide so far (in the real cellar), for drawing them going down it. */
export const slid = { n: 0 };

// ---------- the fans ----------
function sell(count: number) {
  let got = 0;
  for (let i = 0; i < count && fight2.stall.length; i++) { got += bowlPrice(fight2.stall.shift()!); fight2.fed.push(fight2.t); if (real) sold.n++; }
  fight2.earned.push([fight2.t, got]); made += got;
  if (real && got) on.earn(got, 'bowls');
  return got;
}
/** A local bout's preparation: its fans walk in over the first part of it and queue at the stall, and each one who
 *  gets a bowl, once they're there, stays to watch. (Whoever hasn't eaten when it's over goes home: updBout.) */
function updFans() {
  const bout2 = fight2.bout;
  if (fight2.rush || fight2.quiet || bout2.phase !== 'prep') return;
  if (bout2.crowd < 0) bout2.crowd = crowdNow();
  const due = Math.min(bout2.crowd, Math.floor(bout2.crowd * Math.min(1, bout2.t / (BOUT.prep * ARRIVE)) + 1e-9));
  while (bout2.came < due) { bout2.came++; fight2.queue.push(fight2.t); }
  let count = 0;
  while (count < fight2.queue.length && count < fight2.stall.length && fight2.t - fight2.queue[count] >= REACH - 1e-9) count++;
  if (count) { fight2.queue.splice(0, count); sell(count); bout2.fed += count; }
}
/** Both sides of the bout now: the fans who ate (the champion's), and the rest (a boss's; a local has none). */
export function sides() {
  const right = fight2.rush;
  return right ? { yours: right.turned, theirs: right.n - right.turned } : { yours: fight2.bout.fed, theirs: 0 };
}

// ---------- Slick Eddie's fix ----------
/** For each size of fix (1 to 5 tenths of the boss's crowd kept home): the chance Eddie's caught, and how many local
 *  bouts the scandal then lasts (the player's own fans down by the same share). */
export const FIX = { caught: [0.05, 0.15, 0.3, 0.5, 0.7], scandal: [1, 1, 2, 2, 3] };
/** How many of `boss`'s fans a fix of `cut` tenths keeps home, and what it costs, in chips: his stake (stake.ts) a
 *  tenth, so a fix costs about a minute of the stall's takings a tenth whoever he is. */
export const keptHome = (boss: Boss, cut: number) => Math.round(boss.crowd * cut / 10);
export const fixFee = (boss: Boss, cut: number) => boss.stake * cut;
/** The fix paid for on the next boss, if there is one. */
export const fixOn = () => {
  const eddie2 = fight2.den.eddie;
  return nextBoss() && !practiceDue() && eddie2.boss === fight2.beaten && eddie2.cut > 0 ? eddie2 : null;
};
/** Pays for a fix on the next boss, `cut` tenths of his crowd, Eddie caught or not (rolled by the caller, eddie.ts). */
export function setFix({ cut, caught }: { cut: number; caught: boolean }) {
  if (!nextBoss() || practiceDue() || fight2.rush || fight2.called || fixOn()) return false;
  fight2.den.eddie = { boss: fight2.beaten, cut: clamp(Math.round(cut), 1, 5), caught };
  return true;
}

// ---------- the rush ----------
/** His crowd walks in: all of it, or less the `kept` home by a `fix` that held. */
function startRush(kept = 0, fix: Rush['fix'] = null) {
  // (his crowd comes in, doors shut or not)
  fight2.quiet = false;
  fight2.rush = {
    boss: practiceDue() ? -1 : fight2.beaten, n: nextBoss()!.crowd - kept, turned: 0, walk: WALK_IN, t: 0, lastTurn: 0, short: { rice: 0, fish: 0, mush: 0 },
    dryT: 0, done: false, win: false, fix, kept, slam: -1, fin: null,
  };
  // his crowd takes the floor (a local bout's called off)
  fight2.queue = [];
  fight2.bout = { ...freshBout(fight2.bout.n), crowd: 0 };
  if (real) on.rush(fight2.rush);
}
/** Whether the gong can be rung now: there's a boss to call in, and none's in or on his way. */
export const canRing = () => !!nextBoss() && !fight2.rush && !fight2.called;
/** Rings the gong: the next boss's rush begins. False if there's no boss left, or one's in already. A local fight
 *  that's on is seen out first: the champion finishes it there and then (its result, the fall and the bow, a little
 *  hurried after the fall), and the boss walks in as its fans go home. */
export function ringGong() {
  if (!canRing()) return false;
  if (real) on.gong();
  if (!seeOut()) callIn();
  return true;
}
/** With a local fight on, the boss is called in for after it, and it's finished at once (the champion wins it). True
 *  if there was one. */
function seeOut() {
  const bout2 = fight2.bout;
  if (fight2.quiet || (bout2.phase !== 'fight' && bout2.phase !== 'pay')) return false;
  fight2.called = true;
  if (bout2.phase === 'fight') { bout2.tug = 1; fightOver(); }
  return true;
}
/** The next boss's rush begins. */
function callIn() {
  const boss = nextBoss()!;
  // Eddie's fix comes out now, on his coin (gong.ts): his boys kept the fans home, or the papers got it first (and the
  // player's own fans stay away for a bout or more after this one)
  const entry = fixOn(), fix = entry ? { cut: entry.cut, caught: entry.caught } : null;
  fight2.den.eddie = { boss: -1, cut: 0, caught: false };
  if (fix?.caught) fight2.den.scandal = { cut: fix.cut, bouts: FIX.scandal[fix.cut - 1] };
  startRush(fix && !fix.caught ? keptHome(boss, fix.cut) : 0, fix);
  fc.clear();
}
/** A boss's preparation: his crowd walks in to the stall (the kitchen keeps cooking), and then until his bell (or his
 *  whole crowd's turned), each bowl at the stall turns one of his fans. */
function updRush(dt: number) {
  const right = fight2.rush;
  if (!right || right.done) return;
  if (right.walk > 0) { right.walk = Math.max(0, right.walk - dt); return; }
  right.t += dt;
  const count = Math.min(fight2.stall.length, right.n - right.turned);
  if (count) { sell(count); right.turned += count; right.lastTurn = right.t; }
  if (!fight2.stall.length) {
    right.dryT += dt;
    if (!canCook()) for (const ing of inPot()) if (fight2.pantry[ing] < PER_BATCH) right.short[ing] += dt;
  }
  if (right.turned >= right.n || right.t >= bossOf(right.boss).bell) {
    // the stall shuts and his crowd sits down: as many turned as his strength (💪), and the champion wins
    right.done = true; right.win = right.turned >= toBeat(bossOf(right.boss), right.n);
    toSeats(right.win, finishOf(right));
  }
}
/** The fans take their seats: the bout's result is settled now (whichever side is bigger), and shown in the fight,
 *  and how it ends. */
function toSeats(win: boolean, finish: Finish = 'push') {
  const bout2 = fight2.bout;
  bout2.phase = 'sit'; bout2.t = 0; bout2.win = win; bout2.tug = 0; bout2.finish = finish;
  if (real) on.bout('sit');
}
/** The result of a boss's bout, once the fight's over. */
function bossResult(right: Rush) {
  if (!real) return;
  if (right.win && right.boss < 0) {
    // practice: his prize, and the first boss is next
    fight2.practice = false;
    fight2.sparred = true;
    on.earn(PRACTICE.prize * (1 + SLAM.bonus[Math.max(0, right.slam)]), 'prize');
  } else if (right.win) {
    const boss = BOSSES[right.boss];
    fight2.beaten++;
    on.earn(boss.prize * (1 + SLAM.bonus[Math.max(0, right.slam)]), 'prize');
    if (fight2.beaten === 1) revealGrowRoom();
    if (fight2.beaten === 2) on.den();
  }
  on.rushEnd(right);
}
/** How close a vote is tight: within this share of the fans needed, either way. */
export const TIGHT = 0.1;
/** How a boss's fight ends (finishers.ts), from how his vote went. A win, by where it lands between his strength (💪,
 *  the fans that beat him) and his whole crowd, in thirds: a tight one (a reversal at the straw), a push-out, or a
 *  grand win (the champion's big finisher); any win's push (FINISH) can make it bigger. A loss: a heavy one (under
 *  half his 💪: the boss's big one), a tight one (within TIGHT of it), or a push-out. */
export function finishOf(right: Rush): Finish {
  const need = toBeat(bossOf(right.boss), right.n);
  if (right.win) return grand(right) ? 'grand' : right.turned >= need + Math.ceil((right.n - need + 1) / 3) ? 'push' : 'tight';
  if (right.turned * 2 < need) return 'heavy';
  if (need - right.turned <= Math.round(need * TIGHT)) return 'tight';
  return 'push';
}
/** A grand win: in the top third of the room between his 💪 and his whole crowd. */
export const grand = (right: Rush) => { const need = toBeat(bossOf(right.boss), right.n); return right.win && right.turned >= right.n - Math.floor((right.n - need + 1) / 3); };
// ---------- the finish ----------
/** A win's finish, while its scene is on: the push in the fight, then his finisher till he's down. */
export function finish() {
  const right = fight2.rush, bout2 = fight2.bout;
  if (!right?.fin) return null;
  if (bout2.phase === 'fight') return right.fin;
  return bout2.phase === 'pay' && (right.fin.step !== 'slammed' || bout2.t < right.fin.holdAt + FINISH.before + 0.6) ? right.fin : null;
}
/** The player shoves (a press: a tap, Space, a click): how far he's driven now, or null if it isn't on. */
export function push() {
  const fin2 = finish();
  if (!fin2 || fin2.step !== 'push') return null;
  fin2.n = Math.min(FINISH.need, fin2.n + 1);
  if (fin2.n >= FINISH.need) toMove(fin2);
  return fin2.n;
}
/** The slow motion of his finisher's last moment is on (or it's holding there): the slam's to try. */
export const slamOn = (fin2 = finish()) => !!fin2 && fin2.step === 'move' && fight2.bout.phase === 'pay' && fin2.holdAt >= 0 && fight2.bout.t >= fin2.holdAt - FINISH.slowFor;
/** The slam's come down: his big impact, after a flick down (its boom and its word go off then). */
export const slamLanded = (fin2 = finish()) => !!fin2 && fin2.step === 'slammed' && fin2.slam > 0 && fight2.bout.t >= fin2.holdAt + FINISH.before;
/** The player flicks down to slam him: how it went, or null if it isn't on. */
export function slamDown() {
  const fin2 = finish();
  if (!fin2 || !slamOn(fin2)) return null;
  // (seconds of the player's from the moment it holds: before it, by the slow motion still to run)
  const distance = fin2.held >= 0 ? fin2.held : (fin2.holdAt - fight2.bout.t) / FINISH.slow;
  slamWith(fin2, distance <= FINISH.perfect ? 2 : 1);
  return fin2.slam;
}
/** Seconds into a fight's result of the loser's big impact, where the slam lands (finishers.ts fills it in: its moves
 *  are drawn things this module has no need of). */
export const finishers = { hitsOf: (_R: Rush, _f: Finish) => LANDS };
/** The push is over (all the way, or out of time): the fight's over, and a finisher plays, holding for the slam just
 *  before he lands. The push picks it: all the way, the epic; half way, the champion's grand move; short of that, the
 *  one the fans gave (a push-out, or the reversal of a tight one). */
function toMove(fin2: Fin) {
  fin2.step = 'move';
  fin2.pushed = fin2.n >= FINISH.need ? 2 : fin2.n >= FINISH.half ? 1 : 0;
  if (fin2.pushed > 0) fight2.bout.finish = 'grand';
  fight2.bout.t = BOUT.fight; fightOver();
  fin2.holdAt = Math.max(FINISH.slowFor + 0.3, finishers.hitsOf(fight2.rush!, fight2.bout.finish) - FINISH.before);
}
/** The slam goes `q`: the slam the prize pays on, and its bonus on top of the prize (paid as he won). */
function slamWith(fin2: Fin, other: number) {
  fin2.step = 'slammed'; fin2.slam = other;
  const right = fight2.rush!;
  right.slam = fin2.pushed === 2 && other === 2 ? 2 : fin2.pushed >= 1 && other >= 1 ? 1 : 0;
  if (real && right.slam > 0) on.earn(bossOf(right.boss).prize * SLAM.bonus[right.slam], 'prize');
}
/** How fast the ring's clock runs now: held through the push, slowed into his finisher's last moment and held there
 *  till the slam, quick from the slam to the landing. */
export function ringRate() {
  const fin2 = fight2.rush?.fin, bout2 = fight2.bout;
  if (!fin2) return 1;
  if (bout2.phase === 'fight') return 0;
  if (bout2.phase !== 'pay' || fin2.holdAt < 0) return 1;
  if (fin2.step === 'move') return bout2.t >= fin2.holdAt ? 0 : bout2.t >= fin2.holdAt - FINISH.slowFor ? FINISH.slow : 1;
  return fin2.step === 'slammed' && bout2.t < fin2.holdAt + FINISH.before ? FINISH.fast : 1;
}
/** The finish through its scene, in the player's own time (`dt`): he pushes back, the push runs out, and in his
 *  finisher it holds for the slam till he falls on his own. */
function updFinish(dt: number) {
  const right = fight2.rush, bout2 = fight2.bout;
  if (!right) return;
  if (bout2.phase === 'fight' && !right.fin && right.win && bout2.t >= FINISH.at) right.fin = { t: 0, step: 'push', n: 0, pushed: 0, holdAt: -1, held: -1, slam: -1 };
  const fin2 = right.fin;
  if (!fin2) return;
  fin2.t += dt;
  if (fin2.step === 'push' && bout2.phase === 'fight' && fin2.t > FINISH.settle) {
    fin2.n = Math.max(0, fin2.n - FINISH.back * Math.min(dt, fin2.t - FINISH.settle));
    if (fin2.t >= FINISH.settle + FINISH.push) toMove(fin2);
  } else if (fin2.step === 'move' && bout2.phase === 'pay' && fin2.holdAt >= 0 && bout2.t >= fin2.holdAt) {
    fin2.held = Math.max(0, fin2.held) + dt;
    if (fin2.held > FINISH.holdFor) slamWith(fin2, 0);
  }
}
/** The worst-jammed ingredient of a rush, if one held the pot up. */
export const worstShort = (right: Rush) => ING.filter(ing => right.short[ing] > 0.5).sort((ing, second) => right.short[second] - right.short[ing])[0] ?? null;
/** His strength (💪): how many of `boss`'s fans have to be turned to beat him, more than his share of them (half, for
 *  the first) (`n` of them, if a fix kept some home). */
export const toBeat = (boss: Boss, crowd2 = boss.crowd) => Math.min(crowd2, Math.floor(crowd2 * (boss.share ?? 0.5)) + 1);
/** Batches a minute a kitchen needs, with a full stall, to turn enough of `boss`'s crowd before the bell. */
export const needRate = (boss: Boss, crowd2 = boss.crowd) => Math.ceil(Math.max(0, toBeat(boss, crowd2) - STALL_CAP) * 60 / boss.bell / BATCH);

/** Hakkaku's prize: the grow room, opened as the other lines start, one bed (its first crop ready to pick) and enough
 *  mushrooms on the ledge for a batch, so the pot doesn't stop the moment it wants them. Its picker and more beds are
 *  bought on its square, as the prep hall's are. */
function revealGrowRoom() {
  fight2.lines.mush.n = Math.max(fight2.lines.mush.n, 1);
  syncMachines();
  for (const machine of fight2.lines.mush.m) machine.ready = mach('mush').cap;
  fight2.pantry.mush = Math.max(fight2.pantry.mush, PER_BATCH);
  on.grow();
}

// ---------- the forecast ----------
export interface Forecast { boss: Boss; turned: number; worst: Ing | null; at: number }
/** The player as the forecast sees them: where they are, how fast they walk, how much they carry, and what's in their
 *  arms (what's most of it). */
export interface You { x: number; z: number; speed: number; cap: number; carry: Carry | null }
/** Where the player is now, for the forecast (the game sets it; without it, the forecast is the crew alone). */
export const you = { now: (): You | null => null };
/** The forecasts made lately, by how many of his fans are kept home (none, or a fix's) and the cooking show's bonus
 *  assumed. */
const fc = new Map<string, { t: number; i: number; v: Forecast }>();
/**
 * What would happen if the gong were rung now: the whole cellar is copied, and the rush run ahead in the copy, to the
 * bell, with the player in it doing what a good player would: cooking until there's a cook, carrying bowls until
 * there's an attendant, and running the lines that have no hire. Exact, because nothing in the cellar is left to
 * chance. Kept for half a second of game time. `bonus`: as if the cooking show (chanko.ts) had just bought the pot a
 * bonus of that many percent (a BONUS_TIERS pct: 20, 35, 50), for its BONUS_S seconds from the gong.
 */
export function forecast(kept = 0, { bonus = 0, need }: { bonus?: number; need?: number } = {}): Forecast | null {
  const boss = nextBoss();
  if (!boss || fight2.rush || fight2.called) return null;
  const key = `${kept}|${bonus}|${need ?? ''}`, was0 = fc.get(key);
  if (was0 && was0.i === fight2.beaten && was0.v.boss === boss && fight2.t - was0.t < 0.5 && fight2.t >= was0.t) return was0.v;
  // (and once the crew has every job, twice: the player at whatever needs them, and the player gone to the pot and
  // staying there, as for the cooking show; the kitchen goes a little differently each way, and the gong promises the
  // worse; asked whether it turns `need`, it doesn't go again once the first is short of it)
  const me = you.now();
  const runs = [rehearse({ boss, kept, bonus, me, atPot: false })];
  if (me && handsFree() && !(need !== undefined && runs[0].turned < need)) runs.push(rehearse({ boss, kept, bonus, me, atPot: true }));
  const forecast2 = runs.reduce((first, second) => (second.turned < first.turned ? second : first));
  fc.set(key, { t: fight2.t, i: fight2.beaten, v: forecast2 });
  return forecast2;
}
/** Chips the stall's bowls and Mama Moray's have made, in this cellar or a copy of it (idleRate). */
let made = 0;
/** Seconds of the cellar run ahead to say what it makes on its own. */
const IDLE_S = 300;
/**
 * Chips a second the cellar makes on its own, with nobody else in it: its hands, its fans, its local fights and Mama
 * Moray's, run ahead in a copy for IDLE_S seconds from now, as the forecast runs a rush (exact: nothing down here is
 * left to chance). While the player's upstairs, the cellar holds still and pays this instead (ring.ts). None while a
 * boss is in or called: then the cellar runs as it is.
 */
export function idleRate() {
  if (fight2.rush || fight2.called) return 0;
  const was = fight2, made0 = made;
  fight2 = structuredClone(was);
  real = false;
  try {
    for (let time2 = 0; time2 < IDLE_S; time2 += 0.05) step(0.05);
    return (made - made0) / IDLE_S;
  } finally {
    fight2 = was;
    real = true;
    made = made0;
  }
}
/** Whether the crew does everything without the player: both lines hired, the mushrooms too once they grow, and the
 *  bowls carried out (or slid) to the soup square. */
const handsFree = () => !!(fight2.hires.washer && fight2.hires.salter && (!!fight2.hires.attendant || fight2.slide) && (!growOpen() || fight2.hires.picker));
/** One go at the rush in a copy of the cellar: `me`, the player (or nobody), working where they're needed, or (`atPot`)
 *  gone to the pot to stay. */
function rehearse({ boss, kept, bonus, me, atPot }: { boss: Boss; kept: number; bonus: number; me: You | null; atPot: boolean }): Forecast {
  const was = fight2;
  fight2 = structuredClone(was);
  real = false;
  try {
    if (bonus) fight2.bonus = { pct: bonus, t: BONUS_S };
    if (me) {
      // (a little slower than they walk: nobody plays a rush perfectly, and "Ready" has to be a promise the gong keeps)
      const worker2: Worker = { ...worker('washer'), role: 'you', x: me.x, z: me.z, speed: me.speed, cap: me.cap, carry: me.carry ? structuredClone(me.carry) : null, stay: atPot };
      // first, whatever's in their arms where it goes
      const carry2 = worker2.carry;
      if (carry2?.k === 'bowl') worker2.steps = [{ to: BAR_PAD, act: 'stall' }];
      else if (carry2?.ready) worker2.steps = [{ to: ledgeSpot(carry2.k), act: 'ledge', k: carry2.k }];
      else worker2.carry = null;
      if (atPot) worker2.steps.push({ to: POT_PAD, act: 'cook' });
      fight2.crew.push(worker2);
    }
    // (rung during a local fight, he walks in once it's over, the kitchen working on meanwhile: ringGong; with no
    // fix of Eddie's in the copy, `kept` says how many stay home)
    if (seeOut()) {
      fight2.den.eddie = { boss: -1, cut: 0, caught: false };
      for (let index = 0; index < 400 && fight2.called; index++) step(0.05);
      fight2.rush!.n -= kept; fight2.rush!.kept = kept;
    } else startRush(kept);
    for (let index2 = 0; index2 < 4000 && !fight2.rush!.done; index2++) step(0.05);
    const right = fight2.rush!;
    return { boss, turned: right.turned, worst: worstShort(right), at: right.t };
  } finally {
    fight2 = was;
    real = true;
  }
}

// ---------- the crew ----------
/** Takes someone on: they start at their station. */
export function hire(role: Role) {
  if (fight2.hires[role]) return;
  fight2.hires[role] = true;
  fight2.crew.push(worker(role));
}
function worker(role: WorkerRole): Worker {
  const at = role === 'you' ? { x: 0, z: 0 } : homeOf(role, fight2.slide);
  return { role, x: at.x, z: at.z, h: 0, moving: false, path: [], steps: [], carry: null, dwell: 0, cooking: 0, cookT: 0, idle: 0 };
}
const lineOf = (worker2: Worker) => (worker2.role === 'you' ? undefined : HIRES[worker2.role].line);
/** How much a hire carries at a time (the player, their arms' worth). */
export const carryCap = (worker2: Worker) => worker2.cap ?? (HIRE_LOAD + HIRE_LOAD_UP * (lineOf(worker2) ? fight2.lines[lineOf(worker2)!].up : 1)) * (worker2.role === 'picker' ? PICKER_BASKET : 1);
function ledgeSpot(ing: Ing): XZ { return { x: LEDGE[ing].x, z: POT_PAD.z - 0.3 }; }

/** A line's hire's next job: ready ones to the ledge, or raw ones from the bins into the machines. */
function planLine(worker2: Worker, ing: Ing): Step[] | null {
  const ms = fight2.lines[ing].m, cap = carryCap(worker2);
  if (!ms.length || (ing === 'mush' && !growOpen())) return null;
  // take ready ones to the ledge, from as many machines as one armful takes: set off as soon as it's short of full, so
  // the pot never waits on the walk (and a full ledge sends Mama Moray's what the pot can't hold)
  if (fight2.pantry[ing] < LEDGE_CAP * SET_OFF) {
    const order = ms.map((machine, i) => [i, doneCount(ing, machine)]).filter(([, distance]) => distance > 0).sort((first, second) => second[1] - first[1]);
    const total = order.reduce((total2, [, distance]) => total2 + distance, 0);
    if (total && (total >= Math.min(cap, ing === 'mush' ? 2 : 3) || fight2.pantry[ing] < PER_BATCH)) {
      const steps: Step[] = [];
      let want = cap;
      for (const [i] of order) {
        if (want <= 0) break;
        steps.push({ to: machinePad(ing, i, ms.length), act: 'pick', k: ing, i });
        want -= doneCount(ing, ms[i]);
      }
      steps.push({ to: ledgeSpot(ing), act: 'ledge', k: ing });
      return steps;
    }
  }
  if (ing === 'mush') return null;
  // fetch raw ones from the bin, and fill as many machines as one armful covers
  const order = ms.map((machine, i) => [i, freeCount(ing, machine) - machine.coming]).filter(([, item]) => item > 0).sort((first, second) => second[1] - first[1]);
  if (!order.length) return null;
  const plan: [number, number][] = [];
  let left = cap;
  for (const [i, item] of order) {
    if (left <= 0) break;
    const count = Math.min(left, item);
    plan.push([i, count]); ms[i].coming += count; left -= count;
  }
  const steps: Step[] = [{ to: BIN_PADS[ing as 'rice' | 'fish'], act: 'bin', k: ing, n: cap - left }];
  for (const [i, count2] of plan) steps.push({ to: machinePad(ing, i, ms.length), act: 'fill', k: ing, i, n: count2 });
  steps.push({ to: machinePad(ing, plan[plan.length - 1][0], ms.length), act: 'drop' });
  return steps;
}
const planBowls = (): Step[] => [{ to: COUNTER_PAD, act: 'take' }, { to: BAR_PAD, act: 'stall' }];
/** The player's next job, in a forecast: whatever's most pressing that nothing and nobody else does (the mockup's
 *  "You"): carrying bowls till the attendant's hired or the slide's bought, cooking till there's a cook, and running the
 *  lines that have no hire. Only what's theirs alone, so the gong's forecast is the least they'll do, and anything more
 *  (cooking beside the cook, carrying beside the slide) only turns more. */
function thinkYou(worker2: Worker): Step[] | null {
  const opts: [number, () => Step[] | null][] = [];
  const stallLow = fight2.stall.length < 6, rush = !!fight2.rush && !fight2.rush.done;
  if (!fight2.hires.attendant && !fight2.slide && fight2.counter.length && fight2.stall.length < STALL_CAP) opts.push([3 + (stallLow ? 4 : 0) + (rush ? 4 : 0) + fight2.counter.length * 0.2, planBowls]);
  if (!fight2.hires.cook && canCook() && !potFull()) opts.push([3 + (fight2.counter.length < BATCH ? 3 : 0), () => [{ to: POT_PAD, act: 'cook' }]]);
  for (const ing of inPot()) {
    if (fight2.hires[ing === 'rice' ? 'washer' : ing === 'fish' ? 'salter' : 'picker']) continue;
    opts.push([2 + (fight2.pantry[ing] < 2 ? 3 : 0) + (ing === 'rice' ? 0.2 : ing === 'fish' ? 0.1 : 0), () => planLine(worker2, ing)]);
  }
  opts.sort((first, second) => second[0] - first[0]);
  for (const [, callback] of opts) { const point = callback(); if (point) return point; }
  return null;
}
function think(worker2: Worker): Step[] | null {
  // ready ones still in their arms go to the ledge first, when there's room for them
  const carry2 = worker2.carry;
  if (carry2 && carry2.k !== 'bowl' && carry2.ready) return fight2.pantry[carry2.k] < LEDGE_CAP ? [{ to: ledgeSpot(carry2.k), act: 'ledge', k: carry2.k }] : null;
  if (worker2.role === 'you') return thinkYou(worker2);
  const ing = lineOf(worker2);
  if (ing) return planLine(worker2, ing);
  if (worker2.role === 'cook') return [{ to: COOK_AT, act: 'cook' }];
  // (the attendant carries bowls till the bowl line's in, then works its motor)
  return !fight2.slide && fight2.counter.length && fight2.stall.length < STALL_CAP ? planBowls() : null;
}
/** Does a step's job; false means the rest of the job's off (nothing there to take). */
function doAct(worker2: Worker, st: Step): boolean {
  const ing = st.k!, ms = st.k ? fight2.lines[ing].m : [];
  switch (st.act) {
    case 'pick': {
      const machine = ms[st.i!], have = worker2.carry && worker2.carry.k !== 'bowl' ? worker2.carry.n : 0;
      const count = Math.min(carryCap(worker2) - have, doneCount(ing, machine));
      if (count <= 0) return true;
      if (ing === 'mush') machine.ready -= count;
      else { let left = count; machine.items = machine.items.filter(item => !(item >= 1 && left-- > 0)); }
      worker2.carry = { k: ing, ready: true, n: have + count };
      return true;
    }
    case 'ledge': {
      // (what doesn't fit on the ledge stays in their arms, for when there's room)
      if (!worker2.carry || worker2.carry.k === 'bowl') return true;
      const put = Math.min(worker2.carry.n, LEDGE_CAP - fight2.pantry[ing]);
      fight2.pantry[ing] += put; worker2.carry.n -= put;
      if (worker2.carry.n <= 0) worker2.carry = null;
      return true;
    }
    case 'bin': worker2.carry = { k: ing, ready: false, n: st.n! }; return true;
    case 'fill': {
      const machine2 = ms[st.i!];
      machine2.coming = Math.max(0, machine2.coming - st.n!);
      if (!worker2.carry || worker2.carry.k === 'bowl') return true;
      const put = Math.min(freeCount(ing, machine2), st.n!, worker2.carry.n);
      for (let j = 0; j < put; j++) machine2.items.push(0);
      worker2.carry.n -= put;
      if (worker2.carry.n <= 0) worker2.carry = null;
      return true;
    }
    case 'drop': worker2.carry = null; return true;
    // (the cook stays at the pot; the player cooks a few batches, then sees what else needs doing, unless they're there
    // to stay)
    case 'cook': worker2.cooking = worker2.role === 'cook' || worker2.stay ? Infinity : 3.5; return true;
    case 'take': {
      const count2 = Math.min(worker2.cap ?? ATTENDANT_BOWLS, fight2.counter.length, STALL_CAP - fight2.stall.length);
      if (!count2) return false;
      worker2.carry = { k: 'bowl', bowls: fight2.counter.splice(0, count2) };
      return true;
    }
    case 'stall':
      if (worker2.carry?.k === 'bowl') {
        const room = STALL_CAP - fight2.stall.length;
        fight2.stall.push(...worker2.carry.bowls.slice(0, room)); fight2.counter.unshift(...worker2.carry.bowls.slice(room));
        if (room > 0 && worker2.carry.bowls.length) openDoors();
      }
      worker2.carry = null;
      return true;
  }
}
/** How much a worker's carrying. */
const load = (worker2: Worker) => (!worker2.carry ? 0 : worker2.carry.k === 'bowl' ? worker2.carry.bowls.length : worker2.carry.n);
/** A hire's moment: cooking, busy at a station, walking to the next one, or thinking what to do. */
function updWorker(worker2: Worker, dt: number) {
  worker2.moving = false;
  if (worker2.cooking > 0) {
    worker2.cooking -= dt;
    if (worker2.role === 'cook' || worker2.stay) tendPot(worker2, dt);
    else if (!tendPot(worker2, dt)) worker2.cooking = 0;
    return;
  }
  if (worker2.dwell > 0) { worker2.dwell -= dt; return; }
  if (!worker2.path.length) {
    if (worker2.steps.length) {
      const step2 = worker2.steps.shift()!;
      if (step2.done) {
        // (a job called off still sends back what was promised to the machines)
        const before = load(worker2), ledge = ING.reduce((total2, ing) => total2 + fight2.pantry[ing], 0), machines = fight2.lines.rice.m.concat(fight2.lines.fish.m).reduce((total2, machine) => total2 + machine.items.length, 0);
        if (!doAct(worker2, step2)) { for (const step3 of worker2.steps) if (step3.act === 'fill') fight2.lines[step3.k!].m[step3.i!].coming = Math.max(0, fight2.lines[step3.k!].m[step3.i!].coming - step3.n!); worker2.steps = []; }
        // (the player picks things up and puts them down one at a time, as cellarHands.ts has them do)
        const moved = worker2.role !== 'you' ? 0 : Math.max(Math.abs(load(worker2) - before), Math.abs(ING.reduce((total2, ing) => total2 + fight2.pantry[ing], 0) - ledge),
          Math.abs(fight2.lines.rice.m.concat(fight2.lines.fish.m).reduce((total2, machine) => total2 + machine.items.length, 0) - machines));
        worker2.dwell = DWELL + moved * HAND_STEP;
        return;
      }
      step2.done = true; worker2.steps.unshift(step2); worker2.path = cellarWay(worker2, step2.to);
      return;
    }
    const plan = think(worker2);
    if (plan) { worker2.steps = plan; worker2.idle = 0; }
    else {
      worker2.idle += dt;
      if (worker2.idle > 2.5 && worker2.role !== 'you') { worker2.idle = 0; const home = homeOf(worker2.role, fight2.slide); if (Math.hypot(worker2.x - home.x, worker2.z - home.z) > 0.3) worker2.path = cellarWay(worker2, home); }
    }
    return;
  }
  const point = worker2.path[0], dx = point.x - worker2.x, dz = point.z - worker2.z, distance = Math.hypot(dx, dz), value = (worker2.speed ?? WALK * boost('cellarcrew')) * dt;
  worker2.moving = true;
  if (distance <= value) { worker2.x = point.x; worker2.z = point.z; worker2.path.shift(); }
  else { worker2.x += dx / distance * value; worker2.z += dz / distance * value; worker2.h = Math.atan2(dx, dz); }
}

// ---------- the bouts: locals as the free show between boss nights ----------
const rnd = () => (fight2.seed = (fight2.seed * 16807) % 2147483647) / 2147483647;
const ease = (factor: number) => factor * factor * (3 - 2 * factor);
const clamp = (value: number, first: number, second: number) => Math.max(first, Math.min(second, value));
function updBout(dt: number) {
  const bout2 = fight2.bout, right = fight2.rush;
  // (the doors still shut: no local fight yet, its preparation waiting at its start)
  if (fight2.quiet && !right) { bout2.t = 0; return; }
  // (a win's finish holds and slows the ring's clock while its scene plays)
  bout2.t += dt * ringRate();
  updFinish(dt);
  // (a boss called in by the gong waits on this local's result: after the fall it hurries)
  if (fight2.called && bout2.phase === 'pay' && bout2.t > LANDS) bout2.t += dt * (HURRY - 1);
  // (a boss's preparation lasts until his bell: updRush)
  if (bout2.phase === 'prep' && !right && bout2.t >= BOUT.prep) {
    // the stall shuts: the hungry go home, and the champion wins the free show
    fight2.queue = [];
    toSeats(true);
  } else if (bout2.phase === 'sit' && bout2.t >= BOUT.sit) {
    bout2.phase = 'fight'; bout2.t = 0; bout2.noise = rnd() * 6;
    if (real) on.bout('fight');
  } else if (bout2.phase === 'fight' && !right?.fin) {
    // the pair lean the way the crowd does (against the boss's line: past it, the champion's way), and wrestle it out
    // to the winner's side
    const { yours, theirs } = sides(), all = Math.max(1, yours + theirs), line = all * (right ? bossOf(right.boss).share ?? 0.5 : 0.5);
    const lean = (yours - line) / all * 0.7;
    // (a tight one goes the other way first: the winner's driven back to his own straw, and turns it there at the end)
    const factor = bout2.t / BOUT.fight, target = (bout2.win ? 1 : -1) * (bout2.finish === 'tight' ? -0.85 : 1), wobble = Math.sin(bout2.t * 1.7 + bout2.noise) * 0.4 * (1 - factor);
    bout2.tug = clamp(lean + wobble + (target - lean) * ease(clamp((factor - 0.35) / 0.6, 0, 1)), -1, 1);
    if (bout2.t >= BOUT.fight) fightOver();
  } else if (bout2.phase === 'pay' && bout2.t >= payLen()) {
    // the fans go home, and the next ones come in (or the boss the gong called, his crowd)
    fight2.rush = null; fight2.queue = [];
    fight2.bout = freshBout(bout2.n);
    if (fight2.called) { fight2.called = false; callIn(); }
    else if (real) on.bout('prep');
  }
}
/** The fight's over: its result. */
function fightOver() {
  const bout2 = fight2.bout, right = fight2.rush;
  bout2.phase = 'pay'; bout2.t = 0; bout2.n++;
  if (right) bossResult(right);
  // (a local bout over: one fewer for a scandal to last)
  else if (fight2.den.scandal.bouts > 0) fight2.den.scandal.bouts--;
  if (real) on.bout('pay');
}

// ---------- every frame ----------
/** Moves the cellar on by `dt` seconds. */
export function step(dt: number) {
  fight2.t += dt;
  if (fight2.bonus.t > 0 && (fight2.bonus.t -= dt) <= 0) fight2.bonus = { pct: 0, t: 0 };
  syncMachines();
  updMachines(dt);
  ladle(dt);
  slideBowls(dt);
  for (const worker2 of fight2.crew) updWorker(worker2, dt);
  updFans();
  updRush(dt);
  // once a second, note whether the pot sat idle with nowhere to put its bowls
  fight2.fullAcc += dt;
  if (fight2.fullAcc >= 1) { fight2.fullAcc -= 1; if (potFull() && canCook()) fight2.full.push(fight2.t); }
  const old = fight2.t - 60;
  for (const first of [fight2.fed, fight2.cooked, fight2.full]) while (first.length && first[0] < old) first.shift();
  while (fight2.earned.length && fight2.earned[0][0] < old) fight2.earned.shift();
  updBout(dt);
}

// ---------- the player's hands ----------
/** The player at a line's machine: puts a raw one in, if there's room. */
export function fillMachine(ing: Ing, i: number) {
  const machine = fight2.lines[ing].m[i];
  if (!machine || ing === 'mush' || freeCount(ing, machine) - machine.coming <= 0) return false;
  machine.items.push(0);
  return true;
}
/** The player at a line's machine: takes a ready one out, if there is one. */
export function takeReady(ing: Ing, i: number) {
  const machine = fight2.lines[ing].m[i];
  if (!machine || doneCount(ing, machine) <= 0) return false;
  if (ing === 'mush') machine.ready--;
  else machine.items.splice(machine.items.findIndex(item => item >= 1), 1);
  return true;
}
/** The player at the ledge: puts a ready one down, if there's room. */
export function toLedge(ing: Ing) {
  if (fight2.pantry[ing] >= LEDGE_CAP) return false;
  fight2.pantry[ing]++;
  return true;
}
/** The player standing at the pot keeps it cooking, full batches (a cook beside them cooks his too). */
export function playerAtPot(dt: number) {
  tendPot(fight2, dt);
}
/** The player at the counter: takes a bowl (true for a mushroom bowl), if there is one. */
export const takeBowl = (): boolean | undefined => fight2.counter.shift();
/** The player at the stall: sets a bowl out, if there's room. */
export function toStall(enabled: boolean) {
  if (fight2.stall.length >= STALL_CAP) return false;
  fight2.stall.push(enabled);
  openDoors();
  return true;
}
/** The first soup's out (or the gong's rung): the doors open, and the first local fight's fans come straight in. */
function openDoors() {
  if (!fight2.quiet) return;
  fight2.quiet = false;
  if (fight2.rush) return;
  fight2.bout = freshBout(fight2.bout.n);
  if (real) on.bout('prep');
}

// ---------- buying ----------
/** What the next machine on a line costs, in chips. */
export const machineCost = (ing: Ing) => Math.round(MACH_COST[ing] * MACH_STEP ** Math.max(0, fight2.lines[ing].n - 1));
export function addMachine(ing: Ing) {
  const line2 = fight2.lines[ing];
  if (line2.n >= MAX_MACHINES) return;
  line2.n++;
  syncMachines();
}
/** Swaps all of a line's machines for the better one (keeping what they hold, up to what the new ones take). */
export function upgradeLine(ing: Ing) {
  const line2 = fight2.lines[ing];
  line2.up = 1;
  for (const machine of line2.m) if (ing !== 'mush') machine.items = machine.items.slice(0, MACH[ing][1].cap);
}
export function setTier(time2: number) { fight2.tier = Math.max(fight2.tier, time2); }
export function buyOut() { fight2.boughtOut = true; }
export function buySlide() { fight2.slide = true; }
export function buyFastSlide() { fight2.fast = true; }
export function buyMama() { fight2.mama = true; }
export function buyHall() { fight2.hall = true; }

// ---------- saving ----------
/** The cellar, for saving: a rush cut short by closing the page is called off (no win, no loss). */
export function saveFight(): Fight {
  const fight3 = structuredClone(fight2);
  // (and a fix that held on it holds again next time: the player's paid for it)
  if (fight3.rush?.fix && !fight3.rush.fix.caught) fight3.den.eddie = { boss: fight3.rush.boss, cut: fight3.rush.fix.cut, caught: false };
  if (fight3.rush) { fight3.rush = null; fight3.queue = []; fight3.bout = freshBout(fight3.bout.n); }
  fight3.called = false;
  return fight3;
}
const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
/** A saved cooking show left half way, if it reads back (chanko.ts makes sense of its numbers). */
function showFrom(value: unknown): ShowRun | null {
  const partial = value as Partial<ShowRun> | null;
  if (!partial || typeof partial !== 'object' || !isNum(partial.step) || !Array.isArray(partial.got) || !Array.isArray(partial.lines)) return null;
  const nums = ({ first, count, lo, hi }: { first: unknown; count: number; lo: number; hi: number }) => (Array.isArray(first) ? first.filter(isNum).slice(0, count).map(x => clamp(x, lo, hi)) : []);
  return {
    step: clamp(Math.floor(partial.step), 0, 4),
    got: [0, 1, 2, 3].map(j => nums({ first: partial.got![j], count: 16, lo: -1, hi: 60 })),
    lines: nums({ first: partial.lines, count: 3, lo: 0, hi: 1 }),
  };
}
/** A saved cellar, whatever came out of storage: what reads back is kept, anything else starts fresh. */
export function fightFrom(raw: unknown): Fight {
  const second = blank();
  if (!raw || typeof raw !== 'object') return second;
  try {
    const partial = structuredClone(raw) as Partial<Fight>;
    const num = (value: unknown, distance = 0) => (isNum(value) ? value : distance);
    const list = <Item>(value: unknown, ok: (x: unknown) => boolean): Item[] => (Array.isArray(value) ? value.filter(ok) as Item[] : []);
    const fight3: Fight = {
      ...second,
      t: Math.max(0, num(partial.t)),
      beaten: clamp(Math.floor(num(partial.beaten)), 0, BOSSES.length), tier: clamp(Math.floor(num(partial.tier)), 0, TIERS.length - 1),
      boughtOut: !!partial.boughtOut, practice: partial.practice === true, sparred: partial.sparred === true, quiet: partial.quiet === true,
      hires: Object.fromEntries((Object.keys(HIRES) as Role[]).filter(role2 => partial.hires?.[role2]).map(role2 => [role2, true])),
      pantry: Object.fromEntries(ING.map(ing => [ing, clamp(Math.floor(num(partial.pantry?.[ing])), 0, LEDGE_CAP)])) as Record<Ing, number>,
      pot: list<boolean>(partial.pot, x => typeof x === 'boolean').slice(0, POT_CAP),
      counter: list<boolean>(partial.counter, x => typeof x === 'boolean').slice(0, COUNTER_CAP),
      stall: list<boolean>(partial.stall, x => typeof x === 'boolean').slice(0, STALL_CAP),
      queue: list<number>(partial.queue, isNum),
      fed: list<number>(partial.fed, isNum), cooked: list<number>(partial.cooked, isNum), full: list<number>(partial.full, isNum),
      fullAcc: num(partial.fullAcc), earned: list<[number, number]>(partial.earned, x => Array.isArray(x) && x.every(isNum)),
      seed: clamp(Math.floor(num(partial.seed, 3)), 1, 2147483646), cookT: 0,
      bonus: BONUS_TIERS.some(x => x.pct && x.pct === partial.bonus?.pct) && num(partial.bonus?.t) > 0 ? { pct: partial.bonus!.pct, t: clamp(num(partial.bonus?.t), 0, BONUS_S) } : second.bonus,
      show: showFrom(partial.show),
      slide: partial.slide === true, slideAcc: 0, fast: partial.slide === true && partial.fast === true, // (a game saved before she was bought had her open with the slide)
      mama: partial.slide === true && (typeof partial.mama === 'boolean' ? partial.mama : true), hall: partial.hall === true, resto: Math.max(0, Math.floor(num(partial.resto))),
      piles: { bar: Math.max(0, num(partial.piles?.bar)), mama: Math.max(0, num(partial.piles?.mama)) },
      den: {
        // (a game saved before the doorman's door: the way's open already, if the second boss was beaten)
        book: typeof partial.den?.book === 'boolean' ? partial.den.book : num(partial.beaten) >= 2,
        way: typeof partial.den?.way === 'boolean' ? partial.den.way : num(partial.beaten) >= 2,
        door: partial.den?.door === true, monte: { bout: Math.floor(num(partial.den?.monte?.bout, -1)), played: clamp(Math.floor(num(partial.den?.monte?.played)), 0, 99) },
        eddie: num(partial.den?.eddie?.cut) >= 1
          ? { boss: clamp(Math.floor(num(partial.den?.eddie?.boss, -1)), -1, BOSSES.length - 1), cut: clamp(Math.round(num(partial.den?.eddie?.cut)), 1, 5), caught: partial.den?.eddie?.caught === true }
          : second.den.eddie,
        scandal: { cut: clamp(Math.round(num(partial.den?.scandal?.cut)), 0, 5), bouts: clamp(Math.floor(num(partial.den?.scandal?.bouts)), 0, 3) },
        loan: { owed: Math.max(0, num(partial.den?.loan?.owed)), total: Math.max(0, num(partial.den?.loan?.total), num(partial.den?.loan?.owed)) },
        // (a game saved before the Family introduced themselves: met, if it shows he's been used — a fix still to come
        // or a scandal running, a loan owed, a game of monte played)
        met: partial.den?.met && typeof partial.den.met === 'object'
          ? { eddie: partial.den.met.eddie === true, harry: partial.den.met.harry === true, tommy: partial.den.met.tommy === true }
          : {
            eddie: num(partial.den?.eddie?.cut) >= 1 || num(partial.den?.scandal?.bouts) > 0,
            harry: num(partial.den?.loan?.owed) > 0,
            tommy: num(partial.den?.monte?.bout, -1) >= 0,
          },
      },
    };
    for (const ing of ING) {
      const partial2 = (partial.lines?.[ing] ?? {}) as Partial<Line>;
      fight3.lines[ing] = {
        n: clamp(Math.floor(num(partial2.n, second.lines[ing].n)), 0, MAX_MACHINES), up: partial2.up ? 1 : 0,
        m: list<Partial<Machine>>(partial2.m, x => !!x && typeof x === 'object').map(partial3 => ({
          items: list<number>(partial3.items, isNum).map(point => clamp(point, 0, 1)), coming: 0, ready: Math.max(0, Math.floor(num(partial3.ready))), p: clamp(num(partial3.p), 0, 1),
        })),
      };
    }
    // a bout carries on where it was; a rush cut short by closing the page is called off (no win, no loss)
    if (partial.bout && ['prep', 'sit', 'fight', 'pay'].includes(partial.bout.phase)) {
      const bout2 = partial.bout;
      fight3.bout = { ...second.bout, phase: bout2.phase, t: num(bout2.t), win: !!bout2.win, tug: clamp(num(bout2.tug), -1, 1), noise: num(bout2.noise), n: num(bout2.n),
        crowd: Math.floor(num(bout2.crowd, -1)), came: Math.floor(num(bout2.came)), fed: Math.floor(num(bout2.fed)), finish: FINISHES.includes(bout2.finish) ? bout2.finish : 'push' };
    }
    // the crew start their jobs over, from where they stand
    for (const role of Object.keys(fight3.hires) as Role[]) {
      const partial3 = list<Partial<Worker>>(partial.crew, x => !!x && typeof x === 'object').find(x => x.role === role), at = worker(role);
      fight3.crew.push(partial3 && isNum(partial3.x) && isNum(partial3.z) ? { ...at, x: partial3.x, z: partial3.z } : at);
    }
    return fight3;
  } catch { return second; }
}
