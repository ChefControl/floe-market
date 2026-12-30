// Everybody watches the throw that wins a boss's fight: the fans from their seats, the referee from the ring.
import { Group, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { watch } from '../src/gyoji/gaze';
import { fillStall } from './helpers';
import { ring } from './stage3Ring';

const STEP         = 1 / 30;
const HIS_FANS     = 100;
const WON_OVER     = 70;
const HALL_CLEARS  = 20;
const FACING_HIM   = 0.35;
const TIME_TO_TURN = 0.5;
const POINTS_AT    = 0.9;

async function atTheThrow()
{
    const game            = await ring();
    const { g, fight, F } = game;
    fight.ringGong();
    g.runUntil(() =>
    {
        fillStall(fight, WON_OVER);

        return F().rush!.done;
    }, 31 + fight.WALK_IN);
    g.runUntil(() => F().bout.phase === 'pay', 60);
    expect(F().bout.win).toBe(true);

    return game;
}

describe('the throw', { timeout: 60_000 }, () =>
{
    it('keeps the fans in the hall till its end, and only then do they go home', async () =>
    {
        const { g, swarm, F } = await atTheThrow();
        const fans            = swarm.whereabouts().map(fan => fan.key);
        expect(fans).toHaveLength(HIS_FANS);

        while (F().bout.phase === 'pay')
        {
            expect(swarm.whereabouts().filter(fan => fan.out)).toEqual([]);
            expect(swarm.whereabouts().map(fan => fan.key)).toEqual(fans);
            g.run(STEP);
        }

        g.run(STEP);
        const after = swarm.whereabouts().filter(fan => fans.includes(fan.key));
        expect(after.every(fan => fan.out)).toBe(true);
        g.run(HALL_CLEARS);
        expect(swarm.whereabouts().filter(fan => fans.includes(fan.key))).toEqual([]);
    });

    it('has the referee facing the loser, and pointing at the winner once he is down', async () =>
    {
        const { g, dohyo, F }  = await atTheThrow();
        const { landsOf }      = await import('../src/finishers');
        const { gyoji, rival } = dohyo.ring;
        const lands            = landsOf(F().rush, F().bout.finish);
        const him              = new Vector3();

        while (F().bout.t < lands - STEP)
        {
            g.run(STEP);

            if (F().bout.t > TIME_TO_TURN)
            {
                rival.chestAt.getWorldPosition(him).sub(gyoji.position);
                const off = Math.atan2(him.x, him.z) - gyoji.rotation.y;
                expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(FACING_HIM);
            }
        }

        g.run(1);
        expect(gyoji.rotation.y).toBeCloseTo(POINTS_AT, 1);
    });
});

describe("the referee's eyes", () =>
{
    function watching(height: number)
    {
        const referee = { root: new Group(), body: new Group() };
        const fighter = new Group();
        fighter.position.set(2, height, 0);

        for (let time = 0; time < 2; time += STEP)
        {
            watch(referee, fighter, STEP);
        }

        return { turn: referee.root.rotation.y, lean: referee.body.rotation.x };
    }

    it('follow a fighter up into the air', () =>
    {
        expect(watching(0.9).turn).toBeCloseTo(Math.PI / 2, 2);
        expect(watching(0.9).lean).toBeCloseTo(0, 2);
        expect(watching(2).lean).toBeLessThan(-0.2);
        expect(watching(5).lean).toBeCloseTo(-0.45, 2);
    });
});

describe('a wrestler thrown among the fans', () =>
{
    async function fanUnder(height: number)
    {
        const { rival }                   = await import('../src/ringRitual');
        const { CY }                      = await import('../src/cellar');
        const { seeWrestlers, stepAside } = await import('../src/swarm/aside');
        const fan                         = { x: 40.3, y: 0, z: 40 };
        rival.position.set(40, CY + height, 40);
        seeWrestlers();
        stepAside(fan);

        return Math.hypot(fan.x - rival.position.x, fan.z - rival.position.z);
    }

    it('has them make room for him, but not while he is still far overhead', async () =>
    {
        expect(await fanUnder(0)).toBeGreaterThan(0.8);
        expect(await fanUnder(6)).toBeCloseTo(0.3);
    });
});
