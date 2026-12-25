// Her house past the road: the path out to it, and the rain, tears and song in the circle out front.
import { LineSegments, type Color } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGame } from './helpers';
import { countOf } from './peopleShapes';

const elementById = (id: string) => document.getElementById(id)!;

async function house()
{
    const game = await loadGame();
    const rain = await import('../src/rain');

    return { g: game, rain, toPad: () => game.placePlayer(rain.RAIN_PAD.x, rain.RAIN_PAD.z) };
}

describe('her house', () =>
{
    it('rains, greys the sky, and makes the player cry while standing in the circle', async () =>
    {
        const { g, rain, toPad } = await house();
        const bg                 = () => g.render.scene.background as Color;
        const sky                = bg().clone();
        const tears              = g.player.g.body.children.filter(object => !object.visible && object.scale.y === 1.6);

        const { player } = g;
        expect([countOf(player.g, 'coat'), countOf(player.g, 'whites')]).toEqual([1, 0]);
        expect(tears).toHaveLength(4);
        expect(elementById('rain').hidden).toBe(true);
        g.run(1);
        expect(rain.rainIntensity()).toBe(0);

        const cam = g.render.camera;
        cam.position.set(rain.RAIN_PAD.x + 5, 15, rain.RAIN_PAD.z + 12);
        cam.lookAt(rain.RAIN_PAD.x, 0, rain.RAIN_PAD.z);
        cam.updateMatrixWorld();
        toPad();
        g.run(1);
        expect(g.simulation.home.isCrying).toBe(true);
        expect(elementById('rain').hidden).toBe(false);
        expect(rain.rainIntensity()).toBeGreaterThan(0.3);
        expect(rain.rainIntensity()).toBeLessThan(0.5);
        expect(tears.every(object => object.visible)).toBe(true);
        expect([countOf(player.g, 'coat'), countOf(player.g, 'whites')]).toEqual([0, 1]); // in the crooner's chef's whites
        expect(document.querySelector('.pop')!.textContent).toBe('😢');
        g.run(2);
        expect(rain.rainIntensity()).toBe(1);
        expect(bg().equals(sky)).toBe(false);
        expect(g.render.hemi.intensity).toBeLessThan(0.78 * Math.PI);
        // turned to face her window, a hand up to wipe the tears
        expect(g.player.h).toBeCloseTo(Math.PI / 2, 1);
        expect(g.player.g.arms[0].rotation.x).toBeLessThan(-2);
        expect(g.player.g.arms[0].rotation.z).toBe(0.6);

        g.placePlayer(15, rain.RAIN_PAD.z);
        g.run(0.1);
        expect(g.simulation.home.isCrying).toBe(false);
        expect(elementById('rain').hidden).toBe(true);
        expect(tears.some(object => object.visible)).toBe(false);
        expect(countOf(player.g, 'coat')).toBe(1);
        expect(g.player.g.arms[0].rotation.z).toBe(-g.player.g.arms[1].rotation.z); // hanging again, like the other
        expect(rain.rainIntensity()).toBeGreaterThan(0.5);
        g.run(3);
        expect(rain.rainIntensity()).toBe(0);
        expect(bg().equals(sky)).toBe(true);
        expect(g.render.hemi.intensity).toBeCloseTo(0.78 * Math.PI);
    });

    it('lets the rain fall where it is: it stays put as the player walks about in it', async () =>
    {
        const { g, toPad } = await house();
        toPad();
        g.run(1);
        const rain   = g.render.scene.children.find(object => object instanceof LineSegments)!;
        const xs     = () => Array.from((rain.geometry.attributes.position.array as Float32Array).filter((_, i) => i % 6 === 0));
        const before = xs();
        g.placePlayer(g.standing.x - 0.5, g.standing.z);
        g.run(1 / 60);
        const after = xs();
        const moved = after.filter((x, i) => Math.abs(x - before[i]) > 1e-4).length;
        expect(rain.position.x).toBe(0);
        expect(moved / after.length).toBeLessThan(0.05); // only those that wrapped round to the far side
    });

    it('leaves the hands alone while carrying fillets', async () =>
    {
        const { g, toPad } = await house();
        g.stations.pile.put(g.items.newFillet());
        g.player.back.put(g.stations.pile.take()!);
        toPad();
        g.run(1);
        expect(g.player.g.arms[0].rotation.x).toBe(-1.25);
    });

    describe('the song', () =>
    {
        it('fades in with the rain, fades out after walking away, and all the way out before it comes in again', async () =>
        {
            const { g, rain, toPad } = await house();
            g.run(1);
            expect(rain.rainSongK()).toBe(0);
            toPad();
            g.run(1);
            expect(rain.rainSongK()).toBeGreaterThan(0.4);
            expect(rain.rainSongK()).toBeLessThan(0.6);
            g.run(1.5);
            expect(rain.rainSongK()).toBe(1);
            g.placePlayer(15, rain.RAIN_PAD.z);
            g.run(1.5);
            expect(rain.rainSongK()).toBeGreaterThan(0.4);
            g.run(2);
            expect(rain.rainSongK()).toBe(0);
        });

        it('names the song on the banner while it rains, with no link out, no button and no player from another site', async () =>
        {
            const { g, rain, toPad } = await house();
            toPad();
            g.run(0.5);
            expect(elementById('rain').hidden).toBe(false);
            expect(elementById('rain').textContent.trim()).toBe('♪ Caesarea');
            expect(elementById('rain').querySelector('a, button')).toBeNull();
            // (the one frame in the game is the privacy notice's, our own page, shown only when asked for)
            expect(document.querySelector('iframe:not(#privacyFrame), script[src*="youtube"]')).toBeNull();
            expect((elementById('privacyFrame') as HTMLIFrameElement).getAttribute('src')).toBeNull();
            g.placePlayer(15, rain.RAIN_PAD.z);
            g.run(0.1);
            expect(elementById('rain').hidden).toBe(true);
        });
    });
});
