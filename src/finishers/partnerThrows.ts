import { type At, crossed, type Ctx, ease, easeIn, easeOut, type FinishMove, fly, type Frame, hipsAt, lerp, seg, type V3, warp } from '../finishRig';
import { BRACE, GRIP, LIE, STAND, steps, teeter } from '../poses';
import { ANKLE, mixPose, type Pose, pose, SHIN, THIGH } from '../rikishi';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

const REAL_AT_TIME_LIMIT                   = 20;
const UTCHARI_FACTOR_THRESHOLD             = 0.5;
const UTCHARI_SECOND_THRESHOLD             = 0.14;
const UTCHARI_SECOND_THRESHOLD_2           = 0.22;
const UTCHARI_TT_THRESHOLD                 = 0.55;
const OSHIDASHI_SECOND_THRESHOLD           = 0.14;
const OSHIDASHI_SECOND_THRESHOLD_2         = 0.22;
export const PP_FACTOR_THRESHOLD           = 0.5;
export const BELT_THROW_SECOND_THRESHOLD   = 0.14;
export const BELT_THROW_SECOND_THRESHOLD_2 = 0.22;
export const X_SPUN_FACTOR_THRESHOLD       = 0.7;
export const DENT_SECOND_THRESHOLD         = 0.3;
export const GIANT_SWING_ST_THRESHOLD      = 0.7;
export const X_BEATS_THRESHOLD             = 0.25;

export const ahead = ({ v3, yaw, fwd, up = 0, side = 0 }: { v3: V3; yaw: number; fwd: number; up?: number; side?: number }): V3 =>
    [v3[0] + Math.sin(yaw) * fwd + Math.cos(yaw) * side, v3[1] + up, v3[2] + Math.cos(yaw) * fwd - Math.sin(yaw) * side];

export const realAt = (tau: (time: number) => number, time: number) =>
{
    let time2 = 0;

    while (tau(time2) < time && time2 < REAL_AT_TIME_LIMIT)
    {
        time2 += 1 / 240;
    }

    return +time2.toFixed(3);
};

const SCALE   = 0.92;
const compute = () => new Matrix4();
const Rm      = (x: number, y: number, z: number) => compute().makeRotationFromEuler(new Euler(x, y, z));
const Tm      = (x: number, y: number, z: number) => compute().makeTranslation(x, y, z);

function bodyPt(at2: At, ring: { ground: (x: number, z?: number) => number }, local: V3): V3
{
    const point = at2.p;
    const tilt  = Math.max(-0.3, Math.min(0.55, point.bend * 0.5));
    const lean  = point.side * 0.4;
    const turn  = point.twist * 0.4;
    let drop    = 0;

    for (const [x, z, factor] of [[point.l0x, point.l0z, point.l0k], [point.l1x, point.l1z, point.l1k]])
    {
        drop = Math.max(drop, (THIGH * Math.cos(x) + SHIN * Math.cos(x - factor)) * Math.cos(z) + ANKLE);
    }

    const wide   = 1 + (1 - point.sq) * 0.6;
    const matrix = Tm(at2.x, ring.ground(at2.x, at2.z) + at2.air, at2.z).multiply(Rm(0, at2.yaw, 0)).multiply(compute().makeScale(SCALE, SCALE, SCALE))
        .multiply(Tm(0, point.up, 0)).multiply(Rm(point.pitch, 0, point.roll)).multiply(compute().makeScale(wide, point.sq, wide))
        .multiply(Tm(0, drop + (0.21 - drop) * point.seat, 0)).multiply(Rm(tilt, turn, lean))
        .multiply(Tm(0, 0.07, 0)).multiply(Rm(point.bend - tilt, point.twist - turn, point.side - lean));
    const vector = new Vector3(...local).applyMatrix4(matrix);

    return [vector.x, vector.y, vector.z];
}

const orient = (yaw: number, pitch: number, roll: number) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));

const deorient = (rotation: Quaternion) =>
{
    const angles = new Euler().setFromQuaternion(rotation, 'YXZ');

    return { yaw: angles.y, pitch: angles.x, roll: angles.z };
};

export const turnBetween = (first: { yaw: number; pitch: number; roll: number }, second: { yaw: number; pitch: number; roll: number }, factor: number) =>
    deorient(orient(first.yaw, first.pitch, first.roll).slerp(orient(second.yaw, second.pitch, second.roll), factor));
export const mk     = ({ x, z, yaw, point, air = 0 }: { x: number; z: number; yaw: number; point: Pose; air?: number }): At => ({ x, z, yaw, p: point, air });
export const U_SINK = { ...GRIP, l0x: 0.85, l1x: 0.85, l0k: 1.45, l1k: 1.45, l0z: 0.55, l1z: 0.55, bend: 0.25, head: -0.15, side: 0.3, twist: 0, pitch: 0 };
const U_ARCH        = pose({ l0x: 0.3, l1x: 0.3, l0k: 0.4, l1k: 0.4, l0z: 0.5, l1z: 0.5, bend: -0.12, head: -0.45, pitch: -0.3, side: 0.3 });
const U_LIFTED      = { ...BRACE, pitch: 0.12, bend: 0.5, head: -0.1, side: 0.15, twist: 0, l0x: -0.1, l0k: 0.75, l1x: 0.15, l1k: 0.5, l0z: 0.3, l1z: 0.3 };
const U_FLUNG       = { ...U_LIFTED, pitch: -0.6, bend: 0.1, head: 0.3, l0x: 0.7, l0k: 0.5, l1x: 0.4, l1k: 0.3, a0x: 2.4, a0z: 1.2, a1x: 2.2, a1z: 1.1, a0e: 0.2, a1e: 0.2 };
const uTau          = (time: number) => warp(time, [[0.9, 0.45], [2.55, 1]]);
const upper         = { PRESS: 0.35, LIFT: 0.8, TURN: 1.9, REL: 1.38, FLY: 0.4, TH: 2.5 };
const U_LANDS       = upper.REL + upper.FLY;
const UPF           = 0.8;
const UF            = 0.76;
const UP            = 0.32;

function utchari(context: Ctx): Frame
{
    const time  = uTau(context.t);
    const scale = -context.lSide;
    const zk    = 1 - ease(seg(context.t, 0, 0.4));

    const wxAt = (yaw: number) => lerp(context.W0.x, scale * Math.min(context.ring.r - 0.18, context.ring.r + 0.06 - 0.44 * Math.abs(Math.cos(yaw))), ease(seg(time, 0, upper.PRESS)));
    const wz   = context.W0.z * zk;
    // the pivot: on his heels, swinging the other round to the south (towards the camera), on and past the release
    const th   = upper.TH * ease(seg(time, upper.LIFT, upper.TURN));
    const yaw0 = context.W0.yaw;
    const yawW = yaw0 + scale * th;
    const wx   = wxAt(yawW);
    // his pose: sinks, then up through his legs, arching back; after the release, carried round, off balance
    const sink   = ease(seg(time, 0.05, upper.PRESS));
    const lift   = ease(seg(time, upper.PRESS, upper.LIFT));
    let wp: Pose = mixPose(mixPose(context.W0.p, U_SINK, sink), U_ARCH, lift);

    if (time > upper.LIFT && time < upper.TURN)
    {
        wp = steps(wp, 2 * Math.PI * seg(time, upper.LIFT, upper.TURN), 0.14);
    }

    return finishApplyUpper();

    function finishApplyUpper()
    {
        if (time > upper.REL)
        {
            const factor = seg(time, upper.REL, upper.REL + 0.6);
            wp = mixPose(wp, teeter(time), ease(factor));
        }

        const at2 = mk({ x: wx, z: wz, yaw: yawW, point: wp });
        const wh  = hipsAt(at2, context.ring);
        // the other man: pressed, then lifted on his belly, carried round on it
        const l0h           = hipsAt(context.L0, context.ring);
        const w0h           = hipsAt(context.W0, context.ring);
        const d0            = Math.hypot(l0h[0] - w0h[0], l0h[2] - w0h[2]);
        const h0            = l0h[1] - w0h[1];
        const fwd           = lerp(lerp(d0, UPF * context.D, ease(seg(time, 0, 0.2))), UF * context.D, lift);
        const up            = lerp(h0, UP, lift);
        const lp            = mixPose(mixPose(context.L0.p, { ...BRACE, bend: 0.5, pitch: 0.05, side: 0.15, twist: 0, head: -0.1 }, sink), U_LIFTED, lift);
        const frame2: Frame = { W: at2, L: mk({ x: context.L0.x, z: context.L0.z * zk, yaw: yawW + Math.PI, point: lp }), grip: ease(seg(context.t, 0.04, 0.24)), hold: ease(seg(context.t, 0.04, 0.24)) };

        const held = (T2: number) =>
        {
            const th2 = upper.TH * ease(seg(T2, upper.LIFT, upper.TURN));
            const y2  = yaw0 + scale * th2;
            const W2  = mk({ x: wxAt(y2), z: wz, yaw: y2, point: mixPose(mixPose(context.W0.p, U_SINK, 1), U_ARCH, 1) });

            return ahead({ v3: hipsAt(W2, context.ring), yaw: y2, fwd: UF * context.D, up: UP });
        };

        applyUpper();

        function applyUpper()
        {
            if (time < upper.REL)
            {
                frame2.lHips = ahead({ v3: wh, yaw: yawW, fwd, up });
                // his legs swing out as he's carried round
                const sw = Math.sin(Math.PI * seg(time, upper.LIFT, upper.REL));
                frame2.L.p = { ...lp, l0x: lp.l0x - 0.3 * sw, l1x: lp.l1x - 0.15 * sw, roll: scale * 0.15 * sw };
            }
            else
            {
                // let go: he's flung on round, falling back, and down on his back outside the straw
                const p0      = held(upper.REL);
                const value   = [(held(upper.REL + 0.01)[0] - p0[0]) / 0.01, 0, (held(upper.REL + 0.01)[2] - p0[2]) / 0.01];
                const yr      = yaw0 + scale * upper.TH * ease(seg(upper.REL, upper.LIFT, upper.TURN)) + Math.PI;
                const landYaw = yr + scale * 0.45;
                // where he comes down: on the way he was flung, kept on the ring's top
                let lx = p0[0] + value[0] * upper.FLY;

                const applyLandAt = () =>
                {
                    let lz    = p0[2] + value[2] * upper.FLY;
                    const lim = context.ring.half - 0.55;
                    lx = Math.max(-lim, Math.min(lim, lx));
                    lz = Math.max(-lim, Math.min(lim, lz));
                    // (his feet, the At's x and z, are behind his hips as he lies: put the hips there)
                    const landAt = mk({ x: 0, z: 0, yaw: landYaw, point: LIE });
                    const hz     = hipsAt(landAt, context.ring);
                    landAt.x = lx - hz[0];
                    landAt.z = lz - hz[2];
                    const p1 = hipsAt(landAt, context.ring);

                    if (time < U_LANDS)
                    {
                        const factor2 = (time - upper.REL) / upper.FLY;
                        frame2.lHips = fly({ p0, p1, time: upper.FLY, tau: time - upper.REL, group: 9.8 });
                        frame2.L = { ...landAt, yaw: lerp(yr, landYaw, factor2), p: LIE };
                        frame2.L.p = factor2 < UTCHARI_FACTOR_THRESHOLD ? mixPose(U_LIFTED, U_FLUNG, ease(factor2 * 2)) : mixPose(U_FLUNG, LIE, ease(factor2 * 2 - 1));
                        frame2.grip = 1 - ease(seg(factor2, 0, 0.35));
                        frame2.hold = 1 - ease(seg(factor2, 0, 0.25));
                    }
                    else
                    {
                        const second = time - U_LANDS;
                        frame2.L = { ...landAt, p: second < UTCHARI_SECOND_THRESHOLD ? { ...LIE, sq: 1 - 0.16 * Math.sin((second / 0.14) * Math.PI) } : LIE, air: second < UTCHARI_SECOND_THRESHOLD_2 ? 0.06 * Math.sin((second / 0.22) * Math.PI) : 0 };
                        frame2.grip = 0;
                        frame2.hold = 0;
                    }
                };

                applyLandAt();

                // the winner, turned on past it, teeters on the straw and catches himself, and steps back in
                const tt  = seg(time, upper.REL, upper.REL + 1.3);
                const out = Math.sin(Math.PI * Math.min(1, tt * 1.4));
                at2.x = wx + scale * 0.04 * out;

                if (tt > UTCHARI_TT_THRESHOLD)
                {
                    at2.p = mixPose(teeter(time), { ...STAND, bend: 0.25, l0z: 0.3, l1z: 0.3 }, ease(seg(tt, 0.55, 1)));
                }

                // (leaning out over the straw, and back)
                at2.p = { ...at2.p, pitch: at2.p.pitch + 0.16 * out };
            }
        }

        return frame2;
    }
}

const uBeats = ({ fx, t0, t1 }: { context: Ctx; fx: import('../finishRig').Fx; t0: number; t1: number }) =>
{
    const first  = uTau(t0);
    const second = uTau(t1);

    if (crossed(first, second, 0.2))
    {
        fx.dust(fx.at('W', 'foot0'), 4, 0.6);
        fx.dust(fx.at('W', 'foot1'), 4, 0.6);
        fx.react('edge');
    }

    if (crossed(first, second, upper.PRESS + 0.05))
    {
        fx.kick('W', 2.5);
        fx.kick('L', 2);
    }

    if (crossed(first, second, upper.LIFT))
    {
        fx.hit(0, 0, 1.1);
    }

    if (crossed(first, second, upper.REL))
    {
        fx.kick('L', 3);
        fx.react('upset');
    }

    if (crossed(first, second, upper.REL + 0.5))
    {
        fx.dust(fx.at('W', 'foot0'), 5, 0.7);
    }
};

export const utchariMove: FinishMove = { lands: realAt(uTau, U_LANDS), done: 3.9, frame: utchari, beats: uBeats };
const O_PUSH                         = pose({ l0x: 0.85, l0z: 0.4, l0k: 1.05, l1x: -0.35, l1z: 0.32, l1k: 0.2, bend: 0.62, head: -0.35, a0x: 1.3, a0z: -0.1, a0e: 0.5, a1x: 1.3, a1z: -0.1, a1e: 0.5 });
const O_TAKE                         = pose({ l0x: 0.45, l0z: 0.5, l0k: 0.75, l1x: 0.3, l1z: 0.5, l1k: 0.6, bend: 0.25, head: 0.05, pitch: -0.08, a0x: 1.2, a0z: 0.25, a0e: 1.1, a1x: 1.1, a1z: 0.3, a1e: 1.2 });
const cock                           = (point: Pose, i: number, factor: number): Pose => (i ? { ...point, a1x: lerp(point.a1x, 0.75, factor), a1z: lerp(point.a1z, 0.25, factor), a1e: lerp(point.a1e, 1.7, factor) } : { ...point, a0x: lerp(point.a0x, 0.75, factor), a0z: lerp(point.a0z, 0.25, factor), a0e: lerp(point.a0e, 1.7, factor) });
const O_HITS: [number, number][]     = [[0.34, 1], [0.62, 0], [0.9, 1]];
const O_LAST                         = 1.22;
const O_SLIDE                        = 0.15;
const O_GO                           = 0.8;
const O_FALL                         = 0.36;
const oTau                           = (time: number) => warp(time, [[1.2, 0.5], [1.5, 1]]);
const O_LANDS                        = O_LAST + O_GO + O_FALL;

function oshidashi(context: Ctx): Frame
{
    const time = oTau(context.t);
    const dir  = context.lSide;
    const zk   = 1 - ease(seg(context.t, 0, 0.4));
    const z    = context.L0.z * zk;
    const fL   = context.L.item;
    // the champion's heels scrape back an inch at every thrust, and he's shoved off at the last
    let lx = context.L0.x;

    for (const [height] of O_HITS)
    {
        lx += dir * O_SLIDE * easeOut(seg(time, height, height + 0.2));
    }

    lx += dir * O_SLIDE * 1.2 * easeOut(seg(time, O_LAST, O_LAST + 0.12));
    const lxPush   = lx;
    const progress = Math.max(0, time - O_LAST - 0.12);
    const go       = Math.min(progress, O_GO);
    // (staggering back, across the top and down the pallet's steps, slowing)
    lx += dir * (2.3 * go - 0.4 * go * go);
    const lyaw = context.L0.yaw;
    // his body jolts back at each hit, and recovers
    let jolt = 0;

    return finishScrape();

    function finishScrape()
    {
        for (const [height2] of O_HITS)
        {
            jolt += Math.sin(Math.PI * seg(time, height2, height2 + 0.22));
        }

        let lp: Pose = mixPose(context.L0.p, O_TAKE, ease(seg(time, 0, 0.25)));
        lp = { ...lp, pitch: lp.pitch - 0.12 * jolt, head: lp.head + 0.25 * jolt };
        const scrape = (ph: number) => steps(lp, ph, 0.08);

        for (const [height3] of O_HITS)
        {
            if (time > height3 && time < height3 + 0.2)
            {
                lp = scrape(Math.PI * 2 * seg(time, height3, height3 + 0.2));
            }
        }

        const at2 = mk({ x: lx, z, yaw: lyaw, point: lp });
        // the pusher: an arm's length off, following him in a step at every thrust
        const gap = context.D;
        const at3 = mk({ x: lxPush - dir * gap, z: context.W0.z * zk, yaw: context.W0.yaw, point: mixPose(context.W0.p, O_PUSH, ease(seg(time, 0, 0.2))) });

        return finishAt3();

        function finishAt3()
        {
            at3.x = lerp(context.W0.x, at3.x, ease(seg(time, 0, 0.2)));
            const frame2: Frame = { W: at3, L: at2, grip: 0, hold: 0, reach: [] };
            const ks            = [ease(seg(time, 0.04, 0.2)), ease(seg(time, 0.04, 0.2))];

            for (const [height4, i] of O_HITS)
            {
                const back = ease(seg(time, height4 - 0.2, height4 - 0.08)) * (1 - ease(seg(time, height4 - 0.06, height4)));
                ks[i] = Math.min(ks[i], 1 - back);
                at3.p = cock(at3.p, i, back);

                if (time > height4 - 0.1 && time < height4 + 0.2)
                {
                    at3.p = steps(at3.p, Math.PI * seg(time, height4 - 0.1, height4 + 0.2) * (i ? -1 : 1), 0.12);
                }
            }

            if (time > O_LAST - 0.1)
            {
                // he follows it through, a step on towards his straw, his arms out after him; and stops there
                const factor = seg(time, O_LAST - 0.1, O_LAST + 0.6);
                at3.x = lerp(at3.x, dir * (context.ring.r - 0.45), easeOut(factor));
                at3.p = mixPose(at3.p, steps({ ...O_PUSH, a0x: 1.55, a1x: 1.55, a0e: 0.1, a1e: 0.1, a0z: -0.05, a1z: -0.05 }, Math.PI * 2 * factor, 0.15), ease(seg(time, O_LAST - 0.1, O_LAST + 0.05)));
                at3.p = mixPose(at3.p, { ...STAND, bend: 0.3, head: -0.1, l0z: 0.3, l1z: 0.3, a0x: 0.4, a1x: 0.4 }, ease(seg(time, O_LAST + 0.7, O_LAST + 1.4)));
            }

            // the last: both hands drawn back, and in under his arms; then he's gone off them
            const back = ease(seg(time, O_LAST - 0.18, O_LAST - 0.08)) * (1 - ease(seg(time, O_LAST - 0.06, O_LAST)));
            at3.p = cock(cock(at3.p, 0, back * 0.7), 1, back * 0.7);
            const off = ease(seg(time, O_LAST + 0.12, O_LAST + 0.24));

            addAt2();

            function addAt2()
            {
                for (const i of [0, 1])
                {
                    ks[i] = Math.min(ks[i], 1 - back * 0.7, 1 - off);
                }

                // where on his chest: the pecs for the thrusts, under his arms for the last
                const tgt = (i: number): V3 =>
                {
                    const last = time > O_LAST - 0.08;
                    const side = (i ? 1 : -1) * (last ? 0.38 : 0.2) * fL;

                    return bodyPt(at2, context.ring, [side, last ? 0.4 : 0.48, (last ? 0.22 : 0.33) * fL]);
                };

                // the stagger and the fall
                if (progress > 0)
                {
                    const sk = Math.min(1, go / O_GO);
                    at2.p = mixPose(lp, { ...pose(), bend: 0.05, head: 0.35, pitch: -0.2, ...arms(time) }, ease(seg(progress, 0, 0.15)));
                    const legs = mixPose(at2.p, walkBack(go), ease(seg(progress, 0, 0.1)) * (1 - ease(seg(sk, 0.85, 1))));
                    at2.p = { ...at2.p, l0x: legs.l0x, l0k: legs.l0k, l1x: legs.l1x, l1k: legs.l1k, l0z: legs.l0z, l1z: legs.l1z };

                    if (progress > O_GO)
                    {
                        // over backwards, about his feet, as a tree falls; down on his back, a bounce
                        const factor2 = (progress - O_GO) / O_FALL;
                        at2.x += dir * 0.35 * easeOut(Math.min(1, factor2));

                        if (factor2 < 1)
                        {
                            at2.p = mixPose(at2.p, LIE, easeIn(factor2));
                        }
                        else
                        {
                            const second = progress - O_GO - O_FALL;
                            at2.p = second < OSHIDASHI_SECOND_THRESHOLD ? { ...LIE, sq: 1 - 0.16 * Math.sin((second / 0.14) * Math.PI) } : LIE;
                            at2.air = second < OSHIDASHI_SECOND_THRESHOLD_2 ? 0.05 * Math.sin((second / 0.22) * Math.PI) : 0;
                        }
                    }
                }

                for (const i of [0, 1] as const)
                {
                    if (ks[i] > 0)
                    {
                        frame2.reach!.push(['W', i, tgt(i), ks[i]]);
                    }
                }
            }

            return frame2;
        }
    }
}

const arms = (time: number) => ({ a0x: 2.2 + Math.sin(time * 15) * 0.5, a0z: 1.0, a0e: 0.3, a1x: 2.0 + Math.cos(time * 15) * 0.5, a1z: 1.0, a1e: 0.3 });

const walkBack = (distance: number) =>
{
    const ph   = -Math.PI * distance / 0.42;
    const sine = Math.sin(ph);

    return pose({ l0x: sine * 0.4, l0k: Math.max(0, sine) * 0.5 + 0.15, l1x: -sine * 0.4, l1k: Math.max(0, -sine) * 0.5 + 0.15, l0z: 0.3, l1z: 0.3, bend: 0.05, pitch: -0.2, head: 0.35 });
};

const oBeats = ({ fx, t0, t1 }: { context: Ctx; fx: import('../finishRig').Fx; t0: number; t1: number }) =>
{
    const first  = oTau(t0);
    const second = oTau(t1);

    for (const [height] of O_HITS)
    {
        if (crossed(first, second, height))
        {
            fx.kick('L', 3);
            fx.react('edge');
            fx.hit(0.08, 0, 0.3);
        }

        if (crossed(first, second, height + 0.08))
        {
            fx.dust(fx.at('L', 'foot0'), 4, 0.7);
            fx.dust(fx.at('L', 'foot1'), 4, 0.7);
        }
    }

    if (crossed(first, second, O_LAST))
    {
        fx.kick('L', 6);
        fx.kick('W', 2);
        fx.hit(0.2, 0, 1.0);
        fx.react('upset');
    }

    for (let step = O_LAST + 0.3; step < O_LAST + O_GO; step += 0.2)
    {
        if (crossed(first, second, step))
        {
            fx.dust(fx.at('L', 'foot0'), 3, 0.5);
        }
    }
};

export const oshidashiMove: FinishMove = { lands: realAt(oTau, O_LANDS), done: 0, frame: oshidashi, beats: oBeats };
oshidashiMove.done = Math.min(4.1, oshidashiMove.lands + 0.8);
export const T_SINK   = pose({ l0x: 0.7, l0z: 0.55, l0k: 1.25, l1x: 0.7, l1z: 0.55, l1k: 1.25, bend: 0.35, head: -0.2, side: 0.12 });
export const T_TURN   = pose({ l0x: -0.25, l0z: 0.45, l0k: 0.55, l1x: 0.85, l1z: 0.5, l1k: 1.3, bend: 0.55, head: -0.3, side: 0.3, twist: 0.35 });
export const T_LOW    = pose({ l0x: 0.2, l0z: 0.55, l0k: 1.5, l1x: 1.2, l1z: 0.5, l1k: 1.7, bend: 0.75, head: -0.4, side: 0.15 });
export const T_PULLED = { ...BRACE, bend: 0.55, pitch: 0.1, head: -0.35, side: 0.15, twist: 0 };
export const T_OVER   = pose({ l0x: 1.1, l0k: 0.6, l1x: 0.7, l1k: 0.4, l0z: 0.35, l1z: 0.35, bend: 0.35, head: 0.2, a0x: 2.4, a0z: 1.1, a1x: 2.0, a1z: 1.3, a0e: 0.3, a1e: 0.3, seat: 0.5 });
export const end      = { SET: 0.3, WIND: 0.55, TURN: 1.2, FALL: 0.42, TH: 2.0 };
export const bTau     = (time: number) => warp(time, [[1.0, 0.45], [2.4, 1]]);
export const B_LANDS  = end.TURN + end.FALL;
