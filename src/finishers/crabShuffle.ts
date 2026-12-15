import { at, clamp01, lerpV, crossed, DOWN_FRONT, ease, easeOut, face, type FinishMove, fly, flyV, hipsAt, lerp, seg, type Ctx, type Frame, type V3, warp, yawTo, type At } from '../finishRig';
import { BRACE, DRIVE, GRIP, LIE, sideways, STAND, steps, walk } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';

const SIDE_STEP_SECOND_THRESHOLD           = 0.14;
const SIDE_STEP_SECOND_THRESHOLD_2         = 0.22;
const BEATS_SCALE_VALUE                    = 1.12;
const CRAB_SHUFFLE_SECOND_THRESHOLD        = 0.14;
const CRAB_SHUFFLE_SECOND_THRESHOLD_2      = 0.22;
export const BEATS_STEP_COUNT              = 4;
export const SHELL_FLIP_SECOND_THRESHOLD   = 0.12;
export const SHELL_FLIP_SECOND_THRESHOLD_2 = 0.2;
export const BEATS_SCALE_VALUE_2           = 0.7;
export const LIFT_OUT_SECOND_THRESHOLD     = 0.12;
export const LIFT_OUT_SECOND_THRESHOLD_2   = 0.2;
export const BEATS_STEP_COUNT_2            = 3;
export const EPIC_FRAME_SECOND_THRESHOLD   = 0.12;
export const EPIC_FRAME_SECOND_THRESHOLD_2 = 0.22;
export const BEATS_STEP_COUNT_3            = 6;
export const CLOSE                         = 0.85;
export const CRAB_LOW                      = pose({ l0x: 0.35, l0z: 0.72, l0k: 0.85, l1x: 0.35, l1z: 0.72, l1k: 0.85, bend: 0.38, head: -0.1, a0x: 1.0, a0z: 0.2, a0e: 1.0, a1x: 1.0, a1z: 0.2, a1e: 1.0 });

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

export const onShell = (time: number, factor = 1): Pose => pose({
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

export function turn({ v3, yaw, pitch = 0, roll = 0 }: { v3: V3; yaw: number; pitch?: number; roll?: number }): V3
{
    // (rikishi.ts: the body's rotation is Rx(pitch)·Rz(roll), under the root's Ry(yaw))
    let [x, y, z] = v3;
    [x, y] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll)];
    [y, z] = [y * Math.cos(pitch) - z * Math.sin(pitch), y * Math.sin(pitch) + z * Math.cos(pitch)];
    [x, z] = [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];

    return [x, y, z];
}

export const add = (v3: V3, second: V3): V3 => [v3[0] + second[0], v3[1] + second[1], v3[2] + second[2]];
export const sub = (v3: V3, second: V3): V3 => [v3[0] - second[0], v3[1] - second[1], v3[2] - second[2]];
export const mul = (v3: V3, factor: number): V3 => [v3[0] * factor, v3[1] * factor, v3[2] * factor];

export function hermite({ p0, v0, p1, v1, time, progress }: { p0: V3; v0: V3; p1: V3; v1: V3; time: number; progress: number }): V3
{
    const scale = clamp01(progress / time);
    const s2    = scale * scale;
    const s3    = s2 * scale;
    const h00   = 2 * s3 - 3 * s2 + 1;
    const h10   = s3 - 2 * s2 + scale;
    const h01   = -2 * s3 + 3 * s2;
    const h11   = s3 - s2;

    return [0, 1, 2].map(i => h00 * p0[i] + h10 * time * v0[i] + h01 * p1[i] + h11 * time * v1[i]) as V3;
}

export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const beltBack    = (girth: number) => (0.34 * girth + 0.03) * 0.92;
const SS_EDGE     = 1.4;
const SS_FLY      = 0.55;
const SS_LAND     = SS_EDGE + SS_FLY;
const ssTau       = (time: number) => warp(time, [[SS_EDGE, 0.5], [SS_EDGE + SS_FLY / 0.5, 1]]);
// When he lets go and steps aside; how far aside he goes (north, behind the champion's path from the camera).
const SS_GO      = 0.55;
const SS_ASIDE   = -1.0;
const SS_V0      = 1.6;
const SS_NIP     = 1.1;
const SS_NIP_LEN = 0.18;
const FACE_DOWN  = DOWN_FRONT;
const SS_SKID    = 0.3;

function sideStep(context: Ctx): Frame
{
    const time  = ssTau(context.t);
    const scale = -context.lSide;
    const zk    = 1 - ease(seg(context.t, 0, 0.5));
    // the crab (W) at his own straw (west of the champion when s is -1); the champion (L) driving him there
    const at2           = at({ who: context.w, x: context.W0.x, pose: CRAB_LOW, partial: { z: context.W0.z * zk } });
    const at3           = at({ who: context.l, x: context.L0.x, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: 1, hold: 1 };
    const close         = context.D * CLOSE;
    const take          = ease(seg(context.t, 0, 0.15));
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
        const dE   = Math.abs(edge - xA);
        const RUN  = SS_EDGE - SS_GO;
        const acc  = (2 * (dE - SS_V0 * RUN)) / (RUN * RUN);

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
                const progress = time - SS_GO;
                const distance = SS_V0 * progress + 0.5 * acc * progress * progress;
                const factor   = progress / RUN;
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
                    const p1       = hipsAt(to, context.ring);
                    frame2.hold = 0;

                    if (time < SS_LAND)
                    {
                        const progress2 = time - SS_EDGE;
                        const factor2   = progress2 / SS_FLY;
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
                        const hips      = hipsAt(at3, context.ring);
                        const back      = add(hips, [-scale * beltBack(context.L.girth) * 0.7, -0.02, -0.36]);
                        const sh        = add(hipsAt(at2, context.ring), turn({ v3: [-0.57, 0.5, 0], yaw: at2.yaw }));
                        const to        = sub(back, sh);
                        const distance2 = Math.hypot(...to);
                        const hand      = add(sh, mul(to, Math.max(0.3, distance2 - 0.3) / distance2));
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
        const first  = ssTau(t0);
        const second = ssTau(t1);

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
const CS_SINK         = 0.2;
export const CS_CLEAN = 0.42;
const CS_DIP          = 0.72;
const CS_PRESS        = 0.82;
export const CS_UP    = 1.05;
export const CS_GO    = 1.12;
export const CS_WIND  = 1.82;
const CS_HEAVE        = 2.0;
export const CS_LET   = 2.18;
export const CS_FLY   = 0.62;
export const CS_LAND  = CS_LET + CS_FLY;
export const csTau    = (time: number) => warp(time, [[CS_LET, 0.5], [CS_LET + 0.24 / 0.5, 1]]);
const CS_ALONG        = 0.85;
const CS_IN           = 0.25;
const hoisted         = (time: number): Pose => pose({
    pitch: -1.45, bend:  0.2, head:  0.4,
    l0x:   0.8 + 0.45 * Math.sin(time * 13), l0z:   0.25, l0k:   0.4 + 0.7 * Math.max(0, Math.sin(time * 13 + 1)),
    l1x:   0.8 + 0.45 * Math.sin(time * 13 + 3), l1z:   0.25, l1k:   0.4 + 0.7 * Math.max(0, Math.sin(time * 13 + 4)),
    a0x:   2.3 + 0.5 * Math.sin(time * 11), a0z:   1.0, a0e:   0.4, a1x:   2.1 + 0.5 * Math.sin(time * 11 + 2), a1z:   1.0, a1e:   0.4,
});
const rightShoulder = (at2: At, ring: Ctx['ring']) => add(hipsAt(at2, ring), turn({ v3: [-0.57, 0.55, 0.03], yaw: at2.yaw }));
const beltBottom    = (context: Ctx, hips: V3, at2: At) => add(hips, turn({ v3: [0, -0.02, -beltBack(context.L.girth)], yaw: at2.yaw, pitch: at2.p.pitch, roll: at2.p.roll }));
const PINCER        = 0.36;

function bigClaw(sh: V3, to: V3): V3
{
    const v3       = sub(to, sh);
    const distance = Math.hypot(...v3);

    return add(sh, mul(v3, Math.min(0.43, Math.max(0.2, distance - PINCER)) / distance));
}

const armUp = (at2: At, out: number, fwd: number): V3 => turn({ v3: [-Math.sin(out), Math.cos(out) * Math.cos(fwd), Math.cos(out) * Math.sin(fwd)], yaw: at2.yaw });

export function crabShuffle(context: Ctx): Frame
{
    const time = csTau(context.t);
    const dir  = context.lSide;
    const zk   = 1 - ease(seg(context.t, 0, 0.5));
    const take = ease(seg(context.t, 0, 0.15));
    // the champion (L) at his straw; the crab (W) driving him there, then under him
    const at2           = at({ who: context.l, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const at3           = at({ who: context.w, x: context.L0.x - dir * context.D * CLOSE, pose: CRAB_LOW, partial: { z: context.L0.z * zk } });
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
    const go = seg(time, CS_GO, CS_WIND);
    const gk = ease(go);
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
            const H0     = hipsAt(at2, context.ring);
            const crab   = hipsAt(at3, context.ring);
            const chest  = add(crab, [dir * 0.62, 0.62, 0]);
            const kick   = hoisted(time);
            const flight = time >= CS_LET;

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
                const out = 0.32;
                const fwd = -0.35 * wind + 0.9 * heave;

                if (time < CS_CLEAN)
                {
                    at2.p = { ...BRACE, pitch: -0.1 - 0.05 * Math.sin(time * 13), bend: 0.45 };
                }
                else if (time < CS_PRESS)
                {
                    // the clean: up to his chest, leaning back over the claws; his feet leave the clay
                    const factor   = ease(seg(time, CS_CLEAN, CS_DIP));
                    const distance = 0.06 * dip;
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
                const off  = 1 - ease(seg(time, CS_LET - 0.03, CS_LET));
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
                    const p0       = csRelease(context);
                    const land     = csLand(context);
                    const p1       = hipsAt(land, context.ring);
                    const progress = time - CS_LET;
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
