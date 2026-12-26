import { Mesh, type MeshLambertMaterial, type Material, Sprite, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { bought, loadGame } from './helpers';

const HILL   = { x0: -37, x1: -24.95, z0: -6, z1: 12, y: 2.4 };
const SPRING = { x: -29.6, z: 0.8 };
const RX     = 1.85;
const RZ     = 1.5;

describe('the terrace spring', () =>
{
    it('stands on a hillside whose banks slope down and wander, flat round the pool', async () =>
    {
        await loadGame();
        const { hillHeight } = await import('../src/propsSpring');
        // as high as it was on top, and out to its east edge, where the wall holds it up over the top terrace
        expect(hillHeight(HILL, SPRING.x, SPRING.z)).toBeCloseTo(HILL.y, 6);
        expect(hillHeight(HILL, HILL.x1, SPRING.z)).toBeCloseTo(HILL.y, 6);
        // down to the ground past its feet: west, south and (a short way) north, at the shore
        expect(hillHeight(HILL, HILL.x0 - 2.5, 3)).toBe(0);
        expect(hillHeight(HILL, -30, HILL.z1 + 1.5)).toBe(0);
        expect(hillHeight(HILL, -30, HILL.z0 - 0.7)).toBe(0);
        // a bank only ever goes down, and it isn't a straight line along the hill: its middle is further out here than there
        let last = Infinity;

        for (let x = HILL.x0 + 1; x >= HILL.x0 - 2.5; x -= 0.1)
        {
            const height = hillHeight(HILL, x, 3);
            expect(height).toBeLessThanOrEqual(last + 1e-9);
            last = height;
        }

        const halfway = (z: number) =>
        {
            let x = HILL.x0 + 1;

            while (hillHeight(HILL, x, z) > HILL.y / 2)
            {
                x -= 0.02;
            }

            return x;
        };

        expect(Math.abs(halfway(0) - halfway(4))).toBeGreaterThan(0.2);
    });

    it('has a pool with an uneven shore, and boulders of all sizes that leave room for the pipe, the same every visit', async () =>
    {
        await loadGame();
        const { poolRocks, poolWater, shore } = await import('../src/propsSpring');
        const { dice }                        = await import('../src/kit');
        // the shore's never a clean oval
        const rs = Array.from({ length: 72 }, (_, i) => shore(i / 72 * Math.PI * 2));
        expect(Math.min(...rs)).toBeGreaterThan(0.8);
        expect(Math.max(...rs)).toBeLessThan(1.2);
        expect(Math.max(...rs) - Math.min(...rs)).toBeGreaterThan(0.15);
        // the water: deep in the middle, pale at its rim, which is the shore
        const geometry = poolWater({ rx: RX, rz: RZ, deep: 0x102030, mid: 0x405060, rim: 0xF0E0D0, callback: dice(1) });
        const wp       = geometry.attributes.position;
        const wc       = geometry.attributes.color;
        const end      = wp.count - 1;
        expect([wc.getX(0), wc.getY(0), wc.getZ(0)].map(value => Math.round(value * 255))).toEqual([0x10, 0x20, 0x30]);
        expect([wc.getX(end), wc.getY(end), wc.getZ(end)].map(value => Math.round(value * 255))).toEqual([0xF0, 0xE0, 0xD0]);
        const x = wp.getX(end) / RX;
        const z = wp.getZ(end) / RZ;
        expect(Math.hypot(x, z)).toBeCloseTo(shore(Math.atan2(z, x)), 5);

        // the boulders: the same ones on the same dice, big and small, and none where the pipe leaves the pool (east)
        const gap   = { a: 0, w: 0.16 };
        const place = () => poolRocks({ rx: RX, rz: RZ, luck: dice(1650), gap });
        const spots = place();
        const sizes = spots.map(spot => spot.scale);
        expect(place()).toEqual(spots);
        expect(spots.length).toBeGreaterThan(20);
        expect(spots.length).toBeLessThan(60);
        expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(3);

        for (const spot of spots)
        {
            const angle = Math.atan2(spot.z / RZ, spot.x / RX);
            expect(Math.abs(angle)).toBeGreaterThan(gap.w);
            expect(Math.hypot(spot.x / RX, spot.z / RZ)).toBeGreaterThan(shore(angle) - 0.06);
        }
    });

    it('steams, and glows from its lantern at dusk; Low has it plainer', async () =>
    {
        const game       = await loadGame({ tiles: bought('pack', 'turret', 'net', 'sushi', 'paddy') });
        const { choose } = await import('../src/graphics');
        const hill       = game.farm.farmPieces[4];
        const lamp       = game.farm.springLamp;
        expect(game.layout.stage.n).toBe(2);
        expect(hill.visible).toBe(true);
        // the glow comes from over the lantern beside the pool, not from over the water
        expect(lamp.parent).toBe(game.render.scene);
        const off = Math.hypot(lamp.position.x - SPRING.x, lamp.position.z - SPRING.z);
        expect(off).toBeGreaterThan(2.2);
        expect(off).toBeLessThan(3.6);
        // its panes light up with it
        const lit: Mesh[]     = [];
        const puffs: Sprite[] = [];
        hill.traverse(object =>
        {
            if (object instanceof Sprite)
            {
                puffs.push(object);
            }
            else if (object instanceof Mesh && (object.material as MeshLambertMaterial).emissive?.getHex() === 0xFFB46A)
            {
                lit.push(object);
            }
        });
        expect(lit.length).toBe(1);
        const panes = lit[0].material as MeshLambertMaterial;
        lamp.intensity = 0;
        game.farm.updFarm(1 / 60);
        expect(panes.emissiveIntensity).toBeCloseTo(0.12, 6);
        lamp.intensity = 9;
        game.farm.updFarm(1 / 60);
        expect(panes.emissiveIntensity).toBeCloseTo(1, 6);

        // the steam: fourteen thin wisps that rise from the water and never stray far or turn thick
        expect(puffs.length).toBe(14);
        const seen = new Set<string>();
        const at   = new Vector3();

        for (let i = 0; i < 300; i++)
        {
            game.farm.updFarm(1 / 30);

            for (const puff of puffs)
            {
                expect(puff.material.opacity).toBeLessThanOrEqual(0.34 * 1.5 + 1e-9);
                puff.getWorldPosition(at);
                expect(at.y).toBeGreaterThan(HILL.y);
                expect(at.y).toBeLessThan(HILL.y + 3.7);
                expect(Math.hypot(at.x - SPRING.x, at.z - SPRING.z)).toBeLessThan(3);
            }

            if (!i)
            {
                for (const puff2 of puffs)
                {
                    seen.add(`${puff2.position.x.toFixed(2)},${puff2.position.z.toFixed(2)}`);
                }
            }
        }

        // (each from its own place on the water)
        expect(seen.size).toBe(14);

        // the pool's water: still on Low, moving on High
        const water: Mesh[] = [];
        hill.traverse(object =>
        {
            if (object instanceof Mesh && (object.material as Material).customProgramCacheKey() === 'farm water pool')
            {
                water.push(object);
            }
        });
        expect(water.length).toBe(2);
        const [still, moving] = water;
        choose('high');
        expect([still.visible, moving.visible]).toEqual([false, true]);
        choose('low');
        expect([still.visible, moving.visible]).toEqual([true, false]);
        choose('high');
    });
});
