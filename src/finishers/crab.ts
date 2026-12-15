import { at, crossed, ease, face, type FinishMove, fly, flyV, hipsAt, lerp, seg, type Ctx, type Frame, type V3 } from '../finishRig';
import { DRIVE, FIST, GRIP, STAND, steps } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';
import { BEATS_STEP_COUNT_2, BEATS_STEP_COUNT_3, CLOSE, CRAB_LOW, EPIC_FRAME_SECOND_THRESHOLD, EPIC_FRAME_SECOND_THRESHOLD_2, add, hermite, onShell, sub, turn, wrap } from './crabShuffle';

export { tight } from './crabShuffle';
import { EP_APEX, EP_BRAKE, EP_COIN, EP_FLY, EP_G, EP_LAND, EP_LAND_REAL, EP_LET, EP_MID, EP_NEAR, EP_SPIN, EP_THROW, EP_TOP, EP_W, LO_HIGH, LO_LIFT, LO_SINK, LO_UP, SHELL_AT, SHELL_P, SHELL_R, TSURI, epAngle, epSpeed, epTau, epYawLand, epYawRel, onShellHips, pedal } from './crabLift';

export { heavy, champTight, champGrand } from './crabLift';

function epicFrame(context: Ctx): Frame
{
    const time          = epTau(context.t);
    const dir           = context.lSide;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const take          = ease(seg(context.t, 0, 0.15));
    const at2           = at({ who: context.l, x: context.L0.x, pose: CRAB_LOW, partial: { z: context.L0.z * zk } });
    const at3           = at({ who: context.w, x: context.L0.x - dir * context.D * CLOSE, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at3, L: at2, grip: take, hold: take * (1 - ease(seg(time, LO_LIFT, LO_LIFT + 0.15))) };
    // the lift, as the lift-out's: he sinks, pulls him in, drives up
    const sink = Math.sin(Math.PI * seg(time, LO_SINK, LO_LIFT + 0.08));
    const lift = ease(seg(time, LO_LIFT, LO_UP));
    at3.p = mixPose(mixPose(GRIP, DRIVE, ease(seg(time, 0, 0.2))), TSURI, ease(seg(time, LO_SINK, LO_LIFT)));
    at3.p = { ...at3.p, l0k: at3.p.l0k + 0.45 * sink, l1k: at3.p.l1k + 0.45 * sink, l0x: at3.p.l0x + 0.2 * sink, l1x: at3.p.l1x + 0.2 * sink };
    at2.p = { ...mixPose(GRIP, { ...CRAB_LOW, bend: 0.58, head: -0.3 }, ease(seg(time, 0, 0.25))), l0k: CRAB_LOW.l0k + 0.05 * Math.sin(time * 21) };
    const H0 = hipsAt(at2, context.ring);
    // the spin: the champion turns on the spot (his feet stepping round), the crab held out at his belly, legs flung out
    applyApplyAt3();

    function applyApplyAt3()
    {
        const th    = face(context.w) + epAngle(time);
        const width = epSpeed(time) / EP_W;
        // (where he stands: pulled in to the crab as he lifted him, then he spins there)
        const cx = context.L0.x - dir * context.D * EP_NEAR;
        applyAt3();

        function applyAt3()
        {
            const cz = context.L0.z * zk;
            at3.x = lerp(context.L0.x - dir * context.D * CLOSE, cx, ease(seg(time, LO_SINK, LO_UP)));
            at3.z = cz;
            at3.yaw = th;
            const dip = Math.sin(Math.PI * seg(time, EP_BRAKE + 0.1, EP_THROW + 0.04));
            const hop = time < EP_THROW ? 0 : 0.38 * Math.sin(Math.PI * seg(time, EP_THROW, EP_LET + 0.3));
            at3.air = hop;

            if (time >= EP_SPIN && time < EP_THROW)
            {
                at3.p = { ...steps(TSURI, epAngle(time) * 1.6, 0.18), pitch: -0.12 * width, l0k: TSURI.l0k + 0.5 * dip, l1k: TSURI.l1k + 0.5 * dip, l0x: TSURI.l0x + 0.25 * dip, l1x: TSURI.l1x + 0.25 * dip };
            }
            else if (time >= EP_THROW)
            {

                const factor = ease(seg(time, EP_THROW, EP_LET));
                const UPX    = pose({ l0x: 0.1, l1x: -0.1, l0k: 0.2, l1k: 0.3, l0z: 0.2, l1z: 0.2, bend: -0.1, head: -0.4, a0x: 2.9, a1x: 2.9, a0z: 0.25, a1z: 0.25, a0e: 0.2, a1e: 0.2 });
                at3.p = mixPose({ ...TSURI, l0k: TSURI.l0k + 0.5, l1k: TSURI.l1k + 0.5 }, UPX, factor);
                const land = Math.sin(Math.PI * seg(time, EP_LET + 0.28, EP_LET + 0.55));
                at3.p = { ...at3.p, l0k: at3.p.l0k + 0.7 * land, l1k: at3.p.l1k + 0.7 * land, l0x: at3.p.l0x + 0.35 * land, l1x: at3.p.l1x + 0.35 * land };
                const tb = ease(seg(time, EP_LET + 0.75, EP_LET + 1.05));

                if (tb > 0)
                {
                    at3.yaw = th + Math.PI * tb;
                    const ph = seg(time, EP_LET + 0.75, EP_LET + 1.05) * Math.PI * 2;
                    at3.p = tb < 1 ? steps(mixPose(at3.p, STAND, tb), ph, 0.15) : mixPose(STAND, { ...FIST, head: 0.1 }, ease(seg(time, EP_LET + 1.05, EP_LET + 1.3)));
                }
            }
        }

        // the crab: lifted, then held out and swung round, then hurled
        const ped   = pedal(time * (16 + 10 * width)) as Pose;
        const flung = { ...CRAB_LOW, ...ped, bend: 0.2, a0x: 2.2 + 0.4 * Math.sin(time * 17), a1x: 2.0 + 0.4 * Math.sin(time * 17 + 2), a0z: 0.9, a1z: 0.9, a0e: 0.3 + 1.1 * Math.max(0, Math.sin(time * 19)), a1e: 0.3 + 1.1 * Math.max(0, Math.sin(time * 19 + 2)) };

        const held = (T2: number): V3 =>
        {
            const t2     = face(context.w) + epAngle(T2);
            const f2: V3 = [Math.sin(t2), 0, Math.cos(t2)];
            const ch     = hipsAt({ ...at3, yaw: t2, air: 0 }, context.ring);
            const n2     = context.D * lerp(CLOSE, EP_NEAR, ease(seg(T2, LO_SINK, LO_UP)));
            const d2     = Math.sin(Math.PI * seg(T2, EP_BRAKE + 0.1, EP_THROW + 0.04));

            return [ch[0] + f2[0] * n2, H0[1] + (LO_HIGH + 0.08) * ease(seg(T2, LO_LIFT, LO_UP)) + 0.12 * (epSpeed(T2) / EP_W) - 0.18 * d2, ch[2] + f2[2] * n2];
        };

        applyRel();

        function applyRel()
        {
            if (time >= LO_LIFT && time < EP_THROW)
            {
                frame2.lHips = held(time);
                at2.yaw = th + Math.PI;
                at2.p = mixPose(at2.p, { ...flung, pitch: 0.1 + 0.32 * width * width }, lift);
            }

            // the throw, from the bottom of the dip, up over the champion's head as fast as he'll fly
            const rel  = epRelease(context);
            const vRel = flyV({ p0: add(rel, turn({ v3: EP_MID, yaw: epYawRel(context), pitch: 0.1 })), p1: epMidLand(context), time: EP_FLY, tau: 0, group: EP_G });

            if (time >= EP_THROW && time < EP_LET)
            {
                frame2.lHips = hermite({ p0: held(EP_THROW), v0: [0, 0, 0], p1: rel, v1: vRel, time: EP_LET - EP_THROW, progress: time - EP_THROW });
                at2.yaw = epYawRel(context);
                at2.p = { ...flung, pitch: 0.1 };
                frame2.grip = take * (1 - ease(seg(time, EP_LET - 0.06, EP_LET)));
            }

            if (time >= EP_LET)
            {
                frame2.grip = 0;
                frame2.hold = 0;
                const progress = Math.min(time, EP_LAND) - EP_LET;
                const yr       = epYawRel(context);
                // (tumbling over backwards on the way up, twice and onto his shell at the top; then flat, spinning)
                const pr = 0.1;

                const applyYaw = () =>
                {
                    const pitch = progress < EP_APEX ? pr + (SHELL_P - 4 * Math.PI - pr) * ease(progress / EP_APEX) : SHELL_P;
                    const ud    = Math.max(0, progress - EP_APEX);
                    const Td    = EP_FLY - EP_APEX;
                    let yaw     = yr + (0.5 * EP_COIN * ud * ud) / Td;
                    const air   = { ...onShell(time, 1), pitch: wrap(pitch) };
                    at2.p = progress < EP_APEX ? { ...flung, pitch: wrap(pitch), l0z: 0.9, l1z: 0.9 } : mixPose({ ...flung, pitch: SHELL_P }, air, ease(seg(ud, 0, 0.3)));

                    if (time < EP_LAND)
                    {
                        at2.yaw = yaw;
                        const v3 = fly({ p0: add(rel, turn({ v3: EP_MID, yaw: yr, pitch: pr })), p1: epMidLand(context), time: EP_FLY, tau: progress, group: EP_G });
                        frame2.lHips = sub(v3, turn({ v3: EP_MID, yaw, pitch: at2.p.pitch }));
                    }
                    else
                    {
                        // in the crater: spinning on his shell like a top, wobbling faster as it dies, till he stops
                        const second = time - EP_LAND;
                        const yl     = epYawLand(context);
                        yaw = yl + EP_COIN * EP_TOP * (1 - Math.exp(-second / EP_TOP));
                        const start    = 0.24 * Math.exp(-second * 2.2);
                        const ph       = 7 * second + 9 * second * second;
                        const position = SHELL_P + 0.6 * start * Math.cos(ph);
                        const right    = start * Math.sin(ph);
                        at2.yaw = yaw;
                        at2.p = { ...onShell(time, 0.5 + 0.5 * Math.exp(-second * 2)), pitch: position, roll: right, sq: second < EPIC_FRAME_SECOND_THRESHOLD ? 1 - 0.2 * Math.sin((second / 0.12) * Math.PI) : 1 };
                        frame2.lHips = add(onShellHips({ v3: epShellLand(context), yaw, position, right, P0: SHELL_P, R0: 0 }), [0, second < EPIC_FRAME_SECOND_THRESHOLD_2 ? 0.07 * Math.sin((second / 0.22) * Math.PI) : 0, 0]);
                    }
                };

                applyYaw();
            }
        }

        // the camera: back and up with him, and down for the crash
        const crabY = (frame2.lHips ?? H0)[1] - context.ring.top;
        frame2.cam = { take: true, wide: 0.25 + 0.35 * ease(seg(time, EP_SPIN, EP_THROW)) + 0.15 * ease(seg(time, EP_LET, EP_LET + 0.5)) - 0.2 * ease(seg(time, EP_LAND - 0.4, EP_LAND + 0.4)), y: time < EP_LET ? 0.4 * ease(seg(time, LO_LIFT, EP_SPIN)) : Math.max(0.3, lerp(0.4, crabY * 0.75, ease(seg(time, EP_LET, EP_LET + 0.3)))) };
    }

    return frame2;
}

function epRelease(context: Ctx): V3
{
    const th = face(context.w) + epAngle(EP_THROW);
    const cx = context.L0.x - context.lSide * context.D * EP_NEAR;

    return [cx + Math.sin(th) * 0.35, context.ring.top + 2.4, Math.cos(th) * 0.35];
}

const epShellLand = (context: Ctx): V3 => [context.L0.x - context.lSide * context.D * EP_NEAR - context.lSide * 1.5, context.ring.top + SHELL_R, 0.35];
const epMidLand   = (context: Ctx): V3 => add(sub(epShellLand(context), turn({ v3: SHELL_AT, yaw: epYawLand(context), pitch: SHELL_P })), turn({ v3: EP_MID, yaw: epYawLand(context), pitch: SHELL_P }));

export const epic: FinishMove = {
    lands: EP_LAND_REAL + 0.01, done: 6.4, nameAt: EP_LET, frame: epicFrame,
    beats({ context, fx, t0, t1 })
    {
        const first  = epTau(t0);
        const second = epTau(t1);

        applyApplyDust();

        function applyApplyDust()
        {
            if (crossed(first, second, LO_LIFT + 0.05))
            {
                fx.kick('W', 2.5);
                fx.kick('L', 2);
                fx.react('charge');
            }

            applyDust();

            function applyDust()
            {
                if (crossed(first, second, EP_SPIN + 0.2))
                {
                    fx.screen({ lines: 0.6, for: 1.4 });
                    fx.react('upset');
                }

                // the claws snapping as he goes round, dust off the champion's feet
                const SN = ['SNIP!', 'SNAP!', 'CLACK!'];

                for (let index = 0; index < BEATS_STEP_COUNT_3; index++)
                {
                    if (crossed(first, second, EP_SPIN + 0.15 + index * 0.22))
                    {
                        fx.word(SN[index % 3], fx.at('L', index % 2 ? 'hand1' : 'hand0'), { size: 0.9 + 0.08 * index });
                        fx.dust(fx.at('W', index % 2 ? 'foot0' : 'foot1'), 4, 0.8);
                    }
                }

                if (crossed(first, second, EP_BRAKE + 0.05))
                {
                    fx.dust(fx.at('W', 'foot0'), 10, 1.2);
                    fx.dust(fx.at('W', 'foot1'), 10, 1.2);
                    fx.kick('L', 3);
                }

                if (crossed(first, second, EP_LET))
                {
                    fx.screen({ flash: 'white', lines: 1, for: 0.5 });
                    fx.hit(0.6, 0.5, 1.3);
                    fx.dust(fx.at('W', 'foot0'), 16, 1.6);
                    fx.kick('W', 3);
                }

                if (crossed(first, second, EP_LET + 0.5))
                {
                    fx.dust(fx.at('W', 'foot0'), 8, 1);
                    fx.dust(fx.at('W', 'foot1'), 8, 1);
                }
            }

            // at the top, slowed: his claws going
            for (const [scale, width] of [[EP_LET + 0.62, 'SNIP!'], [EP_LET + 0.75, 'SNAP!'], [EP_LET + 0.88, 'SNIP!']] as const)
            {
                if (crossed(first, second, scale))
                {
                    fx.word(width, fx.at('L', scale > EP_LET + 0.7 && scale < EP_LET + 0.8 ? 'hand0' : 'hand1'), { size: 1.3 });
                }
            }

            if (crossed(first, second, EP_LET + 1.0))
            {
                fx.screen({ lines: 0.8, for: 0.8 });
            }
        }

        // the crash: the impact frame, the crater, the shockwave
        if (t0 < EP_LAND_REAL && t1 >= EP_LAND_REAL)
        {
            const at = fx.at('L', 'belly');
            fx.screen({ impact: true, flash: 'white', text: 'SHELL SHOCK!', for: 1.0 });
            fx.hit(1.3, 1, 1.5);
            fx.burst(at, 2.6);
            fx.dust(at, 46, 3.2);
            fx.kick('L', 9);
            fx.react('win');
        }

        // the dust thrown up by his spin on the shell
        for (let index2 = 1; index2 <= BEATS_STEP_COUNT_2; index2++)
        {
            if (crossed(first, second, EP_LAND + index2 * 0.18))
            {
                fx.dust(fx.at('L', 'chest'), 6, 1);
            }
        }

        void context;
    },
};
