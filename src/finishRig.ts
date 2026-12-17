import { BOUT } from './ecs/cellarNumbers';
import { type Object3D, Vector3 } from 'three';
import type { Kind } from './creatures';
import { BOW, FIST, GETUP, LIE, SIT, SQUAT, STAND, sideways, walk } from './poses';
import { ANKLE, mixPose, type Pose, type RikishiModel, SHIN, THIGH } from './rikishi';

export { EPIC_PAY, FINISHER_PAY } from './ecs/cellarNumbers';

const GRIP_STEP_COUNT                = 8;
const AFTERMATH_PROGRESS_THRESHOLD   = 0.6;
const AFTERMATH_PROGRESS_THRESHOLD_2 = 1.25;
const AFTERMATH_PROGRESS_THRESHOLD_3 = 0.4;
const AFTERMATH_PROGRESS_THRESHOLD_4 = 1.2;
const AFTERMATH_VALUE_THRESHOLD      = 3.2;
const AFTERMATH_VALUE_THRESHOLD_2    = 2.9;
const AFTERMATH_VALUE_THRESHOLD_3    = 4.1;
const AFTERMATH_U_THRESHOLD          = 1.9;
const AFTERMATH_U_THRESHOLD_2        = 0.6;
const AFTERMATH_U_THRESHOLD_3        = 1.8;
const AFTERMATH_U_THRESHOLD_4        = 2.3;

export type V3 = [number, number, number];

export interface At { x: number; z: number; yaw: number; p: Pose; air: number }

export const SIZE = 0.92;

export const MARK      = 1.5;
export const CROUCH_AT = 1.15;

const gravity = 9.8;

export const PAY = BOUT.pay;

export const AFTER_MIN = 4.4;

// ---------- small maths ----------
export const clamp01 = (factor: number) => Math.min(1, Math.max(0, factor));
export const lerp    = (first: number, second: number, factor: number) => first + (second - first) * factor;
export const lerpV   = (first: V3, second: V3, factor: number): V3 => [lerp(first[0], second[0], factor), lerp(first[1], second[1], factor), lerp(first[2], second[2], factor)];

export const ease    = (factor: number) => factor * factor * (3 - 2 * factor);
export const easeIn  = (factor: number) => factor * factor;
export const easeOut = (factor: number) => 1 - (1 - factor) * (1 - factor);

export const seg = (time: number, first: number, second: number) => clamp01((time - first) / (second - first));

export const crossed = (t0: number, t1: number, x: number) => t0 < x && t1 >= x;

export const face = (who: number) => (who ? Math.PI / 2 : -Math.PI / 2);

export const yawTo = (first: { x: number; z: number }, second: { x: number; z: number }) => Math.atan2(second.x - first.x, second.z - first.z);

export const at = ({ who, x, pose = STAND, partial = {} }: { who: number; x: number; pose?: Pose; partial?: Partial<At> }): At => ({ x, z: 0, yaw: face(who), p: pose, air: 0, ...partial });

export function fly({ p0, p1, time, tau, group = gravity }: { p0: V3; p1: V3; time: number; tau: number; group?: number }): V3
{
    const factor = tau / time;

    return [lerp(p0[0], p1[0], factor), lerp(p0[1], p1[1], factor) + 0.5 * group * tau * (time - tau), lerp(p0[2], p1[2], factor)];
}

export function flyV({ p0, p1, time, tau, group = gravity }: { p0: V3; p1: V3; time: number; tau: number; group?: number }): V3
{
    return [(p1[0] - p0[0]) / time, (p1[1] - p0[1]) / time + 0.5 * group * (time - 2 * tau), (p1[2] - p0[2]) / time];
}

export const toss = ({ p0, v32, tau, group = gravity }: { p0: V3; v32: V3; tau: number; group?: number }): V3 => [p0[0] + v32[0] * tau, p0[1] + v32[1] * tau - 0.5 * group * tau * tau, p0[2] + v32[2] * tau];

export function warp(time: number, keys: [number, number][])
{
    let out  = 0;
    let at0  = 0;
    let rate = 1;

    for (const [factor, radius] of keys)
    {
        if (time <= factor)
        {
            break;
        }

        out += (factor - at0) * rate;
        at0 = factor;
        rate = radius;
    }

    return out + (time - at0) * rate;
}

export interface Ring { top: number; half: number; r: number; corner: number; ground: (x: number, z?: number) => number }

export function makeRing({ top, half, radius, steps }: { top: number; half: number; radius: number; steps: { out: number; top: number }[] }): Ring
{
    const SLOPE = [[0.05, top], ...steps.map(step => [step.out, step.top]), [steps[steps.length - 1].out + 0.3, 0]];

    const ground = (x: number, z = 0) =>
    {
        const out = Math.max(Math.abs(x), Math.abs(z)) - half;

        if (out <= SLOPE[0][0])
        {
            return top;
        }

        for (let i = 1; i < SLOPE.length; i++)
        {
            const [o0, h0] = SLOPE[i - 1];
            const [o1, h1] = SLOPE[i];

            if (out <= o1)
            {
                return h0 + (h1 - h0) * ((out - o0) / (o1 - o0));
            }
        }

        return 0;
    };

    return { top, half, r: radius, corner: half + 1.15, ground };
}

export interface Ctx {
    // Seconds since the result began (the fight's `pay` phase), real time: bend it with `warp` for slow motion.
    t: number;

    w: 0 | 1; l: 0 | 1;

    lSide: number;

    W0: At; L0: At;

    D: number;

    kind?: Kind;

    slam: number;
    ring: Ring;
    // The winner's and the loser's models: read only (girth, the puffer's `puff`).
    W: RikishiModel; L: RikishiModel;
    // Something a move keeps from one frame to the next (cleared when the result starts).
    keep: Map<string, unknown>;
}

export interface Frame {
    W: At; L: At;

    grip?: number | [number, number];

    hold?: number | [number, number];

    reach?: ['W' | 'L', 0 | 1, V3, number][];

    wHips?: V3; lHips?: V3;

    puff?: number; agitate?: number;

    cam?: { y?: number; wide?: number; take?: boolean };

    sink?: boolean;
}

export interface Fx {
    word(text: string, at: V3, object?: { fill?: string; size?: number; life?: number }): void;
    dust(at: V3, count?: number, big?: number): void;
    burst(at: V3, size?: number): void;

    hit(shake: number, flash?: number, punch?: number): void;
    ink(at: V3, count?: number): void;
    slime(at: V3): void;

    react(factor: 'charge' | 'edge' | 'upset' | 'win' | 'stomp' | 'crouch' | 'bow' | 'billing'): void;

    kick(who: 'W' | 'L', value: number): void;

    at(who: 'W' | 'L', part: 'hips' | 'belly' | 'chest' | 'head' | 'hand0' | 'hand1' | 'foot0' | 'foot1'): V3;

    screen(object: { lines?: number; flash?: 'white' | 'black'; impact?: boolean; text?: string; for: number }): void;
}

export interface FinishMove {

    lands: number;

    hits?: number;

    done:    number;
    // When its name goes up (default 0.6 s): over the ring, or for an epic, across the screen.
    nameAt?: number;

    front?: boolean;

    frame(context: Ctx): Frame;

    beats?(interval: {context: Ctx; fx: Fx; t0: number; t1: number}): void;
}

export function hipsAt(at2: At, ring: Ring): V3
{
    const pose = at2.p;
    let drop   = 0;

    for (const [x, z, factor] of [[pose.l0x, pose.l0z, pose.l0k], [pose.l1x, pose.l1z, pose.l1k]])
    {
        drop = Math.max(drop, (THIGH * Math.cos(x) + SHIN * Math.cos(x - factor)) * Math.cos(z) + ANKLE);
    }

    const height = (drop + (0.21 - drop) * pose.seat) * pose.sq;
    const lx     = -height * Math.sin(pose.roll);
    const ly     = height * Math.cos(pose.roll) * Math.cos(pose.pitch) + pose.up;
    const lz     = height * Math.cos(pose.roll) * Math.sin(pose.pitch);
    const cosine = Math.cos(at2.yaw);
    const sn     = Math.sin(at2.yaw);

    return [at2.x + SIZE * (lx * cosine + lz * sn), ring.ground(at2.x, at2.z) + at2.air + SIZE * ly, at2.z + SIZE * (-lx * sn + lz * cosine)];
}

const BELT_N    = 72;
const beltRound = (rikishiModel: RikishiModel) => Array.from({ length: BELT_N }, (_, i) =>
{
    const angle = (i / BELT_N) * Math.PI * 2;

    return new Vector3(Math.sin(angle) * (0.42 * rikishiModel.girth + 0.03), -0.02, Math.cos(angle) * (0.34 * rikishiModel.girth + 0.03));
});
// ---------- putting them there ----------
const v3 = (vector: Vector3, point: V3) => new Vector3(vector.x + point[0], vector.y + point[1], vector.z + point[2]);

export function place({ rikishiModel, at2, origin, ring, dt }: { rikishiModel: RikishiModel; at2: At; origin: Vector3; ring: Ring; dt: number })
{
    rikishiModel.position.set(origin.x + at2.x, origin.y + ring.ground(at2.x, at2.z) + at2.air, origin.z + at2.z);
    rikishiModel.rotation.set(0, at2.yaw, 0);
    rikishiModel.apply(at2.p, dt);
}

// Moves him (as he is) so that `part` is at `to`.
export function pin(rikishiModel: RikishiModel, part: Object3D, to: Vector3)
{
    rikishiModel.updateMatrixWorld(true);
    rikishiModel.position.add(to.clone().sub(part.getWorldPosition(new Vector3())));
    rikishiModel.updateMatrixWorld(true);
}

const LEAN = 0.5;

const STRETCH = 1.8;

const UPPER  = 0.27;
const FORE   = Math.hypot(0.25, 0.01);
const FORE_D = Math.atan2(0.01, 0.25);

export function reach({ rikishiModel, index: i, target, factor }: { rikishiModel: RikishiModel; index: number; target: Vector3; factor: number })
{
    if (factor <= 0)
    {
        return;
    }

    const start = rikishiModel.arms[i];
    rikishiModel.updateMatrixWorld(true);
    const vector = start.sh.parent!.worldToLocal(target.clone()).sub(start.sh.position);
    const want   = Math.max(Math.abs(UPPER - FORE) + 0.03, vector.length());
    let entry: number;
    let wy: number;
    let wz: number;
    let stretch = 1;

    placeWrap();

    function placeWrap()
    {
        if (want <= UPPER + FORE - 0.02)
        {
            // in reach: the elbow from the distance, |w|² = UPPER² + FORE² + 2·UPPER·FORE·cos(e + FORE_D)
            const ce = (want * want - UPPER * UPPER - FORE * FORE) / (2 * UPPER * FORE);
            entry = Math.max(0, Math.min(Math.PI - 0.05, Math.acos(Math.max(-1, Math.min(1, ce))) - FORE_D));
            wy = -UPPER - 0.25 * Math.cos(entry) + 0.01 * Math.sin(entry);
            wz = 0.25 * Math.sin(entry) + 0.01 * Math.cos(entry);
        }
        else
        {

            entry = 0.12;
            const y0 = -UPPER - 0.25 * Math.cos(entry) + 0.01 * Math.sin(entry);
            wz = 0.25 * Math.sin(entry) + 0.01 * Math.cos(entry);
            stretch = Math.min(STRETCH, Math.sqrt(Math.max(0, want * want - wz * wz)) / -y0);
            wy = y0 * stretch;
        }

        vector.setLength(Math.hypot(wy, wz));
        // the shoulder: out to the side (z), then forward (x)
        const z    = Math.asin(Math.max(-1, Math.min(1, -vector.x / wy)));
        const ax   = Math.atan2(wz, wy * Math.cos(z)) - Math.atan2(vector.z, vector.y);
        const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
        const x0   = start.sh.rotation.x;
        const z0   = start.sh.rotation.z;
        const e0   = start.el.rotation.x;
        start.sh.rotation.set(x0 + wrap(-ax - x0) * factor, 0, z0 + wrap(z - z0) * factor);
        start.el.rotation.x = e0 + (-entry - e0) * factor;
        start.sh.scale.set(1, 1 + (stretch - 1) * factor, 1);
    }
}

export const beltPoints = (rikishiModel: RikishiModel) =>
{
    rikishiModel.updateMatrixWorld(true);

    return beltRound(rikishiModel).map(vector => rikishiModel.hips.localToWorld(vector));
};

export function grip(by: RikishiModel, of: RikishiModel, factor: number | [number, number])
{
    const ks = by.arms.map((_, i) => (typeof factor === 'number' ? factor : factor[i]));

    if (Math.max(...ks) <= 0)
    {
        return;
    }

    of.updateMatrixWorld(true);
    by.updateMatrixWorld(true);
    const pts = beltPoints(of);

    const holds = () =>
    {
        by.updateMatrixWorld(true);
        const mid = by.worldToLocal(of.hips.getWorldPosition(new Vector3())).x;

        return by.arms.map(arm2 =>
        {
            const sh = arm2.sh.getWorldPosition(new Vector3());
            let best = pts[0];
            let bd   = Infinity;

            for (const pt of pts)
            {
                // (his own side: the arm on his +x side holds on to the other's middle's +x side)
                if ((by.worldToLocal(pt.clone()).x - mid) * arm2.s < -0.05)
                {
                    continue;
                }

                const distance = pt.distanceTo(sh);

                if (distance < bd)
                {
                    bd = distance;
                    best = pt;
                }
            }

            return { at: best, d: bd, sh };
        });
    };

    // he leans in over the other to get his hands on it (a hold below his reach, as he stands: he bends to it)
    let height  = holds();
    const arm   = (UPPER + FORE) * STRETCH * by.scale.x * 0.96;
    const base  = by.spine.rotation.x;
    const below = (object: { at: Vector3; sh: Vector3 }) => by.worldToLocal(object.at.clone()).y < by.worldToLocal(object.sh.clone()).y;

    placeSpine();

    // (and he doesn't straighten in a blink when he needn't lean any more: he comes up over a few frames)
    const lean = by.spine.rotation.x - base;
    const was  = leanWas.get(by) ?? 0;

    if (lean < was - 0.06)
    {
        by.spine.rotation.x = base + was - 0.06;
        height = holds();
    }

    leanWas.set(by, by.spine.rotation.x - base);
    by.arms.forEach((_, i) => reach({ rikishiModel: by, index: i, target: height[i].at, factor: ks[i] }));

    function placeSpine()
    {
        for (let index = 0; index < GRIP_STEP_COUNT; index++)
        {
            const short = Math.max(...height.map((object, i) => (ks[i] > 0 && below(object) ? object.d - arm : 0)));

            if (short <= 0)
            {
                break;
            }

            const was = by.spine.rotation.x;
            by.spine.rotation.x = Math.min(was + Math.min(0.15, short * 1.5) * Math.max(...ks), Math.max(was, LEAN));
            const h2 = holds();

            if (Math.max(...h2.map(object => object.d)) >= Math.max(...height.map(object => object.d)))
            {
                by.spine.rotation.x = was;
                break;
            }

            height = h2;
        }
    }
}

const leanWas = new WeakMap<RikishiModel, number>();

export function drive({ frame2, rikishiModel, rikishiModel2, origin, ring, dt }: { frame2: Frame; rikishiModel: RikishiModel; rikishiModel2: RikishiModel; origin: Vector3; ring: Ring; dt: number }): [At, At]
{
    place({ rikishiModel, at2: frame2.W, origin, ring, dt });

    if (frame2.wHips)
    {
        pin(rikishiModel, rikishiModel.hips, v3(origin, frame2.wHips));
    }

    place({ rikishiModel: rikishiModel2, at2: frame2.L, origin, ring, dt });

    if (frame2.lHips)
    {
        pin(rikishiModel2, rikishiModel2.hips, v3(origin, frame2.lHips));
    }

    if (frame2.grip)
    {
        grip(rikishiModel, rikishiModel2, frame2.grip);
    }
    else
    {
        leanWas.delete(rikishiModel);
    }

    if (frame2.hold)
    {
        grip(rikishiModel2, rikishiModel, frame2.hold);
    }
    else
    {
        leanWas.delete(rikishiModel2);
    }

    for (const [who, i, point, factor] of frame2.reach ?? [])
    {
        reach({ rikishiModel: who === 'W' ? rikishiModel : rikishiModel2, index: i, target: v3(origin, point), factor });
    }

    const actual = (rikishiModel3: RikishiModel, at2: At): At =>
    {
        const x = rikishiModel3.position.x - origin.x;
        const z = rikishiModel3.position.z - origin.z;

        return { ...at2, x, z, air: rikishiModel3.position.y - origin.y - ring.ground(x, z) };
    };

    return [actual(rikishiModel, frame2.W), actual(rikishiModel2, frame2.L)];
}

export const DOWN       = LIE;
export const DOWN_FRONT = { ...LIE, pitch: 1.35, seat: 0, l0x: -0.05, l0k: 0.1, l1x: 0.15, l1k: 0.25, a0x: -0.4, a1x: -0.6, head: -0.4 };

export const UP = 1.5;

function walkTo({ at2, from, x, z, factor, crab }: { at2: At; from: At; x: number; z: number; factor: number; crab: boolean })
{
    at2.x = lerp(from.x, x, ease(factor));
    at2.z = lerp(from.z, z, ease(factor));
    at2.p = factor > 0 && factor < 1 ? walk(factor * 18) : STAND;

    if (factor > 0 && factor < 1)
    {
        at2.yaw = yawTo(from, { x, z });
    }

    if (crab && factor > 0 && factor < 1)
    {
        at2.p = sideways(factor * 22);
        at2.yaw = 0;
    }
}

export function aftermath({ context, progress, len, We, Le, front = false }: { context: Ctx; progress: number; len: number; We: At; Le: At; front?: boolean }): [At, At]
{
    const at2: At = { ...We };
    const at3: At = { ...Le };
    // (down as the move left him: on his back, his front, or a crab on his shell, at his own height off the clay)
    const down  = Le.p;
    const crabW = context.kind === 'crab' && context.w === 1;
    const crabL = context.kind === 'crab' && context.l === 1;
    // the loser: down a moment, then sits up, gets his feet under him and pushes himself up
    at3.air = Le.air * (1 - ease(seg(progress, 0.6, 1.0)));

    // (face down, he pushes himself up straight onto his feet; on his back, he sits up first)
    const chooseP = (): Pose =>
    {
        if (progress < AFTERMATH_PROGRESS_THRESHOLD)
        {
            return down;
        }

        if (front)
        {
            if (progress < AFTERMATH_PROGRESS_THRESHOLD_2)
            {
                return mixPose(down, GETUP, ease(seg(progress, 0.6, 1.25)));
            }

            return mixPose(GETUP, STAND, ease(seg(progress, 1.25, UP)));
        }

        if (progress < 1.0)
        {
            return mixPose(down, SIT, ease(seg(progress, 0.6, 1.0)));
        }

        if (progress < AFTERMATH_PROGRESS_THRESHOLD_2)
        {
            return mixPose(SIT, GETUP, ease(seg(progress, 1.0, 1.25)));
        }

        return mixPose(GETUP, STAND, ease(seg(progress, 1.25, UP)));
    };

    at3.p = chooseP();
    // the winner: finds his feet, and raises a fist
    at2.air = We.air * (1 - ease(seg(progress, 0, 0.3)));

    const chooseP2 = (): Pose =>
    {
        if (progress < AFTERMATH_PROGRESS_THRESHOLD_3)
        {
            return mixPose(We.p, STAND, ease(seg(progress, 0, 0.4)));
        }

        if (progress < AFTERMATH_PROGRESS_THRESHOLD_4)
        {
            return mixPose(STAND, FIST, ease(seg(progress, 0.45, 0.7)));
        }

        return mixPose(FIST, STAND, ease(seg(progress, 1.2, UP)));
    };

    at2.p = chooseP2();

    if (progress <= UP)
    {
        return [at2, at3];
    }

    // then back to their marks, the bow, the prize, the corners
    poseRecovery();

    return [at2, at3];

    function poseRecovery()
    {
        const value = 1.7 + (progress - UP) * (5.3 / Math.max(0.6, len - UP));
        const W1    = { ...at2, p: STAND };
        const L1    = { ...at3, p: STAND };
        const wm    = (context.w ? -1 : 1) * MARK;
        const lm    = (context.l ? -1 : 1) * MARK;
        const wc    = (context.w ? -1 : 1) * context.ring.corner;
        const lc    = (context.l ? -1 : 1) * context.ring.corner;
        at2.p = STAND;
        at3.p = STAND;

        applyAt2();

        function applyAt2()
        {
            if (value < AFTERMATH_VALUE_THRESHOLD)
            {
                walkTo({ at2, from: W1, x: wm, z: 0, factor: seg(value, 1.7, 2.9), crab: crabW });
                walkTo({ at2: at3, from: L1, x: lm, z: 0, factor: seg(value, 2.0, 3.2), crab: crabL });

                if (value > AFTERMATH_VALUE_THRESHOLD_2)
                {
                    at2.yaw = face(context.w);
                }

                if (value >= AFTERMATH_VALUE_THRESHOLD)
                {
                    at3.yaw = face(context.l);
                }
            }
            else if (value < AFTERMATH_VALUE_THRESHOLD_3)
            {
                at2.x = wm;
                at3.x = lm;
                at2.z = at3.z = 0;
                at2.yaw = face(context.w);
                at3.yaw = face(context.l);
                const sine = Math.sin(((value - 3.2) / 0.9) * Math.PI);
                at2.p = mixPose(STAND, BOW, sine);
                at3.p = mixPose(STAND, BOW, sine);
            }
            else
            {
                const applyChop = () =>
                {
                    at2.x = wm;
                    at2.z = at3.z = 0;
                    at2.yaw = face(context.w);
                    const u2    = value - 4.1;
                    const count = Math.min(2, Math.max(0, Math.floor((u2 - 0.6) / 0.4)));
                    const chop  = Math.max(0, Math.sin(((u2 - 0.6 - count * 0.4) / 0.35) * Math.PI));
                    at2.p = u2 < AFTERMATH_U_THRESHOLD ? { ...mixPose(STAND, SQUAT, ease(clamp01(u2 / 0.5))), ...(u2 > AFTERMATH_U_THRESHOLD_2 && u2 < AFTERMATH_U_THRESHOLD_3 ? { a0x: 1.25 + chop * 0.2, a0z: [0.45, 0, -0.45][count], a0e: 0.1 } : {}) } : mixPose(SQUAT, STAND, ease(clamp01((u2 - 1.9) / 0.4)));

                    if (u2 > AFTERMATH_U_THRESHOLD_4)
                    {
                        walkTo({ at2, from: { ...at2, x: wm, z: 0 }, x: wc, z: 0, factor: clamp01((u2 - 2.3) / 0.6), crab: crabW });
                    }

                    walkTo({ at2: at3, from: { ...at3, x: lm, z: 0 }, x: lc, z: 0, factor: clamp01(u2 / 1.4), crab: crabL });
                };

                applyChop();
            }
        }
    }
}

export { gravity as G };
