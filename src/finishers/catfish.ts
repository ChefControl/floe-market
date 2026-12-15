import { at, clamp01, crossed, ease, easeIn, easeOut, type At, type Ctx, face, type FinishMove, fly, flyV, type Frame, hipsAt, lerp, lerpV, seg, type V3, warp } from '../finishRig';
import { BRACE, DRIVE, walk } from '../poses';
import { mixPose, type Pose } from '../rikishi';
import { BEATS_SCALE_THRESHOLD_2, BEATS_SCALE_THRESHOLD_3, BEATS_SCALE_THRESHOLD_4, BEATS_STEP_COUNT_2, BOMB, BOMBED, EPIC_FRAME_FACTOR_THRESHOLD, EPIC_FRAME_FACTOR_THRESHOLD_2, EPIC_FRAME_FACTOR_THRESHOLD_3, EPIC_FRAME_FACTOR_THRESHOLD_4, FLAT, FOLDED, POSED, WINDUP, backstep, herm, hop, realAt, run, squash } from './catfishEscape';

export { tight } from './catfishEscape';
import { DOWN_B, EB, HIT_B, bomb, tauB } from './catfishQuake';

export { heavy, champTight } from './catfishQuake';

export const champGrand: FinishMove = {
    lands: realAt(EB, DOWN_B), done: realAt(EB, DOWN_B) + 0.65, nameAt: 0.86, frame: bomb,
    beats({ context, fx, t0, t1 })
    {
        const first  = tauB(t0);
        const second = tauB(t1);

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
const HIT_REAL               = 1.42;
const QUAKE_REAL             = 4.23;
const BACKED                 = 0.9;
const CHARGE_X               = 1.1;
const HIT_X                  = tauX(HIT_REAL);
const QUAKE                  = tauX(QUAKE_REAL);
const SKIP2                  = QUAKE + 0.65;
const SKIP3                  = SKIP2 + 0.38;

function epicFrame(context: Ctx): Frame
{
    const time          = tauX(context.t);
    const dir           = context.lSide;
    const distance      = context.D * 0.85;
    const width         = context.w;
    const left          = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const at4           = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const at5           = at({ who: width, x: context.L0.x - dir * distance, pose: DRIVE, partial: { z: context.W0.z * zk } });
    const frame2: Frame = { W: at5, L: at4, grip: 0, hold: 0, agitate: 0.5 };
    const xL1           = context.L0.x - dir * 0.3;
    const xHit          = xL1 - dir * context.D * 0.92;
    const xBack         = xHit - dir * 1.3;
    // where he comes down each time, flat on his back
    const at1: At = { ...at4, x: dir * 3.0, p: FLAT, air: 0.14 };
    const at2: At = { ...at4, x: dir * 4.95, p: FLAT, air: 0.14 };
    applyApplySeg4();

    function applyApplySeg4()
    {
        const at3: At  = { ...at4, x: dir * 5.55, p: FLAT, air: 0.14 };
        const from: At = { ...at4, x: xL1, p: BOMBED };
        const h0       = hipsAt(from, context.ring);
        const h1       = hipsAt(at1, context.ring);
        const h2       = hipsAt(at2, context.ring);
        const h3       = hipsAt(at3, context.ring);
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
            let yaw: number;
            let point: Pose;
            const spin = (progress: number) => face(left) + progress;

            const applyApplyAt44 = () =>
            {
                if (time < QUAKE)
                {
                    const applyProgress = () =>
                    {
                        const progress = time - HIT_X;
                        const factor6  = progress / T1;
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
                    const factor7   = progress2 / (SKIP2 - QUAKE);
                    hp = fly({ p0: h1, p1: h2, time: SKIP2 - QUAKE, tau: progress2 });
                    point = { ...FLAT, sq: squash(progress2, 0.12, 0.25) };
                    yaw = spin(9 + 4 * factor7);
                }
                else if (time < SKIP3)
                {
                    const progress3 = time - SKIP2;
                    const factor8   = progress3 / (SKIP3 - SKIP2);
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
                        const value     = flyV({ p0: h2, p1: h3, time: SKIP3 - SKIP2, tau: SKIP3 - SKIP2 })[0];
                        const scale     = Math.min(progress4, 0.5);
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
        const first  = tauX(t0);
        const second = tauX(t1);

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
                    const x     = v32[0] + Math.cos(angle) * radius;
                    const z     = v32[2] + Math.sin(angle) * radius;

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
