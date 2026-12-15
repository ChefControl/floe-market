import { type At, at, clamp01, crossed, type Ctx, DOWN_FRONT, ease, type FinishMove, type Frame, fly, hipsAt, lerp, lerpV, seg, type V3, warp } from '../finishRig';
import { BRACE, DRIVE, GRIP, LIE, LIFT, STANDOFF, steps, teeter } from '../poses';
import { mixPose, type Pose } from '../rikishi';
import { AIRBACK, BEATS_THRESHOLD, FG, FG_TURN, FIN, FIN_GRAB_SCALE_THRESHOLD, HUG, PI, SPIN_THROW_SCALE_THRESHOLD, STAR, SWUNG, add, fgT, hop, qAx, qYXZ, realOf, rot, spinePt, spun, squash, standAt, sub, swingK, turned, wrap } from './sharkRush';

function finGrab(context: Ctx): Frame
{
    const { time, lSide2, group } = makeLSide2();

    function makeLSide2()
    {
        const time   = fgT(context.t);
        const lSide2 = context.lSide;
        const group  = context.D * 0.88;

        return { time, lSide2, group };
    }

    const { ring, width, left } = makeRing();

    function makeRing()
    {
        const ring  = context.ring;
        const width = context.w;
        const left  = context.l;

        return { ring, width, left };
    }

    const sf               = context.L.item;
    const { sP, Cst, Sst } = makeCst();

    function makeCst()
    {
        const zk = 1 - ease(seg(time, 0, 0.4));
        const xc = (time2: number) => context.W0.x - lSide2 * 0.07 * ease(seg(time2, 0, 0.5));

        const cP = (time2: number): Pose =>
        {
            const scale = ease(seg(time2, FG.reach1, FG.set1));

            return { ...BRACE, twist: 0, side: 0, pitch: -0.1 - 0.06 * scale, bend: 0.6, head: -0.25, l0k: BRACE.l0k + 0.3 * scale, l1k: BRACE.l1k + 0.3 * scale };
        };

        const sP: Pose = { ...DRIVE, twist: 0, side: 0.3 * lSide2, bend: 1.1, head: -0.7, a0x: 1.0, a0z: 0.1, a0e: 0.9 };
        const into     = (time2: number) => ease(seg(time2, 0, 0.3));
        const Cst      = (time2: number) => at({ who: width, x: xc(time2), pose: mixPose(GRIP, cP(time2), into(time2)), partial: { z: context.W0.z * zk } });
        const Sst      = (time2: number) => at({ who: left, x: lerp(context.L0.x, xc(time2) + lSide2 * group, into(time2)), pose: steps(mixPose(GRIP, sP, into(time2)), time2 * 14, 0.1), partial: { z: context.L0.z * zk } });

        return { sP, Cst, Sst };
    }

    const reachK = ease(seg(time, FG.reach0, FG.reach1));

    const { hands, on, frame2 } = makeHands();

    function makeHands()
    {
        const hands = (at2: At, factor: number): NonNullable<Frame['reach']> =>
        {
            const v32  = hipsAt(at2, ring);
            const back = (x: number) => spinePt(at2, v32, [x, 0.48, -0.45]);

            return [['W', 0, back(-0.3), 1], ['W', 1, lerpV(back(0.3), spinePt(at2, v32, FIN(sf)), factor), 1]];
        };

        const on            = ease(seg(time, 0.1, 0.3));
        const frame2: Frame = { W: Cst(time), L: Sst(time), grip: 0, hold: [0, ease(seg(time, 0, 0.2)) * (1 - ease(seg(time, 0.36, FG.reach0)))] };

        return { hands, on, frame2 };
    }

    if (time < FG.set1)
    {
        frame2.reach = hands(frame2.L, reachK).map(([model, i, point, factor]) => [model, i, point, factor * on] as const);

        return frame2;
    }

    // the swing, about the champion's middle: he turns on his heels, the shark's feet scrambling round him
    return spinShark();

    function spinShark()
    {
        const { Cset, Sset, piv } = makeCset();

        function makeCset()
        {
            const Cset = Cst(FG.set1);
            const Sset = Sst(FG.set1);
            const piv  = hipsAt(Cset, ring);

            return { Cset, Sset, piv };
        }

        const { dur, th, sAt } = makeDur();

        function makeDur()
        {
            const dur         = FG.rel - FG.set1;
            const { th, sAt } = makeSAt();

            function makeSAt()
            {
                const th = (time2: number) => lSide2 * FG_TURN * swingK(seg(time2, FG.set1, FG.rel));

                const sAt = (time2: number): At =>
                {
                    const at2 = spun(Sset, piv, th(time2));

                    return { ...at2, p: steps(sP, time2 * 20, 0.2) };
                };

                frame2.hold = 0;

                return { th, sAt };
            }

            return { dur, th, sAt };
        }

        if (time < FG.rel)
        {
            const applyProgress = () =>
            {
                const progress = seg(time, FG.set1, FG.rel);
                const at2      = spun(Cset, piv, th(time));
                frame2.W = { ...at2, p: steps(Cset.p, th(time) * 5, 0.12) };
                frame2.L = sAt(time);
                frame2.reach = hands(frame2.L, 1);
                frame2.agitate = progress;
            };

            applyProgress();

            return frame2;
        }

        // let go: the shark flies on out past him, turning on as he was, tipping onto his back, and down on the floor
        const scale            = time - FG.rel;
        const { Srel, p0, pb } = makeSrel();

        function makeSrel()
        {
            const Srel = sAt(FG.rel);
            const p0   = hipsAt(Srel, ring);
            const pb   = hipsAt(sAt(FG.rel - 0.01), ring);

            return { Srel, p0, pb };
        }

        const v32 = sub(p0, pb).map(x => x / 0.01) as V3;

        return finishApplyLand();

        function finishApplyLand()
        {
            const wRel = lSide2 * FG_TURN * 1.7 / dur;
            let dy     = wrap(Math.atan2(lSide2, 0) - Srel.yaw);

            applyLand();

            function applyLand()
            {
                if (Math.sign(dy) !== Math.sign(wRel))
                {
                    dy += Math.sign(wRel) * 2 * PI;
                }

                const land = at({ who: left, x: -lSide2 * 4.93, pose: LIE, partial: { yaw: Srel.yaw + dy, z: Math.max(-1.2, Math.min(1.2, p0[2] + v32[2] * FG.fly)) } });
                const p1   = hipsAt(land, ring);

                if (scale < FG.fly)
                {
                    const factor = scale / FG.fly;
                    const hips   = fly({ p0, p1, time: FG.fly, tau: scale });
                    frame2.L = { ...Srel, yaw: Srel.yaw + dy * (1.6 * factor - 0.6 * factor * factor), p: { ...mixPose(Srel.p, AIRBACK, ease(clamp01(factor * 1.2))), pitch: lerp(Srel.p.pitch, LIE.pitch, ease(factor)) } };
                    frame2.lHips = hips;
                }
                else
                {
                    const second = scale - FG.fly;
                    frame2.L = { ...land, p: { ...mixPose({ ...AIRBACK, pitch: LIE.pitch }, LIE, ease(seg(second, 0, 0.2))), sq: squash(second) } };
                    frame2.lHips = add(p1, [0, hop(second), 0]);
                }

                // the champion: his turn carries him on round after him, his arm flung out, and he finds his balance
                const wc   = wRel * 0.9;
                const dec  = 0.5;
                const sc   = Math.min(scale, dec);
                const at3  = spun(Cset, piv, th(FG.rel) + wc * (sc - sc * sc / (2 * dec)));
                const pEnd = { ...Cset.p, pitch: -0.2 };
                frame2.W = { ...at3, p: scale < FIN_GRAB_SCALE_THRESHOLD ? steps(mixPose(pEnd, { ...teeter(time), a1x: 2.6 }, ease(seg(scale, 0, 0.3))), scale * 12, 0.14) : mixPose({ ...teeter(time), a1x: 2.6 }, STANDOFF, ease(seg(scale, 0.5, 0.95))) };
                const off = 0.94 * (1 - ease(seg(scale, 0, 0.1)));
                frame2.reach = hands(Srel, 1).map(([model, i, point]) => [model, i, point, off] as const);
            }

            frame2.agitate = 1 - ease(seg(scale, 0.5, 1.2));

            return frame2;
        }
    }

}

export const champTight: FinishMove = {
    lands: realOf(fgT, FG.rel + FG.fly), done: realOf(fgT, FG.end), frame: finGrab,
    beats({ context, fx, t0, t1 })
    {
        const first  = fgT(t0);
        const second = fgT(t1);

        if (crossed(first, second, 0.2))
        {
            fx.dust(fx.at('W', 'foot0'), 4, 0.6);
        }

        if (crossed(first, second, FG.reach1))
        {
            fx.kick('L', 3);
            fx.react('edge');
        }

        for (let step = FG.set1 + 0.15; step < FG.rel; step += 0.2)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('L', step % 0.4 < BEATS_THRESHOLD ? 'foot0' : 'foot1'), 4, 0.8);
            }
        }

        if (crossed(first, second, FG.rel))
        {
            fx.kick('L', 5);
            fx.hit(0, 0, 1.1);
        }

        void context;
    },
};
// ================= the spin (champGrand, and the epic gone mad) =================
interface Spin {

    lock: number; lift: number; rel: number;

    turn: number; a: number; tilt: number; rise: number; lean: number;
}
const WIND = 0.3;

export function spinAt(context: Ctx, time: number, spin2: Spin)
{
    const lSide2   = context.lSide;
    const group    = context.D * HUG;
    const ring     = context.ring;
    const width    = context.w;
    const left     = context.l;
    const zk       = 1 - ease(seg(time, 0, 0.4));
    const cx       = lerp(context.W0.x, context.L0.x - lSide2 * group, ease(seg(time, 0, 0.25)));
    const dur      = spin2.rel - spin2.lift;
    const span     = -lSide2 * spin2.turn - lSide2 * WIND;
    const wEnd     = span * (spin2.a + 2 * (1 - spin2.a)) / dur;
    const progress = seg(time, spin2.lift, spin2.rel);
    const th       = time < spin2.lift ? lSide2 * WIND * ease(seg(time, spin2.lock + 0.05, spin2.lift)) : lSide2 * WIND + span * (spin2.a * progress + (1 - spin2.a) * progress * progress);
    const om       = time < spin2.lift ? 0 : span * (spin2.a + 2 * (1 - spin2.a) * progress) / dur;
    const sp       = Math.abs(om / wEnd);
    // the champion: locks on, sinks under him, drives up, and turns on his heels, leaning back against him
    const sink     = Math.sin(PI * seg(time, spin2.lock, spin2.lock + 0.16)) * (time < spin2.lock + 0.16 ? 1 : 0);
    const up       = ease(seg(time, spin2.lock + 0.12, spin2.lift));
    const base     = mixPose(GRIP, LIFT, up);
    const cp: Pose = { ...base, l0k: base.l0k + 0.4 * sink, l1k: base.l1k + 0.4 * sink, pitch: -spin2.lean * sp, bend: base.bend + 0.1 * sp };

    return finishSpin2();

    function finishSpin2()
    {
        const C0  = at({ who: width, x: cx, pose: time < spin2.lift ? cp : steps(cp, th * 4.5, 0.12), partial: { z: context.W0.z * zk } });
        const piv = hipsAt(C0, ring);
        const at2 = spun(C0, piv, th);
        // the shark: braced at his straw, then off his feet, swung round with the champion, swinging out flatter the faster
        const S0 = (time2: number) => at({ who: left, x: context.L0.x, pose: { ...BRACE, pitch: -0.12, bend: 0.25 }, partial: { z: context.L0.z * (1 - ease(seg(time2, 0, 0.4))) } });

        if (time < spin2.lock)
        {
            return { C: at2, C0, piv, S: S0(time), sH: undefined as V3 | undefined, th, om, sp, wEnd };
        }

        const Sl   = S0(spin2.lock);
        const C0l  = at({ who: width, x: lerp(context.W0.x, context.L0.x - lSide2 * group, 1), pose: GRIP, partial: { z: context.W0.z * (1 - ease(seg(spin2.lock, 0, 0.4))) } });
        const rel0 = sub(hipsAt(Sl, ring), hipsAt(C0l, ring));
        const lift = spin2.rise * ease(seg(time, spin2.lock + 0.12, spin2.lift + 0.05));
        const flat = Math.sin(spin2.tilt * sp * sp);
        const v32  = rot(qAx({ x: 0, y: 1, z: 0, first: th }), rel0);
        const hL   = hipsAt(Sl, ring);
        const inK  = 1 - 0.1 * flat;
        // (never over the champion's shoulders: he holds him at his own chest's height, below his shoulders)
        const sH: V3 = [piv[0] + v32[0] * inK, Math.min(hL[1] + lift + 0.33 * flat, piv[1] + 0.3), piv[2] + v32[2] * inK];
        const hang   = ease(seg(time, spin2.lock + 0.1, spin2.lift + 0.1));
        const sp0    = mixPose(Sl.p, SWUNG, hang);
        const at3    = turned({ ...Sl, p: { ...sp0, l0x: sp0.l0x + 0.25 * Math.sin(time * 17), l1x: sp0.l1x - 0.25 * Math.sin(time * 17) } }, qYXZ(Sl.yaw + th, lerp(Sl.p.pitch, 0, hang) + spin2.tilt * sp * sp, 0), sH);

        return { C: at2, C0, piv, S: at3, sH, th, om, sp, wEnd };
    }
}

// ---------- SPIN THROW (champGrand) ----------
const SPIN: Spin = { lock: 0.28, lift: 0.58, rel: 1.95, turn: 1.5 * PI, a: 0.15, tilt: 0.95, rise: 0.22, lean: 0.05 };
const ST         = { fly: 0.45, end: 2.95 };
const stT        = (time: number) => warp(time, [[SPIN.rel, 0.45], [SPIN.rel + ST.fly / 0.45, 1]]);

function spinThrow(context: Ctx): Frame
{
    const time   = stT(context.t);
    const lSide2 = context.lSide;
    const ring   = context.ring;
    const left   = context.l;

    return finishSpin();

    function finishSpin()
    {
        if (time < SPIN.rel)
        {
            const scale = spinAt(context, time, SPIN);

            return { W: scale.C, L: scale.S, lHips: scale.sH, grip: ease(seg(time, 0, 0.2)), hold: 0.6 * (1 - ease(seg(time, SPIN.lock, SPIN.lift))), agitate: Math.max(0.3, scale.sp) };
        }

        // let go: he flies flat out on a low arc off the mound, spinning on as he was, face down onto the floor
        const radius        = spinAt(context, SPIN.rel, SPIN);
        const rb            = spinAt(context, SPIN.rel - 0.01, SPIN);
        const scale2        = time - SPIN.rel;
        const p0            = radius.sH!;
        const value         = sub(p0, rb.sH!).map(x => x / 0.01);
        const spin          = Math.sign(radius.om) * PI;
        const yaw0          = radius.S.yaw;
        const land          = standAt(at({ who: left, x: 0, pose: DOWN_FRONT, partial: { yaw: yaw0 + spin } }), [lSide2 * 5.05, 0, p0[2] + value[2] * ST.fly], ring);
        const p1            = hipsAt({ ...land, air: 0 }, ring);
        const frame2: Frame = { W: radius.C, L: radius.S, grip: 1 - ease(seg(scale2, 0, 0.06)), hold: 0, agitate: 1 };
        const Srel          = spinAt(context, SPIN.rel, SPIN).S;

        applyEase();

        function applyEase()
        {
            if (scale2 < ST.fly)
            {
                const factor   = scale2 / ST.fly;
                const hips     = fly({ p0, p1, time: ST.fly, tau: scale2 });
                const rotation = qYXZ(yaw0 + spin * factor, lerp(SPIN.tilt * radius.sp * radius.sp, DOWN_FRONT.pitch, ease(factor)), 0);
                frame2.L = turned({ ...Srel, p: mixPose(Srel.p, STAR, ease(clamp01(factor * 1.3))) }, rotation, hips);
                frame2.lHips = hips;
            }
            else
            {
                const second = scale2 - ST.fly;
                const a0     = { ...land, air: 0 };
                frame2.L = { ...a0, p: { ...mixPose(STAR, DOWN_FRONT, ease(seg(second, 0, 0.2))), sq: squash(second, 0.2) } };
                frame2.lHips = add(p1, [0, hop(second, 0.06), 0]);
            }

            // the champion: dizzy, his turn carries him on round, and he staggers to a stop facing where the shark went
            const dec = 0.55;
            const sc  = Math.min(scale2, dec);
            const th  = radius.th + radius.om * (sc - sc * sc / (2 * dec));
            const at2 = spun(radius.C0, radius.piv, th);
            frame2.W = { ...at2, p: scale2 < SPIN_THROW_SCALE_THRESHOLD ? steps(mixPose(radius.C.p, teeter(time), ease(seg(scale2, 0, 0.3))), th * 4.5, 0.14) : mixPose(teeter(time), STANDOFF, ease(seg(scale2, 0.55, 1.0))) };
            frame2.agitate = 1 - ease(seg(scale2, 0.5, 1.2));
        }

        return frame2;
    }
}

export const champGrand: FinishMove = {
    lands: realOf(stT, SPIN.rel + ST.fly), done: realOf(stT, ST.end), front: true, frame: spinThrow,
    beats({ context, fx, t0, t1 })
    {
        const first  = stT(t0);
        const second = stT(t1);

        if (crossed(first, second, SPIN.lock + 0.12))
        {
            fx.kick('W', 3);
            fx.kick('L', 3);
        }

        if (crossed(first, second, SPIN.lift))
        {
            fx.react('edge');
        }

        // (his heels grinding round in the clay)
        for (let step = SPIN.lift + 0.2; step < SPIN.rel; step += 0.16)
        {
            if (crossed(first, second, step))
            {
                fx.dust(fx.at('W', 'foot0'), 3 + Math.round(4 * seg(step, SPIN.lift, SPIN.rel)), 0.8);
            }
        }

        if (crossed(first, second, SPIN.rel))
        {
            fx.hit(0, 0, 1.1);
            fx.dust(fx.at('W', 'foot1'), 8, 1.0);
        }

        void context;
    },
};
// ---------- SHARKNADO (epic) ----------
export const NADO: Spin = { lock: 0.28, lift: 0.55, rel: 2.35, turn: 3.5 * PI, a: 0.1, tilt: 1.2, rise: 0.15, lean: 0.03 };
export const EP         = { stop: 0.12, fly: 1.9, g: 16, slow0: 0.45, slow1: 0.95, end: 2.75 };

export const epT = (time: number) =>
{
    const r0  = NADO.rel + EP.stop;
    const sl0 = r0 + EP.slow0;
    const sl1 = sl0 + (EP.slow1 - EP.slow0) / 0.32;
    const hit = sl1 + (EP.fly - EP.slow1);

    return warp(time, [[NADO.rel, 0], [r0, 1], [sl0, 0.32], [sl1, 1], [hit, 0], [hit + 0.16, 1]]);
};

export const EP_HIT = NADO.rel + EP.fly;
