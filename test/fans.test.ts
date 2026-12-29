// The fans at a fight: each is one drawing's copy, whose arms and legs the graphics chip swings by its angles.
import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ring } from './stage3Ring';

const CHEERING = -2.7;
const WAVE     = 0.25;
const SITTING  = -1.45;

async function crowd()
{
    const { g: game, fight, swarm } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } } } });
    const { fans }                  = await import('../src/fanSeats');
    const { figuresNow }            = await import('../src/swarm/figures');
    game.runUntil(() => [...fans.values()].some(fan => fan.t > 0), 20);
    const { bout } = fight.currentFight();

    bout.fed = bout.came;

    // All fed, so all have a seat, and hold still in it.
    function hold({ sit, phase }: { sit: number; phase: typeof bout.phase })
    {
        bout.phase = phase;
        bout.t = 1;
        swarm.updSwarm(0);

        for (const fan of fans.values())
        {
            Object.assign(fan, { way: [], t: 1, routed: true, out: false, react: 0, sit, beat: 0, ph: 0 });
        }

        swarm.updSwarm(0);
    }

    return { fans, hold, updSwarm: swarm.updSwarm, shown: () => figuresNow().filter(({ drawn }) => drawn.count > 0) };
}

type Shown = ReturnType<Awaited<ReturnType<typeof crowd>>['shown']>[number];

const limbsOf = ({ limbs }: Shown) => [...limbs.array].slice(0, 4);

function placeOf({ drawn }: Shown)
{
    const place = new Matrix4();
    drawn.getMatrixAt(0, place);

    return new Vector3().setFromMatrixPosition(place);
}

describe('the fans at a fight', () =>
{
    it('have both arms up to cheer, and hang them otherwise', async () =>
    {
        const { hold, shown } = await crowd();
        hold({ sit: 0, phase: 'fight' });
        expect(shown().length).toBeGreaterThan(0);

        for (const [armLeft, armRight, legLeft, legRight] of shown().map(limbsOf))
        {
            expect(Math.abs(armLeft - CHEERING)).toBeLessThanOrEqual(WAVE);
            expect(Math.abs(armRight - CHEERING)).toBeLessThanOrEqual(WAVE);
            expect([legLeft, legRight].map(Math.abs)).toEqual([0, 0]);
        }

        hold({ sit: 0, phase: 'prep' });
        expect(shown().flatMap(limbsOf).every(angle => Math.abs(angle) === 0)).toBe(true);
    });

    it('sit down with their legs forward, lower than they stand', async () =>
    {
        const { hold, shown } = await crowd();
        hold({ sit: 0, phase: 'prep' });
        const standing = placeOf(shown()[0]).y;
        hold({ sit: 1, phase: 'prep' });
        const [, , legLeft, legRight] = limbsOf(shown()[0]);
        expect(legLeft).toBeCloseTo(SITTING);
        expect(legRight).toBeCloseTo(SITTING);
        expect(placeOf(shown()[0]).y).toBeLessThan(standing);
    });

    it('are at most one drawing a kind, each fan once, in their own colour', async () =>
    {
        const { fans, hold, shown } = await crowd();
        const { KINDS }             = await import('../src/swarm/kinds');
        hold({ sit: 1, phase: 'fight' });
        expect(shown().length).toBeLessThanOrEqual(KINDS.length);
        expect(shown().reduce((total, { drawn }) => total + drawn.count, 0)).toBe(fans.size);
        const { OURS } = await import('../src/swarm');

        for (const { drawn } of shown())
        {
            [OURS.r, OURS.g, OURS.b].forEach((value, i) => expect(drawn.instanceColor!.array[i]).toBeCloseTo(value));
        }
    });

    it('send nothing to the graphics chip while nobody moves', async () =>
    {
        const { hold, shown, updSwarm } = await crowd();
        hold({ sit: 1, phase: 'prep' });
        const sent   = () => shown().map(({ drawn, limbs }) => [drawn.instanceMatrix.version, drawn.instanceColor!.version, limbs.version]);
        const before = sent();
        updSwarm(0);
        expect(sent()).toEqual(before);
    });
});

describe('the twelve kinds of fan', () =>
{
    it('are half people and half sea creatures', async () =>
    {
        const { KINDS } = await import('../src/swarm/kinds');
        expect(KINDS.filter(({ hands }) => hands === 'fin')).toHaveLength(KINDS.length / 2);
        expect(new Set(KINDS.map(({ head }) => head)).size).toBe(KINDS.length);
    });
});
