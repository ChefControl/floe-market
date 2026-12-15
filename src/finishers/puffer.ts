import { type At, at, type Ctx, crossed, ease, easeOut, face, type FinishMove, type Frame, lerp, seg, type V3 } from '../finishRig';
import { BRACE, DRIVE, SHIKO_LOW, shikoUp, steps } from '../poses';
import { mixPose } from '../rikishi';
import { BALL, BEATS_STEP_COUNT, EPIC_MOVE_CONTEXT_T_THRESHOLD, EPIC_MOVE_DISTANCE_THRESHOLD, EPIC_MOVE_DISTANCE_THRESHOLD_2, HUG, LIMP, POWER, SPLAT, TUCK, add, flap, from0, hugD, jet, puff0 } from './pufferBounce';

export { tight } from './pufferBounce';
import { EP, EP_DROP, EP_LAND, EP_LANDR, GE, LOOK_UP, SHIELD, epT, epicFlight } from './pufferSqueeze';

export { heavy, champTight, champGrand } from './pufferSqueeze';

function epicMove(context: Ctx): Frame
{
    const time        = epT(context.t);
    const lSide2      = context.lSide;
    const width       = context.w;
    const left        = context.l;
    const zk          = 1 - ease(seg(context.t, 0, 0.4));
    const press       = ease(seg(context.t, 0, 0.25));
    const environment = lSide2 * (context.ring.r + 0.02);
    const strain      = ease(seg(time, EP.swell, EP.pop));
    const quiver      = Math.sin(time * 53) * 0.03 * strain;

    const choosePuff4 = () =>
    {
        if (time < EP.close)
        {
            return puff0(context);
        }

        if (time < EP.pop)
        {
            return lerp(puff0(context), 1, easeOut(seg(time, EP.close, EP.swell)));
        }

        return 1 - easeOut(seg(time, EP.pop, EP.pop + EP.te * 0.8));
    };

    const puff          = choosePuff4();
    const at2           = at({ who: width, x: context.W0.x, pose: DRIVE, partial: { z: context.W0.z * zk } });
    const at3           = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: ease(seg(context.t, 0.03, 0.26)), hold: 0, puff, agitate: 1, cam: { take: true, y: 0.3 * strain, wide: 0.1 * strain } };
    const lx            = lerp(context.L0.x, environment, ease(seg(time, 0, EP.close)));

    const relAt = (time2: number): At =>
    {
        const factor = seg(time2, EP.close, EP.swell);
        const st     = ease(seg(time2, EP.swell, EP.pop));

        return { ...at3, x: lx, z: 0, air: 0, p: { ...flap(mixPose(BRACE, { ...BALL, a0x: 0.9, a1x: 0.9 }, ease(factor)), time2, factor), sq: 1 + 0.12 * st + Math.sin(time2 * 53) * 0.03 * st } };
    };

    const wAt = (time2: number) => lx - lSide2 * hugD(context, time2 < EP.pop ? lerp(puff0(context), 1, easeOut(seg(time2, EP.close, EP.swell))) : 1, press);

    return finishApplyLegUp();

    function finishApplyLegUp()
    {
        if (time < EP.pop)
        {
            // the hug; he blows up as big as he's ever been; the squeeze, the ball quivering, the champion sunk deep
            const at4 = relAt(time);
            at3.x = at4.x;
            at3.p = context.t < EPIC_MOVE_CONTEXT_T_THRESHOLD ? mixPose(context.L0.p, at4.p, ease(context.t / 0.18)) : at4.p;
            at2.x = wAt(time);
            at2.p = time < EP.swell ? from0(context, context.W0, steps(mixPose(DRIVE, HUG, ease(seg(time, 0, EP.close))), time * 18, 0.1 * seg(time, EP.close, EP.swell))) : { ...mixPose(HUG, POWER, strain), bend: POWER.bend + quiver };

            return frame2;
        }

        // POP: up and away
        const tau   = time - EP.pop;
        const rel   = relAt(EP.pop);
        const fight = epicFlight(context, rel);
        frame2.grip = 1 - ease(seg(tau, 0, 0.04));
        // the champion: blown back a step by the jet, staring up after him; then the stamp, landing with him
        const blown = easeOut(seg(tau, 0, 0.45));
        const up    = ease(seg(tau, 0.3, 0.8));
        at2.x = wAt(EP.pop) - lSide2 * 0.42 * blown;
        applyLegUp();

        function applyLegUp()
        {
            const legUp = ease(seg(time, EP_LAND - 0.62, EP_LAND - 0.2));
            const stamp = ease(seg(time, EP_LAND - 0.1, EP_LAND));
            let wp      = mixPose(mixPose(POWER, steps(SHIELD, tau * 16, 0.14 * (1 - blown)), ease(seg(tau, 0, 0.1))), LOOK_UP, up);

            if (legUp > 0)
            {
                wp = mixPose(wp, mixPose(shikoUp(0), SHIKO_LOW, stamp), legUp);
            }

            at2.p = wp;
            const climb = time < EP_LAND ? 1 : 1 - ease(seg(time, EP_LAND, EP_LAND + 0.5));

            if (tau < EP.te)
            {
                // the rocket: flipped head down, the air jetting out of his mouth, spinning, zigzagging up under the beams
                const applyEnv = () =>
                {
                    const entry = tau / EP.te;
                    const env   = (1 - entry) * (1 - entry);
                    const hp    = jet({ p0: fight.p0, v0: fight.v0, v3: fight.a, te: EP.te, tau, group: GE });
                    frame2.lHips = [hp[0] + 0.55 * Math.sin(tau * 17) * env, hp[1], hp[2] + 0.75 * Math.sin(tau * 11 + 0.5) * env];
                    at3.x = frame2.lHips[0];
                    at3.z = frame2.lHips[2];
                    at3.yaw = face(left) + 16 * (tau - (0.4 * tau * tau) / EP.te);
                    const flip = ease(seg(tau, 0.04, 0.32));
                    at3.p = { ...mixPose(rel.p, flap(TUCK, time, 1 - entry), ease(seg(tau, 0, 0.2))), sq: lerp(rel.p.sq, 1.06, entry), pitch: 2.85 * flip + 0.25 * Math.sin(tau * 13) * env, roll: 0.3 * Math.sin(tau * 9) * env };
                    frame2.cam = { take: true, y: lerp(0.3, 4.2, ease(seg(tau, 0, 0.7))), wide: lerp(0.1, 0.7, ease(seg(tau, 0, 0.6))) };
                };

                applyEnv();
            }
            else if (time < EP_LAND)
            {
                // spent: he hangs up there, empty... and drops like a stone, turning over onto his back as he falls
                const applyAt3 = () =>
                {
                    const distance = tau - EP.te;
                    const factor   = distance / EP_DROP;
                    frame2.lHips = add(add(fight.pe, fight.ve, distance), [0, -0.5 * GE * distance * distance, 0]);
                    at3.x = frame2.lHips[0];
                    at3.z = frame2.lHips[2];
                    at3.yaw = face(left) + 16 * (EP.te - 0.4 * EP.te) + 1.5 * distance;
                    at3.yaw = lerp(at3.yaw, fight.land.yaw + Math.PI * 2 * Math.round((at3.yaw - fight.land.yaw) / (Math.PI * 2)), ease(factor));
                    const flat = mixPose({ ...LIMP, a0x: 2.5, a1x: 2.4, a0z: 1.2, a1z: 1.2, l0x: 0.9, l1x: 1.1 }, SPLAT, ease(seg(factor, 0.5, 1)));
                    at3.p = { ...flat, pitch: lerp(2.85, 2 * Math.PI + SPLAT.pitch, ease(seg(factor, 0.0, 0.85))), seat: lerp(0.3, 1, ease(seg(factor, 0.4, 1))) };
                    const hy = frame2.lHips[1] - 0.6;
                    frame2.cam = { take: true, y: Math.max(0.6, Math.min(4.4, hy * 0.85)), wide: lerp(0.7, 0.45, ease(factor)) };
                };

                applyAt3();
            }
            else
            {
                // into the floor: flat in a crater, squashed, a little bounce
                const distance2 = time - EP_LAND;
                at3.x = fight.land.x;
                at3.z = fight.land.z;
                at3.yaw = fight.land.yaw;
                at3.p = distance2 < EPIC_MOVE_DISTANCE_THRESHOLD ? { ...SPLAT, sq: 1 - 0.3 * Math.sin((distance2 / 0.2) * Math.PI) } : SPLAT;
                at3.air = distance2 < EPIC_MOVE_DISTANCE_THRESHOLD_2 ? 0.06 * Math.sin((distance2 / 0.26) * Math.PI) * (distance2 > EPIC_MOVE_DISTANCE_THRESHOLD ? 1 : 0.3) : 0;
                frame2.cam = { take: true, y: 0.6 * climb, wide: 0.45 * climb };
            }
        }

        return frame2;
    }
}

export const epic: FinishMove = {
    lands: EP_LANDR, done: EP_LANDR + 0.16 + 0.95, nameAt: EP.pop + 0.06, frame: epicMove,
    beats({ context, fx, t0, t1 })
    {
        const first  = epT(t0);
        const second = epT(t1);

        applyHead();

        function applyHead()
        {
            if (crossed(first, second, EP.close + 0.02))
            {
                const v3 = fx.at('L', 'head');
                fx.word('PUFF!', [v3[0], v3[1] + 1.0, v3[2]], { size: 1.5, fill: '#FFE07A' });
                fx.kick('L', 6);
                fx.hit(0.15, 0, 0.6);
            }

            if (crossed(first, second, EP.swell + 0.1))
            {
                fx.screen({ lines: 0.45, for: 0.9 });
                fx.burst(fx.at('W', 'chest'), 0.9);
                fx.react('edge');
            }

            for (const x of [EP.swell + 0.35, EP.swell + 0.6, EP.swell + 0.8])
            {
                if (crossed(first, second, x))
                {
                    fx.kick('L', 3);
                    fx.dust(fx.at('W', 'foot0'), 4, 0.8);
                }
            }

            // the POP, frozen: an impact frame
            if (context.t >= EP.pop && t0 < EP.pop)
            {
                const v32 = fx.at('L', 'head');
                fx.screen({ impact: true, flash: 'white', lines: 1, for: 0.9 });
                fx.word('POP!', [v32[0], v32[1] + 0.8, v32[2]], { size: 2.0, fill: '#FFFFFF', life: 1.2 });
                fx.burst(fx.at('L', 'chest'), 2.4);
                fx.hit(0.6, 0.8, 1.3);
                fx.dust(fx.at('W', 'foot0'), 14, 1.6);
            }
        }

        if (crossed(first, second, EP.pop + 0.25))
        {
            const v33 = fx.at('L', 'head');
            fx.word('PFFFT', [v33[0], v33[1] - 0.4, v33[2]], { size: 1.3, fill: '#F7EFD6', life: 1.0 });
            fx.react('charge');
        }

        if (crossed(first, second, EP.pop + EP.te - 0.02))
        {
            const v34 = fx.at('L', 'head');
            fx.word('pfft...', [v34[0], v34[1] + 0.3, v34[2]], { size: 0.7, fill: '#F7EFD6', life: 1.2 });
        }

        if (crossed(first, second, EP.pop + EP.te + EP_DROP * 0.55))
        {
            fx.screen({ lines: 1, for: 0.5 });
        }

        applyBelly();

        function applyBelly()
        {
            if (context.t >= EP_LANDR && t0 < EP_LANDR)
            {
                const v35     = fx.at('L', 'belly');
                const v36: V3 = [v35[0], 0.05, v35[2]];
                fx.screen({ impact: true, flash: 'white', lines: 1, for: 0.7 });
                fx.hit(1.2, 1, 1.6);
                fx.burst(v36, 3);
                fx.dust(v36, 60, 3.2);
                fx.kick('L', 12);
                fx.react('win');

                for (let i = 0; i < BEATS_STEP_COUNT; i++)
                {
                    const radius = 1.3;
                    const angle  = (i / 10) * Math.PI * 2;
                    fx.dust([v36[0] + Math.cos(angle) * radius, 0.05, v36[2] + Math.sin(angle) * radius], 6, 1.6);
                }

                fx.dust(fx.at('W', 'foot0'), 12, 1.4);
            }
        }
    },
};
