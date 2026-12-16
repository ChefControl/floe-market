import { BELLY_BOMB, FALLS } from '../src/ecs/finishTimes';
import { Vector3 } from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import type { Kind } from '../src/creatures';
import { LOOKS } from '../src/creatures';
import {
    AFTER_MIN, aftermath, at, beltPoints, type Ctx, drive, EPIC_PAY, FINISHER_PAY, type FinishMove, type Frame, type Fx, hipsAt,
    makeRing, PAY, SIZE,
} from '../src/finishRig';
import { GRIP } from '../src/poses';
import { RikishiModel } from '../src/rikishi';

export const DOHYO = { top: 0.6, half: 3.3, r: 2.6, steps: [{ out: 0.28, top: 0.42 }, { out: 0.74, top: 0.22 }] };
const rig          = makeRing({ top: DOHYO.top, half: DOHYO.half, radius: DOHYO.r, steps: DOHYO.steps });
const ORIGIN       = new Vector3();
const DT           = 1 / 60;

const PUSHED = DOHYO.r - 0.6;

const INTO                       = 0.6;
const OVERLAP: string[]          = [];
const BOSS: Record<Kind, number> = { octopus: 0, crab: 1, catfish: 2, shark: 3, puffer: 4 };

type Who = Kind | 'partner' | 'local';
type Case = { move: string; w: 0 | 1; tight: boolean; len: number; slam?: number };
const CASES: Case[] = [
    { move: 'tight', w: 1, tight: true, len: FINISHER_PAY },
    { move: 'champTight', w: 0, tight: true, len: FINISHER_PAY },
    { move: 'heavy', w: 1, tight: false, len: FINISHER_PAY },
    { move: 'champGrand', w: 0, tight: false, len: FINISHER_PAY },
    { move: 'epic', w: 0, tight: false, len: EPIC_PAY, slam: 2 },
];

function pair(who: Who, puffed: number)
{
    const champ = new RikishiModel(0xE0552F);
    const rival = new RikishiModel(0x2C3A6B);
    champ.setWeight(170);

    if (who === 'partner')
    {
        rival.dress(0x6B4A2C);
        rival.setWeight(140);
    }
    else if (who === 'local')
    {
        rival.setWeight(145);
    }
    else
    {
        rival.dressAs(LOOKS[who], who === 'puffer' ? 200 : 160 + BOSS[who] * 8);
    }

    for (const rikishiModel of [champ, rival])
    {
        rikishiModel.scale.setScalar(SIZE);
    }

    rival.puff = rival.puffTo = who === 'puffer' ? puffed : 0;

    return { champ, rival };
}

function play(who: Who, mv: FinishMove, cs: Case)
{
    const { champ, rival } = pair(who, cs.w === 1 ? 1 : 0.3);
    const width            = cs.w;
    const left2: 0 | 1     = width ? 0 : 1;
    const distance         = 0.5 * (champ.girth + rival.girth) * 1.08 * SIZE;
    // where the fight leaves them: a tight one with the winner back at his own straw, otherwise the loser at his
    const tug           = (width ? -1 : 1) * (cs.tight ? -0.85 : 1);
    const cx            = -tug * PUSHED;
    const C0            = at({ who: 0, x: cx + distance / 2, pose: GRIP });
    const O0            = at({ who: 1, x: cx - distance / 2, pose: GRIP });
    const rikishiModel  = width ? rival : champ;
    const rikishiModel2 = width ? champ : rival;
    const context: Ctx  = { t: 0, w: width, l: left2, lSide: left2 ? -1 : 1, W0: width ? O0 : C0, L0: width ? C0 : O0, D: distance, kind: who === 'partner' || who === 'local' ? undefined : who, slam: cs.slam ?? 0, ring: rig, W: rikishiModel, L: rikishiModel2, keep: new Map() };
    const bad: string[] = [];
    const into          = { o: 0, t: 0 };

    const say = (time: number, text2: string) =>
    {
        if (bad.length < 10)
        {
            bad.push(`${time.toFixed(2)}s: ${text2}`);
        }
    };

    const words  = (text2: string) => text2.trim().split(/\s+/).length;
    const fx: Fx = {
        word: text =>
        {
            if (words(text) > 8)
            {
                say(context.t, `"${text}" is over 8 words`);
            }
        },
        dust()
        {}, burst()
        {}, hit()
        {}, ink()
        {}, slime()
        {}, react()
        {}, kick()
        {},
        at: (model, part) =>
        {
            const rikishiModel3 = model === 'W' ? rikishiModel : rikishiModel2;
            const group         = { hips: rikishiModel3.hips, belly: rikishiModel3.bellyAt, chest: rikishiModel3.chestAt, head: rikishiModel3.neck, hand0: rikishiModel3.arms[0].hand, hand1: rikishiModel3.arms[1].hand, foot0: rikishiModel3.legs[0].foot, foot1: rikishiModel3.legs[1].foot }[part];
            const vector        = group.getWorldPosition(new Vector3());

            return [vector.x, vector.y, vector.z];
        },
        screen: object =>
        {
            if (object.text && words(object.text) > 8)
            {
                say(context.t, `"${object.text}" is over 8 words`);
            }
        },
    };

    // its timings
    checkTiming();

    function checkTiming()
    {
        if (!(mv.lands > 0 && mv.lands <= mv.done))
        {
            say(0, `lands ${mv.lands} must be after 0 and by done ${mv.done}`);
        }

        if (mv.done > cs.len - AFTER_MIN + 1e-9)
        {
            say(0, `done ${mv.done} is too late: by ${(cs.len - AFTER_MIN).toFixed(2)} at most, for the getting up and the bow`);
        }

        if (mv.nameAt !== undefined && !(mv.nameAt >= 0 && mv.nameAt <= mv.lands))
        {
            say(0, `nameAt ${mv.nameAt} must be by lands`);
        }

    }

    const epic                                = cs.slam === 2;
    const far                                 = epic ? 6.5 : 5.5;
    const high                                = epic ? 9 : 4;
    let last: [At2, At2] | null               = null;
    let got: ReturnType<typeof drive>         = [context.W0, context.L0];
    let left: ReturnType<typeof drive> | null = null;
    let t0                                    = 0;
    type At2 = { root: Vector3; hips: Vector3 };
    const world = (object: { getWorldPosition(vector: Vector3): Vector3 }) => object.getWorldPosition(new Vector3());
    const above = (vector: Vector3) => vector.y - rig.ground(vector.x, vector.z);

    for (let time = 0; time <= cs.len + 1e-9; time += DT)
    {
        context.t = time;
        let frame2: Frame;

        if (time < mv.done)
        {
            frame2 = mv.frame({ ...context, t: time });
            mv.beats?.({ context: { ...context, t: time }, fx, t0, t1: time });
        }
        else
        {
            left ??= got;
            const [We, Le] = aftermath({ context, progress: time - mv.done, len: cs.len - mv.done, We: left[0], Le: left[1], front: mv.front });
            frame2 = { W: We, L: Le };
        }

        t0 = time;

        if (who === 'puffer' && frame2.puff !== undefined)
        {
            rival.puff = rival.puffTo = frame2.puff;
        }

        const distance2 = drive({ frame2, rikishiModel, rikishiModel2, origin: ORIGIN, ring: rig, dt: DT });

        if (time < mv.done)
        {
            got = distance2;
        }

        const now = ([rikishiModel, rikishiModel2] as const).map(rikishiModel3 => ({ root: rikishiModel3.position.clone(), hips: world(rikishiModel3.hips) })) as [At2, At2];
        now.forEach((at2, i) =>
        {
            const name          = i ? 'the loser' : 'the winner';
            const rikishiModel3 = i ? rikishiModel2 : rikishiModel;

            if (![at2.root.x, at2.root.y, at2.root.z, at2.hips.x, at2.hips.y, at2.hips.z].every(Number.isFinite))
            {
                say(time, `${name} is nowhere (NaN)`);

                return;
            }

            // (from where the fight left him)
            if (time === 0)
            {
                const want      = hipsAt(i ? context.L0 : context.W0, rig);
                const distance3 = Math.hypot(at2.hips.x - want[0], at2.hips.y - want[1], at2.hips.z - want[2]);

                if (distance3 > 0.35)
                {
                    say(time, `${name} starts ${distance3.toFixed(2)} m from where the fight left him`);
                }
            }

            // (no jumps)
            if (last)
            {
                const distance4 = Math.max(at2.hips.distanceTo(last[i].hips), at2.root.distanceTo(last[i].root));

                if (distance4 > 0.5)
                {
                    say(time, `${name} jumps ${distance4.toFixed(2)} m in a frame`);
                }
            }

            // (never through the clay, unless the move says so; a foot a little, walking flat-footed up the pallets after)
            if (!frame2.sink || time >= mv.done)
            {
                const pts: [string, number][] = [['middle', above(at2.hips) + 0.02], ['head', above(world(rikishiModel3.neck)) + 0.05], ...rikishiModel3.legs.map((leg, j) => [`foot ${j}`, above(world(leg.foot)) + (time >= mv.done ? 0.2 : 0.1)] as [string, number])];
                const [part, low]             = pts.reduce((total, second) => (second[1] < total[1] ? second : total));

                if (low < 0)
                {
                    say(time, `${name}'s ${part} is ${(-low).toFixed(2)} m into the ground${time >= mv.done ? ' (in the aftermath)' : ''}`);
                }
            }

            // (in the arena)
            if (Math.hypot(at2.hips.x, at2.hips.z) > far || at2.hips.y > high)
            {
                say(time, `${name} is out of the arena at (${at2.hips.x.toFixed(1)}, ${at2.hips.y.toFixed(1)}, ${at2.hips.z.toFixed(1)})`);
            }
        });

        // a hand that grips a belt is on it
        checkReach();

        function checkReach()
        {
            if (time < mv.done)
            {
                for (const [by, of, factor, what] of [[rikishiModel, rikishiModel2, frame2.grip, "the winner's hand on the loser's belt"], [rikishiModel2, rikishiModel, frame2.hold, "the loser's hand on the winner's belt"]] as const)
                {
                    if (!factor)
                    {
                        continue;
                    }

                    const belt = beltPoints(of);
                    by.arms.forEach((arm, i) =>
                    {
                        const ki = typeof factor === 'number' ? factor : factor[i];

                        if (ki < 0.95)
                        {
                            return;
                        }

                        const vector    = world(arm.hand);
                        const distance3 = Math.min(...belt.map(point => point.distanceTo(vector)));

                        if (distance3 > 0.12)
                        {
                            say(time, `${what} (arm ${i}) is ${distance3.toFixed(2)} m off it: bring them closer, or let go`);
                        }
                    });
                }

                for (const [model, i, v3, factor2] of frame2.reach ?? [])
                {
                    if (factor2 < 0.95)
                    {
                        continue;
                    }

                    const vector    = world((model === 'W' ? rikishiModel : rikishiModel2).arms[i].hand);
                    const distance3 = Math.hypot(vector.x - v3[0], vector.y - v3[1], vector.z - v3[2]);

                    if (distance3 > 0.12)
                    {
                        say(time, `${model}'s hand ${i} is ${distance3.toFixed(2)} m off where it reaches`);
                    }
                }
            }
        }

        // the loser's down from when he lands to when the move's done
        if (time >= mv.lands + 1e-6 && time < mv.done)
        {
            const height = above(world(rikishiModel2.hips));

            if (height > 0.45)
            {
                say(time, `the loser's middle is ${height.toFixed(2)} m up after he's landed (he should be down)`);
            }
        }

        // how far the two bodies are into each other (the bellies, the chests, the heads, as balls)
        checkOverlap();

        function checkOverlap()
        {
            if (time < mv.done)
            {
                const balls = (rikishiModel3: RikishiModel) => [[rikishiModel3.bellyAt, 0.36 * rikishiModel3.girth], [rikishiModel3.chestAt, 0.36 * rikishiModel3.item], [rikishiModel3.neck, 0.2]].map(([object, rad]) => ({ p: world(object as RikishiModel['neck']), r: (rad as number) * SIZE }));
                const first = balls(rikishiModel);
                const b2    = balls(rikishiModel2);

                for (const x of first)
                {
                    for (const y of b2)
                    {
                        const object = x.r + y.r - x.p.distanceTo(y.p);

                        if (object > into.o)
                        {
                            into.o = object;
                            into.t = time;
                        }
                    }
                }
            }
        }

        last = now;
    }

    if (into.o > INTO)
    {
        say(into.t, `the two bodies are ${into.o.toFixed(2)} m into each other (at most ${INTO}): keep them further apart`);
    }

    OVERLAP.push(`${who} ${cs.move}: ${into.o.toFixed(2)} at ${into.t.toFixed(2)}`);

    return bad;
}

const MOVES = await import('../src/finishers');
// (PROBE_OUT=<file>: how far into each other the bodies go, every move, written there)
afterAll(async () =>
{
    if (process.env.PROBE_OUT)
    {
        ((await import('node:fs')) as unknown as { writeFileSync(path: string, text2: string): void }).writeFileSync(process.env.PROBE_OUT, OVERLAP.join('\n'));
    }
});
describe('every finisher', () =>
{
    it.each(Object.keys(FALLS) as (keyof typeof FALLS)[])('has %s down when the rules say so', who =>
    {
        const { theirs, yours }                        = FALLS[who];
        const { tight, heavy, champTight, champGrand } = MOVES.MOVES[who];
        expect(tight.anim.lands).toBeCloseTo(theirs.tight, 2);
        expect(heavy.anim.lands).toBeCloseTo(theirs.heavy, 2);
        expect(champTight.anim.lands).toBeCloseTo(yours.tight, 2);
        expect(champGrand.anim.lands).toBeCloseTo(yours.grand, 2);
        expect(MOVES.EPIC[who].lands).toBeCloseTo(yours.epic, 2);
        expect(MOVES.EPIC[who].hits).toBe(who === 'catfish' ? BELLY_BOMB : undefined);
    });
});

describe('the push-out (finishers/push.ts)', () =>
{
    it('lands at fight.LANDS, and is done in time', async () =>
    {
        const fight = await import('../src/fight');
        expect(MOVES.PUSH.lands).toBe(fight.LANDS);
        expect(PAY).toBe(fight.BOUT.pay);
        expect(FINISHER_PAY).toBe(fight.FINISHER_PAY);
        expect(EPIC_PAY).toBe(fight.EPIC_PAY);
    });

    for (const width of [0, 1] as const)
    {
        it(`local push: the ${width ? 'local' : 'champion'} wins`, () =>
        {
            expect(play('local', MOVES.PUSH, { move: 'push', w: width, tight: false, len: PAY })).toEqual([]);
        });
    }
});

for (const who of ['octopus', 'crab', 'catfish', 'shark', 'puffer', 'partner'] as const)
{
    describe(`${who}'s finishers`, () =>
    {
        for (const cs of CASES)
        {
            it(`${who} ${cs.move}`, () =>
            {
                const mv = cs.move === 'epic' ? MOVES.EPIC[who] : MOVES.MOVES[who][cs.move as keyof import('../src/finishers').Moves].anim;
                expect(play(who, mv, cs)).toEqual([]);
            });
        }

        // and a plain win and loss with this opponent: the push-out
        it(`${who} push`, () =>
        {
            expect(play(who, MOVES.PUSH, { move: 'push', w: 0, tight: false, len: PAY })).toEqual([]);
            expect(play(who, MOVES.PUSH, { move: 'push', w: 1, tight: false, len: PAY })).toEqual([]);
        });
    });
}
