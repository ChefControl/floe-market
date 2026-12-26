import { describe, expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

const YACHT_STERN = -26.1;

async function shadowsWithPlayerAt(x: number)
{
    await loadGame({ tiles: bought('roulette') });
    const { camera, shadowSize, sun } = await import('../src/render');
    const { shadeYacht }              = await import('../src/yachtShade');
    sun.target.position.set(x, 0, -4);
    camera.position.set(x + 5, 15, 8);
    camera.lookAt(sun.target.position);
    shadeYacht();

    return { left: sun.shadow.camera.left, right: sun.shadow.camera.right, usual: shadowSize.reach };
}

describe("the yacht's shadows", () =>
{
    it('reach all of the yacht while any of it is on screen', async () =>
    {
        const { left, right, usual } = await shadowsWithPlayerAt(-6);
        expect(left).toBeLessThan(-usual);
        expect(left).toBeLessThan(YACHT_STERN + 6);
        expect(right).toBe(usual);
    });

    it('are their usual size while it is out of sight', async () =>
    {
        const { left, right, usual } = await shadowsWithPlayerAt(60);
        expect([left, right]).toEqual([-usual, usual]);
    });
});
