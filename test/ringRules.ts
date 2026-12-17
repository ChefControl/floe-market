// What the bot needs of the cellar's rules, bound to the game it plays.
import * as below from '../src/ecs/cellar';
import * as crew from '../src/ecs/cellarCrew';
import * as kitchen from '../src/ecs/cellarKitchen';
import * as numbers from '../src/ecs/cellarNumbers';
import type { Ing } from '../src/ecs/cellarPlan';
import type { Machine } from '../src/ecs/fightRecord';
import * as finish from '../src/ecs/finish';
import { forecastNight, type Night } from '../src/ecs/forecast';
import type { Game } from '../src/ecs/game';
import { keepForecasts } from '../src/ecs/keptForecast';
import { toBeat } from '../src/ecs/rush';

export function ringRules({ cellar }: Game)
{
    return {
        ...numbers, toBeat,
        watch:        cellar.watch,
        currentFight: () => cellar.fight,
        nextBoss:     () => below.nextBoss(cellar.fight),
        growOpen:     () => below.growOpen(cellar.fight),
        crowdNow:     () => below.crowdNow(cellar),
        inPot:        () => below.inPot(cellar.fight),
        canShow:      () => below.canShow(cellar.fight),
        showResult:   (stars: number) => below.rewardShow(cellar, stars),
        // As the gong's card says it, and as it would be worked out right now.
        forecast:     keepForecasts(cellar),
        playOut:      (night: Night) => forecastNight(cellar, night),
        finish:       () => finish.finishNow(cellar.fight),
        push:         () => finish.push(cellar),
        slamOn:       () => finish.canSlam(cellar.fight),
        slamDown:     () => finish.slam(cellar),
        canCookNow:   () => kitchen.mayCook(cellar.fight),
        doneCount:    (ing: Ing, machine: Machine) => kitchen.countDone(ing, machine),
        freeCount:    (ing: Ing, machine: Machine) => kitchen.countFree(cellar.fight, ing, machine),
        addMachine:   (ing: Ing) => kitchen.addMachine(cellar.fight, ing),
        upgradeLine:  (ing: Ing) => kitchen.upgradeLine(cellar.fight, ing),
        hire:         (role: numbers.Role) => crew.hire(cellar.fight, role),
    };
}

export type RingRules = ReturnType<typeof ringRules>;
