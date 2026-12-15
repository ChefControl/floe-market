import { clamp01, crossed, type Ctx, ease, easeIn, easeOut, type FinishMove, fly, type Frame, hipsAt, lerp, seg, type V3, warp } from '../finishRig';
import { BRACE, LIE, SHIKO_LOW, shikoUp, STAND, steps } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';
import { BELT_THROW_SECOND_THRESHOLD, BELT_THROW_SECOND_THRESHOLD_2, B_LANDS, DENT_SECOND_THRESHOLD, GIANT_SWING_ST_THRESHOLD, PP_FACTOR_THRESHOLD, T_LOW, T_OVER, T_PULLED, T_SINK, T_TURN, U_SINK, X_BEATS_THRESHOLD, X_SPUN_FACTOR_THRESHOLD, ahead, bTau, end, mk, oshidashiMove, realAt, turnBetween, utchariMove } from './partnerThrows';

function beltThrow(context: Ctx): Frame
{
    const time = bTau(context.t);
    const dir  = context.lSide;
    const zk   = 1 - ease(seg(context.t, 0, 0.4));
    // the turn: a little the other way first (the wind-up), then round to his left, his left foot stepping back
    const th   = -0.15 * Math.sin(Math.PI * seg(time, end.SET, end.WIND + 0.1)) + end.TH * ease(seg(time, end.WIND, end.TURN + 0.25));
    const yawW = context.W0.yaw + th;
    const back = 0.28 * ease(seg(time, end.WIND, end.TURN));
    // (back, away from him: his root goes the other way from the loser, and a little to the south as he turns)
    const at2 = mk({ x: context.W0.x - dir * back, z: context.W0.z * zk + 0.12 * ease(seg(time, end.WIND, end.TURN)), yaw: yawW, point: STAND });
    let wp    = mixPose(context.W0.p, T_SINK, ease(seg(time, 0, end.WIND)));
    wp = mixPose(wp, T_TURN, ease(seg(time, end.WIND, end.TURN - 0.15)));
    wp = mixPose(wp, T_LOW, ease(seg(time, end.TURN - 0.2, end.TURN + 0.2)));

    applyWind();

    function applyWind()
    {
        if (time > end.WIND && time < end.TURN)
        {
            wp = steps(wp, Math.PI * seg(time, end.WIND, end.WIND + 0.4), 0.18);
        }

        at2.p = wp;

        // after: he comes up out of it, watching him
        if (time > B_LANDS)
        {
            at2.p = mixPose(T_LOW, { ...STAND, bend: 0.2, l0z: 0.35, l1z: 0.35, head: 0.1 }, ease(seg(time, B_LANDS + 0.1, B_LANDS + 0.8)));
        }
    }

    const wh = hipsAt(at2, context.ring);
    // the thrown man: in close, then hauled round on the end of the arm, stumbling, and over
    const l0h = hipsAt(context.L0, context.ring);
    const w0h = hipsAt(context.W0, context.ring);
    const d0  = Math.hypot(l0h[0] - w0h[0], l0h[2] - w0h[2]);
    const lag = 0.25 * Math.sin(Math.PI * seg(time, end.WIND, end.TURN));
    const ly  = yawW + lag + Math.PI;

    return finishTurn();

    function finishTurn()
    {
        const distAt = (T2: number) => lerp(lerp(d0, 0.84 * context.D, ease(seg(T2, 0, end.SET))), 0.78 * context.D, ease(seg(T2, end.WIND, end.TURN)));
        const dist   = distAt(time);
        const pulled = ease(seg(time, end.WIND, end.TURN));
        const lift   = 0.16 * ease(seg(time, end.TURN - 0.35, end.TURN));
        let lp       = mixPose(context.L0.p, { ...BRACE, bend: 0.5, side: 0.15, twist: 0 }, ease(seg(time, 0, end.SET)));
        lp = mixPose(lp, T_PULLED, pulled);

        if (time > end.WIND && time < end.TURN)
        {
            lp = steps(lp, 3 * Math.PI * seg(time, end.WIND, end.TURN), 0.22 * (1 - lift / 0.16));
        }

        const frame2: Frame = {
            W:    at2, L:    mk({ x: context.L0.x, z: context.L0.z * zk, yaw: ly, point: lp }),
            grip: ease(seg(context.t, 0.04, 0.24)), hold: ease(seg(context.t, 0.04, 0.24)) * (1 - ease(seg(time, end.TURN - 0.4, end.TURN - 0.15))),
        };

        const held = (T2: number) =>
        {
            const th2  = -0.15 * Math.sin(Math.PI * seg(T2, end.SET, end.WIND + 0.1)) + end.TH * ease(seg(T2, end.WIND, end.TURN + 0.25));
            const y2   = context.W0.yaw + th2;
            const lag2 = 0.25 * Math.sin(Math.PI * seg(T2, end.WIND, end.TURN));
            const W2   = mk({ x: context.W0.x - dir * 0.28 * ease(seg(T2, end.WIND, end.TURN)), z: context.W0.z * zk + 0.12 * ease(seg(T2, end.WIND, end.TURN)), yaw: y2, point: at2.p });

            return ahead({ v3: hipsAt(W2, context.ring), yaw: y2 + lag2, fwd: distAt(T2), up: 0.16 * ease(seg(T2, end.TURN - 0.35, end.TURN)) });
        };

        if (time < end.TURN)
        {
            frame2.lHips = ahead({ v3: wh, yaw: yawW + lag, fwd: dist, up: lift });
            frame2.L.p = { ...lp, pitch: lp.pitch + 0.45 * pulled, head: lp.head - 0.2 * pulled };
        }
        else
        {
            // wheeled over: thrown on round past him and down, turning over onto his back
            const p0    = held(end.TURN);
            const fromO = { yaw: ly, pitch: T_PULLED.pitch + 0.45, roll: 0 };
            // (where he lands: on round from where he was let go, lying along the way he was going, his head on ahead)
            const yr      = yawW + lag;
            const headDir = yr + Math.PI / 2 * 1.1;

            const applyLand = () =>
            {
                const landYaw = headDir + Math.PI;
                const land    = mk({ x: 0, z: 0, yaw: landYaw, point: LIE });
                const hz      = hipsAt(land, context.ring);
                const spot    = ahead({ v3: wh, yaw: yr + 0.5, fwd: 1.15, up: 0 });
                land.x = spot[0] - hz[0];
                land.z = spot[2] - hz[2];
                const p1  = hipsAt(land, context.ring);
                const toO = { yaw: landYaw, pitch: LIE.pitch, roll: 0 };

                if (time < B_LANDS)
                {
                    const factor = (time - end.TURN) / end.FALL;
                    const object = turnBetween(fromO, toO, ease(factor));
                    frame2.lHips = fly({ p0, p1, time: end.FALL, tau: time - end.TURN });
                    const pp = factor < PP_FACTOR_THRESHOLD ? mixPose(T_PULLED, T_OVER, ease(factor * 2)) : mixPose(T_OVER, LIE, ease(factor * 2 - 1));
                    frame2.L = { ...land, yaw: object.yaw, p: { ...pp, pitch: object.pitch, roll: object.roll } };
                    frame2.grip = 1 - ease(seg(factor, 0.55, 0.95));
                    frame2.hold = 0;
                }
                else
                {
                    const second = time - B_LANDS;
                    frame2.L = { ...land, p: second < BELT_THROW_SECOND_THRESHOLD ? { ...LIE, sq: 1 - 0.16 * Math.sin((second / 0.14) * Math.PI) } : LIE, air: second < BELT_THROW_SECOND_THRESHOLD_2 ? 0.05 * Math.sin((second / 0.22) * Math.PI) : 0 };
                    frame2.grip = 0;
                    frame2.hold = 0;
                }
            };

            applyLand();
        }

        return frame2;
    }
}

const bBeats = ({ fx, t0, t1 }: { context: Ctx; fx: import('../finishRig').Fx; t0: number; t1: number }) =>
{
    const first  = bTau(t0);
    const second = bTau(t1);

    if (crossed(first, second, end.WIND))
    {
        fx.kick('W', 2);
        fx.react('edge');
    }

    if (crossed(first, second, end.WIND + 0.3))
    {
        fx.dust(fx.at('W', 'foot0'), 5, 0.8);
        fx.dust(fx.at('L', 'foot1'), 4, 0.6);
    }

    if (crossed(first, second, end.TURN - 0.1))
    {
        fx.hit(0, 0, 1.1);
        fx.react('upset');
        fx.kick('L', 3);
    }
};

const beltThrowMove: FinishMove = { lands: realAt(bTau, B_LANDS), done: 0, frame: beltThrow, beats: bBeats };
beltThrowMove.done = Math.min(4.1, beltThrowMove.lands + 1.0);
const X_SPIN   = pose({ l0x: 0.35, l0z: 0.5, l0k: 0.6, l1x: 0.35, l1z: 0.5, l1k: 0.6, bend: 0.0, head: -0.35, pitch: -0.05 });
const X_FLAG   = pose({ l0x: -0.1, l0k: 0.15, l1x: 0.1, l1k: 0.25, l0z: 0.35, l1z: 0.3, bend: -0.15, head: -0.3, a0x: 1.5, a0z: 1.35, a0e: 0.2, a1x: 1.6, a1z: 1.3, a1e: 0.2 });
const X_TUMBLE = pose({ l0x: 0.9, l0k: 1.2, l1x: 0.6, l1k: 1.4, l0z: 0.4, l1z: 0.4, bend: 0.6, head: 0.3, a0x: 2.2, a0z: 1.0, a0e: 0.9, a1x: 2.0, a1z: 1.1, a1e: 0.9 });
const offsetX  = { SET: 0.3, LIFT: 0.7, PRESS: 1.2, SWING: 2.65, TURNS: 2, UP: 1.37, FWD: 0.05, UPV: 8.6, FLY: 1.92, FLAT: 1.45 };
const X_LAND   = offsetX.SWING + offsetX.FLY;
const xTau     = (time: number) => warp(time, [[offsetX.SWING + 0.55, 0.3], [offsetX.SWING + 0.55 + 1.6, 1.35]]);
const X_LANDS  = realAt(xTau, X_LAND);
const X_FREEZE = 0.4;

const xClock = (time: number) =>
{
    const chooseXClock = () =>
    {
        if (time < X_LANDS)
        {
            return xTau(time);
        }

        if (time < X_LANDS + X_FREEZE)
        {
            return X_LAND;
        }

        return X_LAND + (time - X_LANDS - X_FREEZE);
    };

    return (chooseXClock());
};

const xSpun = (time: number) =>
{
    const factor = seg(time, offsetX.PRESS, offsetX.SWING);

    return Math.PI * 2 * offsetX.TURNS * (factor < X_SPUN_FACTOR_THRESHOLD ? easeIn(factor / 0.7) * 0.75 : 0.75 + 0.25 * easeOut((factor - 0.7) / 0.3));
};

function giantSwing(context: Ctx): Frame
{
    const time = xClock(context.t);
    const dir  = context.lSide;
    const zk   = 1 - ease(seg(context.t, 0, 0.4));
    const yawW = context.W0.yaw + xSpun(time);

    // the champion: sinks, lifts, stands tall under him; spins on his feet (two steps a turn); dips, and throws
    const wpAt = (T2: number) =>
    {
        let point = mixPose(context.W0.p, { ...U_SINK, side: 0.1, twist: 0 }, ease(seg(T2, 0, offsetX.SET)));
        point = mixPose(point, X_SPIN, ease(seg(T2, offsetX.SET + 0.1, offsetX.PRESS)));
        // (bent in over him while the belt's below his shoulders, straightening as it comes up past them)
        point = { ...point, bend: point.bend + 0.55 * ease(seg(T2, offsetX.SET, offsetX.LIFT)) * (1 - ease(seg(T2, offsetX.LIFT + 0.1, offsetX.PRESS))) };
        const dip = Math.sin(Math.PI * seg(T2, offsetX.SWING - 0.4, offsetX.SWING + 0.05));

        if (T2 < offsetX.SWING)
        {
            point = { ...point, l0x: point.l0x + 0.45 * dip, l1x: point.l1x + 0.45 * dip, l0k: point.l0k + 0.9 * dip, l1k: point.l1k + 0.9 * dip };
        }

        return point;
    };

    let wp = wpAt(time);

    if (time > offsetX.PRESS && time < offsetX.SWING)
    {
        wp = steps(wp, xSpun(time) * 2, 0.15);
    }

    // (after the throw: stretched up after him, up on his toes, his arms up)
    if (time > offsetX.SWING)
    {
        wp = mixPose(wp, { ...X_SPIN, l0k: 0.1, l1k: 0.1, l0x: 0.05, l1x: 0.05, pitch: -0.12, head: -0.6, a0x: 2.9, a1x: 2.9, a0z: 0.25, a1z: 0.25, a0e: 0.05, a1e: 0.05 }, ease(seg(time, offsetX.SWING, offsetX.SWING + 0.2)));
    }

    const at2 = mk({ x: context.W0.x, z: context.W0.z * zk, yaw: yawW, point: wp });
    const l0h = hipsAt(context.L0, context.ring);
    const w0h = hipsAt(context.W0, context.ring);
    const d0  = Math.hypot(l0h[0] - w0h[0], l0h[2] - w0h[2]);

    // where he's held: in at the belt; lifted up his chest; pressed up and over onto his hands, flat, over his head
    const heldAt = (T2: number): V3 =>
    {
        const y2   = context.W0.yaw + xSpun(T2);
        const W2   = mk({ x: context.W0.x, z: context.W0.z * zk, yaw: y2, point: wpAt(T2) });
        const lift = ease(seg(T2, offsetX.SET, offsetX.LIFT));
        const ph   = ease(seg(T2, offsetX.LIFT, offsetX.PRESS)) * Math.PI / 2;
        let fwd    = lerp(lerp(d0, 0.84 * context.D, ease(seg(T2, 0, offsetX.SET))), 0.72 * context.D, lift);
        let up     = 0.5 * lift;

        if (T2 > offsetX.LIFT)
        {
            fwd = lerp(offsetX.FWD, 0.72 * context.D, Math.cos(ph));
            up = 0.5 + (offsetX.UP - 0.5) * Math.sin(ph);
        }

        return ahead({ v3: hipsAt(W2, context.ring), yaw: y2, fwd, up });
    };

    return finishOffsetX();

    function finishOffsetX()
    {
        const tip           = ease(seg(time, offsetX.LIFT - 0.1, offsetX.PRESS));
        const lp            = mixPose(mixPose(context.L0.p, { ...BRACE, bend: 0.4, side: 0.15, twist: 0 }, ease(seg(time, 0, offsetX.SET))), X_FLAG, ease(seg(time, offsetX.LIFT - 0.1, offsetX.PRESS + 0.2)));
        const frame2: Frame = {
            W:    at2, L:    mk({ x: context.L0.x, z: context.L0.z * zk, yaw: yawW + Math.PI, point: lp }),
            grip: ease(seg(context.t, 0.04, 0.24)), hold: ease(seg(context.t, 0.04, 0.24)) * (1 - ease(seg(time, offsetX.SET, offsetX.LIFT))),
        };
        const cam = { y: 1.0 * ease(seg(time, offsetX.LIFT, offsetX.PRESS)), wide: 0.3 * ease(seg(time, offsetX.LIFT, offsetX.PRESS)), take: true };
        frame2.cam = cam;

        if (time < offsetX.SWING)
        {
            frame2.lHips = heldAt(time);
            // (tipped forward over onto the champion's hands, face down, flat; a little lift in the legs as he spins)
            frame2.L = { ...frame2.L, p: { ...lp, pitch: lerp(0, offsetX.FLAT, tip) + 0.05 * Math.sin(xSpun(time) * 2) } };
        }
        else
        {
            // hurled: up towards the beams, turning over and over, hung at the top; then down into the clay, his back first
            const applyLand2 = () =>
            {
                const p0   = heldAt(offsetX.SWING);
                const land = mk({ x: 0, z: 0, yaw: context.W0.yaw + Math.PI / 2, point: LIE });
                const hz   = hipsAt(land, context.ring);
                // (the crater: in the ring's middle, a little to his side of it)
                const spot: V3 = [dir * 0.3, 0, 0.6];
                land.x = spot[0] - hz[0];
                land.z = spot[2] - hz[2];
                const p1   = hipsAt(land, context.ring);
                const tau  = time - offsetX.SWING;
                const from = { yaw: context.W0.yaw + xSpun(offsetX.SWING) + Math.PI, pitch: offsetX.FLAT, roll: 0 };

                if (time < X_LAND)
                {
                    const applyOffsetX = () =>
                    {
                        const factor = tau / offsetX.FLY;
                        // (a true parabola, its gravity what tops him out at the speed he's thrown up at)
                        const group = (2 * (offsetX.UPV * offsetX.FLY - (p1[1] - p0[1]))) / (offsetX.FLY * offsetX.FLY);
                        frame2.lHips = fly({ p0, p1, time: offsetX.FLY, tau, group });
                        // spinning: whole turns about himself and over end on end, settling flat on his back for the impact
                        const spin   = { yaw: from.yaw + Math.PI * 2 * 2.5 * easeOut(factor), pitch: from.pitch * (1 - ease(seg(factor, 0, 0.25))) + Math.sin(Math.PI * 2 * 1.5 * factor) * 1.1 * (1 - factor), roll: 0 };
                        const object = turnBetween(spin, { yaw: land.yaw, pitch: LIE.pitch, roll: 0 }, ease(seg(factor, 0.72, 0.97)));
                        const pp     = mixPose(mixPose(X_FLAG, X_TUMBLE, ease(seg(factor, 0, 0.2))), LIE, ease(seg(factor, 0.75, 1)));
                        frame2.L = { ...land, yaw: object.yaw, p: { ...pp, pitch: object.pitch, roll: object.roll } };
                        frame2.grip = 1 - ease(seg(tau, 0, 0.1));
                        frame2.hold = 0;
                        // (the camera looks up after him, and back)
                        const up = Math.max(0, frame2.lHips[1] - context.ring.top - 1.5);
                        cam.y = 1.0 + up * 0.8;
                        cam.wide = 0.3 + 0.5 * clamp01(up / 4);
                    };

                    applyOffsetX();
                }
                else
                {
                    // in the crater: driven in, the clay giving under him, and he settles in it
                    const second = time - X_LAND;
                    const dent   = second < DENT_SECOND_THRESHOLD ? 0.1 * Math.sin((second / 0.3) * Math.PI) : 0;
                    frame2.L = { ...land, p: { ...LIE, sq: 1 - 0.25 * Math.sin(Math.min(1, second / 0.3) * Math.PI) }, air: -dent };
                    frame2.sink = true;
                    frame2.grip = 0;
                    frame2.hold = 0;
                    cam.y = 0.5 * (1 - ease(seg(second, 0, 0.8)));
                    cam.wide = 0.6 * (1 - ease(seg(second, 0.3, 1.2)));
                }
            };

            applyLand2();

            // the champion: follows his throw up, watches him go, and as he comes down stamps the clay, as at the shiko
            if (time > X_LAND - 0.6)
            {
                const st = seg(time, X_LAND - 0.6, X_LAND);

                const chooseP = (): Pose =>
                {
                    if (time < X_LAND)
                    {
                        if (st < GIANT_SWING_ST_THRESHOLD)
                        {
                            return mixPose(at2.p, shikoUp(0), ease(st / 0.7));
                        }

                        return mixPose(shikoUp(0), SHIKO_LOW, easeIn(seg(st, 0.7, 1)));
                    }

                    return SHIKO_LOW;
                };

                at2.p = chooseP();
            }
        }

        return frame2;
    }
}

const xBeats = ({ fx, t0, t1 }: { context: Ctx; fx: import('../finishRig').Fx; t0: number; t1: number }) =>
{
    const first  = xClock(t0);
    const second = xClock(t1);

    applyCrossed2();

    function applyCrossed2()
    {
        if (crossed(first, second, offsetX.SET + 0.15))
        {
            fx.kick('W', 3);
            fx.kick('L', 3);
            fx.dust(fx.at('W', 'foot0'), 6, 0.8);
            fx.dust(fx.at('W', 'foot1'), 6, 0.8);
            fx.react('charge');
        }

        if (crossed(first, second, offsetX.PRESS))
        {
            fx.hit(0.15, 0, 0.8);
            fx.react('edge');
        }

        if (crossed(first, second, offsetX.PRESS + 0.3))
        {
            fx.screen({ lines: 0.6, for: 0.8 });
        }
    }

    if (crossed(first, second, offsetX.PRESS + 0.8))
    {
        fx.screen({ lines: 1, for: 0.8 });
    }

    applyCrossed();

    function applyCrossed()
    {
        for (let step = offsetX.PRESS + 0.2; step < offsetX.SWING; step += 0.25)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('W', step % 0.5 < X_BEATS_THRESHOLD ? 'foot0' : 'foot1'), 4, 0.6);
            }
        }

        if (crossed(first, second, offsetX.SWING))
        {
            fx.screen({ flash: 'white', lines: 1, for: 0.4 });
            fx.hit(0.3, 0.4, 0.6);
            fx.kick('L', 5);
            fx.react('upset');
        }

        if (crossed(first, second, X_LAND - 0.3))
        {
            fx.screen({ lines: 1, for: 0.35 });
        }

        if (crossed(t0, t1, X_LANDS))
        {
            const at = fx.at('L', 'hips');
            fx.screen({ impact: true, flash: 'black', for: X_FREEZE });
            fx.hit(1, 1, 1.6);
            fx.burst(at, 2.4);
            fx.dust(at, 40, 2.6);
            fx.kick('L', 12);
            fx.kick('W', 4);
            fx.react('win');
        }
    }

    if (crossed(t0, t1, X_LANDS + X_FREEZE))
    {
        const at = fx.at('L', 'hips');
        fx.dust(at, 30, 2.2);
        fx.dust(fx.at('W', 'foot0'), 10, 1.2);
        fx.screen({ text: 'THE TRAINING PAYS OFF', for: 1.4 });
    }
};

const epicMove: FinishMove = { lands: X_LANDS, done: 0, nameAt: realAt(xTau, offsetX.SWING), frame: giantSwing, beats: xBeats };
epicMove.done = Math.min(6.6, X_LANDS + X_FREEZE + 1.0);
export const tight: FinishMove      = utchariMove;
export const champTight: FinishMove = utchariMove;
export const heavy: FinishMove      = oshidashiMove;
export const champGrand: FinishMove = beltThrowMove;
export const epic: FinishMove       = epicMove;
