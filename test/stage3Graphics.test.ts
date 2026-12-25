import { cellarRules } from './cellarRules';
import { BoxGeometry, type InstancedMesh, Mesh, type Object3D, type PointLight } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET, type SaveFixture } from './helpers';
import { withPeople } from './peopleShapes';

const SUSHI = [...MARKET, 'sushi', ...FLOE_SUSHI];

const shown = (object: Object3D) =>
{
    for (let point: Object3D | null = object; point; point = point.parent)
    {
        if (!point.visible)
        {
            return false;
        }
    }

    return true;
};

function seeded(seed: number)
{
    return () =>
    {
        seed = seed + 0x6D2B79F5 | 0;
        let time = Math.imul(seed ^ seed >>> 15, 1 | seed);
        time = time + Math.imul(time ^ time >>> 7, 61 | time) ^ time;

        return ((time ^ time >>> 14) >>> 0) / 4294967296;
    };
}

async function cellar(other: 'potato' | 'low' | 'high', save: SaveFixture = {})
{
    const get = Storage.prototype.getItem;
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string)
    {
        return key === 'floe-market-graphics' ? other : get.call(this, key);
    });
    const game = await loadGame({
        tiles:   bought(...SUSHI, 'dohyo'), fugu:    2, level:   1, reviews: Array(20).fill(5),
        ring:    { beaten: 2, lines: { mush: { n: 1 } }, den: { book: true, way: true, door: true } }, ...save,
    });
    spy.mockRestore();
    const [cellarMod, graphics, family, levelCull, render, plan] = await Promise.all([
        import('../src/cellar'), import('../src/graphics'), import('../src/family'), import('../src/levelCull'), import('../src/render'),
        import('../src/ecs/cellarPlan'),
    ]);

    const draw = () =>
    {
        const point                = game.standing;
        const { camera, sun, OFF } = render;
        camera.position.copy(point).add(OFF);
        camera.lookAt(point);
        camera.updateMatrixWorld();
        sun.target.position.copy(point);
        render.scene.updateMatrixWorld();
        levelCull.hideAbove()();
    };

    return { g: game, cellar: cellarMod, graphics, family, levelCull, render, plan, draw };
}

describe('stage 3, Low and High', () =>
{
    // (four games loaded, a few seconds each under coverage on CI: more time than the usual 15 s, here and below)
    it("builds the cellar off the game's luck: the same luck is left whichever graphics the device has", async () =>
    {
    // (loaded once first, so what's made the first time anything's loaded, three.js' own, is made before both)
        await cellar('low');
        const luck = vi.spyOn(Math, 'random').mockImplementation(seeded(1));
        await cellar('high');
        const high = [Math.random(), Math.random()];
        luck.mockImplementation(seeded(1));
        await cellar('low');
        expect([Math.random(), Math.random()]).toEqual(high);
    }, 60_000);

    it('lights the cellar with all fourteen lamps on High, four standing in for the nearest on Low, and two on Potato', async () =>
    {
        const { cellar: cellar2, graphics, draw, render } = await cellar('high');

        const shownLights = () =>
        {
            let count2 = 0;
            cellar2.cellar.parent!.traverseVisible(object =>
            {
                if ((object as PointLight).isPointLight && object.parent && shown(object))
                {
                    count2++;
                }
            });

            return count2;
        };

        expect(cellar2.lights.every(pointLight => pointLight.visible)).toBe(true);
        expect(cellar2.standIns.every(pointLight => !pointLight.visible)).toBe(true);
        const onHigh = shownLights();
        graphics.choose('low');
        draw();
        expect(cellar2.lights.every(pointLight => !pointLight.visible)).toBe(true);
        expect(cellar2.standIns.every(pointLight => pointLight.visible)).toBe(true);
        expect(shownLights()).toBe(onHigh - cellar2.lights.length + 4);

        // each stands in for one of the lit lamps: its colour, reach and place, all the way faded in on the first frame
        for (const standIn of cellar2.standIns)
        {
            const pointLight = cellar2.lights.find(x => x.position.equals(standIn.position))!;
            expect(pointLight.intensity).toBeGreaterThan(0);
            expect([standIn.color.getHex(), standIn.distance, standIn.intensity]).toEqual([pointLight.color.getHex(), pointLight.distance, pointLight.intensity]);
        }

        // Potato: two of them, for two of those four
        const four = cellar2.standIns.map(pointLight2 => pointLight2.position.toArray().join());
        graphics.choose('potato');
        draw();
        expect(cellar2.standIns.map(pointLight2 => pointLight2.visible)).toEqual([true, true, false, false]);
        expect(shownLights()).toBe(onHigh - cellar2.lights.length + 2);

        for (const pointLight2 of cellar2.standIns.slice(0, 2))
        {
            expect(pointLight2.intensity).toBeGreaterThan(0);
            expect(four).toContain(pointLight2.position.toArray().join());
        }

        const two = cellar2.standIns.slice(0, 2).map(pointLight3 => pointLight3.position.toArray().join()).sort();
        const at  = render.sun.target.position.clone();
        const far = cellar2.lights.filter(pointLight3 => pointLight3.intensity > 0)
            .sort((first, second) => second.position.distanceTo(at) - first.position.distanceTo(at))[0].position;

        for (const to of [far, at])
        {
            for (let i = 0; i < 30; i++)
            {
                cellar2.updLamps({ x: to.x, z: to.z }, 0.1);
            }

            expect(cellar2.standIns.slice(2).map(pointLight3 => pointLight3.intensity)).toEqual([0, 0]);

            for (const pointLight3 of cellar2.standIns.slice(0, 2))
            {
                const pointLight4 = cellar2.lights.find(x => x.position.equals(pointLight3.position))!;
                expect(pointLight3.intensity).toBe(pointLight4.intensity);
            }
        }

        expect(cellar2.standIns.slice(0, 2).map(pointLight5 => pointLight5.position.toArray().join()).sort()).toEqual(two);
        graphics.choose('high');
        expect(cellar2.lights.every(pointLight5 => pointLight5.visible)).toBe(true);
        expect(cellar2.standIns.every(pointLight5 => !pointLight5.visible)).toBe(true);
    }, 30_000);

    it("keeps the figures small: each corner once, normals and colours in bytes, and none of High's on Potato", async () =>
    {

        const figures = (colors: typeof import('../src/cellar')) =>
        {
            const out: Mesh[] = [];
            const seen        = new Set<unknown>();
            let bytes         = 0;
            let floats        = 0;
            colors.cellar.traverse(object =>
            {
                const mesh = object as Mesh;

                if (!mesh.isMesh || !mesh.userData.baked || !mesh.userData.noBatch)
                {
                    return;
                }

                out.push(mesh);

                if (seen.has(mesh.geometry))
                {
                    return;
                }

                seen.add(mesh.geometry);

                for (const bufferAttribute of Object.values(mesh.geometry.attributes))
                {
                    bytes += (bufferAttribute.array as ArrayLike<number> & { byteLength: number }).byteLength;
                }

                bytes += mesh.geometry.index?.array.byteLength ?? 0;
                floats += (mesh.geometry.index?.count ?? 0) * 36;
            });

            return { out, bytes, floats };
        };

        const { cellar: cellar2 }    = await cellar('low');
        const { out, bytes, floats } = figures(cellar2);
        expect(out.length).toBeGreaterThan(100);

        for (const mesh of out)
        {
            const geometry2 = mesh.geometry;
            expect(geometry2.index).not.toBeNull();
            expect([geometry2.attributes.normal.array.constructor, geometry2.attributes.color.array.constructor]).toEqual([Int8Array, Uint8Array]);
            expect(geometry2.attributes.position.count).toBeLessThan(geometry2.index!.count);

            if (mesh.castShadow)
            {
                const own = geometry2.drawRange.count;
                expect(own).toBeLessThan(geometry2.index!.count);
                mesh.onBeforeShadow(null!, null!, null!, null!, geometry2, null!, null!);
                expect([geometry2.drawRange.start, geometry2.drawRange.count]).toEqual([own, Infinity]);
                mesh.onAfterShadow(null!, null!, null!, null!, geometry2, null!, null!);
                expect([geometry2.drawRange.start, geometry2.drawRange.count]).toEqual([0, own]);
            }
        }

        expect(bytes).toBeLessThan(floats * 0.25);
        // Potato: High's copies hold no shapes
        const potato = figures((await cellar('potato')).cellar);
        expect(potato.bytes).toBeLessThan(bytes * 0.7);
        const emptied = potato.out.filter(mesh2 => !mesh2.geometry.attributes.position.count);
        expect(emptied.length).toBeGreaterThan(out.length * 0.4);
        // (and no hook on their shadows: the hooks hold the merged shape, kit.ts letGo)
        const { onBeforeShadow, onAfterShadow } = Mesh.prototype;
        expect(emptied.filter(mesh2 => mesh2.onBeforeShadow !== onBeforeShadow || mesh2.onAfterShadow !== onAfterShadow)).toEqual([]);
    }, 60_000);

    it('casts no shadow from the small things or the fans on Low, and every one of them again on High', async () =>
    {
        const { cellar: cellar2, graphics, g, render } = await cellar('high');

        const casters = () =>
        {
            let count2 = 0;
            cellar2.cellar.traverse(object =>
            {
                if ((object as Mesh).isMesh && (object as Mesh).castShadow)
                {
                    count2++;
                }
            });

            return count2;
        };

        const slight = () =>
        {
            let count2 = 0;
            cellar2.cellar.traverse(object =>
            {
                if (object.userData.slight)
                {
                    count2++;
                }
            });

            return count2;
        };

        // someone down there drawn as one (characters.ts): their arms and legs, as slight as anything, cast with the body's
        const { Person } = await import('../src/characters');
        const hire       = new Person(0x8E6BB5);
        cellar2.cellar.add(hire);
        const onHigh = casters();
        expect(slight()).toBe(0);
        graphics.choose('low');
        expect(slight()).toBeGreaterThan(20);
        expect(casters()).toBe(onHigh - slight());
        expect(hire.limbShadows).toBe(false);
        graphics.choose('high');
        expect(slight()).toBe(0);
        expect(casters()).toBe(onHigh);
        expect(hire.limbShadows).toBe(true);
        hire.removeFromParent();
        await withPeople();
        // a boss's crowd: their shadows from a plainer copy on High (after their own shape), none on Low
        const { ringGong } = await cellarRules();
        ringGong();
        g.run(8);

        const fans = () =>
        {
            const out: InstancedMesh[] = [];
            render.scene.traverse(object =>
            {
                if ((object as InstancedMesh).isInstancedMesh && object.userData.casts !== undefined)
                {
                    out.push(object as InstancedMesh);
                }
            });

            return out;
        };

        expect(fans().length).toBeGreaterThan(0);
        const casting = fans().filter(instancedMesh => instancedMesh.userData.casts);
        expect(casting.every(instancedMesh => instancedMesh.castShadow && instancedMesh.userData.shadowFrom === instancedMesh.geometry.drawRange.count)).toBe(true);
        expect(casting.every(instancedMesh => instancedMesh.geometry.attributes.position.count > instancedMesh.userData.shadowFrom)).toBe(true);
        // (the trim, the small things on them, never casts)
        expect(fans().filter(instancedMesh => !instancedMesh.userData.casts).every(instancedMesh => !instancedMesh.castShadow)).toBe(true);

        const mats = (shirts: boolean) =>
        {
            const collectMap = () =>
            {
                const result = [];

                for (const instancedMesh of fans().filter(instancedMesh => !!instancedMesh.instanceColor === shirts))
                {
                    result.push(instancedMesh.material);
                }

                return result;
            };

            return new Set(collectMap());
        };

        expect([mats(true).size, mats(false).size]).toEqual([1, 1]);
        expect([...mats(true), ...mats(false)]).not.toContain(render.painted);
        expect([...mats(true)][0]).not.toBe([...mats(false)][0]);
        graphics.choose('low');
        g.run(0.5);
        expect(fans().every(instancedMesh => !instancedMesh.castShadow)).toBe(true);
        // Potato looks the same to them as Low: nothing's made again between the two
        const onLow = fans();
        graphics.choose('potato');
        g.run(0.5);
        expect(fans().length === onLow.length && fans().every((instancedMesh, i) => instancedMesh === onLow[i])).toBe(true);
    }, 30_000);

    it("doesn't sweep the small things' shadows on Potato, which casts none, and catches up on the change to Low", async () =>
    {
        const { cellar: cellar2, graphics } = await cellar('potato');
        const crumb                         = new Mesh(new BoxGeometry(0.04, 0.04, 0.04));
        crumb.castShadow = true;
        crumb.position.set(cellar2.RING.x, cellar2.CY, cellar2.RING.z);
        cellar2.cellar.add(crumb);

        for (let time = 0; time < 5; time += 0.1)
        {
            cellar2.updLamps(cellar2.RING, 0.1);
        } // (each frame the player's down there)

        expect(crumb.castShadow).toBe(true);
        graphics.choose('low');
        expect([crumb.castShadow, crumb.userData.slight]).toEqual([false, true]);
    }, 30_000);

    it("draws the Undertow's figures finer on High and a notch plainer on Low, each in a few meshes, the same pose", async () =>
    {
        const { family, graphics } = await cellar('high');
        const eddie                = family.family.eddie;

        const meshes = (other: 'low' | 'high') =>
        {
            graphics.choose(other);
            const out: Mesh[] = [];
            eddie.traverse(object =>
            {
                if ((object as Mesh).isMesh && shown(object))
                {
                    out.push(object as Mesh);
                }
            });

            return out;
        };

        const tris = (ms: Mesh[]) => ms.reduce((total, mesh) => total + Math.min(mesh.geometry.drawRange.count, mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3, 0);
        const high = meshes('high');
        const low  = meshes('low');
        // (each moving part merged: a handful of meshes, on either)
        expect(high.length).toBeLessThan(20);
        expect(low.length).toBe(high.length);
        // High's has the finer pieces Low's hasn't; both far fewer triangles than a ball of 252 for every piece
        expect(tris(high)).toBeGreaterThan(tris(low));
        expect(tris(high)).toBeLessThan(12000);

        // and each casts its shadow from a plainer copy after its own triangles
        for (const mesh of [...high, ...low].filter(x => x.castShadow && x.userData.noBatch))
        {
            expect(mesh.geometry.index!.count).toBeGreaterThan(mesh.geometry.drawRange.count);
        }
    }, 30_000);

    it('dresses the wrestlers finer on High only: ears, a nose, toes, thumbs', async () =>
    {
        const { graphics }     = await cellar('high');
        const { RikishiModel } = await import('../src/rikishi');
        const rikishiModel     = new RikishiModel(0xE0552F);

        const visible = () =>
        {
            let count2 = 0;
            rikishiModel.traverse(object =>
            {
                if ((object as Mesh).isMesh && shown(object))
                {
                    count2++;
                }
            });

            return count2;
        };

        const onHigh = visible();
        graphics.choose('low');
        expect(visible()).toBeLessThan(onHigh);
        graphics.choose('high');
        expect(visible()).toBe(onHigh);
    }, 30_000);

    it("fits the sun's shadows to the floor on screen down here, and puts its box back up top", async () =>
    {
        const { levelCull, draw, g, plan, cellar: cellar2 } = await cellar('high');
        const up                                            = levelCull.shadowBox();
        g.standing.set(plan.BAR_PAD.x, cellar2.CY, plan.BAR_PAD.z);
        g.run(1);
        draw();
        const down = levelCull.shadowBox();
        expect(down).not.toEqual(up);
        // (narrower than the square across the world it was: as wide as the screen's strip of floor)
        expect(down.right - down.left).toBeLessThan(up.right - up.left);
        // the Undertow's figures, off screen from the bar, cast no shadow; in the club, the ones in sight do
        const casting = levelCull.figuresCasting();
        const { DEN } = await import('../src/layout');
        g.standing.set((DEN.x0 + DEN.x1) / 2, cellar2.CY, (DEN.z0 + DEN.z1) / 2 + 2);
        g.run(2);
        draw();
        expect(levelCull.figuresCasting()).toBeGreaterThan(casting);
    }, 30_000);
});
