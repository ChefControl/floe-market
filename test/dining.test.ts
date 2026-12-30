import type { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGame } from './helpers';

const WIDTH  = 1.5;
const HEIGHT = 0.4;

describe("Mama's dining hall", () =>
{
    it('sends a bowl straight up through the slot, back to the belt, and round to where it came in', async () =>
    {
        await loadGame();
        const { Vector3 }                      = await import('three');
        const { along, CHUTE, LAP }            = await import('../src/diningRoom');
        const { RISE }                         = await import('../src/ecs/cellarPlan');
        const [start, inSlot, onBelt, lapDone] = [0, CHUTE * 0.4, CHUTE, CHUTE + LAP].map(distance => along(distance, new Vector3()));
        expect(inSlot.x).toBeCloseTo(RISE.x);
        expect(inSlot.z).toBeCloseTo(RISE.z);
        expect(inSlot.y).toBeGreaterThan(start.y);
        expect(onBelt.y - start.y).toBeCloseTo(0.3);
        expect(onBelt.z).toBeLessThan(RISE.z);
        expect(lapDone.distanceTo(onBelt)).toBeCloseTo(0);
    });

    it("fills a model's empty sheet with the game's own writing, corner to corner", async () =>
    {
        await loadGame();
        const { Group, PlaneGeometry, Mesh: SolidMesh } = await import('three');
        const { woodenName, writeOn }                   = await import('../src/dining/words');
        const model                                     = new Group();
        const sheet                                     = new SolidMesh(new PlaneGeometry(WIDTH, HEIGHT).translate(WIDTH, 0, 0));
        sheet.name = 'name';
        sheet.geometry.attributes.uv.array.fill(0.5);
        model.add(sheet);
        writeOn(model, woodenName());
        const picture = Array.from((model.children[0] as Mesh).geometry.attributes.uv.array, value => Math.round(value));
        expect(picture).toEqual([0, 1, 1, 1, 0, 0, 1, 0]);
    });

    it('tapes no table that is a crate when it reopens', async () =>
    {
        await loadGame();
        const { TAPED }        = await import('../src/dining/ruin');
        const { CRATE_TABLES } = await import('../src/dining/hall');
        expect(TAPED.filter(table => CRATE_TABLES.includes(table))).toEqual([]);
    });
});
