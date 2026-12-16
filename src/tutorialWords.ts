// What each lesson says: a title, and a line under it.
import { buyButtonShown, touchBuy } from './buy';
import { BONUS_S, currentFight, PER_BATCH } from './fight';
import { bossOf } from './ecs/cellarNumbers';
import { cheapest, kitchenStep, lockedNow, lookAhead, prepStep, bowlStep, type KitchenStep, type Prepped } from './ecs/lessonFacts';
import type { Lesson } from './ecs/lessonPlan';
import { toBeat } from './ecs/rush';
import { isAtPot } from './ecs/cooking';
import { atSquare } from './shopState';
import { simulation } from './simulation';

type Words = [title: string, line?: string];

const COOK_POT: Words = ['Bring it all to the pot', 'Stay here while it cooks'];

const LINES: Record<Prepped, { put: string; ready: (seconds: number) => string; wait: string; take: string }> = {
    rice: { put: 'Put the rice on the rack', ready: seconds => `It dries in ${seconds} seconds`, wait: 'Drying', take: 'Take the dried rice' },
    fish: { put: 'Put the fish in the barrel', ready: seconds => `Salt cures it in ${seconds} seconds`, wait: 'Salting', take: 'Take the salted fish' },
};

function sayStep(step: KitchenStep | null): Words
{
    switch (step?.task)
    {
        case 'setOut':
            return ['Set the bowls out here', 'Walk in through the kitchen door'];
        case 'pickUp':
            return ['Pick up the bowls'];
        case 'await':
            return ['Bowls come out here'];
        case 'cook':
            return COOK_POT;
        case 'put':
            return [LINES[step.ing].put, LINES[step.ing].ready(step.seconds)];
        case 'more':
            return [`Grab more ${step.ing}`, `The pot needs ${PER_BATCH}`];
        case 'other':
            return [`Now grab ${step.ing} too`, 'Soup needs both'];
        case 'first':
            return [`Grab ${step.ing} from this tray`, 'Soup needs rice and fish'];
        case 'take':
            return [LINES[step.ing].take];
        case 'wait':
            return [`${LINES[step.ing].wait}… ${Math.max(1, Math.ceil(step.seconds))} s`, 'Then take it out'];
        case undefined:
            return [''];
    }
}

function sayHold()
{
    if (touchBuy())
    {
        return 'Stand on it and hold 🛒';
    }

    return buyButtonShown() ? 'Stand on it and hold E or 🛒' : 'Stand on it and hold E';
}

function sayShop(): Words
{
    if (!atSquare())
    {
        return ['Upgrade square', 'Better fish, more customers, a faster crew'];
    }

    return ['Pick an upgrade', touchBuy() ? 'Tap one in the list to buy it' : 'Click one in the list to buy it'];
}

function sayCook(): Words
{
    if (!isAtPot(simulation.cooking))
    {
        return ['Cook a bonus pot first', `Bigger pots for ${BONUS_S} seconds`];
    }

    if (currentFight().show)
    {
        return ['Carry on your cooking game', touchBuy() ? 'Tap Cook' : 'Press E or Cook'];
    }

    return [touchBuy() ? 'Tap Cook to start' : 'Press E to start', 'Good cooking makes bigger pots'];
}

function sayGong(): Words
{
    const { rush, called } = currentFight();

    if (rush?.done)
    {
        return ['Go watch the fight', 'Stand on the 👁️ spot'];
    }

    if (rush)
    {
        return ['Feed his fans to win them', `Win ${toBeat(bossOf(rush.boss), rush.n)} before the 🔔 rings`];
    }

    const step = kitchenStep(simulation);

    // (rung during a local fight: he walks in once it's over)
    if (called)
    {
        return ['He walks in after this fight', step ? sayStep(step)[0] : 'Keep the stall full'];
    }

    if (lookAhead(simulation))
    {
        return ['Ring the gong for a fight', 'A rival brings his own fans'];
    }

    return [simulation.lessons.hasLost ? 'Fill the stall, then try again' : 'Fill the stall for a fight', step ? sayStep(step)[0] : undefined];
}

function sayBench(): Words
{
    if (!atSquare())
    {
        const { washer, salter } = currentFight().hires;

        return ['Spend your prize here', washer || salter ? 'At the shop counter' : 'Hire a washer and salter'];
    }

    // (on a touch screen the shop's tree opens folded, as its Shop button, and folds there with its ✕ on a computer too)
    if (document.getElementById('craft')?.hidden === false)
    {
        return [touchBuy() ? 'Tap Shop' : 'Click Shop', 'Then pick an upgrade'];
    }

    return ['Pick an upgrade', touchBuy() ? 'Tap one, then Buy' : 'Click a lit one to buy it'];
}

export const WORDS: Record<Exclude<Lesson, 'power'>, () => Words> = {
    fish:      () => ['Stand here to fish', 'They get chopped into slices'],
    pick:      () => ['Pick up the fish slices'],
    sell:      () => ['Drop them on the counter', 'Customers buy fish here'],
    cash:      () => ['Collect the cash', 'Walk over it'],
    buy:       () => [`Buy ${cheapest(simulation)?.name ?? 'an upgrade'} here`, sayHold()],
    shop:      sayShop,
    harpoon:   () => ['Buy the auto harpoon here', sayHold()],
    stars:     () => [`Opens at ★${lockedNow(simulation)?.stars?.toFixed(1) ?? ''}`, 'Serve customers quickly for better reviews'],
    arrive:    () => ['Cook soup, feed fans, win fights', 'Follow the gold arrow'],
    bins:      () => ['Grab rice from this tray', 'Soup needs rice and fish'],
    prep:      () => sayStep(prepStep(simulation)),
    pot:       () => COOK_POT,
    bowls:     () => sayStep(bowlStep(simulation)),
    fed:       () => ['Fans eat, then cheer your wrestler', '💪 up top counts them'],
    scoop:     () => ['Collect your 🐡 chips', 'Walk over the pile'],
    chips:     () => ['Fans pay in 🐡 chips', 'Fugu keeps 30%'],
    mamaChips: () => ['Mama pays your cut here', 'Walk over it to collect'],
    cook:      sayCook,
    gong:      sayGong,
    bench:     sayBench,
    grow:      () => ['Mushrooms grow here', 'The pot wants 🍄 too'],
};
