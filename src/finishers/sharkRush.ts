import { Euler, Quaternion, Vector3 } from 'three';
import { type At, at, clamp01, crossed, type Ctx, DOWN_FRONT, ease, easeOut, face, type FinishMove, type Frame, fly, hipsAt, lerp, lerpV, type Ring, seg, SIZE, type V3, warp } from '../finishRig';
import { CHARGE, CROUCH, DRIVE, GETUP, GRIP, LIE, STANDOFF, steps, teeter, TIPPED } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';

const STAND_AT_STEP_COUNT                = 3;
const REAL_OF_STEP_COUNT                 = 50;
const SQUASH_SECOND_THRESHOLD            = 0.14;
const HOP_SECOND_THRESHOLD               = 0.24;
const POINT_TIME_THRESHOLD               = 0.5;
const POSE_SCALE_THRESHOLD               = 0.45;
const SHARK_RUSH_SCALE_THRESHOLD         = 0.45;
export const FIN_GRAB_SCALE_THRESHOLD    = 0.5;
export const BEATS_THRESHOLD             = 0.2;
export const SPIN_THROW_SCALE_THRESHOLD  = 0.55;
export const SHARKNADO_SCALE_THRESHOLD   = 0.3;
export const SHARKNADO_SCALE_THRESHOLD_2 = 0.95;
export const BEATS_FACTOR_THRESHOLD      = 0.5;
export const BEATS_STEP_COUNT            = 12;
export const PI                          = Math.PI;
const BENT                               = 0.8;
export const HUG                         = 0.9;
// ---------- a body turning about his middle ----------
export const add  = (first: V3, second: V3): V3 => [first[0] + second[0], first[1] + second[1], first[2] + second[2]];
export const sub  = (first: V3, second: V3): V3 => [first[0] - second[0], first[1] - second[1], first[2] - second[2]];
const v3          = (vector: Vector3): V3 => [vector.x, vector.y, vector.z];
export const qYXZ = (yaw: number, pitch: number, roll = 0) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));
export const qAx  = ({ x, y, z, first }: { x: number; y: number; z: number; first: number }) => new Quaternion().setFromAxisAngle(new Vector3(x, y, z).normalize(), first);
const qOf         = (at2: At) => qYXZ(at2.yaw, at2.p.pitch, at2.p.roll);
export const rot  = (rotation: Quaternion, v32: V3): V3 => v3(new Vector3(v32[0], v32[1], v32[2]).applyQuaternion(rotation));

export function turned(at2: At, rotation: Quaternion, hips?: V3): At
{
    const angles = new Euler().setFromQuaternion(rotation, 'YXZ');

    return { ...at2, ...(hips ? { x: hips[0], z: hips[2] } : {}), yaw: angles.y, p: { ...at2.p, pitch: angles.x, roll: angles.z } };
}

export function standAt(at2: At, hips: V3, ring: Ring): At
{
    let at3: At = { ...at2, air: 0 };

    for (let i = 0; i < STAND_AT_STEP_COUNT; i++)
    {
        const v32 = hipsAt(at3, ring);
        at3 = { ...at3, x: at3.x + hips[0] - v32[0], z: at3.z + hips[2] - v32[2] };
    }

    return { ...at3, air: hips[1] - hipsAt(at3, ring)[1] };
}

export function spun(at2: At, piv: V3, th: number): At
{
    const dx     = at2.x - piv[0];
    const dz     = at2.z - piv[2];
    const cosine = Math.cos(th);
    const sn     = Math.sin(th);

    return { ...at2, x: piv[0] + dx * cosine + dz * sn, z: piv[2] - dx * sn + dz * cosine, yaw: at2.yaw + th };
}

export function spinePt(at2: At, hips: V3, local: V3): V3
{
    const point  = at2.p;
    const tilt   = Math.max(-0.3, Math.min(0.55, point.bend * 0.5));
    const lean   = point.side * 0.4;
    const turn   = point.twist * 0.4;
    const qh     = new Quaternion().setFromEuler(new Euler(tilt, turn, lean));
    const qs     = new Quaternion().setFromEuler(new Euler(point.bend - tilt, point.twist - turn, point.side - lean));
    const wide   = 1 + (1 - point.sq) * 0.6;
    const vector = new Vector3(...local).applyQuaternion(qs).add(new Vector3(0, 0.07, 0)).applyQuaternion(qh)
        .multiply(new Vector3(wide, point.sq, wide)).multiplyScalar(SIZE).applyQuaternion(qOf(at2));

    return add(hips, v3(vector));
}

export const FIN = (item: number): V3 => [0, 0.99, -0.12 - 0.21 * item];

export function realOf(tau: (time: number) => number, time: number)
{
    let first  = 0;
    let second = 12;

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

export const squash        = (second: number, factor = 0.16) => (second < SQUASH_SECOND_THRESHOLD ? 1 - factor * Math.sin((second / 0.14) * PI) : 1);
export const hop           = (second: number, height = 0.07) => (second < HOP_SECOND_THRESHOLD ? height * Math.sin((second / 0.24) * PI) : 0);
export const wrap          = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
export const AIRBACK: Pose = { ...LIE, pitch: -1.45, l0x: 1.35, l0k: 0.5, l1x: 0.95, l1k: 0.9, a0x: 2.7, a0z: 1.2, a1x: 2.3, a1z: 1.0, head: 0.35 };
export const SWUNG: Pose   = { ...TIPPED, pitch: 0, bend: 0.35, l0x: -0.25, l0k: 0.55, l1x: 0.1, l1k: 0.8, l0z: 0.3, l1z: 0.3, a0x: 1.6, a0z: 1.1, a0e: 0.4, a1x: 1.3, a1z: 1.3, a1e: 0.5, head: 0.15 };
export const STAR: Pose    = { ...DOWN_FRONT, bend: 0.05, l0x: -0.15, l0z: 0.7, l0k: 0.25, l1x: -0.05, l1z: 0.7, l1k: 0.2, a0x: 1.5, a0z: 1.4, a1x: 1.5, a1z: 1.4, head: 0.25 };
export const HEAVE: Pose   = pose({ a0x: 2.95, a0z: 0.25, a0e: 0.05, a1x: 2.95, a1z: 0.25, a1e: 0.05, bend: -0.12, head: 0.5, l0z: 0.35, l1z: 0.35, up: 0.04 });
export const POINT: Pose   = pose({ a1x: 2.85, a1z: 0.15, a1e: 0.05, a0x: 0.4, a0z: 0.35, bend: -0.08, head: 0.45, l0z: 0.4, l1z: 0.4 });
// ================= DEATH ROLL (tight: he wins at his own straw) =================
const drT   = (time: number) => warp(time, [[1.12, 0.42], [1.82, 1]]);
const DR    = { tip: 0.55, side: 0.97, roll: 0.88, down: 1.42, over: 2.1, knee: 2.42, up: 2.72, end: 2.78 };
const tipK  = (progress: number) => 0.3 * progress + 0.7 * progress * progress;
const rollK = (progress: number) => 0.4 * progress + 0.6 * progress * progress;

function deathRoll(context: Ctx): Frame
{
    const time   = drT(context.t);
    const lSide2 = context.lSide;
    const group  = context.D * HUG;
    const ring   = context.ring;
    const top    = ring.top;
    const width  = context.w;
    const left   = context.l;
    const zk     = (time2: number) => 1 - ease(seg(time2, 0, 0.4));

    const compute = (time2: number): At =>
    {
        const factor = ease(seg(time2, 0.22, DR.tip));
        const second = ease(seg(time2, 0, 0.22));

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

        const S1      = compute(DR.tip);
        const C1      = compute2(DR.tip);
        const hS      = hipsAt(S1, ring);
        const hC      = hipsAt(C1, ring);
        const v32: V3 = [0, top + 0.25, -0.2];
        applyTipped();

        function applyTipped()
        {
            const tipAt         = (time2: number) => -PI / 2 * tipK(seg(time2, DR.tip, DR.side));
            const Q1            = (time2: number) => qAx({ x: 1, y: 0, z: 0, first: tipAt(time2) });
            const tipped        = (v33: V3, time2: number) => add(v32, rot(Q1(time2), sub(v33, v32)));
            const ub            = seg(time, DR.roll, DR.down);
            const beta          = -lSide2 * PI / 2 * rollK(ub);
            const drift: V3     = [lSide2 * 0.35 * ease(ub), -0.08 * ease(ub), 0];
            const piv           = tipped(hC, time);
            const pivDown       = tipped(hC, DR.down);
            const driftDown: V3 = [lSide2 * 0.35, -0.08, 0];
            // (the shark's roll goes on past the slam, as fast, then slows: over him and down on the far side)
            const wDown  = (PI / 2) * 1.6 / (DR.down - DR.roll);
            const more   = PI / 2;
            const dMore  = (2 * more) / wDown;
            const sBeta  = time < DR.down ? beta : -lSide2 * (PI / 2 + more * (1 - (1 - seg(time, DR.down, DR.down + dMore)) ** 2));
            const sPiv   = time < DR.down ? piv : pivDown;
            const sDrift = time < DR.down ? drift : driftDown;
            const qS     = qAx({ x: 0, y: 0, z: 1, first: sBeta }).multiply(Q1(time)).multiply(qOf(S1));
            const sHips  = add(add(sPiv, rot(qAx({ x: 0, y: 0, z: 1, first: sBeta }), sub(tipped(hS, time), sPiv))), sDrift);
            const qC     = qAx({ x: 0, y: 0, z: 1, first: time < DR.down ? beta : -lSide2 * PI / 2 }).multiply(Q1(time)).multiply(qOf(C1));
            applyCDown();

            function applyCDown()
            {
                const cHips = add(time < DR.down ? piv : pivDown, time < DR.down ? drift : driftDown);
                // (as they go: his legs kick up and over, the champion's legs close up)
                const kick     = ease(seg(time, DR.tip, DR.side + 0.2));
                const sP: Pose = { ...S1.p, l0x: lerp(S1.p.l0x, 1.0, kick), l1x: lerp(S1.p.l1x, 0.8, kick), l0z: lerp(S1.p.l0z, 0.2, kick), l1z: lerp(S1.p.l1z, 0.2, kick), twist: lerp(-0.3, 0.15, kick) };
                const cP: Pose = { ...C1.p, l0z: lerp(C1.p.l0z, 0.2, kick), l1z: lerp(C1.p.l1z, 0.2, kick), l1x: lerp(C1.p.l1x, 0.3, kick), l1k: lerp(C1.p.l1k, 0.6, kick) };

                // the champion: slammed onto his back, his hands torn off the belt, flat out; then he settles as he lies
                const cDown  = qAx({ x: 0, y: 0, z: 1, first: -lSide2 * PI / 2 }).multiply(qAx({ x: 1, y: 0, z: 0, first: -PI / 2 })).multiply(qOf(C1));
                const head   = rot(cDown, [0, 1, 0]);
                const yawEnd = Math.atan2(-head[0], -head[2]);
                const Lend   = at({ who: left, x: 0, pose: LIE, partial: { yaw: yawEnd } });

                if (time < DR.down)
                {
                    frame2.L = turned({ ...C1, p: cP }, qC, cHips);
                    frame2.lHips = cHips;
                }
                else
                {
                    const second   = time - DR.down;
                    const factor   = ease(seg(time, DR.down + 0.08, DR.end));
                    const limbs    = ease(seg(second, 0, 0.18));
                    const rotation = cDown.clone().slerp(qOf(Lend), factor);
                    const hips     = add(cHips, [0, -0.1 * factor + (squash(second) - 1) * 0.6, 0]);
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
                            const hips    = add(lerpV(hO, hipsAt(Sk, ring), factor2), [0, 0.2 * Math.sin(PI * factor2), 0]);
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
        const first  = drT(t0);
        const second = drT(t1);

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
    const lSide2        = context.lSide;
    const distance      = context.D;
    const ring          = context.ring;
    const width         = context.w;
    const left          = context.l;
    const zk            = 1 - ease(seg(time, 0, 0.4));
    const xs0           = context.W0.x;
    const xc0           = context.L0.x;
    const xb            = xs0 - lSide2 * 0.7;
    const xc1           = xc0 - lSide2 * 0.18;
    const xi            = xc1 - lSide2 * 0.86 * distance;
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
                const shove  = Math.sin(PI * seg(time, 0, 0.3));
                const point  = steps(mixPose(GRIP, STANDOFF, factor), -seg(time, RU.back0, RU.back1) * 2 * PI, 0.16);
                frame2.W = at({ who: width, x: lerp(xs0, xb, factor), pose: { ...point, a0x: point.a0x + 0.5 * shove, a1x: point.a1x + 0.5 * shove, a0e: point.a0e * (1 - shove), a1e: point.a1e * (1 - shove) }, partial: { z: context.W0.z * zk } });
            }
            else if (time < RU.low1)
            {
                const factor2 = ease(seg(time, RU.back1, RU.low1));
                const scrape  = Math.max(0, Math.sin(seg(time, 0.6, 0.78) * PI * 2)) * 0.25;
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
            const land  = at({ who: left, x: lSide2 * 4.95, pose: LIE, partial: { yaw: face(left) } });
            const p0    = hipsAt(Chit, ring);
            const p1    = hipsAt(land, ring);
            const scale = time - RU.hit;

            if (scale < RU.fly)
            {
                const factor3 = scale / RU.fly;
                const hips    = fly({ p0, p1, time: RU.fly, tau: scale });
                frame2.L = { ...Chit, x: hips[0], p: mixPose(Chit.p, AIRBACK, ease(clamp01(factor3 * 1.25))) };
                frame2.lHips = hips;
            }
            else
            {
                const second = scale - RU.fly;
                const hips   = add(p1, [0, hop(second), 0]);
                frame2.L = { ...land, p: { ...mixPose(AIRBACK, LIE, ease(seg(second, 0, 0.2))), sq: squash(second) } };
                frame2.lHips = hips;
            }

            // and the shark's run carries him on to the straw: he teeters there, and grins
            const factor4 = easeOut(seg(scale, 0, 0.45));
            const x       = xi + lSide2 * 0.5 * factor4;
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
        const first  = ruT(t0);
        const second = ruT(t1);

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
export const FG      = { reach0: 0.42, reach1: 0.78, set1: 0.98, rel: 1.85, fly: 0.53, end: 2.85 };
export const FG_TURN = 2.1;
export const swingK  = (progress: number) => 0.3 * progress + 0.7 * progress * progress;
export const fgT     = (time: number) => warp(time, [[FG.rel, 0.5], [FG.rel + FG.fly / 0.5, 1]]);
