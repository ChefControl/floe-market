import { type Object3D, Euler, Quaternion, Vector3 } from 'three';
import {
    type At, clamp01, crossed, type Ctx, DOWN, ease, easeIn, easeOut, face, type FinishMove, fly, type Frame,
    hipsAt, lerp, seg, type V3, warp,
} from '../finishRig';
import { BRACE, DRIVE, GRIP, SHIKO_LOW, steps, walk } from '../poses';
import { mixPose, pose, type Pose, type RikishiModel } from '../rikishi';

const SETTLE_SECOND_THRESHOLD         = 0.14;
const SETTLE_SECOND_THRESHOLD_2       = 0.26;
const FACING_CONTEXT_T_THRESHOLD      = 0.02;
const BEATS_STEP_THRESHOLD            = 0.55;
const ARMS_CONTEXT_T_THRESHOLD        = 0.02;
const BEATS_SCALE_VALUE               = 1.8;
const WP_SCALE_THRESHOLD              = 0.5;
const EPIC_FRAME_PROGRESS_THRESHOLD   = 0.1;
const EPIC_FRAME_SECOND_THRESHOLD     = 0.16;
const EPIC_FRAME_SECOND_THRESHOLD_2   = 0.5;
const EPIC_FRAME_PROGRESS_THRESHOLD_2 = 0.5;
const BEATS_STEP_COUNT                = 10;

// ---------- helpers ----------
const TAU = Math.PI * 2;
const _a  = new Vector3();
const  _b = new Vector3();

function on({ rikishiModel, bone, local, hips, dyaw = 0 }: { rikishiModel: RikishiModel; bone: Object3D; local: V3; hips: V3; dyaw?: number }): V3
{
    rikishiModel.updateMatrixWorld(true);
    bone.localToWorld(_a.set(local[0], local[1], local[2]));
    rikishiModel.hips.getWorldPosition(_b);
    // (turned on by as much as he's turned since: a man swung round fast)
    const dx      = _a.x - _b.x;
    const  dz     = _a.z - _b.z;
    const  cosine = Math.cos(dyaw);
    const  sine   = Math.sin(dyaw);

    return [hips[0] + dx * cosine + dz * sine, hips[1] + _a.y - _b.y, hips[2] - dx * sine + dz * cosine];
}

// How far he's turned since the last frame (kept under `key`).
function turned(context: Ctx, key: string, yaw: number)
{
    const was = context.keep.get(key) as number | undefined;
    context.keep.set(key, yaw);

    return was === undefined ? 0 : yaw - was;
}

const shoulderTop = ({ rikishiModel, index: i, hips, dyaw = 0 }: { rikishiModel: RikishiModel; index: number; hips: V3; dyaw?: number }) =>
{
    const sh = rikishiModel.arms[i].sh;

    return on({ rikishiModel, bone: sh.parent!, local: [sh.position.x, sh.position.y + 0.1, sh.position.z - 0.08], hips, dyaw });
};

const _e  = new Euler();
const toQ = (yaw: number, pitch: number, roll: number) => new Quaternion().setFromEuler(_e.set(pitch, yaw, roll, 'YXZ'));

function fromQ(rotation: Quaternion)
{
    _e.setFromQuaternion(rotation, 'YXZ');

    return { yaw: _e.y, pitch: _e.x, roll: _e.z };
}

const turn = (rotation: Quaternion, second: Quaternion, factor: number) => rotation.clone().slerp(second, factor);

function settle(point: Pose, second: number, big = 1): { p: Pose; air: number }
{
    return { p: second < SETTLE_SECOND_THRESHOLD ? { ...point, sq: 1 - 0.18 * big * Math.sin((second / 0.14) * Math.PI) } : point, air: second < SETTLE_SECOND_THRESHOLD_2 ? 0.08 * big * Math.sin((second / 0.26) * Math.PI) : 0 };
}

function unwarp(time: number, keys: [number, number][])
{
    let out   = 0;
    let  at0  = 0;
    let  rate = 1;

    for (const [factor, radius] of keys)
    {
        const next = out + (factor - at0) * rate;

        if (time <= next)
        {
            break;
        }

        out = next;
        at0 = factor;
        rate = radius;
    }

    return at0 + (time - out) / rate;
}

function facing({ context, key, by, of }: { context: Ctx; key: string; by: RikishiModel; of: RikishiModel }): [number, number]
{
    let model = context.keep.get(key) as [number, number] | undefined;

    if (!model)
    {
        by.updateMatrixWorld(true);
        of.updateMatrixWorld(true);
        const s0      = by.arms[0].sh.getWorldPosition(new Vector3());
        const  vector = of.arms.map(arm => arm.sh.getWorldPosition(new Vector3()));
        model = s0.distanceTo(vector[0]) <= s0.distanceTo(vector[1]) ? [0, 1] : [1, 0];

        if (context.t > FACING_CONTEXT_T_THRESHOLD)
        {
            context.keep.set(key, model);
        }
    }

    return model;
}

// Feet stepping on the spot while a man turns (`turned` radians so far): a step every quarter turn or so.
const pivot = (point: Pose, turned: number, amp = 0.16) => steps(point, Math.abs(turned) * 4, amp);

const HEELS: Pose = { ...BRACE, pitch: -0.05, bend: 0.62, head: -0.3 };

const BONELESS = pose({ l0x: 0.95, l0z: 0.75, l0k: 1.7, l1x: 0.7, l1z: 0.85, l1k: 1.45, bend: 0.35, side: -0.32, head: -0.25, sq: 0.74, a0x: 0.7, a0z: 0.95, a0e: 0.4, a1x: 0.9, a1z: 0.75, a1e: 0.5 });

const TOPPLE = pose({ l0x: 0.5, l0k: 0.6, l1x: -0.2, l1k: 0.3, bend: 0.1, head: 0.2, a0x: 2.4, a0z: 1.0, a0e: 0.2, a1x: 2.4, a1z: 1.0, a1e: 0.2 });

const WATCH = pose({ l0x: 0.35, l0z: 0.45, l0k: 0.55, l1x: 0.3, l1z: 0.45, l1k: 0.5, bend: 0.25, head: -0.1, a0x: 0.5, a0z: 0.8, a0e: 0.5, a1x: 0.5, a1z: 0.8, a1e: 0.5 });

const inkKeys: [number, number][] = [[0.84, 0.32], [1.3, 1]];
const inkT                        = (time: number) => warp(time, inkKeys);

const INK = { SQUIRT: 0.82, LET: 0.9, TRIP: 1.62, LAND: 2.2, AT: 2.75 };

const lurch = (factor: number) => Math.pow(factor, 1.7);

function inkEscape(context: Ctx): Frame
{
    const time          = inkT(context.t);
    const  dir          = -context.lSide;
    const  width        = context.w;
    const  left         = context.l;
    const edge          = dir * (context.ring.r - 0.15);
    const  gap          = lerp(context.D, context.D * 0.8, ease(seg(time, 0, 0.3)));
    const zk            = 1 - ease(seg(time, 0, 0.4));
    const at2: At       = { x: lerp(context.W0.x, edge, ease(seg(time, 0, 0.55))), z: context.W0.z * zk, yaw: face(width), p: HEELS, air: 0 };
    const at3: At       = { x: at2.x - dir * gap, z: context.L0.z * zk, yaw: face(left), p: DRIVE, air: 0 };
    const frame2: Frame = { W: at2, L: at3, grip: 1, hold: 1, agitate: lerp(0.5, 1, seg(time, 0, 0.8)) };
    const cx            = edge - dir * context.D * 0.8;
    const  trip         = dir * INK.AT;
    const  Ttrip        = INK.TRIP;
    const  Tland        = INK.LAND;
    const  FLY          = Tland - Ttrip;

    applyEaseOut();

function applyEaseOut()
{
if (time < INK.SQUIRT)
    {
    // heels on the straw, giving an inch at a time; then he gathers himself: draws in, his head down to the man's face
        const group = ease(seg(time, 0.55, INK.SQUIRT));
        at2.p = { ...HEELS, pitch: -0.05 - 0.04 * Math.sin(time * 14) * (1 - group), head: lerp(-0.3, -0.65, group), bend: lerp(0.62, 0.5, group), sq: 1 - 0.07 * group, up: 0.03 * group };
        at3.p = steps(DRIVE, time * 15, 0.1);
        frame2.grip = ease(seg(time, 0, 0.3));
        frame2.hold = lerp(0.7, 1, ease(seg(time, 0, 0.3)));
    }
    else if (time < INK.LET)
    {
    // the squirt: he snaps out of his gathering, the champion's head snaps back, one hand to his eyes
        const factor = seg(time, INK.SQUIRT, INK.LET);
        at2.p = { ...HEELS, head: lerp(-0.65, -0.35, easeOut(factor)), bend: 0.5, sq: lerp(0.93, 1.04, easeOut(factor)) };
        at3.p = { ...DRIVE, head: lerp(-0.55, -1.0, easeOut(factor)), bend: lerp(0.78, 0.6, easeOut(factor)), a0x: lerp(1.3, 2.55, easeOut(factor)), a0z: lerp(-0.3, -0.45, factor), a0e: lerp(0.6, 2.25, easeOut(factor)) };
        frame2.hold = [1 - easeOut(factor), 1];
    }
    else
    {
    // boneless: he sags and slides out sideways from under the champion's grip, round to watch him go by
        const applyApplyFrom = () =>
{
const factor2 = ease(seg(time, INK.LET, 1.2));
        const  up     = ease(seg(time, 1.45, 2.0));
        at2.x = edge - dir * 0.2 * factor2;
        at2.z = -1.0 * factor2;
        at2.yaw = lerp(face(width), face(width) + dir * 1.4, ease(seg(time, INK.LET, 1.5)));
        at2.p = mixPose(mixPose(HEELS, BONELESS, factor2), WATCH, up);
        frame2.grip = 1 - ease(seg(time, INK.LET, 1.0));
        frame2.hold = [0, 1 - ease(seg(time, INK.LET, 0.98))];
        frame2.agitate = lerp(1, 0.35, seg(time, 1.6, 2.6));
        // the champion: nothing in front of him, his drive carries him on, blind; his steps, stride by stride
        const progress = time - INK.LET;
        const  run     = Math.abs(trip - cx);
        const  scale   = run * lurch(clamp01(progress / (Ttrip - INK.LET)));
        const blind    = (x: number, ph: number, k2: number): At => ({
            x, z:   0.08 * ease(clamp01(progress / 0.6)), yaw: face(left), air: 0,
            p:   { ...walk(ph, 0.5), bend: lerp(0.65, 0.95, k2), head: -0.9 + 0.3 * k2, pitch: 0.06 + 0.3 * k2, a0x: 2.55 - 0.9 * k2, a0z: -0.4 + 0.9 * k2, a0e: 2.25 - 1.6 * k2, a1x: 1.7 + 0.5 * Math.sin(ph * 1.3), a1z: 0.6, a1e: 0.3 },
        });

        const applyFrom = () =>
{
if (time < Ttrip)
        {
            Object.assign(at3, blind(cx + dir * scale, (scale / 0.5) * Math.PI, scale / run));
            // a tentacle slaps him on, on his back as he goes by
            const by    = clamp01(0.5 + (dir * (at3.x - at2.x) - 0.1) / 0.9);
            const  slap = Math.sin(by * Math.PI) * (time < Ttrip - 0.05 ? 1 : 0);

            if (slap > 0)
            {
                frame2.reach = [['W', 1, on({ rikishiModel: context.L, bone: context.L.spine, local: [0.3 * dir, 0.3, -0.3], hips: hipsAt(at3, context.ring) }), slap]];
            }
        }
        else
        {

            const from    = blind(trip, (run / 0.5) * Math.PI, 1);
            const  to: At = { x: dir * (context.ring.half + 1.75), z: 0.3, yaw: face(left) - dir * Math.PI, p: DOWN, air: 0 };
            const p0      = hipsAt(from, context.ring);
            const  p1     = hipsAt(to, context.ring);

            if (time < Tland)
            {
                const k2    = (time - Ttrip) / FLY;
                const  ky   = ease(seg(k2, 0, 0.7));
                const  kp   = easeIn(seg(k2, 0.15, 1));
                const flail = { ...mixPose(from.p, TOPPLE, ease(seg(k2, 0, 0.4))), a0x: 2.4 + 0.7 * Math.sin(k2 * 17), a1x: 2.4 + 0.7 * Math.cos(k2 * 17) };
                Object.assign(at3, { x: lerp(from.x, to.x, k2), z: lerp(from.z, to.z, k2), yaw: lerp(from.yaw, to.yaw, ky), air: 0, p: { ...mixPose(flail, DOWN, kp), pitch: lerp(from.p.pitch, DOWN.pitch, kp) } });
                frame2.lHips = fly({ p0, p1, time: FLY, tau: time - Ttrip });
            }
            else
            {
                const s2 = settle(DOWN, time - Tland);
                Object.assign(at3, { ...to, p: s2.p, air: s2.air });
            }
        }
};
applyFrom();

        frame2.hold = time < 1.0 ? frame2.hold : 0;
};
applyApplyFrom();
    }
}

    return frame2;
}

export const tight: FinishMove = {
    lands: unwarp(INK.LAND, inkKeys), done: unwarp(INK.LAND, inkKeys) + 0.36, frame: inkEscape,
    beats({ context, fx, t0, t1 })
    {
        const first   = inkT(t0);
        const  second = inkT(t1);

        applyHead();

function applyHead()
{
for (let step = 0.1; step < BEATS_STEP_THRESHOLD; step += 0.15)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('W', 'foot0'), 3, 0.6);
                fx.kick('W', 0.8);
            }
        }

        if (crossed(first, second, INK.SQUIRT))
        {
            const v3   = fx.at('L', 'head');
            const  v32 = fx.at('W', 'head');
            fx.ink(lerpV3(v32, v3, 0.7), 46);
            fx.ink(v3, 20);
            fx.kick('W', 3);
            fx.hit(0.25, 0, 1.15);
            fx.word('SPLURT!', [v3[0], v3[1] + 0.7, v3[2]], { fill: '#2A1F3D', size: 0.9 });
            fx.react('upset');
        }
}

        // his blind steps, and the dust as he trips over the straw
        if (crossed(first, second, 1.0))
        {
            fx.ink(fx.at('L', 'head'), 10);
        }

        if (crossed(first, second, 1.45))
        {
            fx.kick('L', 2);
            fx.word('SLAP!', fx.at('L', 'chest'), { size: 0.6 });
        }

        for (const scale of [1.15, 1.35, 1.5])
        {
            if (crossed(first, second, scale))
            {
                fx.dust(fx.at('L', 'foot1'), 3, 0.7);
            }
        }

        void context;
    },
};
const lerpV3 = (v3: V3, second: V3, factor: number): V3 => [lerp(v3[0], second[0], factor), lerp(v3[1], second[1], factor), lerp(v3[2], second[2], factor)];

const WRAP = { IN: 0.5, SINK: 0.72, UP: 1.05, SWING: 1.05, GO: 2.15, FLY: 0.68 };

const FLING                        = 0.15;
const  LAG                         = 0.1;
const  PIT                         = 1.0;
const  WP                          = 0.1;
const wrapKeys: [number, number][] = [[2.05, 0.42], [2.36, 1]];
const wrapT                        = (time: number) => warp(time, wrapKeys);

const WRAPPED = pose({ l0x: 0.6, l0z: 0.5, l0k: 0.95, l1x: 0.35, l1z: 0.5, l1k: 0.7, bend: 0.85, head: -0.45, a0x: 1.6, a0z: 0.1, a0e: 0.6, a1x: 1.6, a1z: 0.1, a1e: 0.6 });

const HEAVE = pose({ l0x: 0.3, l0z: 0.55, l0k: 0.35, l1x: 0.15, l1z: 0.55, l1k: 0.3, bend: 0.3, head: -0.5, pitch: -0.12, a0x: 1.9, a0z: 0.1, a0e: 0.8, a1x: 1.9, a1z: 0.1, a1e: 0.8 });

const hung = (time: number, factor: number) => pose({ l0x: 0.25 + 0.35 * Math.sin(time * 11) * factor, l0k: 0.5 + 0.3 * Math.max(0, Math.sin(time * 11)) * factor, l1x: 0.2 - 0.35 * Math.sin(time * 11) * factor, l1k: 0.4 + 0.3 * Math.max(0, -Math.sin(time * 11)) * factor, l0z: 0.25, l1z: 0.25, bend: 0.3, head: -0.3, pitch: 0.14 * factor, a0x: 1.2, a0z: 0.2, a0e: 1.1, a1x: 1.2, a1z: 0.2, a1e: 1.1 });

function eightArm(context: Ctx): Frame
{
    const time          = wrapT(context.t);
    const  dir          = context.lSide;
    const  width        = context.w;
    const  left         = context.l;
    const straw         = dir * (context.ring.r - 0.05);
    const  zk           = 1 - ease(seg(time, 0, 0.4));
    const Lx            = lerp(context.L0.x, straw, ease(seg(time, 0, 0.4)));
    const  gap          = lerp(context.D, context.D * 0.8, ease(seg(time, 0, WRAP.IN)));
    const at2: At       = { x: Lx - dir * gap, z: context.W0.z * zk, yaw: face(width), p: WRAPPED, air: 0 };
    const at3: At       = { x: Lx, z: context.L0.z * zk, yaw: face(left), p: BRACE, air: 0 };
    const frame2: Frame = { W: at2, L: at3, agitate: lerp(0.6, 1, seg(time, 0, 0.3)), hold: 0.85 };
    const arms          = context.t > ARMS_CONTEXT_T_THRESHOLD ? facing({ context, key: 'wrap', by: context.W, of: context.L }) : [0, 1];

    const onShoulders = (factor: number, hips: V3) =>
    {
        const dy = turned(context, 'wrapYaw', at3.yaw);
        frame2.reach = [0, 1].map(i => ['W', i, shoulderTop({ rikishiModel: context.L, index: arms[i], hips, dyaw: dy }), factor] as ['W', 0 | 1, V3, number]);
    };

    // the lift's end, where the swing takes over
    const lifted = (x: number, Tn: number): At => ({ x: x - dir * 0.12, z: 0, yaw: face(left), p: hung(Tn, 1), air: 0.42 });

    applyWrap2();

function applyWrap2()
{
if (time < WRAP.SINK)
    {
    // in tight, his arms up from the belt over the champion's shoulders; then he sinks under him
        const factor = ease(seg(time, 0.08, 0.45));
        const  sink  = Math.sin(Math.PI * seg(time, WRAP.IN, WRAP.SINK + 0.1));
        at2.p = { ...steps(mixPose(GRIP, WRAPPED, ease(seg(time, 0, 0.35))), time * 14, 0.1 * (1 - seg(time, 0.35, 0.5))), l0k: WRAPPED.l0k + 0.45 * sink, l1k: WRAPPED.l1k + 0.45 * sink };
        frame2.grip = 0.9 * (1 - factor);
        at3.p = { ...BRACE, twist: 0.22 + 0.18 * Math.sin(time * 9) * factor, head: -0.05 - 0.2 * factor, pitch: -0.1 + 0.06 * factor };
        onShoulders(factor, hipsAt(at3, context.ring));
    }
    else if (time < WRAP.UP)
    {
    // the heave: up through his legs, arching back, and the champion's feet leave the clay
        const factor2 = ease(seg(time, WRAP.SINK, WRAP.UP));
        const  sink   = Math.sin(Math.PI * seg(time, WRAP.IN, WRAP.SINK + 0.1)) * (time < WRAP.SINK + 0.1 ? 1 : 0);
        at2.p = { ...mixPose(WRAPPED, HEAVE, factor2), l0k: lerp(WRAPPED.l0k, HEAVE.l0k, factor2) + 0.45 * sink, l1k: lerp(WRAPPED.l1k, HEAVE.l1k, factor2) + 0.45 * sink };
        Object.assign(at3, { ...lifted(Lx, time), x: Lx - dir * 0.12 * factor2, air: 0.42 * factor2, p: mixPose({ ...BRACE, pitch: -0.04, head: -0.25 }, hung(time, factor2), factor2) });
        frame2.hold = lerp(0.85, 0.5, factor2);
        onShoulders(1, hipsAt(at3, context.ring));
    }
    else
    {
    // the swing: he turns with him about his own feet, faster and faster, half a turn, and the champion's legs fly out
        const applyApplyRing = () =>
{
const scale   = seg(time, WRAP.SWING, WRAP.GO);
        const  Ts     = WRAP.GO - WRAP.SWING;
        const  wEnd   = (2 * Math.PI) / Ts;
        const L1      = lifted(Lx, WRAP.SWING);
        const  p1     = hipsAt(L1, context.ring);
        const  ox     = Lx - dir * context.D * 0.8;
        const a0      = Math.atan2(p1[0] - ox, p1[2]);
        const  R0     = Math.hypot(p1[0] - ox, p1[2]);
        const angle   = a0 + Math.PI * Math.min(1, scale * scale);
        const applyRing = () =>
{
const  om     = wEnd * Math.min(1, scale);
        const  fling  = (om / wEnd) ** 2;
        const right   = R0 + FLING * fling;
        const  height = p1[1] + 0.12 * fling;
        const ring    = (an: number, radius: number, y: number): V3 => [ox + radius * Math.sin(an), y, radius * Math.cos(an)];

        if (time < WRAP.GO)
        {
            frame2.lHips = ring(angle, right, height);
            Object.assign(at3, { x: frame2.lHips[0], z: frame2.lHips[2], yaw: angle + Math.PI - LAG * fling, air: 0, p: { ...hung(time, 1 - fling), pitch: 0.14 + PIT * fling, l0x: 0.1, l1x: -0.15, l0z: 0.35 + 0.2 * fling, l1z: 0.35 + 0.2 * fling } });
            at2.yaw = angle;
            at2.p = { ...pivot(HEAVE, angle - a0, 0.14), pitch: -0.12 - WP * fling, bend: 0.3 - 0.1 * fling };
            onShoulders(1, frame2.lHips);
            frame2.hold = 0.5 * (1 - scale);
        }
        else
        {
            // let go: he flies off the mound, rolling over onto his back; and comes down on the floor
            const aG       = a0 + Math.PI;
            const  pG      = ring(aG, R0 + FLING, p1[1] + 0.12);
            const  value   = (R0 + FLING) * wEnd;
            const vz       = Math.cos(aG + Math.PI / 2);
            const  vx      = Math.sin(aG + Math.PI / 2);
            const land: At = { x: 0, z: 0, yaw: aG + Math.PI / 2 + Math.PI, p: DOWN, air: 0 };
            const applyWrap = () =>
{
const zEnd     = Math.min(5.0, Math.max(context.ring.half + 1.35, Math.abs(pG[2] + vz * value * WRAP.FLY)));
            land.x = pG[0] + vx * value * WRAP.FLY * 0.6;
            land.z = Math.sign(vz || 1) * zEnd;
            const pL        = hipsAt(land, context.ring);
            const  progress = time - WRAP.GO;
            const qFrom     = toQ(aG + Math.PI - LAG, 0.14 + PIT, 0);
            const  qTo      = toQ(land.yaw, DOWN.pitch, 0);

            if (progress < WRAP.FLY)
            {
                const factor3 = progress / WRAP.FLY;
                const  object = fromQ(turn(qFrom, qTo, ease(factor3)));
                frame2.lHips = fly({ p0: pG, p1: pL, time: WRAP.FLY, tau: progress });
                Object.assign(at3, { x: frame2.lHips[0], z: frame2.lHips[2], yaw: object.yaw, air: 0, p: { ...mixPose(hung(time, 0), DOWN, ease(factor3)), l0x: lerp(0.1, DOWN.l0x, factor3), pitch: object.pitch, roll: object.roll, a0x: 2.4 + 0.6 * Math.sin(progress * 20), a1x: 2.4 + 0.6 * Math.cos(progress * 20), a0z: 1.0, a1z: 1.0 } });
            }
            else
            {
                const st = settle(DOWN, progress - WRAP.FLY);
                Object.assign(at3, { ...land, p: st.p, air: st.air });
            }

            // spun on by his own throw: he turns on a little, catching his feet, his arms out; and watches
            const factor4 = easeOut(seg(progress, 0, 0.6));
            at2.yaw = aG + 0.7 * factor4;
            at2.p = mixPose({ ...HEAVE, pitch: -0.24, bend: 0.2 }, WATCH, ease(seg(progress, 0.1, 0.8)));
            at2.p = pivot(at2.p, 0.7 * factor4, 0.14);
            frame2.hold = 0;
            frame2.agitate = lerp(1, 0.35, seg(progress, 0.4, 1.2));
};
applyWrap();
        }
};
applyRing();

        at2.x = ox;
        at2.z = 0;
};
applyApplyRing();
    }
}

    return frame2;
}

export const heavy: FinishMove = {
    lands: unwarp(WRAP.GO + WRAP.FLY, wrapKeys), done: unwarp(WRAP.GO + WRAP.FLY, wrapKeys) + 0.36, frame: eightArm,
    beats({ context, fx, t0, t1 })
    {
        const first   = wrapT(t0);
        const  second = wrapT(t1);

        if (crossed(first, second, 0.3))
        {
            fx.word('SHLUCK!', fx.at('L', 'chest'), { size: 0.7, fill: '#C9739F' });
            fx.kick('L', 2);
        }

        if (crossed(first, second, WRAP.SINK + 0.05))
        {
            fx.dust(fx.at('W', 'foot0'), 5, 0.8);
            fx.dust(fx.at('W', 'foot1'), 5, 0.8);
            fx.kick('W', 3);
        }

        if (crossed(first, second, WRAP.UP))
        {
            fx.hit(0.15, 0, 1.12);
            fx.react('charge');
        }

        for (const scale of [1.5, 1.8, 2.0])
        {
            if (crossed(first, second, scale))
            {
                fx.dust(fx.at('W', scale === BEATS_SCALE_VALUE ? 'foot1' : 'foot0'), 4, 0.8);
            }
        }

        if (crossed(first, second, WRAP.GO))
        {
            fx.hit(0.3, 0, 1.15);
            fx.react('edge');
        }

        void context;
    },
};

const TWIST                         = { EDGE: 0.6, LOAD: 0.85, GO: 1.32, LAND: 1.66 };
const twistKeys: [number, number][] = [[1.0, 0.42], [1.4, 1]];
const twistT                        = (time: number) => warp(time, twistKeys);

const LOADED = pose({ l0x: 0.85, l0z: 0.6, l0k: 1.45, l1x: 0.55, l1z: 0.6, l1k: 1.1, bend: 0.55, head: -0.35, twist: 0.35, side: 0.15, a0x: 1.1, a0z: -0.25, a0e: 0.9, a1x: 1.0, a1z: -0.2, a1e: 1.0 });

const OVER = pose({ l0x: 0.55, l0z: 0.5, l0k: 0.6, l1x: -0.1, l1z: 0.45, l1k: 0.2, bend: 1.05, head: -0.4, twist: 0.5, side: 0.25, a0x: 1.3, a0z: 0.1, a0e: 0.3, a1x: 1.0, a1z: 0.3, a1e: 0.6 });

const flailing = (time: number) => pose({ l0x: 0.7 + 0.5 * Math.sin(time * 13), l0k: 0.6 + 0.4 * Math.sin(time * 9), l1x: 0.4 - 0.5 * Math.sin(time * 13), l1k: 0.8, l0z: 0.4, l1z: 0.5, bend: 0.25, head: 0.2, a0x: 2.3 + 0.6 * Math.sin(time * 17), a0z: 1.1, a0e: 0.3, a1x: 2.1 + 0.6 * Math.cos(time * 15), a1z: 1.2, a1e: 0.3 });

function tentacleTwist(context: Ctx): Frame
{
    const time          = twistT(context.t);
    const  entry        = -context.lSide;
    const  width        = context.w;
    const  left         = context.l;
    const  spin         = -entry;
    const edge          = entry * (context.ring.r - 0.15);
    const  gap          = lerp(context.D, context.D * 0.8, ease(seg(time, 0, 0.4)));
    const  zk           = 1 - ease(seg(time, 0, 0.4));
    const at2: At       = { x: lerp(context.W0.x, edge, ease(seg(time, 0, 0.5))), z: context.W0.z * zk, yaw: face(width), p: HEELS, air: 0 };
    const at3: At       = { x: at2.x - entry * gap, z: context.L0.z * zk, yaw: face(left), p: steps(DRIVE, time * 15, 0.1), air: 0 };
    const frame2: Frame = { W: at2, L: at3, grip: lerp(0.6, 1, ease(seg(time, 0.1, TWIST.EDGE))), hold: lerp(0.7, 1, ease(seg(time, 0, 0.3))), agitate: 1 };
    // where the load leaves them: the champion sunk, the octopus driving onto him
    const P0         = edge;
    const  Lload: At = { x: P0 - entry * context.D * 0.8, z: 0, yaw: face(left), p: { ...DRIVE, bend: 0.95, pitch: 0.12 }, air: 0 };

    applyTwist();

function applyTwist()
{
if (time < TWIST.EDGE)
    {
    // driven to the straw, heels on it, his hands working in through the tentacles to the belt
        at2.p = { ...HEELS, pitch: -0.05 - 0.04 * Math.sin(time * 13), a0x: 1.2, a1x: 1.2 };
    }
    else if (time < TWIST.LOAD)
    {
    // he sinks, and turns his hip in under him; the octopus, driving still, comes on over it
        const factor = ease(seg(time, TWIST.EDGE, TWIST.LOAD));
        at2.x = P0;
        at2.yaw = face(width) + spin * 0.45 * factor;
        at2.p = mixPose(HEELS, LOADED, factor);
        Object.assign(at3, { ...Lload, x: lerp(at3.x, Lload.x, factor), p: mixPose(at3.p, Lload.p, factor) });
    }
    else
    {
    // the twist: he rises and turns, and the octopus goes up over his hip, round him, and over
        const scale      = seg(time, TWIST.LOAD, TWIST.GO);
        const  pA        = hipsAt(Lload, context.ring);
        const  position2 = P0 - entry * 0.25 * ease(scale);
        const a0         = Math.atan2(pA[0] - P0, pA[2]);
        const applyOrbit = () =>
{
const  r0        = Math.hypot(pA[0] - P0, pA[2]);
        const  turnBy    = 1.6 * spin;

        const orbit = (factor2: number, piv: number): { at: V3; a: number } =>
        {
            const angle   = a0 + turnBy * ease(factor2);
            const  angle2 = lerp(r0, 0.72, Math.sin(Math.PI * Math.min(1, factor2 * 1.25))) + 0.12 * easeIn(factor2);
            const  y      = pA[1] + 0.55 * Math.sin(Math.PI * Math.min(1, factor2 * 1.1));

            return { at: [piv + angle2 * Math.sin(angle), y, angle2 * Math.cos(angle)], a: angle };
        };

        const qA     = toQ(Math.PI, 0, 0);
        const  qB    = toQ(entry * Math.PI / 2, -1.25, 0);
        const orient = (first: number, factor2: number) => fromQ(new Quaternion().setFromEuler(_e.set(0, first, 0, 'YXZ')).multiply(turn(qA, qB, factor2)));
        const Wyaw   = (factor2: number) => face(width) + spin * (0.45 + 1.6 * ease(factor2));
        at2.x = position2;
        at2.yaw = Wyaw(scale);
        const wp = scale < WP_SCALE_THRESHOLD ? mixPose(LOADED, OVER, ease(scale / 0.5)) : OVER;
        at2.p = pivot(wp, 1.6 * ease(scale), 0.15);

        if (time < TWIST.GO)
        {
            const object = orbit(scale, position2);
            const  other = orient(object.a, ease(seg(scale, 0.15, 1)) * 0.8);
            frame2.lHips = object.at;
            Object.assign(at3, { x: object.at[0], z: object.at[2], yaw: other.yaw, air: 0, p: { ...mixPose(Lload.p, flailing(time), ease(seg(scale, 0, 0.35))), pitch: other.pitch, roll: other.roll } });
            frame2.hold = 1 - ease(seg(scale, 0, 0.3));
            frame2.grip = [1 - 0.4 * ease(seg(scale, 0.5, 0.62)), 1 - 0.3 * ease(seg(scale, 0.8, 1))];
        }
        else
        {
            // let go at the bottom of it: thrown down past the straw, on his back
            const applyQEnd = () =>
{
const o1        = orbit(1, position2);
            const  progress = time - TWIST.GO;
            const  FLY      = TWIST.LAND - TWIST.GO;
            const aL        = o1.a;
            const  rL       = 1.45;
            const  land: At = { x: position2 + rL * Math.sin(aL), z: rL * Math.cos(aL), yaw: aL + entry * Math.PI / 2, p: DOWN, air: 0 };
            const pL        = hipsAt(land, context.ring);
            const  qEnd     = orient(o1.a, 0.8);
            const  qLand    = toQ(land.yaw, DOWN.pitch, 0);
            const qRel      = toQ(qEnd.yaw, qEnd.pitch, qEnd.roll);
            frame2.grip = 0.7 * (1 - ease(seg(progress, 0, 0.1)));

            if (progress < FLY)
            {
                const factor2 = progress / FLY;
                const  other2 = fromQ(turn(qRel, qLand, ease(factor2)));
                frame2.lHips = fly({ p0: o1.at, p1: pL, time: FLY, tau: progress });
                Object.assign(at3, { x: frame2.lHips[0], z: frame2.lHips[2], yaw: other2.yaw, air: 0, p: { ...mixPose(flailing(time), DOWN, ease(factor2)), pitch: other2.pitch, roll: other2.roll } });
            }
            else
            {
                const st = settle(DOWN, progress - FLY);
                Object.assign(at3, { ...land, p: st.p, air: st.air });
            }

            frame2.hold = 0;
            // he follows it through, bent over him, and comes up a little
            at2.p = mixPose(OVER, { ...OVER, bend: 0.75, l0k: 0.8, l1k: 0.4 }, ease(seg(progress, 0.2, 0.7)));
};
applyQEnd();
        }
};
applyOrbit();
    }
}

    return frame2;
}

export const champTight: FinishMove = {
    lands: unwarp(TWIST.LAND, twistKeys), done: unwarp(TWIST.LAND, twistKeys) + 0.4, frame: tentacleTwist,
    beats({ context, fx, t0, t1 })
    {
        const first   = twistT(t0);
        const  second = twistT(t1);

        for (let step = 0.1; step < TWIST.EDGE; step += 0.16)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('W', 'foot0'), 3, 0.6);
                fx.kick('W', 0.8);
            }
        }

        if (crossed(first, second, TWIST.EDGE - 0.1))
        {
            fx.word('GOT IT!', fx.at('W', 'head'), { size: 0.6 });
        }

        if (crossed(first, second, TWIST.LOAD))
        {
            fx.kick('L', 3);
            fx.kick('W', 2);
            fx.dust(fx.at('W', 'foot1'), 6, 0.9);
        }

        if (crossed(first, second, TWIST.LOAD + 0.2))
        {
            fx.hit(0.1, 0, 1.12);
            fx.react('edge');
        }

        void context;
    },
};

interface Uwate { GRIP: number; WIND: number; RUN: number; turnBy: number; r1: number }
const UWATE: Uwate = { GRIP: 0.4, WIND: 0.65, RUN: 1.5, turnBy: 2.2, r1: 1.18 };

const PIVOT = pose({ l0x: 0.75, l0z: 0.55, l0k: 1.25, l1x: 0.35, l1z: 0.6, l1k: 0.8, bend: 0.45, head: -0.3, twist: 0.3, side: 0.1, pitch: -0.06, a0x: 1.2, a0z: -0.2, a0e: 0.7, a1x: 1.5, a1z: 0.05, a1e: 0.5 });

const pulled = (ph: number, factor: number) => ({ ...walk(ph, 0.55), bend: lerp(0.45, 0.75, factor), head: -0.45, pitch: 0.05 + 0.25 * factor, side: -0.15 * factor, a0x: 1.6 + 0.6 * Math.sin(ph * 0.7), a0z: 0.9, a0e: 0.3, a1x: 1.9 + 0.6 * Math.cos(ph * 0.8), a1z: 0.8, a1e: 0.3 });

function uwateRun(context: Ctx, time: number, uwate: Uwate)
{
    const dir           = context.lSide;
    const  width        = context.w;
    const  left         = context.l;
    const  spin         = 1;
    const straw         = dir * (context.ring.r - 0.05);
    const  zk           = 1 - ease(seg(time, 0, 0.4));
    const Lx            = lerp(context.L0.x, straw, ease(seg(time, 0, uwate.GRIP)));
    const  gap          = lerp(context.D, context.D * 0.82, ease(seg(time, 0, uwate.GRIP)));
    const P0            = straw - dir * context.D * 0.82;
    const  position2    = P0 - dir * 0.18 * ease(seg(time, uwate.GRIP, uwate.WIND + 0.2));
    const at2: At       = { x: Lx - dir * gap, z: context.W0.z * zk, yaw: face(width), p: steps(DRIVE, time * 15, 0.1), air: 0 };
    const at3: At       = { x: Lx, z: context.L0.z * zk, yaw: face(left), p: BRACE, air: 0 };
    const frame2: Frame = { W: at2, L: at3, grip: ease(seg(time, 0, 0.3)), hold: 0.8, agitate: 1 };
    return finishUwate();

function finishUwate()
{
const a0            = Math.atan2(straw - P0, 0);
    const  r0           = context.D * 0.82;
    const  Ts           = uwate.RUN - uwate.WIND;
    const scale         = seg(time, uwate.WIND, uwate.RUN);
    const  group        = Math.pow(scale, 1.5);
    const  angle        = a0 + spin * uwate.turnBy * group;
    const  om           = (1.5 * uwate.turnBy * Math.sqrt(scale)) / Ts;
    const radius        = lerp(r0, uwate.r1, ease(scale));
    const  dist         = uwate.turnBy * group * lerp(r0, uwate.r1, 0.5);

    applyAt2();

function applyAt2()
{
if (time < uwate.GRIP)
    {
    // pressed in, his hand over onto the far side of the belt
        at2.p = { ...steps(DRIVE, time * 15, 0.1), a1x: 1.6, a1z: 0.1 };
        at3.p = { ...BRACE, pitch: -0.1 - 0.04 * Math.sin(time * 13), bend: 0.45 };
    }
    else if (time < uwate.WIND)
    {
    // he sinks, steps back, and starts to turn
        const factor = ease(seg(time, uwate.GRIP, uwate.WIND));
        at2.x = lerp(at2.x, position2, factor);
        at2.p = mixPose(DRIVE, PIVOT, factor);
        at2.yaw = face(width) + spin * 0.2 * factor;
        frame2.grip = [1 - 0.5 * factor, 1];
        at3.p = { ...BRACE, pitch: lerp(-0.1, 0.12, factor), bend: lerp(0.45, 0.6, factor) };
    }
    else
    {
    // round him: the octopus's feet running to keep up
        at2.x = position2;
        at2.z = 0;
        at2.yaw = angle + spin * (0.2 + 0.3 * scale);
        at2.p = pivot(PIVOT, angle - a0, 0.16);
        Object.assign(at3, { x: position2 + radius * Math.sin(angle), z: radius * Math.cos(angle), yaw: angle + Math.PI - spin * 1.3 * ease(scale), air: 0, p: pulled((dist / 0.45) * Math.PI, scale) });
        frame2.hold = 0.8 * (1 - ease(seg(scale, 0, 0.25)));
        frame2.grip = [0.5 - 0.2 * scale, 1];
    }
}

    return { f: frame2, W: at2, L: at3, P: position2, a: angle, r: radius, om, s: scale, spin };
}
}

const GRAND                         = { FLY: 0.42 };
const grandKeys: [number, number][] = [[1.45, 0.45], [1.75, 1]];
const grandT                        = (time: number) => warp(time, grandKeys);

const THREW = pose({ l0x: 0.9, l0z: 0.6, l0k: 1.4, l1x: 0.1, l1z: 0.55, l1k: 0.3, bend: 0.9, head: -0.5, twist: 0.45, side: 0.2, a0x: 0.6, a0z: 0.5, a0e: 0.6, a1x: 1.1, a1z: 0.2, a1e: 0.1 });

function beltThrow(context: Ctx): Frame
{
    const time         = grandT(context.t);
    const  uwate       = UWATE;
    const run          = uwateRun(context, time, uwate);
    const  { f, W, L } = run;

    if (time < uwate.RUN)
    {
        return f;
    }

    // his feet go: wheeled over and down, twisting half round, on his back
    const end       = uwateRun(context, uwate.RUN, uwate);
    const  from     = end.L;
    const  p0       = hipsAt(from, context.ring);
    const  progress = time - uwate.RUN;
    const head      = end.a + end.spin * Math.PI / 2;
    const  value    = end.r * end.om * 0.8;
    const land: At  = { x: p0[0] + Math.sin(head) * value * GRAND.FLY, z: p0[2] + Math.cos(head) * value * GRAND.FLY, yaw: head + Math.PI, p: DOWN, air: 0 };
    const pL        = hipsAt(land, context.ring);
    const  qA       = toQ(from.yaw, from.p.pitch, 0);
    const  qB       = toQ(land.yaw, DOWN.pitch, 0);

    applyFly2();

function applyFly2()
{
if (progress < GRAND.FLY)
    {
        const factor = progress / GRAND.FLY;
        const  other = fromQ(turn(qA, qB, ease(factor)));
        f.lHips = fly({ p0, p1: pL, time: GRAND.FLY, tau: progress });
        Object.assign(L, { x: f.lHips[0], z: f.lHips[2], yaw: other.yaw, air: 0, p: { ...mixPose(flailing(time), DOWN, ease(factor)), pitch: other.pitch, roll: other.roll } });
    }
    else
    {
        const st = settle(DOWN, progress - GRAND.FLY);
        Object.assign(L, { ...land, p: st.p, air: st.air });
    }

    f.grip = [Math.max(0, 1 - progress / 0.12) * 0.9, Math.max(0, 1 - progress / 0.2) * 0.9];
    f.hold = 0;
    f.agitate = lerp(1, 0.4, seg(progress, 0.5, 1.4));
    // the champion follows it through, turning on with him, and comes up a little
    const factor2 = easeOut(seg(progress, 0, 0.45));
    W.x = end.P;
    W.yaw = end.W.yaw + end.spin * 0.6 * factor2;
    W.p = pivot(mixPose(PIVOT, THREW, factor2), 0.6 * factor2, 0.16);
}

    return f;
}

export const champGrand: FinishMove = {
    lands: unwarp(UWATE.RUN + GRAND.FLY, grandKeys), done: unwarp(UWATE.RUN + GRAND.FLY, grandKeys) + 0.4, frame: beltThrow,
    beats({ context, fx, t0, t1 })
    {
        const first   = grandT(t0);
        const  second = grandT(t1);

        if (crossed(first, second, UWATE.GRIP - 0.1))
        {
            fx.kick('L', 2);
        }

        if (crossed(first, second, UWATE.WIND))
        {
            fx.dust(fx.at('W', 'foot1'), 6, 0.9);
            fx.react('edge');
        }

        for (let step = UWATE.WIND + 0.15; step < UWATE.RUN; step += 0.17)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('L', 'foot0'), 3, 0.7);
            }
        }

        if (crossed(first, second, UWATE.RUN))
        {
            fx.hit(0.15, 0, 1.15);
            fx.dust(fx.at('L', 'foot1'), 6, 1);
        }

        void context;
    },
};

const EP        = { GRIP: 0.35, WIND: 0.55, RUN: 1.0, WHIRL: 2.0, REL: 2.3, FLY: 1.98, OM: 10, SLOW: 0.4, FREEZE: 0.25 };
const UE: Uwate = { GRIP: EP.GRIP, WIND: EP.WIND, RUN: EP.RUN, turnBy: 1.3, r1: 0.9 };
const EP_LAND   = EP.REL + EP.FLY;

const epicKeys: [number, number][] = (() =>
{
    const s0  = EP.REL + 0.6;
    const  s1 = EP.REL + 1.25;
    const  fz = EP_LAND - 0.03;
    const r0  = s0;
    const  r1 = r0 + (s1 - s0) / EP.SLOW;
    const  r2 = r1 + (fz - s1);

    return [[r0, EP.SLOW], [r1, 1], [r2, 0], [r2 + EP.FREEZE, 1]];
})();
const epicT = (time: number) => warp(time, epicKeys);

function hermite({ p0, v0, p1, v1, time, progress }: { p0: V3; v0: V3; p1: V3; v1: V3; time: number; progress: number }): V3
{
    const u2   = progress * progress;
    const  u3  = u2 * progress;
    const  h00 = 2 * u3 - 3 * u2 + 1;
    const  h10 = u3 - 2 * u2 + progress;
    const  h01 = -2 * u3 + 3 * u2;
    const  h11 = u3 - u2;

    return [0, 1, 2].map(i => h00 * p0[i] + h10 * time * v0[i] + h01 * p1[i] + h11 * time * v1[i]) as V3;
}

const STAMP_UP = pose({ bend: 0.35, head: -0.35, side: -0.4, a0x: 0.5, a1x: 0.5, a0z: 0.5, a1z: 0.5, a0e: 0.5, a1e: 0.5, l1x: 0.6, l1z: 1.35, l1k: 0.6, l0x: 0.2, l0z: 0.3, l0k: 0.35 });
const HAMMER   = pose({ l0x: 0.6, l0z: 0.55, l0k: 1.0, l1x: 0.3, l1z: 0.55, l1k: 0.6, bend: 0.5, head: -0.3, pitch: 0, a0x: 1.4, a0z: 0, a0e: 0.2, a1x: 1.4, a1z: 0, a1e: 0.2 });
const OVERHEAD = pose({ l0x: 0.2, l0z: 0.45, l0k: 0.3, l1x: 0.1, l1z: 0.45, l1k: 0.2, bend: -0.15, head: -0.6, pitch: -0.05, a0x: 2.8, a0z: 0.1, a0e: 0.1, a1x: 2.8, a1z: 0.1, a1e: 0.1 });

function epicState(context: Ctx)
{
    const end        = uwateRun(context, UE.RUN, UE);
    const  position2 = end.P;
    const  om0       = end.om;
    const  Tw        = EP.WHIRL - EP.RUN;
    const aW         = (tau: number) => end.a + om0 * tau + (0.5 * (EP.OM - om0) * tau * tau) / Tw;
    const aEnd       = aW(Tw);
    const  hW        = 1.62 + context.ring.top - 0.6;
    // where he's let go: up beside the champion, a little round on; and where he comes down
    const aRel      = aEnd + 1.25;
    const  pRel: V3 = [position2 + 0.8 * Math.sin(aRel), context.ring.top + 1.75, 0.8 * Math.cos(aRel)];
    const land: At  = { x: position2 - context.lSide * 2.35, z: 0.35, yaw: face(context.w), p: DOWN, air: 0 };

    return { end, P: position2, om0, Tw, aW, aEnd, hW, aRel, pRel, land, pLand: hipsAt(land, context.ring) };
}

function epicFrame(context: Ctx): Frame
{
    const time         = epicT(context.t);
    const  run         = uwateRun(context, time, UE);
    const  { f, W, L } = run;

    if (time < UE.RUN)
    {
        f.cam = { wide: 0.2 * seg(time, 0.5, 1), take: true };

        return f;
    }

    const state       = epicState(context);
    const  { P, end } = state;
    const  spin       = end.spin;
    W.x = P;
    W.z = 0;
    f.hold = 0;
    f.agitate = 1;
    const ring  = (angle: number, radius: number, y: number): V3 => [P + radius * Math.sin(angle), y, radius * Math.cos(angle)];
    const qRun  = toQ(end.L.yaw, end.L.p.pitch, 0);
    const  flat = (first: number) => toQ(first + Math.PI, 0.1, 1.35 * spin);
    const p0    = hipsAt(end.L, context.ring);

    return finishFinishState();

function finishFinishState()
{
if (time < EP.WHIRL)
    {
    // whirled round: his feet off the clay, flung out flat, faster and faster
        const tau     = time - UE.RUN;
        const  angle  = state.aW(tau);
        const  om     = state.om0 + ((EP.OM - state.om0) * tau) / state.Tw;
        const  factor = ease(seg(tau, 0, 0.4));
        const radius  = lerp(end.r, UE.r1, factor);
        const  y      = lerp(p0[1], state.hW, factor) + 0.18 * Math.sin(angle) * seg(tau, 0.3, 1);
        f.lHips = ring(angle, radius, y);
        const other = fromQ(turn(qRun, flat(angle), factor));
        Object.assign(L, { x: f.lHips[0], z: f.lHips[2], yaw: other.yaw, air: 0, p: { ...mixPose(end.L.p, flailing(time), factor), pitch: other.pitch, roll: other.roll } });
        W.yaw = angle + spin * 0.5 * (1 - factor);
        W.p = pivot(mixPose(PIVOT, HAMMER, factor), angle - end.a, 0.18);
        f.grip = [lerp(0.3, 0.7, ease(seg(tau, 0, 0.3))), 1];
        f.cam = { wide: 0.2 + 0.3 * (om / EP.OM), take: true };

        return f;
    }

    // the whirl's end: where he is and how fast he's going
    return finishState();

function finishState()
{
const aE       = state.aEnd;
    const  pW      = ring(aE, UE.r1, state.hW + 0.18 * Math.sin(aE));
    const  vW: V3  = [UE.r1 * EP.OM * Math.cos(aE), 0.18 * EP.OM * Math.cos(aE), -UE.r1 * EP.OM * Math.sin(aE)];
    const vRel: V3 = [(state.pLand[0] - state.pRel[0]) / EP.FLY, (state.pLand[1] - state.pRel[1]) / EP.FLY + 0.5 * 9.8 * EP.FLY, (state.pLand[2] - state.pRel[2]) / EP.FLY];
    const qFlat    = flat(aE);

    if (time < EP.REL)
    {
    // the heave: he dips, and heaves him up over his head, round and up
        const progress = seg(time, EP.WHIRL, EP.REL);
        const  dip     = Math.sin(Math.PI * Math.min(1, progress * 1.6));
        f.lHips = hermite({ p0: pW, v0: vW, p1: state.pRel, v1: vRel, time: EP.REL - EP.WHIRL, progress });
        const first  = Math.atan2(f.lHips[0] - P, f.lHips[2]);
        const angle2 = fromQ(turn(qFlat, toQ(first + Math.PI, -0.3, 0.6 * spin), ease(progress)));
        Object.assign(L, { x: f.lHips[0], z: f.lHips[2], yaw: angle2.yaw, air: 0, p: { ...flailing(time), pitch: angle2.pitch, roll: angle2.roll } });
        W.yaw = first;
        W.p = { ...mixPose(HAMMER, OVERHEAD, ease(progress)), l0k: lerp(HAMMER.l0k, OVERHEAD.l0k, ease(progress)) + 0.5 * dip * (1 - progress), l1k: lerp(HAMMER.l1k, OVERHEAD.l1k, ease(progress)) + 0.5 * dip * (1 - progress) };
        // (his hands opening as he heaves, and he lets go at the top)
        f.grip = progress < EPIC_FRAME_PROGRESS_THRESHOLD ? 1 : lerp(0.92, 0.6, seg(progress, 0.1, 1));
        f.cam = { wide: 0.5, y: 1.0 * progress, take: true };

        return f;
    }

    // up into the dark, tumbling, and down: a gravity arc, slowed at the top (the move's clock), frozen just before he hits
    applyDown();

function applyDown()
{
const progress2 = time - EP.REL;
    const  aR       = Math.atan2(state.pRel[0] - P, state.pRel[2]);
    const qRel      = toQ(aR + Math.PI, -0.3, 0.6 * spin);
    const  qLand    = toQ(state.land.yaw, DOWN.pitch, 0);
    const axis      = new Vector3(Math.cos(aR), 0, -Math.sin(aR));
    const  TURNS    = 2 * TAU;
    f.grip = Math.max(0, 1 - progress2 / 0.08) * 0.6;

    applyFly();

function applyFly()
{
if (progress2 < EP.FLY)
    {
        const factor2 = progress2 / EP.FLY;
        const  qa     = new Quaternion().setFromAxisAngle(axis, TURNS * (1 - factor2));
        const base    = turn(new Quaternion().setFromAxisAngle(axis, -TURNS).multiply(qRel), qLand, ease(factor2));
        const other2  = fromQ(qa.multiply(base));
        f.lHips = fly({ p0: state.pRel, p1: state.pLand, time: EP.FLY, tau: progress2 });
        Object.assign(L, { x: f.lHips[0], z: f.lHips[2], yaw: other2.yaw, air: 0, p: { ...mixPose(flailing(time), DOWN, ease(seg(factor2, 0.6, 1))), pitch: other2.pitch, roll: other2.roll } });
        const up = clamp01((f.lHips[1] - context.ring.top - 1) / 5);
        f.cam = { y: 4.2 * up, wide: 0.5 + 0.35 * up, take: true };
    }
    else
    {
    // the crater: squashed into the clay, a bounce, and still
        const second = progress2 - EP.FLY;
        L.x = state.land.x;
        L.z = state.land.z;
        L.yaw = state.land.yaw;
        L.p = second < EPIC_FRAME_SECOND_THRESHOLD ? { ...DOWN, sq: 1 - 0.38 * Math.sin((second / 0.16) * Math.PI) } : DOWN;

        const chooseAir = (): number =>
        {
            if (second < EPIC_FRAME_SECOND_THRESHOLD)
            {
                return -0.05 * Math.sin((second / 0.16) * Math.PI);
            }

            if (second < EPIC_FRAME_SECOND_THRESHOLD_2)
            {
                return 0.2 * Math.sin(((second - 0.16) / 0.34) * Math.PI);
            }

            return 0;
        };

        L.air = chooseAir();
        f.sink = second < EPIC_FRAME_SECOND_THRESHOLD;
        f.agitate = lerp(1, 0.2, seg(second, 0.3, 0.8));
        f.cam = { wide: 0.45 * (1 - seg(second, 0.3, 0.9)), take: true };
    }
}

    const face2 = Math.atan2(state.land.x - P, state.land.z);
    const  aR2  = aR;
    const  kT   = ease(seg(progress2, 0, 0.5));
    const onBy  = ((face2 - aR2) * spin + 4 * TAU) % TAU;
    W.yaw = aR2 + spin * onBy * kT;
    const up    = ease(seg(progress2, 0.7, EP.FLY - 0.35));
    const  down = easeIn(seg(progress2, EP.FLY - 0.12, EP.FLY));
    W.p = progress2 < EPIC_FRAME_PROGRESS_THRESHOLD_2 ? mixPose(OVERHEAD, SHIKO_LOW, ease(seg(progress2, 0.05, 0.5))) : mixPose(mixPose(SHIKO_LOW, STAMP_UP, up), SHIKO_LOW, down);

    if (progress2 < EPIC_FRAME_PROGRESS_THRESHOLD_2)
    {
        W.p = pivot(W.p, onBy * kT, 0.15);
    }
}

    return f;
}
}
}

export const epic: FinishMove = {
    lands: unwarp(EP_LAND, epicKeys), done: unwarp(EP_LAND, epicKeys) + 0.85, nameAt: EP.REL, frame: epicFrame,
    beats({ context, fx, t0, t1 })
    {
        const first   = epicT(t0);
        const  second = epicT(t1);

        applyHips();

function applyHips()
{
if (crossed(first, second, UE.WIND))
        {
            fx.dust(fx.at('W', 'foot1'), 6, 0.9);
            fx.react('charge');
        }

        for (let step = UE.WIND + 0.15; step < UE.RUN; step += 0.15)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('L', 'foot0'), 3, 0.7);
            }
        }

        // the whirl: off his feet, speed lines, ink flying off him, dust round the champion's feet
        if (crossed(first, second, UE.RUN))
        {
            fx.screen({ lines: 0.6, for: EP.WHIRL - UE.RUN });
            fx.word('WHIRL!', fx.at('W', 'head'), { size: 0.8 });
        }

        for (let step2 = UE.RUN + 0.1; step2 < EP.REL; step2 += 0.09)
        {
            if (crossed(first, second, step2))
            {
                fx.ink(fx.at('L', 'hips'), 3);

                if (Math.round(step2 * 100) % 3 === 0)
                {
                    fx.dust(fx.at('W', 'foot0'), 4, 1.1);
                }
            }
        }

        // the launch: a flash, a knock, and the lines as he goes up
        if (crossed(first, second, EP.REL))
        {
            fx.screen({ lines: 1, flash: 'white', for: 1.2 });
            fx.hit(0.6, 0.6, 1.2);
            fx.react('upset');
            fx.burst(fx.at('L', 'hips'), 1.5);
        }
}

        for (let step3 = EP.REL + 0.05; step3 < EP_LAND; step3 += 0.07)
        {
            if (crossed(first, second, step3))
            {
                fx.ink(fx.at('L', 'hips'), 4);
            }
        }

        // the stamp and the impact frame, frozen; then the crater
        if (crossed(first, second, EP_LAND - 0.04))
        {
            fx.screen({ impact: true, flash: 'black', lines: 1, text: 'SPLAT!', for: EP.FREEZE + 0.2 });
            fx.hit(0.4, 0, 1.3);
        }

        applyHips2();

function applyHips2()
{
if (crossed(t0, t1, unwarp(EP_LAND, epicKeys) - 0.01))
        {
            const at      = fx.at('L', 'hips');
            const  v3: V3 = [at[0], context.ring.top, at[2]];
            fx.ink(v3, 90);
            fx.dust(v3, 60, 3);
            fx.burst(v3, 3.2);
            fx.hit(1.2, 1, 1.6);
            fx.kick('L', 12);
            fx.react('win');

            for (let i = 0; i < BEATS_STEP_COUNT; i++)
            {
                const an = (i / 10) * TAU;
                fx.dust([v3[0] + 1.1 * Math.sin(an), v3[1], v3[2] + 1.1 * Math.cos(an)], 6, 2);
            }

            fx.dust(fx.at('W', 'foot1'), 10, 1.4);
        }
}
    },
};
