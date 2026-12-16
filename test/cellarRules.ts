// The cellar's rules, bound to the game a test has loaded, next to what the browser itself uses of them.
import type { Income } from '../src/ecs/cellar';
import type { Role } from '../src/ecs/cellarNumbers';
import type { Ing } from '../src/ecs/cellarPlan';
import { blank, type Fight, type Machine } from '../src/ecs/fightRecord';

export async function cellarRules()
{
    const [fight, { simulation }, below, crew, kitchen] = await Promise.all([
        import('../src/fight'), import('../src/simulation'), import('../src/ecs/cellar'), import('../src/ecs/cellarCrew'), import('../src/ecs/cellarKitchen'),
    ]);
    const [chips, save, day, forecast, rush] = await Promise.all([
        import('../src/ecs/chips'), import('../src/ecs/cellarSave'), import('../src/ecs/cellarDay'), import('../src/ecs/forecast'), import('../src/ecs/rush'),
    ]);
    const { cellar } = simulation;

    return {
        ...fight,
        currentFight: () => cellar.fight as Fight,
        RESTO_OPENS:  below.RESTO_OPENS,
        watch:        cellar.watch,
        counts:       cellar.counts,
        finishOf:     rush.finishOf,
        grand:        rush.grand,
        fightFrom:    save.fightFrom,
        saveFight:    () => save.saveFight(cellar.fight),
        resetFight:   (record: Fight = blank()) => below.setFight(cellar, record),
        step:         (dt: number) => day.playCellar(cellar, dt),
        idleRate:     () => forecast.usualIncome(cellar),
        takeIn:       (income: number, why: Income) => chips.takeIn(cellar, income, why),
        hire:         (role: Role) => crew.hire(cellar.fight, role),
        addMachine:   (ing: Ing) => kitchen.addMachine(cellar.fight, ing),
        upgradeLine:  (ing: Ing) => kitchen.upgradeLine(cellar.fight, ing),
        freeCount:    (ing: Ing, machine: Machine) => kitchen.countFree(cellar.fight, ing, machine),
        toStall:      (mushrooms: boolean) => kitchen.serveBowl(cellar, mushrooms),
        playerAtPot:  (dt: number) => kitchen.tendPot(cellar, cellar.fight, dt),
        crowdNow:     () => below.crowdNow(cellar),
        listPrice:    (mushrooms: boolean) => below.listPrice(cellar, mushrooms),
        restoShare:   () => below.restoShare(cellar.fight),
        restoWants:   () => below.restoWants(cellar.fight),
        canCookNow:   () => kitchen.mayCook(cellar.fight),
    };
}

export type CellarRules = Awaited<ReturnType<typeof cellarRules>>;
