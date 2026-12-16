// The cellar of the game being played (src/ecs/cellar.ts), for the parts that draw it and the club.
import * as bout from './ecs/bout';
import * as cellarOf from './ecs/cellar';
import * as finishOf from './ecs/finish';
import * as kitchen from './ecs/cellarKitchen';
import { forecastNight } from './ecs/forecast';
import type { Ing } from './ecs/cellarPlan';
import type { Machine } from './ecs/fightRecord';
import * as rush from './ecs/rush';
import { simulation } from './simulation';

export type { Ing } from './ecs/cellarPlan';
export * from './ecs/cellarNumbers';
export type { Bout, Fight, Finish, Loan, Machine, Phase, Pile, Rush, ShowRun, Worker } from './ecs/fightRecord';
export type { Forecast } from './ecs/forecast';
export { FIX, fixFee, keptHome, toBeat, worstShort } from './ecs/rush';

const { cellar } = simulation;

export const currentFight = () => cellar.fight;

// ---------- the bosses ----------
export const nextBoss    = () => cellarOf.nextBoss(cellar.fight);
export const practiceDue = () => cellarOf.isPracticeDue(cellar.fight);
export const growOpen    = () => cellarOf.growOpen(cellar.fight);
export const fixOn       = () => rush.fixOn(cellar.fight);
export const setFix      = (fix: { cut: number; caught: boolean }) => rush.setFix(cellar.fight, fix);
export const forecast    = (kept = 0, cooking: { bonus?: number; need?: number } = {}) => forecastNight(cellar, { kept, ...cooking });

// ---------- the ring ----------
export const canRing    = () => bout.canRing(cellar.fight);
export const ringGong   = () => bout.ringGong(cellar);
export const sides      = () => cellarOf.sides(cellar.fight);
export const strength   = () => sides().yours;
export const finish     = () => finishOf.finishNow(cellar.fight);
export const push       = () => finishOf.push(cellar);
export const slamOn     = () => finishOf.canSlam(cellar.fight);
export const slamLanded = () => finishOf.hasSlammed(cellar.fight);
export const slamDown   = () => finishOf.slam(cellar);
export const epic       = () => cellarOf.epic(cellar.fight.bout, cellar.fight.rush);
export const payLen     = () => cellarOf.payLen(cellar.fight.bout, cellar.fight.rush);
export const ringRate   = () => finishOf.ringRate(cellar.fight);

// ---------- the kitchen ----------
export const mach       = (ing: Ing) => cellarOf.machineKind(cellar.fight, ing);
export const inPot      = () => cellarOf.inPot(cellar.fight);
export const lineRoom   = (ing: Ing) => kitchen.lineRoom(cellar.fight, ing);
export const doneCount  = (ing: Ing, machine: Machine) => kitchen.countDone(ing, machine);
export const canCook    = () => cellarOf.canCook(cellar.fight);
export const canShow    = () => cellarOf.canShow(cellar.fight);
export const batchBowls = () => cellarOf.batchBowls(cellar.fight);
export const potWaits   = () => cellarOf.potWaits(cellar.fight);
export const bowlPrice  = (mushrooms: boolean) => cellarOf.bowlPrice(cellar, mushrooms);
export const restoLevel = () => cellarOf.restoLevel(cellar);
export const restoOpen  = () => cellar.fight.mama;
export const showResult = (stars: number) => cellarOf.rewardShow(cellar, stars);
