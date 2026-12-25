// The sea creature who queues for fish now and then: how often, and that nobody else is dressed any differently for it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from '../src/characters';
import type { Customer, CustomerWatch } from '../src/ecs/customers';
import { COUNTER_PLANS } from '../src/ecs/counterPlan';
import { MODS } from '../src/ecs/economy';
import { addStock, type Air } from '../src/ecs/goods';
import { seededLuck } from '../src/ecs/luck';
import { PARKAS } from '../src/parkas';
import { comesFromTheSea, SEA_COAT, seaStyle } from '../src/seaCustomer';
import type { Season } from '../src/season';
import { crowdStyle } from '../src/wardrobe';
import { loadGame } from './helpers';
import { colourOf } from './peopleShapes';

const MANY       = 6000;
const ONE_IN     = 60;
const FIRST_FEW  = 30;
const TIME_LIMIT = 60_000;

const comers = Array.from({ length: MANY }, (_, i) => i + 1).filter(comesFromTheSea);

describe('the customer from the sea', () =>
{
    it('is one in 60 of those who come on foot, and none of the first 30', () =>
    {
        expect(comers).toHaveLength(MANY / ONE_IN);
        expect(comers[0]).toBeGreaterThan(FIRST_FEW);
    });

    it('never comes at an even beat, and never while the one before can still be in the queue', () =>
    {
        const { maxQueue, roomPerAd } = COUNTER_PLANS.counter;
        const longest                 = maxQueue + MODS.find(({ id }) => id === 'marketing')!.max! * roomPerAd;
        const gaps                    = comers.slice(1).map((count, i) => count - comers[i]);
        expect(Math.min(...gaps)).toBeGreaterThan(longest);
        expect(new Set(gaps).size).toBeGreaterThan(FIRST_FEW);
    });

    it('keeps the hats and height they were given, for whoever comes next, and wears a coat nobody else has', () =>
    {
        const given                                    = crowdStyle(FIRST_FEW);
        const { winter, spring, summer, fall, height } = given;
        expect(seaStyle(given)).toMatchObject({ winter, spring, summer, fall, height });
        expect(PARKAS).not.toContain(SEA_COAT);
    });
});

type Come = NonNullable<CustomerWatch['came']>;

// Everyone who comes to the stall, one after another, with how much of the luck each of them took.
async function arrivals(count: number)
{
    const game      = await loadGame();
    const { queue } = game.simulation.trade.counters.counter;
    const come      = game.simulation.trade.watch.came as Come;
    const random    = vi.spyOn(Math, 'random').mockImplementation(seededLuck(1));
    const people    = [];

    for (let i = 0; i < count; i++)
    {
        random.mockClear();
        const customer = { drives: false, want: 1, x: 0, z: 0, hands: addStock({ flying: [] } as unknown as Air, 1) } as unknown as Customer;
        come(customer, game.simulation.trade.counters.counter);
        queue.splice(0, 1, customer);
        people.push({ person: game.counters.viewOf(customer).g as Person, rolls: random.mock.calls.length });
    }

    random.mockRestore();

    return people;
}

describe('the queue, when one of them comes', () =>
{
    beforeEach(() => vi.resetModules());
    afterEach(() => vi.doUnmock('../src/seaCustomer'));

    it("takes the same luck as for anybody else, and leaves everybody else's looks as they'd have been", async () =>
    {
        const [first]  = comers;
        const seen     = await arrivals(first + 2);
        const theirs   = seen[first - 1];
        const { look } = theirs.person;
        expect(look).toBe('sea');
        expect(seen.filter(({ person }) => person.look === 'sea')).toHaveLength(1);
        vi.doMock('../src/seaCustomer', async load => ({ ...await load<typeof import('../src/seaCustomer')>(), comesFromTheSea: () => false }));
        const without = await arrivals(first + 2);
        const given   = ({ person: { color, style }, rolls }: typeof theirs) => ({ color, rolls, height: style.height, winter: style.winter, summer: style.summer });
        expect(without[first - 1].person.look).toBe('parka');
        expect(seen.map(given)).toEqual(without.map(given));
        seen.splice(first - 1, 1);
        without.splice(first - 1, 1);
        expect(seen.map(({ person }) => person.style)).toEqual(without.map(({ person }) => person.style));
    }, TIME_LIMIT);

    it('has a navy coat and hands from the sea in every season, and no face or hat of a person', async () =>
    {
        const [first]         = comers;
        const { person: sea } = (await arrivals(first)).pop()!;
        const HANDS: Season[] = ['spring', 'summer', 'fall'];
        const COATS           = { winter: 'coat', spring: 'jacket', summer: 'tee', fall: 'coat' };

        for (const season of ['winter', ...HANDS] as Season[])
        {
            sea.season = season;
            expect(colourOf(sea, COATS[season])).toBe(SEA_COAT);
            expect(sea.worn().filter(({ part }) => /^(head|eyes|mouth|hair|hood|beanie|cap|scarf|shades|glasses)/.test(part))).toEqual([]);
        }

        for (const season of HANDS)
        {
            sea.season = season;
            expect(colourOf(sea, 'hand')).toBe(sea.style.skin);
        }
    }, TIME_LIMIT);
});
