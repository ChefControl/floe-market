import { CanvasTexture, Sprite, SpriteMaterial, Vector3 } from 'three';
import { PIT_STEPS, RING, RING_HALF, RING_R, RING_TOP } from './cellar';
import { isHigh } from './graphics';
import { quietly } from './kit';
import { ctx2d, FONT, rr, scene } from './render';
import { CHAMP_BELT, LOCAL_BELTS, mixPose, type Pose, pose, RikishiModel } from './rikishi';
import { CROUCH, CROUCH1, RISE, SHIKO_LOW, SQUAT, STAND, shikoUp, sideways, walk } from './poses';

const DOHYO_STEP_COUNT                        = 324;
const RITUAL_TT_LIMIT                         = 4;
const RITUAL_TT_THRESHOLD                     = 6.5;
const FIRST_FACTOR_THRESHOLD                  = 0.3;
const FIRST_FACTOR_THRESHOLD_2                = 0.42;
const TW_FACTOR_THRESHOLD                     = 0.3;
const TW_FACTOR_THRESHOLD_2                   = 0.42;
const RITUAL_FACTOR_THRESHOLD                 = 0.3;
const RITUAL_SECOND_THRESHOLD                 = 6.5;
export const POINT_COLOR_THRESHOLD            = 0.8;
export const POINT_COLOR_THRESHOLD_2          = 1.08;
export const POINT_COLOR_THRESHOLD_3          = 1.22;
const RITUAL_SECOND_LIMIT                     = 6.0;
const RITUAL_SECOND_THRESHOLD_2               = 9.5;
const SL_PROGRESS_THRESHOLD                   = 1.6;
const RITUAL_PROGRESS_THRESHOLD               = 1.6;
const RITUAL_PROGRESS_THRESHOLD_2             = 1.1;
const RITUAL_PROGRESS_THRESHOLD_3             = 1.7;
const RITUAL_PROGRESS_LIMIT                   = 3.0;
const STAMPED_STEP_COUNT                      = 3;
const CROUCH_AT_TIME_THRESHOLD                = 3.4;
const GRIPPED_PROGRESS_THRESHOLD              = 3.2;
const GRIPPED_PROGRESS_THRESHOLD_2            = 3.8;
const GRIPPED_PROGRESS_THRESHOLD_3            = 8.6;
const GRIPPED_PROGRESS_LIMIT                  = 9.0;
const GRIPPED_PROGRESS_THRESHOLD_4            = 10.1;
const GRIPPED_PROGRESS_THRESHOLD_5            = 10.6;
const BUMP_PROGRESS_THRESHOLD                 = 9.35;
const BUMP_PROGRESS_THRESHOLD_2               = 9.85;
export const LOCKED_HARD_THRESHOLD            = 0.7;
export const STAND_OFF_HARD_THRESHOLD         = 0.3;
export const FIGHT_AT_PROGRESS_THRESHOLD      = 0.36;
export const DOHYO_STEP_COUNT_2               = 40;
const WORD_TEXT_LENGTH                        = 4;
export const BURSTS_STEP_COUNT                = 10;
export const UPD_HITS_FACTOR_THRESHOLD        = 0.75;
export const UPD_HITS_SECOND_T_THRESHOLD      = 0.3;
export const FINISH_FX_FINISH_CAM_K_THRESHOLD = 0.05;
export const LOUD_CROWD_EXCITE_THRESHOLD      = 0.5;
export const MOMENTS_BOUT2_TUG_THRESHOLD      = 0.82;
export const MOMENTS_BOUT2_TUG_THRESHOLD_2    = 0.5;
export const FIGHT_BEATS_PROGRESS_THRESHOLD   = 1.2;
export const FIGHT_BEATS_GROUP_THRESHOLD      = 0.6;
export const FIGHT_BEATS_DRIVE_THRESHOLD      = 0.01;
export const FIGHT_BEATS_PROGRESS_THRESHOLD_2 = 0.36;
export const FIGHT_BEATS_GROUP_THRESHOLD_2    = 0.25;
export const FIGHT_BEATS_WAS_THRESHOLD        = 0.5;
export const FIGHT_BEATS_SCALE2_ARM_THRESHOLD = 0.5;
export const TEMPER_TIME_THRESHOLD            = 6.9;
export const TEMPER_SECOND_THRESHOLD          = 6.8;
export const TEMPER_SECOND_THRESHOLD_2        = 9.6;
export const TEMPER_TIME_THRESHOLD_2          = 4.2;
export const TEMPER_TIME_THRESHOLD_3          = 1.2;
export const TEMPER_TIME_LIMIT                = 4;
export const TEMPER_TIME_THRESHOLD_4          = 1.6;
export const POSE_RIVAL_PUFF_TO_THRESHOLD     = 0.9;
export const POSE_RIVAL_PUFF_TO_THRESHOLD_2   = 0.5;
export const CROUCHING_TIME_THRESHOLD         = 0.6;
export const CROUCHING_TIME_THRESHOLD_2       = 0.4;
export const POINTING_TIME_THRESHOLD          = 0.25;
export const POINTING_TIME_THRESHOLD_2        = 3.5;
export const SIZE                             = 0.92;
const MARK                                    = 1.5;
export const CROUCH_AT                        = 1.15;
export const PUSH                             = RING_R - 0.6;
export const CORNER                           = RING_HALF + 1.15;
export const ease                             = (factor: number) => factor * factor * (3 - 2 * factor);
export const clamp01                          = (factor: number) => Math.min(1, Math.max(0, factor));
export const lerp                             = (first: number, second: number, factor: number) => first + (second - first) * factor;
export const PARTNER_BELT                     = 0x6B4A2C;
export const [champ, rival, partner]          = quietly(() => [new RikishiModel(CHAMP_BELT), new RikishiModel(LOCAL_BELTS[0]), new RikishiModel(PARTNER_BELT)]);
champ.setWeight(170);
partner.setWeight(140);

for (const rikishiModel of [champ, rival, partner])
{
    rikishiModel.visible = false;
    rikishiModel.scale.setScalar(SIZE);
    scene.add(rikishiModel);
}

for (let i = 0; i < DOHYO_STEP_COUNT; i++)
{
    Math.random();
}

const SLOPE = [[0.05, RING_TOP], ...PIT_STEPS.map(scale2 => [scale2.out, scale2.top]), [PIT_STEPS[PIT_STEPS.length - 1].out + 0.3, 0]];

export function ground(x: number, z = 0)
{
    const out = Math.max(Math.abs(x), Math.abs(z)) - RING_HALF;

    if (out <= SLOPE[0][0])
    {
        return RING_TOP;
    }

    for (let i = 1; i < SLOPE.length; i++)
    {
        const [o0, h0] = SLOPE[i - 1];
        const [o1, h1] = SLOPE[i];

        if (out <= o1)
        {
            return h0 + (h1 - h0) * ((out - o0) / (o1 - o0));
        }
    }

    return 0;
}

const crab = (who: number) => who === 1 && rival.kind === 'crab';
export interface At { x: number; z: number; yaw: number; p: Pose; air: number }
const face           = (who: number) => (who ? Math.PI / 2 : -Math.PI / 2);
export const at      = ({ who, x, point = STAND, partial = {} }: { who: number; x: number; point?: Pose; partial?: Partial<At> }): At => ({ x, z: 0, yaw: face(who), p: point, air: 0, ...partial });
export const contact = () => 0.5 * (champ.girth + rival.girth) * 1.08 * SIZE;
// the ritual, over and over while the fans buy soup: stamping, sizing each other up, and the squat
export const BLOCK = 13.5;
export const SHIKO = 2.15;

export function ritual(time: number, who: number): At
{
    const scale2 = who ? -1 : 1;
    const mark   = scale2 * MARK;
    const tt     = time - who * 0.4;

    if (tt < 1)
    {
        return at({ who, x: scale2 * CORNER });
    }

    if (tt < RITUAL_TT_LIMIT)
    {
        const x = lerp(scale2 * CORNER, mark, ease((tt - 1) / 3));

        return crab(who) ? at({ who, x, point: sideways(tt * 9), partial: { yaw: 0 } }) : at({ who, x, point: walk(tt * 7.5) });
    }

    if (tt < RITUAL_TT_THRESHOLD)
    {
    // salt: reach back, throw it over the ring, and back
        const factor = (tt - 4) / 2.5;

        const chooseFirst = () =>
        {
            if (factor < FIRST_FACTOR_THRESHOLD)
            {
                return lerp(0, -0.9, ease(factor / 0.3));
            }

            if (factor < FIRST_FACTOR_THRESHOLD_2)
            {
                return lerp(-0.9, 2.1, ease((factor - 0.3) / 0.12));
            }

            return lerp(2.1, 0, ease(clamp01((factor - 0.42) / 0.4)));
        };

        const first = chooseFirst();

        const chooseTw = () =>
        {
            if (factor < TW_FACTOR_THRESHOLD)
            {
                return 0.35 * ease(factor / 0.3);
            }

            if (factor < TW_FACTOR_THRESHOLD_2)
            {
                return -0.25;
            }

            return -0.25 * (1 - ease(clamp01((factor - 0.42) / 0.4)));
        };

        const tw = chooseTw();

        return at({ who, x: mark, point: pose({ a0x: first, a0e: 0.25, a0z: 0.15, bend: factor < RITUAL_FACTOR_THRESHOLD ? 0.12 : 0, twist: tw }), partial: crab(who) ? { yaw: lerp(0, face(who), ease(clamp01((tt - 4) / 0.5))) } : {} });
    }

    const count  = Math.floor((tt - 6.5) / BLOCK);
    const second = (tt - 6.5) % BLOCK;

    return finishFinishProgress2();

    function finishFinishProgress2()
    {
        if (second < RITUAL_SECOND_THRESHOLD)
        {
            // stamping, facing the crowd (and the camera), and turning back to each other after
            const chooseFrom = () =>
            {
                if (second < SHIKO)
                {
                    if (count)
                    {
                        return SQUAT;
                    }

                    return STAND;
                }

                return RISE;
            };

            const color2 = second % SHIKO;
            const leg    = Math.floor(second / SHIKO) % 2;
            const from   = chooseFrom();

            const choosePoint = () =>
            {
                if (color2 < POINT_COLOR_THRESHOLD)
                {
                    return mixPose(from, shikoUp(leg), ease(color2 / 0.8));
                }

                if (color2 < POINT_COLOR_THRESHOLD_2)
                {
                    return shikoUp(leg);
                }

                if (color2 < POINT_COLOR_THRESHOLD_3)
                {
                    return mixPose(shikoUp(leg), SHIKO_LOW, (color2 - 1.08) / 0.14);
                }

                return mixPose(SHIKO_LOW, RISE, ease(clamp01((color2 - 1.5) / 0.65)));
            };

            let point = choosePoint();

            if (second > RITUAL_SECOND_LIMIT)
            {
                point = mixPose(point, STAND, ease((second - 6.0) / 0.5));
            }

            const turn = ease(clamp01(second / 0.5)) * (1 - ease(clamp01((second - 6.0) / 0.5)));

            return at({ who, x: mark, point, partial: { yaw: lerp(face(who), 0, turn) } });
        }

        return finishProgress2();

        function finishProgress2()
        {
            if (second < RITUAL_SECOND_THRESHOLD_2)
            {
                // slapping the belly, then glaring
                const progress = second - 6.5;
                const sl       = progress < SL_PROGRESS_THRESHOLD ? Math.max(0, Math.sin(progress * 7)) : 0;
                let pose3      = pose({ bend: 0.22, head: -0.25, a0x: 0.55, a0z: -0.4 + sl * 0.2, a0e: 1.15 - sl * 0.5, a1x: 0.55, a1z: -0.4 + sl * 0.2, a1e: 1.15 - sl * 0.5 });

                if (progress > RITUAL_PROGRESS_THRESHOLD)
                {
                    pose3 = mixPose(pose3, pose({ bend: 0.3, head: -0.4, a0z: 0.35, a1z: 0.35, a0e: 0.3, a1e: 0.3 }), ease(clamp01((progress - 1.6) / 0.5)));
                }

                return at({ who, x: mark, point: pose3 });
            }

            // squat on the toes, clap, arms out wide: the clean-hands greeting
            const progress2 = second - 9.5;
            let pose4       = mixPose(STAND, SQUAT, ease(clamp01(progress2 / 0.8)));

            if (progress2 > RITUAL_PROGRESS_THRESHOLD_2 && progress2 < RITUAL_PROGRESS_THRESHOLD)
            {
                pose4 = mixPose(pose4, { ...SQUAT, a0x: 1.25, a1x: 1.25, a0z: -0.55, a1z: -0.55, a0e: 0.25, a1e: 0.25 }, Math.sin(((progress2 - 1.1) / 0.5) * Math.PI));
            }

            if (progress2 > RITUAL_PROGRESS_THRESHOLD_3 && progress2 < RITUAL_PROGRESS_LIMIT)
            {
                pose4 = mixPose(pose4, { ...SQUAT, a0x: 0.25, a1x: 0.25, a0z: 1.45, a1z: 1.45, a0e: 0.05, a1e: 0.05 }, Math.sin(((progress2 - 1.7) / 1.3) * Math.PI));
            }

            return at({ who, x: mark, point: pose4 });
        }
    }
}

// The ritual's stamps: when each wrestler's foot comes down, from the start of the bout.
export function stamped(t0: number, t1: number, who: number)
{
    const tt0 = t0 - who * 0.4 - 6.5;
    const tt1 = t1 - who * 0.4 - 6.5;

    if (tt1 < 0)
    {
        return false;
    }

    for (let index = Math.max(0, Math.floor(tt0 / BLOCK)); index <= Math.floor(tt1 / BLOCK); index++)
    {
        for (let index2 = 0; index2 < STAMPED_STEP_COUNT; index2++)
        {
            const scale2 = index * BLOCK + index2 * SHIKO + 1.22;

            if (tt0 < scale2 && tt1 >= scale2)
            {
                return true;
            }
        }
    }

    return false;
}

// The crouch behind the white lines, while the fans sit down: one fist down, then both.
export function crouchAt(time: number, who: number): At
{
    const scale2 = who ? -1 : 1;
    const factor = ease(clamp01(time / 1.2));
    let point    = mixPose(SQUAT, CROUCH1, factor);

    if (time > CROUCH_AT_TIME_THRESHOLD)
    {
        point = mixPose(CROUCH1, CROUCH, ease(clamp01((time - 3.4 - who * 0.25) / 0.35)));
    }

    return at({ who, x: lerp(scale2 * MARK, scale2 * CROUCH_AT, factor), point: { ...point, up: Math.sin(time * 2.4) * 0.008 } });
}

export const gripped = (progress: number) =>
{
    if (progress < GRIPPED_PROGRESS_THRESHOLD)
    {
        return 0;
    }

    if (progress < GRIPPED_PROGRESS_THRESHOLD_2)
    {
        return ease((progress - 3.2) / 0.6);
    }

    if (progress < GRIPPED_PROGRESS_THRESHOLD_3)
    {
        return 1;
    }

    if (progress < GRIPPED_PROGRESS_LIMIT)
    {
        return 1 - ease((progress - 8.6) / 0.4);
    }

    if (progress < GRIPPED_PROGRESS_THRESHOLD_4)
    {
        return 0;
    }

    if (progress < GRIPPED_PROGRESS_THRESHOLD_5)
    {
        return ease((progress - 10.1) / 0.5);
    }

    return 1;
};

export const bump = (progress: number) => (progress > BUMP_PROGRESS_THRESHOLD && progress < BUMP_PROGRESS_THRESHOLD_2 ? Math.sin(((progress - 9.35) / 0.5) * Math.PI) : 0);
// Each side's slapping: how far through a slap, how many so far, the knock back from the other's, his head snapping.
export const sl      = [0, 1].map(() => ({ arm: 0, n: 0, recoil: 0, snap: 0 }));
export const ringCam = { shake: 0, punch: 0, flash: 0, at: { x: RING.x, z: RING.z }, y: 0, wide: 0, take: false };

export const hit = (shake: number, flash = 0, punch = 0) =>
{
    ringCam.shake = Math.max(ringCam.shake, shake);
    ringCam.flash = Math.max(ringCam.flash, flash);
    ringCam.punch = Math.max(ringCam.punch, punch);
};

// Words over a hit (PAF!, BOMP!), and the ring of lines round it; on High only, as the game's other effects.
export const words = quietly(() => Array.from({ length: 6 }, () =>
{
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const tex    = new CanvasTexture(canvas);
    const sprite = new Sprite(new SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sprite.visible = false;
    sprite.renderOrder = 6;
    scene.add(sprite);

    return { s: sprite, c: canvas, tex, t: 0, life: 0, size: 1, bubble: false };
}));
let wordAt = 0;

export function word(text: string, vector: Vector3, object: { fill?: string; size?: number; bubble?: boolean; life?: number; always?: boolean } = {})
{
    if (!object.bubble && !object.always && !isHigh())
    {
        return;
    }

    const width2  = words[wordAt++ % words.length];
    const context = ctx2d(width2.c);
    const width3  = width2.c.width;
    const height2 = width2.c.height;
    context.clearRect(0, 0, width3, height2);
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    drawRound();

    function drawRound()
    {
        if (object.bubble)
        {
            // the referee's call, in a speech bubble like the crowd's (swarm.ts)
            const drawFillStyle = () =>
            {
                context.font = `800 38px ${FONT}`;
                const bw = Math.min(width3 - 8, context.measureText(text).width + 40);
                const x  = (width3 - bw) / 2;
                context.fillStyle = '#fff';
                rr({ context, x, y: 8, width: bw, height: 84, radius: 30 });
                context.fill();
                context.beginPath();
                context.moveTo(width3 / 2 - 12, 90);
                context.lineTo(width3 / 2, 116);
                context.lineTo(width3 / 2 + 12, 90);
                context.fill();
                context.fillStyle = '#173042';
                context.fillText(text, width3 / 2, 52, width3 - 30);
            };

            drawFillStyle();
        }
        else
        {
            context.font = `800 ${text.length > WORD_TEXT_LENGTH ? 60 : 72}px ${FONT}`;
            context.lineJoin = 'round';
            context.lineWidth = 12;
            context.strokeStyle = '#1B1210';
            context.strokeText(text, width3 / 2, height2 / 2 + 6, width3 - 16);
            context.fillStyle = object.fill ?? '#FFF0A0';
            context.fillText(text, width3 / 2, height2 / 2 + 6, width3 - 16);
        }
    }

    width2.tex.needsUpdate = true;
    width2.s.position.copy(vector);
    width2.s.visible = true;
    width2.t = 0;
    width2.life = object.life ?? 0.7;
    width2.size = object.size ?? 1;
    width2.bubble = !!object.bubble;
}
