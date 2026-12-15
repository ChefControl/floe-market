import { Quaternion } from 'three';
import { type At, crossed, type Ctx, DOWN, ease, easeIn, easeOut, face, type FinishMove, fly, type Frame, hipsAt, lerp, seg, type V3, warp } from '../finishRig';
import { BRACE, DRIVE, steps, walk } from '../poses';
import { mixPose, pose } from '../rikishi';
import { HEELS, LOADED, OVER, TWIST, WP_SCALE_THRESHOLD, _e, flailing, fromQ, pivot, settle, toQ, turn, twistKeys, twistT, unwarp } from './octopusEscape';

function tentacleTwist(context: Ctx): Frame
{
    const time          = twistT(context.t);
    const entry         = -context.lSide;
    const width         = context.w;
    const left          = context.l;
    const spin          = -entry;
    const edge          = entry * (context.ring.r - 0.15);
    const gap           = lerp(context.D, context.D * 0.8, ease(seg(time, 0, 0.4)));
    const zk            = 1 - ease(seg(time, 0, 0.4));
    const at2: At       = { x: lerp(context.W0.x, edge, ease(seg(time, 0, 0.5))), z: context.W0.z * zk, yaw: face(width), p: HEELS, air: 0 };
    const at3: At       = { x: at2.x - entry * gap, z: context.L0.z * zk, yaw: face(left), p: steps(DRIVE, time * 15, 0.1), air: 0 };
    const frame2: Frame = { W: at2, L: at3, grip: lerp(0.6, 1, ease(seg(time, 0.1, TWIST.EDGE))), hold: lerp(0.7, 1, ease(seg(time, 0, 0.3))), agitate: 1 };
    // where the load leaves them: the champion sunk, the octopus driving onto him
    const P0        = edge;
    const Lload: At = { x: P0 - entry * context.D * 0.8, z: 0, yaw: face(left), p: { ...DRIVE, bend: 0.95, pitch: 0.12 }, air: 0 };

    applyTwist();

    function applyTwist()
    {
        if (time < TWIST.EDGE)
        {
            // driven to the straw, heels on it, his hands working in through the tentacles to the belt
            at2.p = { ...HEELS, pitch: -0.05 - 0.04 * Math.sin(time * 13), a0x: 1.2, a1x: 1.2 };
        }
        else if (time < TWIST.LOAD)
        {
            // he sinks, and turns his hip in under him; the octopus, driving still, comes on over it
            const factor = ease(seg(time, TWIST.EDGE, TWIST.LOAD));
            at2.x = P0;
            at2.yaw = face(width) + spin * 0.45 * factor;
            at2.p = mixPose(HEELS, LOADED, factor);
            Object.assign(at3, { ...Lload, x: lerp(at3.x, Lload.x, factor), p: mixPose(at3.p, Lload.p, factor) });
        }
        else
        {
            // the twist: he rises and turns, and the octopus goes up over his hip, round him, and over
            const scale     = seg(time, TWIST.LOAD, TWIST.GO);
            const pA        = hipsAt(Lload, context.ring);
            const position2 = P0 - entry * 0.25 * ease(scale);
            const a0        = Math.atan2(pA[0] - P0, pA[2]);

            const applyOrbit = () =>
            {
                const r0     = Math.hypot(pA[0] - P0, pA[2]);
                const turnBy = 1.6 * spin;

                const orbit = (factor2: number, piv: number): { at: V3; a: number } =>
                {
                    const angle  = a0 + turnBy * ease(factor2);
                    const angle2 = lerp(r0, 0.72, Math.sin(Math.PI * Math.min(1, factor2 * 1.25))) + 0.12 * easeIn(factor2);
                    const y      = pA[1] + 0.55 * Math.sin(Math.PI * Math.min(1, factor2 * 1.1));

                    return { at: [piv + angle2 * Math.sin(angle), y, angle2 * Math.cos(angle)], a: angle };
                };

                const qA     = toQ(Math.PI, 0, 0);
                const qB     = toQ(entry * Math.PI / 2, -1.25, 0);
                const orient = (first: number, factor2: number) => fromQ(new Quaternion().setFromEuler(_e.set(0, first, 0, 'YXZ')).multiply(turn(qA, qB, factor2)));
                const Wyaw   = (factor2: number) => face(width) + spin * (0.45 + 1.6 * ease(factor2));
                at2.x = position2;
                at2.yaw = Wyaw(scale);
                const wp = scale < WP_SCALE_THRESHOLD ? mixPose(LOADED, OVER, ease(scale / 0.5)) : OVER;
                at2.p = pivot(wp, 1.6 * ease(scale), 0.15);

                if (time < TWIST.GO)
                {
                    const object = orbit(scale, position2);
                    const other  = orient(object.a, ease(seg(scale, 0.15, 1)) * 0.8);
                    frame2.lHips = object.at;
                    Object.assign(at3, { x: object.at[0], z: object.at[2], yaw: other.yaw, air: 0, p: { ...mixPose(Lload.p, flailing(time), ease(seg(scale, 0, 0.35))), pitch: other.pitch, roll: other.roll } });
                    frame2.hold = 1 - ease(seg(scale, 0, 0.3));
                    frame2.grip = [1 - 0.4 * ease(seg(scale, 0.5, 0.62)), 1 - 0.3 * ease(seg(scale, 0.8, 1))];
                }
                else
                {
                    // let go at the bottom of it: thrown down past the straw, on his back
                    const applyQEnd = () =>
                    {
                        const o1       = orbit(1, position2);
                        const progress = time - TWIST.GO;
                        const FLY      = TWIST.LAND - TWIST.GO;
                        const aL       = o1.a;
                        const rL       = 1.45;
                        const land: At = { x: position2 + rL * Math.sin(aL), z: rL * Math.cos(aL), yaw: aL + entry * Math.PI / 2, p: DOWN, air: 0 };
                        const pL       = hipsAt(land, context.ring);
                        const qEnd     = orient(o1.a, 0.8);
                        const qLand    = toQ(land.yaw, DOWN.pitch, 0);
                        const qRel     = toQ(qEnd.yaw, qEnd.pitch, qEnd.roll);
                        frame2.grip = 0.7 * (1 - ease(seg(progress, 0, 0.1)));

                        if (progress < FLY)
                        {
                            const factor2 = progress / FLY;
                            const other2  = fromQ(turn(qRel, qLand, ease(factor2)));
                            frame2.lHips = fly({ p0: o1.at, p1: pL, time: FLY, tau: progress });
                            Object.assign(at3, { x: frame2.lHips[0], z: frame2.lHips[2], yaw: other2.yaw, air: 0, p: { ...mixPose(flailing(time), DOWN, ease(factor2)), pitch: other2.pitch, roll: other2.roll } });
                        }
                        else
                        {
                            const st = settle(DOWN, progress - FLY);
                            Object.assign(at3, { ...land, p: st.p, air: st.air });
                        }

                        frame2.hold = 0;
                        // he follows it through, bent over him, and comes up a little
                        at2.p = mixPose(OVER, { ...OVER, bend: 0.75, l0k: 0.8, l1k: 0.4 }, ease(seg(progress, 0.2, 0.7)));
                    };

                    applyQEnd();
                }
            };

            applyOrbit();
        }
    }

    return frame2;
}

export const champTight: FinishMove = {
    lands: unwarp(TWIST.LAND, twistKeys), done: unwarp(TWIST.LAND, twistKeys) + 0.4, frame: tentacleTwist,
    beats({ context, fx, t0, t1 })
    {
        const first  = twistT(t0);
        const second = twistT(t1);

        for (let step = 0.1; step < TWIST.EDGE; step += 0.16)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('W', 'foot0'), 3, 0.6);
                fx.kick('W', 0.8);
            }
        }

        if (crossed(first, second, TWIST.EDGE - 0.1))
        {
            fx.word('GOT IT!', fx.at('W', 'head'), { size: 0.6 });
        }

        if (crossed(first, second, TWIST.LOAD))
        {
            fx.kick('L', 3);
            fx.kick('W', 2);
            fx.dust(fx.at('W', 'foot1'), 6, 0.9);
        }

        if (crossed(first, second, TWIST.LOAD + 0.2))
        {
            fx.hit(0.1, 0, 1.12);
            fx.react('edge');
        }

        void context;
    },
};
interface Uwate { GRIP: number; WIND: number; RUN: number; turnBy: number; r1: number }
const UWATE: Uwate = { GRIP: 0.4, WIND: 0.65, RUN: 1.5, turnBy: 2.2, r1: 1.18 };
export const PIVOT = pose({ l0x: 0.75, l0z: 0.55, l0k: 1.25, l1x: 0.35, l1z: 0.6, l1k: 0.8, bend: 0.45, head: -0.3, twist: 0.3, side: 0.1, pitch: -0.06, a0x: 1.2, a0z: -0.2, a0e: 0.7, a1x: 1.5, a1z: 0.05, a1e: 0.5 });
const pulled       = (ph: number, factor: number) => ({ ...walk(ph, 0.55), bend: lerp(0.45, 0.75, factor), head: -0.45, pitch: 0.05 + 0.25 * factor, side: -0.15 * factor, a0x: 1.6 + 0.6 * Math.sin(ph * 0.7), a0z: 0.9, a0e: 0.3, a1x: 1.9 + 0.6 * Math.cos(ph * 0.8), a1z: 0.8, a1e: 0.3 });

export function uwateRun(context: Ctx, time: number, uwate: Uwate)
{
    const dir           = context.lSide;
    const width         = context.w;
    const left          = context.l;
    const spin          = 1;
    const straw         = dir * (context.ring.r - 0.05);
    const zk            = 1 - ease(seg(time, 0, 0.4));
    const Lx            = lerp(context.L0.x, straw, ease(seg(time, 0, uwate.GRIP)));
    const gap           = lerp(context.D, context.D * 0.82, ease(seg(time, 0, uwate.GRIP)));
    const P0            = straw - dir * context.D * 0.82;
    const position2     = P0 - dir * 0.18 * ease(seg(time, uwate.GRIP, uwate.WIND + 0.2));
    const at2: At       = { x: Lx - dir * gap, z: context.W0.z * zk, yaw: face(width), p: steps(DRIVE, time * 15, 0.1), air: 0 };
    const at3: At       = { x: Lx, z: context.L0.z * zk, yaw: face(left), p: BRACE, air: 0 };
    const frame2: Frame = { W: at2, L: at3, grip: ease(seg(time, 0, 0.3)), hold: 0.8, agitate: 1 };

    return finishUwate();

    function finishUwate()
    {
        const a0     = Math.atan2(straw - P0, 0);
        const r0     = context.D * 0.82;
        const Ts     = uwate.RUN - uwate.WIND;
        const scale  = seg(time, uwate.WIND, uwate.RUN);
        const group  = Math.pow(scale, 1.5);
        const angle  = a0 + spin * uwate.turnBy * group;
        const om     = (1.5 * uwate.turnBy * Math.sqrt(scale)) / Ts;
        const radius = lerp(r0, uwate.r1, ease(scale));
        const dist   = uwate.turnBy * group * lerp(r0, uwate.r1, 0.5);

        applyAt2();

        function applyAt2()
        {
            if (time < uwate.GRIP)
            {
                // pressed in, his hand over onto the far side of the belt
                at2.p = { ...steps(DRIVE, time * 15, 0.1), a1x: 1.6, a1z: 0.1 };
                at3.p = { ...BRACE, pitch: -0.1 - 0.04 * Math.sin(time * 13), bend: 0.45 };
            }
            else if (time < uwate.WIND)
            {
                // he sinks, steps back, and starts to turn
                const factor = ease(seg(time, uwate.GRIP, uwate.WIND));
                at2.x = lerp(at2.x, position2, factor);
                at2.p = mixPose(DRIVE, PIVOT, factor);
                at2.yaw = face(width) + spin * 0.2 * factor;
                frame2.grip = [1 - 0.5 * factor, 1];
                at3.p = { ...BRACE, pitch: lerp(-0.1, 0.12, factor), bend: lerp(0.45, 0.6, factor) };
            }
            else
            {
                // round him: the octopus's feet running to keep up
                at2.x = position2;
                at2.z = 0;
                at2.yaw = angle + spin * (0.2 + 0.3 * scale);
                at2.p = pivot(PIVOT, angle - a0, 0.16);
                Object.assign(at3, { x: position2 + radius * Math.sin(angle), z: radius * Math.cos(angle), yaw: angle + Math.PI - spin * 1.3 * ease(scale), air: 0, p: pulled((dist / 0.45) * Math.PI, scale) });
                frame2.hold = 0.8 * (1 - ease(seg(scale, 0, 0.25)));
                frame2.grip = [0.5 - 0.2 * scale, 1];
            }
        }

        return { f: frame2, W: at2, L: at3, P: position2, a: angle, r: radius, om, s: scale, spin };
    }
}

const GRAND                         = { FLY: 0.42 };
const grandKeys: [number, number][] = [[1.45, 0.45], [1.75, 1]];
const grandT                        = (time: number) => warp(time, grandKeys);
const THREW                         = pose({ l0x: 0.9, l0z: 0.6, l0k: 1.4, l1x: 0.1, l1z: 0.55, l1k: 0.3, bend: 0.9, head: -0.5, twist: 0.45, side: 0.2, a0x: 0.6, a0z: 0.5, a0e: 0.6, a1x: 1.1, a1z: 0.2, a1e: 0.1 });

function beltThrow(context: Ctx): Frame
{
    const time        = grandT(context.t);
    const uwate       = UWATE;
    const run         = uwateRun(context, time, uwate);
    const { f, W, L } = run;

    if (time < uwate.RUN)
    {
        return f;
    }

    // his feet go: wheeled over and down, twisting half round, on his back
    const end      = uwateRun(context, uwate.RUN, uwate);
    const from     = end.L;
    const p0       = hipsAt(from, context.ring);
    const progress = time - uwate.RUN;
    const head     = end.a + end.spin * Math.PI / 2;
    const value    = end.r * end.om * 0.8;
    const land: At = { x: p0[0] + Math.sin(head) * value * GRAND.FLY, z: p0[2] + Math.cos(head) * value * GRAND.FLY, yaw: head + Math.PI, p: DOWN, air: 0 };
    const pL       = hipsAt(land, context.ring);
    const qA       = toQ(from.yaw, from.p.pitch, 0);
    const qB       = toQ(land.yaw, DOWN.pitch, 0);

    applyFly2();

    function applyFly2()
    {
        if (progress < GRAND.FLY)
        {
            const factor = progress / GRAND.FLY;
            const other  = fromQ(turn(qA, qB, ease(factor)));
            f.lHips = fly({ p0, p1: pL, time: GRAND.FLY, tau: progress });
            Object.assign(L, { x: f.lHips[0], z: f.lHips[2], yaw: other.yaw, air: 0, p: { ...mixPose(flailing(time), DOWN, ease(factor)), pitch: other.pitch, roll: other.roll } });
        }
        else
        {
            const st = settle(DOWN, progress - GRAND.FLY);
            Object.assign(L, { ...land, p: st.p, air: st.air });
        }

        f.grip = [Math.max(0, 1 - progress / 0.12) * 0.9, Math.max(0, 1 - progress / 0.2) * 0.9];
        f.hold = 0;
        f.agitate = lerp(1, 0.4, seg(progress, 0.5, 1.4));
        // the champion follows it through, turning on with him, and comes up a little
        const factor2 = easeOut(seg(progress, 0, 0.45));
        W.x = end.P;
        W.yaw = end.W.yaw + end.spin * 0.6 * factor2;
        W.p = pivot(mixPose(PIVOT, THREW, factor2), 0.6 * factor2, 0.16);
    }

    return f;
}

export const champGrand: FinishMove = {
    lands: unwarp(UWATE.RUN + GRAND.FLY, grandKeys), done: unwarp(UWATE.RUN + GRAND.FLY, grandKeys) + 0.4, frame: beltThrow,
    beats({ context, fx, t0, t1 })
    {
        const first  = grandT(t0);
        const second = grandT(t1);

        if (crossed(first, second, UWATE.GRIP - 0.1))
        {
            fx.kick('L', 2);
        }

        if (crossed(first, second, UWATE.WIND))
        {
            fx.dust(fx.at('W', 'foot1'), 6, 0.9);
            fx.react('edge');
        }

        for (let step = UWATE.WIND + 0.15; step < UWATE.RUN; step += 0.17)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('L', 'foot0'), 3, 0.7);
            }
        }

        if (crossed(first, second, UWATE.RUN))
        {
            fx.hit(0.15, 0, 1.15);
            fx.dust(fx.at('L', 'foot1'), 6, 1);
        }

        void context;
    },
};
export const EP        = { GRIP: 0.35, WIND: 0.55, RUN: 1.0, WHIRL: 2.0, REL: 2.3, FLY: 1.98, OM: 10, SLOW: 0.4, FREEZE: 0.25 };
export const UE: Uwate = { GRIP: EP.GRIP, WIND: EP.WIND, RUN: EP.RUN, turnBy: 1.3, r1: 0.9 };
export const EP_LAND   = EP.REL + EP.FLY;

export const epicKeys: [number, number][] = (() =>
{
    const s0 = EP.REL + 0.6;
    const s1 = EP.REL + 1.25;
    const fz = EP_LAND - 0.03;
    const r0 = s0;
    const r1 = r0 + (s1 - s0) / EP.SLOW;
    const r2 = r1 + (fz - s1);

    return [[r0, EP.SLOW], [r1, 1], [r2, 0], [r2 + EP.FREEZE, 1]];
})();
export const epicT = (time: number) => warp(time, epicKeys);

export function hermite({ p0, v0, p1, v1, time, progress }: { p0: V3; v0: V3; p1: V3; v1: V3; time: number; progress: number }): V3
{
    const u2  = progress * progress;
    const u3  = u2 * progress;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + progress;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;

    return [0, 1, 2].map(i => h00 * p0[i] + h10 * time * v0[i] + h01 * p1[i] + h11 * time * v1[i]) as V3;
}

export const STAMP_UP = pose({ bend: 0.35, head: -0.35, side: -0.4, a0x: 0.5, a1x: 0.5, a0z: 0.5, a1z: 0.5, a0e: 0.5, a1e: 0.5, l1x: 0.6, l1z: 1.35, l1k: 0.6, l0x: 0.2, l0z: 0.3, l0k: 0.35 });
export const HAMMER   = pose({ l0x: 0.6, l0z: 0.55, l0k: 1.0, l1x: 0.3, l1z: 0.55, l1k: 0.6, bend: 0.5, head: -0.3, pitch: 0, a0x: 1.4, a0z: 0, a0e: 0.2, a1x: 1.4, a1z: 0, a1e: 0.2 });
export const OVERHEAD = pose({ l0x: 0.2, l0z: 0.45, l0k: 0.3, l1x: 0.1, l1z: 0.45, l1k: 0.2, bend: -0.15, head: -0.6, pitch: -0.05, a0x: 2.8, a0z: 0.1, a0e: 0.1, a1x: 2.8, a1z: 0.1, a1e: 0.1 });

export function epicState(context: Ctx)
{
    const end       = uwateRun(context, UE.RUN, UE);
    const position2 = end.P;
    const om0       = end.om;
    const Tw        = EP.WHIRL - EP.RUN;
    const aW        = (tau: number) => end.a + om0 * tau + (0.5 * (EP.OM - om0) * tau * tau) / Tw;
    const aEnd      = aW(Tw);
    const hW        = 1.62 + context.ring.top - 0.6;
    // where he's let go: up beside the champion, a little round on; and where he comes down
    const aRel     = aEnd + 1.25;
    const pRel: V3 = [position2 + 0.8 * Math.sin(aRel), context.ring.top + 1.75, 0.8 * Math.cos(aRel)];
    const land: At = { x: position2 - context.lSide * 2.35, z: 0.35, yaw: face(context.w), p: DOWN, air: 0 };

    return { end, P: position2, om0, Tw, aW, aEnd, hW, aRel, pRel, land, pLand: hipsAt(land, context.ring) };
}
