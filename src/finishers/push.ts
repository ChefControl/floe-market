// The push-out (yorikiri): how most fights end, a local's and a plain boss fight's. The loser's heels dig in at his
// straw and give an inch at a time; the winner sinks under him and lifts by the belt, both hands on it, the loser's
// heels leave the clay; slowed, he's tipped back over the straw, the winner's hands let go as he goes, and he falls off
// the mound under gravity, turning onto his back, and lands with a bounce; the winner, carried on by his own shove,
// teeters at the edge. (Also the pattern for every finisher: finishRig.ts.)
import { at, clamp01, crossed, ease, type FinishMove, fly, hipsAt, lerp, seg, type Ctx, type Frame, type V3, warp } from '../finishRig';
import { BRACE, DRIVE, LIE, LIFT, SHOVE, steps, TIPPED, teeter } from '../poses';
import { mixPose } from '../rikishi';

/** The move's clock: slowed to 0.39 from 1.0 s (the lift's top) to 1.9 s (as he goes over), then on at speed. */
const tau = (time: number) => warp(time, [[1.0, 0.39], [1.9, 1]]);
/** On its clock: the heave starts, the fall starts, he lands. */
const HEAVE = 1.0, FALL = 1.35, DOWN = 1.75;
/** Where the loser lands, and how long he's off the ground after he's let go. */
const OUT = 1.6;

function frame(context: Ctx): Frame {
  // (chest to chest, pressed: the bellies give, so the hands reach the belt)
  const time = tau(context.t), dir = context.lSide, distance = context.D * 0.85, width = context.w, left = context.l;
  const straw = dir * (context.ring.r + 0.05), land = dir * (context.ring.half + OUT), over = straw + dir * 0.38;
  const zk = 1 - ease(seg(context.t, 0, 0.5));
  const at2 = at({ who: width, x: context.W0.x, pose: DRIVE, partial: { z: context.W0.z * zk } }), at3 = at({ who: left, x: context.L0.x, pose: BRACE, partial: { z: context.L0.z * zk } });
  // (a puffer, blown up and winning, can't get his arms round anyone: he pushes him out with his belly and his hands)
  const belly = context.kind === 'puffer' && width === 1;
  const frame2: Frame = { W: at2, L: at3, grip: belly ? 0 : ease(seg(context.t, 0, 0.15)), hold: belly ? 0 : 0.7 };
  if (time < 0.7) {
    // heels on the straw: he gives ground an inch at a time
    at3.x = lerp(context.L0.x, straw, ease(time / 0.7)); at2.x = at3.x - dir * distance;
    at2.p = steps(DRIVE, time * 16, 0.12); at3.p = { ...BRACE, pitch: -0.1 - 0.05 * Math.sin(time * 13), bend: 0.45 };
  } else if (time < HEAVE) {
    // the lift by the belt: he sinks under him first, then drives up through his legs, and the heels leave the straw
    const sink = Math.sin(Math.PI * seg(time, 0.7, 0.8)) * (time < 0.8 ? 1 : 0), factor = ease(seg(time, 0.78, HEAVE));
    at3.x = straw + dir * 0.08 * factor; at2.x = at3.x - dir * distance * (1 - 0.05 * factor);
    at2.p = { ...mixPose(DRIVE, LIFT, factor), l0k: lerp(DRIVE.l0k, LIFT.l0k, factor) + 0.35 * sink, l1k: lerp(DRIVE.l1k, LIFT.l1k, factor) + 0.35 * sink };
    at3.air = 0.14 * factor; at3.p = mixPose({ ...BRACE, pitch: -0.1, bend: 0.45 }, TIPPED, factor);
    frame2.hold = lerp(0.7, 0.3, factor);
  } else if (time < FALL) {
    // the heave: tipped back over the straw, his hands off the winner's belt and flailing; the winner's let go as he goes
    const factor2 = (time - HEAVE) / (FALL - HEAVE);
    at3.x = straw + dir * (0.08 + 0.3 * factor2 * factor2); at2.x = straw - dir * distance * 0.95 + dir * (0.08 + 0.3 * ease(factor2));
    at2.p = mixPose(LIFT, SHOVE, ease(factor2)); at3.air = 0.14 * (1 - factor2 * factor2);
    at3.p = { ...TIPPED, pitch: lerp(-0.28, -0.7, factor2), bend: 0.2 * (1 - factor2), l0x: 0.35 + 0.4 * factor2, a0x: 2.0 + Math.sin(time * 18) * 0.5, a0z: 1.1, a1x: 2.2 + Math.cos(time * 18) * 0.5, a1z: 1.1 };
    frame2.grip = 1 - ease(seg(factor2, 0.4, 1)); frame2.hold = 0.3 * (1 - factor2);
  } else {
    // the fall: off the mound under gravity, his middle on a falling arc, turning onto his back as he goes; down with
    // a bounce
    const from = { ...at3, x: over, air: 0, p: { ...TIPPED, pitch: -0.7, bend: 0, l0x: 0.75, a0x: 2.4, a0z: 1.2, a1x: 2.4, a1z: 1.2 } };
    const to = { ...at3, x: land, p: LIE }, p0 = hipsAt(from, context.ring), p1 = hipsAt(to, context.ring);
    at2.x = straw - dir * distance * 0.95 + dir * 0.38; at2.p = SHOVE; frame2.grip = 0; frame2.hold = 0;
    if (time < DOWN) {
      const factor3 = (time - FALL) / (DOWN - FALL);
      at3.x = lerp(over, land, factor3); at3.p = mixPose(from.p, LIE, ease(factor3));
      frame2.lHips = fly({ p0, p1, time: DOWN - FALL, tau: time - FALL }) as V3;
      at2.x += dir * 0.12 * ease(factor3); at2.p = mixPose(SHOVE, teeter(time), ease(clamp01(factor3 * 2)));
    } else {
      const second = time - DOWN;
      at3.x = land; at3.p = second < 0.14 ? { ...LIE, sq: 1 - 0.16 * Math.sin((second / 0.14) * Math.PI) } : LIE;
      at3.air = second < 0.22 ? 0.07 * Math.sin((second / 0.22) * Math.PI) : 0;
      at2.x += dir * 0.12; at2.p = teeter(time);
    }
  }
  if (belly) { frame2.grip = frame2.hold = 0; if (time < FALL) at2.p = { ...at2.p, a0x: 1.5, a1x: 1.5, a0z: -0.1, a1z: -0.1, a0e: 0.25 + 0.2 * Math.sin(time * 14), a1e: 0.25 - 0.2 * Math.sin(time * 14) }; }
  return frame2;
}

export const push: FinishMove = {
  lands: 2.3, done: 2.55, frame,
  beats({ context, fx, t0, t1 }) {
    const first = tau(t0), second = tau(t1);
    // his heels scraping at the straw, the lift's grunt, and the camera in for the heave
    for (let step = 0.1; step < 0.7; step += 0.15) if (crossed(first, second, step)) { fx.dust(fx.at('L', 'foot0'), 3, 0.6); fx.kick('L', 0.8); }
    if (crossed(first, second, 0.85)) { fx.kick('L', 2); fx.kick('W', 1.5); }
    if (crossed(first, second, HEAVE)) fx.hit(0, 0, 1.1);
    void context;
  },
};
