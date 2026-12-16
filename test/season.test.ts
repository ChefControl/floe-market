import { Mesh, type MeshLambertMaterial } from 'three';
import type { Person } from '../src/characters';
import { describe, expect, it } from 'vitest';
import { bought, loadGame, MARKET } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;
type Game = Awaited<ReturnType<typeof loadGame>>;
const seasonMod = () => import('../src/season');

const groundHex = (game2: Game) =>
{
    const ground = game2.render.scene.children.find(object => object instanceof Mesh && object.geometry.type === 'PlaneGeometry'
    && (object.geometry as unknown as { parameters: { width: number } }).parameters.width === 220) as Mesh;

    return (ground.material as MeshLambertMaterial).color.getHex();
};

const worn        = (person: Person) => person.worn().filter(piece => piece.seasons);
const hoodShowing = (game2: Game) => game2.player.g.worn().some(piece => piece.geo === game2.render.G.hood);

describe('seasons', () =>
{
    it('starts in winter, then comes round to spring, summer and autumn, and back to winter', async () =>
    {
        const game2 = await loadGame();
        const scale = await seasonMod();
        expect(scale.current()).toBe('winter');
        expect(elementById('seasonName').textContent).toBe('Winter');
        expect(groundHex(game2)).toBe(scale.PAL.ground[0]);
        expect(hoodShowing(game2)).toBe(true);

        game2.run(scale.SEASON_LEN + 0.1, 0.25);
        expect(scale.current()).toBe('spring');
        expect(elementById('seasonName').textContent).toBe('Spring');
        expect(elementById('season').dataset.season).toBe('spring');
        expect(elementById('toast').textContent).toContain('Spring');
        expect(hoodShowing(game2)).toBe(false); // everyone changes at once
        expect(groundHex(game2)).not.toBe(scale.PAL.ground[1]);
        game2.run(scale.BLEND, 0.05);
        expect(groundHex(game2)).toBe(scale.PAL.ground[1]);

        game2.run(scale.SEASON_LEN, 0.25);
        expect(scale.current()).toBe('summer');
        game2.run(scale.BLEND, 0.05);
        game2.run(scale.SEASON_LEN, 0.25);
        expect(scale.current()).toBe('fall');
        game2.run(scale.SEASON_LEN, 0.25);
        expect(scale.current()).toBe('winter');
        expect(hoodShowing(game2)).toBe(true);
    });

    it('melts the ice floes by summer and stops the snow; petals fall in spring and leaves in autumn', async () =>
    {
        const game2 = await loadGame();
        const scale = await seasonMod();
        game2.run(0.1);
        expect(scale.weather.visible).toBe(true); // snow
        scale.setSeason({ index: 1 });
        game2.run(scale.BLEND);
        expect(scale.weather.visible).toBe(true); // petals
        scale.setSeason({ index: 2 });
        game2.run(scale.BLEND);
        expect(scale.weather.visible).toBe(false);
        const floes = game2.render.scene.children.filter(object => object instanceof Mesh && object.geometry === game2.render.G.cyl && object.position.z < -15);
        expect(floes.length).toBeGreaterThan(0);
        expect(floes.every(object => !object.visible)).toBe(true);
        scale.setSeason({ index: 3 });
        game2.run(scale.BLEND);
        expect(scale.weather.visible).toBe(true); // leaves
        expect(floes.every(object => object.visible)).toBe(true);

        game2.placePlayer(21.6, game2.layout.HOUSE_PATH_Z);
        game2.run(4);
        expect(scale.weather.visible).toBe(false);
    });

    it('dresses people for the season: caps, short sleeves and sunglasses, woolly hats and scarves', async () =>
    {
        const game2             = await loadGame();
        const scale             = await seasonMod();
        const { Person, LIMBS } = await import('../src/characters');
        const { G }             = game2.render;
        const person            = new Person(0x5B8DEF);
        const diner             = new Person(0x22303C, 'fancy');
        const chef              = new Person(0xF4F6F8, 'chef');
        game2.render.scene.add(person, diner, chef);

        const on    = (person2: InstanceType<typeof Person>, geo: unknown) => worn(person2).filter(piece => piece.geo === geo).length;
        const hands = () => worn(person).filter(piece => piece.geo === LIMBS.hand);
        // winter: the hood up, long sleeves, mittens in a knit and snow boots
        expect([on(person, G.hood), on(person, LIMBS.sleeve), on(person, LIMBS.boot)]).toEqual([1, 2, 2]);
        expect(hands().every(piece => piece.c !== person.style.skin)).toBe(true);
        expect(worn(diner)).toHaveLength(2); // a scarf, in winter
        scale.setSeason({ index: 1 });
        // spring: hair and a cap, a jacket, bare hands, shoes
        expect([on(person, G.hood), on(person, LIMBS.sleeve), on(person, LIMBS.boot), on(person, LIMBS.shin)]).toEqual([0, 2, 0, 0]);
        expect(hands().every(piece => piece.c === person.style.skin)).toBe(true);
        expect(worn(diner)).toHaveLength(0);
        scale.setSeason({ index: 2 });
        // summer: short sleeves over bare arms, shorts, sunglasses
        expect([on(person, LIMBS.sleeve), on(person, LIMBS.shortSleeve), on(person, LIMBS.bareArm), on(person, LIMBS.shin)]).toEqual([0, 2, 2, 2]);
        scale.setSeason({ index: 3 });
        expect([on(person, LIMBS.sleeve), on(person, LIMBS.shin)]).toEqual([2, 0]);
        expect(worn(diner)).toHaveLength(2);
        expect(worn(chef)).toHaveLength(0);

        expect(worn(new Person(0xF2B33D))).toHaveLength(worn(person).length);
    });

    it('takes the season off the player while they are the singer, and puts it back after', async () =>
    {
        const game2 = await loadGame({ season: 2 });
        expect(worn(game2.player.g).length).toBeGreaterThan(0);
        game2.placePlayer(21.6, game2.layout.HOUSE_PATH_Z);
        game2.run(0.1);
        expect(worn(game2.player.g)).toHaveLength(0);
        game2.placePlayer(15, game2.layout.HOUSE_PATH_Z);
        game2.run(0.1);
        expect(worn(game2.player.g).length).toBeGreaterThan(0);
        expect(hoodShowing(game2)).toBe(false);
    });

    it('keeps falling snow still in the world while the player walks, instead of moving with the camera', async () =>
    {
        const game2 = await loadGame();
        const scale = await seasonMod();
        const pos   = scale.weather.geometry.attributes.position.array as Float32Array;
        game2.placePlayer(0, 0);
        game2.game.tick(0.0001);
        const before = Array.from(pos.slice(0, 300));
        game2.placePlayer(0.5, 0.3);
        game2.game.tick(0.0001);
        let still = 0;

        for (let i = 0; i < 100; i++)
        {
            if (Math.abs(pos[i * 3] - before[i * 3]) < 0.01 && Math.abs(pos[i * 3 + 2] - before[i * 3 + 2]) < 0.01)
            {
                still++;
            }
        }

        expect(still).toBeGreaterThan(90); // a few at the box's edge come back in on the far side
        expect(scale.weather.position.x).toBe(0);
    });

    it("doesn't let snow fall inside buildings", async () =>
    {
        const game2        = await loadGame({ tiles: bought(...MARKET, 'sushi') });
        const scale        = await seasonMod();
        const { HALL_BOX } = game2.layout;
        game2.placePlayer(0, 8);
        const cam = game2.render.camera.position.set(0 + 6, 18, 8 + 14.4); // where main.ts puts it, over the player's shoulder
        game2.run(2);
        const pos    = scale.weather.geometry.attributes.position.array as Float32Array;
        const count2 = scale.weather.geometry.drawRange.count;
        const over   = (x: number, z: number) => x > HALL_BOX.x0 && x < HALL_BOX.x1 && z > HALL_BOX.z0 && z < HALL_BOX.z1;
        let inside   = 0;
        let inView   = 0;
        let outside  = 0;

        for (let i = 0; i < count2; i++)
        {
            const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];

            if (y < 0)
            {
                continue;
            } // hidden

            if (over(x, z) && y < 4)
            {
                inside++;
            }

            // seen against the floor inside, from the camera
            const time = (cam.y - game2.util.FY) / (cam.y - y);

            if (over(cam.x + (x - cam.x) * time, cam.z + (z - cam.z) * time))
            {
                inView++;
            }
            else
            {
                outside++;
            }
        }

        expect(inside).toBe(0);
        expect(inView).toBe(0);
        expect(outside).toBeGreaterThan(50); // still snowing outside
    });

    it('turns the sky and the fog with the season', async () =>
    {
        const game2  = await loadGame();
        const scale  = await seasonMod();
        const winter = game2.render.sky.bg.getHex();
        scale.setSeason({ index: 2, time: 0, silent: true });
        const summer = game2.render.sky.bg.getHex();
        expect(summer).not.toBe(winter);
        expect(game2.render.fog.color.getHex()).toBe(summer);
    });

    it('saves the season and how far into it, and old saves start in winter', async () =>
    {
        const game2 = await loadGame({ season: 3, seasonT: 100 });
        const scale = await seasonMod();
        expect(scale.current()).toBe('fall');
        expect(scale.season.t).toBe(100);
        expect(elementById('seasonBar').style.width).toBe('');
        game2.run(1);
        expect(elementById('seasonBar').style.width).toBe('33%');
        game2.saveMod.save();
        const saved = JSON.parse(localStorage.getItem('floe-market-v1')!);
        expect(saved.season).toBe(3);
        expect(saved.seasonT).toBeGreaterThanOrEqual(100);
        expect(game2.saveMod.migrate({ v: 4 })).toMatchObject({ season: 0, seasonT: 0 });
        expect(game2.saveMod.migrate({ v: 4, season: 7, seasonT: 1e9 })).toMatchObject({ season: 3, seasonT: scale.SEASON_LEN - 1 });
    });
});
