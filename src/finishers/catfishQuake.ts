import { at, clamp01, crossed, ease, easeIn, type At, type Ctx, face, type FinishMove, fly, flyV, type Frame, hipsAt, lerp, lerpV, seg, type V3, warp } from '../finishRig';
import { BRACE, DRIVE, LIE, SHIKO_LOW, STAND, STANDOFF, steps, walk } from '../poses';
import { mixPose, type Pose } from '../rikishi';
import { BEATS_CONTEXT_T_THRESHOLD, BEATS_STEP_COUNT, BEATS_THRESHOLD_2, BEATS_T_THRESHOLD, BOMB, BOMBED, BOMB_FACTOR_THRESHOLD, BOMB_FACTOR_THRESHOLD_2, BOMB_FACTOR_THRESHOLD_3, BOMB_FACTOR_THRESHOLD_4, BOMB_FACTOR_THRESHOLD_5, DOWN_Q, EQ, FALLB, FOLDED, HELD, HOPS, LEGUP, LEG_UP, OFF, OVER, QUAKE_FACTOR_THRESHOLD, QUAKE_FACTOR_THRESHOLD_2, QUAKE_TIME_THRESHOLD, QUAKE_TIME_THRESHOLD_2, STAMP, STAMP0, STOOD, SUNK, TOPPLE, TWIST, WINDUP, backstep, herm, hop, realAt, rebound, run, shaken, squash, tauQ } from './catfishEscape';

function quake(context: Ctx): Frame
{
    const time          = tauQ(context.t);
    const dir           = context.lSide;
    const distance      = context.D * 0.85;
    const width         = context.w;
    const left          = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const at4           = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const at5           = at({ who: width, x: context.L0.x - dir * distance, pose: DRIVE, partial: { z: context.W0.z * zk } });
    const frame2: Frame = { W: at5, L: at4, grip: 0, hold: 0, agitate: 0.3 };
    const xL1           = context.L0.x - dir * 0.22;
    const xW1           = context.L0.x - dir * (distance + 0.62);
    const xL2           = dir * 4.6;

    // the catfish: lets go and steps back, the leg up, the stamp, low as it shakes, then up to watch
    poseLaunch();

    poseJump();

    return frame2;

    function poseLaunch()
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
            const wob     = time > LEG_UP ? 0.03 * Math.sin(time * 18) : 0;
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

    function poseJump()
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
            let count    = 0;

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
                const to: At   = { ...at4, x: dir * 4.9, p: LIE };
                const p0       = hipsAt(from, context.ring);
                const p1       = hipsAt(to, context.ring);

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
}

export const heavy: FinishMove = {
    lands: realAt(EQ, DOWN_Q), done: realAt(EQ, DOWN_Q) + 0.55, frame: quake,
    beats({ context, fx, t0, t1 })
    {
        const first  = tauQ(t0);
        const second = tauQ(t1);

        applyKick();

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
    },
};
const ER: [number, number][] = [[0.95, 0.6], [1.75, 1]];
const tauR                   = (time: number) => warp(time, ER);
const SINK                   = 0.4;
const TOPPLE_R               = 0.62;
const SIDE                   = 1.0;
const ROLLED                 = 1.42;
const UP_R                   = 2.0;

function roll(context: Ctx): Frame
{
    const time          = tauR(context.t);
    const entry         = -context.lSide;
    const distance      = context.D * 0.8;
    const width         = context.w;
    const left          = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const xW            = context.W0.x + entry * 0.05;
    const xL            = xW - entry * distance;
    const at4           = at({ who: width, x: context.W0.x, pose: BRACE, partial: { z: context.W0.z * zk } });
    const at5           = at({ who: left, x: xL, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at4, L: at5, grip: 1, hold: 1, agitate: 0.5 };
    // (which way each topples: towards the camera, the catfish over his right side, the champion over his left)
    const sL = entry;
    const sW = -entry;
    // the legs as they lie, and how each lies on his side
    const sideL = (factor: number): Pose => ({ ...mixPose({ ...DRIVE, l0x: 0.4, l1x: 0.2, l0k: 0.4, l1k: 0.3 }, { ...DRIVE, l0x: 0.5, l1x: 0.3, l0k: 0.5, l1k: 0.6, bend: 0.4 }, factor), roll: sL * (Math.PI / 2) * easeIn(factor) });
    const AIR   = 0.5;

    poseLanding();

    return frame2;

    function poseLanding()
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
            const lean    = -0.08 * Math.sin(Math.PI * factor2);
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

            const L1: At = { ...at5, x: xW - entry * distance * 0.9, p: sideL(1), air: AIR };
            const hL     = hipsAt(L1, context.ring);

            const applySeg2 = () =>
            {
                const rollBy  = 0.5;
                const factor4 = ease(seg(time, SIDE, ROLLED));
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
}

export const champTight: FinishMove = {
    lands: realAt(ER, ROLLED), done: realAt(ER, UP_R) + 0.25, frame: roll,
    beats({ context, fx, t0, t1 })
    {
        const first  = tauR(t0);
        const second = tauR(t1);

        // his feet slithering as he drives
        for (let step = 0.08; step < SINK; step += 0.1)
        {
            if (crossed(first, second, step))
            {
                fx.slime(fx.at('L', step % 0.2 < BEATS_THRESHOLD_2 ? 'foot0' : 'foot1'));
            }
        }

        applyHips();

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
    },
};
export const EB: [number, number][] = [[0.84, 0], [0.92, 0.5], [1.36, 1]];
export const tauB                   = (time: number) => warp(time, EB);
const BACK                          = 0.5;
export const HIT_B                  = 0.84;
export const DOWN_B                 = 1.66;

export function bomb(context: Ctx): Frame
{
    const time          = tauB(context.t);
    const dir           = context.lSide;
    const distance      = context.D * 0.85;
    const width         = context.w;
    const left          = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const at4           = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
    const at5           = at({ who: width, x: context.L0.x - dir * distance, pose: DRIVE, partial: { z: context.W0.z * zk } });
    const frame2: Frame = { W: at5, L: at4, grip: 0, hold: 0, agitate: 0.4 };
    const xL1           = context.L0.x - dir * 0.18;
    const xHit          = xL1 - dir * context.D * 0.92;
    const xBack         = xHit - dir * 0.62;

    // the catfish: let go at his straw, he sags a step forward off it; bombed, launched; down, sliding
    applySeg();

    applyAt4();

    return frame2;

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

    function applyAt4()
    {
        if (time >= HIT_B)
        {
            const from: At = { ...at4, x: xL1, p: BOMBED };
            const to: At   = { ...at4, x: dir * 4.9, p: LIE };
            const p0       = hipsAt(from, context.ring);
            const p1       = hipsAt(to, context.ring);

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
                const value  = flyV({ p0, p1, time: DOWN_B - HIT_B, tau: DOWN_B - HIT_B })[0];
                const state  = (2 * 0.22) / Math.abs(value);
                const slide  = Math.min(second, state);
                at4.x = to.x + value * (slide - (slide * slide) / (2 * state));
                at4.p = { ...LIE, sq: squash(second) };
                at4.air = rebound(second, 0.06);
            }
        }
    }
}
