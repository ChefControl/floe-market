import { BoxGeometry, Mesh, MeshLambertMaterial, NormalBlending } from 'three';
import { describe, expect, it } from 'vitest';
import { bought, loadGame, MARKET } from './helpers';
import { colourOf, countOf } from './peopleShapes';

const elementById = (id: string) => document.getElementById(id)!;
type Game = Awaited<ReturnType<typeof loadGame>>;
const seasonMod = () => import('../src/season');

const groundHex = (game2: Game) =>
{
    const ground = game2.render.scene.children.find(object => object instanceof Mesh && object.geometry.type === 'PlaneGeometry'
    && (object.geometry as unknown as { parameters: { width: number } }).parameters.width === 220) as Mesh;

    return (ground.material as MeshLambertMaterial).color.getHex();
};

const hoodShowing = (game2: Game) => countOf(game2.player.g, 'hood') === 1;

describe('seasons', () =>
{
    it('starts in winter, and everything changes when spring comes', async () =>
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

        // and it's hoods up again when the winter's back
        scale.setSeason({ index: 0 });
        game2.run(0.1);
        expect(hoodShowing(game2)).toBe(true);
    });

    it('melts the snow on things little by little, and never draws it as solid', async () =>
    {
        const { snowLayer }  = await import('../src/kit');
        const { runSeasons } = await import('../src/ecs/season');
        const seasons        = await seasonMod();
        seasons.setSeason({ index: 0, silent: true });
        const snow     = snowLayer(new Mesh(new BoxGeometry(), new MeshLambertMaterial()));
        const material = snow.material as MeshLambertMaterial;
        expect([snow.visible, material.opacity]).toEqual([true, 1]);
        expect(material.blending).not.toBe(NormalBlending); // three.js would leave its see-through part out
        seasons.setSeason({ index: 1 });
        runSeasons(seasons.season, seasons.BLEND / 2);
        seasons.drawSeason(0, { x: 0, z: 0 }, 0);
        expect([snow.visible, material.opacity]).toEqual([true, 0.5]);
        runSeasons(seasons.season, seasons.BLEND / 2);
        seasons.drawSeason(0, { x: 0, z: 0 }, 0);
        expect(snow.visible).toBe(false);
    });

    it('stops the snow by spring; seeds fall in spring and leaves in autumn', async () =>
    {
        const game2 = await loadGame();
        const scale = await seasonMod();
        game2.run(0.1);
        const FALLING: Record<number, string> = { 0xFFFFFF: 'snow', 0xE2F2A6: 'seeds', 0xF2B640: 'leaves' };
        const falling                         = () => (scale.weather.visible ? FALLING[scale.weather.material.color.getHex()] : 'nothing');
        expect(falling()).toBe('snow');
        scale.setSeason({ index: 1 });
        game2.run(scale.BLEND);
        expect(falling()).toBe('seeds');
        scale.setSeason({ index: 2 });
        game2.run(scale.BLEND);
        expect(scale.weather.visible).toBe(false);
        scale.setSeason({ index: 3 });
        game2.run(scale.BLEND);
        expect(falling()).toBe('leaves');

        game2.placePlayer(21.6, game2.layout.HOUSE_PATH_Z);
        game2.run(4);
        expect(scale.weather.visible).toBe(false);
    });

    it('dresses people for the season: caps, short sleeves and sunglasses, woolly hats and scarves', async () =>
    {
        const game2      = await loadGame();
        const scale      = await seasonMod();
        const { Person } = await import('../src/characters');
        const person     = new Person(0x5B8DEF);
        const diner      = new Person(0x22303C, 'fancy');
        const chef       = new Person(0xF4F6F8, 'chef');
        game2.render.scene.add(person, diner, chef);
        const whites = chef.worn().length;

        const counts = (...parts: string[]) =>
        {
            const result = [];

            for (const part of parts)
            {
                result.push(countOf(person, part));
            }

            return result;
        };

        // winter: the hood up, long sleeves, mittens and snow boots
        expect(counts('hood', 'sleeve', 'mitt', 'hand', 'boot')).toEqual([1, 2, 2, 0, 2]);
        expect(countOf(diner, 'ruff')).toBe(1);
        scale.setSeason({ index: 1 });
        // spring: a jacket, bare hands, shoes
        expect(counts('hood', 'jacket', 'sleeve', 'boot', 'shoe', 'shin')).toEqual([0, 1, 2, 0, 2, 0]);
        expect(colourOf(person, 'hand')).toBe(person.style.skin);
        expect(countOf(diner, 'ruff')).toBe(0);
        scale.setSeason({ index: 2 });
        // summer: short sleeves over bare arms, shorts, sunglasses
        expect(counts('sleeve', 'shortSleeve', 'bareArm', 'shorts', 'shin', 'shades')).toEqual([0, 2, 2, 2, 2, 1]);
        scale.setSeason({ index: 3 });
        expect(counts('coat', 'scarf', 'sleeve', 'shin')).toEqual([1, 1, 2, 0]);
        expect(countOf(diner, 'ruff')).toBe(1);
        expect(chef.worn()).toHaveLength(whites);

        // someone new is dressed for the season already
        expect(countOf(new Person(0xF2B33D), 'coat')).toBe(1);
    });

    it('takes the season off the player while they are the singer, and puts it back after', async () =>
    {
        const game2 = await loadGame({ season: 2 });
        expect(countOf(game2.player.g, 'tee')).toBe(1);
        game2.placePlayer(21.6, game2.layout.HOUSE_PATH_Z);
        game2.run(0.1);
        expect([countOf(game2.player.g, 'tee'), countOf(game2.player.g, 'browsSad')]).toEqual([0, 1]);
        game2.placePlayer(15, game2.layout.HOUSE_PATH_Z);
        game2.run(0.1);
        expect([countOf(game2.player.g, 'tee'), countOf(game2.player.g, 'browsSad')]).toEqual([1, 0]);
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

    it('tones the painted snow down by day, when the light would wash it out, and keeps it cool at dusk', async () =>
    {
        const market          = await loadGame();
        const { winterLight } = await seasonMod();
        market.run(0.1);
        expect(winterLight.r).toBeCloseTo(0.78, 1);
        expect(winterLight.r).toBeLessThan(0.85);

        const restaurant = await loadGame({ tiles: bought(...MARKET, 'sushi') });
        const atDusk     = await seasonMod();
        restaurant.run(0.1);
        expect(Math.max(atDusk.winterLight.r, atDusk.winterLight.g)).toBeCloseTo(1, 1);
        expect(atDusk.winterLight.b).toBeGreaterThan(1.1);

        // (moonlight may stay blue)
        (await import('../src/stage')).setNight(1);
        restaurant.run(0.1);
        expect(atDusk.snowHue.getHex()).toBe(0xFFFFFF);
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
