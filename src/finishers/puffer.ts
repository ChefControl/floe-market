import {
    type At, at, type Ctx, crossed, ease, easeIn, easeOut, face, type FinishMove, fly, type Frame, G, hipsAt,
    lerp, type Ring, seg, SIZE, type V3, warp,
} from '../finishRig';
import { BRACE, DRIVE, GRIP, LIE, LIFT, SHIKO_LOW, SHOVE, shikoUp, steps, teeter, TIPPED } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';

const REAL_AT_STEP_COUNT             = 60;
const BOUNCE_SECOND_THRESHOLD        = 0.14;
const HOP_SECOND_THRESHOLD           = 0.22;
const PUFF_TIME_THRESHOLD            = 0.45;
const LAST_PUFF_FACTOR_THRESHOLD     = 0.5;
const PUFF_BOUNCE_OTHER_THRESHOLD    = 0.45;
const BEATS_THRESHOLD                = 0.85;
const POP_CONTEXT_T_THRESHOLD        = 0.18;
const BEATS_THRESHOLD_2              = 0.75;
const BIG_SQUEEZE_OTHER_THRESHOLD    = 0.5;
const BIG_SQUEEZE_DISTANCE_THRESHOLD = 0.14;
const EPIC_MOVE_CONTEXT_T_THRESHOLD  = 0.18;
const EPIC_MOVE_DISTANCE_THRESHOLD   = 0.2;
const EPIC_MOVE_DISTANCE_THRESHOLD_2 = 0.26;
const BEATS_STEP_COUNT               = 10;

const fukure = (context: Ctx) => (context.w === 1 ? context.W : context.L);
const champ  = (context: Ctx) => (context.w === 1 ? context.L : context.W);

const contact = (context: Ctx, point: number) => 0.5 * (champ(context).item + fukure(context).item * (1 + 0.32 * point)) * 1.08 * SIZE;

// How blown up he was when the fight ended (kept from the first frame, before the move changes it).
function puff0(context: Ctx)
{
    let point = context.keep.get('puff0') as number | undefined;

    if (point === undefined)
    {
        point = fukure(context).puff;
        context.keep.set('puff0', point);
    }

    return point;
}

const gap = (context: Ctx, point: number) => context.D + contact(context, point) - contact(context, puff0(context));

const IN = 0.85;

const BALL_IN = 0.74;

const hugD = (context: Ctx, point: number, factor = 1) => gap(context, point) * lerp(1, lerp(IN, BALL_IN, point), factor);

const from0 = (context: Ctx, at2: At, point: Pose) => mixPose(at2.p, point, ease(seg(context.t, 0, 0.18)));

function realAt(keys: [number, number][], time: number)
{
    let first   = 0;
    let  second = 12;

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

const bump = (x: number, len: number) => (x > 0 && x < len ? Math.sin((x / len) * Math.PI) : 0);
const add  = (v3: V3, second: V3, factor = 1): V3 => [v3[0] + second[0] * factor, v3[1] + second[1] * factor, v3[2] + second[2] * factor];

function herm({ p0, v0, p1, v1, distance, progress }: { p0: V3; v0: V3; p1: V3; v1: V3; distance: number; progress: number }): V3
{
    const u2   = progress * progress;
    const  u3  = u2 * progress;
    const  h00 = 2 * u3 - 3 * u2 + 1;
    const  h10 = u3 - 2 * u2 + progress;
    const  h01 = -2 * u3 + 3 * u2;
    const  h11 = u3 - u2;

    return [0, 1, 2].map(i => p0[i] * h00 + v0[i] * distance * h10 + p1[i] * h01 + v1[i] * distance * h11) as V3;
}

const jetS = (tau: number, te: number) => (tau < te ? tau * tau / 2 - tau ** 3 / (6 * te) : te * te / 3 + (te / 2) * (tau - te));

const jet = ({ p0, v0, v3, te, tau, group }: { p0: V3; v0: V3; v3: V3; te: number; tau: number; group: number }): V3 =>
{
    const joint = jetS(tau, te);

    return [p0[0] + v0[0] * tau + v3[0] * joint, p0[1] + v0[1] * tau + v3[1] * joint - 0.5 * group * tau * tau, p0[2] + v0[2] * tau + v3[2] * joint];
};

function jetAim({ p0, p1, v3, te, time, group }: { p0: V3; p1: V3; v3: V3; te: number; time: number; group: number }): V3
{
    const joint = jetS(time, te);

    return [(p1[0] - p0[0] - v3[0] * joint) / time, (p1[1] - p0[1] - v3[1] * joint + 0.5 * group * time * time) / time, (p1[2] - p0[2] - v3[2] * joint) / time];
}

function jetFit({ p0, p1, v1, te, group }: { p0: V3; p1: V3; v1: V3; te: number; group: number })
{
    const v3: V3   = [p1[0] - p0[0], p1[1] - p0[1] + 0.5 * group * te * te, p1[2] - p0[2]];
    const  v32: V3 = [v1[0], v1[1] + group * te, v1[2]];
    const first    = [0, 1, 2].map(i => (6 * (v32[i] * te - v3[i])) / (te * te)) as V3;

    return { a: first, v0: [0, 1, 2].map(i => v32[i] - (first[i] * te) / 2) as V3 };
}

function onBall({ context, hips, yaw, point, side, hy, sq = 1 }: { context: Ctx; hips: V3; yaw: number; point: number; side: number; hy: number; sq?: number }): V3
{
    const item  = fukure(context).item;
    const  wide = 1 + (1 - sq) * 0.6;
    const cy    = (0.07 + lerp(0.38, 0.6, point)) * SIZE * sq;
    const  cz   = lerp(0.03, 0.06, point) * SIZE * wide;
    const rx    = lerp(0.465, 0.6, point) * item * SIZE * wide;
    const  ry   = lerp(0.52, 0.74, point) * SIZE * sq;
    const  rz   = lerp(0.425, 0.56, point) * item * SIZE * wide;
    const y     = hy - cy;
    const  z    = cz + rz * Math.sqrt(Math.max(0.05, 1 - (side / rx) ** 2 - (y / ry) ** 2));
    const cs    = Math.cos(yaw);
    const  sn   = Math.sin(yaw);

    return [hips[0] + side * cs + z * sn, hips[1] + hy, hips[2] - side * sn + z * cs];
}

const BALL = pose({ bend: 0, head: -0.1, a0x: 0.45, a0z: 1.0, a0e: 0.45, a1x: 0.45, a1z: 1.0, a1e: 0.45, l0x: 0.25, l0z: 0.42, l0k: 0.45, l1x: 0.25, l1z: 0.42, l1k: 0.45 });

const BALL_LOW = { ...BALL, l0x: 0.65, l0k: 1.15, l1x: 0.65, l1k: 1.15, head: -0.2 };

const TUCK = { ...BALL, l0x: 1.1, l0k: 1.7, l1x: 1.1, l1k: 1.7, a0z: 1.25, a1z: 1.25, a0x: 0.8, a1x: 0.8 };

const flap = (point: Pose, time: number, factor = 1): Pose => ({ ...point, a0z: point.a0z + 0.28 * factor * Math.sin(time * 15), a1z: point.a1z + 0.28 * factor * Math.sin(time * 15 + 0.6), a0x: point.a0x + 0.2 * factor * Math.cos(time * 15), a1x: point.a1x + 0.2 * factor * Math.cos(time * 15 + 0.6) });

const PIVOT = { ...GRIP, pitch: -0.08, twist: 0.3, bend: 0.45, a0x: 0.8, a0z: 0.85, a0e: 0.5, a1x: 0.8, a1z: 0.85, a1e: 0.5 };

const INHALE = { ...PIVOT, twist: 0, bend: 0.05, head: -0.45, sq: 1.05, pitch: -0.06, a0z: 1.1, a1z: 1.1, a0x: 0.6, a1x: 0.6 };

const LIMP = pose({ bend: 0.35, head: 0.35, a0x: 0.15, a0z: 0.25, a0e: 0.35, a1x: 0.1, a1z: 0.3, a1e: 0.4, l0x: 0.2, l0z: 0.3, l0k: 0.35, l1x: 0.25, l1z: 0.3, l1k: 0.4 });

const DANGLE = { ...LIMP, l0x: 0.35, l0k: 0.6, l1x: 0.15, l1k: 0.35, bend: 0.25 };

const HUG = { ...GRIP, l0x: 0.75, l1x: 0.75, l0k: 1.15, l1k: 1.15, l0z: 0.55, l1z: 0.55, bend: 0.5, side: 0, twist: 0 };

const POWER = { ...HUG, l0k: 1.4, l1k: 1.4, l0x: 0.95, l1x: 0.95, l0z: 0.7, l1z: 0.7, bend: 0.42 };

const SPRAWL = { ...TIPPED, pitch: -1.0, bend: -0.05, head: 0.35, a0x: 2.6, a0z: 1.3, a0e: 0.2, a1x: 2.4, a1z: 1.2, a1e: 0.3, l0x: 1.0, l0k: 0.5, l1x: 0.7, l1k: 0.9, seat: 0.3 };

const ROCKED = { ...TIPPED, a0x: 2.1, a0z: 1.1, a0e: 0.3, a1x: 2.2, a1z: 1.1, a1e: 0.3 };

const THROW = { ...SHOVE, a0x: 1.9, a1x: 1.9, a0z: 0.1, a1z: 0.1, bend: 0.65 };

const SPLAT = { ...LIE, a0z: 1.35, a1z: 1.35, a0x: 1.9, a1x: 1.9, l0z: 0.6, l1z: 0.6 };

const FLOP = { ...LIMP, a0x: 2.4, a1x: 2.6, a0z: 0.9, a1z: 1.0, l0x: 0.75, l1x: 0.5, l0k: 0.4, l1k: 0.6, bend: -0.1, head: 0.3 };

const bounce = (point: Pose, second: number, sq = 0.16): Pose => (second < BOUNCE_SECOND_THRESHOLD ? { ...point, sq: 1 - sq * Math.sin((second / 0.14) * Math.PI) } : point);
const hop    = (second: number, height = 0.07) => (second < HOP_SECOND_THRESHOLD ? height * Math.sin((second / 0.22) * Math.PI) : 0);

const LP_K: [number, number][] = [[1.36, 0.35], [1.8, 1]];
const lpT                      = (time: number) => warp(time, LP_K);
const LP                       = { drive: 0.5, turn: 1.15, breath: 1.38, puff: 1.58, fly: 0.55, recoil: 0.08 };
const LP_LAND                  = LP.puff + LP.fly;

function lastPuff(context: Ctx): Frame
{
    const time   = lpT(context.t);
    const  scale = -context.lSide;
    const  width = context.w;
    const  left  = context.l;
    const zk     = 1 - ease(seg(context.t, 0, 0.5));
    const  press = lerp(1, IN, ease(seg(context.t, 0, 0.25)));
    // (the straw under his heels; how far apart they are, locked on with him gone soft)
    const environment = scale * (context.ring.r + 0.02);
    const  dLow       = gap(context, 0.2) * IN;
    const  d32        = gap(context, 0.32) * IN;
    const  B0         = environment - scale * dLow;
    const at2         = at({ who: width, x: context.W0.x, pose: GRIP, partial: { z: context.W0.z * zk } });
    const  at3        = at({ who: left, x: context.L0.x, pose: DRIVE, partial: { z: context.L0.z * zk } });

    return finishApplyAt22();

function finishApplyAt22()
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

    applyAt22();

function applyAt22()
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
const ph      = Math.PI * ease(seg(time, LP.drive, LP.turn));
        const  matrix = environment - (scale * dLow) / 2;
        const ox      = -scale * (dLow / 2) * Math.cos(ph);
        const  oz     = (dLow / 2) * Math.sin(ph);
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
        const applyAt32 = () =>
{
at2.yaw = at3.yaw = face(width) + scale * Math.PI;
        at3.yaw = face(left) + scale * Math.PI;

        if (time < LP.puff)
        {
            // PUFF! he blows up to the full: the belly swells into the champion and springs him off, the boss rocked back
            const progress = seg(time, LP.breath, LP.puff);
            const  u2      = progress * progress;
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
applyAt32();
    }
}

    return frame2;
}
}

export const tight: FinishMove = {
    lands: realAt(LP_K, LP_LAND), done: realAt(LP_K, LP_LAND) + 0.6, nameAt: 1.45, frame: lastPuff,
    beats({ context, fx, t0, t1 })
    {
        const first   = lpT(t0);
        const  second = lpT(t1);

        applyCrossed();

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
    },
};

const PB_K: [number, number][] = [[1.5, 0.3], [1.8, 1]];
const pbT                      = (time: number) => warp(time, PB_K);

const HOPS = [
    { t0: 0.2, tc: 0.32, t1: 0.58, rise: 0.2, close: 1.0, back: 0.3 },
    { t0: 0.64, tc: 0.8, t1: 1.04, rise: 0.32, close: 0.97, back: 0.3 },
    { t0: 1.12, tc: 1.54, t1: 1.9, rise: 0.75, close: 0.86, back: 0.5 },
];
const PB      = { fly: 0.6, knock: [0.13, 0.15], last: { t0: 1.96, t1: 2.2, fwd: 0.12 }, settle: 2.45 };
const PB_LAND = HOPS[2].tc + PB.fly;

function puffBounce(context: Ctx): Frame
{
    const time          = pbT(context.t);
    const  lSide2       = context.lSide;
    const  width        = context.w;
    const  left         = context.l;
    const  ring         = context.ring;
    const zk            = 1 - ease(seg(context.t, 0, 0.4));
    const puff          = lerp(puff0(context), 1, ease(seg(time, 0, 0.2)));
    const  touch        = lerp(1, BALL_IN, ease(seg(context.t, 0, 0.2)));
    const  G1           = gap(context, 1) * BALL_IN;
    const at2           = at({ who: width, x: context.W0.x, pose: BALL, partial: { z: context.W0.z * zk } });
    const  at3          = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: 0, hold: 0, puff, agitate: 1 };
    // the champion: knocked back a step a bounce
    const cX = (time2: number) => context.L0.x + lSide2 * (PB.knock[0] * easeOut(seg(time2, HOPS[0].tc, HOPS[0].tc + 0.32)) + PB.knock[1] * easeOut(seg(time2, HOPS[1].tc, HOPS[1].tc + 0.3)));

    const cP = (time2: number): Pose =>
    {
        const j     = 0.3 * bump(time2 - HOPS[0].tc, 0.4) + 0.38 * bump(time2 - HOPS[1].tc, 0.45);
        const  wild = seg(time2, HOPS[0].tc, HOPS[0].tc + 0.1);
        const point = steps({ ...BRACE, twist: 0, side: 0, bend: 0.5, head: -0.25, pitch: -0.1 - j - 0.05 * Math.sin(time2 * 13) }, (time2 - HOPS[0].tc) * 18, 0.12 * (bump(time2 - HOPS[0].tc, 0.32) + bump(time2 - HOPS[1].tc, 0.3)));
        const arms  = { a0x: 2.2 + Math.sin(time2 * 17) * 0.6, a0z: 1.1, a0e: 0.25, a1x: 2.3 + Math.cos(time2 * 17) * 0.6, a1z: 1.1, a1e: 0.25 };

        return mixPose(point, { ...point, ...arms }, wild);
    };

    // the puffer: where he stands between hops, and his middle in the air
    addApplyLast();

function addApplyLast()
{
const gx: number[] = [context.L0.x - lSide2 * G1];
    const hitAt: V3[]  = [];
    const ground       = (x: number, point: Pose) => hipsAt({ ...at2, x, z: 0, p: point, air: 0 }, ring);
    HOPS.forEach((height, i) =>
    {
        const x  = cX(height.tc) - lSide2 * G1 * height.close;
        const  y = ground(gx[i], BALL_LOW)[1] + height.rise;
        hitAt.push([x, y, 0]);
        gx.push(x - lSide2 * height.back);
    });
    const lastX = gx[3] + lSide2 * PB.last.fwd;
    at3.x = cX(time);
    at3.p = cP(time);
    let hips: V3 | null = null;
    const i             = HOPS.findIndex(height => time >= height.t0 && time < height.t1);

    applyLast();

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
        const  g0    = ground(gx[i], BALL_LOW);
        const  g1    = ground(gx[i + 1], BALL_LOW);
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

    // the champion's hands spread on the ball, till the first bounce knocks them off it
    const factor = ease(seg(context.t, 0, 0.2)) - ease(seg(time, HOPS[0].tc - 0.05, HOPS[0].tc + 0.05));

    applyFly();

function applyFly()
{
if (factor > 0)
    {
        const bh  = hips ?? hipsAt(at2, ring);
        const  ch = hipsAt(at3, ring);
        frame2.reach = ([0, 1] as const).map(arm => ['L', arm, onBall({ context, hips: bh, yaw: at2.yaw, point: puff, side: (arm ? 1 : -1) * 0.3, hy: ch[1] + 0.45 - bh[1], sq: at2.p.sq }), factor] as ['L', 0 | 1, V3, number]);
    }

    // the last one, down on him: off the mound, onto his back
    const tc = HOPS[2].tc;

    if (time >= tc)
    {
        const launch: At = { ...at3, x: cX(tc), p: cP(tc), z: 0 };
        const  land: At  = { ...launch, x: lSide2 * 4.95, p: LIE };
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

    return frame2;
}

export const heavy: FinishMove = {
    lands: realAt(PB_K, PB_LAND), done: realAt(PB_K, PB.settle) + 0.25, frame: puffBounce,
    beats({ context, fx, t0, t1 })
    {
        const first   = pbT(t0);
        const  second = pbT(t1);

        if (puff0(context) < BEATS_THRESHOLD && crossed(first, second, 0.05))
        {
            const v3 = fx.at('W', 'head');
            fx.word('PUFF!', [v3[0], v3[1] + 0.8, v3[2]], { size: 1.1, fill: '#FFE07A' });
        }

        HOPS.forEach((height, i) =>
        {
            if (crossed(first, second, height.t0))
            {
                fx.dust(fx.at('W', 'foot0'), 4, 0.7);
            }

            if (crossed(first, second, height.tc))
            {
                const v32 = fx.at('L', 'chest');
                fx.word('POMF!', [v32[0], v32[1] + 0.6, v32[2]], { size: 0.9 + 0.25 * i, fill: '#FFE07A' });
                fx.burst(v32, 0.8 + 0.4 * i);
                fx.kick('L', 3 + 3 * i);
                fx.kick('W', 4);
                fx.hit(0.1 + 0.15 * i, 0, 0.5 + 0.3 * i);

                if (i === 1)
                {
                    fx.react('edge');
                }
            }

            if (crossed(first, second, height.t1))
            {
                fx.dust(fx.at('W', 'foot0'), 6, 0.9);
                fx.dust(fx.at('W', 'foot1'), 6, 0.9);
                fx.kick('W', 3);
            }
        });

        if (crossed(first, second, PB.last.t1))
        {
            fx.dust(fx.at('W', 'foot1'), 4, 0.6);
            fx.kick('W', 2);
        }
    },
};

const PO_K: [number, number][] = [[0.9, 0], [0.97, 1]];
const poT                      = (time: number) => warp(time, PO_K);
const PO                       = { drive: 0.5, pop: 0.9, te: 0.7, fly: 1.1, skid: 0.35, spin: 19, push: [9, 15] as [number, number] };
const PO_LAND                  = PO.pop + PO.fly;

const SQUEEZED = { ...BRACE, bend: 0.35, head: -0.3, pitch: 0.05, a0x: 0.7, a0z: 1.1, a1x: 0.7, a1z: 1.1 };
const LURCH    = { ...DRIVE, bend: 0.85, head: -0.4, a0x: 1.5, a1x: 1.5, a0z: 0.25, a1z: 0.25, a0e: 0.3, a1e: 0.3 };

function popFlight(context: Ctx, rel: At)
{
    const scale = -context.lSide;
    const  ring = context.ring;
    const p0    = hipsAt(rel, ring);
    // (the far corner behind him, past the straw, on the ring's top)
    const aim      = { x: -scale * 2.38, z: -2.28 };
    const dx       = aim.x - p0[0];
    const  dz      = aim.z - p0[2];
    const  dl      = Math.hypot(dx, dz);
    const  height  = [dx / dl, dz / dl];
    const yawAt    = (tau: number) => rel.yaw + PO.spin * (tau < PO.te ? tau - (0.35 * tau * tau) / PO.te : 0.65 * PO.te + 0.3 * (tau - PO.te));
    const land: At = { x: aim.x, z: aim.z, yaw: yawAt(PO.fly), p: SPLAT, air: 0 };
    const p1       = hipsAt(land, ring);
    const  v3: V3  = [height[0] * PO.push[0], PO.push[1], height[1] * PO.push[0]];

    return { p0, p1, a: v3, v0: jetAim({ p0, p1, v3, te: PO.te, time: PO.fly, group: G }), h: height, land, yawAt };
}

function pop(context: Ctx): Frame
{
    const time          = poT(context.t);
    const  scale        = -context.lSide;
    const  width        = context.w;
    const  left         = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const  press        = ease(seg(context.t, 0, 0.25));
    const pk            = Math.max(puff0(context), 0.85);
    const  environment  = scale * (context.ring.r + 0.02);
    const at2           = at({ who: width, x: context.W0.x, pose: BRACE, partial: { z: context.W0.z * zk } });
    const  at3          = at({ who: left, x: context.L0.x, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: ease(seg(context.t, 0.05, 0.32)), hold: 0, agitate: 1 };
    // the drive, and the squeeze
    const sqz    = ease(seg(time, PO.drive, PO.pop - 0.1));
    const  shake = sqz * Math.sin(time * 47) * 0.025;

    const choosePuff2 = () =>
    {
        if (time < PO.drive)
        {
            return lerp(puff0(context), pk, ease(seg(time, 0, 0.45)));
        }

        if (time < PO.pop)
        {
            return pk + shake;
        }

        return pk * (1 - easeOut(seg(time, PO.pop, PO.pop + 0.3)));
    };

    const puff = choosePuff2();
    frame2.puff = puff;
    const wx = (time2: number) => lerp(context.W0.x, environment, ease(seg(time2, 0, PO.drive)));

    applyAt2();

function applyAt2()
{
const relAt = (time2: number): At =>
    {
        const factor = ease(seg(time2, PO.drive, PO.pop - 0.1));

        return { x:   wx(time2) - scale * hugD(context, time2 < PO.drive ? lerp(puff0(context), pk, ease(seg(time2, 0, 0.45))) : pk, lerp(press * 1.1, 1.15, factor)), z:   context.L0.z * zk, yaw: face(left),
            p:   { ...mixPose(flap(steps({ ...DRIVE, a0x: 0.6, a0z: 1.0, a1x: 0.6, a1z: 1.0 }, time2 * 15, 0.1), time2, 0.5), SQUEEZED, factor), sq: 1 + 0.1 * factor }, air: 0 };
    };

    at2.x = wx(time);

    if (time < PO.pop)
    {
    // heels at the straw, his arms round the swelling ball; then he sinks and squeezes, shaking with it
        const at4 = relAt(time);
        at3.x = at4.x;
        at3.z = at4.z;
        at3.p = context.t < POP_CONTEXT_T_THRESHOLD ? mixPose(context.L0.p, at4.p, ease(context.t / 0.18)) : at4.p;
        at2.p = from0(context, context.W0, { ...mixPose({ ...BRACE, twist: 0, side: 0, pitch: -0.05 - 0.03 * Math.sin(time * 13), bend: 0.55 }, HUG, sqz), bend: 0.5 + shake });
    }
    else
    {
    // POP! out of his arms, backwards, the air rushing out of him
        const tau    = time - PO.pop;
        const  rel   = relAt(PO.pop);
        const  fight = popFlight(context, rel);
        frame2.grip = 1 - ease(seg(tau, 0, 0.05));
        const lurch = easeOut(seg(time, PO.pop, PO.pop + 0.45));
        const  back = ease(seg(time, PO.pop + 0.4, PO.pop + 0.9));
        at2.x = wx(PO.pop) - scale * 0.3 * lurch;
        at2.p = mixPose(mixPose(HUG, steps(LURCH, tau * 16, 0.15 * (1 - lurch)), ease(seg(tau, 0, 0.12))), { ...teeter(time), bend: 0.2, l0x: 0.2, l1x: 0.1 }, back);
        at2.p = { ...at2.p, head: at2.p.head - 0.55 * bump(tau, 0.3) };
        at2.yaw = lerp(face(width), Math.atan2(fight.land.x - at2.x, fight.land.z - at2.z), ease(seg(time, PO.pop + 0.5, PO.pop + 1.1)));

        const applyFight = () =>
{
if (tau < PO.fly)
        {
            const factor = tau / PO.fly;
            const  entry = Math.min(tau, PO.te) / PO.te;
            const zig    = tau < PO.te ? 0.45 * Math.sin(tau * 21) * (1 - entry) * (1 - entry) : 0;
            const hp     = jet({ p0: fight.p0, v0: fight.v0, v3: fight.a, te: PO.te, tau, group: G });
            frame2.lHips = [hp[0] - fight.h[1] * zig, hp[1], hp[2] + fight.h[0] * zig];
            at3.x = frame2.lHips[0];
            at3.z = frame2.lHips[2];
            at3.yaw = fight.yawAt(tau);
            const body = mixPose(mixPose(rel.p, FLOP, ease(seg(factor, 0, 0.45))), SPLAT, ease(seg(factor, 0.55, 1)));
            at3.p = { ...body, pitch: lerp(rel.p.pitch, SPLAT.pitch, ease(factor)), roll: 0.45 * Math.sin(tau * 11) * (1 - factor) };
        }
        else
        {
            // flat on his back, skidding on
            const distance = tau - PO.fly;
            const  sk      = 0.28 * easeOut(seg(distance, 0, PO.skid));
            at3.x = fight.land.x + fight.h[0] * sk;
            at3.z = fight.land.z + fight.h[1] * sk;
            at3.yaw = fight.land.yaw;
            at3.p = bounce(SPLAT, distance, 0.25);
            at3.air = hop(distance, 0.05);
        }
};
applyFight();
    }
}

    return frame2;
}

export const champTight: FinishMove = {
    lands: realAt(PO_K, PO_LAND), done: realAt(PO_K, PO_LAND) + 0.55, nameAt: 0.95, frame: pop,
    beats({ context, fx, t0, t1 })
    {
        const first   = poT(t0);
        const  second = poT(t1);

        if (puff0(context) < BEATS_THRESHOLD_2 && crossed(first, second, 0.12))
        {
            const v3 = fx.at('L', 'head');
            fx.word('PUFF!', [v3[0], v3[1] + 0.8, v3[2]], { size: 1.0, fill: '#FFE07A' });
        }

        applyEdge();

function applyEdge()
{
for (let x = 0.1; x < PO.drive; x += 0.15)
        {
            if (crossed(first, second, x))
            {
                fx.dust(fx.at('W', 'foot0'), 3, 0.6);
                fx.kick('W', 0.8);
            }
        }

        if (crossed(first, second, PO.drive))
        {
            fx.react('edge');
        }

        if (context.t >= PO_K[0][0] && t0 < PO_K[0][0])
        {
            const v32 = fx.at('L', 'head');
            fx.word('POP!', [v32[0], v32[1] + 0.7, v32[2]], { size: 1.5, fill: '#FFFFFF', life: 1.0 });
            fx.burst(fx.at('L', 'chest'), 1.6);
            fx.hit(0.3, 0.4, 1.0);
            fx.kick('W', 4);
        }
}

        if (crossed(first, second, PO.pop + 0.04))
        {
            const v33 = fx.at('W', 'head');
            fx.word('PFFFT', [v33[0], v33[1] + 0.5, v33[2]], { size: 0.9, fill: '#F7EFD6', life: 0.9 });
        }

        if (crossed(first, second, PO.pop + 0.5))
        {
            const v34 = fx.at('L', 'head');
            fx.word('PFFFT', [v34[0], v34[1] + 0.4, v34[2]], { size: 0.8, fill: '#F7EFD6', life: 0.8 });
        }

        if (crossed(first, second, PO_LAND + 0.15))
        {
            fx.dust(fx.at('L', 'belly'), 10, 1.2);
        }
    },
};

const BS_K: [number, number][] = [[2.15, 0.45], [2.5, 1]];
const bsT                      = (time: number) => warp(time, BS_K);
const BS                       = { close: 0.35, swell: 0.7, squeeze: 1.4, lift: 1.8, carry: 2.12, heave: 2.4, fly: 0.5, up: 0.38, step: 0.38 };
const BS_LAND                  = BS.heave + BS.fly;

function bigSqueeze(context: Ctx): Frame
{
    const time        = bsT(context.t);
    const  lSide2     = context.lSide;
    const  width      = context.w;
    const  left       = context.l;
    const  ring       = context.ring;
    const zk          = 1 - ease(seg(context.t, 0, 0.5));
    const  press      = ease(seg(context.t, 0, 0.3));
    const environment = lSide2 * (context.ring.r + 0.02);

    const choosePuff3 = () =>
    {
        if (time < BS.close)
        {
            return puff0(context);
        }

        if (time < BS.swell)
        {
            return lerp(puff0(context), 1, easeOut(seg(time, BS.close, BS.swell - 0.05)));
        }

        return 1 - ease(seg(time, BS.swell + 0.05, BS.squeeze - 0.05));
    };

    return finishLift();

function finishLift()
{
const puff          = choosePuff3();
    const at2           = at({ who: width, x: context.W0.x, pose: DRIVE, partial: { z: context.W0.z * zk } });
    const  at3          = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: ease(seg(context.t, 0.04, 0.3)), hold: 0, puff, agitate: time < BS.squeeze ? 1 : 0 };
    const lx            = lerp(context.L0.x, environment, ease(seg(time, 0, BS.close)));
    const carry         = lSide2 * BS.step * ease(seg(time, BS.lift, BS.carry));
    at3.x = lx + carry;
    at2.x = lx + carry - lSide2 * hugD(context, puff, press);
    const lift     = ease(seg(time, BS.lift - 0.28, BS.lift));
    const  sink    = bump(time - (BS.lift - 0.4), 0.16);
    const heldP    = (time2: number): Pose => ({ ...steps({ ...LIFT, pitch: -0.1 }, (time2 - BS.lift) * 14, 0.13 * bump(time2 - BS.lift, BS.carry - BS.lift)) });
    const bossHeld = (time2: number): At => ({ ...at3, x: lx + lSide2 * BS.step * ease(seg(time2, BS.lift, BS.carry)), z: 0, air: BS.up + 0.03 * Math.sin((time2 - BS.lift) * 14), p: DANGLE });

    applyMixPose();

function applyMixPose()
{
if (time < BS.close)
    {
        at2.p = from0(context, context.W0, mixPose(DRIVE, HUG, ease(seg(time, 0, BS.close))));
        at3.p = from0(context, context.L0, { ...BRACE, pitch: -0.1 - 0.04 * Math.sin(time * 13) });
    }
    else if (time < BS.swell)
    {
    // he blows up against it, and the champion braces, his feet working
        const factor = seg(time, BS.close, BS.swell);
        at2.p = steps({ ...HUG, bend: 0.5 + 0.1 * factor }, time * 18, 0.1);
        at3.p = flap(mixPose(BRACE, { ...BALL, a0x: 0.9, a1x: 0.9 }, ease(factor)), time, factor);
    }
    else if (time < BS.squeeze)
    {
    // the squeeze: the air comes out, the champion steps in as the ball goes down, and he goes limp
        const applyShake = () =>
{
const factor2 = ease(seg(time, BS.swell, BS.squeeze));
        const  shake  = Math.sin(time * 41) * 0.03 * (1 - factor2);
        at2.p = { ...steps(HUG, time * 12, 0.08 * (1 - factor2)), bend: 0.55 + shake, l0k: HUG.l0k + 0.15, l1k: HUG.l1k + 0.15 };
        at3.p = { ...mixPose(flap({ ...BALL, a0x: 0.9, a1x: 0.9 }, time, 1 - factor2), LIMP, factor2), sq: 1 + 0.06 * Math.sin(Math.PI * factor2) };
};
applyShake();
    }
    else if (time < BS.lift)
    {
    // sinks under him, and lifts him off his feet
        at2.p = { ...mixPose(HUG, { ...LIFT, pitch: -0.1 }, lift), l0k: lerp(HUG.l0k, LIFT.l0k, lift) + 0.4 * sink, l1k: lerp(HUG.l1k, LIFT.l1k, lift) + 0.4 * sink };
        at3.p = mixPose(LIMP, DANGLE, lift);
        at3.air = BS.up * lift;
    }
    else if (time < BS.carry)
    {
    // a step out to the straw with him
        const applyAt4 = () =>
{
at2.p = heldP(time);
        const at4 = bossHeld(time);
        at3.p = at4.p;
        at3.air = at4.air;
};
applyAt4();
    }
    else
    {
    // the heave: out over the straw, he's let go and turns over onto his back, flat off the mound
        const applyApplyEase = () =>
{
const at5       = bossHeld(BS.carry);
        const  pa       = hipsAt(at5, ring);
        const  land: At = { ...at5, x: lSide2 * 4.95, air: 0, p: LIE };
        const pr: V3    = [pa[0] + lSide2 * 0.4, pa[1] + 0.18, pa[2]];
        const  p1       = hipsAt(land, ring);
        const vr: V3    = [(p1[0] - pr[0]) / BS.fly, (p1[1] - pr[1]) / BS.fly + 0.5 * G * BS.fly, 0];
        const hk        = seg(time, BS.carry, BS.heave);
        at2.x = lx + lSide2 * BS.step - lSide2 * hugD(context, 0) + lSide2 * 0.15 * ease(hk);

        const applyEase = () =>
{
if (time < BS.heave)
        {
            frame2.lHips = herm({ p0: pa, v0: [0, 0, 0], p1: pr, v1: vr, distance: BS.heave - BS.carry, progress: hk });
            at3.x = frame2.lHips[0];
            at3.p = { ...DANGLE, pitch: -0.45 * ease(hk), l0x: 0.35 + 0.5 * hk };
            at2.p = mixPose({ ...LIFT, pitch: -0.1, l0k: LIFT.l0k + 0.3, l1k: LIFT.l1k + 0.3 }, THROW, ease(seg(hk, 0.25, 1)));
            frame2.grip = 1 - ease(seg(hk, 0.3, 0.7));
        }
        else
        {
            const second = time - BS.heave;
            frame2.grip = 0;
            at2.p = mixPose(THROW, teeter(time), ease(seg(second, 0, 0.3)));
            at2.x -= lSide2 * 0.15 * ease(seg(second, 0.4, 0.9));

            if (second < BS.fly)
            {
                const other = second / BS.fly;
                const  from = { ...DANGLE, pitch: -0.45, l0x: 0.85 };
                at3.x = lerp(pr[0], land.x, other);
                at3.p = other < BIG_SQUEEZE_OTHER_THRESHOLD ? mixPose(from, { ...SPRAWL, pitch: -0.9 }, ease(other * 2)) : mixPose({ ...SPRAWL, pitch: -0.9 }, LIE, ease(other * 2 - 1));
                frame2.lHips = fly({ p0: pr, p1, time: BS.fly, tau: second });
            }
            else
            {
                const distance = second - BS.fly;
                at3.x = land.x;
                at3.p = bounce(distance < BIG_SQUEEZE_DISTANCE_THRESHOLD ? LIE : mixPose(LIE, SPLAT, ease(seg(distance, 0.14, 0.4))), distance, 0.25);
                at3.air = hop(distance, 0.05);
            }
        }
};
applyEase();
};
applyApplyEase();
    }
}

    return frame2;
}
}

export const champGrand: FinishMove = {
    lands: realAt(BS_K, BS_LAND), done: realAt(BS_K, BS_LAND) + 0.5, nameAt: 0.9, frame: bigSqueeze,
    beats({ context, fx, t0, t1 })
    {
        const first   = bsT(t0);
        const  second = bsT(t1);

        if (crossed(first, second, BS.close + 0.02))
        {
            const v3 = fx.at('L', 'head');
            fx.word('PUFF!', [v3[0], v3[1] + 0.9, v3[2]], { size: 1.2, fill: '#FFE07A' });
            fx.kick('L', 4);
        }

        if (crossed(first, second, BS.swell + 0.12))
        {
            const v32 = fx.at('L', 'head');
            fx.word('PFFFT', [v32[0], v32[1] + 0.8, v32[2]], { size: 1.2, fill: '#F7EFD6', life: 1.2 });
            fx.react('edge');
        }

        if (crossed(first, second, BS.lift - 0.1))
        {
            fx.kick('W', 2);
            fx.dust(fx.at('W', 'foot0'), 4, 0.7);
        }

        for (const x of [BS.lift + 0.12, BS.lift + 0.26])
        {
            if (crossed(first, second, x))
            {
                fx.dust(fx.at('W', 'foot1'), 4, 0.7);
            }
        }

        if (crossed(first, second, BS.carry + 0.15))
        {
            fx.hit(0, 0, 1.0);
            fx.kick('W', 3);
        }

        void context;
    },
};

const GE = 16;
const EP = { close: 0.3, swell: 0.7, pop: 1.62, te: 1.0, top: 5.3, vTop: 0.9 };

const LIE_Y                     = hipsAt({ x: 0, z: 0, yaw: 0, p: LIE, air: 0 }, { ground: () => 0 } as unknown as Ring)[1];
const EP_DROP                   = (EP.vTop + Math.sqrt(EP.vTop ** 2 + 2 * GE * (EP.top - LIE_Y))) / GE;
const EP_LAND                   = EP.pop + EP.te + EP_DROP;
const EP_K0: [number, number][] = [[EP.pop, 0], [EP.pop + 0.18, 1], [EP.pop + 0.18 + EP.te - 0.05, 0.25], [EP.pop + 0.18 + EP.te - 0.05 + 0.6, 1]];
const EP_LANDR                  = realAt(EP_K0, EP_LAND);
const EP_K: [number, number][]  = [...EP_K0, [EP_LANDR, 0], [EP_LANDR + 0.16, 1]];
const epT                       = (time: number) => warp(time, EP_K);
const SHIELD                    = pose({ bend: -0.1, head: -0.35, a0x: 2.3, a0z: 0.5, a0e: 1.3, a1x: 2.1, a1z: 0.6, a1e: 1.4, l0x: 0.5, l0z: 0.5, l0k: 0.8, l1x: -0.2, l1z: 0.35, l1k: 0.2 });
const LOOK_UP                   = pose({ bend: -0.22, head: -0.75, a0x: 0.3, a0z: 0.4, a0e: 0.4, a1x: 0.3, a1z: 0.4, a1e: 0.4, l0x: 0.3, l0z: 0.5, l0k: 0.5, l1x: 0.3, l1z: 0.5, l1k: 0.5 });

function epicFlight(context: Ctx, rel: At)
{
    const lSide2    = context.lSide;
    const  ring     = context.ring;
    const p0        = hipsAt(rel, ring);
    const  land: At = { x: lSide2 * 5.05, z: 0.25, yaw: face(context.l), p: SPLAT, air: 0 };
    const  p1       = hipsAt(land, ring);
    const pe: V3    = [lSide2 * 4.55, EP.top, 0.15];
    const ve: V3    = [(p1[0] - pe[0]) / EP_DROP, EP.vTop, (p1[2] - pe[2]) / EP_DROP];

    return { p0, p1, pe, ve, land, ...jetFit({ p0, p1: pe, v1: ve, te: EP.te, group: GE }) };
}

function epicMove(context: Ctx): Frame
{
    const time        = epT(context.t);
    const  lSide2     = context.lSide;
    const  width      = context.w;
    const  left       = context.l;
    const zk          = 1 - ease(seg(context.t, 0, 0.4));
    const  press      = ease(seg(context.t, 0, 0.25));
    const environment = lSide2 * (context.ring.r + 0.02);
    const strain      = ease(seg(time, EP.swell, EP.pop));
    const  quiver     = Math.sin(time * 53) * 0.03 * strain;

    const choosePuff4 = () =>
    {
        if (time < EP.close)
        {
            return puff0(context);
        }

        if (time < EP.pop)
        {
            return lerp(puff0(context), 1, easeOut(seg(time, EP.close, EP.swell)));
        }

        return 1 - easeOut(seg(time, EP.pop, EP.pop + EP.te * 0.8));
    };

    const puff          = choosePuff4();
    const at2           = at({ who: width, x: context.W0.x, pose: DRIVE, partial: { z: context.W0.z * zk } });
    const  at3          = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: ease(seg(context.t, 0.03, 0.26)), hold: 0, puff, agitate: 1, cam: { take: true, y: 0.3 * strain, wide: 0.1 * strain } };
    const lx            = lerp(context.L0.x, environment, ease(seg(time, 0, EP.close)));

    const relAt = (time2: number): At =>
    {
        const factor = seg(time2, EP.close, EP.swell);
        const  st    = ease(seg(time2, EP.swell, EP.pop));

        return { ...at3, x: lx, z: 0, air: 0, p: { ...flap(mixPose(BRACE, { ...BALL, a0x: 0.9, a1x: 0.9 }, ease(factor)), time2, factor), sq: 1 + 0.12 * st + Math.sin(time2 * 53) * 0.03 * st } };
    };

    const wAt = (time2: number) => lx - lSide2 * hugD(context, time2 < EP.pop ? lerp(puff0(context), 1, easeOut(seg(time2, EP.close, EP.swell))) : 1, press);

    return finishApplyLegUp();

function finishApplyLegUp()
{
if (time < EP.pop)
    {
    // the hug; he blows up as big as he's ever been; the squeeze, the ball quivering, the champion sunk deep
        const at4 = relAt(time);
        at3.x = at4.x;
        at3.p = context.t < EPIC_MOVE_CONTEXT_T_THRESHOLD ? mixPose(context.L0.p, at4.p, ease(context.t / 0.18)) : at4.p;
        at2.x = wAt(time);
        at2.p = time < EP.swell ? from0(context, context.W0, steps(mixPose(DRIVE, HUG, ease(seg(time, 0, EP.close))), time * 18, 0.1 * seg(time, EP.close, EP.swell))) : { ...mixPose(HUG, POWER, strain), bend: POWER.bend + quiver };

        return frame2;
    }

    // POP: up and away
    const tau    = time - EP.pop;
    const  rel   = relAt(EP.pop);
    const  fight = epicFlight(context, rel);
    frame2.grip = 1 - ease(seg(tau, 0, 0.04));
    // the champion: blown back a step by the jet, staring up after him; then the stamp, landing with him
    const blown = easeOut(seg(tau, 0, 0.45));
    const  up   = ease(seg(tau, 0.3, 0.8));
    at2.x = wAt(EP.pop) - lSide2 * 0.42 * blown;
    applyLegUp();

function applyLegUp()
{
const legUp  = ease(seg(time, EP_LAND - 0.62, EP_LAND - 0.2));
    const  stamp = ease(seg(time, EP_LAND - 0.1, EP_LAND));
    let wp       = mixPose(mixPose(POWER, steps(SHIELD, tau * 16, 0.14 * (1 - blown)), ease(seg(tau, 0, 0.1))), LOOK_UP, up);

    if (legUp > 0)
    {
        wp = mixPose(wp, mixPose(shikoUp(0), SHIKO_LOW, stamp), legUp);
    }

    at2.p = wp;
    const climb = time < EP_LAND ? 1 : 1 - ease(seg(time, EP_LAND, EP_LAND + 0.5));

    if (tau < EP.te)
    {
    // the rocket: flipped head down, the air jetting out of his mouth, spinning, zigzagging up under the beams
        const applyEnv = () =>
{
const entry = tau / EP.te;
        const  env  = (1 - entry) * (1 - entry);
        const  hp   = jet({ p0: fight.p0, v0: fight.v0, v3: fight.a, te: EP.te, tau, group: GE });
        frame2.lHips = [hp[0] + 0.55 * Math.sin(tau * 17) * env, hp[1], hp[2] + 0.75 * Math.sin(tau * 11 + 0.5) * env];
        at3.x = frame2.lHips[0];
        at3.z = frame2.lHips[2];
        at3.yaw = face(left) + 16 * (tau - (0.4 * tau * tau) / EP.te);
        const flip = ease(seg(tau, 0.04, 0.32));
        at3.p = { ...mixPose(rel.p, flap(TUCK, time, 1 - entry), ease(seg(tau, 0, 0.2))), sq: lerp(rel.p.sq, 1.06, entry), pitch: 2.85 * flip + 0.25 * Math.sin(tau * 13) * env, roll: 0.3 * Math.sin(tau * 9) * env };
        frame2.cam = { take: true, y: lerp(0.3, 4.2, ease(seg(tau, 0, 0.7))), wide: lerp(0.1, 0.7, ease(seg(tau, 0, 0.6))) };
};
applyEnv();
    }
    else if (time < EP_LAND)
    {
    // spent: he hangs up there, empty... and drops like a stone, turning over onto his back as he falls
        const applyAt3 = () =>
{
const distance = tau - EP.te;
        const  factor  = distance / EP_DROP;
        frame2.lHips = add(add(fight.pe, fight.ve, distance), [0, -0.5 * GE * distance * distance, 0]);
        at3.x = frame2.lHips[0];
        at3.z = frame2.lHips[2];
        at3.yaw = face(left) + 16 * (EP.te - 0.4 * EP.te) + 1.5 * distance;
        at3.yaw = lerp(at3.yaw, fight.land.yaw + Math.PI * 2 * Math.round((at3.yaw - fight.land.yaw) / (Math.PI * 2)), ease(factor));
        const flat = mixPose({ ...LIMP, a0x: 2.5, a1x: 2.4, a0z: 1.2, a1z: 1.2, l0x: 0.9, l1x: 1.1 }, SPLAT, ease(seg(factor, 0.5, 1)));
        at3.p = { ...flat, pitch: lerp(2.85, 2 * Math.PI + SPLAT.pitch, ease(seg(factor, 0.0, 0.85))), seat: lerp(0.3, 1, ease(seg(factor, 0.4, 1))) };
        const hy = frame2.lHips[1] - 0.6;
        frame2.cam = { take: true, y: Math.max(0.6, Math.min(4.4, hy * 0.85)), wide: lerp(0.7, 0.45, ease(factor)) };
};
applyAt3();
    }
    else
    {
    // into the floor: flat in a crater, squashed, a little bounce
        const distance2 = time - EP_LAND;
        at3.x = fight.land.x;
        at3.z = fight.land.z;
        at3.yaw = fight.land.yaw;
        at3.p = distance2 < EPIC_MOVE_DISTANCE_THRESHOLD ? { ...SPLAT, sq: 1 - 0.3 * Math.sin((distance2 / 0.2) * Math.PI) } : SPLAT;
        at3.air = distance2 < EPIC_MOVE_DISTANCE_THRESHOLD_2 ? 0.06 * Math.sin((distance2 / 0.26) * Math.PI) * (distance2 > EPIC_MOVE_DISTANCE_THRESHOLD ? 1 : 0.3) : 0;
        frame2.cam = { take: true, y: 0.6 * climb, wide: 0.45 * climb };
    }
}

    return frame2;
}
}

export const epic: FinishMove = {
    lands: EP_LANDR, done: EP_LANDR + 0.16 + 0.95, nameAt: EP.pop + 0.06, frame: epicMove,
    beats({ context, fx, t0, t1 })
    {
        const first   = epT(t0);
        const  second = epT(t1);

        applyHead();

function applyHead()
{
if (crossed(first, second, EP.close + 0.02))
        {
            const v3 = fx.at('L', 'head');
            fx.word('PUFF!', [v3[0], v3[1] + 1.0, v3[2]], { size: 1.5, fill: '#FFE07A' });
            fx.kick('L', 6);
            fx.hit(0.15, 0, 0.6);
        }

        if (crossed(first, second, EP.swell + 0.1))
        {
            fx.screen({ lines: 0.45, for: 0.9 });
            fx.burst(fx.at('W', 'chest'), 0.9);
            fx.react('edge');
        }

        for (const x of [EP.swell + 0.35, EP.swell + 0.6, EP.swell + 0.8])
        {
            if (crossed(first, second, x))
            {
                fx.kick('L', 3);
                fx.dust(fx.at('W', 'foot0'), 4, 0.8);
            }
        }

        // the POP, frozen: an impact frame
        if (context.t >= EP.pop && t0 < EP.pop)
        {
            const v32 = fx.at('L', 'head');
            fx.screen({ impact: true, flash: 'white', lines: 1, for: 0.9 });
            fx.word('POP!', [v32[0], v32[1] + 0.8, v32[2]], { size: 2.0, fill: '#FFFFFF', life: 1.2 });
            fx.burst(fx.at('L', 'chest'), 2.4);
            fx.hit(0.6, 0.8, 1.3);
            fx.dust(fx.at('W', 'foot0'), 14, 1.6);
        }
}

        if (crossed(first, second, EP.pop + 0.25))
        {
            const v33 = fx.at('L', 'head');
            fx.word('PFFFT', [v33[0], v33[1] - 0.4, v33[2]], { size: 1.3, fill: '#F7EFD6', life: 1.0 });
            fx.react('charge');
        }

        if (crossed(first, second, EP.pop + EP.te - 0.02))
        {
            const v34 = fx.at('L', 'head');
            fx.word('pfft...', [v34[0], v34[1] + 0.3, v34[2]], { size: 0.7, fill: '#F7EFD6', life: 1.2 });
        }

        if (crossed(first, second, EP.pop + EP.te + EP_DROP * 0.55))
        {
            fx.screen({ lines: 1, for: 0.5 });
        }

        applyBelly();

function applyBelly()
{
if (context.t >= EP_LANDR && t0 < EP_LANDR)
        {
            const v35      = fx.at('L', 'belly');
            const  v36: V3 = [v35[0], 0.05, v35[2]];
            fx.screen({ impact: true, flash: 'white', lines: 1, for: 0.7 });
            fx.hit(1.2, 1, 1.6);
            fx.burst(v36, 3);
            fx.dust(v36, 60, 3.2);
            fx.kick('L', 12);
            fx.react('win');

            for (let i = 0; i < BEATS_STEP_COUNT; i++)
            {
                const radius = 1.3;
                const  angle = (i / 10) * Math.PI * 2;
                fx.dust([v36[0] + Math.cos(angle) * radius, 0.05, v36[2] + Math.sin(angle) * radius], 6, 1.6);
            }

            fx.dust(fx.at('W', 'foot0'), 12, 1.4);
        }
}
    },
};
