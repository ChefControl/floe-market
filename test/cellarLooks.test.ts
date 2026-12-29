import { buyMod } from './atTheShop';
import { Box3, Mesh, type Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET, RING_DONE, type SaveFixture } from './helpers';

const SUSHI = [...MARKET, 'sushi', ...FLOE_SUSHI];

async function cellar(save: SaveFixture = {})
{
    const game                = await loadGame({ tiles: bought(...SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(5), money: 1e9, ring: RING_DONE, ...save });
    const looks               = await import('../src/cellarLooks');
    const cellarMod           = await import('../src/cellar');
    const plan                = await import('../src/ecs/cellarPlan');
    const kitchen             = await import('../src/ringKitchen');
    const { SPOT, SPOT_WAIT } = await import('../src/spotlight');
    game.run(0.1);

    const shown = (id: 'street' | 'bowls' | 'cellarcrew') =>
    {
        const collectMap = () =>
        {
            const result = [];

            for (const left of looks.looksOf(id).filter(left => left.o.visible))
            {
                result.push(left.from);
            }

            return result;
        };

        return collectMap().sort((first, second) => first - second);
    };

    const buy = (id: 'street' | 'bowls' | 'cellarcrew', count2 = 1) =>
    {
        for (let i = 0; i < count2; i++)
        {
            expect(buyMod(game, id)).toBe(true);
        }

        game.run(0.05);
    };

    return { g: game, looks, cellar: cellarMod, plan, kitchen, shown, buy, SPOT, SPOT_WAIT };
}

const mid = (os: Object3D[]) => os.reduce((vector, object) => vector.add(new Box3().setFromObject(object).getCenter(new Vector3())), new Vector3()).divideScalar(os.length);

const corners = (os: Object3D[]) =>
{
    const out: Vector3[] = [];

    for (const object of os)
    {
        object.updateMatrixWorld(true);
        object.traverseVisible(object2 =>
        {
            if (!(object2 instanceof Mesh))
            {
                return;
            }

            const point  = object2.geometry.attributes.position;
            const count2 = object2.geometry.drawRange.count === Infinity ? point.count : Math.min(point.count, object2.geometry.drawRange.count);

            for (let i = 0; i < count2; i++)
            {
                out.push(new Vector3().fromBufferAttribute(point, i).applyMatrix4(object2.matrixWorld));
            }
        });
    }

    return out;
};

describe('the cellar upgrades\' looks', () =>
{
    it('dresses the arena a level at a time, scrap tin to a tournament dohyo, popping each in', async () =>
    {
        const { g, shown, buy } = await cellar();
        // (the ring of earth and bales, and its tin of salt, are there from the start)
        expect(shown('street')).toEqual([0, 0]);
        buy('street');
        expect(shown('street')).toEqual([0, 0, 1, 1]);
        buy('street', 2);
        // (the tin's down at 3, the sawdust swept up, for plank walls, a walkway, cushions and a salt box; the bulbs stay)
        expect(shown('street')).toEqual([0, 1, 2, 3, 3, 3, 3]);
        buy('street', 5);
        // (and the old ring makes room for the new one)
        expect(shown('street')).toEqual([1, 4, 5, 5, 6, 6, 7, 8]);
        expect(buyMod(g, 'street')).toBe(false); // (that's the last)
    }, 60_000);

    it('swaps the soup square\'s bamboo for its own look, and stops at the fourth level', async () =>
    {
        const { g, cellar: cellar2, shown, buy, SPOT, SPOT_WAIT } = await cellar();
        expect(cellar2.barFrame.visible).toBe(true);
        buy('bowls');
        expect(cellar2.barFrame.visible).toBe(false);
        expect(shown('bowls')).toEqual([1, 1]);
        buy('bowls', 3);
        expect(shown('bowls')).toEqual([3, 4]);
        // a fifth level's no new look, and no close-up (once the last one's over)
        g.run(SPOT_WAIT + SPOT.over + SPOT.hold + SPOT.back + 0.3);
        buy('bowls');
        expect(shown('bowls')).toEqual([3, 4]);
        g.run(1.5);
        expect(g.stage.view.close).toBe(1);
    }, 60_000);

    it('dresses the hires: rags, work clothes, chef whites', async () =>
    {
        const { g, kitchen, buy } = await cellar();
        g.run(1);
        const washer = () => kitchen.crewPerson('washer')!;
        expect(washer().color).toBe(0xD8B65A);
        buy('cellarcrew');
        expect(washer().color).toBe(0x7A6650);
        buy('cellarcrew');
        expect(washer().color).toBe(0x6A7A8C);
        const was = washer();
        buy('cellarcrew', 3);
        expect(washer()).toBe(was); // (walls, hangings and lamps: their clothes stay)
        buy('cellarcrew');
        expect(washer().color).toBe(0xF4F6F8);
        // (and their old clothes are gone)
        expect(was.parent).toBeNull();
        expect(washer().parent).toBeTruthy();
    }, 60_000);

    it('puts each level in the spotlight: the new dohyo, the noren stall, the crest hangings', async () =>
    {
        const { g, looks, buy, SPOT, SPOT_WAIT } = await cellar();
        const { view }                           = g.stage;

        const level = (id: 'street' | 'bowls' | 'cellarcrew', count2: number) =>
        {
            const result = [];

            for (const left of looks.looksOf(id).filter(left => left.from === count2))
            {
                result.push(left.o);
            }

            return result;
        };

        for (const [id, count2] of [['street', 8], ['bowls', 3], ['cellarcrew', 4]] as const)
        {
            // (the levels before it bought first, and their close-up let play out)
            buy(id, count2 - 1);
            g.run(SPOT_WAIT + SPOT.over + SPOT.hold + SPOT.back + 0.4);
            buy(id);
            g.run(SPOT_WAIT + SPOT.over + 0.2);
            expect(view.close).toBeLessThan(1);
            expect(view.focus.distanceTo(mid(level(id, count2)))).toBeLessThan(0.3);
            g.run(SPOT.hold + SPOT.back + 0.2);
        }
    }, 60_000);

    it('shows what a save had bought as it loads, without popping it in or a close-up', async () =>
    {
        const { g, looks, shown, cellar: cellar2, kitchen } = await cellar({ mods: { street: 8, bowls: 6, cellarcrew: 8 } });
        expect(shown('street')).toEqual([1, 4, 5, 5, 6, 6, 7, 8]);
        expect(shown('bowls')).toEqual([3, 4]);
        expect(cellar2.barFrame.visible).toBe(false);
        g.run(2);
        expect(g.stage.view.close).toBe(1);
        expect(kitchen.crewPerson('washer')!.color).toBe(0xF4F6F8);
        // the crew's panelling goes round the hearth room and the cookware shop as well as the prep hall
        const { KITCHEN, CRAFT, PREP } = await import('../src/layout');
        const panels                   = new Box3().setFromObject(looks.looksOf('cellarcrew').find(left => left.from === 8)!.o);
        expect(panels.min.x).toBeLessThan(KITCHEN.x0);
        expect(panels.max.x).toBeGreaterThan(PREP.x0 + 3);
        expect(panels.max.z).toBeGreaterThan(CRAFT.z0 + 2);
    }, 60_000);

    it('keeps clear of the soup square\'s flap and its counters\' bowls, the rice racks\' row and the doorways', async () =>
    {
        const { g, looks, plan, buy } = await cellar();
        buy('bowls', 4);
        buy('cellarcrew', 8);
        buy('street', 8);
        g.run(1); // (popped in)
        const { BAR, FLAP, BAR_PLACES, machineAt, MAX_MACHINES } = plan;
        const { CY }                                             = await import('../src/cellar');
        const { DOORS, PREP }                                    = await import('../src/layout');

        const all = (id: 'street' | 'bowls' | 'cellarcrew') =>
        {
            const result = [];

            for (const left of looks.looksOf(id).filter(left => left.o.visible))
            {
                result.push(left.o);
            }

            return result;
        };

        const flap = new Box3(new Vector3(BAR.x0 - 0.05, CY + 0.05, FLAP.z0), new Vector3(BAR.x0 + BAR.d + 0.05, CY + BAR.top + 1.1, FLAP.z1 - 0.2));
        // where the bowls are set out on the counters
        const places = BAR_PLACES.map(point => new Box3(new Vector3(point.x - 0.04, CY + BAR.top, point.z - 0.04), new Vector3(point.x + 0.04, CY + BAR.top + 0.2, point.z + 0.04)));
        // the row the rice racks are built along, as tall as they stand
        const point  = machineAt('rice', 0);
        const second = machineAt('rice', MAX_MACHINES - 1);
        const racks  = new Box3(new Vector3(point.x - 0.5, CY + 0.02, point.z - 0.35), new Vector3(second.x + 0.5, CY + 1.4, point.z + 0.35));
        // every doorway, to a doorframe's height (the floors lie under them)
        const doors = DOORS.map(distance => new Box3(new Vector3(distance.x0, CY + 0.05, distance.z0), new Vector3(distance.x1, CY + 2.0, distance.z1)));
        const pts   = corners([...all('bowls'), ...all('cellarcrew'), ...all('street')]);
        expect(pts.length).toBeGreaterThan(1000);

        for (const box of [flap, ...places, racks, ...doors])
        {
            expect(pts.filter(vector => box.containsPoint(vector))).toEqual([]);
        }

        expect(PREP.x0).toBeLessThan(point.x);
    }, 60_000);
});
