import { ballAt } from '../creatures/ball';
import { type At, at, type Ctx, crossed, ease, easeIn, easeOut, face, type FinishMove, fly, type Frame, hipsAt, lerp, seg, SIZE, type V3, warp } from '../finishRig';
import { BRACE, DRIVE, GRIP, LIE, SHOVE, steps, TIPPED } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';

const REAL_AT_STEP_COUNT                    = 60;
const BOUNCE_SECOND_THRESHOLD               = 0.14;
const HOP_SECOND_THRESHOLD                  = 0.22;
const PUFF_TIME_THRESHOLD                   = 0.45;
const LAST_PUFF_FACTOR_THRESHOLD            = 0.5;
const PUFF_BOUNCE_OTHER_THRESHOLD           = 0.45;
export const BEATS_THRESHOLD                = 0.85;
export const POP_CONTEXT_T_THRESHOLD        = 0.18;
export const BEATS_THRESHOLD_2              = 0.75;
export const BIG_SQUEEZE_OTHER_THRESHOLD    = 0.5;
export const BIG_SQUEEZE_DISTANCE_THRESHOLD = 0.14;
export const EPIC_MOVE_CONTEXT_T_THRESHOLD  = 0.18;
export const EPIC_MOVE_DISTANCE_THRESHOLD   = 0.2;
export const EPIC_MOVE_DISTANCE_THRESHOLD_2 = 0.26;
export const BEATS_STEP_COUNT               = 10;
const fukure                                = (context: Ctx) => (context.w === 1 ? context.W : context.L);
const champ                                 = (context: Ctx) => (context.w === 1 ? context.L : context.W);
const contact                               = (context: Ctx, point: number) => 0.5 * (champ(context).item + fukure(context).item * (1 + 0.32 * point)) * 1.08 * SIZE;

// How blown up he was when the fight ended (kept from the first frame, before the move changes it).
export function puff0(context: Ctx)
{
    let point = context.keep.get('puff0') as number | undefined;

    if (point === undefined)
    {
        point = fukure(context).puff;
        context.keep.set('puff0', point);
    }

    return point;
}

const gap          = (context: Ctx, point: number) => context.D + contact(context, point) - contact(context, puff0(context));
const IN           = 0.85;
const BALL_IN      = 0.74;
export const hugD  = (context: Ctx, point: number, factor = 1) => gap(context, point) * lerp(1, lerp(IN, BALL_IN, point), factor);
export const from0 = (context: Ctx, at2: At, point: Pose) => mixPose(at2.p, point, ease(seg(context.t, 0, 0.18)));

export function realAt(keys: [number, number][], time: number)
{
    let first  = 0;
    let second = 12;

    for (let i = 0; i < REAL_AT_STEP_COUNT; i++)
    {
        const model = (first + second) / 2;

        if (warp(model, keys) < time)
        {
            first = model;
        }
        else
        {
            second = model;
        }
    }

    return second;
}

export const bump = (x: number, len: number) => (x > 0 && x < len ? Math.sin((x / len) * Math.PI) : 0);
export const add  = (v3: V3, second: V3, factor = 1): V3 => [v3[0] + second[0] * factor, v3[1] + second[1] * factor, v3[2] + second[2] * factor];

export function herm({ p0, v0, p1, v1, distance, progress }: { p0: V3; v0: V3; p1: V3; v1: V3; distance: number; progress: number }): V3
{
    const u2  = progress * progress;
    const u3  = u2 * progress;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + progress;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;

    return [0, 1, 2].map(i => p0[i] * h00 + v0[i] * distance * h10 + p1[i] * h01 + v1[i] * distance * h11) as V3;
}

const jetS = (tau: number, te: number) => (tau < te ? tau * tau / 2 - tau ** 3 / (6 * te) : te * te / 3 + (te / 2) * (tau - te));

export const jet = ({ p0, v0, v3, te, tau, group }: { p0: V3; v0: V3; v3: V3; te: number; tau: number; group: number }): V3 =>
{
    const joint = jetS(tau, te);

    return [p0[0] + v0[0] * tau + v3[0] * joint, p0[1] + v0[1] * tau + v3[1] * joint - 0.5 * group * tau * tau, p0[2] + v0[2] * tau + v3[2] * joint];
};

export function jetAim({ p0, p1, v3, te, time, group }: { p0: V3; p1: V3; v3: V3; te: number; time: number; group: number }): V3
{
    const joint = jetS(time, te);

    return [(p1[0] - p0[0] - v3[0] * joint) / time, (p1[1] - p0[1] - v3[1] * joint + 0.5 * group * time * time) / time, (p1[2] - p0[2] - v3[2] * joint) / time];
}

export function jetFit({ p0, p1, v1, te, group }: { p0: V3; p1: V3; v1: V3; te: number; group: number })
{
    const v3: V3  = [p1[0] - p0[0], p1[1] - p0[1] + 0.5 * group * te * te, p1[2] - p0[2]];
    const v32: V3 = [v1[0], v1[1] + group * te, v1[2]];
    const first   = [0, 1, 2].map(i => (6 * (v32[i] * te - v3[i])) / (te * te)) as V3;

    return { a: first, v0: [0, 1, 2].map(i => v32[i] - (first[i] * te) / 2) as V3 };
}

function onBall({ context, hips, yaw, point, side, hy, sq = 1 }: { context: Ctx; hips: V3; yaw: number; point: number; side: number; hy: number; sq?: number }): V3
{
    const item = fukure(context).item;
    const wide = 1 + (1 - sq) * 0.6;
    const cy   = (0.07 + ballAt('up', point)) * SIZE * sq;
    const cz   = ballAt('out', point) * SIZE * wide;
    const rx   = ballAt('wide', point) * item * SIZE * wide;
    const ry   = ballAt('tall', point) * SIZE * sq;
    const rz   = ballAt('deep', point) * item * SIZE * wide;
    const y    = hy - cy;
    const z    = cz + rz * Math.sqrt(Math.max(0.05, 1 - (side / rx) ** 2 - (y / ry) ** 2));
    const cs   = Math.cos(yaw);
    const sn   = Math.sin(yaw);

    return [hips[0] + side * cs + z * sn, hips[1] + hy, hips[2] - side * sn + z * cs];
}

export const BALL              = pose({ bend: 0, head: -0.1, a0x: 0.45, a0z: 1.0, a0e: 0.45, a1x: 0.45, a1z: 1.0, a1e: 0.45, l0x: 0.25, l0z: 0.42, l0k: 0.45, l1x: 0.25, l1z: 0.42, l1k: 0.45 });
const BALL_LOW                 = { ...BALL, l0x: 0.65, l0k: 1.15, l1x: 0.65, l1k: 1.15, head: -0.2 };
export const TUCK              = { ...BALL, l0x: 1.1, l0k: 1.7, l1x: 1.1, l1k: 1.7, a0z: 1.25, a1z: 1.25, a0x: 0.8, a1x: 0.8 };
export const flap              = (point: Pose, time: number, factor = 1): Pose => ({ ...point, a0z: point.a0z + 0.28 * factor * Math.sin(time * 15), a1z: point.a1z + 0.28 * factor * Math.sin(time * 15 + 0.6), a0x: point.a0x + 0.2 * factor * Math.cos(time * 15), a1x: point.a1x + 0.2 * factor * Math.cos(time * 15 + 0.6) });
const PIVOT                    = { ...GRIP, pitch: -0.08, twist: 0.3, bend: 0.45, a0x: 0.8, a0z: 0.85, a0e: 0.5, a1x: 0.8, a1z: 0.85, a1e: 0.5 };
const INHALE                   = { ...PIVOT, twist: 0, bend: 0.05, head: -0.45, sq: 1.05, pitch: -0.06, a0z: 1.1, a1z: 1.1, a0x: 0.6, a1x: 0.6 };
export const LIMP              = pose({ bend: 0.35, head: 0.35, a0x: 0.15, a0z: 0.25, a0e: 0.35, a1x: 0.1, a1z: 0.3, a1e: 0.4, l0x: 0.2, l0z: 0.3, l0k: 0.35, l1x: 0.25, l1z: 0.3, l1k: 0.4 });
export const DANGLE            = { ...LIMP, l0x: 0.35, l0k: 0.6, l1x: 0.15, l1k: 0.35, bend: 0.25 };
export const HUG               = { ...GRIP, l0x: 0.75, l1x: 0.75, l0k: 1.15, l1k: 1.15, l0z: 0.55, l1z: 0.55, bend: 0.5, side: 0, twist: 0 };
export const POWER             = { ...HUG, l0k: 1.4, l1k: 1.4, l0x: 0.95, l1x: 0.95, l0z: 0.7, l1z: 0.7, bend: 0.42 };
export const SPRAWL            = { ...TIPPED, pitch: -1.0, bend: -0.05, head: 0.35, a0x: 2.6, a0z: 1.3, a0e: 0.2, a1x: 2.4, a1z: 1.2, a1e: 0.3, l0x: 1.0, l0k: 0.5, l1x: 0.7, l1k: 0.9, seat: 0.3 };
const ROCKED                   = { ...TIPPED, a0x: 2.1, a0z: 1.1, a0e: 0.3, a1x: 2.2, a1z: 1.1, a1e: 0.3 };
export const THROW             = { ...SHOVE, a0x: 1.9, a1x: 1.9, a0z: 0.1, a1z: 0.1, bend: 0.65 };
export const SPLAT             = { ...LIE, a0z: 1.35, a1z: 1.35, a0x: 1.9, a1x: 1.9, l0z: 0.6, l1z: 0.6 };
export const FLOP              = { ...LIMP, a0x: 2.4, a1x: 2.6, a0z: 0.9, a1z: 1.0, l0x: 0.75, l1x: 0.5, l0k: 0.4, l1k: 0.6, bend: -0.1, head: 0.3 };
export const bounce            = (point: Pose, second: number, sq = 0.16): Pose => (second < BOUNCE_SECOND_THRESHOLD ? { ...point, sq: 1 - sq * Math.sin((second / 0.14) * Math.PI) } : point);
export const hop               = (second: number, height = 0.07) => (second < HOP_SECOND_THRESHOLD ? height * Math.sin((second / 0.22) * Math.PI) : 0);
const LP_K: [number, number][] = [[1.36, 0.35], [1.8, 1]];
const lpT                      = (time: number) => warp(time, LP_K);
const LP                       = { drive: 0.5, turn: 1.15, breath: 1.38, puff: 1.58, fly: 0.55, recoil: 0.08 };
const LP_LAND                  = LP.puff + LP.fly;

function lastPuff(context: Ctx): Frame
{
    const time  = lpT(context.t);
    const scale = -context.lSide;
    const width = context.w;
    const left  = context.l;
    const zk    = 1 - ease(seg(context.t, 0, 0.5));
    const press = lerp(1, IN, ease(seg(context.t, 0, 0.25)));
    // (the straw under his heels; how far apart they are, locked on with him gone soft)
    const environment = scale * (context.ring.r + 0.02);
    const dLow        = gap(context, 0.2) * IN;
    const d32         = gap(context, 0.32) * IN;
    const B0          = environment - scale * dLow;
    const at2         = at({ who: width, x: context.W0.x, pose: GRIP, partial: { z: context.W0.z * zk } });
    const at3         = at({ who: left, x: context.L0.x, pose: DRIVE, partial: { z: context.L0.z * zk } });

    return poseBounce();

    function poseBounce()
    {
        const choosePuff = () =>
        {
            if (time < PUFF_TIME_THRESHOLD)
            {
                return lerp(puff0(context), 0.2, ease(seg(time, 0, 0.45)));
            }

            if (time < LP.breath - 0.16)
            {
                return 0.2;
            }

            if (time < LP.breath)
            {
                return lerp(0.2, 0.32, ease(seg(time, LP.breath - 0.16, LP.breath)));
            }

            return lerp(0.32, 1, easeIn(seg(time, LP.breath, LP.puff)));
        };

        const puff          = choosePuff();
        const frame2: Frame = { W: at2, L: at3, grip: 0, hold: ease(seg(context.t, 0, 0.18)), puff, agitate: 1 };
        // (the champion launched: where from, and where he comes down)
        const Dc            = gap(context, 1) - d32 + 0.04 - LP.recoil;
        const launchP: Pose = { ...ROCKED, pitch: -0.5, bend: 0.15 };
        const launch: At    = { x: B0 + scale * (d32 + Dc), z: 0, yaw: face(left) + scale * Math.PI, p: launchP, air: 0.1 };
        const land: At      = { ...launch, x: scale * 4.95, p: LIE, air: 0 };

        poseDrive();

        return frame2;

        function poseDrive()
        {
            if (time < LP.drive)
            {
                // heels on the straw, giving ground; the air going out of him with the effort
                at2.x = lerp(context.W0.x, environment, ease(time / LP.drive));
                at3.x = at2.x - scale * gap(context, puff) * press;
                at2.p = from0(context, context.W0, { ...BRACE, pitch: -0.1 - 0.05 * Math.sin(time * 13), bend: 0.4 });
                at3.p = from0(context, context.L0, steps(DRIVE, time * 16, 0.12));
            }
            else if (time < LP.turn)
            {
                // the turn: on his heels, the two of them round each other, the champion carried round on his own drive
                const applyMatrix = () =>
                {
                    const ph     = Math.PI * ease(seg(time, LP.drive, LP.turn));
                    const matrix = environment - (scale * dLow) / 2;
                    const ox     = -scale * (dLow / 2) * Math.cos(ph);
                    const oz     = (dLow / 2) * Math.sin(ph);
                    at3.x = matrix + ox;
                    at3.z = oz;
                    at2.x = matrix - ox;
                    at2.z = -oz;
                    at3.yaw = face(left) + scale * ph;
                    at2.yaw = face(width) + scale * ph;
                    at2.p = steps(mixPose(BRACE, PIVOT, ease(seg(time, LP.drive, LP.drive + 0.2))), time * 15, 0.1);
                    at3.p = steps(DRIVE, time * 15 + 1, 0.14);
                };

                applyMatrix();
            }
            else if (time < LP.breath)
            {
                // the champion's heels at the straw now; the puffer takes a breath
                const factor = ease(seg(time, LP.turn, LP.breath));
                at2.x = B0;
                at3.x = B0 + scale * gap(context, puff) * IN;
                at3.yaw = face(left) + scale * Math.PI;
                at2.yaw = face(width) + scale * Math.PI;
                at2.p = mixPose(PIVOT, INHALE, factor);
                at3.p = { ...mixPose(DRIVE, { ...BRACE, bend: 0.6 }, 0.5 * factor), pitch: -0.08 * factor - 0.03 * Math.sin(time * 14) };
            }
            else
            {
                const poseBounceFall = () =>
                {
                    at2.yaw = at3.yaw = face(width) + scale * Math.PI;
                    at3.yaw = face(left) + scale * Math.PI;

                    if (time < LP.puff)
                    {
                        // PUFF! he blows up to the full: the belly swells into the champion and springs him off, the boss rocked back
                        const progress = seg(time, LP.breath, LP.puff);
                        const u2       = progress * progress;
                        at2.x = B0 - scale * LP.recoil * u2;
                        at3.x = B0 + scale * d32 + scale * Dc * u2;
                        at3.air = 0.1 * u2;
                        at3.p = mixPose({ ...mixPose(DRIVE, { ...BRACE, bend: 0.6 }, 0.5), pitch: -0.08 }, launchP, ease(progress));
                        at2.p = mixPose(INHALE, BALL, ease(progress));
                        frame2.hold = 1 - ease(seg(progress, 0, 0.3));
                    }
                    else
                    {
                        // off him, out over the straw, and down on his back off the mound
                        const applyRock = () =>
                        {
                            const second = time - LP.puff;
                            frame2.grip = frame2.hold = 0;
                            at2.x = B0 - scale * (LP.recoil + 0.2 * easeOut(seg(time, LP.puff, LP.puff + 0.45)));
                            const rock = Math.exp(-second * 2.5);
                            at2.p = flap({ ...steps(BALL, second * 16, 0.12 * (1 - seg(second, 0, 0.45))), pitch: -0.12 * Math.sin(second * 9) * rock, roll: 0.08 * Math.sin(second * 7) * rock }, time, rock);

                            if (second < LP.fly)
                            {
                                const factor2 = second / LP.fly;
                                at3.x = lerp(launch.x, land.x, factor2);
                                at3.p = factor2 < LAST_PUFF_FACTOR_THRESHOLD ? mixPose(launchP, SPRAWL, ease(factor2 * 2)) : mixPose(SPRAWL, LIE, ease(factor2 * 2 - 1));
                                frame2.lHips = fly({ p0: hipsAt(launch, context.ring), p1: hipsAt(land, context.ring), time: LP.fly, tau: second });
                            }
                            else
                            {
                                const distance = second - LP.fly;
                                at3.x = land.x;
                                at3.p = bounce(LIE, distance);
                                at3.air = hop(distance);
                            }
                        };

                        applyRock();
                    }
                };

                poseBounceFall();
            }
        }
    }
}

export const tight: FinishMove = {
    lands: realAt(LP_K, LP_LAND), done: realAt(LP_K, LP_LAND) + 0.6, nameAt: 1.45, frame: lastPuff,
    beats({ context, fx, t0, t1 })
    {
        const first  = lpT(t0);
        const second = lpT(t1);

        applyCrossed();

        if (crossed(first, second, LP.puff - 0.03))
        {
            fx.burst(fx.at('L', 'chest'), 1.2);
            fx.kick('L', 4);
            fx.hit(0.25, 0, 1.0);
        }

        if (crossed(first, second, LP.puff + 0.1))
        {
            fx.kick('W', 3);
        }

        void context;

        function applyCrossed()
        {
            for (let x = 0.1; x < LP.drive; x += 0.15)
            {
                if (crossed(first, second, x))
                {
                    fx.dust(fx.at('W', 'foot0'), 3, 0.6);
                    fx.kick('W', 0.8);
                }
            }

            if (crossed(first, second, LP.drive - 0.05))
            {
                fx.react('edge');
            }

            if (crossed(first, second, LP.drive + 0.3))
            {
                fx.dust(fx.at('W', 'foot1'), 5, 0.8);
            }

            if (crossed(first, second, LP.breath + 0.02))
            {
                const v3 = fx.at('W', 'head');
                fx.word('PUFF!', [v3[0], v3[1] + 0.9, v3[2]], { size: 1.3, fill: '#FFE07A' });
                fx.kick('W', 4);
            }
        }
    },
};
export const PB_K: [number, number][] = [[1.5, 0.3], [1.8, 1]];
export const pbT                      = (time: number) => warp(time, PB_K);

export const HOPS = [
    { t0: 0.2, tc: 0.32, t1: 0.58, rise: 0.2, close: 1.0, back: 0.3 },
    { t0: 0.64, tc: 0.8, t1: 1.04, rise: 0.32, close: 0.97, back: 0.3 },
    { t0: 1.12, tc: 1.54, t1: 1.9, rise: 0.75, close: 0.86, back: 0.5 },
];
export const PB      = { fly: 0.6, knock: [0.13, 0.15], last: { t0: 1.96, t1: 2.2, fwd: 0.12 }, settle: 2.45 };
export const PB_LAND = HOPS[2].tc + PB.fly;

export function puffBounce(context: Ctx): Frame
{
    const time          = pbT(context.t);
    const lSide2        = context.lSide;
    const width         = context.w;
    const left          = context.l;
    const ring          = context.ring;
    const zk            = 1 - ease(seg(context.t, 0, 0.4));
    const puff          = lerp(puff0(context), 1, ease(seg(time, 0, 0.2)));
    const touch         = lerp(1, BALL_IN, ease(seg(context.t, 0, 0.2)));
    const G1            = gap(context, 1) * BALL_IN;
    const at2           = at({ who: width, x: context.W0.x, pose: BALL, partial: { z: context.W0.z * zk } });
    const at3           = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: 0, hold: 0, puff, agitate: 1 };
    // the champion: knocked back a step a bounce
    const cX = (time2: number) => context.L0.x + lSide2 * (PB.knock[0] * easeOut(seg(time2, HOPS[0].tc, HOPS[0].tc + 0.32)) + PB.knock[1] * easeOut(seg(time2, HOPS[1].tc, HOPS[1].tc + 0.3)));

    const cP = (time2: number): Pose =>
    {
        const j     = 0.3 * bump(time2 - HOPS[0].tc, 0.4) + 0.38 * bump(time2 - HOPS[1].tc, 0.45);
        const wild  = seg(time2, HOPS[0].tc, HOPS[0].tc + 0.1);
        const point = steps({ ...BRACE, twist: 0, side: 0, bend: 0.5, head: -0.25, pitch: -0.1 - j - 0.05 * Math.sin(time2 * 13) }, (time2 - HOPS[0].tc) * 18, 0.12 * (bump(time2 - HOPS[0].tc, 0.32) + bump(time2 - HOPS[1].tc, 0.3)));
        const arms  = { a0x: 2.2 + Math.sin(time2 * 17) * 0.6, a0z: 1.1, a0e: 0.25, a1x: 2.3 + Math.cos(time2 * 17) * 0.6, a1z: 1.1, a1e: 0.25 };

        return mixPose(point, { ...point, ...arms }, wild);
    };

    // the puffer: where he stands between hops, and his middle in the air
    planBounces();

    return frame2;

    function planBounces()
    {
        const gx: number[] = [context.L0.x - lSide2 * G1];
        const hitAt: V3[]  = [];
        const ground       = (x: number, point: Pose) => hipsAt({ ...at2, x, z: 0, p: point, air: 0 }, ring);
        HOPS.forEach((height, i) =>
        {
            const x = cX(height.tc) - lSide2 * G1 * height.close;
            const y = ground(gx[i], BALL_LOW)[1] + height.rise;
            hitAt.push([x, y, 0]);
            gx.push(x - lSide2 * height.back);
        });
        const lastX = gx[3] + lSide2 * PB.last.fwd;
        at3.x = cX(time);
        at3.p = cP(time);
        let hips: V3 | null = null;
        const i             = HOPS.findIndex(height => time >= height.t0 && time < height.t1);

        applyLast();

        // the champion's hands spread on the ball, till the first bounce knocks them off it
        const factor = ease(seg(context.t, 0, 0.2)) - ease(seg(time, HOPS[0].tc - 0.05, HOPS[0].tc + 0.05));

        applyFly();

        function applyLast()
        {
            if (time < HOPS[0].t0)
            {
                // (a quick waddle in, till his ball's on him)
                at2.x = context.L0.x - lSide2 * gap(context, puff) * touch;
                at2.p = from0(context, context.W0, steps(mixPose(BALL, BALL_LOW, ease(seg(time, 0.08, HOPS[0].t0))), time * 32, 0.16 * (1 - seg(time, 0.12, 0.2))));
            }
            else if (i >= 0)
            {
                // a hop: up into him, and back off him (a bounce: his speed turned round where he hits)
                const applyProgress = () =>
                {
                    const height = HOPS[i];
                    const g0     = ground(gx[i], BALL_LOW);
                    const g1     = ground(gx[i + 1], BALL_LOW);
                    hips = time < height.tc ? fly({ p0: g0, p1: hitAt[i], time: height.tc - height.t0, tau: time - height.t0 }) : fly({ p0: hitAt[i], p1: g1, time: height.t1 - height.tc, tau: time - height.tc });
                    const progress = seg(time, height.t0, height.t1);
                    at2.x = hips[0];
                    at2.p = flap({ ...mixPose(BALL_LOW, TUCK, Math.sin(progress * Math.PI)), sq: 1 + 0.05 * Math.sin(progress * Math.PI), pitch: i === 2 ? 0.35 * Math.sin(progress * Math.PI) : 0 }, time, 0.6);
                };

                applyProgress();
            }
            else if (time < PB.last.t0)
            {
                // down between hops: squashed on the clay, and up again
                const j = HOPS.findIndex((height2, index) => time >= height2.t1 && time < (HOPS[index + 1]?.t0 ?? PB.last.t0));
                at2.x = gx[j + 1];
                at2.p = { ...BALL_LOW, sq: 1 - 0.15 * Math.sin(seg(time, HOPS[j].t1, HOPS[j + 1]?.t0 ?? PB.last.t0) * Math.PI) };
            }
            else if (time < PB.last.t1)
            {
                // and a last little bounce, on the spot
                const progress2 = seg(time, PB.last.t0, PB.last.t1);
                hips = fly({ p0: ground(gx[3], BALL_LOW), p1: ground(lastX, BALL_LOW), time: PB.last.t1 - PB.last.t0, tau: time - PB.last.t0 });
                at2.x = hips[0];
                at2.p = { ...BALL_LOW, sq: 1 + 0.04 * Math.sin(progress2 * Math.PI) };
            }
            else
            {
                at2.x = lastX;
                at2.p = flap(mixPose(BALL_LOW, BALL, ease(seg(time, PB.last.t1, PB.settle))), time, 0.5);
            }

            if (hips)
            {
                frame2.wHips = hips;
            }
        }

        function applyFly()
        {
            if (factor > 0)
            {
                const bh = hips ?? hipsAt(at2, ring);
                const ch = hipsAt(at3, ring);
                frame2.reach = ([0, 1] as const).map(arm => ['L', arm, onBall({ context, hips: bh, yaw: at2.yaw, point: puff, side: (arm ? 1 : -1) * 0.3, hy: ch[1] + 0.45 - bh[1], sq: at2.p.sq }), factor] as ['L', 0 | 1, V3, number]);
            }

            // the last one, down on him: off the mound, onto his back
            const tc = HOPS[2].tc;

            if (time >= tc)
            {
                const launch: At = { ...at3, x: cX(tc), p: cP(tc), z: 0 };
                const land: At   = { ...launch, x: lSide2 * 4.95, p: LIE };
                const second     = time - tc;

                if (second < PB.fly)
                {
                    const other = second / PB.fly;
                    at3.x = lerp(launch.x, land.x, other);
                    at3.p = other < PUFF_BOUNCE_OTHER_THRESHOLD ? mixPose(launch.p, SPRAWL, ease(other / 0.45)) : mixPose(SPRAWL, LIE, ease((other - 0.45) / 0.55));
                    frame2.lHips = fly({ p0: hipsAt(launch, ring), p1: hipsAt(land, ring), time: PB.fly, tau: second });
                }
                else
                {
                    const distance = second - PB.fly;
                    at3.x = land.x;
                    at3.p = bounce(LIE, distance);
                    at3.air = hop(distance);
                }
            }
        }
    }
}
