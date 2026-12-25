// Your look: the player picks how they look from the crowd's wardrobe, in a panel from the settings.
import { describe, expect, it, vi } from 'vitest';
import { loadGame } from './helpers';
import { colourOf, countOf } from './peopleShapes';

const elementById = (id: string) => document.getElementById(id)!;
const lifted      = async () => (await import('../src/characterMeshes')).lifted;
const customize   = () => import('../src/customize');

const row = (label: string) =>
{
    const lab = [...document.querySelectorAll('#lookRows .lab')].find(element => element.textContent === label)!;

    return [...lab.nextElementSibling!.querySelectorAll('button')];
};

const tab     = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('#lookTabs button')].find(button => button.textContent === name)!.click();
const checked = (label: string) => row(label).findIndex(button => button.getAttribute('aria-checked') === 'true');

describe('your look', () =>
{
    it('opens from the settings, and dresses the player as each thing is picked', async () =>
    {
        const game = await loadGame();
        await import('../src/settings');
        const { OPTIONS, choice } = await customize();
        const person              = game.player.g;
        elementById('gear').click();
        elementById('lookOpen').click();
        expect(elementById('look').hidden).toBe(false);
        expect(elementById('settings').hidden).toBe(true);
        expect(checked('Build')).toBe(0);
        row('Skin')[5].click();
        expect(colourOf(person, 'headRosy') ?? colourOf(person, 'head')).toBe(OPTIONS.skin[5]);
        expect(checked('Skin')).toBe(5);
        row('Build')[1].click();
        expect(person.style.woman).toBe(true);
        tab('Clothes');
        row('Top')[3].click();
        row('Trousers')[2].click();
        expect(colourOf(person, 'jacket')).toBe(OPTIONS.top[3]);
        expect(colourOf(person, 'trouser')).toBe((await lifted())(OPTIONS.legs[2]));
        expect(choice).toMatchObject({ woman: true, skin: OPTIONS.skin[5], top: OPTIONS.top[3] });
        elementById('lookDone').click();
        expect(elementById('look').hidden).toBe(true);
    });

    it('tries the look on in spring clothes with nothing on the head, then goes back to the season\'s', async () =>
    {
        const game                  = await loadGame({ season: 0 });
        const { openLook, setLook } = await customize();
        const person                = game.player.g;
        setLook({ glasses: 0x1F1F1F, cut: 'bun' });
        const hood = () => countOf(person, 'hood') === 1;
        expect(hood()).toBe(true); // winter: the hood's up
        openLook({ open: true });
        expect(hood()).toBe(false);
        expect([countOf(person, 'glasses'), countOf(person, 'hairBun')]).toEqual([1, 1]);
        openLook({ open: false });
        expect(hood()).toBe(true);
    });

    it('turns the player round to face the camera, and closes when they walk off', async () =>
    {
        const game         = await loadGame();
        const { openLook } = await customize();
        game.simulation.player.h = 2;
        openLook({ open: true });
        game.run(1);
        expect(game.player.h).toBeCloseTo(game.render.CAM_YAW, 2);
        expect(elementById('look').hidden).toBe(false);
        game.press('w');
        game.run(0.1);
        expect(elementById('look').hidden).toBe(true);
    });

    it('draws cartoon eyes and a mouth, PEAK style, and keeps plain dots under the singer\'s look', async () =>
    {
        const game                 = await loadGame();
        const { OPTIONS, setLook } = await customize();
        const person               = game.player.g;

        const face = () => person.worn().map(piece => piece.part).join();
        const dots = () => countOf(person, 'eyesDot');
        expect(dots()).toBe(1);
        const seen = new Set<string>();

        for (const eyes of OPTIONS.eyes)
        {
            for (const mouth of OPTIONS.mouth)
            {
                setLook({ eyes, mouth });
                seen.add(face());
            }
        }

        expect(seen.size).toBe(OPTIONS.eyes.length * OPTIONS.mouth.length); // every pair looks different
        setLook({ eyes: 'round', mouth: 'grin' });
        expect(dots()).toBe(0);
        expect(countOf(person, 'mouthGrin')).toBe(1);
        const { singerLook } = await import('../src/singer');
        const dress          = singerLook(person);
        dress(true);
        expect(dots()).toBe(1);
        expect(countOf(person, 'mouthGrin')).toBe(0);
        dress(false);
        expect(dots()).toBe(0);
    });

    it('picks rosy or freckled cheeks, and the colour of their shoes (and snow boots in winter)', async () =>
    {
        const game                  = await loadGame({ season: 0 });
        const { OPTIONS, openLook } = await customize();
        const person                = game.player.g;
        openLook({ open: true });
        tab('Face');
        expect(countOf(person, 'headRosy')).toBe(0);
        row('Cheeks')[1].click();
        expect(countOf(person, 'headRosy')).toBe(1);
        row('Cheeks')[2].click();
        expect(countOf(person, 'headFreckles')).toBe(1);
        tab('Clothes');
        row('Shoes')[3].click();
        expect(colourOf(person, 'shoe')).toBe((await lifted())(OPTIONS.shoes[3]));
        openLook({ open: false });
        expect(colourOf(person, 'boot')).toBe((await lifted())(OPTIONS.shoes[3]));
    });

    it('gives the crowd faces too, from their own wardrobes', async () =>
    {
        const { crowd } = await import('../src/wardrobe');
        const people    = Array.from({ length: 80 }, crowd);
        expect(new Set(people.map(point => point.eyes)).size).toBeGreaterThanOrEqual(7);
        expect(new Set(people.map(point => point.mouth)).size).toBeGreaterThanOrEqual(6);
        expect(people.some(point => !point.woman && point.eyes === 'lashes')).toBe(false);
        expect(people.some(point => point.woman && point.eyes === 'lashes')).toBe(true);
        expect(people.some(point => point.mouth === 'frown')).toBe(false);
    });

    it('comes down in front of them, unless something is in the way: then it looks from higher up', async () =>
    {
        const game                                     = await loadGame();
        const { openLook, closeUp, CLOSE }             = await customize();
        const { BoxGeometry, Mesh, MeshBasicMaterial } = await import('three');
        game.placePlayer(-1.5, -2);
        openLook({ open: true });
        closeUp(1 / 60);
        const low = CLOSE.y;
        openLook({ open: false });

        for (let i = 0; i < 120; i++)
        {
            closeUp(1 / 60);
        }

        // a wall between the player and the camera, from the floor to well over their head
        const wall  = new Mesh(new BoxGeometry(6, 2.6, 0.2), new MeshBasicMaterial());
        const point = game.standing;
        wall.position.set(point.x + 0.6, point.y + 1.3, point.z + 1.6);
        game.render.scene.add(wall);
        wall.updateMatrixWorld();
        openLook({ open: true });
        closeUp(1 / 60);
        expect(CLOSE.y).toBeGreaterThan(low + 0.5);
    });

    it('brings the camera in close while it\'s open, and back out after', async () =>
    {
        await loadGame();
        const { openLook, closeUp } = await customize();
        expect(closeUp(1 / 60)).toBe(0);
        openLook({ open: true });
        let near = 0;

        for (let i = 0; i < 60; i++)
        {
            near = closeUp(1 / 60);
        }

        expect(near).toBeGreaterThan(0.99);
        openLook({ open: false });

        for (let i = 0; i < 60; i++)
        {
            near = closeUp(1 / 60);
        }

        expect(near).toBeLessThan(0.01);
    });

    it("doesn't walk the player with the arrow keys on its tabs", async () =>
    {
        const game         = await loadGame();
        const { openLook } = await customize();
        openLook({ open: true });
        const tabs = [...document.querySelectorAll<HTMLButtonElement>('#lookTabs button')];
        tabs[0].focus();
        tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        game.run(0.2);
        expect(tabs[1].getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(tabs[1]);
        expect(elementById('look').hidden).toBe(false);
        expect(game.player.moving).toBe(false);
    });

    it('mixes up a whole new look with the dice', async () =>
    {
        await loadGame();
        const { choice } = await customize();
        const looks      = new Set<string>();

        for (let i = 0; i < 20; i++)
        {
            elementById('lookDice').click();
            looks.add(JSON.stringify(choice));
        }

        expect(looks.size).toBeGreaterThan(15);
    });

    it('goes with the save, and on the device, so a Restart keeps it', async () =>
    {
        const g1                   = await loadGame({ money: 5 });
        const { setLook, OPTIONS } = await customize();
        setLook({ woman: true, hair: OPTIONS.hair[7], cut: 'long', face: 'earrings', skirt: OPTIONS.skirt[2] });
        g1.saveMod.save();
        const raw = localStorage.getItem('floe-market-v1')!;
        expect(JSON.parse(raw).look).toMatchObject({ woman: true, cut: 'long', face: 'earrings' });

        const g2 = await loadGame(raw);
        expect(g2.player.g.style).toMatchObject({ woman: true, hair: OPTIONS.hair[7], cut: 'long', skirt: OPTIONS.skirt[2] });

        // Restart: no save, but the device remembers
        const kept = localStorage.getItem('floe-market-look')!;
        vi.spyOn(Storage.prototype, 'clear').mockImplementation(() =>
        {});
        localStorage.removeItem('floe-market-v1');
        localStorage.setItem('floe-market-look', kept);
        const g3 = await loadGame();
        expect(g3.player.g.style).toMatchObject({ woman: true, cut: 'long', face: 'earrings' });
        vi.restoreAllMocks();
    });

    it('reads back only what there is to pick, and finds no look in an older save', async () =>
    {
        await loadGame();
        const { readLook, DEFAULT, OPTIONS } = await customize();
        expect(readLook('nope')).toBeNull();
        expect(readLook({ skin: 0x123456, cut: 'mohawk', face: 'beard', glasses: null, top: OPTIONS.top[2], eyes: 'laser' }))
            .toEqual({ ...DEFAULT, face: 'beard', top: OPTIONS.top[2] });
        expect(readLook({ eyes: 'wink', mouth: 'tongue' })).toEqual({ ...DEFAULT, eyes: 'wink', mouth: 'tongue' });
        const { migrate } = await import('../src/save');
        expect(migrate({ v: 4, money: 1 }).look).toBeUndefined();
    });

    it("keeps the player's build under the singer's look in the rain, and after it", async () =>
    {
        const game        = await loadGame();
        const { setLook } = await customize();
        const arm         = game.player.g.arms[1];
        const wide        = arm.position.x;
        setLook({ woman: true });
        const slim = arm.position.x;
        expect(slim).toBeLessThan(wide);
        const { singerLook } = await import('../src/singer');
        const dress          = singerLook(game.player.g);
        dress(true);
        expect(arm.position.x).toBe(slim);
        dress(false);
        expect(arm.position.x).toBe(slim);
    });
});
