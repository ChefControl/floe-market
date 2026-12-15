import { at, lerpV, crossed, ease, easeIn, face, type FinishMove, fly, flyV, hipsAt, lerp, seg, type Ctx, type Frame, type V3, warp, type At } from '../finishRig';
import { BRACE, DRIVE, GRIP, LIFT, SHOVE, STAND, steps } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';
import { BEATS_SCALE_VALUE_2, BEATS_STEP_COUNT, BEATS_STEP_COUNT_2, CLOSE, CRAB_LOW, CS_CLEAN, CS_FLY, CS_GO, CS_LAND, CS_LET, CS_UP, CS_WIND, LIFT_OUT_SECOND_THRESHOLD, LIFT_OUT_SECOND_THRESHOLD_2, SHELL_FLIP_SECOND_THRESHOLD, SHELL_FLIP_SECOND_THRESHOLD_2, add, crabShuffle, csTau, hermite, mul, onShell, sub, turn } from './crabShuffle';

export const heavy: FinishMove = {
    lands: CS_LET + 0.24 / 0.5 + (CS_FLY - 0.24) + 0.01, done: 3.75, frame: crabShuffle,
    beats({ context, fx, t0, t1 })
    {
        const first  = csTau(t0);
        const second = csTau(t1);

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
const SF_DROP             = 0.42;
const SF_UNDER            = 0.7;
const SF_LET              = 0.98;
const SF_FLY              = 0.42;
const SF_LAND             = SF_LET + SF_FLY;
const sfTau               = (time: number) => warp(time, [[SF_LET, 0.5], [SF_LET + SF_FLY / 0.5, 1]]);
export const SHELL_AT: V3 = [0, 0.543, -0.157];
export const SHELL_R      = 0.31;
export const SHELL_P      = -1.2;

// His hips, rocking on his shell (its middle C when he's at pitch P0, roll R0) at pitch P and roll R.
export function onShellHips({ v3, yaw, position, right, P0, R0 }: { v3: V3; yaw: number; position: number; right: number; P0: number; R0: number }): V3
{
    const ap    = turn({ v3: [1, 0, 0], yaw });
    const ar    = turn({ v3: [0, 0, 1], yaw, pitch: position, roll: 0 });
    const cross = (first: V3): V3 => [-first[2], 0, first[0]]; // a × up
    const Cn    = add(v3, add(mul(cross(ap), SHELL_R * (position - P0)), mul(cross(ar), SHELL_R * (right - R0))));

    return sub(Cn, turn({ v3: SHELL_AT, yaw, pitch: position, roll: right }));
}

const UNDER    = pose({ l0x: 1.15, l0z: 0.65, l0k: 1.85, l1x: 1.05, l1z: 0.6, l1k: 1.75, bend: 0.75, head: -0.45, a0x: 1.0, a1x: 1.0, a0e: 1.0, a1e: 1.0 });
const HEAVE_UP = pose({ l0x: 0.3, l0z: 0.35, l0k: 0.35, l1x: -0.35, l1z: 0.3, l1k: 0.15, bend: 0.1, head: 0.25, a0x: 2.5, a1x: 2.5, a0z: 0.1, a1z: 0.1, a0e: 0.3, a1e: 0.3 });

function shellFlip(context: Ctx): Frame
{
    const time = sfTau(context.t);
    const dir  = context.lSide;
    const zk   = 1 - ease(seg(context.t, 0, 0.5));
    const take = ease(seg(context.t, 0, 0.15));
    // the champion (W) at his straw, heels on it; the crab (L) driving him there
    const heel          = -dir * (context.ring.r - 0.2);
    const at2           = at({ who: context.w, x: lerp(context.W0.x, heel, ease(seg(time, 0, SF_DROP))), pose: BRACE, partial: { z: context.W0.z * zk } });
    const at3           = at({ who: context.l, x: 0, pose: CRAB_LOW, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: take, hold: ease(seg(context.t, 0.05, 0.3)) };
    const drop          = ease(seg(time, SF_DROP, SF_UNDER));
    const rise          = ease(seg(time, SF_UNDER, SF_LET));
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
                    const factor   = progress / SF_FLY;
                    at3.x = lerp(L1.x, land.x, factor);
                    at3.p = { ...onShell(time, 0.6 + 0.4 * factor), pitch: lerp(-0.55, SHELL_P, ease(factor)) };
                    frame2.lHips = fly({ p0: top, p1: pl, time: SF_FLY, tau: progress });
                }
                else
                {
                    // down on his shell: a bonk, a bounce, and rocking on it, his legs and claws going
                    const second = time - SF_LAND;
                    const decay  = Math.exp(-second * 2.2);
                    at3.x = land.x;
                    const position = SHELL_P + 0.2 * Math.sin(second * 9) * decay;
                    const right    = 0.2 * Math.sin(second * 6.5) * decay;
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
        const first  = sfTau(t0);
        const second = sfTau(t1);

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
export const LO_SINK = 0.22;
export const LO_LIFT = 0.48;
export const LO_UP   = 0.82;
const LO_WALK        = 0.86;
const LO_SET         = 1.86;
const LO_BUMP        = 2.1;
const LO_TIP         = 2.3;
const LO_DOWN        = 2.72;
export const LO_HIGH = 0.38;
const LO_NEAR        = 0.72;
const LO_OUT         = 2.95;
const LO_TURN        = Math.PI / 4;

export const pedal = (ph: number): Partial<Pose> =>
{
    const sine   = Math.sin(ph);
    const second = Math.sin(ph + Math.PI);

    return { l0z: 0.35 + 0.45 * Math.max(0, sine), l1z: 0.35 + 0.45 * Math.max(0, second), l0k: 0.3 + 0.4 * Math.max(0, second), l1k: 0.3 + 0.4 * Math.max(0, sine), l0x: 0.25 + 0.1 * sine, l1x: 0.25 + 0.1 * second };
};

export const TSURI = { ...LIFT, bend: 0.4, pitch: -0.04, l0k: 0.75, l1k: 0.75, l0x: 0.55, l1x: 0.55 };

function loPath(context: Ctx, factor: number)
{
    const dir   = context.lSide;
    const angle = LO_TURN * factor;
    // (round the ring's middle: the angle from his own side, turning to the south)
    const radius = lerp(Math.abs(context.L0.x), LO_OUT, factor);

    return { x: dir * radius * Math.cos(angle), z: radius * Math.sin(angle) };
}

function liftOut(context: Ctx): Frame
{
    const time = context.t;
    const dir  = context.lSide;
    const zk   = 1 - ease(seg(context.t, 0, 0.5));
    const take = ease(seg(context.t, 0, 0.15));
    // the crab (L) at his straw, the champion (W) driving him there
    const at2           = at({ who: context.l, x: context.L0.x, pose: CRAB_LOW, partial: { z: context.L0.z * zk } });
    const at3           = at({ who: context.w, x: context.L0.x - dir * context.D * CLOSE, pose: DRIVE, partial: { z: context.L0.z * zk } });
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
    const wk       = ease(seg(time, LO_WALK, LO_SET));
    const position = loPath(context, wk);
    applyApplyAt32();

    function applyApplyAt32()
    {
        const yawW   = Math.atan2(dir * Math.cos(LO_TURN * wk), Math.sin(LO_TURN * wk));
        const fw: V3 = [Math.sin(yawW), 0, Math.cos(yawW)];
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
        const feet: At = { ...at2, x: position.x, z: position.z, yaw: crabYaw, p: { ...CRAB_LOW, l0k: 0.5, l1k: 0.5 }, air: 0 };
        const stand    = hipsAt(feet, context.ring);
        applyFeet();

        function applyFeet()
        {
            const back: V3 = [fw[0], 0, fw[2]];
            const land: At = { ...feet, x: position.x + fw[0] * 0.35, z: position.z + fw[2] * 0.35, p: { ...onShell(0, 0), pitch: SHELL_P } };
            const C0: V3   = [land.x + back[0] * 0.56, context.ring.ground(land.x, land.z) + SHELL_R, land.z + back[2] * 0.56];
            const pl       = onShellHips({ v3: C0, yaw: crabYaw, position: SHELL_P, right: 0, P0: SHELL_P, R0: 0 });

            if (time >= LO_BUMP && time < LO_DOWN)
            {
                // (tipping over about his heels, faster and faster; the last of it brought onto where his shell lands)
                const factor  = easeIn(seg(time, LO_BUMP + 0.05, LO_DOWN));
                const pitch   = lerp(0, SHELL_P, factor);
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
                const decay  = Math.exp(-second * 3);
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
        const first  = t0;
        const second = t1;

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
export const EP_SPIN  = 0.82;
const EP_FULL         = 1.55;
export const EP_BRAKE = 2.0;
export const EP_THROW = 2.3;
export const EP_LET   = 2.48;
export const EP_W     = 15;
export const EP_NEAR  = 0.74;
// Gravity for the epic (heavier than ours, so it all happens faster and harder, the same all through).
export const EP_G               = 16;
export const EP_FLY             = 1.74;
export const EP_APEX            = 0.79;
export const EP_LAND            = EP_LET + EP_FLY;
const EP_SLOW: [number, number] = [3.0, 3.5];
export const EP_LAND_REAL       = EP_SLOW[0] + (EP_SLOW[1] - EP_SLOW[0]) / 0.3 + (EP_LAND - EP_SLOW[1]);
const EP_STOP                   = 0.14;
export const epTau              = (time: number) => warp(time, [[EP_SLOW[0], 0.3], [EP_SLOW[0] + (EP_SLOW[1] - EP_SLOW[0]) / 0.3, 1], [EP_LAND_REAL, 0], [EP_LAND_REAL + EP_STOP, 1]]);
export const EP_COIN            = 14;
export const EP_TOP             = 0.4;
export const EP_MID             = mul(SHELL_AT, 0.5);

export function epAngle(time: number)
{
    const first  = Math.min(time, EP_FULL) - EP_SPIN;
    const second = Math.min(Math.max(time, EP_FULL), EP_BRAKE) - EP_FULL;
    const factor = seg(time, EP_BRAKE, EP_THROW);
    const up     = first > 0 ? (0.5 * EP_W * first * first) / (EP_FULL - EP_SPIN) : 0;
    // (braking: the speed falls to nothing, smoothly)
    const br = (EP_THROW - EP_BRAKE) * EP_W * (factor - factor * factor * factor + 0.5 * factor * factor * factor * factor) ;

    return up + EP_W * second + br;
}

export const epSpeed = (time: number) =>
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

export const epYawRel  = (context: Ctx) => face(context.w) + epAngle(EP_THROW) + Math.PI;
export const epYawLand = (context: Ctx) => epYawRel(context) + 0.5 * EP_COIN * (EP_FLY - EP_APEX);
