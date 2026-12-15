import {
    at, clamp01, crossed, DOWN_FRONT, ease, easeIn, easeOut, type At, type Ctx, face, type FinishMove, fly, flyV, type Frame,
    G, hipsAt, lerp, lerpV, seg, type V3, warp, yawTo,
} from '../finishRig';
import { BRACE, CHARGE, DRIVE, GETUP, GRIP, LIE, SHIKO_LOW, shikoUp, STAND, STANDOFF, steps, teeter, walk } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';

const ESCAPE_FACTOR_THRESHOLD       = 0.15;
const COIL_FACTOR_THRESHOLD         = 0.5;
const ESCAPE_FACTOR_THRESHOLD_2     = 0.6;
const BEATS_SCALE_THRESHOLD         = 0.3;
const BEATS_THRESHOLD               = 0.09;
const QUAKE_FACTOR_THRESHOLD        = 0.7;
const QUAKE_TIME_THRESHOLD          = 1.8;
const QUAKE_TIME_THRESHOLD_2        = 2.4;
const QUAKE_FACTOR_THRESHOLD_2      = 0.55;
const BEATS_CONTEXT_T_THRESHOLD     = 1.28;
const BEATS_T_THRESHOLD             = 1.28;
const BEATS_STEP_COUNT              = 12;
const BEATS_THRESHOLD_2             = 0.1;
const BOMB_FACTOR_THRESHOLD         = 0.7;
const BOMB_FACTOR_THRESHOLD_2       = 0.5;
const BOMB_FACTOR_THRESHOLD_3       = 0.12;
const BOMB_FACTOR_THRESHOLD_4       = 0.55;
const BOMB_FACTOR_THRESHOLD_5       = 0.08;
const BEATS_SCALE_THRESHOLD_2       = 0.7;
const EPIC_FRAME_FACTOR_THRESHOLD   = 0.72;
const EPIC_FRAME_FACTOR_THRESHOLD_2 = 0.6;
const EPIC_FRAME_FACTOR_THRESHOLD_3 = 0.06;
const EPIC_FRAME_FACTOR_THRESHOLD_4 = 0.3;
const BEATS_SCALE_THRESHOLD_3       = 0.15;
const BEATS_SCALE_THRESHOLD_4       = 0.25;
const BEATS_STEP_COUNT_2            = 10;

function herm({ p0, p1, v0, v1, dur, factor }: { p0: number; p1: number; v0: number; v1: number; dur: number; factor: number })
{
    const k2  = factor * factor;
    const  k3 = k2 * factor;

    return (2 * k3 - 3 * k2 + 1) * p0 + (k3 - 2 * k2 + factor) * v0 * dur + (-2 * k3 + 3 * k2) * p1 + (k3 - k2) * v1 * dur;
}

function realAt(keys: [number, number][], time: number)
{
    let out   = 0;
    let  at0  = 0;
    let  rate = 1;

    for (const [factor, radius] of keys)
    {
        if (out + (factor - at0) * rate >= time)
        {
            break;
        }

        out += (factor - at0) * rate;
        at0 = factor;
        rate = radius;
    }

    return at0 + (time - out) / rate;
}

const hop = (progress: number, distance: number) => (progress > 0 && progress < distance ? 0.5 * G * progress * (distance - progress) : 0);

function bez(point: [number, number][], factor: number): [number, number]
{
    const first     = (1 - factor) ** 3;
    const  second   = 3 * (1 - factor) ** 2 * factor;
    const  color    = 3 * (1 - factor) * factor * factor;
    const  distance = factor ** 3;

    return [first * point[0][0] + second * point[1][0] + color * point[2][0] + distance * point[3][0], first * point[0][1] + second * point[1][1] + color * point[2][1] + distance * point[3][1]];
}

// An angle brought to within half a turn of `ref` (so a turn goes on round, not back).
const near = (first: number, ref: number) => first + 2 * Math.PI * Math.round((ref - first) / (2 * Math.PI));

const squash  = (second: number, distance = 0.16, factor = 0.16) => (second < distance ? 1 - factor * Math.sin((second / distance) * Math.PI) : 1);
const rebound = (second: number, height = 0.07, distance = 0.22) => (second < distance ? height * Math.sin((second / distance) * Math.PI) : 0);

const SLITHER = pose({ l0x: 0.85, l0z: 0.5, l0k: 1.25, l1x: 0.85, l1z: 0.5, l1k: 1.25, bend: 0.8, head: -0.5, a0x: 0.95, a0z: 0.3, a0e: 0.7, a1x: 0.95, a1z: 0.3, a1e: 0.7 });

const BUMP = pose({ l0x: 0.75, l0z: 0.35, l0k: 0.9, l1x: -0.4, l1z: 0.3, l1k: 0.2, bend: 0.25, head: -0.25, pitch: 0.12, a0x: 1.3, a1x: 1.3, a0z: -0.1, a1z: -0.1, a0e: 0.6, a1e: 0.6 });

const LURCH = { ...DRIVE, bend: 0.95, pitch: 0.14, head: -0.35, a0x: 1.75, a1x: 1.65, a0z: -0.15, a1z: -0.05, a0e: 0.15, a1e: 0.25 };

const teeterF = (first: number) => ({ ...teeter(first), pitch: 0.1 + 0.05 * Math.sin(first * 9), head: -0.1 });

const PRONE      = { ...DOWN_FRONT, pitch: Math.PI / 2, l0x: -0.05, l1x: 0.15, l0k: 0.3, l1k: 0.5 };
const  PRONE_AIR = 0.26;

const DIVE = { ...DOWN_FRONT, pitch: 0.8, seat: 0.4, a0x: 2.6, a1x: 2.5, a0z: 0.5, a1z: 0.5, a0e: 0.2, a1e: 0.2, head: 0.3, l0x: 0.2, l1x: -0.1, l0k: 0.3, l1k: 0.5 };

const LEGUP = { ...shikoUp(1), l1z: 1.45, l1x: 0.65, a0x: 0.3, a1x: 0.3, a0z: 0.75, a1z: 0.75 };

const shaken = (first: number, factor: number) =>
{
    const sine = Math.sin(first * 13);

    return pose({ bend:  0.22, head:  0.2, pitch: -0.1 - 0.05 * Math.sin(first * 7), a0x:   2.3 + 0.6 * Math.sin(first * 16), a0z:   1.0, a0e:   0.3, a1x:   2.3 + 0.6 * Math.cos(first * 16), a1z:   1.0, a1e:   0.3,
        l0x:   0.25 + 0.35 * sine * factor, l0z:   0.3, l0k:   0.35 + 0.3 * Math.max(0, sine), l1x:   0.25 - 0.35 * sine * factor, l1z:   0.3, l1k:   0.35 + 0.3 * Math.max(0, -sine) });
};

const FALLB = { ...LIE, pitch: -0.75, seat: 0.4, a0x: 2.7, a1x: 2.5, a0z: 0.8, a1z: 0.8, l0x: 0.7, l1x: 0.4, l0k: 0.3, l1k: 0.5, head: 0.1 };

const HELD = { ...GRIP, pitch: -0.1, l0x: 0.45, l1x: 0.45, l0k: 0.75, l1k: 0.75, bend: 0.62, side: 0, twist: 0 };

const SUNK = { ...HELD, l0x: 0.75, l1x: 0.75, l0k: 1.25, l1k: 1.25, bend: 0.62, pitch: -0.06 };

const TWIST = { ...SUNK, twist: 0.55, side: -0.25, bend: 0.75, head: -0.4 };

const STOOD = { ...STAND, l0z: 0.3, l1z: 0.3, a0x: 2.95, a0z: 0.12, a0e: 0.15, bend: -0.04, head: 0.15 };
const OVER  = { ...GETUP, bend: 0.75, head: -0.35, pitch: 0.1, a0x: 1.2, a0z: 0.1, a0e: 0.3, a1x: 0.4, a1z: 0.3, a1e: 0.6 };

const WINDUP = pose({ l0x: 0.5, l0z: 0.5, l0k: 1.0, l1x: 0.5, l1z: 0.5, l1k: 1.0, bend: -0.22, head: 0.1, pitch: -0.08, a0x: -0.55, a0z: 0.6, a0e: 0.3, a1x: -0.55, a1z: 0.6, a1e: 0.3 });

const BOMB = pose({ l0x: 0.85, l0z: 0.35, l0k: 0.7, l1x: -0.5, l1z: 0.3, l1k: 0.1, bend: -0.3, head: -0.1, pitch: 0.2, a0x: -0.35, a0z: 1.0, a0e: 0.2, a1x: -0.35, a1z: 1.0, a1e: 0.2 });

const BOMBED = { ...BRACE, bend: 0.85, head: -0.5, a0x: 1.5, a1x: 1.5, a0z: 0.2, a1z: 0.2, a0e: 0.3, a1e: 0.3, l0x: 0.5, l1x: 0.5 };

const FOLDED = { ...LIE, pitch: -0.6, seat: 0.3, bend: 0.7, head: -0.3, l0x: 1.5, l1x: 1.3, l0k: 0.35, l1k: 0.5, a0x: 1.7, a1x: 1.5, a0z: 0.6, a1z: 0.6, a0e: 0.3, a1e: 0.3 };

const FLAT = { ...LIE, pitch: -Math.PI / 2, bend: 0, head: 0.25, l0x: 0.45, l0z: 0.65, l0k: 0.2, l1x: 0.45, l1z: 0.65, l1k: 0.2, a0x: 1.6, a0z: 1.35, a0e: 0.2, a1x: 1.6, a1z: 1.35, a1e: 0.2 };

const POSED = pose({ l0x: 0.55, l0z: 0.65, l0k: 0.95, l1x: 0.55, l1z: 0.65, l1k: 0.95, bend: 0.35, head: -0.15, a0x: 0.95, a0z: 0.95, a0e: 0.35, a1x: 0.95, a1z: 0.95, a1e: 0.35 });

const backstep = (ph: number) => ({ ...walk(-ph, 0.38), bend: 0.4, head: -0.2, l0k: 0.5 + 0.4 * Math.max(0, Math.sin(-ph)), l1k: 0.5 + 0.4 * Math.max(0, -Math.sin(-ph)) });

const run = (ph: number) =>
{
    const sine = Math.sin(ph);

    return { ...CHARGE, l0x: 0.35 + 0.55 * sine, l0k: 0.5 + 0.6 * Math.max(0, sine), l1x: 0.35 - 0.55 * sine, l1k: 0.5 + 0.6 * Math.max(0, -sine), a0x: 0.6 - 0.5 * sine, a1x: 0.6 + 0.5 * sine, a0z: 0.5, a1z: 0.5, a0e: 0.8, a1e: 0.8, bend: 0.55, head: -0.35 };
};

const EE: [number, number][] = [[0.45, 0.5], [1.05, 1], [1.78, 0.4], [2.08, 1]];
const tauE                   = (time: number) => warp(time, EE);

const SLIP0      = 0.45;
const  SLIP1     = 0.75;
const  AT_STRAW  = 1.1;
const  SET       = 1.42;
const  BUMPED    = 1.54;
const  DOWN_E    = 1.92;
const  ROLL_OVER = 0.3;

function escape(context: Ctx): Frame
{
    const time          = tauE(context.t);
    const  object       = -context.lSide;
    const  distance     = context.D * 0.8;
    const  width        = context.w;
    const  left         = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const at4           = at({ who: width, x: context.W0.x, pose: BRACE, partial: { z: context.W0.z * zk } });
    const  at5          = at({ who: left, x: context.L0.x, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at4, L: at5, grip: 1, hold: 1, agitate: 0.4 };
    // the champion's path: driving, the lurch into nothing (accelerating), the stumble to the straw
    const xA  = context.W0.x + object * 0.04;
    const  xB = xA - object * distance + object * 0.32;
    const  xS = object * (context.ring.r - 0.42);

    const lx = (time2: number) =>
    {
        if (time2 < SLIP0)
        {
            return xA - object * distance + object * 0.02 * ease(time2 / SLIP0);
        }

        if (time2 < SLIP1)
        {
            return xA - object * distance + object * 0.02 + object * 0.3 * easeIn(seg(time2, SLIP0, SLIP1));
        }

        if (time2 < AT_STRAW)
        {
            return herm({ p0: xB, p1: xS, v0: object * 2.0, v1: 0, dur: AT_STRAW - SLIP1, factor: seg(time2, SLIP1, AT_STRAW) });
        }

        return xS;
    };

    // the catfish's: his heels to the straw, the slip aside, round behind the champion and in
    const xCon                     = xS - object * 1.0;
    const  xSet                    = xCon - object * 0.22;
    const path: [number, number][] = [[xA - object * 0.04, 0.95], [xA - object * 0.4, 1.25], [xSet - object * 0.1, 1.0], [xSet, 0.18]];

    applyEase();

function applyEase()
{
if (time < SLIP0)
    {
    // heels on his straw, giving nothing; the champion's hands slipping on his belt already
        const factor = time / SLIP0;
        at4.x = context.W0.x + object * 0.04 * ease(factor);
        at5.x = lx(time);
        at4.p = { ...HELD, pitch: -0.1 - 0.04 * Math.sin(time * 13) };
        at5.p = steps(DRIVE, time * 16, 0.12);
    }
    else if (time < SLIP1)
    {

        const factor2 = seg(time, SLIP0, SLIP1);
        at4.x = xA - object * 0.04 * ease(factor2);
        at4.z = 0.95 * ease(factor2);
        at4.yaw = face(width) - object * 0.75 * ease(factor2);
        at4.p = mixPose(HELD, SLITHER, ease(factor2));
        at5.x = lx(time);
        at5.p = mixPose(steps(DRIVE, time * 16, 0.12), LURCH, ease(factor2));
        frame2.grip = 1 - ease(seg(factor2, 0, 0.45));
        frame2.hold = [1 - ease(seg(factor2, 0.2, 0.5)), 1 - ease(seg(factor2, 0.4, 0.75))];
    }
    else
    {
        const applyApplyApplySeg3 = () =>
{
frame2.grip = 0;
        frame2.hold = 0;
        at5.x = lx(time);

        // the champion: the stumble to the straw, then windmilling over it
        if (time < AT_STRAW)
        {
            const factor3 = seg(time, SLIP1, AT_STRAW);
            at5.p = mixPose({ ...walk(time * 24, 0.5), pitch: 0.12, bend: 0.65, a0x: 1.9, a1x: 2.1, a0z: 0.6, a1z: 0.6 }, teeterF(time), ease(factor3));

            if (factor3 < ESCAPE_FACTOR_THRESHOLD)
            {
                at5.p = mixPose(LURCH, at5.p, factor3 / 0.15);
            }
        }
        else if (time < BUMPED)
        {
            at5.p = teeterF(time);
        }

        // the catfish: round behind him, low and quick on his slime, facing him all the way; set, then the bump
        const applyApplySeg3 = () =>
{
const applySeg3 = () =>
{
if (time < SET)
        {
            const factor4 = seg(time, SLIP1, SET);
            const  [x, z] = bez(path, 0.5 * (factor4 + ease(factor4)));
            at4.x = x;
            at4.z = z;
            at4.p = steps(SLITHER, time * 30, 0.14);
        }
        else if (time < BUMPED)
        {
            const factor5 = seg(time, SET, BUMPED);
            const  coil   = Math.sin(Math.PI * seg(factor5, 0, 0.5)) * (factor5 < COIL_FACTOR_THRESHOLD ? 1 : 0);
            at4.x = lerp(xSet, xCon, easeIn(seg(factor5, 0.35, 1)));
            at4.z = lerp(0.18, 0.04, ease(factor5));
            at4.p = mixPose({ ...SLITHER, l0k: SLITHER.l0k + 0.3 * coil, l1k: SLITHER.l1k + 0.3 * coil }, BUMP, ease(seg(factor5, 0.35, 1)));
            frame2.grip = ease(seg(factor5, 0.5, 0.95));
        }
        else
        {
            // the bump's follow-through: on a step after him, catching his balance at the straw, then standing over him
            const factor6 = seg(time, BUMPED, BUMPED + 0.5);
            at4.x = xCon + object * 0.3 * easeOut(factor6);
            at4.z = 0.04;
            at4.p = mixPose(BUMP, factor6 < ESCAPE_FACTOR_THRESHOLD_2 ? { ...teeter(time), bend: 0.4 } : STAND, ease(seg(factor6, 0.2, 1)));

            if (factor6 >= ESCAPE_FACTOR_THRESHOLD_2)
            {
                at4.p = mixPose({ ...teeter(BUMPED + 0.3), bend: 0.4 }, STAND, ease(seg(time, BUMPED + 0.3, BUMPED + 0.9)));
            }

            frame2.grip = 1 - ease(seg(time, BUMPED, BUMPED + 0.12));
        }
};
applySeg3();

        if (time < BUMPED + 0.5)
        {
            at4.yaw = near(yawTo(at4, at5), face(width) - object * Math.PI * clamp01((time - SLIP0) / (SET - SLIP0)));
        }
        else
        {
            at4.yaw = face(width) - object * Math.PI;
        }

        // the champion bumped out: over the straw face first, his middle on a falling arc, and down
        if (time >= BUMPED)
        {
            const from: At = { ...at5, x: xS, p: teeterF(BUMPED) };
            const  to: At  = { ...at5, x: xS + object * 0.62, p: PRONE, air: PRONE_AIR };
            const p0       = hipsAt(from, context.ring);
            const  p1      = hipsAt(to, context.ring);

            if (time < DOWN_E)
            {
                const factor7 = seg(time, BUMPED, DOWN_E);
                at5.x = lerp(xS, to.x, factor7);
                at5.p = factor7 < ESCAPE_FACTOR_THRESHOLD_2 ? mixPose(from.p, DIVE, ease(factor7 / 0.6)) : mixPose(DIVE, PRONE, ease((factor7 - 0.6) / 0.4));
                frame2.lHips = fly({ p0, p1, time: DOWN_E - BUMPED, tau: time - BUMPED });
            }
            else
            {

                const applyAt5 = () =>
{
const second   = time - DOWN_E;
                const  factor8 = ease(seg(second, ROLL_OVER, ROLL_OVER + 0.5));
                const  y0      = at5.yaw;
                at5.x = to.x;
                at5.p = { ...PRONE, sq: squash(second) };
                at5.air = PRONE_AIR + rebound(second, 0.05);
                frame2.lHips = p1;

                if (second >= ROLL_OVER)
                {
                    const angle = Math.PI / 2 - Math.PI * factor8;
                    const  flat = mixPose(PRONE, { ...LIE, pitch: 0 }, factor8);
                    frame2.lHips = [p1[0], p1[1] + 0.14 * Math.sin(Math.PI * factor8), p1[2] - 0.4 * factor8];
                    at5.p = { ...flat, roll: Math.PI / 2, pitch: angle };
                    at5.yaw = y0 + Math.PI / 2;

                    if (factor8 >= 1)
                    {
                        at5.p = mixPose({ ...flat, roll: 0, pitch: -Math.PI / 2 }, LIE, ease(seg(second, ROLL_OVER + 0.5, ROLL_OVER + 0.8)));
                        at5.yaw = y0 + Math.PI;
                    }
                }
};
applyAt5();
            }
        }
};
applyApplySeg3();
};
applyApplyApplySeg3();
    }
}

    return frame2;
}

export const tight: FinishMove = {
    lands: realAt(EE, DOWN_E), done: realAt(EE, DOWN_E) + ROLL_OVER + 0.85, frame: escape,
    beats({ context, fx, t0, t1 })
    {
        const first   = tauE(t0);
        const  second = tauE(t1);

        // his slime on the champion's hands, slipping, and off them as they go
        for (const scale of [0.12, 0.26, 0.4])
        {
            if (crossed(first, second, scale))
            {
                fx.slime(fx.at('L', scale < BEATS_SCALE_THRESHOLD ? 'hand0' : 'hand1'));
                fx.kick('W', 0.6);
            }
        }

        applySlime();

function applySlime()
{
if (crossed(first, second, 0.52))
        {
            fx.slime(fx.at('L', 'hand0'));
            fx.slime(fx.at('W', 'belly'));
            fx.word('SHLUP!', lerpV(fx.at('L', 'hand0'), fx.at('W', 'head'), 0.5), { fill: '#C9D28A', size: 0.8, life: 0.8 });
        }

        if (crossed(first, second, 0.62))
        {
            fx.slime(fx.at('L', 'hand1'));
            fx.slime(fx.at('W', 'hips'));
            fx.kick('L', 2);
        }

        // the slither round, a trail of slime; the champion's stumbling feet
        for (let step = 0.8; step < SET; step += 0.09)
        {
            if (crossed(first, second, step))
            {
                fx.slime(fx.at('W', step % 0.18 < BEATS_THRESHOLD ? 'foot0' : 'foot1'));
            }
        }

        for (const scale2 of [0.86, 0.98, 1.08])
        {
            if (crossed(first, second, scale2))
            {
                fx.dust(fx.at('L', 'foot0'), 3, 0.6);
            }
        }
}

        if (crossed(first, second, AT_STRAW))
        {
            fx.react('edge');
            fx.dust(fx.at('L', 'foot1'), 4, 0.7);
        }

        // the bump
        if (crossed(first, second, BUMPED))
        {
            const v3 = lerpV(fx.at('W', 'belly'), fx.at('L', 'hips'), 0.5);
            fx.kick('L', 5);
            fx.kick('W', 4);
            fx.slime(v3);
            fx.slime(fx.at('W', 'belly'));
            fx.hit(0.2, 0, 0.9);
            fx.word('GLORP!', [v3[0], v3[1] + 0.9, v3[2]], { fill: '#C9D28A', size: 0.9, life: 0.8 });
        }

        void context;
    },
};

const EQ: [number, number][] = [[0.7, 0.5], [1.2, 1], [1.28, 0], [1.35, 1]];
const tauQ                   = (time: number) => warp(time, EQ);
const OFF                    = 0.35;
const  LEG_UP                = 0.72;
const  STAMP0                = 0.95;
const  STAMP                 = 1.03;
const  TOPPLE                = 2.2;
const  DOWN_Q                = 2.6;

const HOPS = [0.32, 0.27, 0.22, 0.19, 0.17];

function quake(context: Ctx): Frame
{
    const time          = tauQ(context.t);
    const  dir          = context.lSide;
    const  distance     = context.D * 0.85;
    const  width        = context.w;
    const  left         = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const at4           = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const  at5          = at({ who: width, x: context.L0.x - dir * distance, pose: DRIVE, partial: { z: context.W0.z * zk } });
    const frame2: Frame = { W: at5, L: at4, grip: 0, hold: 0, agitate: 0.3 };
    const xL1           = context.L0.x - dir * 0.22;
    const  xW1          = context.L0.x - dir * (distance + 0.62);
    const  xL2          = dir * 4.6;

    // the catfish: lets go and steps back, the leg up, the stamp, low as it shakes, then up to watch
    applyAt52();

function applyAt52()
{
if (time < OFF)
    {
        const applySeg5 = () =>
{
const factor = seg(time, 0, OFF);
        at5.x = herm({ p0: context.L0.x - dir * distance, p1: xW1, v0: 0, v1: 0, dur: OFF, factor });
        at5.p = mixPose(DRIVE, { ...walk(-factor * Math.PI * 2, 0.35), bend: 0.3 }, ease(seg(factor, 0, 0.3)));

        if (factor > QUAKE_FACTOR_THRESHOLD)
        {
            at5.p = mixPose(at5.p, STAND, ease(seg(factor, 0.7, 1)));
        }

        frame2.grip = 1 - ease(seg(factor, 0, 0.3));
        frame2.hold = 0.7 * (1 - ease(seg(factor, 0, 0.3)));
};
applySeg5();
    }
    else if (time < STAMP0)
    {
        at5.x = xW1;
        const factor2 = ease(seg(time, OFF, LEG_UP));
        const  wob    = time > LEG_UP ? 0.03 * Math.sin(time * 18) : 0;
        at5.p = { ...mixPose(STAND, LEGUP, factor2), side: LEGUP.side * factor2 + wob };
        frame2.agitate = 0.3 + 0.5 * factor2;
    }
    else if (time < STAMP)
    {
        at5.x = xW1;
        at5.p = mixPose(LEGUP, { ...SHIKO_LOW, sq: 0.86 }, easeIn(seg(time, STAMP0, STAMP)));
        frame2.agitate = 0.9;
    }
    else
    {
        const second = time - STAMP;
        at5.x = xW1 + dir * 0.45 * ease(seg(time, 1.8, 2.5));
        const low = { ...SHIKO_LOW, sq: 0.86 + 0.14 * ease(clamp01(second / 0.18)), bend: SHIKO_LOW.bend + 0.04 * Math.sin(second * 30) * Math.max(0, 1 - second) };
        at5.p = time < QUAKE_TIME_THRESHOLD ? low : mixPose(low, { ...walk(time * 14, 0.3), bend: 0.2 }, ease(seg(time, 1.8, 2.0)));

        if (time > QUAKE_TIME_THRESHOLD_2)
        {
            at5.p = mixPose(at5.p, STAND, ease(seg(time, 2.4, 2.7)));
        }

        frame2.agitate = 1 - 0.7 * seg(time, 1.6, 2.6);
    }
}

    applyAt42();

function applyAt42()
{
if (time < OFF)
    {
        const factor3 = seg(time, 0, OFF);
        at4.x = lerp(context.L0.x, xL1, ease(factor3));
        at4.p = mixPose({ ...BRACE, pitch: -0.1 }, { ...walk(factor3 * 4, 0.3), bend: 0.4 }, ease(factor3));
    }
    else if (time < STAMP)
    {
        at4.x = xL1;
        at4.p = mixPose(at4.p, { ...STANDOFF, head: -0.05 }, ease(seg(time, OFF, OFF + 0.3)));
    }
    else if (time < TOPPLE)
    {
        const factor4 = seg(time, STAMP, TOPPLE);
        at4.x = herm({ p0: xL1, p1: xL2, v0: 0, v1: dir * 1.4, dur: TOPPLE - STAMP, factor: factor4 });
        let progress = time - STAMP;
        let  count   = 0;

        while (count < HOPS.length - 1 && progress > HOPS[count])
        {
            progress -= HOPS[count];
            count++;
        }

        at4.air = hop(progress, HOPS[count]) * (count === 0 ? 1 : 0.85);
        at4.p = mixPose(STANDOFF, shaken(time, 1 - factor4 * 0.3), ease(clamp01(factor4 * 6)));
    }
    else
    {
        const applyFrom = () =>
{
const from: At = { ...at4, x: xL2, p: shaken(TOPPLE, 0.7) };
        const  to: At  = { ...at4, x: dir * 4.9, p: LIE };
        const p0       = hipsAt(from, context.ring);
        const  p1      = hipsAt(to, context.ring);

        if (time < DOWN_Q)
        {
            const factor5 = seg(time, TOPPLE, DOWN_Q);
            at4.x = lerp(from.x, to.x, factor5);
            at4.p = factor5 < QUAKE_FACTOR_THRESHOLD_2 ? mixPose(from.p, FALLB, ease(factor5 / 0.55)) : mixPose(FALLB, LIE, ease((factor5 - 0.55) / 0.45));
            frame2.lHips = fly({ p0, p1, time: DOWN_Q - TOPPLE, tau: time - TOPPLE });
        }
        else
        {
            const second2 = time - DOWN_Q;
            at4.x = to.x;
            at4.p = { ...LIE, sq: squash(second2) };
            at4.air = rebound(second2);
        }
};
applyFrom();
    }
}

    return frame2;
}

export const heavy: FinishMove = {
    lands: realAt(EQ, DOWN_Q), done: realAt(EQ, DOWN_Q) + 0.55, frame: quake,
    beats({ context, fx, t0, t1 })
    {
        const first   = tauQ(t0);
        const  second = tauQ(t1);

        applyKick();

function applyKick()
{
if (crossed(first, second, 0.05))
        {
            fx.kick('W', 2);
            fx.kick('L', 2);
        }

        if (crossed(first, second, OFF + 0.1))
        {
            fx.react('charge');
        }

        if (crossed(first, second, LEG_UP))
        {
            fx.slime(fx.at('W', 'foot1'));
        }

        // the stamp: the whole ring shakes
        if (context.t >= BEATS_CONTEXT_T_THRESHOLD && t0 < BEATS_T_THRESHOLD)
        {
            const foot = fx.at('W', 'foot1');
            fx.hit(0.9, 0.2, 1.0);
            fx.react('stomp');
            fx.kick('W', 5);
            fx.kick('L', 4);
            fx.dust(foot, 30, 2.2);
            fx.word('ゴゴゴ', [foot[0], foot[1] + 1.9, foot[2]], { size: 1.6, fill: '#C9D28A', life: 1.5 });

            for (let i = 0; i < BEATS_STEP_COUNT; i++)
            {
                const angle = (i / 12) * Math.PI * 2;
                fx.dust([Math.cos(angle) * 2.5, context.ring.top + 0.02, Math.sin(angle) * 2.5], 5, 1.3);
            }
        }
}

        // it rumbles on, and the champion lands each hop
        for (const [scale, factor] of [[1.2, 0.4], [1.38, 0.3], [1.56, 0.22], [1.74, 0.15], [1.92, 0.1]])
        {
            if (crossed(first, second, scale))
            {
                fx.hit(factor);
                const other = scale * 7;
                fx.dust([Math.cos(other) * 1.8, context.ring.top + 0.02, Math.sin(other) * 1.8], 6, 1.2);
            }
        }

        let entry = STAMP;

        for (const height of HOPS)
        {
            entry += height;

            if (crossed(first, second, entry) && entry < TOPPLE)
            {
                fx.dust(fx.at('L', 'foot0'), 4, 0.8);
                fx.kick('L', 2);
            }
        }

        if (crossed(first, second, 1.6))
        {
            fx.react('edge');
        }

        if (crossed(first, second, 1.0))
        {
            fx.word('ゴゴゴ', [0, context.ring.top + 2.6, 0], { size: 1.1, fill: '#C9D28A', life: 1.2 });
        }
    },
};

const ER: [number, number][] = [[0.95, 0.6], [1.75, 1]];
const tauR                   = (time: number) => warp(time, ER);
const SINK                   = 0.4;
const  TOPPLE_R              = 0.62;
const  SIDE                  = 1.0;
const  ROLLED                = 1.42;
const  UP_R                  = 2.0;

function roll(context: Ctx): Frame
{
    const time          = tauR(context.t);
    const  entry        = -context.lSide;
    const  distance     = context.D * 0.8;
    const  width        = context.w;
    const  left         = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const xW            = context.W0.x + entry * 0.05;
    const  xL           = xW - entry * distance;
    const at4           = at({ who: width, x: context.W0.x, pose: BRACE, partial: { z: context.W0.z * zk } });
    const  at5          = at({ who: left, x: xL, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at4, L: at5, grip: 1, hold: 1, agitate: 0.5 };
    // (which way each topples: towards the camera, the catfish over his right side, the champion over his left)
    const sL  = entry;
    const  sW = -entry;
    // the legs as they lie, and how each lies on his side
    const sideL = (factor: number): Pose => ({ ...mixPose({ ...DRIVE, l0x: 0.4, l1x: 0.2, l0k: 0.4, l1k: 0.3 }, { ...DRIVE, l0x: 0.5, l1x: 0.3, l0k: 0.5, l1k: 0.6, bend: 0.4 }, factor), roll: sL * (Math.PI / 2) * easeIn(factor) });
    const AIR   = 0.5;

    applyAt43();

function applyAt43()
{
if (time < SINK)
    {
    // the drive: his heels to the straw, the catfish's feet sliding on his own slime
        const factor = time / SINK;
        at4.x = lerp(context.W0.x, xW, ease(factor));
        at5.x = at4.x - entry * distance;
        at4.p = { ...HELD, pitch: -0.1 - 0.04 * Math.sin(time * 13) };
        at5.p = steps(DRIVE, time * 16, 0.12);
    }
    else if (time < TOPPLE_R)
    {
    // he sinks under the weight, and the two of them lean the other way a moment, gathering it
        const factor2 = seg(time, SINK, TOPPLE_R);
        const  lean   = -0.08 * Math.sin(Math.PI * factor2);
        at4.x = xW;
        at4.p = { ...mixPose(HELD, SUNK, ease(factor2)), roll: sW * lean };
        at5.p = { ...mixPose(DRIVE, sideL(0), ease(factor2)), roll: sL * lean };
    }
    else if (time < SIDE)
    {
    // over they go, sideways together, like a felled tree, still locked on the belts
        const applyFactor3 = () =>
{
const factor3 = seg(time, TOPPLE_R, SIDE);
        // (the champion stays on his feet: he twists his hips and turns him over, low over him)
        at4.x = xW;
        at4.p = mixPose(SUNK, TWIST, ease(factor3));
        at5.x = xW - entry * distance * (1 - 0.1 * ease(factor3));
        at5.p = sideL(factor3);
        at5.air = AIR * easeIn(factor3);
        frame2.grip = 1;
        frame2.hold = 0.9 * (1 - ease(seg(factor3, 0, 0.3)));
};
applyFactor3();
    }
    else
    {

        const L1: At   = { ...at5, x: xW - entry * distance * 0.9, p: sideL(1), air: AIR };
        const hL       = hipsAt(L1, context.ring);
        const applySeg2 = () =>
{
const rollBy   = 0.5;
        const  factor4 = ease(seg(time, SIDE, ROLLED));
        // the catfish's middle rolls along the clay, a little lower as he comes onto his back
        const bL: V3 = [hL[0] - entry * rollBy * factor4, lerp(hL[1], context.ring.top + 0.12, factor4), hL[2]];
        const yawL   = face(left);
        // (on his back, rolled: his pitch takes him over; turned flat, the same lie is a turn of his yaw)
        const backL = { ...mixPose(sideL(1), LIE, factor4), roll: sL * Math.PI / 2, pitch: -(Math.PI / 2) * factor4 };
        at5.yaw = yawL;
        at5.p = backL;
        at5.x = L1.x;
        frame2.lHips = bL;
        // the champion lets go as he goes over, follows him a step, and straightens up over him
        frame2.hold = 0;
        frame2.grip = 1 - ease(seg(time, SIDE, SIDE + 0.12));
        const progress = seg(time, SIDE, UP_R);
        at4.x = xW - entry * 0.35 * ease(seg(time, SIDE, ROLLED));
        at4.yaw = face(width);
        at4.p = time < ROLLED ? mixPose(TWIST, OVER, ease(seg(time, SIDE, ROLLED))) : mixPose(OVER, STOOD, ease(seg(time, ROLLED, UP_R)));
        void progress;

        if (time >= ROLLED)
        {
            // flat on his back: the same lie, turned (yaw for roll), then settling into it
            const second = time - ROLLED;
            at5.p = { ...mixPose({ ...backL, roll: 0, pitch: -Math.PI / 2 }, LIE, ease(seg(second, 0, 0.4))), sq: squash(second, 0.16, 0.12) };
            at5.yaw = yawL + (sL * Math.PI) / 2;
        }
};
applySeg2();
    }
}

    return frame2;
}

export const champTight: FinishMove = {
    lands: realAt(ER, ROLLED), done: realAt(ER, UP_R) + 0.25, frame: roll,
    beats({ context, fx, t0, t1 })
    {
        const first   = tauR(t0);
        const  second = tauR(t1);

        // his feet slithering as he drives
        for (let step = 0.08; step < SINK; step += 0.1)
        {
            if (crossed(first, second, step))
            {
                fx.slime(fx.at('L', step % 0.2 < BEATS_THRESHOLD_2 ? 'foot0' : 'foot1'));
            }
        }

        applyHips();

function applyHips()
{
if (crossed(first, second, SINK + 0.05))
        {
            fx.kick('W', 2);
            fx.kick('L', 2);
            fx.react('edge');
        }

        // down on their sides in the mud, and the roll
        if (crossed(first, second, SIDE))
        {
            const v3 = lerpV(fx.at('L', 'hips'), fx.at('W', 'hips'), 0.5);
            fx.dust(v3, 14, 1.4);
            fx.slime(fx.at('L', 'belly'));
            fx.slime(v3);
            fx.kick('L', 6);
            fx.kick('W', 4);
            fx.hit(0.3, 0, 0.8);
            fx.word('SPLOP!', [v3[0], v3[1] + 1.1, v3[2]], { fill: '#C9D28A', size: 1.0, life: 0.9 });
        }
}

        for (const scale of [1.1, 1.2, 1.3])
        {
            if (crossed(first, second, scale))
            {
                fx.slime(fx.at('L', 'hips'));
                fx.dust(fx.at('L', 'hips'), 3, 0.7);
            }
        }

        if (crossed(first, second, ROLLED + 0.3))
        {
            fx.slime(fx.at('L', 'chest'));
        }

        void context;
    },
};

const EB: [number, number][] = [[0.84, 0], [0.92, 0.5], [1.36, 1]];
const tauB                   = (time: number) => warp(time, EB);
const BACK                   = 0.5;
const  HIT_B                 = 0.84;
const  DOWN_B                = 1.66;

function bomb(context: Ctx): Frame
{
    const time          = tauB(context.t);
    const  dir          = context.lSide;
    const  distance     = context.D * 0.85;
    const  width        = context.w;
    const  left         = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const at4           = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const  at5          = at({ who: width, x: context.L0.x - dir * distance, pose: DRIVE, partial: { z: context.W0.z * zk } });
    const frame2: Frame = { W: at5, L: at4, grip: 0, hold: 0, agitate: 0.4 };
    const xL1           = context.L0.x - dir * 0.18;
    const  xHit         = xL1 - dir * context.D * 0.92;
    const  xBack        = xHit - dir * 0.62;

    // the catfish: let go at his straw, he sags a step forward off it; bombed, launched; down, sliding
    applySeg();

function applySeg()
{
if (time < HIT_B)
    {
        const factor = seg(time, 0, HIT_B);
        at4.x = lerp(context.L0.x, xL1, ease(seg(factor, 0.1, 0.8)));
        at4.p = mixPose({ ...BRACE, pitch: -0.1 }, { ...walk(factor * 5, 0.3), bend: 0.45, head: -0.2, a0x: 0.6, a1x: 0.6 }, ease(seg(factor, 0, 0.4)));
        frame2.hold = 0.7 * (1 - ease(seg(time, 0, 0.12)));
    }

    // the champion: let go, a step back and rear back, the run and the bomb, then the follow-through
    if (time < BACK)
    {
        const factor2 = seg(time, 0, BACK);
        at5.x = herm({ p0: context.L0.x - dir * distance, p1: xBack, v0: 0, v1: 0, dur: BACK, factor: factor2 });
        at5.p = mixPose(mixPose(DRIVE, backstep(factor2 * Math.PI * 2), ease(seg(factor2, 0, 0.25))), WINDUP, ease(seg(factor2, 0.7, 1)));
        frame2.grip = 1 - ease(seg(factor2, 0, 0.3));
    }
    else if (time < HIT_B)
    {
        const factor3 = seg(time, BACK, HIT_B);
        at5.x = herm({ p0: xBack, p1: xHit, v0: 0, v1: -dir * 3.2, dur: HIT_B - BACK, factor: factor3 });
        at5.p = factor3 < BOMB_FACTOR_THRESHOLD ? mixPose(WINDUP, run(factor3 * 9), ease(seg(factor3, 0, 0.3))) : mixPose(run(0.7 * 9), BOMB, ease(seg(factor3, 0.7, 1)));
        at5.air = hop(time - (HIT_B - 0.14), 0.14) * 0.6;
    }
    else
    {
        const factor4 = seg(time, HIT_B, HIT_B + 0.55);
        // (his belly rebounds off the other's: back a touch, then forward over his feet)
        at5.x = xHit - dir * (0.12 * Math.sin(Math.PI * clamp01(factor4 * 1.4)) - 0.18 * ease(factor4));
        at5.p = mixPose(BOMB, factor4 < BOMB_FACTOR_THRESHOLD_2 ? { ...STANDOFF, bend: 0.2, head: 0 } : STAND, ease(factor4));

        if (time > HIT_B + 0.55)
        {
            at5.p = mixPose({ ...STANDOFF, bend: 0.2 }, { ...STAND, bend: -0.1, head: 0.15 }, ease(seg(time, HIT_B + 0.55, HIT_B + 0.9)));
        }
    }
}

    applyAt4();

function applyAt4()
{
if (time >= HIT_B)
    {
        const from: At = { ...at4, x: xL1, p: BOMBED };
        const  to: At  = { ...at4, x: dir * 4.9, p: LIE };
        const p0       = hipsAt(from, context.ring);
        const  p1      = hipsAt(to, context.ring);

        if (time < DOWN_B)
        {
            const factor5 = seg(time, HIT_B, DOWN_B);
            at4.x = lerp(from.x, to.x, factor5);

            const chooseP = (): Pose =>
            {
                if (factor5 < BOMB_FACTOR_THRESHOLD_3)
                {
                    return mixPose(at4.p, BOMBED, factor5 / 0.12);
                }

                if (factor5 < BOMB_FACTOR_THRESHOLD_4)
                {
                    return mixPose(BOMBED, FOLDED, ease((factor5 - 0.12) / 0.43));
                }

                return mixPose(FOLDED, LIE, ease((factor5 - 0.55) / 0.45));
            };

            at4.p = chooseP();
            at4.p = { ...at4.p, sq: factor5 < BOMB_FACTOR_THRESHOLD_5 ? 1 - 0.1 * Math.sin((factor5 / 0.08) * Math.PI) : 1 };
            frame2.lHips = fly({ p0, p1, time: DOWN_B - HIT_B, tau: time - HIT_B });
        }
        else
        {

            const second = time - DOWN_B;
            const  value = flyV({ p0, p1, time: DOWN_B - HIT_B, tau: DOWN_B - HIT_B })[0];
            const  state = (2 * 0.22) / Math.abs(value);
            const  slide = Math.min(second, state);
            at4.x = to.x + value * (slide - (slide * slide) / (2 * state));
            at4.p = { ...LIE, sq: squash(second) };
            at4.air = rebound(second, 0.06);
        }
    }
}

    return frame2;
}

export const champGrand: FinishMove = {
    lands: realAt(EB, DOWN_B), done: realAt(EB, DOWN_B) + 0.65, nameAt: 0.86, frame: bomb,
    beats({ context, fx, t0, t1 })
    {
        const first   = tauB(t0);
        const  second = tauB(t1);

        if (crossed(first, second, 0.1))
        {
            fx.kick('L', 2);
        }

        // the run's steps, and the bomb
        applyBelly2();

function applyBelly2()
{
for (const scale of [0.62, 0.73])
        {
            if (crossed(first, second, scale))
            {
                fx.dust(fx.at('W', scale < BEATS_SCALE_THRESHOLD_2 ? 'foot0' : 'foot1'), 4, 0.8);
            }
        }

        if (context.t >= HIT_B && t0 < HIT_B)
        {
            const v3 = lerpV(fx.at('W', 'belly'), fx.at('L', 'belly'), 0.5);
            fx.kick('L', 10);
            fx.kick('W', 6);
            fx.burst(v3, 1.3);
            fx.hit(0.5, 0.25, 1.1);
            fx.slime(v3);
            fx.slime(fx.at('L', 'belly'));
            fx.word('BOMP!', [v3[0], v3[1] + 1.0, v3[2]], { fill: '#FF8A5A', size: 1.2, life: 0.9 });
            fx.react('upset');
        }
}

        // his slime flying off him as he goes, and the slide
        for (const scale2 of [1.0, 1.2, 1.4])
        {
            if (crossed(first, second, scale2))
            {
                fx.slime(fx.at('L', 'belly'));
            }
        }

        for (const scale3 of [1.71, 1.81, 1.91, 2.01])
        {
            if (crossed(first, second, scale3))
            {
                fx.slime(fx.at('L', 'hips'));
                fx.dust(fx.at('L', 'hips'), 3, 0.6);
            }
        }
    },
};

const EK: [number, number][] = [[1.42, 0], [1.64, 1], [1.94, 0.36], [3.6, 1], [4.23, 0], [4.37, 0.75], [5.15, 1]];
const tauX                   = (time: number) => warp(time, EK);

const HIT_REAL    = 1.42;
const  QUAKE_REAL = 4.23;
const BACKED      = 0.9;
const  CHARGE_X   = 1.1;
const  HIT_X      = tauX(HIT_REAL);
const  QUAKE      = tauX(QUAKE_REAL);
const  SKIP2      = QUAKE + 0.65;
const  SKIP3      = SKIP2 + 0.38;

function epicFrame(context: Ctx): Frame
{
    const time          = tauX(context.t);
    const  dir          = context.lSide;
    const  distance     = context.D * 0.85;
    const  width        = context.w;
    const  left         = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const at4           = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const  at5          = at({ who: width, x: context.L0.x - dir * distance, pose: DRIVE, partial: { z: context.W0.z * zk } });
    const frame2: Frame = { W: at5, L: at4, grip: 0, hold: 0, agitate: 0.5 };
    const xL1           = context.L0.x - dir * 0.3;
    const  xHit         = xL1 - dir * context.D * 0.92;
    const  xBack        = xHit - dir * 1.3;
    // where he comes down each time, flat on his back
    const at1: At  = { ...at4, x: dir * 3.0, p: FLAT, air: 0.14 };
    const  at2: At = { ...at4, x: dir * 4.95, p: FLAT, air: 0.14 };
    applyApplySeg4();

function applyApplySeg4()
{
const  at3: At = { ...at4, x: dir * 5.55, p: FLAT, air: 0.14 };
    const from: At = { ...at4, x: xL1, p: BOMBED };
    const h0       = hipsAt(from, context.ring);
    const  h1      = hipsAt(at1, context.ring);
    const  h2      = hipsAt(at2, context.ring);
    const  h3      = hipsAt(at3, context.ring);
    // the climb: high enough to hang under the beams (some 4 m up)
    const T1 = QUAKE - HIT_X;

    // ---- the champion ----
    applySeg4();

function applySeg4()
{
if (time < BACKED)
    {
        const factor = seg(time, 0, BACKED);
        at5.x = herm({ p0: context.L0.x - dir * distance, p1: xBack, v0: 0, v1: 0, dur: BACKED, factor });
        at5.p = mixPose(DRIVE, backstep(factor * Math.PI * 3), ease(seg(factor, 0, 0.2)));
        frame2.grip = 1 - ease(seg(factor, 0, 0.2));
    }
    else if (time < CHARGE_X)
    {
    // set, low, glaring: a beat before he goes
        const factor2 = seg(time, BACKED, CHARGE_X);
        at5.x = xBack;
        at5.p = mixPose(backstep(Math.PI * 3), { ...WINDUP, l0k: 1.3, l1k: 1.3, bend: -0.1 }, ease(clamp01(factor2 * 2)));
    }
    else if (time < HIT_X)
    {
        const factor3 = seg(time, CHARGE_X, HIT_X);
        at5.x = herm({ p0: xBack, p1: xHit, v0: 0, v1: -dir * 5.5, dur: HIT_X - CHARGE_X, factor: factor3 });
        at5.p = factor3 < EPIC_FRAME_FACTOR_THRESHOLD ? mixPose(WINDUP, run(factor3 * 13), ease(seg(factor3, 0, 0.2))) : mixPose(run(0.72 * 13), BOMB, ease(seg(factor3, 0.72, 1)));
        at5.air = hop(time - (HIT_X - 0.16), 0.16) * 0.8;
    }
    else
    {
    // the follow-through: carried on a step, then into his stance, watching him go up; jolted off his feet by the quake
        const applyFactor4 = () =>
{
const factor4 = seg(time, HIT_X, HIT_X + 0.6);
        at5.x = xHit + dir * 0.35 * easeOut(factor4);
        at5.p = mixPose(BOMB, { ...POSED, head: -0.35 }, ease(factor4));

        if (time > HIT_X + 0.6)
        {
            at5.p = { ...POSED, head: lerp(-0.35, -0.05, ease(seg(time, QUAKE - 0.6, QUAKE - 0.05))) };
        }

        at5.air = hop(time - QUAKE, 0.3);

        if (time > QUAKE + 0.3)
        {
            at5.p = mixPose({ ...POSED, head: -0.05 }, { ...POSED, a0x: 1.5, a1x: 1.5, a0z: 1.2, a1z: 1.2, bend: 0.2, head: 0.1 }, ease(seg(time, QUAKE + 0.3, QUAKE + 0.8)));
        }
};
applyFactor4();
    }
}

    // ---- the catfish ----
    if (time < HIT_X)
    {
    // let go, he steps forward off his straw after him, and braces for what's coming
        const applyFactor5 = () =>
{
const factor5 = seg(time, 0, HIT_X);
        at4.x = lerp(context.L0.x, xL1, ease(seg(factor5, 0.05, 0.6)));
        at4.p = mixPose({ ...BRACE, pitch: -0.1 }, { ...walk(factor5 * 6, 0.3), bend: 0.4, head: -0.15 }, ease(seg(factor5, 0, 0.25)));

        if (factor5 > EPIC_FRAME_FACTOR_THRESHOLD_2)
        {
            at4.p = mixPose(at4.p, { ...BRACE, bend: 0.5 }, ease(seg(factor5, 0.6, 0.9)));
        }

        frame2.hold = 0.7 * (1 - ease(seg(time, 0, 0.1)));
};
applyFactor5();
    }
    else
    {
    // up he goes, spinning flat, and down; skips; slides
        let hp: V3;
        let  yaw: number;
        let  point: Pose;
        const spin = (progress: number) => face(left) + progress;

        const applyApplyAt44 = () =>
{
if (time < QUAKE)
        {
            const applyProgress = () =>
{
const progress = time - HIT_X;
            const  factor6 = progress / T1;
            hp = fly({ p0: h0, p1: h1, time: T1, tau: progress });

            // (folded by the bomb, then laid out flat on his back by the top, spinning faster as he opens out)
            const choosePoint = (): Pose =>
            {
                if (factor6 < EPIC_FRAME_FACTOR_THRESHOLD_3)
                {
                    return mixPose(at4.p, BOMBED, factor6 / 0.06);
                }

                if (factor6 < EPIC_FRAME_FACTOR_THRESHOLD_4)
                {
                    return mixPose(BOMBED, FOLDED, ease((factor6 - 0.06) / 0.24));
                }

                return mixPose(FOLDED, FLAT, ease(seg(factor6, 0.3, 0.6)));
            };

            point = choosePoint();
            yaw = spin(9 * easeIn(seg(factor6, 0.15, 1)) * 1.0);
};
applyProgress();
        }
        else if (time < SKIP2)
        {
            const progress2 = time - QUAKE;
            const  factor7  = progress2 / (SKIP2 - QUAKE);
            hp = fly({ p0: h1, p1: h2, time: SKIP2 - QUAKE, tau: progress2 });
            point = { ...FLAT, sq: squash(progress2, 0.12, 0.25) };
            yaw = spin(9 + 4 * factor7);
        }
        else if (time < SKIP3)
        {
            const progress3 = time - SKIP2;
            const  factor8  = progress3 / (SKIP3 - SKIP2);
            hp = fly({ p0: h2, p1: h3, time: SKIP3 - SKIP2, tau: progress3 });
            point = { ...FLAT, sq: squash(progress3, 0.1, 0.18) };
            yaw = spin(13 + 2 * factor8);
        }
        else
        {
            // sliding to a stop on his slime, the spin running down
            const applyProgress4 = () =>
{
const progress4 = time - SKIP3;
            const  value    = flyV({ p0: h2, p1: h3, time: SKIP3 - SKIP2, tau: SKIP3 - SKIP2 })[0];
            const  scale    = Math.min(progress4, 0.5);
            hp = [h3[0] + value * (scale - (scale * scale) / (2 * 0.5)), h3[1], h3[2]];
            point = { ...mixPose(FLAT, { ...FLAT, l0x: 0.9, l1x: 1.1, l0k: 0.5, l1k: 0.7, a0x: 2.2, a1x: 1.9 }, ease(seg(progress4, 0.2, 0.7))), sq: squash(progress4, 0.12, 0.14) };
            yaw = spin(15 + 1.6 * (scale - (scale * scale) / (2 * 0.5)) / 0.25);
};
applyProgress4();
        }

        const applyAt44 = () =>
{
at4.yaw = yaw;
        at4.p = point;
        at4.x = hp[0];
        at4.z = hp[2];
        at4.air = at1.air;
        frame2.lHips = hp;
};
applyAt44();
};
applyApplyAt44();
    }
}

    // the camera: back and up after him as he climbs, down with him
    const up = ease(seg(time, HIT_X + 0.05, HIT_X + 0.65)) * (1 - ease(seg(time, QUAKE - 0.4, QUAKE)));
    frame2.cam = { y: 3.4 * up + 0.5 * seg(time, HIT_X, QUAKE), wide: 0.25 + 0.5 * up + 0.2 * seg(time, CHARGE_X - 0.3, HIT_X), take: true };
    frame2.agitate = time > HIT_X ? 1 : 0.5;

    return frame2;
}

export const epic: FinishMove = {
    lands: realAt(EK, SKIP3), done: realAt(EK, SKIP3) + 0.65, nameAt: 1.12, hits: QUAKE_REAL, frame: epicFrame,
    beats({ context, fx, t0, t1 })
    {
        const first   = tauX(t0);
        const  second = tauX(t1);

        if (crossed(first, second, 0.1))
        {
            fx.kick('L', 2);
        }

        // the run-up: set, then the charge, the screen streaking
        applyApplyBelly();

function applyApplyBelly()
{
if (crossed(first, second, BACKED + 0.05))
        {
            fx.dust(fx.at('W', 'foot0'), 5, 0.9);
            fx.react('charge');
        }

        applyBelly();

function applyBelly()
{
if (crossed(first, second, CHARGE_X))
        {
            fx.screen({ lines: 0.8, for: 0.4 });
        }

        for (const scale of [0.1, 0.19, 0.28])
        {
            if (crossed(first, second, CHARGE_X + scale))
            {
                fx.dust(fx.at('W', scale < BEATS_SCALE_THRESHOLD_3 || scale > BEATS_SCALE_THRESHOLD_4 ? 'foot0' : 'foot1'), 5, 1.0);
            }
        }

        // the impact frame
        if (crossed(t0, t1, HIT_REAL))
        {
            const v3 = lerpV(fx.at('W', 'belly'), fx.at('L', 'belly'), 0.5);
            fx.screen({ impact: true, flash: 'white', lines: 1, for: 0.3 });
            fx.hit(1.0, 0.6, 1.4);
            fx.burst(v3, 2.0);
            fx.kick('L', 12);
            fx.kick('W', 6);
            fx.slime(v3);
            fx.slime(fx.at('L', 'belly'));
            fx.dust(fx.at('W', 'foot1'), 12, 1.6);
            fx.react('upset');
        }

        // the climb and the hang: slime spun off him, speed lines
        for (const scale2 of [0.2, 0.4, 0.6, 0.8, 1.0, 1.2])
        {
            if (crossed(first, second, HIT_X + scale2))
            {
                fx.slime(fx.at('L', scale2 < BEATS_SCALE_THRESHOLD_2 ? 'belly' : 'hand0'));
            }
        }
}

        if (crossed(first, second, HIT_X + 0.5))
        {
            fx.screen({ lines: 0.6, for: 1.4 });
        }

        // the quake: a freeze on the impact, ゴゴゴ, and the shockwave running out over the clay
        if (crossed(t0, t1, QUAKE_REAL))
        {
            const point = fx.at('L', 'hips');
            fx.screen({ impact: true, flash: 'black', lines: 1, for: 0.35 });
            fx.hit(1.0, 0.5, 1.5);
            fx.burst(point, 2.2);
            fx.dust(point, 34, 2.4);
            fx.kick('L', 12);
            fx.kick('W', 4);
            fx.react('stomp');
            fx.slime(point);
            fx.slime(point);
            fx.word('ゴゴゴ', [point[0] * 0.6, context.ring.top + 2.4, point[2]], { size: 1.8, fill: '#C9D28A', life: 1.6 });
        }
}

        for (const [scale3, radius] of [[QUAKE + 0.03, 0.7], [QUAKE + 0.1, 1.4], [QUAKE + 0.18, 2.1], [QUAKE + 0.27, 2.8]] as const)
        {
            if (crossed(first, second, scale3))
            {
                const v32 = fx.at('L', 'hips');

                for (let i = 0; i < BEATS_STEP_COUNT_2; i++)
                {
                    const angle = (i / 10) * Math.PI * 2;
                    const  x    = v32[0] + Math.cos(angle) * radius;
                    const  z    = v32[2] + Math.sin(angle) * radius;

                    if (Math.max(Math.abs(x), Math.abs(z)) < context.ring.half)
                    {
                        fx.dust([x, context.ring.top + 0.02, z], 4, 1.2);
                    }
                }

                fx.hit(0.35 - radius * 0.08);
            }
        }

        // the skips, a splash of slime each
        applyHips2();

function applyHips2()
{
for (const scale4 of [SKIP2, SKIP3])
        {
            if (crossed(first, second, scale4))
            {
                const v33 = fx.at('L', 'hips');
                fx.slime(v33);
                fx.slime(v33);
                fx.dust(v33, 14, 1.4);
                fx.kick('L', 6);
                fx.hit(0.3);
                fx.word(scale4 === SKIP2 ? 'SPLOP!' : 'GLORP!', [v33[0], v33[1] + 1.0, v33[2]], { fill: '#C9D28A', size: 1.0, life: 0.8 });
            }
        }

        for (const scale5 of [0.1, 0.22, 0.34])
        {
            if (crossed(first, second, SKIP3 + scale5))
            {
                fx.slime(fx.at('L', 'hips'));
            }
        }
}
    },
};
