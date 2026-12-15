import { Quaternion, Vector3 } from 'three';
import { clamp01, crossed, type Ctx, DOWN, ease, easeIn, type FinishMove, fly, type Frame, hipsAt, lerp, seg, type V3 } from '../finishRig';
import { SHIKO_LOW } from '../poses';
import { mixPose } from '../rikishi';
import { BEATS_STEP_COUNT, EPIC_FRAME_PROGRESS_THRESHOLD, EPIC_FRAME_PROGRESS_THRESHOLD_2, EPIC_FRAME_SECOND_THRESHOLD, EPIC_FRAME_SECOND_THRESHOLD_2, TAU, flailing, fromQ, pivot, toQ, turn, unwarp } from './octopusEscape';

export { tight, heavy } from './octopusEscape';
import { EP, EP_LAND, HAMMER, OVERHEAD, PIVOT, STAMP_UP, UE, epicKeys, epicState, epicT, hermite, uwateRun } from './octopusThrow';

export { champTight, champGrand } from './octopusThrow';

function epicFrame(context: Ctx): Frame
{
    const time        = epicT(context.t);
    const run         = uwateRun(context, time, UE);
    const { f, W, L } = run;

    if (time < UE.RUN)
    {
        f.cam = { wide: 0.2 * seg(time, 0.5, 1), take: true };

        return f;
    }

    const state      = epicState(context);
    const { P, end } = state;
    const spin       = end.spin;
    W.x = P;
    W.z = 0;
    f.hold = 0;
    f.agitate = 1;
    const ring = (angle: number, radius: number, y: number): V3 => [P + radius * Math.sin(angle), y, radius * Math.cos(angle)];
    const qRun = toQ(end.L.yaw, end.L.p.pitch, 0);
    const flat = (first: number) => toQ(first + Math.PI, 0.1, 1.35 * spin);
    const p0   = hipsAt(end.L, context.ring);

    return finishFinishState();

    function finishFinishState()
    {
        if (time < EP.WHIRL)
        {
            // whirled round: his feet off the clay, flung out flat, faster and faster
            const tau    = time - UE.RUN;
            const angle  = state.aW(tau);
            const om     = state.om0 + ((EP.OM - state.om0) * tau) / state.Tw;
            const factor = ease(seg(tau, 0, 0.4));
            const radius = lerp(end.r, UE.r1, factor);
            const y      = lerp(p0[1], state.hW, factor) + 0.18 * Math.sin(angle) * seg(tau, 0.3, 1);
            f.lHips = ring(angle, radius, y);
            const other = fromQ(turn(qRun, flat(angle), factor));
            Object.assign(L, { x: f.lHips[0], z: f.lHips[2], yaw: other.yaw, air: 0, p: { ...mixPose(end.L.p, flailing(time), factor), pitch: other.pitch, roll: other.roll } });
            W.yaw = angle + spin * 0.5 * (1 - factor);
            W.p = pivot(mixPose(PIVOT, HAMMER, factor), angle - end.a, 0.18);
            f.grip = [lerp(0.3, 0.7, ease(seg(tau, 0, 0.3))), 1];
            f.cam = { wide: 0.2 + 0.3 * (om / EP.OM), take: true };

            return f;
        }

        // the whirl's end: where he is and how fast he's going
        return finishState();

        function finishState()
        {
            const aE       = state.aEnd;
            const pW       = ring(aE, UE.r1, state.hW + 0.18 * Math.sin(aE));
            const vW: V3   = [UE.r1 * EP.OM * Math.cos(aE), 0.18 * EP.OM * Math.cos(aE), -UE.r1 * EP.OM * Math.sin(aE)];
            const vRel: V3 = [(state.pLand[0] - state.pRel[0]) / EP.FLY, (state.pLand[1] - state.pRel[1]) / EP.FLY + 0.5 * 9.8 * EP.FLY, (state.pLand[2] - state.pRel[2]) / EP.FLY];
            const qFlat    = flat(aE);

            if (time < EP.REL)
            {
                // the heave: he dips, and heaves him up over his head, round and up
                const progress = seg(time, EP.WHIRL, EP.REL);
                const dip      = Math.sin(Math.PI * Math.min(1, progress * 1.6));
                f.lHips = hermite({ p0: pW, v0: vW, p1: state.pRel, v1: vRel, time: EP.REL - EP.WHIRL, progress });
                const first  = Math.atan2(f.lHips[0] - P, f.lHips[2]);
                const angle2 = fromQ(turn(qFlat, toQ(first + Math.PI, -0.3, 0.6 * spin), ease(progress)));
                Object.assign(L, { x: f.lHips[0], z: f.lHips[2], yaw: angle2.yaw, air: 0, p: { ...flailing(time), pitch: angle2.pitch, roll: angle2.roll } });
                W.yaw = first;
                W.p = { ...mixPose(HAMMER, OVERHEAD, ease(progress)), l0k: lerp(HAMMER.l0k, OVERHEAD.l0k, ease(progress)) + 0.5 * dip * (1 - progress), l1k: lerp(HAMMER.l1k, OVERHEAD.l1k, ease(progress)) + 0.5 * dip * (1 - progress) };
                // (his hands opening as he heaves, and he lets go at the top)
                f.grip = progress < EPIC_FRAME_PROGRESS_THRESHOLD ? 1 : lerp(0.92, 0.6, seg(progress, 0.1, 1));
                f.cam = { wide: 0.5, y: 1.0 * progress, take: true };

                return f;
            }

            // up into the dark, tumbling, and down: a gravity arc, slowed at the top (the move's clock), frozen just before he hits
            applyDown();

            function applyDown()
            {
                const progress2 = time - EP.REL;
                const aR        = Math.atan2(state.pRel[0] - P, state.pRel[2]);
                const qRel      = toQ(aR + Math.PI, -0.3, 0.6 * spin);
                const qLand     = toQ(state.land.yaw, DOWN.pitch, 0);
                const axis      = new Vector3(Math.cos(aR), 0, -Math.sin(aR));
                const TURNS     = 2 * TAU;
                f.grip = Math.max(0, 1 - progress2 / 0.08) * 0.6;

                applyFly();

                function applyFly()
                {
                    if (progress2 < EP.FLY)
                    {
                        const factor2 = progress2 / EP.FLY;
                        const qa      = new Quaternion().setFromAxisAngle(axis, TURNS * (1 - factor2));
                        const base    = turn(new Quaternion().setFromAxisAngle(axis, -TURNS).multiply(qRel), qLand, ease(factor2));
                        const other2  = fromQ(qa.multiply(base));
                        f.lHips = fly({ p0: state.pRel, p1: state.pLand, time: EP.FLY, tau: progress2 });
                        Object.assign(L, { x: f.lHips[0], z: f.lHips[2], yaw: other2.yaw, air: 0, p: { ...mixPose(flailing(time), DOWN, ease(seg(factor2, 0.6, 1))), pitch: other2.pitch, roll: other2.roll } });
                        const up = clamp01((f.lHips[1] - context.ring.top - 1) / 5);
                        f.cam = { y: 4.2 * up, wide: 0.5 + 0.35 * up, take: true };
                    }
                    else
                    {
                        // the crater: squashed into the clay, a bounce, and still
                        const second = progress2 - EP.FLY;
                        L.x = state.land.x;
                        L.z = state.land.z;
                        L.yaw = state.land.yaw;
                        L.p = second < EPIC_FRAME_SECOND_THRESHOLD ? { ...DOWN, sq: 1 - 0.38 * Math.sin((second / 0.16) * Math.PI) } : DOWN;

                        const chooseAir = (): number =>
                        {
                            if (second < EPIC_FRAME_SECOND_THRESHOLD)
                            {
                                return -0.05 * Math.sin((second / 0.16) * Math.PI);
                            }

                            if (second < EPIC_FRAME_SECOND_THRESHOLD_2)
                            {
                                return 0.2 * Math.sin(((second - 0.16) / 0.34) * Math.PI);
                            }

                            return 0;
                        };

                        L.air = chooseAir();
                        f.sink = second < EPIC_FRAME_SECOND_THRESHOLD;
                        f.agitate = lerp(1, 0.2, seg(second, 0.3, 0.8));
                        f.cam = { wide: 0.45 * (1 - seg(second, 0.3, 0.9)), take: true };
                    }
                }

                const face2 = Math.atan2(state.land.x - P, state.land.z);
                const aR2   = aR;
                const kT    = ease(seg(progress2, 0, 0.5));
                const onBy  = ((face2 - aR2) * spin + 4 * TAU) % TAU;
                W.yaw = aR2 + spin * onBy * kT;
                const up   = ease(seg(progress2, 0.7, EP.FLY - 0.35));
                const down = easeIn(seg(progress2, EP.FLY - 0.12, EP.FLY));
                W.p = progress2 < EPIC_FRAME_PROGRESS_THRESHOLD_2 ? mixPose(OVERHEAD, SHIKO_LOW, ease(seg(progress2, 0.05, 0.5))) : mixPose(mixPose(SHIKO_LOW, STAMP_UP, up), SHIKO_LOW, down);

                if (progress2 < EPIC_FRAME_PROGRESS_THRESHOLD_2)
                {
                    W.p = pivot(W.p, onBy * kT, 0.15);
                }
            }

            return f;
        }
    }
}

export const epic: FinishMove = {
    lands: unwarp(EP_LAND, epicKeys), done: unwarp(EP_LAND, epicKeys) + 0.85, nameAt: EP.REL, frame: epicFrame,
    beats({ context, fx, t0, t1 })
    {
        const first  = epicT(t0);
        const second = epicT(t1);

        applyHips();

        function applyHips()
        {
            if (crossed(first, second, UE.WIND))
            {
                fx.dust(fx.at('W', 'foot1'), 6, 0.9);
                fx.react('charge');
            }

            for (let step = UE.WIND + 0.15; step < UE.RUN; step += 0.15)
            {
                if (crossed(first, second, step))
                {
                    fx.dust(fx.at('L', 'foot0'), 3, 0.7);
                }
            }

            // the whirl: off his feet, speed lines, ink flying off him, dust round the champion's feet
            if (crossed(first, second, UE.RUN))
            {
                fx.screen({ lines: 0.6, for: EP.WHIRL - UE.RUN });
                fx.word('WHIRL!', fx.at('W', 'head'), { size: 0.8 });
            }

            for (let step2 = UE.RUN + 0.1; step2 < EP.REL; step2 += 0.09)
            {
                if (crossed(first, second, step2))
                {
                    fx.ink(fx.at('L', 'hips'), 3);

                    if (Math.round(step2 * 100) % 3 === 0)
                    {
                        fx.dust(fx.at('W', 'foot0'), 4, 1.1);
                    }
                }
            }

            // the launch: a flash, a knock, and the lines as he goes up
            if (crossed(first, second, EP.REL))
            {
                fx.screen({ lines: 1, flash: 'white', for: 1.2 });
                fx.hit(0.6, 0.6, 1.2);
                fx.react('upset');
                fx.burst(fx.at('L', 'hips'), 1.5);
            }
        }

        for (let step3 = EP.REL + 0.05; step3 < EP_LAND; step3 += 0.07)
        {
            if (crossed(first, second, step3))
            {
                fx.ink(fx.at('L', 'hips'), 4);
            }
        }

        // the stamp and the impact frame, frozen; then the crater
        if (crossed(first, second, EP_LAND - 0.04))
        {
            fx.screen({ impact: true, flash: 'black', lines: 1, text: 'SPLAT!', for: EP.FREEZE + 0.2 });
            fx.hit(0.4, 0, 1.3);
        }

        applyHips2();

        function applyHips2()
        {
            if (crossed(t0, t1, unwarp(EP_LAND, epicKeys) - 0.01))
            {
                const at     = fx.at('L', 'hips');
                const v3: V3 = [at[0], context.ring.top, at[2]];
                fx.ink(v3, 90);
                fx.dust(v3, 60, 3);
                fx.burst(v3, 3.2);
                fx.hit(1.2, 1, 1.6);
                fx.kick('L', 12);
                fx.react('win');

                for (let i = 0; i < BEATS_STEP_COUNT; i++)
                {
                    const an = (i / 10) * TAU;
                    fx.dust([v3[0] + 1.1 * Math.sin(an), v3[1], v3[2] + 1.1 * Math.cos(an)], 6, 2);
                }

                fx.dust(fx.at('W', 'foot1'), 10, 1.4);
            }
        }
    },
};
