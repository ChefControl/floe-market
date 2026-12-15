import { at, clamp01, crossed, type Ctx, DOWN_FRONT, ease, type FinishMove, type Frame, fly, hipsAt, lerp, seg, type V3, yawTo } from '../finishRig';
import { SHIKO_LOW, steps } from '../poses';
import { mixPose, type Pose } from '../rikishi';
import { BEATS_FACTOR_THRESHOLD, BEATS_STEP_COUNT, HEAVE, PI, POINT, SHARKNADO_SCALE_THRESHOLD, SHARKNADO_SCALE_THRESHOLD_2, STAR, add, hop, qYXZ, realOf, squash, standAt, turned, wrap } from './sharkRush';

export { tight, heavy } from './sharkRush';
import { EP, EP_HIT, NADO, epT, spinAt } from './sharkSpin';

export { champTight, champGrand } from './sharkSpin';

function sharknado(context: Ctx): Frame
{
    const time   = epT(context.t);
    const lSide2 = context.lSide;
    const ring   = context.ring;
    const top    = ring.top;
    const left   = context.l;

    return finishNado();

    function finishNado()
    {
        if (time < NADO.rel)
        {
            const scale = spinAt(context, time, NADO);

            return {
                W:       scale.C, L:       scale.S, lHips:   scale.sH, grip:    ease(seg(time, 0, 0.2)), hold:    0.6 * (1 - ease(seg(time, NADO.lock, NADO.lift))), agitate: Math.max(0.3, scale.sp),
                cam:     { wide: 0.45 * ease(seg(time, NADO.lift, NADO.rel)), y: 0.4 * ease(seg(time, NADO.lift, NADO.rel)), take: true },
            };
        }

        // the heave: straight up to the beams, spinning like a thrown star; slow at the top; face first into the clay
        const radius        = spinAt(context, NADO.rel, NADO);
        const scale2        = time - NADO.rel;
        const p0            = radius.sH!;
        const spot: V3      = [-lSide2 * 0.55, 0, 0.35];
        const yaw0          = radius.S.yaw;
        const w0            = radius.om;
        const w1            = Math.sign(w0) * 1.2;
        const dyaw          = (tau: number) => w0 * tau - (w0 - w1) * tau * tau / (2 * EP.fly);
        const land          = standAt(at({ who: left, x: spot[0], pose: DOWN_FRONT, partial: { yaw: yaw0 + dyaw(EP.fly) } }), [spot[0], top, spot[2]], ring);
        const p1            = hipsAt({ ...land, air: 0 }, ring);
        const frame2: Frame = { W: radius.C, L: radius.S, grip: 0, hold: 0, agitate: 1 };

        applyApplyYaw();

        function applyApplyYaw()
        {
            if (scale2 < EP.fly)
            {
                const factor   = scale2 / EP.fly;
                const hips     = fly({ p0, p1, time: EP.fly, tau: scale2, group: EP.g });
                const rotation = qYXZ(yaw0 + dyaw(scale2), lerp(NADO.tilt, DOWN_FRONT.pitch, ease(seg(factor, 0.6, 1))), 0.25 * Math.sin(factor * PI));
                frame2.L = turned({ ...radius.S, p: mixPose(radius.S.p, STAR, ease(clamp01(factor * 3))) }, rotation, hips);
                frame2.lHips = hips;
                frame2.cam = { y: Math.max(0.4, (hips[1] - top) * 0.7), wide: 0.45 + 0.5 * Math.sin(Math.min(1, factor * 1.4) * PI / 2), take: true };
            }
            else
            {
                const second = scale2 - EP.fly;
                const a0     = { ...land, air: 0 };
                frame2.L = { ...a0, p: { ...mixPose(STAR, DOWN_FRONT, ease(seg(second, 0, 0.12))), sq: squash(second, 0.3) } };
                frame2.lHips = add(p1, [0, hop(second, 0.12), 0]);
                frame2.cam = { y: 0.4 * (1 - ease(seg(second, 0.2, 0.9))), wide: 0.95 - 0.6 * ease(seg(second, 0.1, 0.9)), take: true };
            }

            applyYaw();

            function applyYaw()
            {
                const C0    = radius.C;
                const look  = yawTo(C0, { x: spot[0], z: spot[2] });
                const turnK = ease(seg(scale2, 0.35, 0.95));
                const yaw   = C0.yaw + wrap(look - C0.yaw) * turnK;
                let point: Pose;

                if (scale2 < SHARKNADO_SCALE_THRESHOLD)
                {
                    point = mixPose(C0.p, HEAVE, ease(seg(scale2, 0, 0.08)));
                }
                else if (scale2 < SHARKNADO_SCALE_THRESHOLD_2)
                {
                    point = steps(mixPose(HEAVE, POINT, ease(seg(scale2, 0.3, 0.6))), turnK * 3 * PI, 0.12);
                }
                else if (scale2 < EP.fly - 0.35)
                {
                    point = POINT;
                }
                else if (scale2 < EP.fly)
                {
                    point = mixPose(POINT, { ...SHIKO_LOW, l1x: 0.55, l1z: 1.2, l1k: 0.6, l0x: 0.3, l0k: 0.4, side: 0.3 }, ease(seg(scale2, EP.fly - 0.35, EP.fly - 0.12)));
                }
                else
                {
                    point = mixPose({ ...SHIKO_LOW, l1x: 0.55, l1z: 1.2, l1k: 0.6, l0x: 0.3, l0k: 0.4, side: 0.3 }, SHIKO_LOW, ease(seg(scale2, EP.fly, EP.fly + 0.06)));
                }

                frame2.W = { ...C0, yaw, p: point };
            }
        }

        return frame2;
    }
}

const EP_REL_REAL = NADO.rel;

export const epic: FinishMove = {
    lands: realOf(epT, EP_HIT), done: realOf(epT, EP_HIT + EP.end - EP.fly), nameAt: EP_REL_REAL + 0.2, front: true, frame: sharknado,
    beats({ context, fx, t0, t1 })
    {
        const first  = epT(t0);
        const second = epT(t1);
        const hitAt  = realOf(epT, EP_HIT);

        if (crossed(first, second, NADO.lock + 0.12))
        {
            fx.kick('W', 3);
            fx.kick('L', 3);
        }

        if (crossed(first, second, NADO.lift))
        {
            fx.react('edge');
        }

        // the tornado: dust whirled up round them, thicker as he spins faster, and speed lines
        applyNado();

        function applyNado()
        {
            if (first >= NADO.lift && first < NADO.rel)
            {
                for (let step = Math.ceil(first / 0.06) * 0.06; step <= second && step < NADO.rel; step += 0.06)
                {
                    const factor = seg(step, NADO.lift, NADO.rel);
                    const hp     = fx.at('W', 'hips');
                    const ang    = step * 23;
                    const rr     = 0.9 + 1.1 * factor;
                    fx.dust([hp[0] + Math.cos(ang) * rr, context.ring.top + 0.05, hp[2] + Math.sin(ang) * rr], 2 + Math.round(6 * factor), 0.6 + 1.4 * factor);

                    if (factor > BEATS_FACTOR_THRESHOLD)
                    {
                        fx.screen({ lines: factor, for: 0.12 });
                    }
                }
            }

            if (crossed(first, second, NADO.rel - 0.7))
            {
                const v32 = fx.at('W', 'head');
                fx.word('SHARKNADO!', [v32[0], v32[1] + 1.6, v32[2]], { size: 1.6, fill: '#8FD3FF', life: 1.2 });
                fx.react('charge');
            }

            // the heave: a white flash and a freeze, and he's gone up
            if (t0 < NADO.rel && t1 >= NADO.rel)
            {
                fx.screen({ flash: 'white', impact: true, for: 0.12 });
                fx.hit(0.5, 0.6, 1.3);
                fx.burst(fx.at('L', 'hips'), 1.6);
                fx.dust(fx.at('W', 'foot0'), 20, 2.2);
                fx.kick('L', 8);
            }
        }

        if (crossed(first, second, NADO.rel + EP.slow0))
        {
            fx.screen({ lines: 0.7, for: 1.4 });
            fx.react('upset');
        }

        // the impact: a freeze, the picture inverted, a crater, the shockwave
        applyHips();

        function applyHips()
        {
            if (t0 < hitAt && t1 >= hitAt)
            {
                const v33 = fx.at('L', 'hips');
                const y   = context.ring.top + 0.05;
                fx.screen({ impact: true, flash: 'white', for: 0.16 });
                fx.hit(1.0, 0.8, 1.5);
                fx.kick('L', 12);
                fx.kick('W', 4);
                fx.burst([v33[0], y, v33[2]], 2.6);

                for (let i = 0; i < BEATS_STEP_COUNT; i++)
                {
                    const ang = (i / 12) * PI * 2;
                    fx.dust([v33[0] + Math.cos(ang) * 1.2, y, v33[2] + Math.sin(ang) * 1.2], 6, 2.0);
                }

                fx.word('KA-BOOM!', [v33[0], v33[1] + 1.4, v33[2]], { size: 1.6, fill: '#FFD34A', life: 1.2 });
                fx.dust(fx.at('W', 'foot1'), 10, 1.4);
                fx.react('win');
            }
        }

        if (t0 < hitAt + 0.25 && t1 >= hitAt + 0.25)
        {
            fx.screen({ lines: 0.3, for: 0.5 });
        }
    },
};
