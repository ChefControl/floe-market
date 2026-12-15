import {
    type At, clamp01, crossed, type Ctx, ease, easeIn, easeOut, type FinishMove, fly, type Frame, hipsAt, lerp,
    seg, type V3, warp,
} from '../finishRig';
import { BRACE, GRIP, LIE, SHIKO_LOW, shikoUp, STAND, steps, teeter } from '../poses';
import { ANKLE, mixPose, type Pose, pose, SHIN, THIGH } from '../rikishi';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

const REAL_AT_TIME_LIMIT            = 20;
const UTCHARI_FACTOR_THRESHOLD      = 0.5;
const UTCHARI_SECOND_THRESHOLD      = 0.14;
const UTCHARI_SECOND_THRESHOLD_2    = 0.22;
const UTCHARI_TT_THRESHOLD          = 0.55;
const OSHIDASHI_SECOND_THRESHOLD    = 0.14;
const OSHIDASHI_SECOND_THRESHOLD_2  = 0.22;
const PP_FACTOR_THRESHOLD           = 0.5;
const BELT_THROW_SECOND_THRESHOLD   = 0.14;
const BELT_THROW_SECOND_THRESHOLD_2 = 0.22;
const X_SPUN_FACTOR_THRESHOLD       = 0.7;
const DENT_SECOND_THRESHOLD         = 0.3;
const GIANT_SWING_ST_THRESHOLD      = 0.7;
const X_BEATS_THRESHOLD             = 0.25;

const ahead = ({ v3, yaw, fwd, up = 0, side = 0 }: { v3: V3; yaw: number; fwd: number; up?: number; side?: number }): V3 =>
    [v3[0] + Math.sin(yaw) * fwd + Math.cos(yaw) * side, v3[1] + up, v3[2] + Math.cos(yaw) * fwd - Math.sin(yaw) * side];

const realAt = (tau: (time: number) => number, time: number) =>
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
    const  tilt = Math.max(-0.3, Math.min(0.55, point.bend * 0.5));
    const  lean = point.side * 0.4;
    const  turn = point.twist * 0.4;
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

const turnBetween = (first: { yaw: number; pitch: number; roll: number }, second: { yaw: number; pitch: number; roll: number }, factor: number) =>
    deorient(orient(first.yaw, first.pitch, first.roll).slerp(orient(second.yaw, second.pitch, second.roll), factor));
const mk = ({ x, z, yaw, point, air = 0 }: { x: number; z: number; yaw: number; point: Pose; air?: number }): At => ({ x, z, yaw, p: point, air });

const U_SINK = { ...GRIP, l0x: 0.85, l1x: 0.85, l0k: 1.45, l1k: 1.45, l0z: 0.55, l1z: 0.55, bend: 0.25, head: -0.15, side: 0.3, twist: 0, pitch: 0 };

const U_ARCH = pose({ l0x: 0.3, l1x: 0.3, l0k: 0.4, l1k: 0.4, l0z: 0.5, l1z: 0.5, bend: -0.12, head: -0.45, pitch: -0.3, side: 0.3 });

const U_LIFTED = { ...BRACE, pitch: 0.12, bend: 0.5, head: -0.1, side: 0.15, twist: 0, l0x: -0.1, l0k: 0.75, l1x: 0.15, l1k: 0.5, l0z: 0.3, l1z: 0.3 };

const U_FLUNG = { ...U_LIFTED, pitch: -0.6, bend: 0.1, head: 0.3, l0x: 0.7, l0k: 0.5, l1x: 0.4, l1k: 0.3, a0x: 2.4, a0z: 1.2, a1x: 2.2, a1z: 1.1, a0e: 0.2, a1e: 0.2 };

const uTau  = (time: number) => warp(time, [[0.9, 0.45], [2.55, 1]]);
const upper = { PRESS: 0.35, LIFT: 0.8, TURN: 1.9, REL: 1.38, FLY: 0.4, TH: 2.5 };

const U_LANDS = upper.REL + upper.FLY;

const UPF = 0.8;
const  UF = 0.76;
const  UP = 0.32;

function utchari(context: Ctx): Frame
{
    const time   = uTau(context.t);
    const  scale = -context.lSide;
    const zk     = 1 - ease(seg(context.t, 0, 0.4));

    const wxAt = (yaw: number) => lerp(context.W0.x, scale * Math.min(context.ring.r - 0.18, context.ring.r + 0.06 - 0.44 * Math.abs(Math.cos(yaw))), ease(seg(time, 0, upper.PRESS)));
    const wz   = context.W0.z * zk;
    // the pivot: on his heels, swinging the other round to the south (towards the camera), on and past the release
    const th    = upper.TH * ease(seg(time, upper.LIFT, upper.TURN));
    const  yaw0 = context.W0.yaw;
    const yawW  = yaw0 + scale * th;
    const  wx   = wxAt(yawW);
    // his pose: sinks, then up through his legs, arching back; after the release, carried round, off balance
    const sink   = ease(seg(time, 0.05, upper.PRESS));
    const  lift  = ease(seg(time, upper.PRESS, upper.LIFT));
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
    const  w0h          = hipsAt(context.W0, context.ring);
    const d0            = Math.hypot(l0h[0] - w0h[0], l0h[2] - w0h[2]);
    const  h0           = l0h[1] - w0h[1];
    const fwd           = lerp(lerp(d0, UPF * context.D, ease(seg(time, 0, 0.2))), UF * context.D, lift);
    const  up           = lerp(h0, UP, lift);
    const lp            = mixPose(mixPose(context.L0.p, { ...BRACE, bend: 0.5, pitch: 0.05, side: 0.15, twist: 0, head: -0.1 }, sink), U_LIFTED, lift);
    const frame2: Frame = { W: at2, L: mk({ x: context.L0.x, z: context.L0.z * zk, yaw: yawW + Math.PI, point: lp }), grip: ease(seg(context.t, 0.04, 0.24)), hold: ease(seg(context.t, 0.04, 0.24)) };

    const held = (T2: number) =>
    {
        const th2 = upper.TH * ease(seg(T2, upper.LIFT, upper.TURN));
        const  y2 = yaw0 + scale * th2;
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
        const  value  = [(held(upper.REL + 0.01)[0] - p0[0]) / 0.01, 0, (held(upper.REL + 0.01)[2] - p0[2]) / 0.01];
        const yr      = yaw0 + scale * upper.TH * ease(seg(upper.REL, upper.LIFT, upper.TURN)) + Math.PI;
        const landYaw = yr + scale * 0.45;
        // where he comes down: on the way he was flung, kept on the ring's top
        let lx    = p0[0] + value[0] * upper.FLY;
        const applyLandAt = () =>
{
let  lz   = p0[2] + value[2] * upper.FLY;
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
    const first   = uTau(t0);
    const  second = uTau(t1);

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

const utchariMove: FinishMove = { lands: realAt(uTau, U_LANDS), done: 3.9, frame: utchari, beats: uBeats };

const O_PUSH = pose({ l0x: 0.85, l0z: 0.4, l0k: 1.05, l1x: -0.35, l1z: 0.32, l1k: 0.2, bend: 0.62, head: -0.35, a0x: 1.3, a0z: -0.1, a0e: 0.5, a1x: 1.3, a1z: -0.1, a1e: 0.5 });

const O_TAKE = pose({ l0x: 0.45, l0z: 0.5, l0k: 0.75, l1x: 0.3, l1z: 0.5, l1k: 0.6, bend: 0.25, head: 0.05, pitch: -0.08, a0x: 1.2, a0z: 0.25, a0e: 1.1, a1x: 1.1, a1z: 0.3, a1e: 1.2 });

const cock = (point: Pose, i: number, factor: number): Pose => (i ? { ...point, a1x: lerp(point.a1x, 0.75, factor), a1z: lerp(point.a1z, 0.25, factor), a1e: lerp(point.a1e, 1.7, factor) } : { ...point, a0x: lerp(point.a0x, 0.75, factor), a0z: lerp(point.a0z, 0.25, factor), a0e: lerp(point.a0e, 1.7, factor) });

const O_HITS: [number, number][] = [[0.34, 1], [0.62, 0], [0.9, 1]];
const O_LAST                     = 1.22;
const  O_SLIDE                   = 0.15;
const  O_GO                      = 0.8;
const  O_FALL                    = 0.36;
const oTau                       = (time: number) => warp(time, [[1.2, 0.5], [1.5, 1]]);
const O_LANDS                    = O_LAST + O_GO + O_FALL;

function oshidashi(context: Ctx): Frame
{
    const time = oTau(context.t);
    const  dir = context.lSide;
    const  zk  = 1 - ease(seg(context.t, 0, 0.4));
    const  z   = context.L0.z * zk;
    const fL   = context.L.item;
    // the champion's heels scrape back an inch at every thrust, and he's shoved off at the last
    let lx = context.L0.x;

    for (const [height] of O_HITS)
    {
        lx += dir * O_SLIDE * easeOut(seg(time, height, height + 0.2));
    }

    lx += dir * O_SLIDE * 1.2 * easeOut(seg(time, O_LAST, O_LAST + 0.12));
    const lxPush    = lx;
    const  progress = Math.max(0, time - O_LAST - 0.12);
    const  go       = Math.min(progress, O_GO);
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
    const ph    = -Math.PI * distance / 0.42;
    const  sine = Math.sin(ph);

    return pose({ l0x: sine * 0.4, l0k: Math.max(0, sine) * 0.5 + 0.15, l1x: -sine * 0.4, l1k: Math.max(0, -sine) * 0.5 + 0.15, l0z: 0.3, l1z: 0.3, bend: 0.05, pitch: -0.2, head: 0.35 });
};

const oBeats = ({ fx, t0, t1 }: { context: Ctx; fx: import('../finishRig').Fx; t0: number; t1: number }) =>
{
    const first   = oTau(t0);
    const  second = oTau(t1);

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

const oshidashiMove: FinishMove = { lands: realAt(oTau, O_LANDS), done: 0, frame: oshidashi, beats: oBeats };
oshidashiMove.done = Math.min(4.1, oshidashiMove.lands + 0.8);

const T_SINK = pose({ l0x: 0.7, l0z: 0.55, l0k: 1.25, l1x: 0.7, l1z: 0.55, l1k: 1.25, bend: 0.35, head: -0.2, side: 0.12 });

const T_TURN = pose({ l0x: -0.25, l0z: 0.45, l0k: 0.55, l1x: 0.85, l1z: 0.5, l1k: 1.3, bend: 0.55, head: -0.3, side: 0.3, twist: 0.35 });

const T_LOW = pose({ l0x: 0.2, l0z: 0.55, l0k: 1.5, l1x: 1.2, l1z: 0.5, l1k: 1.7, bend: 0.75, head: -0.4, side: 0.15 });

const T_PULLED = { ...BRACE, bend: 0.55, pitch: 0.1, head: -0.35, side: 0.15, twist: 0 };

const T_OVER  = pose({ l0x: 1.1, l0k: 0.6, l1x: 0.7, l1k: 0.4, l0z: 0.35, l1z: 0.35, bend: 0.35, head: 0.2, a0x: 2.4, a0z: 1.1, a1x: 2.0, a1z: 1.3, a0e: 0.3, a1e: 0.3, seat: 0.5 });
const end     = { SET: 0.3, WIND: 0.55, TURN: 1.2, FALL: 0.42, TH: 2.0 };
const bTau    = (time: number) => warp(time, [[1.0, 0.45], [2.4, 1]]);
const B_LANDS = end.TURN + end.FALL;

function beltThrow(context: Ctx): Frame
{
    const time = bTau(context.t);
    const  dir = context.lSide;
    const  zk  = 1 - ease(seg(context.t, 0, 0.4));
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
    const l0h    = hipsAt(context.L0, context.ring);
    const  w0h   = hipsAt(context.W0, context.ring);
    const d0     = Math.hypot(l0h[0] - w0h[0], l0h[2] - w0h[2]);
    const lag    = 0.25 * Math.sin(Math.PI * seg(time, end.WIND, end.TURN));
    const ly     = yawW + lag + Math.PI;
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
        const  y2  = context.W0.yaw + th2;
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
            const factor  = (time - end.TURN) / end.FALL;
            const  object = turnBetween(fromO, toO, ease(factor));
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
    const first   = bTau(t0);
    const  second = bTau(t1);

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

const X_SPIN = pose({ l0x: 0.35, l0z: 0.5, l0k: 0.6, l1x: 0.35, l1z: 0.5, l1k: 0.6, bend: 0.0, head: -0.35, pitch: -0.05 });

const X_FLAG = pose({ l0x: -0.1, l0k: 0.15, l1x: 0.1, l1k: 0.25, l0z: 0.35, l1z: 0.3, bend: -0.15, head: -0.3, a0x: 1.5, a0z: 1.35, a0e: 0.2, a1x: 1.6, a1z: 1.3, a1e: 0.2 });

const X_TUMBLE = pose({ l0x: 0.9, l0k: 1.2, l1x: 0.6, l1k: 1.4, l0z: 0.4, l1z: 0.4, bend: 0.6, head: 0.3, a0x: 2.2, a0z: 1.0, a0e: 0.9, a1x: 2.0, a1z: 1.1, a1e: 0.9 });

const offsetX = { SET: 0.3, LIFT: 0.7, PRESS: 1.2, SWING: 2.65, TURNS: 2, UP: 1.37, FWD: 0.05, UPV: 8.6, FLY: 1.92, FLAT: 1.45 };
const X_LAND  = offsetX.SWING + offsetX.FLY;

const xTau    = (time: number) => warp(time, [[offsetX.SWING + 0.55, 0.3], [offsetX.SWING + 0.55 + 1.6, 1.35]]);
const X_LANDS = realAt(xTau, X_LAND);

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
    const  dir = context.lSide;
    const  zk  = 1 - ease(seg(context.t, 0, 0.4));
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

    const at2  = mk({ x: context.W0.x, z: context.W0.z * zk, yaw: yawW, point: wp });
    const l0h  = hipsAt(context.L0, context.ring);
    const  w0h = hipsAt(context.W0, context.ring);
    const d0   = Math.hypot(l0h[0] - w0h[0], l0h[2] - w0h[2]);

    // where he's held: in at the belt; lifted up his chest; pressed up and over onto his hands, flat, over his head
    const heldAt = (T2: number): V3 =>
    {
        const y2   = context.W0.yaw + xSpun(T2);
        const  W2  = mk({ x: context.W0.x, z: context.W0.z * zk, yaw: y2, point: wpAt(T2) });
        const lift = ease(seg(T2, offsetX.SET, offsetX.LIFT));
        const  ph  = ease(seg(T2, offsetX.LIFT, offsetX.PRESS)) * Math.PI / 2;
        let fwd    = lerp(lerp(d0, 0.84 * context.D, ease(seg(T2, 0, offsetX.SET))), 0.72 * context.D, lift);
        let  up    = 0.5 * lift;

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
    const first   = xClock(t0);
    const  second = xClock(t1);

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
