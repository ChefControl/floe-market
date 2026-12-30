import { boss, CY, RING, RING_TOP } from './cellar';
import { currentFight, payLen } from './fight';
import { aftermath, drive as driveRig, type Frame } from './finishRig';
import { updEpic } from './epicFx';
import { leanTo, turnTo, watch } from './gyoji/gaze';
import { quietly } from './kit';
import { crowd } from './ringSound';
import { mixPose } from './rikishi';
import { CROUCHING_TIME_THRESHOLD, CROUCHING_TIME_THRESHOLD_2, DOHYO_STEP_COUNT_2, POINTING_TIME_THRESHOLD, POINTING_TIME_THRESHOLD_2, POSE_RIVAL_PUFF_TO_THRESHOLD, POSE_RIVAL_PUFF_TO_THRESHOLD_2, champ, crouchAt, ease, ground, lerp, partner, ringCam, ritual, rival, type At, word } from './ringRitual';

export { ringCam } from './ringRitual';
import { dressRival, fightAt, fightBeats, gyoji, moments, rig, ringBeatsState, startResult, where } from './ringBeats';
import { BLEND, ORIGIN, drums, finishFx, finishPose, place, shown, spar, temper, updHits, warmUp } from './ringEffects';

export { finishCam } from './ringEffects';

function resultAt(time: number, dt: number): [At, At]
{
    if (!ringBeatsState.res)
    {
        startResult();
    }

    const right     = ringBeatsState.res!;
    const { mv, c } = right;

    const frame2 = applyFrame2();

    if (frame2.agitate !== undefined)
    {
        rival.agitate = frame2.agitate;
    }

    const cam   = frame2.cam ?? {};
    const ease2 = Math.min(1, dt * 3);
    ringCam.y += ((cam.y ?? 0) - ringCam.y) * ease2;
    ringCam.wide += ((cam.wide ?? 0) - ringCam.wide) * ease2;
    ringCam.take = !!cam.take;
    const got = driveRig({ frame2, rikishiModel: c.W, rikishiModel2: c.L, origin: ORIGIN, ring: rig, dt });

    if (time < mv.done)
    {
        right.last = got;
    }

    return c.w ? [got[1], got[0]] : [got[0], got[1]];

    function applyFrame2(): Frame
    {
        let frame2: Frame;

        if (time < mv.done)
        {
            frame2 = mv.frame({ ...c, t: time });
        }
        else
        {
            right.left ??= right.last;
            const [at2, at3] = aftermath({ context: c, progress: time - mv.done, len: payLen() - mv.done, We: right.left[0], Le: right.left[1], front: mv.front });
            frame2 = { W: at2, L: at3 };
        }

        // (a result that started from somewhere else, a bout cut short, blends on from where they were)
        if (from && since < blend)
        {
            const factor = ease(since / blend);
            const mix    = (first: At, second: At): At => ({ x: lerp(first.x, second.x, factor), z: lerp(first.z, second.z, factor), yaw: lerp(first.yaw, second.yaw, factor), p: mixPose(first.p, second.p, factor), air: lerp(first.air, second.air, factor) });
            frame2 = { ...frame2, W: mix(from[c.w], frame2.W), L: mix(from[c.l], frame2.L) };
        }

        if (c.kind === 'puffer' && frame2.puff !== undefined)
        {
            rival.puffTo = rival.puff = frame2.puff;
        }

        return frame2;
    }
}

quietly(() =>
{
    for (let i = 0; i < DOHYO_STEP_COUNT_2; i++)
    {
        Math.random();
    }
});
let since                 = 0;
let from: [At, At] | null = null;
let blend                 = 0.5;
let puffed                = false;

function pose2(dt: number)
{
    const bout2 = currentFight().bout;
    const time  = bout2.t;

    rival.visible = !currentFight().quiet || !!currentFight().rush;

    if (!rival.visible)
    {
        const at2 = warmUp(currentFight().t);
        place(champ, at2, dt);
        shown[0] = at2;

        return;
    }

    dressRival();
    rival.agitate = bout2.phase === 'fight' ? 1 : 0;

    poseRival();

    function poseRival()
    {
        if (rival.kind === 'puffer')
        {
            rival.puffTo = temper(bout2.phase, time);

            if (rival.puffTo > POSE_RIVAL_PUFF_TO_THRESHOLD && !puffed)
            {
                word('PUFF!', where(rival.neck).setY(CY + 2.5), { size: 1.0, fill: '#FFE07A' });
            }

            puffed = rival.puffTo > POSE_RIVAL_PUFF_TO_THRESHOLD_2;
        }

        const pair = applyPay();

        shown[0] = pair[0];
        shown[1] = pair[1];
        ringCam.at.x = RING.x + (pair[0].x + pair[1].x) / 2;
        ringCam.at.z = RING.z + (pair[0].z + pair[1].z) / 2;

        // the referee follows the pair from behind, crouches with them, watches the loser fall, and points his fan at the winner
        placeGyoji();

        function applyPay(): [At, At]
        {
            let pair: [At, At];

            if (bout2.phase === 'prep')
            {
                pair = [ritual(time, 0), ritual(time, 1)];
            }
            else if (bout2.phase === 'sit')
            {
                pair = [crouchAt(time, 0), crouchAt(time, 1)];
            }
            else if (bout2.phase === 'fight')
            {
                fightBeats(time, dt);
                pair = fightAt(time);
                finishPose(pair);
                ringBeatsState.end = pair;
            }
            else
            {
                pair = resultAt(time, dt);
            }

            // a phase that started from somewhere else (a bout cut short, a rush rung mid-ritual) blends on from where they were
            if (bout2.phase !== 'pay' && from && since < blend)
            {
                const factor = ease(since / blend);
                pair = pair.map((at3, i) => ({ x: lerp(from![i].x, at3.x, factor), z: lerp(from![i].z, at3.z, factor), yaw: lerp(from![i].yaw, at3.yaw, factor), p: mixPose(from![i].p, at3.p, factor), air: lerp(from![i].air, at3.air, factor) })) as [At, At];
            }

            if (bout2.phase !== 'pay')
            {
                place(champ, pair[0], dt);
                place(rival, pair[1], dt);
                ringCam.y = ringCam.wide = 0;
                ringCam.take = false;
            }

            return pair;
        }

        function placeGyoji()
        {
            const ph     = bout2.phase;
            const middle = (pair[0].x + pair[1].x) / 2;

            const chooseWant2 = () =>
            {
                if (ph === 'fight')
                {
                    return middle * 0.7;
                }

                if (ph === 'pay' && time < 2)
                {
                    return middle * 0.4;
                }

                return 0;
            };

            const want = chooseWant2();
            gyoji.x += (want - gyoji.x) * Math.min(1, dt * 3);
            gyoji.root.position.set(RING.x + gyoji.x, CY + ground(gyoji.x, -1.75), RING.z - 1.75);
            const crouching = (ph === 'sit' && time > CROUCHING_TIME_THRESHOLD) || (ph === 'fight' && time < CROUCHING_TIME_THRESHOLD_2) ? 1 : 0;
            const landed    = ph === 'pay' ? time - ringBeatsState.res!.mv.lands : 0;
            const pointing  = landed > POINTING_TIME_THRESHOLD && landed < POINTING_TIME_THRESHOLD_2;
            gyoji.body.position.y = -0.18 * crouching;
            gyoji.hakama.scale.set(1 + 0.12 * crouching, 1 - 0.3 * crouching, 1 + 0.12 * crouching);

            const chooseY = (): number =>
            {
                if (pointing)
                {
                    if (bout2.win)
                    {
                        return 0.9;
                    }

                    return -0.9;
                }

                if (ph === 'fight')
                {
                    return Math.sin(currentFight().t * 0.8) * 0.2;
                }

                return 0;
            };

            const turnGyoji = () =>
            {
                if (landed < 0)
                {
                    watch(gyoji, (bout2.win ? rival : champ).chestAt, dt);

                    return;
                }

                turnTo(gyoji, chooseY(), dt);
                leanTo(gyoji, 0.25 * crouching, dt);
            };

            turnGyoji();

            const chooseSet2 = (): number =>
            {
                if (pointing)
                {
                    if (bout2.win)
                    {
                        return 0.6;
                    }

                    return -0.6;
                }

                return 0;
            };

            const chooseSet = (): number =>
            {
                if (pointing)
                {
                    return -1.4;
                }

                if (crouching)
                {
                    return -1.5;
                }

                if (ph === 'fight')
                {
                    return -1.2 + Math.sin(currentFight().t * 4) * 0.25;
                }

                return -0.9;
            };

            gyoji.arms[1].rotation.set(chooseSet(), 0, chooseSet2());
            gyoji.arms[0].rotation.x = crouching ? -0.6 : -0.15;

            if (ph === 'fight')
            {
                gyoji.root.position.y += Math.abs(Math.sin(currentFight().t * 6)) * 0.03;
            }
        }
    }
}

export function openRing()
{
    gyoji.root.visible = champ.visible = rival.visible = partner.visible = true;
    gyoji.root.position.set(RING.x, CY + RING_TOP, RING.z - 1.75);

    pose2(0);
    spar(0);
}

let shut = false;

export function updDohyo(dt: number)
{
    if (!gyoji.root.visible)
    {
        return;
    }

    const ph     = currentFight().bout.phase;
    const fight2 = currentFight().bout.t;
    const quiet  = currentFight().quiet && !currentFight().rush;

    advanceWas();

    shut = quiet;
    moments(ph, fight2);
    pose2(dt);
    ringBeatsState.was = { phase: ph, t: fight2 };
    spar(dt);
    drums();
    updHits(dt);
    finishFx(dt);
    updEpic(dt);
    // Mr. Fugu puffs up when the house roars
    boss.puffTo = crowd.excite > 1 ? 1 : 0;
    boss.update(dt);

    function advanceWas()
    {
        if (ph !== ringBeatsState.was.phase || (shut && !quiet))
        {
            from = ringBeatsState.was.phase ? [{ ...shown[0] }, { ...shown[1] }] : null;
            since = 0;
            blend = shut && !quiet ? 1.8 : BLEND;
        }
        else
        {
            since += dt;
        }
    }
}

export const ring = { champ, rival, partner, gyoji: gyoji.root };
