// The crowd: walk-up customers, drivers and diners each mix a man's or a woman's wardrobe, so no two look alike.
import { describe, expect, it, vi } from 'vitest';
import { bought, loadGame } from './helpers';
import { colourOf, countOf } from './peopleShapes';

const wardrobe   = () => import('../src/wardrobe');
const characters = () => import('../src/characters');
const look       = (style2: import('../src/wardrobe').Style) => [style2.woman, style2.skin, style2.hair, style2.cut, style2.face, style2.glasses, style2.legs, style2.skirt].join();

const HEADS = { plain: 'head', rosy: 'headRosy', freckles: 'headFreckles' };

describe('the crowd', () =>
{
    it('mixes men and women, each from their own wardrobe, without touching the game\'s luck', async () =>
    {
        const { crowd } = await wardrobe();
        const random    = vi.spyOn(Math, 'random');
        const people    = Array.from({ length: 60 }, crowd);
        expect(random).not.toHaveBeenCalled();
        const women = people.filter(point => point.woman);
        const men   = people.filter(point => !point.woman);
        expect(women.length).toBeGreaterThan(15);
        expect(men.length).toBeGreaterThan(15);

        for (const style2 of women)
        {
            expect(['long', 'ponytail', 'bun', 'bob', 'curly']).toContain(style2.cut);
            expect(['bare', 'earrings']).toContain(style2.face);
            expect(['brim', 'pillbox', 'bare']).toContain(style2.hat);
            expect(style2.neck).toBe('pearls');
            expect(style2.winter).not.toBe('trapper');
        }

        for (const style3 of men)
        {
            expect(['short', 'quiff', 'curly', 'bald']).toContain(style3.cut);
            expect(style3.face).not.toBe('earrings');
            expect(style3.skirt).toBeNull();
            expect(['top', 'bowler', 'bare']).toContain(style3.hat);
            expect(style3.winter).not.toBe('earmuffs');
        }

        // plenty of mixes, and nobody looks just like the person in front of them
        expect(new Set(people.map(point => point.skin)).size).toBeGreaterThanOrEqual(5);
        expect(new Set(people.map(point => point.cut)).size).toBeGreaterThanOrEqual(7);
        expect(new Set(people.map(look)).size).toBe(people.length);
        expect(women.some(style4 => style4.skirt !== null) && women.some(style4 => style4.skirt === null)).toBe(true);
        expect(people.some(point => point.winter !== 'hood')).toBe(true);
        expect(new Set(people.map(point => point.height.toFixed(2))).size).toBeGreaterThan(10);
    });

    it('dresses a woman in her skirt in spring and summer, her hair down under a hat, and her colours', async () =>
    {
        const game          = await loadGame();
        const { setSeason } = await import('../src/season');
        const { Person }    = await characters();
        const { crowd }     = await wardrobe();
        let st              = crowd();

        while (!(st.woman && st.skirt !== null && st.cut === 'long' && st.winter === 'bobble'))
        {
            st = crowd();
        }

        const person = new Person(0x5B8DEF, 'parka', st);
        game.render.scene.add(person);
        expect(colourOf(person, HEADS[st.cheeks])).toBe(st.skin);
        expect(colourOf(person, 'trouser')).toBe(st.legs);
        expect(person.scale.x).toBeCloseTo(st.height);
        // winter: no hood, a woolly hat, and her long hair hanging down below it
        expect(countOf(person, 'hood')).toBe(0);
        expect(countOf(person, 'beanie')).toBe(1);
        expect(countOf(person, 'hairLong')).toBe(1);
        expect(countOf(person, 'skirt')).toBe(0);
        setSeason({ index: 1 });
        expect(countOf(person, 'skirt')).toBe(1);
        expect(colourOf(person, 'skirt')).toBe(st.skirt);
        expect(countOf(person, 'hairLong')).toBe(1);
        setSeason({ index: 2 });
        expect(countOf(person, 'skirt')).toBe(1);
        setSeason({ index: 3 });
        expect(countOf(person, 'skirt')).toBe(0);
        expect(countOf(person, 'hairLong')).toBe(1);
    });

    it('gives a man his beard all year, and swaps his glasses for sunglasses in summer', async () =>
    {
        const game          = await loadGame();
        const { setSeason } = await import('../src/season');
        const { Person }    = await characters();
        const { crowd }     = await wardrobe();
        let st              = crowd();

        while (!(!st.woman && st.face === 'beard' && st.glasses !== null && st.summer === 'shades'))
        {
            st = crowd();
        }

        const person = new Person(0xF2B33D, 'parka', st);
        game.render.scene.add(person);

        for (const season of [0, 1, 3])
        {
            setSeason({ index: season });
            expect([countOf(person, 'glasses'), countOf(person, 'shades')]).toEqual([1, 0]);
            expect([countOf(person, 'beard'), countOf(person, 'moustache')]).toEqual([1, 1]);
        }

        setSeason({ index: 2 });
        expect([countOf(person, 'glasses'), countOf(person, 'shades')]).toEqual([0, 1]);
        expect([countOf(person, 'beard'), countOf(person, 'moustache')]).toEqual([1, 1]);
    });

    it('dresses the women at the bar in evening dresses and pearls, and the men in suits and ties', async () =>
    {
        const { Person, SUITS }  = await characters();
        const { crowd, DRESSES } = await wardrobe();
        const people             = Array.from({ length: 20 }, crowd);
        const woman              = people.find(point => point.woman)!;
        const man                = people.find(point => !point.woman)!;
        const her                = new Person(DRESSES[0], 'fancy', woman);
        const him                = new Person(SUITS[0], 'fancy', man);
        expect([countOf(her, 'dress'), countOf(her, 'pearls'), countOf(her, 'shirtFront')]).toEqual([1, 1, 0]);
        expect([countOf(him, 'suit'), countOf(him, 'pearls'), countOf(him, 'shirtFront')]).toEqual([1, 0, 1]);
    });

    it('sends a mixed crowd to the counter, the road and the sushi bar', async () =>
    {
        const game                  = await loadGame({ tiles: bought('sushi', 'kiosk'), mods: { crew: 8 } });
        const { restaurant: floor } = game.simulation;

        for (let i = 0; i < 10; i++)
        {
            floor.spawnT = 0;
            game.run(0.05);
        }

        const { SUITS }   = await characters();
        const { DRESSES } = await wardrobe();
        expect(new Set(floor.diners.map(diner => game.diners.viewOf(diner).g.style.woman)).size).toBe(2);

        for (const diner of floor.diners)
        {
            const { g: person } = game.diners.viewOf(diner);
            expect(person.style.woman ? DRESSES : SUITS).toContain(person.color);
            expect(countOf(person, person.style.woman ? 'dress' : 'suit')).toBe(1);
        }

        const { TAKEOUT } = game.counters;
        game.runUntil(() => TAKEOUT.trading.queue.length > 0, 60);
        // the driver's mixed from the crowd too (nobody plain is exactly 1 tall)
        const driver = game.counters.viewOf(TAKEOUT.trading.queue[0]).driver!;
        expect(driver.style.height).not.toBe(1);
        expect(new Set(floor.diners.map(diner2 => game.diners.viewOf(diner2).g.style.skin)).size).toBeGreaterThan(1);
    });
});
