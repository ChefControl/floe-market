// The cellar's rules, bound to the game a test has loaded, next to what the browser itself uses of them.
import type { Income } from '../src/ecs/cellar';
import type { Role } from '../src/ecs/cellarNumbers';
import type { Ing } from '../src/ecs/cellarPlan';
import type { Fight } from '../src/ecs/fightRecord';

export async function cellarRules()
{
    const [fight, { simulation }, below, crew, kitchen] = await Promise.all([
        import('../src/fight'), import('../src/simulation'), import('../src/ecs/cellar'), import('../src/ecs/cellarCrew'), import('../src/ecs/cellarKitchen'),
    ]);
    const [chips, save, day, rush] = await Promise.all([
        import('../src/ecs/chips'), import('../src/ecs/cellarSave'), import('../src/ecs/cellarDay'), import('../src/ecs/rush'),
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
        step:         (dt: number) => day.playCellar(cellar, dt),
        takeIn:       (income: number, why: Income) => chips.takeIn(cellar, income, why),
        hire:         (role: Role) => crew.hire(cellar.fight, role),
        addMachine:   (ing: Ing) => kitchen.addMachine(cellar.fight, ing),
        toStall:      (mushrooms: boolean) => kitchen.serveBowl(cellar, mushrooms),
        crowdNow:     () => below.crowdNow(cellar),
        listPrice:    (mushrooms: boolean) => below.listPrice(cellar, mushrooms),
    };
}

export type CellarRules = Awaited<ReturnType<typeof cellarRules>>;
