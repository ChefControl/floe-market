import { MeshPhongMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { darkAtNight, nightOnWater } from '../src/farmWater';

describe('the farm\'s water at night (farmWater.ts)', () =>
{
    it('hardly shines in the dead of night, and shines as before by day', () =>
    {
        const water = darkAtNight(new MeshPhongMaterial({ specular: 0xFFFFFF, emissive: 0x204050 }));

        nightOnWater(1);
        expect(water.specular.r).toBeLessThan(0.1);
        expect(water.emissive.b).toBeLessThan(0.1);

        nightOnWater(0);
        expect(water.specular.getHex()).toBe(0xFFFFFF);
        expect(water.emissive.getHex()).toBe(0x204050);
    });
});
