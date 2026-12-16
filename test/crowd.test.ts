// The crowd: walk-up customers, drivers and diners each mix a man's or a woman's wardrobe, so no two look alike.
import type { SphereGeometry } from 'three';
import type { Person, Piece } from '../src/characters';
import { describe, expect, it, vi } from 'vitest';
import { bought, loadGame } from './helpers';

const wardrobe   = () => import('../src/wardrobe');
const characters = () => import('../src/characters');
// What a person's showing of their seasonal clothes, hair and the like (baked into them, so read from what they wear).
const worn = (person: Person) => person.worn().filter(piece => piece.seasons);
const hex  = (piece: Piece) => piece.c;

const colourOf = (person: Person, geo: unknown) => person.worn().find(piece => piece.geo === geo)!.c;

const look = (style2: import('../src/wardrobe').Style) => [style2.woman, style2.skin, style2.hair, style2.cut, style2.face, style2.glasses, style2.legs, style2.skirt].join();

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
        expect(colourOf(person, game.render.G.head)).toBe(st.skin);
        expect(colourOf(person, (await characters()).LIMBS.trouser)).toBe(st.legs);
        expect(person.scale.x).toBeCloseTo(st.height);
        const skirt = () => worn(person).filter(piece => hex(piece) === st.skirt && piece.geo.type === 'CylinderGeometry');
        const hair  = () => worn(person).filter(piece => hex(piece) === st.hair);
        // winter: no hood, a woolly hat, and her long hair hanging down below it
        expect(person.worn().some(piece => piece.geo === game.render.G.hood)).toBe(false);
        expect(hair()).toHaveLength(1);
        expect(skirt()).toHaveLength(0);
        setSeason({ index: 1 });
        expect(skirt()).toHaveLength(1);
        expect(hair()).toHaveLength(2); // all of it showing
        setSeason({ index: 2 });
        expect(skirt()).toHaveLength(1);
        setSeason({ index: 3 });
        expect(skirt()).toHaveLength(0);
        expect(hair()).toHaveLength(1);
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
        const frames = () => worn(person).filter(piece => hex(piece) === st.glasses);
        const beard  = () => worn(person).filter(piece => hex(piece) === st.hair
      && (piece.geo === game.render.G.box || (piece.geo as SphereGeometry).parameters.phiLength === 2.6));

        for (const season of [0, 1, 3])
        {
            setSeason({ index: season });
            expect(frames()).toHaveLength(3);
            expect(beard()).toHaveLength(2); // the beard and the moustache
        }

        setSeason({ index: 2 });
        expect(frames()).toHaveLength(0);
        expect(beard()).toHaveLength(2);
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
        const pearls             = (person: Person) => person.worn().some(piece => piece.geo.type === 'TorusGeometry' && hex(piece) === 0xF8F4EC);
        const shirt              = (person: Person) => person.worn().some(piece => piece.geo.type === 'BoxGeometry' && hex(piece) === 0xFFFFFF);
        expect(pearls(her) && !shirt(her)).toBe(true);
        expect(shirt(him) && !pearls(him)).toBe(true);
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
            expect(game.diners.viewOf(diner).g.style.woman ? DRESSES : SUITS).toContain(colourOf(game.diners.viewOf(diner).g, game.render.G.body));
        }

        const { TAKEOUT } = game.counters;
        game.runUntil(() => TAKEOUT.trading.queue.length > 0, 60);
        // the driver's mixed from the crowd too (nobody plain is exactly 1 tall)
        const driver = game.counters.viewOf(TAKEOUT.trading.queue[0]).driver!;
        expect(driver.style.height).not.toBe(1);
        expect(new Set(floor.diners.map(diner2 => game.diners.viewOf(diner2).g.style.skin)).size).toBeGreaterThan(1);
    });
});
