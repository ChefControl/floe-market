import { at, clamp01, crossed, DOWN_FRONT, ease, easeIn, easeOut, type At, type Ctx, face, type FinishMove, fly, type Frame, G, hipsAt, lerp, lerpV, seg, warp, yawTo } from '../finishRig';
import { BRACE, CHARGE, DRIVE, GETUP, GRIP, LIE, shikoUp, STAND, steps, teeter, walk } from '../poses';
import { mixPose, pose } from '../rikishi';

const ESCAPE_FACTOR_THRESHOLD              = 0.15;
const COIL_FACTOR_THRESHOLD                = 0.5;
const ESCAPE_FACTOR_THRESHOLD_2            = 0.6;
const BEATS_SCALE_THRESHOLD                = 0.3;
const BEATS_THRESHOLD                      = 0.09;
export const QUAKE_FACTOR_THRESHOLD        = 0.7;
export const QUAKE_TIME_THRESHOLD          = 1.8;
export const QUAKE_TIME_THRESHOLD_2        = 2.4;
export const QUAKE_FACTOR_THRESHOLD_2      = 0.55;
export const BEATS_CONTEXT_T_THRESHOLD     = 1.28;
export const BEATS_T_THRESHOLD             = 1.28;
export const BEATS_STEP_COUNT              = 12;
export const BEATS_THRESHOLD_2             = 0.1;
export const BOMB_FACTOR_THRESHOLD         = 0.7;
export const BOMB_FACTOR_THRESHOLD_2       = 0.5;
export const BOMB_FACTOR_THRESHOLD_3       = 0.12;
export const BOMB_FACTOR_THRESHOLD_4       = 0.55;
export const BOMB_FACTOR_THRESHOLD_5       = 0.08;
export const BEATS_SCALE_THRESHOLD_2       = 0.7;
export const EPIC_FRAME_FACTOR_THRESHOLD   = 0.72;
export const EPIC_FRAME_FACTOR_THRESHOLD_2 = 0.6;
export const EPIC_FRAME_FACTOR_THRESHOLD_3 = 0.06;
export const EPIC_FRAME_FACTOR_THRESHOLD_4 = 0.3;
export const BEATS_SCALE_THRESHOLD_3       = 0.15;
export const BEATS_SCALE_THRESHOLD_4       = 0.25;
export const BEATS_STEP_COUNT_2            = 10;

export function herm({ p0, p1, v0, v1, dur, factor }: { p0: number; p1: number; v0: number; v1: number; dur: number; factor: number })
{
    const k2 = factor * factor;
    const k3 = k2 * factor;

    return (2 * k3 - 3 * k2 + 1) * p0 + (k3 - 2 * k2 + factor) * v0 * dur + (-2 * k3 + 3 * k2) * p1 + (k3 - k2) * v1 * dur;
}

export function realAt(keys: [number, number][], time: number)
{
    let out  = 0;
    let at0  = 0;
    let rate = 1;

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

export const hop = (progress: number, distance: number) => (progress > 0 && progress < distance ? 0.5 * G * progress * (distance - progress) : 0);

function bez(point: [number, number][], factor: number): [number, number]
{
    const first    = (1 - factor) ** 3;
    const second   = 3 * (1 - factor) ** 2 * factor;
    const color    = 3 * (1 - factor) * factor * factor;
    const distance = factor ** 3;

    return [first * point[0][0] + second * point[1][0] + color * point[2][0] + distance * point[3][0], first * point[0][1] + second * point[1][1] + color * point[2][1] + distance * point[3][1]];
}

// An angle brought to within half a turn of `ref` (so a turn goes on round, not back).
const near           = (first: number, ref: number) => first + 2 * Math.PI * Math.round((ref - first) / (2 * Math.PI));
export const squash  = (second: number, distance = 0.16, factor = 0.16) => (second < distance ? 1 - factor * Math.sin((second / distance) * Math.PI) : 1);
export const rebound = (second: number, height = 0.07, distance = 0.22) => (second < distance ? height * Math.sin((second / distance) * Math.PI) : 0);
const SLITHER        = pose({ l0x: 0.85, l0z: 0.5, l0k: 1.25, l1x: 0.85, l1z: 0.5, l1k: 1.25, bend: 0.8, head: -0.5, a0x: 0.95, a0z: 0.3, a0e: 0.7, a1x: 0.95, a1z: 0.3, a1e: 0.7 });
const BUMP           = pose({ l0x: 0.75, l0z: 0.35, l0k: 0.9, l1x: -0.4, l1z: 0.3, l1k: 0.2, bend: 0.25, head: -0.25, pitch: 0.12, a0x: 1.3, a1x: 1.3, a0z: -0.1, a1z: -0.1, a0e: 0.6, a1e: 0.6 });
const LURCH          = { ...DRIVE, bend: 0.95, pitch: 0.14, head: -0.35, a0x: 1.75, a1x: 1.65, a0z: -0.15, a1z: -0.05, a0e: 0.15, a1e: 0.25 };
const teeterF        = (first: number) => ({ ...teeter(first), pitch: 0.1 + 0.05 * Math.sin(first * 9), head: -0.1 });
const PRONE          = { ...DOWN_FRONT, pitch: Math.PI / 2, l0x: -0.05, l1x: 0.15, l0k: 0.3, l1k: 0.5 };
const PRONE_AIR      = 0.26;
const DIVE           = { ...DOWN_FRONT, pitch: 0.8, seat: 0.4, a0x: 2.6, a1x: 2.5, a0z: 0.5, a1z: 0.5, a0e: 0.2, a1e: 0.2, head: 0.3, l0x: 0.2, l1x: -0.1, l0k: 0.3, l1k: 0.5 };
export const LEGUP   = { ...shikoUp(1), l1z: 1.45, l1x: 0.65, a0x: 0.3, a1x: 0.3, a0z: 0.75, a1z: 0.75 };

export const shaken = (first: number, factor: number) =>
{
    const sine = Math.sin(first * 13);

    return pose({ bend:  0.22, head:  0.2, pitch: -0.1 - 0.05 * Math.sin(first * 7), a0x:   2.3 + 0.6 * Math.sin(first * 16), a0z:   1.0, a0e:   0.3, a1x:   2.3 + 0.6 * Math.cos(first * 16), a1z:   1.0, a1e:   0.3,
        l0x:   0.25 + 0.35 * sine * factor, l0z:   0.3, l0k:   0.35 + 0.3 * Math.max(0, sine), l1x:   0.25 - 0.35 * sine * factor, l1z:   0.3, l1k:   0.35 + 0.3 * Math.max(0, -sine) });
};

export const FALLB    = { ...LIE, pitch: -0.75, seat: 0.4, a0x: 2.7, a1x: 2.5, a0z: 0.8, a1z: 0.8, l0x: 0.7, l1x: 0.4, l0k: 0.3, l1k: 0.5, head: 0.1 };
export const HELD     = { ...GRIP, pitch: -0.1, l0x: 0.45, l1x: 0.45, l0k: 0.75, l1k: 0.75, bend: 0.62, side: 0, twist: 0 };
export const SUNK     = { ...HELD, l0x: 0.75, l1x: 0.75, l0k: 1.25, l1k: 1.25, bend: 0.62, pitch: -0.06 };
export const TWIST    = { ...SUNK, twist: 0.55, side: -0.25, bend: 0.75, head: -0.4 };
export const STOOD    = { ...STAND, l0z: 0.3, l1z: 0.3, a0x: 2.95, a0z: 0.12, a0e: 0.15, bend: -0.04, head: 0.15 };
export const OVER     = { ...GETUP, bend: 0.75, head: -0.35, pitch: 0.1, a0x: 1.2, a0z: 0.1, a0e: 0.3, a1x: 0.4, a1z: 0.3, a1e: 0.6 };
export const WINDUP   = pose({ l0x: 0.5, l0z: 0.5, l0k: 1.0, l1x: 0.5, l1z: 0.5, l1k: 1.0, bend: -0.22, head: 0.1, pitch: -0.08, a0x: -0.55, a0z: 0.6, a0e: 0.3, a1x: -0.55, a1z: 0.6, a1e: 0.3 });
export const BOMB     = pose({ l0x: 0.85, l0z: 0.35, l0k: 0.7, l1x: -0.5, l1z: 0.3, l1k: 0.1, bend: -0.3, head: -0.1, pitch: 0.2, a0x: -0.35, a0z: 1.0, a0e: 0.2, a1x: -0.35, a1z: 1.0, a1e: 0.2 });
export const BOMBED   = { ...BRACE, bend: 0.85, head: -0.5, a0x: 1.5, a1x: 1.5, a0z: 0.2, a1z: 0.2, a0e: 0.3, a1e: 0.3, l0x: 0.5, l1x: 0.5 };
export const FOLDED   = { ...LIE, pitch: -0.6, seat: 0.3, bend: 0.7, head: -0.3, l0x: 1.5, l1x: 1.3, l0k: 0.35, l1k: 0.5, a0x: 1.7, a1x: 1.5, a0z: 0.6, a1z: 0.6, a0e: 0.3, a1e: 0.3 };
export const FLAT     = { ...LIE, pitch: -Math.PI / 2, bend: 0, head: 0.25, l0x: 0.45, l0z: 0.65, l0k: 0.2, l1x: 0.45, l1z: 0.65, l1k: 0.2, a0x: 1.6, a0z: 1.35, a0e: 0.2, a1x: 1.6, a1z: 1.35, a1e: 0.2 };
export const POSED    = pose({ l0x: 0.55, l0z: 0.65, l0k: 0.95, l1x: 0.55, l1z: 0.65, l1k: 0.95, bend: 0.35, head: -0.15, a0x: 0.95, a0z: 0.95, a0e: 0.35, a1x: 0.95, a1z: 0.95, a1e: 0.35 });
export const backstep = (ph: number) => ({ ...walk(-ph, 0.38), bend: 0.4, head: -0.2, l0k: 0.5 + 0.4 * Math.max(0, Math.sin(-ph)), l1k: 0.5 + 0.4 * Math.max(0, -Math.sin(-ph)) });

export const run = (ph: number) =>
{
    const sine = Math.sin(ph);

    return { ...CHARGE, l0x: 0.35 + 0.55 * sine, l0k: 0.5 + 0.6 * Math.max(0, sine), l1x: 0.35 - 0.55 * sine, l1k: 0.5 + 0.6 * Math.max(0, -sine), a0x: 0.6 - 0.5 * sine, a1x: 0.6 + 0.5 * sine, a0z: 0.5, a1z: 0.5, a0e: 0.8, a1e: 0.8, bend: 0.55, head: -0.35 };
};

const EE: [number, number][] = [[0.45, 0.5], [1.05, 1], [1.78, 0.4], [2.08, 1]];
const tauE                   = (time: number) => warp(time, EE);
const SLIP0                  = 0.45;
const SLIP1                  = 0.75;
const AT_STRAW               = 1.1;
const SET                    = 1.42;
const BUMPED                 = 1.54;
const DOWN_E                 = 1.92;
const ROLL_OVER              = 0.3;

function escape(context: Ctx): Frame
{
    const time          = tauE(context.t);
    const object        = -context.lSide;
    const distance      = context.D * 0.8;
    const width         = context.w;
    const left          = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const at4           = at({ who: width, x: context.W0.x, pose: BRACE, partial: { z: context.W0.z * zk } });
    const at5           = at({ who: left, x: context.L0.x, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at4, L: at5, grip: 1, hold: 1, agitate: 0.4 };
    // the champion's path: driving, the lurch into nothing (accelerating), the stumble to the straw
    const xA = context.W0.x + object * 0.04;
    const xB = xA - object * distance + object * 0.32;
    const xS = object * (context.ring.r - 0.42);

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
    const xSet                     = xCon - object * 0.22;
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
                            const [x, z]  = bez(path, 0.5 * (factor4 + ease(factor4)));
                            at4.x = x;
                            at4.z = z;
                            at4.p = steps(SLITHER, time * 30, 0.14);
                        }
                        else if (time < BUMPED)
                        {
                            const factor5 = seg(time, SET, BUMPED);
                            const coil    = Math.sin(Math.PI * seg(factor5, 0, 0.5)) * (factor5 < COIL_FACTOR_THRESHOLD ? 1 : 0);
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
                        const to: At   = { ...at5, x: xS + object * 0.62, p: PRONE, air: PRONE_AIR };
                        const p0       = hipsAt(from, context.ring);
                        const p1       = hipsAt(to, context.ring);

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
                                const second  = time - DOWN_E;
                                const factor8 = ease(seg(second, ROLL_OVER, ROLL_OVER + 0.5));
                                const y0      = at5.yaw;
                                at5.x = to.x;
                                at5.p = { ...PRONE, sq: squash(second) };
                                at5.air = PRONE_AIR + rebound(second, 0.05);
                                frame2.lHips = p1;

                                if (second >= ROLL_OVER)
                                {
                                    const angle = Math.PI / 2 - Math.PI * factor8;
                                    const flat  = mixPose(PRONE, { ...LIE, pitch: 0 }, factor8);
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
        const first  = tauE(t0);
        const second = tauE(t1);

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
export const EQ: [number, number][] = [[0.7, 0.5], [1.2, 1], [1.28, 0], [1.35, 1]];
export const tauQ                   = (time: number) => warp(time, EQ);
export const OFF                    = 0.35;
export const LEG_UP                 = 0.72;
export const STAMP0                 = 0.95;
export const STAMP                  = 1.03;
export const TOPPLE                 = 2.2;
export const DOWN_Q                 = 2.6;
export const HOPS                   = [0.32, 0.27, 0.22, 0.19, 0.17];
