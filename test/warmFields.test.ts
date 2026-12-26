import { describe, expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

const WINTER = 0;
const SUMMER = 2;

async function farmIn(index: number)
{
    const game     = await loadGame({ tiles: bought('pack', 'turret', 'net', 'sushi', 'paddy') });
    const season   = await import('../src/season');
    const { mist } = await import('../src/farm/mist');
    const warm     = await import('../src/ground/warmPlaces');
    season.setSeason({ index, silent: true });
    game.farm.updFarm(1 / 60);

    return { mist, isThawed: warm.isThawed };
}

describe('the rice fields the hot spring keeps warm', () =>
{
    it('steam in winter, and the snow is gone round them but not out on the lawn', async () =>
    {
        const { mist, isThawed } = await farmIn(WINTER);

        expect(mist.visible).toBe(true);
        expect(isThawed(-18.4, 5.5)).toBe(true);
        expect(isThawed(-29.6, 2.5)).toBe(true);
        expect(isThawed(0, 20)).toBe(false);
    });

    it('don\'t steam in summer', async () =>
    {
        const { mist } = await farmIn(SUMMER);

        expect(mist.visible).toBe(false);
    });
});
