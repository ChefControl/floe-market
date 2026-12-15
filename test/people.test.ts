import { Box3, BoxGeometry, Mesh, SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Person } from '../src/characters';
import { bought, loadGame } from './helpers';

const characters = () => import('../src/characters');

const pieces = (person: Person, geo: unknown) => person.worn().filter(piece => piece.geo === geo);

describe('people', () =>
{
    it('have hands and shoes on their arms and legs, and ears and a nose', async () =>
    {
        const game              = await loadGame({ season: 1 });
        const { Person, LIMBS } = await characters();

        for (const look of ['parka', 'fancy', 'chef', 'farmer', 'waiter'] as const)
        {
            const person = new Person(0x5B8DEF, look);
            expect(pieces(person, LIMBS.shoe)).toHaveLength(2);
            expect(pieces(person, LIMBS.hand).filter(piece => piece.c === person.style.skin)).toHaveLength(2);
            // two ears either side of the head, and a nose on the front of it
            const head = person.worn().filter(piece => piece.o.userData.own && piece.geo !== game.render.G.head && piece.o.position.y > 1);
            expect(head.map(piece => Math.sign(Math.round(piece.o.position.x * 100))).sort()).toEqual([-1, 0, 1]);
        }

        const farmer = new Person(0x7A9E3B, 'farmer');
        expect(pieces(farmer, LIMBS.boot)).toHaveLength(2); // wellies, all year
        expect(pieces(farmer, LIMBS.trouser).every(piece => piece.c === 0x3D5A80)).toBe(true);
        game.run(0.1);
    });

    it('dresses the parka with a zip and pockets, and suits and chefs with buttons', async () =>
    {
        await loadGame();
        const { Person, shade } = await characters();
        const parka             = new Person(0x5B8DEF);
        expect(parka.worn().filter(piece => piece.c === shade(0x5B8DEF, 0.86))).toHaveLength(2); // pockets
        expect(parka.worn().some(piece => piece.c === shade(0x5B8DEF, 0.68))).toBe(true);
        const chef = new Person(0xF4F6F8, 'chef');
        expect(chef.worn().filter(piece => piece.c === 0xB8C0C8)).toHaveLength(6);
        const suit = new Person(0x22303C, 'fancy');
        expect(suit.worn().filter(piece => piece.c === shade(0x22303C, 0.72))).toHaveLength(2); // lapels
    });

    it('walks with both feet on the ground, the body dipping and leaning into the stride', async () =>
    {
        const game                   = await loadGame();
        const { Person, animPerson } = await characters();
        const person                 = new Person(0x5B8DEF);
        game.render.scene.add(person);
        const foot  = new Vector3();
        let lowest  = Infinity;
        let  dipped = 0;

        for (let i = 0; i < 60; i++)
        {
            animPerson({ person, moving: true, dt: 1 / 60, carrying: false });
            person.updateMatrixWorld(true);
            const ys = person.legs.map(group => group.localToWorld(foot.set(0, -0.3, 0)).y);
            lowest = Math.min(lowest, ...ys);
            expect(Math.abs(Math.min(...ys))).toBeLessThan(0.012); // one foot or the other is always down
            dipped = Math.min(dipped, person.body.position.y);
        }

        expect(lowest).toBeGreaterThan(-0.02);
        expect(dipped).toBeLessThan(-0.04);
        expect(person.body.rotation.x).toBeGreaterThan(0.04);
        animPerson({ person, moving: false, dt: 1, carrying: false });
        expect(person.body.position.y).toBeCloseTo(0);
    });

    it('breathes standing still, out of step with the person next to them', async () =>
    {
        await loadGame();
        const { Person, animPerson } = await characters();
        const person                 = new Person(0x5B8DEF);
        const  second                = new Person(0x5B8DEF);
        const seen                   = new Set<string>();

        for (let i = 0; i < 90; i++)
        {
            animPerson({ person, moving: false, dt: 1 / 60, carrying: false });
            animPerson({ person: second, moving: false, dt: 1 / 60, carrying: false });
            seen.add(person.body.scale.y.toFixed(3));

            if (i === 45)
            {
                expect(person.body.scale.y).not.toBeCloseTo(second.body.scale.y, 4);
            }
        }

        expect(seen.size).toBeGreaterThan(10);
    });

    it("never touches the game's luck, however many people it dresses or the seasons change them", async () =>
    {
        await loadGame();
        const { Person }    = await characters();
        const { crowd }     = await import('../src/wardrobe');
        const { setSeason } = await import('../src/season');
        const patch         = new Mesh(new BoxGeometry(0.1, 0.1, 0.02));
        const { makeSled }  = await characters();
        const sled          = makeSled(0x7A6FF0, 0x5B8DEF);
        (await import('../src/render')).scene.add(sled);
        const random = vi.spyOn(Math, 'random');
        random.mockClear(); // (the tests' seeded luck is a spy already, with the game's loading on it)
        const person = new Person(0x5B8DEF, 'parka', crowd());
        new Person(0xF4F6F8, 'chef');
        new Person(0x22303C, 'fancy', crowd());
        person.restyle(0xFF6B4A, crowd());
        person.headband(0xF7D038);
        const chef = new Person(0xF4F6F8, 'chef');
        chef.toque({ level: 3 });
        chef.standStill();
        chef.toque({ level: 1 });
        person.sew(patch);
        person.baked();
        setSeason({ index: 2 });
        expect(random).not.toHaveBeenCalled();
        expect(Math.random).toBe(random); // and puts the game's own back
    });

    it('lets go of the clothes nobody is wearing any more, so a long game does not fill a phone', async () =>
    {
        const game                  = await loadGame();
        const { Person, bakesKept } = await characters();
        const { crowd }             = await import('../src/wardrobe');
        game.run(6); // a sweep, to start from what's worn now
        const start   = bakesKept();
        const crowdOf = Array.from({ length: 20 }, () => new Person(0x5B8DEF, 'parka', crowd()));
        game.render.scene.add(...crowdOf);
        // (one each: someone who moves is drawn as one)
        expect(bakesKept()).toBeGreaterThan(start + 15);
        game.run(6);
        const worn = bakesKept();
        expect(worn).toBeGreaterThan(start + 15); // still worn
        game.render.scene.remove(...crowdOf);
        game.run(6);
        expect(bakesKept()).toBeLessThan(worn - 15);
        // and someone who comes back is drawn as before
        game.render.scene.add(crowdOf[0]);
        expect(crowdOf[0].worn().length).toBeGreaterThan(10);
    });

    it('packs each person small: no texture coordinates, and a byte for each colour and normal', async () =>
    {
        await loadGame();
        const { Person } = await characters();
        const person     = new Person(0x5B8DEF);
        const shell      = person.body.children.find(object => object instanceof Mesh && object.castShadow && object.geometry.attributes.position) as Mesh;
        const first      = shell.geometry.attributes;
        expect(first.uv).toBeUndefined();
        expect(first.color.array).toBeInstanceOf(Uint8Array);
        expect(first.normal.array).toBeInstanceOf(Int8Array);
        expect([first.color.normalized, first.normal.normalized]).toEqual([true, true]);
    });

    const jointOf = (person: Person) => person.body.children.find((object): object is SkinnedMesh => object instanceof SkinnedMesh && object.visible)!;

    it('draws someone who moves in one mesh, each corner hung from the body, an arm or a leg, swung by its pivot', async () =>
    {
        const game                          = await loadGame();
        const { Person, animPerson, LIMBS } = await characters();
        const person                        = new Person(0x5B8DEF);
        game.render.scene.add(person);
        const j     = jointOf(person);
        const  geo  = j.geometry;
        const  bone = geo.attributes.skinIndex;
        const  pos  = geo.attributes.position;
        expect(geo.attributes.skinWeight.normalized).toBe(true);
        const used = new Set<number>();

        for (let i = 0; i < bone.count; i++)
        {
            used.add(bone.getX(i));
        }

        expect([...used].sort()).toEqual([0, 1, 2, 3, 4]);

        // the hands hang from the arms and the shoes from the legs, each kept in its own pivot's space
        const collectMap = (): Iterable<number> | null | undefined =>
        {
            const result = [];

            for (const piece of person.worn().filter(piece => piece.geo === LIMBS.hand))
            {
                result.push(piece.bone);
            }

            return result;
        };

        expect(new Set(collectMap())).toEqual(new Set([1, 2]));

        const collectMap2 = () =>
        {
            const result = [];

            for (const piece of person.worn().filter(piece => piece.geo === LIMBS.shoe))
            {
                result.push(piece.bone);
            }

            return result;
        };

        expect(collectMap2().sort()).toEqual([3, 4]);
        // walking: a corner of the left arm is where its pivot puts it now
        animPerson({ person, moving: true, dt: 0.1, carrying: false });
        game.render.scene.updateMatrixWorld();
        j.skeleton.update();
        const i    = Array.from({ length: bone.count }, (_, factor) => factor).find(factor => bone.getX(factor) === 1)!;
        const want = new Vector3().fromBufferAttribute(pos, i).applyMatrix4(person.arms[0].matrix);
        const got  = j.getVertexPosition(i, new Vector3());
        expect(got.distanceTo(want)).toBeLessThan(1e-5);
        expect(got.distanceTo(new Vector3().fromBufferAttribute(pos, i))).toBeGreaterThan(0.05);
        game.render.scene.remove(person);
    });

    it('sends where their arms and legs are to the graphics chip only when one has moved, and lets it go once they have', async () =>
    {
        const game                   = await loadGame();
        const { Person, animPerson } = await characters();
        const person                 = new Person(0x5B8DEF);
        game.render.scene.add(person);
        const j    = jointOf(person);
        const  tex = j.skeleton.boneTexture!;

        const  frame = (moving: boolean) =>
        {
            animPerson({ person, moving, dt: 1 / 60, carrying: false });
            game.render.scene.updateMatrixWorld();
            j.skeleton.update();
        };

        frame(false);
        const version2 = tex.version;

        // standing and breathing: the body rises and falls, the arms and legs hang as they were
        for (let i = 0; i < 30; i++)
        {
            frame(false);
        }

        expect(tex.version).toBe(version2);
        frame(true);
        expect(tex.version).toBeGreaterThan(version2);
        // gone home: the sweep lets the graphics chip's copy go (sent again if they come back)
        const gone = vi.fn();
        tex.addEventListener('dispose', gone);
        game.render.scene.remove(person);
        game.run(6);
        expect(gone).toHaveBeenCalledOnce();
        expect(j.skeleton.boneTexture).toBe(tex);
    });

    it('casts their shadow from the same mesh: the pieces that cast one, and on Low in the cellar only the body\'s', async () =>
    {
        await loadGame();
        const { Person } = await characters();
        const person     = new Person(0x5B8DEF, 'hooligan');
        const j          = jointOf(person);
        const  geo       = j.geometry;

        const count = (callback: (piece: ReturnType<Person['worn']>[number]) => boolean) =>
        {
            const selected = person.worn().filter(callback);

            return selected.reduce((total, piece) => total + piece.geo.index!.count, 0);
        };

        const shadow = () =>
        {
            j.onBeforeShadow(null!, null!, null!, null!, geo, null!, null!);
            const radius = [geo.drawRange.start, geo.drawRange.count];
            j.onAfterShadow(null!, null!, null!, null!, geo, null!, null!);

            return radius;
        };

        const limb   = (width: { bone: number }) => width.bone >= 1 && width.bone <= 4;
        const off    = count(piece => !piece.o.castShadow && !limb(piece));
        const  limbs = count(limb);
        expect(person.worn().some(piece => limb(piece) && !piece.o.castShadow)).toBe(true);
        expect(off).toBeGreaterThan(0);
        expect(shadow()).toEqual([off, Infinity]);
        expect([geo.drawRange.start, geo.drawRange.count]).toEqual([0, Infinity]);
        expect(geo.index!.count - off).toBe(count(piece => piece.o.castShadow || limb(piece)));
        person.limbShadows = false;
        expect(shadow()).toEqual([off + limbs, Infinity]);
    });

    it('wears a toque and a headband in the same mesh: the toque grows and the headband pops in by what they hang from', async () =>
    {
        const game       = await loadGame();
        const { Person } = await characters();
        const chef       = new Person(0xF4F6F8, 'chef');
        game.render.scene.add(chef);
        const j    = jointOf(chef);
        const  was = j.geometry;
        const  top = () => new Box3().setFromObject(chef).max.y;
        expect(chef.body.children.filter(object => object instanceof Mesh && object.visible)).toEqual([j]);
        const low = top();
        chef.toque({ level: 2 });
        expect(j.geometry).toBe(was); // nothing baked again
        chef.updateMatrixWorld(true);
        expect(top() - low).toBeCloseTo(2 * 0.06 * chef.style.height, 3);
        // (the puff squashed as a piece, so its normals turn as they should; only moved by what it hangs from)
        expect(chef.worn().find(piece => piece.bone === 6)!.o.scale.toArray()).toEqual([0.25, 0.16, 0.25]);

        const collectMap3 = (): number[] =>
        {
            const result = [];

            for (const object of chef.body.children.filter(object => object.position.y > 1.2))
            {
                result.push(object.scale.x);
            }

            return result;
        };

        expect(collectMap3()).toEqual([0.19, 1]);

        // on Low in the cellar, the toque's band casts no shadow, as the slight mesh of its own it was; the puff does
        const collectReduce = () =>
        {
            const selected = chef.worn().filter(piece => piece.bone === 5);

            return selected.reduce((total, piece) => total + piece.geo.index!.count, 0);
        };

        const geo   = j.geometry;
        const  band = collectReduce();
        chef.limbShadows = false;
        j.onBeforeShadow(null!, null!, null!, null!, geo, null!, null!);
        const from = geo.drawRange.start;
        chef.limbShadows = true;
        j.onBeforeShadow(null!, null!, null!, null!, geo, null!, null!);
        j.onAfterShadow(null!, null!, null!, null!, geo, null!, null!);

        const collectReduce2 = () =>
        {
            const selected = chef.worn().filter(piece => piece.bone >= 1 && piece.bone <= 4);

            return selected.reduce((total, piece) => total + piece.geo.index!.count, 0);
        };

        expect(from - geo.userData.casts).toBe(band + collectReduce2());
        // and its shadow drawn with a depth material of its own (none shared with what isn't skinned)
        expect(j.customDepthMaterial).toBeDefined();
        chef.headband(0xC0392B);
        expect(chef.bandOn).toBe(0xC0392B);
        expect(chef.worn().filter(piece => piece.bone === 7 && piece.c === 0xC0392B)).toHaveLength(3);
        chef.band!.scale.setScalar(0.01); // (popping in, pop.ts)
        expect(j.geometry.attributes.skinIndex.array).toContain(7);
        chef.headband(null);
        expect(chef.bandOn).toBeNull();
        expect(chef.band!.visible).toBe(false);
        expect(chef.worn().some(piece => piece.bone === 7)).toBe(false);
        // a patch sewn on (a hire's uniform, cellarLooks.ts) is in with the rest, and stays through a change of clothes
        const patch = new Mesh(new BoxGeometry(0.1, 0.09, 0.02), game.render.mat(0x5E4E3C));
        chef.sew(patch);
        expect(chef.worn().some(piece => piece.o === patch && piece.c === 0x5E4E3C)).toBe(true);
        chef.redress();
        expect(chef.worn().some(piece => piece.o === patch)).toBe(true);
        expect(patch.parent).toBeNull();
        game.render.scene.remove(chef);
    });

    it("pleats the sushi chefs' and cooks' toques on High, in with the rest of them, and puts the plain one back on Low", async () =>
    {
        const game       = await loadGame({ tiles: bought('sushi') });
        const { Person } = await characters();
        const { choose } = await import('../src/graphics');
        const { G }      = game.render;
        const  { sushi } = game.restaurant;
        const toque      = (person: Person) => [5, 6].map(second => person.worn().find(piece => piece.bone === second)!.geo);
        const chefs      = [...sushi.chefs.map(chef2 => chef2.g), ...sushi.cooks.map(cook => cook.g)];
        expect(chefs).toHaveLength(3);
        const [band, puff] = toque(chefs[0]);
        expect([band, puff]).not.toContain(G.cyl);
        expect([band, puff]).not.toContain(G.sphere);

        for (const point of chefs)
        {
            expect(toque(point)).toEqual([band, puff]);
        }

        // (anyone else in whites keeps the plain one: the cellar's cook)
        expect(toque(new Person(0xF4F6F8, 'chef'))).toEqual([G.cyl, G.sphere]);
        choose('low');

        for (const chef2 of chefs)
        {
            expect(toque(chef2)).toEqual([G.cyl, G.sphere]);
        }

        choose('high');

        for (const chef3 of chefs)
        {
            expect(toque(chef3)).toEqual([band, puff]);
        }
    });

    it('boxes someone drawn as one where they stand: an arm held out reaches further', async () =>
    {
        const game       = await loadGame();
        const { Person } = await characters();
        const person     = new Person(0x5B8DEF);
        game.render.scene.add(person);
        game.render.scene.updateMatrixWorld();
        const box  = () => new Box3().setFromObject(person);
        const down = box();
        expect(down.max.y).toBeGreaterThan(1.1);
        expect(down.min.y).toBeLessThan(0.05);
        person.arms[0].rotation.z = -1.5; // (the left arm, out to the side)
        person.updateMatrixWorld(true);
        expect(box().min.x).toBeLessThan(down.min.x - 0.15);
        game.render.scene.remove(person);
    });
});
