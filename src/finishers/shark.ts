import { Euler, Quaternion, Vector3 } from 'three';
import {
    type At, at, clamp01, crossed, type Ctx, DOWN_FRONT, ease, easeOut, face, type FinishMove, type Frame, fly, hipsAt,
    lerp, lerpV, type Ring, seg, SIZE, type V3, warp, yawTo,
} from '../finishRig';
import { BRACE, CHARGE, CROUCH, DRIVE, GETUP, GRIP, LIE, LIFT, SHIKO_LOW, STANDOFF, steps, teeter, TIPPED } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';

const STAND_AT_STEP_COUNT         = 3;
const REAL_OF_STEP_COUNT          = 50;
const SQUASH_SECOND_THRESHOLD     = 0.14;
const HOP_SECOND_THRESHOLD        = 0.24;
const POINT_TIME_THRESHOLD        = 0.5;
const POSE_SCALE_THRESHOLD        = 0.45;
const SHARK_RUSH_SCALE_THRESHOLD  = 0.45;
const FIN_GRAB_SCALE_THRESHOLD    = 0.5;
const BEATS_THRESHOLD             = 0.2;
const SPIN_THROW_SCALE_THRESHOLD  = 0.55;
const SHARKNADO_SCALE_THRESHOLD   = 0.3;
const SHARKNADO_SCALE_THRESHOLD_2 = 0.95;
const BEATS_FACTOR_THRESHOLD      = 0.5;
const BEATS_STEP_COUNT            = 12;

const PI = Math.PI;

const BENT = 0.8;
const  HUG = 0.9;

// ---------- a body turning about his middle ----------
const add = (first: V3, second: V3): V3 => [first[0] + second[0], first[1] + second[1], first[2] + second[2]];
const sub = (first: V3, second: V3): V3 => [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
const v3  = (vector: Vector3): V3 => [vector.x, vector.y, vector.z];

const qYXZ = (yaw: number, pitch: number, roll = 0) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));
const qAx  = ({ x, y, z, first }: { x: number; y: number; z: number; first: number }) => new Quaternion().setFromAxisAngle(new Vector3(x, y, z).normalize(), first);
const qOf  = (at2: At) => qYXZ(at2.yaw, at2.p.pitch, at2.p.roll);
const rot  = (rotation: Quaternion, v32: V3): V3 => v3(new Vector3(v32[0], v32[1], v32[2]).applyQuaternion(rotation));

function turned(at2: At, rotation: Quaternion, hips?: V3): At
{
    const angles = new Euler().setFromQuaternion(rotation, 'YXZ');

    return { ...at2, ...(hips ? { x: hips[0], z: hips[2] } : {}), yaw: angles.y, p: { ...at2.p, pitch: angles.x, roll: angles.z } };
}

function standAt(at2: At, hips: V3, ring: Ring): At
{
    let at3: At = { ...at2, air: 0 };

    for (let i = 0; i < STAND_AT_STEP_COUNT; i++)
    {
        const v32 = hipsAt(at3, ring);
        at3 = { ...at3, x: at3.x + hips[0] - v32[0], z: at3.z + hips[2] - v32[2] };
    }

    return { ...at3, air: hips[1] - hipsAt(at3, ring)[1] };
}

function spun(at2: At, piv: V3, th: number): At
{
    const dx      = at2.x - piv[0];
    const  dz     = at2.z - piv[2];
    const  cosine = Math.cos(th);
    const  sn     = Math.sin(th);

    return { ...at2, x: piv[0] + dx * cosine + dz * sn, z: piv[2] - dx * sn + dz * cosine, yaw: at2.yaw + th };
}

function spinePt(at2: At, hips: V3, local: V3): V3
{
    const point  = at2.p;
    const  tilt  = Math.max(-0.3, Math.min(0.55, point.bend * 0.5));
    const  lean  = point.side * 0.4;
    const  turn  = point.twist * 0.4;
    const qh     = new Quaternion().setFromEuler(new Euler(tilt, turn, lean));
    const  qs    = new Quaternion().setFromEuler(new Euler(point.bend - tilt, point.twist - turn, point.side - lean));
    const wide   = 1 + (1 - point.sq) * 0.6;
    const vector = new Vector3(...local).applyQuaternion(qs).add(new Vector3(0, 0.07, 0)).applyQuaternion(qh)
        .multiply(new Vector3(wide, point.sq, wide)).multiplyScalar(SIZE).applyQuaternion(qOf(at2));

    return add(hips, v3(vector));
}

const FIN = (item: number): V3 => [0, 0.99, -0.12 - 0.21 * item];

function realOf(tau: (time: number) => number, time: number)
{
    let first   = 0;
    let  second = 12;

    for (let i = 0; i < REAL_OF_STEP_COUNT; i++)
    {
        const model = (first + second) / 2;

        if (tau(model) < time)
        {
            first = model;
        }
        else
        {
            second = model;
        }
    }

    return Math.round(second * 1000) / 1000;
}

const squash = (second: number, factor = 0.16) => (second < SQUASH_SECOND_THRESHOLD ? 1 - factor * Math.sin((second / 0.14) * PI) : 1);
const hop    = (second: number, height = 0.07) => (second < HOP_SECOND_THRESHOLD ? height * Math.sin((second / 0.24) * PI) : 0);

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

const AIRBACK: Pose = { ...LIE, pitch: -1.45, l0x: 1.35, l0k: 0.5, l1x: 0.95, l1k: 0.9, a0x: 2.7, a0z: 1.2, a1x: 2.3, a1z: 1.0, head: 0.35 };

const SWUNG: Pose = { ...TIPPED, pitch: 0, bend: 0.35, l0x: -0.25, l0k: 0.55, l1x: 0.1, l1k: 0.8, l0z: 0.3, l1z: 0.3, a0x: 1.6, a0z: 1.1, a0e: 0.4, a1x: 1.3, a1z: 1.3, a1e: 0.5, head: 0.15 };

const STAR: Pose = { ...DOWN_FRONT, bend: 0.05, l0x: -0.15, l0z: 0.7, l0k: 0.25, l1x: -0.05, l1z: 0.7, l1k: 0.2, a0x: 1.5, a0z: 1.4, a1x: 1.5, a1z: 1.4, head: 0.25 };

const HEAVE: Pose = pose({ a0x: 2.95, a0z: 0.25, a0e: 0.05, a1x: 2.95, a1z: 0.25, a1e: 0.05, bend: -0.12, head: 0.5, l0z: 0.35, l1z: 0.35, up: 0.04 });

const POINT: Pose = pose({ a1x: 2.85, a1z: 0.15, a1e: 0.05, a0x: 0.4, a0z: 0.35, bend: -0.08, head: 0.45, l0z: 0.4, l1z: 0.4 });

// ================= DEATH ROLL (tight: he wins at his own straw) =================
const drT = (time: number) => warp(time, [[1.12, 0.42], [1.82, 1]]);

const DR = { tip: 0.55, side: 0.97, roll: 0.88, down: 1.42, over: 2.1, knee: 2.42, up: 2.72, end: 2.78 };

const tipK   = (progress: number) => 0.3 * progress + 0.7 * progress * progress;
const  rollK = (progress: number) => 0.4 * progress + 0.6 * progress * progress;

function deathRoll(context: Ctx): Frame
{
    const time    = drT(context.t);
    const  lSide2 = context.lSide;
    const  group  = context.D * HUG;
    const  ring   = context.ring;
    const  top    = ring.top;
    const  width  = context.w;
    const  left   = context.l;
    const zk      = (time2: number) => 1 - ease(seg(time2, 0, 0.4));

    const compute = (time2: number): At =>
    {
        const factor  = ease(seg(time2, 0.22, DR.tip));
        const  second = ease(seg(time2, 0, 0.22));

        return at({ who:  width, x:    context.W0.x - lSide2 * 0.06 * ease(seg(time2, 0, DR.tip)), pose: {
            ...GRIP, pitch: -0.05, bend:  lerp(GRIP.bend, BENT, second), twist: 0, side:  0, head:  -0.1,
            l0x:   GRIP.l0x + 0.25 * factor, l1x:   GRIP.l1x + 0.25 * factor, l0k:   GRIP.l0k + 0.5 * factor, l1k:   GRIP.l1k + 0.5 * factor,
        }, partial: { z: context.W0.z * zk(time2) } });
    };

    const compute2 = (time2: number): At =>
    {
        const xs = context.W0.x - lSide2 * 0.06 * ease(seg(time2, 0, DR.tip));

        return at({ who: left, x: lerp(context.L0.x, xs + lSide2 * group, ease(seg(time2, 0, 0.25))), pose: steps({ ...DRIVE, twist: 0, side: 0, bend: lerp(DRIVE.bend, BENT, ease(seg(time2, 0, 0.22))) }, time2 * 14, 0.1), partial: { z: context.L0.z * zk(time2) } });
    };

    const frame2: Frame = { W: compute(time), L: compute2(time), grip: ease(seg(time, 0, 0.2)), hold: ease(seg(time, 0.05, 0.25)), agitate: 0.4 * ease(seg(time, 0.3, DR.tip)) };

    return finishApplyTipped();

function finishApplyTipped()
{
if (time < DR.tip)
    {
        return frame2;
    }

    const S1             = compute(DR.tip);
    const  C1            = compute2(DR.tip);
    const  hS            = hipsAt(S1, ring);
    const  hC            = hipsAt(C1, ring);
    const v32: V3        = [0, top + 0.25, -0.2];
    applyTipped();

function applyTipped()
{
const tipAt          = (time2: number) => -PI / 2 * tipK(seg(time2, DR.tip, DR.side));
    const Q1             = (time2: number) => qAx({ x: 1, y: 0, z: 0, first: tipAt(time2) });
    const tipped         = (v33: V3, time2: number) => add(v32, rot(Q1(time2), sub(v33, v32)));
    const ub             = seg(time, DR.roll, DR.down);
    const beta           = -lSide2 * PI / 2 * rollK(ub);
    const drift: V3      = [lSide2 * 0.35 * ease(ub), -0.08 * ease(ub), 0];
    const piv            = tipped(hC, time);
    const  pivDown       = tipped(hC, DR.down);
    const  driftDown: V3 = [lSide2 * 0.35, -0.08, 0];
    // (the shark's roll goes on past the slam, as fast, then slows: over him and down on the far side)
    const wDown   = (PI / 2) * 1.6 / (DR.down - DR.roll);
    const  more   = PI / 2;
    const  dMore  = (2 * more) / wDown;
    const sBeta   = time < DR.down ? beta : -lSide2 * (PI / 2 + more * (1 - (1 - seg(time, DR.down, DR.down + dMore)) ** 2));
    const sPiv    = time < DR.down ? piv : pivDown;
    const  sDrift = time < DR.down ? drift : driftDown;
    const qS      = qAx({ x: 0, y: 0, z: 1, first: sBeta }).multiply(Q1(time)).multiply(qOf(S1));
    const sHips   = add(add(sPiv, rot(qAx({ x: 0, y: 0, z: 1, first: sBeta }), sub(tipped(hS, time), sPiv))), sDrift);
    const qC      = qAx({ x: 0, y: 0, z: 1, first: time < DR.down ? beta : -lSide2 * PI / 2 }).multiply(Q1(time)).multiply(qOf(C1));
    applyCDown();

function applyCDown()
{
const cHips   = add(time < DR.down ? piv : pivDown, time < DR.down ? drift : driftDown);
    // (as they go: his legs kick up and over, the champion's legs close up)
    const kick     = ease(seg(time, DR.tip, DR.side + 0.2));
    const sP: Pose = { ...S1.p, l0x: lerp(S1.p.l0x, 1.0, kick), l1x: lerp(S1.p.l1x, 0.8, kick), l0z: lerp(S1.p.l0z, 0.2, kick), l1z: lerp(S1.p.l1z, 0.2, kick), twist: lerp(-0.3, 0.15, kick) };
    const cP: Pose = { ...C1.p, l0z: lerp(C1.p.l0z, 0.2, kick), l1z: lerp(C1.p.l1z, 0.2, kick), l1x: lerp(C1.p.l1x, 0.3, kick), l1k: lerp(C1.p.l1k, 0.6, kick) };

    // the champion: slammed onto his back, his hands torn off the belt, flat out; then he settles as he lies
    const cDown   = qAx({ x: 0, y: 0, z: 1, first: -lSide2 * PI / 2 }).multiply(qAx({ x: 1, y: 0, z: 0, first: -PI / 2 })).multiply(qOf(C1));
    const head    = rot(cDown, [0, 1, 0]);
    const  yawEnd = Math.atan2(-head[0], -head[2]);
    const Lend    = at({ who: left, x: 0, pose: LIE, partial: { yaw: yawEnd } });

    if (time < DR.down)
    {
        frame2.L = turned({ ...C1, p: cP }, qC, cHips);
        frame2.lHips = cHips;
    }
    else
    {
        const second   = time - DR.down;
        const  factor  = ease(seg(time, DR.down + 0.08, DR.end));
        const  limbs   = ease(seg(second, 0, 0.18));
        const rotation = cDown.clone().slerp(qOf(Lend), factor);
        const  hips    = add(cHips, [0, -0.1 * factor + (squash(second) - 1) * 0.6, 0]);
        frame2.L = turned({ ...C1, p: { ...mixPose(cP, LIE, limbs), sq: squash(second) } }, rotation, hips);
        frame2.lHips = hips;
    }

    applyFrame2();

function applyFrame2()
{
frame2.hold = 1 - ease(seg(time, DR.down - 0.02, DR.down + 0.1));

    // the shark: over him and down on his side beyond; his knees under him, and up in a crouch
    const sOver = DR.down + dMore;

    if (time < sOver)
    {
        frame2.W = turned({ ...S1, p: sP }, qS, sHips);
        frame2.wHips = sHips;
        frame2.grip = 1 - ease(seg(time, DR.down, DR.down + 0.12));
    }
    else
    {
        const qO = qAx({ x: 0, y: 0, z: 1, first: -lSide2 * PI }).multiply(Q1(DR.side)).multiply(qOf(S1));
        const hO = add(add(pivDown, rot(qAx({ x: 0, y: 0, z: 1, first: -lSide2 * PI }), sub(tipped(hS, DR.side), pivDown))), driftDown);
        const Sk = at({ who: width, x: hO[0] + lSide2 * 0.25, pose: GETUP, partial: { yaw: Math.atan2(-lSide2, 0), z: hO[2] + 0.1 } });
        frame2.grip = 0;

        if (time < DR.knee)
        {
            const factor2 = ease(seg(time, sOver, DR.knee));
            const  hips   = add(lerpV(hO, hipsAt(Sk, ring), factor2), [0, 0.2 * Math.sin(PI * factor2), 0]);
            frame2.W = turned({ ...Sk, p: mixPose(sP, GETUP, factor2) }, qO.clone().slerp(qOf(Sk), factor2), hips);
            frame2.wHips = hips;
        }
        else
        {
            const factor3 = ease(seg(time, DR.knee, DR.up));
            frame2.W = { ...Sk, p: mixPose(GETUP, { ...STANDOFF, head: 0.15 }, factor3) };
        }
    }
}
}
}

    frame2.agitate = 0.4 + 0.6 * (1 - ease(seg(time, DR.down, DR.end)));

    return frame2;
}
}

export const tight: FinishMove = {
    lands: realOf(drT, DR.down), done: realOf(drT, DR.end + 0.02), frame: deathRoll,
    beats({ context, fx, t0, t1 })
    {
        const first   = drT(t0);
        const  second = drT(t1);

        if (crossed(first, second, 0.12))
        {
            fx.kick('W', 2);
            fx.kick('L', 2);
        }

        if (crossed(first, second, 0.32))
        {
            fx.dust(fx.at('W', 'foot0'), 4, 0.6);
        }

        if (crossed(first, second, DR.tip))
        {
            fx.react('edge');
            fx.dust(fx.at('W', 'foot1'), 6, 0.8);
        }

        if (crossed(first, second, DR.side))
        {
            fx.dust(fx.at('W', 'hips'), 10, 1.2);
            fx.dust(fx.at('L', 'hips'), 10, 1.2);
            fx.kick('W', 4);
            fx.kick('L', 4);
            fx.hit(0.2, 0, 0.7);
        }

        if (crossed(first, second, DR.down + 0.62))
        {
            fx.dust(fx.at('W', 'hips'), 8, 1.0);
            fx.kick('W', 4);
        }

        void context;
    },
};

// ================= SHARK RUSH (heavy: the champion at his own straw) =================
const RU  = { back0: 0.1, back1: 0.5, low1: 0.8, hit: 1.02, fly: 0.7, end: 2.55 };
const ruT = (time: number) => warp(time, [[RU.hit, 0], [RU.hit + 0.07, 0.45], [RU.hit + 0.07 + 1.0, 1]]);

function sharkRush(context: Ctx): Frame
{
    const time          = ruT(context.t);
    const  lSide2       = context.lSide;
    const  distance     = context.D;
    const  ring         = context.ring;
    const  width        = context.w;
    const  left         = context.l;
    const zk            = 1 - ease(seg(time, 0, 0.4));
    const xs0           = context.W0.x;
    const  xc0          = context.L0.x;
    const  xb           = xs0 - lSide2 * 0.7;
    const  xc1          = xc0 - lSide2 * 0.18;
    const  xi           = xc1 - lSide2 * 0.86 * distance;
    const frame2: Frame = { W: at({ who: width, x: xs0, pose: GRIP }), L: at({ who: left, x: xc0, pose: GRIP }), grip: 0, hold: 0 };
    // the champion: leaning on him, he stumbles a half step after him as he lets go, and finds his feet at the straw
    const guard: Pose = { ...STANDOFF, bend: 0.4, a0x: 0.95, a1x: 0.95, a0z: 0.1, a1z: 0.1, a0e: 1.25, a1e: 1.25 };

    const cPre = (time2: number): At =>
    {
        const factor = ease(seg(time2, 0.12, 0.45));
        const point  = time2 < POINT_TIME_THRESHOLD ? steps(mixPose(GRIP, { ...STANDOFF, bend: 0.6, a0x: 1.2, a1x: 1.2 }, factor), seg(time2, 0.12, 0.45) * PI, 0.18) : mixPose({ ...STANDOFF, bend: 0.6, a0x: 1.2, a1x: 1.2 }, guard, ease(seg(time2, 0.5, 0.85)));

        return at({ who: left, x: lerp(xc0, xc1, factor), pose: point, partial: { z: context.L0.z * zk } });
    };

    // the shark: off a step, down to his knuckles, and the charge, head down
    return finishSeg();

function finishSeg()
{
if (time < RU.hit)
    {
        frame2.L = cPre(time);

        if (time < RU.back1)
        {
            const factor = ease(seg(time, RU.back0, RU.back1));
            const  shove = Math.sin(PI * seg(time, 0, 0.3));
            const point  = steps(mixPose(GRIP, STANDOFF, factor), -seg(time, RU.back0, RU.back1) * 2 * PI, 0.16);
            frame2.W = at({ who: width, x: lerp(xs0, xb, factor), pose: { ...point, a0x: point.a0x + 0.5 * shove, a1x: point.a1x + 0.5 * shove, a0e: point.a0e * (1 - shove), a1e: point.a1e * (1 - shove) }, partial: { z: context.W0.z * zk } });
        }
        else if (time < RU.low1)
        {
            const factor2 = ease(seg(time, RU.back1, RU.low1));
            const  scrape = Math.max(0, Math.sin(seg(time, 0.6, 0.78) * PI * 2)) * 0.25;
            frame2.W = at({ who: width, x: xb, pose: { ...mixPose(STANDOFF, CROUCH, factor2), l1x: CROUCH.l1x * factor2 + STANDOFF.l1x * (1 - factor2) - scrape }, partial: { z: context.W0.z * zk } });
        }
        else
        {
            const progress = seg(time, RU.low1, RU.hit);
            frame2.W = at({ who: width, x: lerp(xb, xi, 0.25 * progress + 0.75 * progress * progress), pose: steps(mixPose(CROUCH, CHARGE, ease(seg(time, RU.low1, RU.low1 + 0.1))), progress * 4 * PI, 0.3), partial: { z: 0 } });
        }

        frame2.agitate = ease(seg(time, RU.back1, RU.low1));

        return frame2;
    }

    // bowled over: off his feet backwards, out over the straw and off the mound, turning onto his back as he goes
    applyChit();

function applyChit()
{
const Chit  = cPre(RU.hit);
    const  land = at({ who: left, x: lSide2 * 4.95, pose: LIE, partial: { yaw: face(left) } });
    const  p0   = hipsAt(Chit, ring);
    const  p1   = hipsAt(land, ring);
    const scale = time - RU.hit;

    if (scale < RU.fly)
    {
        const factor3 = scale / RU.fly;
        const  hips   = fly({ p0, p1, time: RU.fly, tau: scale });
        frame2.L = { ...Chit, x: hips[0], p: mixPose(Chit.p, AIRBACK, ease(clamp01(factor3 * 1.25))) };
        frame2.lHips = hips;
    }
    else
    {
        const second = scale - RU.fly;
        const  hips  = add(p1, [0, hop(second), 0]);
        frame2.L = { ...land, p: { ...mixPose(AIRBACK, LIE, ease(seg(second, 0, 0.2))), sq: squash(second) } };
        frame2.lHips = hips;
    }

    // and the shark's run carries him on to the straw: he teeters there, and grins
    const factor4 = easeOut(seg(scale, 0, 0.45));
    const  x      = xi + lSide2 * 0.5 * factor4;
    const pose2   = scale < POSE_SCALE_THRESHOLD ? mixPose(CHARGE, teeter(time), ease(seg(scale, 0.05, 0.4))) : mixPose(teeter(time), { ...STANDOFF, bend: 0.05, head: 0.3 }, ease(seg(scale, 0.7, 1.15)));
    frame2.W = at({ who: width, x, pose: scale < SHARK_RUSH_SCALE_THRESHOLD ? steps(pose2, scale * 14, 0.15) : pose2 });
    frame2.agitate = 1 - 0.7 * ease(seg(scale, 0.4, 1.2));
}

    return frame2;
}
}

export const heavy: FinishMove = {
    lands: realOf(ruT, RU.hit + RU.fly), done: realOf(ruT, RU.end), frame: sharkRush,
    beats({ context, fx, t0, t1 })
    {
        const first   = ruT(t0);
        const  second = ruT(t1);

        if (crossed(first, second, 0.12))
        {
            fx.kick('L', 3);
        }

        if (crossed(first, second, 0.65) || crossed(first, second, 0.75))
        {
            fx.dust(fx.at('W', 'foot1'), 4, 0.7);
        }

        if (crossed(first, second, RU.low1))
        {
            fx.react('charge');
        }

        if (crossed(first, second, RU.low1 + 0.12))
        {
            fx.dust(fx.at('W', 'foot0'), 6, 0.9);
        }

        if (t0 < realOf(ruT, RU.hit) && t1 >= realOf(ruT, RU.hit))
        {
            const v32 = fx.at('L', 'chest');
            fx.word('CHOMP!', [v32[0], v32[1] + 0.9, v32[2]], { size: 1.5, fill: '#FF5A4A', life: 1.1 });
            fx.hit(0.6, 0.25, 1.3);
            fx.kick('L', 10);
            fx.kick('W', 4);
            fx.dust(v32, 8, 1.0);
            fx.react('stomp');
        }

        void context;
    },
};

// ================= FIN GRAB (champTight: the champion at his own straw) =================
const FG = { reach0: 0.42, reach1: 0.78, set1: 0.98, rel: 1.85, fly: 0.53, end: 2.85 };

const FG_TURN = 2.1;
const  swingK = (progress: number) => 0.3 * progress + 0.7 * progress * progress;
const fgT     = (time: number) => warp(time, [[FG.rel, 0.5], [FG.rel + FG.fly / 0.5, 1]]);

function finGrab(context: Ctx): Frame
{
    const { time, lSide2, group } = makeLSide2();

function makeLSide2()
{
const time    = fgT(context.t);
    const  lSide2 = context.lSide;
    const  group  = context.D * 0.88;
return { time, lSide2, group };
}
    const { ring, width, left } = makeRing();

function makeRing()
{
const  ring   = context.ring;
    const  width  = context.w;
    const  left   = context.l;
return { ring, width, left };
}
    const  sf     = context.L.item;
    const { sP, Cst, Sst } = makeCst();

function makeCst()
{
const zk      = 1 - ease(seg(time, 0, 0.4));
    const xc      = (time2: number) => context.W0.x - lSide2 * 0.07 * ease(seg(time2, 0, 0.5));

    const cP = (time2: number): Pose =>
    {
        const scale = ease(seg(time2, FG.reach1, FG.set1));

        return { ...BRACE, twist: 0, side: 0, pitch: -0.1 - 0.06 * scale, bend: 0.6, head: -0.25, l0k: BRACE.l0k + 0.3 * scale, l1k: BRACE.l1k + 0.3 * scale };
    };

    const sP: Pose = { ...DRIVE, twist: 0, side: 0.3 * lSide2, bend: 1.1, head: -0.7, a0x: 1.0, a0z: 0.1, a0e: 0.9 };
    const into     = (time2: number) => ease(seg(time2, 0, 0.3));
    const Cst      = (time2: number) => at({ who: width, x: xc(time2), pose: mixPose(GRIP, cP(time2), into(time2)), partial: { z: context.W0.z * zk } });
    const Sst      = (time2: number) => at({ who: left, x: lerp(context.L0.x, xc(time2) + lSide2 * group, into(time2)), pose: steps(mixPose(GRIP, sP, into(time2)), time2 * 14, 0.1), partial: { z: context.L0.z * zk } });
return { sP, Cst, Sst };
}
    const reachK   = ease(seg(time, FG.reach0, FG.reach1));

    const { hands, on, frame2 } = makeHands();

function makeHands()
{
const hands = (at2: At, factor: number): NonNullable<Frame['reach']> =>
    {
        const v32   = hipsAt(at2, ring);
        const  back = (x: number) => spinePt(at2, v32, [x, 0.48, -0.45]);

        return [['W', 0, back(-0.3), 1], ['W', 1, lerpV(back(0.3), spinePt(at2, v32, FIN(sf)), factor), 1]];
    };

    const on            = ease(seg(time, 0.1, 0.3));
    const frame2: Frame = { W: Cst(time), L: Sst(time), grip: 0, hold: [0, ease(seg(time, 0, 0.2)) * (1 - ease(seg(time, 0.36, FG.reach0)))] };
return { hands, on, frame2 };
}

    if (time < FG.set1)
    {
        frame2.reach = hands(frame2.L, reachK).map(([model, i, point, factor]) => [model, i, point, factor * on] as const);

        return frame2;
    }

    // the swing, about the champion's middle: he turns on his heels, the shark's feet scrambling round him
    const { Cset, Sset, piv } = makeCset();

function makeCset()
{
const Cset  = Cst(FG.set1);
    const  Sset = Sst(FG.set1);
    const  piv  = hipsAt(Cset, ring);
return { Cset, Sset, piv };
}
    const { dur, th, sAt } = makeDur();

function makeDur()
{
const  dur  = FG.rel - FG.set1;
    const { th, sAt } = makeSAt();

function makeSAt()
{
const th    = (time2: number) => lSide2 * FG_TURN * swingK(seg(time2, FG.set1, FG.rel));

    const sAt = (time2: number): At =>
    {
        const at2 = spun(Sset, piv, th(time2));

        return { ...at2, p: steps(sP, time2 * 20, 0.2) };
    };

    frame2.hold = 0;
return { th, sAt };
}
return { dur, th, sAt };
}

    if (time < FG.rel)
    {
        const applyProgress = () =>
{
const progress = seg(time, FG.set1, FG.rel);
        const  at2     = spun(Cset, piv, th(time));
        frame2.W = { ...at2, p: steps(Cset.p, th(time) * 5, 0.12) };
        frame2.L = sAt(time);
        frame2.reach = hands(frame2.L, 1);
        frame2.agitate = progress;
};
applyProgress();

        return frame2;
    }

    // let go: the shark flies on out past him, turning on as he was, tipping onto his back, and down on the floor
    const scale = time - FG.rel;
    const { Srel, p0, pb } = makeSrel();

function makeSrel()
{
const  Srel = sAt(FG.rel);
    const  p0   = hipsAt(Srel, ring);
    const  pb   = hipsAt(sAt(FG.rel - 0.01), ring);
return { Srel, p0, pb };
}
    const v32   = sub(p0, pb).map(x => x / 0.01) as V3;
    return finishApplyLand();

function finishApplyLand()
{
const  wRel = lSide2 * FG_TURN * 1.7 / dur;
    let dy      = wrap(Math.atan2(lSide2, 0) - Srel.yaw);

    applyLand();

function applyLand()
{
if (Math.sign(dy) !== Math.sign(wRel))
    {
        dy += Math.sign(wRel) * 2 * PI;
    }

    const land = at({ who: left, x: -lSide2 * 4.93, pose: LIE, partial: { yaw: Srel.yaw + dy, z: Math.max(-1.2, Math.min(1.2, p0[2] + v32[2] * FG.fly)) } });
    const  p1  = hipsAt(land, ring);

    if (scale < FG.fly)
    {
        const factor = scale / FG.fly;
        const  hips  = fly({ p0, p1, time: FG.fly, tau: scale });
        frame2.L = { ...Srel, yaw: Srel.yaw + dy * (1.6 * factor - 0.6 * factor * factor), p: { ...mixPose(Srel.p, AIRBACK, ease(clamp01(factor * 1.2))), pitch: lerp(Srel.p.pitch, LIE.pitch, ease(factor)) } };
        frame2.lHips = hips;
    }
    else
    {
        const second = scale - FG.fly;
        frame2.L = { ...land, p: { ...mixPose({ ...AIRBACK, pitch: LIE.pitch }, LIE, ease(seg(second, 0, 0.2))), sq: squash(second) } };
        frame2.lHips = add(p1, [0, hop(second), 0]);
    }

    // the champion: his turn carries him on round after him, his arm flung out, and he finds his balance
    const wc   = wRel * 0.9;
    const  dec = 0.5;
    const  sc  = Math.min(scale, dec);
    const  at3 = spun(Cset, piv, th(FG.rel) + wc * (sc - sc * sc / (2 * dec)));
    const pEnd = { ...Cset.p, pitch: -0.2 };
    frame2.W = { ...at3, p: scale < FIN_GRAB_SCALE_THRESHOLD ? steps(mixPose(pEnd, { ...teeter(time), a1x: 2.6 }, ease(seg(scale, 0, 0.3))), scale * 12, 0.14) : mixPose({ ...teeter(time), a1x: 2.6 }, STANDOFF, ease(seg(scale, 0.5, 0.95))) };
    const off = 0.94 * (1 - ease(seg(scale, 0, 0.1)));
    frame2.reach = hands(Srel, 1).map(([model, i, point]) => [model, i, point, off] as const);
}
    frame2.agitate = 1 - ease(seg(scale, 0.5, 1.2));

    return frame2;
}
}

export const champTight: FinishMove = {
    lands: realOf(fgT, FG.rel + FG.fly), done: realOf(fgT, FG.end), frame: finGrab,
    beats({ context, fx, t0, t1 })
    {
        const first   = fgT(t0);
        const  second = fgT(t1);

        if (crossed(first, second, 0.2))
        {
            fx.dust(fx.at('W', 'foot0'), 4, 0.6);
        }

        if (crossed(first, second, FG.reach1))
        {
            fx.kick('L', 3);
            fx.react('edge');
        }

        for (let step = FG.set1 + 0.15; step < FG.rel; step += 0.2)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('L', step % 0.4 < BEATS_THRESHOLD ? 'foot0' : 'foot1'), 4, 0.8);
            }
        }

        if (crossed(first, second, FG.rel))
        {
            fx.kick('L', 5);
            fx.hit(0, 0, 1.1);
        }

        void context;
    },
};

// ================= the spin (champGrand, and the epic gone mad) =================
interface Spin {

    lock: number; lift: number; rel: number;

    turn: number; a: number; tilt: number; rise: number; lean: number;
}
const WIND = 0.3;

function spinAt(context: Ctx, time: number, spin2: Spin)
{
    const lSide2   = context.lSide;
    const  group   = context.D * HUG;
    const  ring    = context.ring;
    const  width   = context.w;
    const  left    = context.l;
    const zk       = 1 - ease(seg(time, 0, 0.4));
    const cx       = lerp(context.W0.x, context.L0.x - lSide2 * group, ease(seg(time, 0, 0.25)));
    const dur      = spin2.rel - spin2.lift;
    const  span    = -lSide2 * spin2.turn - lSide2 * WIND;
    const  wEnd    = span * (spin2.a + 2 * (1 - spin2.a)) / dur;
    const progress = seg(time, spin2.lift, spin2.rel);
    const th       = time < spin2.lift ? lSide2 * WIND * ease(seg(time, spin2.lock + 0.05, spin2.lift)) : lSide2 * WIND + span * (spin2.a * progress + (1 - spin2.a) * progress * progress);
    const om       = time < spin2.lift ? 0 : span * (spin2.a + 2 * (1 - spin2.a) * progress) / dur;
    const  sp      = Math.abs(om / wEnd);
    // the champion: locks on, sinks under him, drives up, and turns on his heels, leaning back against him
    const sink     = Math.sin(PI * seg(time, spin2.lock, spin2.lock + 0.16)) * (time < spin2.lock + 0.16 ? 1 : 0);
    const  up      = ease(seg(time, spin2.lock + 0.12, spin2.lift));
    const base     = mixPose(GRIP, LIFT, up);
    const cp: Pose = { ...base, l0k: base.l0k + 0.4 * sink, l1k: base.l1k + 0.4 * sink, pitch: -spin2.lean * sp, bend: base.bend + 0.1 * sp };
    return finishSpin2();

function finishSpin2()
{
const C0       = at({ who: width, x: cx, pose: time < spin2.lift ? cp : steps(cp, th * 4.5, 0.12), partial: { z: context.W0.z * zk } });
    const piv      = hipsAt(C0, ring);
    const  at2     = spun(C0, piv, th);
    // the shark: braced at his straw, then off his feet, swung round with the champion, swinging out flatter the faster
    const S0 = (time2: number) => at({ who: left, x: context.L0.x, pose: { ...BRACE, pitch: -0.12, bend: 0.25 }, partial: { z: context.L0.z * (1 - ease(seg(time2, 0, 0.4))) } });

    if (time < spin2.lock)
    {
        return { C: at2, C0, piv, S: S0(time), sH: undefined as V3 | undefined, th, om, sp, wEnd };
    }

    const Sl    = S0(spin2.lock);
    const  C0l  = at({ who: width, x: lerp(context.W0.x, context.L0.x - lSide2 * group, 1), pose: GRIP, partial: { z: context.W0.z * (1 - ease(seg(spin2.lock, 0, 0.4))) } });
    const rel0  = sub(hipsAt(Sl, ring), hipsAt(C0l, ring));
    const  lift = spin2.rise * ease(seg(time, spin2.lock + 0.12, spin2.lift + 0.05));
    const flat  = Math.sin(spin2.tilt * sp * sp);
    const  v32  = rot(qAx({ x: 0, y: 1, z: 0, first: th }), rel0);
    const  hL   = hipsAt(Sl, ring);
    const  inK  = 1 - 0.1 * flat;
    // (never over the champion's shoulders: he holds him at his own chest's height, below his shoulders)
    const sH: V3 = [piv[0] + v32[0] * inK, Math.min(hL[1] + lift + 0.33 * flat, piv[1] + 0.3), piv[2] + v32[2] * inK];
    const hang   = ease(seg(time, spin2.lock + 0.1, spin2.lift + 0.1));
    const sp0    = mixPose(Sl.p, SWUNG, hang);
    const at3    = turned({ ...Sl, p: { ...sp0, l0x: sp0.l0x + 0.25 * Math.sin(time * 17), l1x: sp0.l1x - 0.25 * Math.sin(time * 17) } }, qYXZ(Sl.yaw + th, lerp(Sl.p.pitch, 0, hang) + spin2.tilt * sp * sp, 0), sH);

    return { C: at2, C0, piv, S: at3, sH, th, om, sp, wEnd };
}
}

// ---------- SPIN THROW (champGrand) ----------
const SPIN: Spin = { lock: 0.28, lift: 0.58, rel: 1.95, turn: 1.5 * PI, a: 0.15, tilt: 0.95, rise: 0.22, lean: 0.05 };
const ST         = { fly: 0.45, end: 2.95 };
const stT        = (time: number) => warp(time, [[SPIN.rel, 0.45], [SPIN.rel + ST.fly / 0.45, 1]]);

function spinThrow(context: Ctx): Frame
{
    const time    = stT(context.t);
    const  lSide2 = context.lSide;
    const  ring   = context.ring;
    const  left   = context.l;

    return finishSpin();

function finishSpin()
{
if (time < SPIN.rel)
    {
        const scale = spinAt(context, time, SPIN);

        return { W: scale.C, L: scale.S, lHips: scale.sH, grip: ease(seg(time, 0, 0.2)), hold: 0.6 * (1 - ease(seg(time, SPIN.lock, SPIN.lift))), agitate: Math.max(0.3, scale.sp) };
    }

    // let go: he flies flat out on a low arc off the mound, spinning on as he was, face down onto the floor
    const radius        = spinAt(context, SPIN.rel, SPIN);
    const  rb           = spinAt(context, SPIN.rel - 0.01, SPIN);
    const  scale2       = time - SPIN.rel;
    const p0            = radius.sH!;
    const  value        = sub(p0, rb.sH!).map(x => x / 0.01);
    const spin          = Math.sign(radius.om) * PI;
    const  yaw0         = radius.S.yaw;
    const land          = standAt(at({ who: left, x: 0, pose: DOWN_FRONT, partial: { yaw: yaw0 + spin } }), [lSide2 * 5.05, 0, p0[2] + value[2] * ST.fly], ring);
    const p1            = hipsAt({ ...land, air: 0 }, ring);
    const frame2: Frame = { W: radius.C, L: radius.S, grip: 1 - ease(seg(scale2, 0, 0.06)), hold: 0, agitate: 1 };
    const Srel          = spinAt(context, SPIN.rel, SPIN).S;

    applyEase();

function applyEase()
{
if (scale2 < ST.fly)
    {
        const factor   = scale2 / ST.fly;
        const  hips    = fly({ p0, p1, time: ST.fly, tau: scale2 });
        const rotation = qYXZ(yaw0 + spin * factor, lerp(SPIN.tilt * radius.sp * radius.sp, DOWN_FRONT.pitch, ease(factor)), 0);
        frame2.L = turned({ ...Srel, p: mixPose(Srel.p, STAR, ease(clamp01(factor * 1.3))) }, rotation, hips);
        frame2.lHips = hips;
    }
    else
    {
        const second = scale2 - ST.fly;
        const  a0    = { ...land, air: 0 };
        frame2.L = { ...a0, p: { ...mixPose(STAR, DOWN_FRONT, ease(seg(second, 0, 0.2))), sq: squash(second, 0.2) } };
        frame2.lHips = add(p1, [0, hop(second, 0.06), 0]);
    }

    // the champion: dizzy, his turn carries him on round, and he staggers to a stop facing where the shark went
    const dec = 0.55;
    const  sc = Math.min(scale2, dec);
    const  th = radius.th + radius.om * (sc - sc * sc / (2 * dec));
    const at2 = spun(radius.C0, radius.piv, th);
    frame2.W = { ...at2, p: scale2 < SPIN_THROW_SCALE_THRESHOLD ? steps(mixPose(radius.C.p, teeter(time), ease(seg(scale2, 0, 0.3))), th * 4.5, 0.14) : mixPose(teeter(time), STANDOFF, ease(seg(scale2, 0.55, 1.0))) };
    frame2.agitate = 1 - ease(seg(scale2, 0.5, 1.2));
}

    return frame2;
}
}

export const champGrand: FinishMove = {
    lands: realOf(stT, SPIN.rel + ST.fly), done: realOf(stT, ST.end), front: true, frame: spinThrow,
    beats({ context, fx, t0, t1 })
    {
        const first   = stT(t0);
        const  second = stT(t1);

        if (crossed(first, second, SPIN.lock + 0.12))
        {
            fx.kick('W', 3);
            fx.kick('L', 3);
        }

        if (crossed(first, second, SPIN.lift))
        {
            fx.react('edge');
        }

        // (his heels grinding round in the clay)
        for (let step = SPIN.lift + 0.2; step < SPIN.rel; step += 0.16)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('W', 'foot0'), 3 + Math.round(4 * seg(step, SPIN.lift, SPIN.rel)), 0.8);
            }
        }

        if (crossed(first, second, SPIN.rel))
        {
            fx.hit(0, 0, 1.1);
            fx.dust(fx.at('W', 'foot1'), 8, 1.0);
        }

        void context;
    },
};

// ---------- SHARKNADO (epic) ----------
const NADO: Spin = { lock: 0.28, lift: 0.55, rel: 2.35, turn: 3.5 * PI, a: 0.1, tilt: 1.2, rise: 0.15, lean: 0.03 };

const EP = { stop: 0.12, fly: 1.9, g: 16, slow0: 0.45, slow1: 0.95, end: 2.75 };

const epT = (time: number) =>
{
    const r0   = NADO.rel + EP.stop;
    const  sl0 = r0 + EP.slow0;
    const  sl1 = sl0 + (EP.slow1 - EP.slow0) / 0.32;
    const hit  = sl1 + (EP.fly - EP.slow1);

    return warp(time, [[NADO.rel, 0], [r0, 1], [sl0, 0.32], [sl1, 1], [hit, 0], [hit + 0.16, 1]]);
};

const EP_HIT = NADO.rel + EP.fly;

function sharknado(context: Ctx): Frame
{
    const time    = epT(context.t);
    const  lSide2 = context.lSide;
    const  ring   = context.ring;
    const  top    = ring.top;
    const  left   = context.l;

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
    const  scale2       = time - NADO.rel;
    const  p0           = radius.sH!;
    const spot: V3      = [-lSide2 * 0.55, 0, 0.35];
    const yaw0          = radius.S.yaw;
    const  w0           = radius.om;
    const  w1           = Math.sign(w0) * 1.2;
    const  dyaw         = (tau: number) => w0 * tau - (w0 - w1) * tau * tau / (2 * EP.fly);
    const land          = standAt(at({ who: left, x: spot[0], pose: DOWN_FRONT, partial: { yaw: yaw0 + dyaw(EP.fly) } }), [spot[0], top, spot[2]], ring);
    const p1            = hipsAt({ ...land, air: 0 }, ring);
    const frame2: Frame = { W: radius.C, L: radius.S, grip: 0, hold: 0, agitate: 1 };

    applyApplyYaw();

function applyApplyYaw()
{
if (scale2 < EP.fly)
    {
        const factor   = scale2 / EP.fly;
        const  hips    = fly({ p0, p1, time: EP.fly, tau: scale2, group: EP.g });
        const rotation = qYXZ(yaw0 + dyaw(scale2), lerp(NADO.tilt, DOWN_FRONT.pitch, ease(seg(factor, 0.6, 1))), 0.25 * Math.sin(factor * PI));
        frame2.L = turned({ ...radius.S, p: mixPose(radius.S.p, STAR, ease(clamp01(factor * 3))) }, rotation, hips);
        frame2.lHips = hips;
        frame2.cam = { y: Math.max(0.4, (hips[1] - top) * 0.7), wide: 0.45 + 0.5 * Math.sin(Math.min(1, factor * 1.4) * PI / 2), take: true };
    }
    else
    {
        const second = scale2 - EP.fly;
        const  a0    = { ...land, air: 0 };
        frame2.L = { ...a0, p: { ...mixPose(STAR, DOWN_FRONT, ease(seg(second, 0, 0.12))), sq: squash(second, 0.3) } };
        frame2.lHips = add(p1, [0, hop(second, 0.12), 0]);
        frame2.cam = { y: 0.4 * (1 - ease(seg(second, 0.2, 0.9))), wide: 0.95 - 0.6 * ease(seg(second, 0.1, 0.9)), take: true };
    }

    applyYaw();

function applyYaw()
{
const C0     = radius.C;
    const  look  = yawTo(C0, { x: spot[0], z: spot[2] });
    const  turnK = ease(seg(scale2, 0.35, 0.95));
    const yaw    = C0.yaw + wrap(look - C0.yaw) * turnK;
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
        const first   = epT(t0);
        const  second = epT(t1);
        const  hitAt  = realOf(epT, EP_HIT);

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
                const  hp    = fx.at('W', 'hips');
                const  ang   = step * 23;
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
            const  y  = context.ring.top + 0.05;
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
