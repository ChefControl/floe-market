import { type At, at, type Ctx, crossed, ease, easeOut, face, type FinishMove, fly, type Frame, G, hipsAt, lerp, type Ring, seg, type V3, warp } from '../finishRig';
import { BRACE, DRIVE, LIE, LIFT, steps, teeter } from '../poses';
import { mixPose, type Pose, pose } from '../rikishi';
import { BALL, BEATS_THRESHOLD, BEATS_THRESHOLD_2, BIG_SQUEEZE_DISTANCE_THRESHOLD, BIG_SQUEEZE_OTHER_THRESHOLD, DANGLE, FLOP, HOPS, HUG, LIMP, PB, PB_K, PB_LAND, POP_CONTEXT_T_THRESHOLD, SPLAT, SPRAWL, THROW, bounce, bump, flap, from0, herm, hop, hugD, jet, jetAim, jetFit, pbT, puff0, puffBounce, realAt } from './pufferBounce';

export const heavy: FinishMove = {
    lands: realAt(PB_K, PB_LAND), done: realAt(PB_K, PB.settle) + 0.25, frame: puffBounce,
    beats({ context, fx, t0, t1 })
    {
        const first  = pbT(t0);
        const second = pbT(t1);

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
const SQUEEZED                 = { ...BRACE, bend: 0.35, head: -0.3, pitch: 0.05, a0x: 0.7, a0z: 1.1, a1x: 0.7, a1z: 1.1 };
const LURCH                    = { ...DRIVE, bend: 0.85, head: -0.4, a0x: 1.5, a1x: 1.5, a0z: 0.25, a1z: 0.25, a0e: 0.3, a1e: 0.3 };

function popFlight(context: Ctx, rel: At)
{
    const scale = -context.lSide;
    const ring  = context.ring;
    const p0    = hipsAt(rel, ring);
    // (the far corner behind him, past the straw, on the ring's top)
    const aim      = { x: -scale * 2.38, z: -2.28 };
    const dx       = aim.x - p0[0];
    const dz       = aim.z - p0[2];
    const dl       = Math.hypot(dx, dz);
    const height   = [dx / dl, dz / dl];
    const yawAt    = (tau: number) => rel.yaw + PO.spin * (tau < PO.te ? tau - (0.35 * tau * tau) / PO.te : 0.65 * PO.te + 0.3 * (tau - PO.te));
    const land: At = { x: aim.x, z: aim.z, yaw: yawAt(PO.fly), p: SPLAT, air: 0 };
    const p1       = hipsAt(land, ring);
    const v3: V3   = [height[0] * PO.push[0], PO.push[1], height[1] * PO.push[0]];

    return { p0, p1, a: v3, v0: jetAim({ p0, p1, v3, te: PO.te, time: PO.fly, group: G }), h: height, land, yawAt };
}

function pop(context: Ctx): Frame
{
    const time          = poT(context.t);
    const scale         = -context.lSide;
    const width         = context.w;
    const left          = context.l;
    const zk            = 1 - ease(seg(context.t, 0, 0.5));
    const press         = ease(seg(context.t, 0, 0.25));
    const pk            = Math.max(puff0(context), 0.85);
    const environment   = scale * (context.ring.r + 0.02);
    const at2           = at({ who: width, x: context.W0.x, pose: BRACE, partial: { z: context.W0.z * zk } });
    const at3           = at({ who: left, x: context.L0.x, pose: DRIVE, partial: { z: context.L0.z * zk } });
    const frame2: Frame = { W: at2, L: at3, grip: ease(seg(context.t, 0.05, 0.32)), hold: 0, agitate: 1 };
    // the drive, and the squeeze
    const sqz   = ease(seg(time, PO.drive, PO.pop - 0.1));
    const shake = sqz * Math.sin(time * 47) * 0.025;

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
            const tau   = time - PO.pop;
            const rel   = relAt(PO.pop);
            const fight = popFlight(context, rel);
            frame2.grip = 1 - ease(seg(tau, 0, 0.05));
            const lurch = easeOut(seg(time, PO.pop, PO.pop + 0.45));
            const back  = ease(seg(time, PO.pop + 0.4, PO.pop + 0.9));
            at2.x = wx(PO.pop) - scale * 0.3 * lurch;
            at2.p = mixPose(mixPose(HUG, steps(LURCH, tau * 16, 0.15 * (1 - lurch)), ease(seg(tau, 0, 0.12))), { ...teeter(time), bend: 0.2, l0x: 0.2, l1x: 0.1 }, back);
            at2.p = { ...at2.p, head: at2.p.head - 0.55 * bump(tau, 0.3) };
            at2.yaw = lerp(face(width), Math.atan2(fight.land.x - at2.x, fight.land.z - at2.z), ease(seg(time, PO.pop + 0.5, PO.pop + 1.1)));

            const applyFight = () =>
            {
                if (tau < PO.fly)
                {
                    const factor = tau / PO.fly;
                    const entry  = Math.min(tau, PO.te) / PO.te;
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
                    const sk       = 0.28 * easeOut(seg(distance, 0, PO.skid));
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
        const first  = poT(t0);
        const second = poT(t1);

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
    const lSide2      = context.lSide;
    const width       = context.w;
    const left        = context.l;
    const ring        = context.ring;
    const zk          = 1 - ease(seg(context.t, 0, 0.5));
    const press       = ease(seg(context.t, 0, 0.3));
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
        const at3           = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
        const frame2: Frame = { W: at2, L: at3, grip: ease(seg(context.t, 0.04, 0.3)), hold: 0, puff, agitate: time < BS.squeeze ? 1 : 0 };
        const lx            = lerp(context.L0.x, environment, ease(seg(time, 0, BS.close)));
        const carry         = lSide2 * BS.step * ease(seg(time, BS.lift, BS.carry));
        at3.x = lx + carry;
        at2.x = lx + carry - lSide2 * hugD(context, puff, press);
        const lift     = ease(seg(time, BS.lift - 0.28, BS.lift));
        const sink     = bump(time - (BS.lift - 0.4), 0.16);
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
                    const shake   = Math.sin(time * 41) * 0.03 * (1 - factor2);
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
                    const at5      = bossHeld(BS.carry);
                    const pa       = hipsAt(at5, ring);
                    const land: At = { ...at5, x: lSide2 * 4.95, air: 0, p: LIE };
                    const pr: V3   = [pa[0] + lSide2 * 0.4, pa[1] + 0.18, pa[2]];
                    const p1       = hipsAt(land, ring);
                    const vr: V3   = [(p1[0] - pr[0]) / BS.fly, (p1[1] - pr[1]) / BS.fly + 0.5 * G * BS.fly, 0];
                    const hk       = seg(time, BS.carry, BS.heave);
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
                                const from  = { ...DANGLE, pitch: -0.45, l0x: 0.85 };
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
        const first  = bsT(t0);
        const second = bsT(t1);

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
export const GE                 = 16;
export const EP                 = { close: 0.3, swell: 0.7, pop: 1.62, te: 1.0, top: 5.3, vTop: 0.9 };
const LIE_Y                     = hipsAt({ x: 0, z: 0, yaw: 0, p: LIE, air: 0 }, { ground: () => 0 } as unknown as Ring)[1];
export const EP_DROP            = (EP.vTop + Math.sqrt(EP.vTop ** 2 + 2 * GE * (EP.top - LIE_Y))) / GE;
export const EP_LAND            = EP.pop + EP.te + EP_DROP;
const EP_K0: [number, number][] = [[EP.pop, 0], [EP.pop + 0.18, 1], [EP.pop + 0.18 + EP.te - 0.05, 0.25], [EP.pop + 0.18 + EP.te - 0.05 + 0.6, 1]];
export const EP_LANDR           = realAt(EP_K0, EP_LAND);
const EP_K: [number, number][]  = [...EP_K0, [EP_LANDR, 0], [EP_LANDR + 0.16, 1]];
export const epT                = (time: number) => warp(time, EP_K);
export const SHIELD             = pose({ bend: -0.1, head: -0.35, a0x: 2.3, a0z: 0.5, a0e: 1.3, a1x: 2.1, a1z: 0.6, a1e: 1.4, l0x: 0.5, l0z: 0.5, l0k: 0.8, l1x: -0.2, l1z: 0.35, l1k: 0.2 });
export const LOOK_UP            = pose({ bend: -0.22, head: -0.75, a0x: 0.3, a0z: 0.4, a0e: 0.4, a1x: 0.3, a1z: 0.4, a1e: 0.4, l0x: 0.3, l0z: 0.5, l0k: 0.5, l1x: 0.3, l1z: 0.5, l1k: 0.5 });

export function epicFlight(context: Ctx, rel: At)
{
    const lSide2   = context.lSide;
    const ring     = context.ring;
    const p0       = hipsAt(rel, ring);
    const land: At = { x: lSide2 * 5.05, z: 0.25, yaw: face(context.l), p: SPLAT, air: 0 };
    const p1       = hipsAt(land, ring);
    const pe: V3   = [lSide2 * 4.55, EP.top, 0.15];
    const ve: V3   = [(p1[0] - pe[0]) / EP_DROP, EP.vTop, (p1[2] - pe[2]) / EP_DROP];

    return { p0, p1, pe, ve, land, ...jetFit({ p0, p1: pe, v1: ve, te: EP.te, group: GE }) };
}
