// The fans at a fight, who are all drawn from a few looks: their two arms are each other's mirror image.
import { type InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { withPeople } from './peopleShapes';
import { ring } from './stage3Ring';

type Look = NonNullable<typeof import('../src/fanPaths').fanPathsState.looks>[number];

const HANGING  = 0;
const CHEERING = -2.7;
const WAVE     = 0.25;

async function crowd()
{
    const { g: game, fight } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } } } });
    await withPeople();
    const { fans }          = await import('../src/fanSeats');
    const { fanPathsState } = await import('../src/fanPaths');
    const { updSwarm }      = await import('../src/swarm');
    game.runUntil(() => [...fans.values()].some(fan => fan.t > 0), 20);
    const { bout } = fight.currentFight();

    bout.fed = bout.came;

    // All fed, so all have a seat, and on their feet in it: arms down, or up.
    function stand({ cheering }: { cheering: boolean })
    {
        bout.phase = cheering ? 'fight' : 'prep';
        bout.t = 1;
        updSwarm(0);

        for (const fan of fans.values())
        {
            Object.assign(fan, { way: [], t: 1, routed: true, out: false, react: 0, sit: 0, beat: 0, ph: 0 });
        }

        updSwarm(0);
    }

    return { stand, looks: () => fanPathsState.looks!.filter(look => look.parts.arm[0].im.count > 0) };
}

// Where one arm of the first fan with this look is, from the middle between their feet, and how far it's swung.
function armOf(look: Look, side: number)
{
    const fan = matrixOf(look.parts.body[0].im).invert();
    const at  = fan.multiply(matrixOf(look.parts.arm[side].im));

    return { swing: Math.atan2(at.elements[6], at.elements[5]), corners: cornersOf(look.parts.arm[side].im, at) };
}

function matrixOf(drawn: InstancedMesh)
{
    const matrix = new Matrix4();
    drawn.getMatrixAt(0, matrix);

    return matrix;
}

function cornersOf({ geometry }: InstancedMesh, at: Matrix4)
{
    const corners: Vector3[] = [];

    for (let i = 0; i < geometry.drawRange.count; i++)
    {
        corners.push(new Vector3().fromBufferAttribute(geometry.attributes.position, i).applyMatrix4(at));
    }

    return corners;
}

const sorted = (corners: Vector3[]) => corners.map(({ x, y, z }) => [x, y, z].map(value => (Math.round(value * 1000) / 1000 + 0).toFixed(3)).join()).sort();
const across = (corners: Vector3[]) => corners.map(({ x, y, z }) => new Vector3(-x, y, z));

describe('the fans at a fight', () =>
{
    it('have a left arm that is the mirror of the right one, hanging and cheering', async () =>
    {
        const { stand, looks } = await crowd();

        for (const { cheering, swing } of [{ cheering: false, swing: HANGING }, { cheering: true, swing: CHEERING }])
        {
            stand({ cheering });
            expect(looks().length).toBeGreaterThan(0);

            for (const look of looks())
            {
                const [left, right] = [armOf(look, 0), armOf(look, 1)];
                expect(Math.abs(left.swing - swing)).toBeLessThanOrEqual(WAVE);
                expect(Math.abs(right.swing - swing)).toBeLessThanOrEqual(WAVE);
                // (they wave a little apart, so each is let down first)
                expect(sorted(across(lowered(left, look, 0)))).toEqual(sorted(lowered(right, look, 1)));
                expect(Math.max(...left.corners.map(({ x }) => x))).toBeLessThan(0);
                expect(Math.min(...right.corners.map(({ x }) => x))).toBeGreaterThan(0);
            }
        }
    });

    it('are drawn in as few pieces as before: an arm is one, its sleeve in the fan\'s own colour', async () =>
    {
        const { stand, looks } = await crowd();
        stand({ cheering: false });

        for (const { parts } of looks())
        {
            expect(parts.arm).toHaveLength(2);
            expect(parts.arm.every(({ im, shirt }) => shirt && im.instanceColor)).toBe(true);
        }
    });
});

function lowered({ swing, corners }: ReturnType<typeof armOf>, look: Look, side: number)
{
    const shoulder = look.armAt[side];
    const back     = new Matrix4().makeRotationX(-swing);

    return corners.map(corner => corner.clone().sub(shoulder).applyMatrix4(back).add(shoulder));
}
