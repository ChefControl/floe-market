import { InstancedMesh, Mesh, type Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Person } from '../src/characters';
import { loadGame } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;
const graphics    = () => import('../src/graphics');

const vertices = (person: Person) =>
{
    let count2 = 0;
    person.traverse(object =>
    {
        if (object instanceof Mesh)
        {
            count2 += object.geometry.attributes.position?.count ?? 0;
        }
    });

    return count2;
};

const frames = (frameDrawn: (scale: number) => void, sec: number, seconds: number) =>
{
    for (let time = 0; time < seconds; time += sec)
    {
        frameDrawn(sec);
    }
};

const stutter = (frameDrawn: (scale: number) => void, every: number, seconds: number) =>
{
    { let time = 0;

        for (let  next = every; time < seconds;)
        {
            const sec = time >= next ? (next += every, 0.1) : 1 / 60;
            frameDrawn(sec);
            time += sec;
        }
    }
};

async function loadWith(other: 'potato' | 'low' | 'high')
{
    const get = Storage.prototype.getItem;
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string)
    {
        return key === 'floe-market-graphics' ? other : get.call(this, key);
    });
    const game = await loadGame();
    spy.mockRestore();

    return game;
}

describe('graphics', () =>
{
    it("keeps the textures' canvases in the computer's memory, where a phone can't wipe them (reports 16-18, 20)", async () =>
    {
        await loadGame();
        const { canvasTex } = await import('../src/render');
        const asked         = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
        canvasTex(8, 8, () =>
        {});
        expect(asked).toHaveBeenCalledWith('2d', { willReadFrequently: true });
        asked.mockRestore();
    });

    it('draws people plainer on Low: blocks for arms and legs, no ears, nose or buttons', async () =>
    {
        const game              = await loadGame();
        const { Person, LIMBS } = await import('../src/characters');
        const { choose, gfx }   = await graphics();
        const geometries        = game.render.G;
        expect(gfx).toMatchObject({ quality: 'high', picked: false });
        const high = new Person(0xF4F6F8, 'chef');
        expect(high.worn().some(piece => piece.geo === LIMBS.hand)).toBe(true);
        choose('low');
        const low  = new Person(0xF4F6F8, 'chef');
        const worn = low.worn();
        expect(worn.filter(piece => piece.geo === geometries.arm)).toHaveLength(2);
        expect(worn.filter(piece => piece.geo === geometries.leg)).toHaveLength(2);
        const limbs: unknown[] = Object.values(LIMBS);
        expect(worn.some(piece => limbs.includes(piece.geo))).toBe(false);
        expect(worn.filter(piece => piece.c === 0xB8C0C8)).toHaveLength(0); // the chef's buttons
        expect(vertices(low)).toBeLessThan(vertices(high) * 0.75);
        // a parka in summer: bare forearms and shins as blocks, and no zip
        const { setSeason } = await import('../src/season');
        setSeason({ index: 2 });
        const parka = new Person(0x5B8DEF);
        expect(parka.worn().filter(piece => piece.c === parka.style.skin).length).toBeGreaterThanOrEqual(5); // head, 2 forearms, 2 shins
    });

    it('redraws everyone when it changes, in the same clothes, and the chef keeps one toque', async () =>
    {
        const game                   = await loadGame();
        const { Person, animPerson } = await import('../src/characters');
        const { choose }             = await graphics();
        const chef                   = new Person(0xF4F6F8, 'chef');
        game.render.scene.add(chef);
        chef.toque({ level: 2 });
        const offstage = new Person(0x5B8DEF, 'fancy');

        const toque = () =>
        {
            const result = [];

            for (const object of chef.body.children.filter(object => object.position.y > 1.2))
            {
                result.push(object.position.y);
            }

            return result;
        };

        const before = vertices(chef);
        const tall   = toque();
        expect(tall).toHaveLength(2);
        choose('low');
        expect(vertices(chef)).toBeLessThan(before);
        expect(chef.upToDate).toBe(true);
        expect(toque()).toEqual(tall); // the same toque, as tall
        expect(offstage.upToDate).toBe(false);
        animPerson({ person: offstage, moving: false, dt: 1 / 60, carrying: false }); // walked on: drawn in Low then
        expect(offstage.upToDate).toBe(true);
        choose('high');
        expect(vertices(chef)).toBe(before);
    });

    it('on Auto, drops to Low when four of the last five two-second looks are slow or stutter, not for a moment or a pause', async () =>
    {
        await loadGame();
        const { frameDrawn, gfx, choose } = await graphics();
        frames(frameDrawn, 1 / 60, 20);
        expect(gfx.quality).toBe('high');
        stutter(frameDrawn, 5, 20); // a hitch now and then is fine
        expect(gfx.quality).toBe('high');
        frames(frameDrawn, 1 / 30, 2.5); // a slow moment
        frames(frameDrawn, 1 / 60, 3);
        frames(frameDrawn, 1 / 30, 2.5);
        expect(gfx.quality).toBe('high');
        frameDrawn(2); // the tab was hidden: settles again after
        frames(frameDrawn, 1 / 30, 2.9);
        expect(gfx.quality).toBe('high');
        frames(frameDrawn, 1 / 30, 6);
        expect(gfx.quality).toBe('high');
        frames(frameDrawn, 1 / 30, 3);
        expect(gfx.quality).toBe('low');
        frames(frameDrawn, 1 / 60, 10); // it doesn't go back up by itself
        expect(gfx.quality).toBe('low');
        // and starts on Low on this device from now on
        expect(localStorage.getItem('floe-market-graphics-auto')).toBe('low');
        vi.resetModules();
        expect((await graphics()).gfx).toMatchObject({ quality: 'low', picked: false });
        // the player's choice stands, however slow it gets
        choose('high');
        frames(frameDrawn, 1 / 20, 20);
        expect(gfx.quality).toBe('high');
        // and choosing Auto again starts on High, and watches again
        choose('low');
        choose('auto');
        expect(gfx).toMatchObject({ quality: 'high', picked: false });
        expect(localStorage.getItem('floe-market-graphics-auto')).toBeNull();
        frames(frameDrawn, 1 / 30, 12); // settling, then four looks
        expect(gfx.quality).toBe('low');
    });

    it('on Auto, drops to Low for stutters at a smooth frame rate, and a hitch along the way starts nothing over', async () =>
    {
        await loadGame();
        const { frameDrawn, gfx } = await graphics();
        frames(frameDrawn, 1 / 60, 3.05);

        stutter(frameDrawn, 0.5, 6.5);
        expect(gfx.quality).toBe('high');
        frameDrawn(0.6); // loading something: a slow frame, not a pause
        expect(gfx.quality).toBe('high');
        stutter(frameDrawn, 0.5, 1.5); // the fourth
        expect(gfx.quality).toBe('low');
    });

    it("is chosen in the settings, Auto at first, kept for the device, and the look panel leaves out what Low doesn't draw", async () =>
    {
        await loadGame();
        await import('../src/settings');
        await import('../src/customize');
        const { gfx }                       = await graphics();
        const [autoB, potatoB, lowB, highB] = elementById('gfx').querySelectorAll<HTMLButtonElement>('.seg button');
        const pressed                       = () => [autoB, lowB, highB].map(button => button.getAttribute('aria-pressed'));
        expect(pressed()).toEqual(['true', 'false', 'false']);
        expect(potatoB.getAttribute('aria-pressed')).toBe('false');
        expect(elementById('gfx').hidden).toBe(true); // closed, the row shows the choice
        expect(elementById('gfxPick').textContent).toBe('Auto');
        elementById('gfxCat').click();
        expect([elementById('gfx').hidden, elementById('gfxCat').getAttribute('aria-expanded')]).toEqual([false, 'true']);
        expect([elementById('gfxNow').hidden, elementById('gfxNow').textContent]).toEqual([false, 'Auto is on High now']); // which one Auto is using
        elementById('lookOpen').click();
        const rows = () => [...document.querySelectorAll('#lookRows .lab')].map(element => element.textContent);
        [...document.querySelectorAll<HTMLButtonElement>('#lookTabs button')][1].click();
        expect(rows()).toContain('Cheeks');
        lowB.click();
        expect(gfx).toMatchObject({ quality: 'low', picked: true });
        expect(pressed()).toEqual(['false', 'true', 'false']);
        expect(elementById('gfxNow').hidden).toBe(true);
        expect(elementById('gfxPick').textContent).toBe('Low');
        expect(rows()).not.toContain('Cheeks'); // the open panel follows
        expect(localStorage.getItem('floe-market-graphics')).toBe('low');
        // next time on this device
        vi.resetModules();
        expect((await graphics()).gfx).toMatchObject({ quality: 'low', picked: true });
        // back to Auto: High, with the game picking, and nothing kept
        autoB.click();
        expect(pressed()).toEqual(['true', 'false', 'false']);
        expect(rows()).toContain('Cheeks');
        expect(localStorage.getItem('floe-market-graphics')).toBeNull();
        vi.resetModules();
        expect((await graphics()).gfx).toMatchObject({ quality: 'high', picked: false });

        // and a blocked storage just means Auto, and a choice for this visit only
        const blocked = () =>
        {
            throw new Error('blocked');
        };

        const spies = (['getItem', 'setItem', 'removeItem'] as const).map(factor => vi.spyOn(Storage.prototype, factor).mockImplementation(blocked));
        vi.resetModules();
        const fresh = await graphics();
        expect(fresh.gfx).toMatchObject({ quality: 'high', picked: false });
        fresh.choose('low');
        expect(fresh.gfx.quality).toBe('low');
        fresh.choose('auto');
        expect(fresh.gfx.quality).toBe('high');
        spies.forEach(mockInstance => mockInstance.mockRestore());
    });
});

describe('Potato', () =>
{
    it('on Auto, drops from Low to Potato only while the phone still struggles there: under 25 a second, or stuttering', async () =>
    {
        await loadGame();
        const { frameDrawn, gfx } = await graphics();
        frames(frameDrawn, 1 / 30, 12); // settling, then four slow looks on High
        expect(gfx.quality).toBe('low');
        frames(frameDrawn, 1 / 30, 20); // 30 a second is fine on Low
        expect(gfx.quality).toBe('low');
        frames(frameDrawn, 1 / 20, 7); // three slow looks of the last five
        expect(gfx.quality).toBe('low');
        frames(frameDrawn, 1 / 20, 2.2); // the fourth
        expect(gfx).toMatchObject({ quality: 'potato', picked: false, reload: false });
        // and starts there on this device from now on, without building High
        expect(localStorage.getItem('floe-market-graphics-auto')).toBe('potato');
        vi.resetModules();
        const next = await graphics();
        expect([next.gfx.quality, next.highBuilt]).toEqual(['potato', false]);
    });

    it('on Low, a smooth frame rate with a bad stutter (one frame in 20 slower than 50 ms) drops it to Potato', async () =>
    {
        await loadGame();
        const { choose, frameDrawn, gfx } = await graphics();
        choose('auto');
        frames(frameDrawn, 1 / 30, 12);
        expect(gfx.quality).toBe('low');
        stutter(frameDrawn, 2, 20); // a hitch now and then is fine
        expect(gfx.quality).toBe('low');
        stutter(frameDrawn, 0.25, 12);
        expect(gfx.quality).toBe('potato');
    });

    it('drops a step each time the browser takes the 3D view away on Auto, and never past a pick', async () =>
    {
        await loadGame();
        const { choose, gfx, lowAfterLoss } = await graphics();
        lowAfterLoss();
        expect(gfx.quality).toBe('low');
        lowAfterLoss();
        expect(gfx.quality).toBe('potato');
        lowAfterLoss();
        expect(gfx.quality).toBe('potato');
        expect(localStorage.getItem('floe-market-graphics-auto')).toBe('potato');
        choose('low');
        lowAfterLoss();
        expect(gfx.quality).toBe('low');
    });

    it('is picked in the settings: the cuts at once, a reload to finish, and a toast only when Auto picks it', async () =>
    {
        const game = await loadGame();
        await import('../src/settings');
        const { gfx, choose } = await graphics();
        const [, potatoB]     = elementById('gfx').querySelectorAll<HTMLButtonElement>('.seg button');
        expect(elementById('gfxReload').hidden).toBe(true);
        potatoB.click();
        expect(gfx).toEqual({ quality: 'potato', choice: 'potato', picked: true, reload: true });
        expect([potatoB.getAttribute('aria-pressed'), elementById('gfxPick').textContent, elementById('gfxReload').hidden]).toEqual(['true', 'Potato', false]);
        expect(elementById('toast').textContent).not.toContain('Potato');

        const ratio = vi.spyOn(game.render.renderer, 'setPixelRatio');
        choose('low');
        expect(game.render.sun.castShadow).toBe(true);
        choose('potato');
        expect(game.render.sun.castShadow).toBe(false);
        expect(ratio).toHaveBeenLastCalledWith(1);
        expect(localStorage.getItem('floe-market-graphics')).toBe('potato');
        // back to Low on this load: nothing to reload
        choose('low');
        expect(gfx.reload).toBe(false);
        // Auto picking it says so, once, and the row says which it's on
        choose('auto');
        const { lowAfterLoss } = await graphics();
        lowAfterLoss();
        lowAfterLoss();
        expect([elementById('toast').textContent, elementById('gfxNow').textContent, elementById('gfxReload').hidden]).toEqual(['🥔 Switched to Potato graphics', 'Auto is on Potato now', true]);
    });

    it('draws the floor markings at half size on Low and Potato loads, the same drawing scaled', async () =>
    {

        const sizes = async (other: 'potato' | 'low' | 'high') =>
        {
            const game = await loadWith(other);
            const out  = new Set<number>();
            game.render.scene.traverse(object =>
            {
                const mesh = object as Mesh;

                if (mesh.isMesh && mesh.renderOrder === 1 && mesh.geometry.type === 'PlaneGeometry')
                {
                    const img = (mesh.material as { map?: { image?: HTMLCanvasElement } }).map?.image;

                    if (img instanceof HTMLCanvasElement)
                    {
                        out.add(img.width);
                    }
                }
            });

            return [...out];
        };

        expect(await sizes('high')).toEqual([256]);
        expect(await sizes('low')).toEqual([128]);
        expect(await sizes('potato')).toEqual([128]);
    }, 60_000);

    it("bakes the presents' High pile on Potato too, for the scenery's dice, but doesn't keep it", async () =>
    {
        const pile = async (other: 'potato' | 'high') =>
        {
            const game                                             = await loadWith(other);
            const [{ showPresents }, { Build }, { leavePresents }] = await Promise.all([import('../src/presents'), import('../src/kit'), import('../src/ecs/presents')]);

            const shapes = () =>
            {
                let count2 = 0;
                game.render.scene.traverse(object =>
                {
                    if (object instanceof Mesh && object.userData.baked && object.geometry.attributes.position.count)
                    {
                        count2++;
                    }
                });

                return count2;
            };

            const before = shapes();
            const baking = vi.spyOn(Build.prototype, 'mesh');
            leavePresents(game.simulation, 3);
            showPresents({ silent: true });
            leavePresents(game.simulation, 4);
            showPresents();
            const baked = baking.mock.calls.length;
            baking.mockRestore();

            return { kept: shapes() - before, baked };
        };

        const high   = await pile('high');
        const potato = await pile('potato');
        expect(high.kept).toBe(2); // the pile, and the newest popping in
        expect(potato.kept).toBe(0);
        // (baked all the same, so the scenery's dice roll as they would on High)
        expect(high.baked).toBeGreaterThan(0);
        expect(potato.baked).toBe(high.baked);
    });

    it('never builds High: its baked shapes are let go, the effects have no room, and leaving it takes a reload', async () =>
    {

        const baked = (scene: Object3D) =>
        {
            let all         = 0;
            let empty       = 0;
            let hooked      = 0;
            let emptyHooked = 0;
            scene.traverse(object =>
            {
                if (!(object instanceof Mesh && object.userData.baked))
                {
                    return;
                }

                const none = !object.geometry.attributes.position.count;
                const hook = object.onBeforeShadow !== Mesh.prototype.onBeforeShadow
          || object.onAfterShadow !== Mesh.prototype.onAfterShadow;
                all++;

                if (none)
                {
                    empty++;
                }

                if (hook)
                {
                    hooked++;
                }

                if (none && hook)
                {
                    emptyHooked++;
                }
            });

            return { all, empty, hooked, emptyHooked };
        };

        const onHigh = baked((await loadWith('high')).render.scene);
        expect(onHigh.empty).toBe(0);
        expect(onHigh.hooked).toBeGreaterThan(0);
        const game                               = await loadWith('potato');
        const { choose, gfx, highBuilt, isHigh } = await graphics();
        expect([gfx.quality, highBuilt, isHigh()]).toEqual(['potato', false, false]);
        const { empty, all, emptyHooked } = baked(game.render.scene);
        expect(empty).toBeGreaterThan(all * 0.4);
        // (a High mesh let go of keeps no hook on its shadow, or the hook would keep the shape it gave up)
        expect(emptyHooked).toBe(0);
        const fx = game.render.scene.children.filter((object): object is InstancedMesh => object instanceof InstancedMesh && object.name === 'fx');
        expect(fx.length).toBeGreaterThan(0);
        expect(fx.every(instancedMesh => instancedMesh.instanceMatrix.count === 0)).toBe(true);
        // High can't be drawn without a reload: Low until then
        choose('high');
        expect(gfx).toEqual({ quality: 'low', choice: 'high', picked: true, reload: true });
        choose('auto');
        expect([gfx.quality, gfx.reload]).toEqual(['low', true]);
        // and once Auto steps back down to Potato, there's nothing left to reload for
        const { lowAfterLoss } = await graphics();
        lowAfterLoss();
        expect([gfx.quality, gfx.reload]).toEqual(['potato', false]);
        choose('potato');
        expect([gfx.quality, gfx.reload]).toEqual(['potato', false]);
    });
});
