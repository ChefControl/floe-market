import {
    at, clamp01, lerpV, crossed, DOWN_FRONT, ease, easeIn, easeOut, face, type FinishMove, fly, flyV, hipsAt, lerp, seg, type Ctx,
    type Frame, type V3, warp, yawTo, type At,
} from '../finishRig';
import { BRACE, DRIVE, FIST, GRIP, LIE, LIFT, SHOVE, sideways, STAND, steps, walk } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';

const SIDE_STEP_SECOND_THRESHOLD      = 0.14;
const SIDE_STEP_SECOND_THRESHOLD_2    = 0.22;
const BEATS_SCALE_VALUE               = 1.12;
const CRAB_SHUFFLE_SECOND_THRESHOLD   = 0.14;
const CRAB_SHUFFLE_SECOND_THRESHOLD_2 = 0.22;
const BEATS_STEP_COUNT                = 4;
const SHELL_FLIP_SECOND_THRESHOLD     = 0.12;
const SHELL_FLIP_SECOND_THRESHOLD_2   = 0.2;
const BEATS_SCALE_VALUE_2             = 0.7;
const LIFT_OUT_SECOND_THRESHOLD       = 0.12;
const LIFT_OUT_SECOND_THRESHOLD_2     = 0.2;
const BEATS_STEP_COUNT_2              = 3;
const EPIC_FRAME_SECOND_THRESHOLD     = 0.12;
const EPIC_FRAME_SECOND_THRESHOLD_2   = 0.22;
const BEATS_STEP_COUNT_3              = 6;

const CLOSE = 0.85;

const CRAB_LOW = pose({ l0x: 0.35, l0z: 0.72, l0k: 0.85, l1x: 0.35, l1z: 0.72, l1k: 0.85, bend: 0.38, head: -0.1, a0x: 1.0, a0z: 0.2, a0e: 1.0, a1x: 1.0, a1z: 0.2, a1e: 1.0 });

const scuttle = (ph: number, low = 0.8) =>
{
    const point = sideways(ph);

    return { ...point, l0k: point.l0k + 0.5 * low, l1k: point.l1k + 0.5 * low, l0x: point.l0x + 0.2 * low, l1x: point.l1x + 0.2 * low, bend: point.bend + 0.15 * low };
};

const clawsUp = (time: number): Pose => pose({
    l0z:  0.45, l1z:  0.45, l0x:  0.15, l1x:  0.15, l0k:  0.25, l1k:  0.25, bend: -0.05, head: 0.15,
    a0x:  2.5 + 0.12 * Math.sin(time * 9), a0z:  0.55, a0e:  0.7 + 0.6 * Math.max(0, Math.sin(time * 11)),
    a1x:  2.35 + 0.12 * Math.sin(time * 9 + 2), a1z:  0.6, a1e:  0.7 + 0.6 * Math.max(0, Math.sin(time * 11 + 2.2)),
});

const onShell = (time: number, factor = 1): Pose => pose({
    seat:  1, pitch: -1.4, up:    0.1, bend:  0.1, head:  0.45,
    l0x:   1.55 + 0.35 * factor * Math.sin(time * 13), l0z:   0.6 + 0.2 * factor * Math.sin(time * 9), l0k:   1.0 + 0.5 * factor * Math.max(0, Math.sin(time * 13 + 1)),
    l1x:   1.55 + 0.35 * factor * Math.sin(time * 13 + 3), l1z:   0.6 + 0.2 * factor * Math.sin(time * 9 + 2), l1k:   1.0 + 0.5 * factor * Math.max(0, Math.sin(time * 13 + 4)),
    a0x:   2.4 + 0.45 * factor * Math.sin(time * 10), a0z:   0.7, a0e:   0.6 + 0.7 * Math.max(0, Math.sin(time * 15)),
    a1x:   2.3 + 0.45 * factor * Math.sin(time * 10 + 2.5), a1z:   0.75, a1e:   0.6 + 0.7 * Math.max(0, Math.sin(time * 15 + 2)),
});

const stumble = (ph: number, factor: number, time: number): Pose => ({
    ...walk(ph, 0.55), pitch: 0.45 * factor, bend:  0.45 + 0.15 * factor, head:  -0.05,
    a0x:   1.7 + 0.5 * Math.sin(time * 17), a0z:   0.5, a0e:   0.3, a1x:   1.7 + 0.5 * Math.sin(time * 17 + 2.5), a1z:   0.5, a1e:   0.3,
});

function turn({ v3, yaw, pitch = 0, roll = 0 }: { v3: V3; yaw: number; pitch?: number; roll?: number }): V3
{
    // (rikishi.ts: the body's rotation is Rx(pitch)·Rz(roll), under the root's Ry(yaw))
    let [x, y, z] = v3;
    [x, y] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll)];
    [y, z] = [y * Math.cos(pitch) - z * Math.sin(pitch), y * Math.sin(pitch) + z * Math.cos(pitch)];
    [x, z] = [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];

    return [x, y, z];
}

const add = (v3: V3, second: V3): V3 => [v3[0] + second[0], v3[1] + second[1], v3[2] + second[2]];
const sub = (v3: V3, second: V3): V3 => [v3[0] - second[0], v3[1] - second[1], v3[2] - second[2]];
const mul = (v3: V3, factor: number): V3 => [v3[0] * factor, v3[1] * factor, v3[2] * factor];

function hermite({ p0, v0, p1, v1, time, progress }: { p0: V3; v0: V3; p1: V3; v1: V3; time: number; progress: number }): V3
{
    const scale = clamp01(progress / time);
    const  s2   = scale * scale;
    const  s3   = s2 * scale;
    const h00   = 2 * s3 - 3 * s2 + 1;
    const  h10  = s3 - 2 * s2 + scale;
    const  h01  = -2 * s3 + 3 * s2;
    const  h11  = s3 - s2;

    return [0, 1, 2].map(i => h00 * p0[i] + h10 * time * v0[i] + h01 * p1[i] + h11 * time * v1[i]) as V3;
}

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

const beltBack = (girth: number) => (0.34 * girth + 0.03) * 0.92;

const SS_EDGE  = 1.4;
const  SS_FLY  = 0.55;
const  SS_LAND = SS_EDGE + SS_FLY;
const ssTau    = (time: number) => warp(time, [[SS_EDGE, 0.5], [SS_EDGE + SS_FLY / 0.5, 1]]);
// When he lets go and steps aside; how far aside he goes (north, behind the champion's path from the camera).
const SS_GO     = 0.55;
const  SS_ASIDE = -1.0;

const SS_V0 = 1.6;

const SS_NIP      = 1.1;
const  SS_NIP_LEN = 0.18;

const FACE_DOWN = DOWN_FRONT;

const SS_SKID = 0.3;

function sideStep(context: Ctx): Frame
{
    const time   = ssTau(context.t);
    const  scale = -context.lSide;
    const  zk    = 1 - ease(seg(context.t, 0, 0.5));
    // the crab (W) at his own straw (west of the champion when s is -1); the champion (L) driving him there
    const at2           = at({ who: context.w, x: context.W0.x, pose: CRAB_LOW, partial: { z: context.W0.z * zk } });
    const  at3          = at({ who: context.l, x: context.L0.x, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: 1, hold: 1 };
    const close         = context.D * CLOSE;
    const  take         = ease(seg(context.t, 0, 0.15));
    // the crab's heels give an inch to the straw, then hold
    applyApplyAt34();

function applyApplyAt34()
{
const heel = scale * (context.ring.r - 0.2);
    const wx   = lerp(context.W0.x, heel, ease(seg(time, 0, SS_GO)));
    at2.x = wx;
    at2.p = mixPose(GRIP, { ...CRAB_LOW, l0k: 0.85 + 0.05 * Math.sin(time * 23), l1k: 0.85 + 0.05 * Math.cos(time * 23) }, ease(seg(time, 0, 0.25)));
    // the champion driving, and gathering himself for the last shove
    const xA     = wx - scale * close;
    const gather = Math.sin(Math.PI * seg(time, 0.32, SS_GO)) * (time < SS_GO ? 1 : 0);
    // the run: from the last shove to the mound's edge, faster and faster, tipping on
    const edge = scale * (context.ring.half - 0.08);
    const  dE  = Math.abs(edge - xA);
    const  RUN = SS_EDGE - SS_GO;
    const  acc = (2 * (dE - SS_V0 * RUN)) / (RUN * RUN);

    applyAt34();

function applyAt34()
{
if (time < SS_GO)
    {
        at3.x = xA;
        at3.p = { ...steps(DRIVE, time * 16, 0.1), l0k: DRIVE.l0k + 0.4 * gather, l1k: DRIVE.l1k + 0.25 * gather, bend: DRIVE.bend + 0.1 * gather };
    }
    else if (time < SS_EDGE)
    {
        const progress  = time - SS_GO;
        const  distance = SS_V0 * progress + 0.5 * acc * progress * progress;
        const  factor   = progress / RUN;
        at3.x = xA + scale * distance;
        at3.p = stumble(distance * 4.2, ease(factor), time);
        frame2.hold = 1 - ease(seg(time, SS_GO, SS_GO + 0.08));
    }
    else
    {
    // off the edge: face first through the air, arms out in front, and down on the clay with a skid
        const applyFrom = () =>
{
const from: At = { ...at3, x: edge, p: stumble(dE * 4.2, 1, SS_EDGE) };
        const to: At   = { ...at3, x: scale * (context.ring.half + 1.45), p: { ...FACE_DOWN, a0x: 2.6, a1x: 2.6, a0z: 0.5, a1z: 0.5 } };
        const p0       = hipsAt(from, context.ring);
        const  p1      = hipsAt(to, context.ring);
        frame2.hold = 0;

        if (time < SS_LAND)
        {
            const progress2 = time - SS_EDGE;
            const  factor2  = progress2 / SS_FLY;
            at3.x = lerp(from.x, to.x, factor2);
            at3.p = { ...mixPose(from.p, to.p, ease(factor2)), l0x: lerp(from.p.l0x, -0.2, factor2), l1x: lerp(from.p.l1x, 0.1, factor2) };
            frame2.lHips = fly({ p0, p1, time: SS_FLY, tau: progress2 });
        }
        else
        {
            // down on his belly with a bounce, skidding on
            const second = time - SS_LAND;
            at3.x = to.x + scale * 0.12 * easeOut(seg(second, 0, SS_SKID));
            at3.p = second < SIDE_STEP_SECOND_THRESHOLD ? { ...to.p, sq: 1 - 0.15 * Math.sin((second / 0.14) * Math.PI) } : mixPose(to.p, FACE_DOWN, ease(seg(second, 0.14, SS_SKID)));
            at3.air = second < SIDE_STEP_SECOND_THRESHOLD_2 ? 0.06 * Math.sin((second / 0.22) * Math.PI) : 0;
        }
};
applyFrom();
    }

    // the crab: lets go and scuttles aside, two quick steps; turns to watch him go by, nips him; then claws up
    frame2.grip = take * (1 - ease(seg(time, SS_GO - 0.04, SS_GO + 0.04)));
    frame2.hold = (frame2.hold as number) * take;

    if (time >= SS_GO - 0.04)
    {
        const applyAt22 = () =>
{
const factor3 = seg(time, SS_GO - 0.02, SS_GO + 0.3);
        at2.z = context.W0.z * zk + SS_ASIDE * ease(factor3);

        if (factor3 < 1)
        {
            at2.p = mixPose(at2.p, scuttle(factor3 * Math.PI * 2, 0.8), Math.min(1, factor3 * 6));
        }
        else
        {
            at2.p = mixPose(scuttle(0, 0.8), CRAB_LOW, ease(seg(time, SS_GO + 0.3, SS_GO + 0.4)));
        }

        // (turning to his right, to the champion's path)
        at2.yaw = face(context.w) + (scale < 0 ? -1 : 1) * 0.55 * ease(seg(time, SS_GO + 0.2, SS_NIP));
        // the nip: the big claw (his right) on the champion's backside
        const nip = Math.sin(Math.PI * seg(time, SS_NIP - SS_NIP_LEN / 2, SS_NIP + SS_NIP_LEN / 2));

        if (nip > 0)
        {
            // (the back of his belt on the crab's side, and the big claw's pincers closing on it: the hand short of it)
            const hips       = hipsAt(at3, context.ring);
            const  back      = add(hips, [-scale * beltBack(context.L.girth) * 0.7, -0.02, -0.36]);
            const sh         = add(hipsAt(at2, context.ring), turn({ v3: [-0.57, 0.5, 0], yaw: at2.yaw }));
            const to         = sub(back, sh);
            const  distance2 = Math.hypot(...to);
            const  hand      = add(sh, mul(to, Math.max(0.3, distance2 - 0.3) / distance2));
            at2.p = { ...at2.p, side: -0.3 * nip, a1e: 1.5 };
            frame2.reach = [['W', 1, hand, Math.min(1, nip * 1.6)]];
        }

        if (time > SS_NIP + 0.15)
        {
            // he watches him go, then his win: claws up and snapping
            const k2 = ease(seg(time, SS_LAND - 0.1, SS_LAND + 0.25));
            at2.yaw = lerp(at2.yaw, yawTo(at2, at3), ease(seg(time, SS_NIP + 0.15, SS_LAND)));
            at2.p = mixPose(CRAB_LOW, clawsUp(time), k2);
        }
};
applyAt22();
    }
}
}

    return frame2;
}

export const tight: FinishMove = {
    lands: SS_EDGE + SS_FLY / 0.5 + 0.01, done: 3.05, front: true, frame: sideStep,
    beats({ context, fx, t0, t1 })
    {
        const first   = ssTau(t0);
        const  second = ssTau(t1);

        // his heels scraping at the straw; then gone, two quick scuttles, and the champion's feet running on
        for (const scale of [0.12, 0.3, 0.45])
        {
            if (crossed(first, second, scale))
            {
                fx.dust(fx.at('W', 'foot0'), 3, 0.6);
                fx.kick('W', 0.8);
            }
        }

        applyCrossed2();

function applyCrossed2()
{
if (crossed(first, second, SS_GO))
        {
            fx.react('upset');
            fx.kick('L', 2);
        }

        for (const scale2 of [SS_GO + 0.1, SS_GO + 0.25])
        {
            if (crossed(first, second, scale2))
            {
                fx.dust(fx.at('W', scale2 < SS_GO + 0.2 ? 'foot0' : 'foot1'), 4, 0.7);
            }
        }

        if (crossed(first, second, SS_NIP))
        {
            fx.word('SNIP!', fx.at('W', 'hand1'), { size: 1.1 });
            fx.kick('L', 3);
        }

        for (const scale3 of [0.95, 1.12, 1.27])
        {
            if (crossed(first, second, scale3))
            {
                fx.dust(fx.at('L', scale3 === BEATS_SCALE_VALUE ? 'foot1' : 'foot0'), 4, 0.8);
            }
        }
}

        if (crossed(first, second, SS_EDGE))
        {
            fx.react('edge');
            fx.hit(0, 0, 1.1);
        }

        // claws up
        if (crossed(first, second, SS_LAND + 0.3))
        {
            fx.word('SNIP!', fx.at('W', 'hand0'));
        }

        if (crossed(first, second, SS_LAND + 0.5))
        {
            fx.word('CLACK!', fx.at('W', 'hand1'));
        }

        void context;
    },
};

const CS_SINK   = 0.2;
const  CS_CLEAN = 0.42;
const  CS_DIP   = 0.72;
const  CS_PRESS = 0.82;
const  CS_UP    = 1.05;
const  CS_GO    = 1.12;
const  CS_WIND  = 1.82;
const  CS_HEAVE = 2.0;
const  CS_LET   = 2.18;

const CS_FLY   = 0.62;
const  CS_LAND = CS_LET + CS_FLY;
const csTau    = (time: number) => warp(time, [[CS_LET, 0.5], [CS_LET + 0.24 / 0.5, 1]]);

const CS_ALONG = 0.85;
const  CS_IN   = 0.25;

const hoisted = (time: number): Pose => pose({
    pitch: -1.45, bend:  0.2, head:  0.4,
    l0x:   0.8 + 0.45 * Math.sin(time * 13), l0z:   0.25, l0k:   0.4 + 0.7 * Math.max(0, Math.sin(time * 13 + 1)),
    l1x:   0.8 + 0.45 * Math.sin(time * 13 + 3), l1z:   0.25, l1k:   0.4 + 0.7 * Math.max(0, Math.sin(time * 13 + 4)),
    a0x:   2.3 + 0.5 * Math.sin(time * 11), a0z:   1.0, a0e:   0.4, a1x:   2.1 + 0.5 * Math.sin(time * 11 + 2), a1z:   1.0, a1e:   0.4,
});

const rightShoulder = (at2: At, ring: Ctx['ring']) => add(hipsAt(at2, ring), turn({ v3: [-0.57, 0.55, 0.03], yaw: at2.yaw }));

const beltBottom = (context: Ctx, hips: V3, at2: At) => add(hips, turn({ v3: [0, -0.02, -beltBack(context.L.girth)], yaw: at2.yaw, pitch: at2.p.pitch, roll: at2.p.roll }));

const PINCER = 0.36;

function bigClaw(sh: V3, to: V3): V3
{
    const v3        = sub(to, sh);
    const  distance = Math.hypot(...v3);

    return add(sh, mul(v3, Math.min(0.43, Math.max(0.2, distance - PINCER)) / distance));
}

const armUp = (at2: At, out: number, fwd: number): V3 => turn({ v3: [-Math.sin(out), Math.cos(out) * Math.cos(fwd), Math.cos(out) * Math.sin(fwd)], yaw: at2.yaw });

function crabShuffle(context: Ctx): Frame
{
    const time  = csTau(context.t);
    const  dir  = context.lSide;
    const  zk   = 1 - ease(seg(context.t, 0, 0.5));
    const  take = ease(seg(context.t, 0, 0.15));
    // the champion (L) at his straw; the crab (W) driving him there, then under him
    const at2           = at({ who: context.l, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const  at3          = at({ who: context.w, x: context.L0.x - dir * context.D * CLOSE, pose: CRAB_LOW, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at3, L: at2, grip: take, hold: take * 0.8 };
    const x0            = at3.x;
    // the crab's legs: in, down, up; then the scuttle
    const sink  = ease(seg(time, CS_SINK, CS_CLEAN)) * (1 - ease(seg(time, CS_CLEAN, CS_CLEAN + 0.2)));
    const dip   = Math.sin(Math.PI * seg(time, CS_DIP, CS_PRESS + 0.06));
    const stand = { ...CRAB_LOW, l0k: 0.45, l1k: 0.45, l0x: 0.2, l1x: 0.2, bend: 0.12, head: -0.1, side: 0.18 };
    at3.p = mixPose(GRIP, CRAB_LOW, ease(seg(time, 0, 0.2)));
    at3.p = mixPose(at3.p, stand, ease(seg(time, CS_CLEAN + 0.05, CS_UP)));
    at3.p = { ...at3.p, l0k: at3.p.l0k + 0.6 * sink + 0.35 * dip, l1k: at3.p.l1k + 0.6 * sink + 0.35 * dip, l0x: at3.p.l0x + 0.25 * sink + 0.15 * dip, l1x: at3.p.l1x + 0.25 * sink + 0.15 * dip };
    // (the scuttle along the straw, towards us, a little in towards it)
    const go  = seg(time, CS_GO, CS_WIND);
    const  gk = ease(go);
    at3.z += CS_ALONG * gk;
    at3.x = x0 + dir * CS_IN * gk;

    return finishAt3();

function finishAt3()
{
if (go > 0 && go < 1)
    {
        const sc = scuttle(go * Math.PI * 4, 0.5);
        at3.p = { ...at3.p, ...pick(sc, LEGS), up: sc.up };
    }

    // the wind-up (down, leaning back, the claw cocked back) and the heave (up and forward, a lunge)
    const wind  = ease(seg(time, CS_WIND, CS_HEAVE)) * (1 - ease(seg(time, CS_HEAVE, CS_HEAVE + 0.12)));
    const heave = ease(seg(time, CS_HEAVE, CS_LET));
    at3.p = { ...at3.p, l0k: at3.p.l0k + 0.5 * wind, l1k: at3.p.l1k + 0.5 * wind, l0x: at3.p.l0x + 0.25 * wind, l1x: at3.p.l1x + 0.25 * wind };
    at3.x += dir * 0.3 * heave;

    applyAt33();

function applyAt33()
{
if (heave > 0)
    {
        at3.p = { ...at3.p, l1x: at3.p.l1x + 0.45 * heave, l1k: at3.p.l1k + 0.35 * heave, l0x: at3.p.l0x - 0.2 * heave };
    }

    // the champion: braced, then hoisted to the crab's chest by the belt, then up onto the big claw
    const H0      = hipsAt(at2, context.ring);
    const  crab   = hipsAt(at3, context.ring);
    const  chest  = add(crab, [dir * 0.62, 0.62, 0]);
    const kick    = hoisted(time);
    const  flight = time >= CS_LET;

    applyLifted();

function applyLifted()
{
const lifted = ({ W2, out, fwd, point }: { W2: At; out: number; fwd: number; point: Pose }): V3 =>
    {
    // (his hips: the back of his belt the claw's length up the arm from the shoulder)
        const tip = add(rightShoulder(W2, context.ring), mul(armUp(W2, out, fwd), 0.42 + PINCER));

        return sub(tip, sub(beltBottom(context, [0, 0, 0], { ...at2, p: point }), [0, 0, 0]));
    };

    // (the arm: up and out to the side; back for the wind-up, over forward for the heave)
    const out  = 0.32;
    const  fwd = -0.35 * wind + 0.9 * heave;

    if (time < CS_CLEAN)
    {
        at2.p = { ...BRACE, pitch: -0.1 - 0.05 * Math.sin(time * 13), bend: 0.45 };
    }
    else if (time < CS_PRESS)
    {
    // the clean: up to his chest, leaning back over the claws; his feet leave the clay
        const factor    = ease(seg(time, CS_CLEAN, CS_DIP));
        const  distance = 0.06 * dip;
        at2.p = mixPose({ ...BRACE, pitch: -0.1, bend: 0.45 }, { ...kick, pitch: -0.55, l0x: 0.4, l1x: 0.2, l0k: 0.6 + 0.5 * Math.max(0, Math.sin(time * 13)), l1k: 0.9 }, factor);
        frame2.lHips = add(lerpV(H0, chest, factor), [0, -distance, 0]);
        frame2.hold = take * 0.8 * (1 - factor);
    }
    else if (!flight)
    {
    // the press: up onto the big claw over his right shoulder; then carried, and wound up, and heaved
        const factor2 = ease(seg(time, CS_PRESS, CS_UP));
        at2.p = mixPose({ ...kick, pitch: -0.55, l0x: 0.4, l1x: 0.2, l0k: 0.6, l1k: 0.9 }, kick, factor2);
        frame2.lHips = lerpV(add(chest, [0, -0.06 * dip, 0]), lifted({ W2: at3, out, fwd, point: at2.p }), factor2);
        frame2.hold = 0;

        if (time > CS_HEAVE)
        {
            // the heave: from the bottom of the wind-up over and up, as fast as he'll fly when he's let go
            const Wf   = { ...at3, x: x0 + dir * CS_IN, z: context.L0.z * zk + CS_ALONG, p: { ...at3.p } };
            const from = lifted({ W2: Wf, out, fwd: -0.35, point: at2.p });
            frame2.lHips = hermite({ p0: from, v0: [0, 0, 0], p1: csRelease(context), v1: csV0(context), time: CS_LET - CS_HEAVE, progress: time - CS_HEAVE });
        }
    }
}

    if (time >= CS_PRESS && !flight)
    {
        const on   = ease(seg(time, CS_PRESS, CS_PRESS + 0.15));
        const  off = 1 - ease(seg(time, CS_LET - 0.03, CS_LET));
        const hand = bigClaw(rightShoulder(at3, context.ring), beltBottom(context, frame2.lHips!, at2));
        frame2.grip = (1 - on) * take;
        frame2.reach = [['W', 1, hand, on * off]];
        at3.p = { ...at3.p, a1e: 1.2, a0x: 2.4 + 0.25 * Math.sin(time * 7), a0z: 0.75, a0e: 0.5 + 0.8 * Math.max(0, Math.sin(time * 12)) };
    }

    applyAt2();

function applyAt2()
{
if (flight)
    {
    // flung off the mound, on his back; down with a bounce and a slide
        const p0        = csRelease(context);
        const  land     = csLand(context);
        const  p1       = hipsAt(land, context.ring);
        const  progress = time - CS_LET;
        frame2.grip = 0;
        frame2.hold = 0;
        at3.p = mixPose({ ...at3.p, a1x: 1.9, a1z: 0.1, a1e: 0.2, a0x: 1.2, a0z: 0.5 }, clawsUp(time), ease(seg(time, CS_LAND - 0.1, CS_LAND + 0.3)));

        if (progress < CS_FLY)
        {
            const factor3 = progress / CS_FLY;
            at2.x = lerp(p0[0], land.x, factor3);
            at2.z = lerp(p0[2], land.z, factor3);
            at2.p = mixPose(kick, { ...LIE, a0x: 2.6, a1x: 2.4 }, ease(factor3));
            frame2.lHips = fly({ p0, p1, time: CS_FLY, tau: progress });
        }
        else
        {
            const second = progress - CS_FLY;
            at2.x = land.x + dir * 0.18 * easeOut(seg(second, 0, 0.3));
            at2.z = land.z;
            at2.p = second < CRAB_SHUFFLE_SECOND_THRESHOLD ? { ...LIE, a0x: 2.6, a1x: 2.4, sq: 1 - 0.16 * Math.sin((second / 0.14) * Math.PI) } : mixPose({ ...LIE, a0x: 2.6, a1x: 2.4 }, LIE, ease(seg(second, 0.14, 0.5)));
            at2.air = second < CRAB_SHUFFLE_SECOND_THRESHOLD_2 ? 0.07 * Math.sin((second / 0.22) * Math.PI) : 0;
        }
    }
}
}

    return frame2;
}
}

const csLand = (context: Ctx): At => ({ x: context.lSide * (context.ring.half + 1.65), z: CS_ALONG + 0.3, yaw: face(context.l), p: LIE, air: 0 });

function csRelease(context: Ctx): V3
{
    const at2: At = { ...at({ who: context.w, x: context.L0.x - context.lSide * context.D * CLOSE + context.lSide * (CS_IN + 0.3), pose: STAND, partial: { z: CS_ALONG } }), p: { ...STAND, l0k: 0.45, l1k: 0.45 } };
    const tip     = add(rightShoulder(at2, context.ring), mul(armUp(at2, 0.32, 0.9), 0.42 + PINCER));

    return sub(tip, beltBottom(context, [0, 0, 0], { ...at2, yaw: face(context.l), p: hoisted(CS_LET) }));
}

const csV0 = (context: Ctx) => flyV({ p0: csRelease(context), p1: hipsAt(csLand(context), context.ring), time: CS_FLY, tau: 0 });

const LEGS = ['l0x', 'l0z', 'l0k', 'l1x', 'l1z', 'l1k'] as const;
const pick = (point: Pose, keys: readonly (keyof Pose)[]) => Object.fromEntries(keys.map(key => [key, point[key]])) as Partial<Pose>;

export const heavy: FinishMove = {
    lands: CS_LET + 0.24 / 0.5 + (CS_FLY - 0.24) + 0.01, done: 3.75, frame: crabShuffle,
    beats({ context, fx, t0, t1 })
    {
        const first   = csTau(t0);
        const  second = csTau(t1);

        if (crossed(first, second, CS_CLEAN + 0.05))
        {
            fx.kick('W', 2);
            fx.kick('L', 2.5);
            fx.react('charge');
        }

        if (crossed(first, second, CS_UP))
        {
            fx.hit(0.15, 0, 1.1);
            fx.word('SNIP!', fx.at('W', 'hand1'), { size: 1.1 });
        }

        // the scuttle: a step each beat, dust off his feet
        applyCrossed();

function applyCrossed()
{
for (let index = 0; index < BEATS_STEP_COUNT; index++)
        {
            if (crossed(first, second, CS_GO + ((index + 0.5) / 4) * (CS_WIND - CS_GO)))
            {
                fx.dust(fx.at('W', index % 2 ? 'foot1' : 'foot0'), 4, 0.7);
                fx.kick('W', 1);
            }
        }

        if (crossed(first, second, CS_GO + 0.35))
        {
            fx.word('CLACK!', fx.at('W', 'hand0'));
        }

        if (crossed(first, second, CS_LET))
        {
            fx.react('upset');
            fx.hit(0.2, 0, 1.15);
            fx.kick('W', 2);
        }

        if (crossed(first, second, CS_LAND + 0.35))
        {
            fx.word('SNIP!', fx.at('W', 'hand1'));
        }
}

        void context;
    },
};

const SF_DROP   = 0.42;
const  SF_UNDER = 0.7;
const  SF_LET   = 0.98;
const  SF_FLY   = 0.42;
const  SF_LAND  = SF_LET + SF_FLY;
const sfTau     = (time: number) => warp(time, [[SF_LET, 0.5], [SF_LET + SF_FLY / 0.5, 1]]);

const SHELL_AT: V3 = [0, 0.543, -0.157];
const  SHELL_R     = 0.31;

const SHELL_P = -1.2;

// His hips, rocking on his shell (its middle C when he's at pitch P0, roll R0) at pitch P and roll R.
function onShellHips({ v3, yaw, position, right, P0, R0 }: { v3: V3; yaw: number; position: number; right: number; P0: number; R0: number }): V3
{
    const ap    = turn({ v3: [1, 0, 0], yaw });
    const  ar   = turn({ v3: [0, 0, 1], yaw, pitch: position, roll: 0 });
    const cross = (first: V3): V3 => [-first[2], 0, first[0]]; // a × up
    const Cn    = add(v3, add(mul(cross(ap), SHELL_R * (position - P0)), mul(cross(ar), SHELL_R * (right - R0))));

    return sub(Cn, turn({ v3: SHELL_AT, yaw, pitch: position, roll: right }));
}

const UNDER = pose({ l0x: 1.15, l0z: 0.65, l0k: 1.85, l1x: 1.05, l1z: 0.6, l1k: 1.75, bend: 0.75, head: -0.45, a0x: 1.0, a1x: 1.0, a0e: 1.0, a1e: 1.0 });

const HEAVE_UP = pose({ l0x: 0.3, l0z: 0.35, l0k: 0.35, l1x: -0.35, l1z: 0.3, l1k: 0.15, bend: 0.1, head: 0.25, a0x: 2.5, a1x: 2.5, a0z: 0.1, a1z: 0.1, a0e: 0.3, a1e: 0.3 });

function shellFlip(context: Ctx): Frame
{
    const time  = sfTau(context.t);
    const  dir  = context.lSide;
    const  zk   = 1 - ease(seg(context.t, 0, 0.5));
    const  take = ease(seg(context.t, 0, 0.15));
    // the champion (W) at his straw, heels on it; the crab (L) driving him there
    const heel          = -dir * (context.ring.r - 0.2);
    const at2           = at({ who: context.w, x: lerp(context.W0.x, heel, ease(seg(time, 0, SF_DROP))), pose: BRACE, partial: { z: context.W0.z * zk } });
    const at3           = at({ who: context.l, x: 0, pose: CRAB_LOW, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: take, hold: ease(seg(context.t, 0.05, 0.3)) };
    const drop          = ease(seg(time, SF_DROP, SF_UNDER));
    const  rise         = ease(seg(time, SF_UNDER, SF_LET));
    // the crab: drives; then, with nothing to push, lurches over him as he drops
    at3.x = at2.x + dir * context.D * CLOSE - dir * 0.12 * drop;
    at3.p = mixPose(GRIP, { ...CRAB_LOW, bend: 0.5, l0x: 0.55, l1x: 0.1, l1z: 0.5 }, ease(seg(time, 0, 0.25)));
    at3.p = { ...at3.p, l0k: at3.p.l0k + 0.06 * Math.sin(time * 19), pitch: 0.18 * drop };
    at2.p = mixPose(GRIP, { ...BRACE, pitch: -0.04 - 0.04 * Math.sin(time * 13), bend: 0.6, head: -0.3 }, ease(seg(time, 0, 0.25)));

    if (time >= SF_DROP)
    {
        at2.p = mixPose(at2.p, UNDER, drop);
    }

    applyLand();

function applyLand()
{
if (time >= SF_UNDER)
    {
        at2.p = mixPose(UNDER, HEAVE_UP, rise);
    }

    at2.x += dir * 0.2 * rise;

    const L1: At   = { ...at3, x: heel + dir * context.D * CLOSE - dir * 0.12 };
    const p1       = hipsAt(L1, context.ring);
    const top: V3  = add(p1, [dir * 0.3, 0.42, 0]);
    const land: At = { ...L1, x: L1.x + dir * 0.95, p: { ...onShell(0, 0), pitch: SHELL_P }, air: 0 };
    const C0: V3   = [land.x + dir * 0.56, context.ring.ground(land.x, land.z) + SHELL_R, land.z];
    const pl       = onShellHips({ v3: C0, yaw: land.yaw, position: SHELL_P, right: 0, P0: SHELL_P, R0: 0 });
    const vTop     = flyV({ p0: top, p1: pl, time: SF_FLY, tau: 0 });

    if (time >= SF_UNDER && time < SF_LET)
    {
        frame2.lHips = hermite({ p0: p1, v0: [0, 0, 0], p1: top, v1: vTop, time: SF_LET - SF_UNDER, progress: time - SF_UNDER });
        at3.p = { ...mixPose(at3.p, onShell(time, 0.6), rise * 0.5), pitch: lerp(0.18, -0.55, rise) };
        frame2.hold = (frame2.hold as number) * (1 - rise);
    }

    applyFrame2();

function applyFrame2()
{
if (time >= SF_LET)
    {
        frame2.grip = 0;
        frame2.hold = 0;
        at2.p = mixPose(HEAVE_UP, { ...STAND, a0x: 0.6, a1x: 0.6, bend: 0.2 }, ease(seg(time, SF_LET + 0.1, SF_LAND + 0.4)));
        at2.x += -dir * 0.18 * ease(seg(time, SF_LET + 0.15, SF_LAND + 0.2));

        if (time < SF_LAND)
        {
            // over in the air, onto his back
            const progress = time - SF_LET;
            const  factor  = progress / SF_FLY;
            at3.x = lerp(L1.x, land.x, factor);
            at3.p = { ...onShell(time, 0.6 + 0.4 * factor), pitch: lerp(-0.55, SHELL_P, ease(factor)) };
            frame2.lHips = fly({ p0: top, p1: pl, time: SF_FLY, tau: progress });
        }
        else
        {
            // down on his shell: a bonk, a bounce, and rocking on it, his legs and claws going
            const second = time - SF_LAND;
            const  decay = Math.exp(-second * 2.2);
            at3.x = land.x;
            const position = SHELL_P + 0.2 * Math.sin(second * 9) * decay;
            const  right   = 0.2 * Math.sin(second * 6.5) * decay;
            at3.p = { ...onShell(time, 0.6 + 0.4 * decay), pitch: position, roll: right, sq: second < SHELL_FLIP_SECOND_THRESHOLD ? 1 - 0.14 * Math.sin((second / 0.12) * Math.PI) : 1 };
            frame2.lHips = add(onShellHips({ v3: C0, yaw: land.yaw, position, right, P0: SHELL_P, R0: 0 }), [0, second < SHELL_FLIP_SECOND_THRESHOLD_2 ? 0.05 * Math.sin((second / 0.2) * Math.PI) : 0, 0]);
        }
    }
}
}

    return frame2;
}

export const champTight: FinishMove = {
    lands: SF_LET + SF_FLY / 0.5 + 0.01, done: 3.1, frame: shellFlip,
    beats({ context, fx, t0, t1 })
    {
        const first   = sfTau(t0);
        const  second = sfTau(t1);

        for (const scale of [0.1, 0.25, 0.38])
        {
            if (crossed(first, second, scale))
            {
                fx.dust(fx.at('W', 'foot0'), 3, 0.6);
                fx.kick('W', 0.8);
            }
        }

        if (crossed(first, second, SF_DROP + 0.1))
        {
            fx.react('edge');
            fx.kick('L', 2);
        }

        if (crossed(first, second, SF_UNDER + 0.05))
        {
            fx.kick('W', 2.5);
            fx.hit(0, 0, 1.1);
        }

        if (crossed(first, second, SF_LET))
        {
            fx.react('upset');
            fx.word('SNIP!', fx.at('L', 'hand1'));
        }

        // (his claws snapping at the air on his back)
        for (const scale2 of [0.35, 0.7, 1.05])
        {
            if (crossed(first, second, SF_LAND + scale2))
            {
                fx.word(scale2 === BEATS_SCALE_VALUE_2 ? 'CLACK!' : 'SNIP!', fx.at('L', scale2 === BEATS_SCALE_VALUE_2 ? 'hand0' : 'hand1'));
            }
        }

        void context;
    },
};

const LO_SINK  = 0.22;
const  LO_LIFT = 0.48;
const  LO_UP   = 0.82;
const  LO_WALK = 0.86;
const  LO_SET  = 1.86;
const  LO_BUMP = 2.1;
const  LO_TIP  = 2.3;
const  LO_DOWN = 2.72;

const LO_HIGH  = 0.38;
const  LO_NEAR = 0.72;

const LO_OUT   = 2.95;
const  LO_TURN = Math.PI / 4;

const pedal = (ph: number): Partial<Pose> =>
{
    const sine    = Math.sin(ph);
    const  second = Math.sin(ph + Math.PI);

    return { l0z: 0.35 + 0.45 * Math.max(0, sine), l1z: 0.35 + 0.45 * Math.max(0, second), l0k: 0.3 + 0.4 * Math.max(0, second), l1k: 0.3 + 0.4 * Math.max(0, sine), l0x: 0.25 + 0.1 * sine, l1x: 0.25 + 0.1 * second };
};

const TSURI = { ...LIFT, bend: 0.4, pitch: -0.04, l0k: 0.75, l1k: 0.75, l0x: 0.55, l1x: 0.55 };

function loPath(context: Ctx, factor: number)
{
    const dir    = context.lSide;
    const  angle = LO_TURN * factor;
    // (round the ring's middle: the angle from his own side, turning to the south)
    const radius = lerp(Math.abs(context.L0.x), LO_OUT, factor);

    return { x: dir * radius * Math.cos(angle), z: radius * Math.sin(angle) };
}

function liftOut(context: Ctx): Frame
{
    const time  = context.t;
    const  dir  = context.lSide;
    const  zk   = 1 - ease(seg(context.t, 0, 0.5));
    const  take = ease(seg(context.t, 0, 0.15));
    // the crab (L) at his straw, the champion (W) driving him there
    const at2           = at({ who: context.l, x: context.L0.x, pose: CRAB_LOW, partial: { z: context.L0.z * zk } });
    const  at3          = at({ who: context.w, x: context.L0.x - dir * context.D * CLOSE, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at3, L: at2, grip: take, hold: take * (1 - ease(seg(time, LO_LIFT, LO_LIFT + 0.15))) };
    const sink          = Math.sin(Math.PI * seg(time, LO_SINK, LO_LIFT + 0.08));
    const lift          = ease(seg(time, LO_LIFT, LO_UP));
    const near          = context.D * lerp(CLOSE, LO_NEAR, ease(seg(time, LO_SINK, LO_UP)));
    at3.p = mixPose(GRIP, DRIVE, ease(seg(time, 0, 0.2)));
    at3.p = mixPose(at3.p, TSURI, ease(seg(time, LO_SINK, LO_LIFT)));
    at3.p = { ...at3.p, l0k: at3.p.l0k + 0.45 * sink, l1k: at3.p.l1k + 0.45 * sink, l0x: at3.p.l0x + 0.2 * sink, l1x: at3.p.l1x + 0.2 * sink };
    at2.p = { ...mixPose(GRIP, { ...CRAB_LOW, bend: 0.58, head: -0.3 }, ease(seg(time, 0, 0.25))), l0k: CRAB_LOW.l0k + 0.05 * Math.sin(time * 21) };
    const H0 = hipsAt(at2, context.ring);
    // the walk: three steps carrying him round and out, turning
    const wk        = ease(seg(time, LO_WALK, LO_SET));
    const  position = loPath(context, wk);
    applyApplyAt32();

function applyApplyAt32()
{
const yawW      = Math.atan2(dir * Math.cos(LO_TURN * wk), Math.sin(LO_TURN * wk));
    const  fw: V3   = [Math.sin(yawW), 0, Math.cos(yawW)];
    // (the crab's hips: up off the clay, and carried; set down; then the bump and over he goes)
    const setk       = ease(seg(time, LO_SET, LO_BUMP));
    const hy         = H0[1] + LO_HIGH * lift * (1 - setk);
    const crabYaw    = yawW + Math.PI;
    const lifted: V3 = [position.x, hy, position.z + context.L0.z * zk];
    at3.x = lifted[0] - fw[0] * near;
    at3.z = lifted[2] - fw[2] * near;
    at3.yaw = yawW;
    at2.yaw = crabYaw;

    applyAt32();

function applyAt32()
{
if (time >= LO_WALK && time < LO_SET)
    {
        const ph = seg(time, LO_WALK, LO_SET) * Math.PI * 3;
        at3.p = { ...steps(TSURI, ph * 2, 0.22), l0k: TSURI.l0k + 0.15, l1k: TSURI.l1k + 0.15 };
    }

    if (time >= LO_LIFT && time < LO_TIP)
    {
    // up: his feet off the clay, pedalling sideways, his claws off the belt and snapping at the champion's shoulders
        frame2.lHips = lifted;
        const ped = pedal(time * 16) as Pose;
        at2.p = { ...mixPose(at2.p, { ...at2.p, ...ped, pitch: 0.12, bend: 0.25, a0x: 1.9, a1x: 1.7, a0z: 0.5, a1z: 0.6, a0e: 0.4 + 0.9 * Math.max(0, Math.sin(time * 13)), a1e: 0.4 + 0.9 * Math.max(0, Math.sin(time * 13 + 2)) }, lift * (1 - setk)) };

        if (time >= LO_SET)
        {
            // set down outside the straw: his feet find the clay, scrabbling
            const dn = hipsAt({ ...at2, x: position.x, z: position.z, p: { ...CRAB_LOW, l0k: 0.5, l1k: 0.5 } }, context.ring);
            frame2.lHips = lerpV(lifted, dn, setk);
            at3.p = mixPose(at3.p, { ...TSURI, l0k: 1.1, l1k: 1.1, l0x: 0.7, l1x: 0.7 }, setk);
        }
    }

    if (time >= LO_BUMP)
    {
    // the bump: the champion's belly into him, hands off the belt
        const bk = ease(seg(time, LO_BUMP, LO_TIP)) * (1 - ease(seg(time, LO_TIP + 0.15, LO_TIP + 0.6)));
        at3.p = mixPose({ ...TSURI, l0k: 1.1, l1k: 1.1, l0x: 0.7, l1x: 0.7 }, { ...SHOVE, bend: 0.35, pitch: 0.12, a0x: 1.0, a1x: 1.0, a0e: 0.6, a1e: 0.6 }, bk);
        at3.p = mixPose(at3.p, STAND, ease(seg(time, LO_DOWN, LO_DOWN + 0.5)));
        const fwd = 0.2 * ease(seg(time, LO_BUMP, LO_TIP)) - 0.25 * ease(seg(time, LO_DOWN, LO_DOWN + 0.5));
        at3.x += fw[0] * fwd;
        at3.z += fw[2] * fwd;
        frame2.grip = take * (1 - ease(seg(time, LO_BUMP + 0.05, LO_TIP)));
    }
}

    // the crab: his feet down outside the straw; tottering back, legs scrabbling sideways; then over onto his shell
    const feet: At  = { ...at2, x: position.x, z: position.z, yaw: crabYaw, p: { ...CRAB_LOW, l0k: 0.5, l1k: 0.5 }, air: 0 };
    const stand     = hipsAt(feet, context.ring);
    applyFeet();

function applyFeet()
{
const  back: V3 = [fw[0], 0, fw[2]];
    const land: At  = { ...feet, x: position.x + fw[0] * 0.35, z: position.z + fw[2] * 0.35, p: { ...onShell(0, 0), pitch: SHELL_P } };
    const C0: V3    = [land.x + back[0] * 0.56, context.ring.ground(land.x, land.z) + SHELL_R, land.z + back[2] * 0.56];
    const pl        = onShellHips({ v3: C0, yaw: crabYaw, position: SHELL_P, right: 0, P0: SHELL_P, R0: 0 });

    if (time >= LO_BUMP && time < LO_DOWN)
    {
    // (tipping over about his heels, faster and faster; the last of it brought onto where his shell lands)
        const factor  = easeIn(seg(time, LO_BUMP + 0.05, LO_DOWN));
        const  pitch  = lerp(0, SHELL_P, factor);
        const off     = sub(stand, [feet.x, context.ring.ground(feet.x, feet.z), feet.z]);
        const rot     = turn({ v3: turn({ v3: off, yaw: -crabYaw }), yaw: crabYaw, pitch, roll: 0 });
        const free    = add([feet.x, context.ring.ground(feet.x, feet.z), feet.z], rot);
        const endFree = add([feet.x, context.ring.ground(feet.x, feet.z), feet.z], turn({ v3: turn({ v3: off, yaw: -crabYaw }), yaw: crabYaw, pitch: SHELL_P, roll: 0 }));
        frame2.lHips = add(free, mul(sub(pl, endFree), factor * factor));
        at2.p = { ...CRAB_LOW, ...pedal(time * 20), pitch, a0x: 2.0 + 0.4 * Math.sin(time * 17), a1x: 2.0 + 0.4 * Math.sin(time * 17 + 2), a0z: 0.8, a1z: 0.8, a0e: 0.9, a1e: 0.9 };
        at2.p = mixPose(at2.p, { ...onShell(time, 1), pitch }, factor);
    }
    else if (time >= LO_DOWN)
    {
    // on his shell: a bonk and a bounce, a rock or two, his legs still pedalling sideways
        const second = time - LO_DOWN;
        const  decay = Math.exp(-second * 3);
        const Pp     = SHELL_P + 0.14 * Math.sin(second * 10) * decay;
        at2.p = { ...onShell(time, 0.7 + 0.3 * decay), ...pedal(time * 14), l0x: 1.5, l1x: 1.5, pitch: Pp, sq: second < LIFT_OUT_SECOND_THRESHOLD ? 1 - 0.14 * Math.sin((second / 0.12) * Math.PI) : 1 };
        frame2.lHips = add(onShellHips({ v3: C0, yaw: crabYaw, position: Pp, right: 0, P0: SHELL_P, R0: 0 }), [0, second < LIFT_OUT_SECOND_THRESHOLD_2 ? 0.05 * Math.sin((second / 0.2) * Math.PI) : 0, 0]);
    }
}
}

    return frame2;
}

export const champGrand: FinishMove = {
    lands: LO_DOWN + 0.01, done: 3.45, frame: liftOut,
    beats({ context, fx, t0, t1 })
    {
        const first   = t0;
        const  second = t1;

        applyKick();

function applyKick()
{
if (crossed(first, second, LO_LIFT + 0.05))
        {
            fx.kick('W', 2.5);
            fx.kick('L', 2);
            fx.react('charge');
            fx.hit(0, 0, 1.1);
        }

        if (crossed(first, second, LO_UP))
        {
            fx.word('SNIP!', fx.at('L', 'hand1'));
        }

        for (let index = 0; index < BEATS_STEP_COUNT_2; index++)
        {
            if (crossed(first, second, LO_WALK + ((index + 0.6) / 3) * (LO_SET - LO_WALK)))
            {
                fx.dust(fx.at('W', index % 2 ? 'foot1' : 'foot0'), 4, 0.8);
                fx.kick('W', 1.2);
                fx.kick('L', 1);
            }
        }
}

        if (crossed(first, second, LO_WALK + 0.55))
        {
            fx.word('CLACK!', fx.at('L', 'hand0'));
        }

        if (crossed(first, second, LO_BUMP))
        {
            fx.dust(fx.at('L', 'foot0'), 5, 0.8);
            fx.dust(fx.at('L', 'foot1'), 5, 0.8);
        }

        if (crossed(first, second, LO_TIP))
        {
            fx.kick('L', 3);
            fx.react('edge');
        }

        if (crossed(first, second, LO_DOWN + 0.35))
        {
            fx.word('SNIP!', fx.at('L', 'hand1'));
        }

        void context;
    },
};

const EP_SPIN   = 0.82;
const  EP_FULL  = 1.55;
const  EP_BRAKE = 2.0;
const  EP_THROW = 2.3;
const  EP_LET   = 2.48;

const EP_W     = 15;
const  EP_NEAR = 0.74;
// Gravity for the epic (heavier than ours, so it all happens faster and harder, the same all through).
const EP_G = 16;

const EP_FLY                    = 1.74;
const  EP_APEX                  = 0.79;
const  EP_LAND                  = EP_LET + EP_FLY;
const EP_SLOW: [number, number] = [3.0, 3.5];
const EP_LAND_REAL              = EP_SLOW[0] + (EP_SLOW[1] - EP_SLOW[0]) / 0.3 + (EP_LAND - EP_SLOW[1]);
const  EP_STOP                  = 0.14;
const epTau                     = (time: number) => warp(time, [[EP_SLOW[0], 0.3], [EP_SLOW[0] + (EP_SLOW[1] - EP_SLOW[0]) / 0.3, 1], [EP_LAND_REAL, 0], [EP_LAND_REAL + EP_STOP, 1]]);

const EP_COIN = 14;
const  EP_TOP = 0.4;

const EP_MID = mul(SHELL_AT, 0.5);

function epAngle(time: number)
{
    const first   = Math.min(time, EP_FULL) - EP_SPIN;
    const  second = Math.min(Math.max(time, EP_FULL), EP_BRAKE) - EP_FULL;
    const  factor = seg(time, EP_BRAKE, EP_THROW);
    const up      = first > 0 ? (0.5 * EP_W * first * first) / (EP_FULL - EP_SPIN) : 0;
    // (braking: the speed falls to nothing, smoothly)
    const br = (EP_THROW - EP_BRAKE) * EP_W * (factor - factor * factor * factor + 0.5 * factor * factor * factor * factor) ;

    return up + EP_W * second + br;
}

const epSpeed = (time: number) =>
{
    const chooseEpSpeed = () =>
    {
        if (time < EP_SPIN)
        {
            return 0;
        }

        if (time < EP_FULL)
        {
            return EP_W * seg(time, EP_SPIN, EP_FULL);
        }

        if (time < EP_BRAKE)
        {
            return EP_W;
        }

        return EP_W * (1 - 3 * seg(time, EP_BRAKE, EP_THROW) ** 2 + 2 * seg(time, EP_BRAKE, EP_THROW) ** 3);
    };

    return (chooseEpSpeed());
};

function epicFrame(context: Ctx): Frame
{
    const time          = epTau(context.t);
    const  dir          = context.lSide;
    const  zk           = 1 - ease(seg(context.t, 0, 0.5));
    const  take         = ease(seg(context.t, 0, 0.15));
    const at2           = at({ who: context.l, x: context.L0.x, pose: CRAB_LOW, partial: { z: context.L0.z * zk } });
    const  at3          = at({ who: context.w, x: context.L0.x - dir * context.D * CLOSE, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at3, L: at2, grip: take, hold: take * (1 - ease(seg(time, LO_LIFT, LO_LIFT + 0.15))) };
    // the lift, as the lift-out's: he sinks, pulls him in, drives up
    const sink  = Math.sin(Math.PI * seg(time, LO_SINK, LO_LIFT + 0.08));
    const  lift = ease(seg(time, LO_LIFT, LO_UP));
    at3.p = mixPose(mixPose(GRIP, DRIVE, ease(seg(time, 0, 0.2))), TSURI, ease(seg(time, LO_SINK, LO_LIFT)));
    at3.p = { ...at3.p, l0k: at3.p.l0k + 0.45 * sink, l1k: at3.p.l1k + 0.45 * sink, l0x: at3.p.l0x + 0.2 * sink, l1x: at3.p.l1x + 0.2 * sink };
    at2.p = { ...mixPose(GRIP, { ...CRAB_LOW, bend: 0.58, head: -0.3 }, ease(seg(time, 0, 0.25))), l0k: CRAB_LOW.l0k + 0.05 * Math.sin(time * 21) };
    const H0 = hipsAt(at2, context.ring);
    // the spin: the champion turns on the spot (his feet stepping round), the crab held out at his belly, legs flung out
    applyApplyAt3();

function applyApplyAt3()
{
const th     = face(context.w) + epAngle(time);
    const  width = epSpeed(time) / EP_W;
    // (where he stands: pulled in to the crab as he lifted him, then he spins there)
    const cx  = context.L0.x - dir * context.D * EP_NEAR;
    applyAt3();

function applyAt3()
{
const  cz = context.L0.z * zk;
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
        const t2      = face(context.w) + epAngle(T2);
        const  f2: V3 = [Math.sin(t2), 0, Math.cos(t2)];
        const  ch     = hipsAt({ ...at3, yaw: t2, air: 0 }, context.ring);
        const n2      = context.D * lerp(CLOSE, EP_NEAR, ease(seg(T2, LO_SINK, LO_UP)));
        const d2      = Math.sin(Math.PI * seg(T2, EP_BRAKE + 0.1, EP_THROW + 0.04));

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
    const rel   = epRelease(context);
    const  vRel = flyV({ p0: add(rel, turn({ v3: EP_MID, yaw: epYawRel(context), pitch: 0.1 })), p1: epMidLand(context), time: EP_FLY, tau: 0, group: EP_G });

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
        const  yr      = epYawRel(context);
        // (tumbling over backwards on the way up, twice and onto his shell at the top; then flat, spinning)
        const pr     = 0.1;
        const applyYaw = () =>
{
const  pitch = progress < EP_APEX ? pr + (SHELL_P - 4 * Math.PI - pr) * ease(progress / EP_APEX) : SHELL_P;
        const ud     = Math.max(0, progress - EP_APEX);
        const  Td    = EP_FLY - EP_APEX;
        let yaw      = yr + (0.5 * EP_COIN * ud * ud) / Td;
        const air    = { ...onShell(time, 1), pitch: wrap(pitch) };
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
            const  yl    = epYawLand(context);
            yaw = yl + EP_COIN * EP_TOP * (1 - Math.exp(-second / EP_TOP));
            const start    = 0.24 * Math.exp(-second * 2.2);
            const  ph      = 7 * second + 9 * second * second;
            const position = SHELL_P + 0.6 * start * Math.cos(ph);
            const  right   = start * Math.sin(ph);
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

const epYawRel  = (context: Ctx) => face(context.w) + epAngle(EP_THROW) + Math.PI;
const epYawLand = (context: Ctx) => epYawRel(context) + 0.5 * EP_COIN * (EP_FLY - EP_APEX);

function epRelease(context: Ctx): V3
{
    const th  = face(context.w) + epAngle(EP_THROW);
    const  cx = context.L0.x - context.lSide * context.D * EP_NEAR;

    return [cx + Math.sin(th) * 0.35, context.ring.top + 2.4, Math.cos(th) * 0.35];
}

const epShellLand = (context: Ctx): V3 => [context.L0.x - context.lSide * context.D * EP_NEAR - context.lSide * 1.5, context.ring.top + SHELL_R, 0.35];
const epMidLand   = (context: Ctx): V3 => add(sub(epShellLand(context), turn({ v3: SHELL_AT, yaw: epYawLand(context), pitch: SHELL_P })), turn({ v3: EP_MID, yaw: epYawLand(context), pitch: SHELL_P }));

export const epic: FinishMove = {
    lands: EP_LAND_REAL + 0.01, done: 6.4, nameAt: EP_LET, frame: epicFrame,
    beats({ context, fx, t0, t1 })
    {
        const first   = epTau(t0);
        const  second = epTau(t1);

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
