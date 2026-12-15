import { CanvasTexture, type Object3D, Sprite, SpriteMaterial, Vector3 } from 'three';
import { CY, PIT_STEPS, RING, RING_HALF, RING_R, RING_TOP } from './cellar';
import { gyojiModel } from './gyoji';
import { bossOf, BOUT, epic, currentFight, payLen } from './fight';
import { animOf, moveOf } from './finishers';
import { UP, type Ctx, type FinishMove, type Fx, makeRing, type V3 } from './finishRig';
import { epicOff, epicScreen } from './epicFx';
import { LOOKS, SLAPS } from './creatures';
import { dustFx, inkFx, saltFx, slimeFx } from './fx';
import { isHigh } from './graphics';
import { apart, dice, quietly } from './kit';
import { ctx2d, scene } from './render';
import { react } from './ringSound';
import { CHAMP, LOCAL_BELTS, mixPose, RikishiModel } from './rikishi';
import { BRACE, CHARGE, CROUCH, DRIVE, GRIP, STANDOFF, slap, steps } from './poses';
import { BURSTS_STEP_COUNT, CROUCH_AT, FIGHT_AT_PROGRESS_THRESHOLD, FIGHT_BEATS_DRIVE_THRESHOLD, FIGHT_BEATS_GROUP_THRESHOLD, FIGHT_BEATS_GROUP_THRESHOLD_2, FIGHT_BEATS_PROGRESS_THRESHOLD, FIGHT_BEATS_PROGRESS_THRESHOLD_2, FIGHT_BEATS_SCALE2_ARM_THRESHOLD, FIGHT_BEATS_WAS_THRESHOLD, LOCKED_HARD_THRESHOLD, MOMENTS_BOUT2_TUG_THRESHOLD, MOMENTS_BOUT2_TUG_THRESHOLD_2, PARTNER_BELT, PUSH, SIZE, STAND_OFF_HARD_THRESHOLD, at, bump, champ, clamp01, contact, ease, gripped, hit, lerp, ringCam, rival, sl, stamped, type At, word } from './ringRitual';

export const ringBeatsState = {
    get end()
    {
        return end;
    },
    set end(value)
    {
        end = value;
    },
    get res()
    {
        return res;
    },
    get was()
    {
        return was;
    },
    set was(value)
    {
        was = value;
    },
};
let footPh  = 0;
let lastTug = 0;
let drive   = 0;

function locked(progress: number, cx: number, distance: number): [At, At]
{
    // circling as they push: the pair turns about the middle between them
    const sine   = Math.sin(progress * 0.75) * 0.32 + Math.sin(progress * 1.9) * 0.08;
    const tug    = currentFight().bout.tug;
    const at2    = at({ who: 0, x: cx + Math.cos(sine) * distance / 2, point: GRIP, partial: { z: Math.sin(sine) * distance / 2, yaw: -Math.PI / 2 - sine } });
    const at3    = at({ who: 1, x: cx - Math.cos(sine) * distance / 2, point: GRIP, partial: { z: -Math.sin(sine) * distance / 2, yaw: Math.PI / 2 - sine } });
    const hard   = Math.min(1, Math.abs(drive) * 1.6);
    const mine   = drive > 0;
    const dr     = mixPose(GRIP, DRIVE, hard * 0.7);
    const bk     = mixPose(GRIP, BRACE, hard * 0.8);
    const settle = ease(clamp01((progress - 0.36) / 0.5));
    at2.p = steps(mixPose(CHARGE, mine ? dr : bk, settle), footPh, 0.2 * (0.3 + hard));
    at3.p = steps(mixPose(CHARGE, mine ? bk : dr, settle), footPh + 1.5, 0.2 * (0.3 + hard));
    // the man at the straw teeters, his free arm flailing; a hard drive lifts the other off his feet
    const edge = clamp01((Math.abs(tug) - 0.78) / 0.15);
    const def  = tug > 0 ? at3 : at2;

    if (edge > 0)
    {
        def.p = { ...def.p, pitch: -0.12 * edge + Math.sin(progress * 11) * 0.06 * edge, a1x: lerp(def.p.a1x, 2.2 + Math.sin(progress * 14) * 0.6, edge), a1z: lerp(def.p.a1z, 1.0, edge), a1e: lerp(def.p.a1e, 0.2, edge) };
    }

    if (hard > LOCKED_HARD_THRESHOLD)
    {
        (mine ? at3 : at2).air = (hard - 0.7) * 0.25;
    }

    return [at2, at3];
}

function standOff(progress: number, cx: number, distance: number): [At, At]
{
    const second = bump(progress);
    const gap    = lerp(distance - 0.05, distance + 0.45 * SIZE, ease(clamp01((progress - 0.36) / 0.35))) - second * 0.55 * SIZE;
    const mine   = drive > 0;
    const tug    = currentFight().bout.tug;
    const hard   = Math.min(1, Math.abs(drive) * 1.6);
    const pair   = [at({ who: 0, x: cx + gap / 2 + sl[0].recoil }), at({ who: 1, x: cx - gap / 2 - sl[1].recoil })] as [At, At];
    pair.forEach((at2, i) =>
    {
        const ours = (i === 0) === mine;
        const ext  = Math.max(0, Math.sin(sl[i].arm * Math.PI));
        at2.p = second > 0 ? { ...STANDOFF, bend: -0.2 * second, a0x: -0.4, a1x: -0.4, a0z: 0.6, a1z: 0.6, sq: 1 + 0.08 * second } : slap(sl[i].n % 2, ext, STANDOFF);
        at2.p.head += sl[i].snap * -0.6;
        at2.air = second * 0.18 + Math.abs(Math.sin(progress * (ours ? 9 : 6))) * 0.02;

        // the one being driven covers up
        if (!ours && hard > STAND_OFF_HARD_THRESHOLD && second === 0)
        {
            at2.p = { ...at2.p, a1x: 1.5, a1z: -0.4, a1e: 1.9, bend: 0.25 };
        }
    });
    const edge = clamp01((Math.abs(tug) - 0.78) / 0.15);
    const def  = tug > 0 ? pair[1] : pair[0];

    if (edge > 0 && second === 0)
    {
        def.p = { ...def.p, l1x: lerp(def.p.l1x, 0.9, edge), l1k: lerp(def.p.l1k, 1.2, edge), pitch: -0.15 * edge + Math.sin(progress * 9) * 0.12 * edge, a0x: 2.4 + Math.sin(progress * 18) * 0.8, a0z: 1.2, a1x: 2.4 + Math.cos(progress * 18) * 0.8, a1z: 1.2 };
    }

    return pair;
}

export function fightAt(progress: number): [At, At]
{
    const distance = contact();
    const cx       = -currentFight().bout.tug * PUSH;

    if (progress < FIGHT_AT_PROGRESS_THRESHOLD)
    {
    // the charge, out of the crouch and into each other
        const factor = ease(progress / 0.36);
        const point  = mixPose(CROUCH, CHARGE, Math.min(1, factor * 1.6));

        return [at({ who: 0, x: lerp(CROUCH_AT, cx + distance / 2, factor), point }), at({ who: 1, x: lerp(-CROUCH_AT, cx - distance / 2, factor), point })];
    }

    const group = gripped(progress);
    const start = standOff(progress, cx, distance);
    const end2  = locked(progress, cx, distance);

    return [0, 1].map(i => ({
        x:   lerp(start[i].x, end2[i].x, group), z:   lerp(start[i].z, end2[i].z, group), yaw: lerp(start[i].yaw, end2[i].yaw, group),
        p:   mixPose(start[i].p, end2[i].p, group), air: lerp(start[i].air, end2[i].air, group),
    })) as [At, At];
}

export const rig                                                                                               = makeRing({ top: RING_TOP, half: RING_HALF, radius: RING_R, steps: PIT_STEPS });
let end: [At, At] | null                                                                                       = null;
let res: { mv: FinishMove; name: string; epic: boolean; c: Ctx; left: [At, At] | null; last: [At, At] } | null = null;

export function startResult()
{
    const rushNow       = currentFight().rush;
    const bout2         = currentFight().bout;
    const mv            = moveOf(rushNow, bout2.finish);
    const width2: 0 | 1 = bout2.win ? 0 : 1;
    const left2: 0 | 1  = bout2.win ? 1 : 0;
    const [c0, o0]      = end ?? fightAt(BOUT.fight);
    const W0            = width2 ? o0 : c0;
    const L0            = width2 ? c0 : o0;
    const context: Ctx  = {
        t:     0, w:     width2, l:     left2, lSide: left2 ? -1 : 1, W0, L0, D:     contact(), kind:  rival.kind, slam:  Math.max(0, rushNow?.slam ?? 0),
        ring:  rig, W:     width2 ? rival : champ, L:     width2 ? champ : rival, keep:  new Map(),
    };
    res = { mv: animOf(rushNow, bout2.finish), name: mv?.name ?? '', epic: epic(), c: context, left: null, last: [W0, L0] };
}

export const gyoji = apart(() =>
{
    const group = { ...gyojiModel(), x: 0 };
    group.root.visible = false;
    scene.add(group.root);

    return group;
}, dice(0x6E0D1));

export const bursts = quietly(() =>
{
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const x = ctx2d(canvas);
    x.strokeStyle = '#FFF6D0';
    x.lineWidth = 9;
    x.beginPath();
    x.arc(64, 64, 50, 0, Math.PI * 2);
    x.stroke();

    for (let i = 0; i < BURSTS_STEP_COUNT; i++)
    {
        const angle = (i / 10) * Math.PI * 2;
        x.beginPath();
        x.moveTo(64 + Math.cos(angle) * 30, 64 + Math.sin(angle) * 30);
        x.lineTo(64 + Math.cos(angle) * 62, 64 + Math.sin(angle) * 62);
        x.stroke();
    }

    const tex = new CanvasTexture(canvas);

    return Array.from({ length: 4 }, () =>
    {
        const sprite = new Sprite(new SpriteMaterial({ map: tex, depthTest: false, transparent: true, opacity: 0.9 }));
        sprite.visible = false;
        sprite.renderOrder = 6;
        scene.add(sprite);

        return { s: sprite, t: 0, size: 1 };
    });
});
let burstAt = 0;

export function burst(vector: Vector3, size = 1)
{
    if (!isHigh())
    {
        return;
    }

    const second = bursts[burstAt++ % bursts.length];
    second.s.position.copy(vector);
    second.s.visible = true;
    second.t = 0;
    second.size = size;
}

const v3           = new Vector3();
export const where = (object: Object3D) => object.getWorldPosition(new Vector3());
const mid          = () => where(champ).lerp(where(rival), 0.5);
export const dust  = (vector: Vector3, count: number, big = 1) => dustFx({ at: v3.set(vector.x, vector.y + 0.05, vector.z), count, big });

const bossOn = () =>
{
    const rushNow = currentFight().rush;

    return (rushNow ? bossOf(rushNow.boss) : null);
};

let dressedAs = '';

export function dressRival()
{
    const second = bossOn();
    const key    = second ? second.name : 'local' + (currentFight().bout.n % LOCAL_BELTS.length);

    if (key === dressedAs)
    {
        return;
    }

    dressedAs = key;
    // (the three last bosses at full weight, the first two a little lighter)
    const rushNow = currentFight().rush;

    if (second?.kind)
    {
        rival.dressAs(LOOKS[second.kind], rushNow!.boss >= 2 ? 200 : 160 + rushNow!.boss * 8);
    }
    else if (second)
    {
        rival.dress(PARTNER_BELT);
        rival.setWeight(140);
    }
    else
    {
        rival.dress(LOCAL_BELTS[currentFight().bout.n % LOCAL_BELTS.length]);
        rival.setWeight(130 + (currentFight().bout.n * 13) % 30);
    }
}

let was    = { phase: '', t: 0 };
let edged  = false;
const call = (text: string, life = 1.1) => word(text, v3.set(gyoji.root.position.x, CY + RING_TOP + 1.9, gyoji.root.position.z).clone(), { bubble: true, life, size: 1.05 });

export function moments(ph: string, time: number)
{
    const crossed = (first: number) => ph === was.phase && was.t < first && time >= first;
    const bout2   = currentFight().bout;

    applyApplyRikishiModel2();

    function applyApplyRikishiModel2()
    {
        if (ph !== was.phase)
        {
            if (ph === 'prep')
            {
                dressRival();
            }

            if (ph === 'sit')
            {
                react('crouch');
            }

            if (ph === 'fight')
            {
                react('charge');
                edged = false;
                dressRival();
                sl.forEach(scale2 =>
                {
                    scale2.arm = 0;
                    scale2.n = 0;
                    scale2.recoil = 0;
                    scale2.snap = 0;
                });
            }

            if (ph === 'pay')
            {
                const chooseReact = () =>
                {
                    if (currentFight().rush)
                    {
                        if (bout2.win)
                        {
                            return 'upset';
                        }

                        return 'win';
                    }

                    return 'win';
                };

                react(chooseReact());
                startResult();
            }
            else
            {
                res = null;
                epicOff();
            }
        }

        applyRikishiModel2();

        function applyRikishiModel2()
        {
            if (ph === 'prep')
            {
                if (crossed(2))
                {
                    react('billing');
                }

                for (const who of [0, 1])
                {
                    const rikishiModel2 = who ? rival : champ;

                    if (crossed(4 + who * 0.4 + 1.0) && isHigh())
                    {
                        saltFx(where(rikishiModel2.arms[0].hand), v3.set(RING.x, CY + RING_TOP, RING.z));
                    }

                    if (ph === was.phase && stamped(was.t, time, who))
                    {
                        const foot  = where(rikishiModel2.legs[0].foot).lerp(where(rikishiModel2.legs[1].foot), 0.5);
                        const quake = rikishiModel2.kind === 'catfish';
                        dust(foot, quake ? 16 : 6, quake ? 1.5 : 0.8);
                        rikishiModel2.kick(3);
                        hit(quake ? 0.3 : 0.05);
                        react('stomp');

                        // the earthquake catfish: the ring shakes, and the champion with it
                        if (quake)
                        {
                            champ.kick(2.5);
                            word('ゴゴゴ', foot.setY(foot.y + 1.6), { size: 1.1, fill: '#C9D28A', life: 0.9 });
                        }
                    }
                }
            }

            if (ph === 'sit' && crossed(4.85))
            {
                call('Hakkeyoi!');
            }
        }
    }

    if (ph === 'fight')
    {
        const applyBout2 = () =>
        {
            if (crossed(0.34))
            {
                const vector = mid();
                dust(vector, 14, 1.4);
                burst(vector.setY(vector.y + 1.0), 1.3);
                champ.kick(6);
                rival.kick(6);
                hit(0.3, 0.55, 1);
            }

            for (const first of [2.5, 5.5, 8.5, 11.5])
            {
                if (crossed(first))
                {
                    call('Nokotta!', 1.0);
                }
            }

            if (!edged && Math.abs(bout2.tug) > MOMENTS_BOUT2_TUG_THRESHOLD)
            {
                edged = true;
                react('edge');
                ringCam.punch = Math.max(ringCam.punch, 0.7);
                const def = bout2.tug > 0 ? rival : champ;
                word('!!', where(def.neck).setY(CY + 2.6), { size: 0.8, fill: '#FFFFFF' });

                // the octopus, driven to the straw, squirts a little ink
                if (def.kind === 'octopus')
                {
                    inkFx(where(def.bellyAt), 10);
                }
            }

            if (Math.abs(bout2.tug) < MOMENTS_BOUT2_TUG_THRESHOLD_2)
            {
                edged = false;
            }
        };

        applyBout2();

        if (crossed(9.6))
        {
            const vector2 = mid().setY(CY + 1.6);
            word('BOMP!', vector2, { size: 1.3, fill: '#FF8A5A' });
            burst(vector2, 1.4);
            champ.kick(5);
            rival.kick(5);
            hit(0.12);
        }
    }

    applyPay2();

    function applyPay2()
    {
        if (ph === 'pay')
        {
            if (!res)
            {
                startResult();
            }

            const right         = res!;
            const mv            = right.mv;
            const rikishiModel3 = bout2.win ? rival : champ;
            const rikishiModel4 = bout2.win ? champ : rival;
            const len           = payLen();

            if (crossed(0.3))
            {
                call(bout2.win ? `${CHAMP}!` : `${bossOn()?.name ?? 'The local'}!`, 1.4);
            }

            // the finisher's name: over the ring, or for the epic across the screen
            const applyRikishiModel3 = () =>
            {
                if (right.name && crossed(mv.nameAt ?? 0.6))
                {
                    if (right.epic)
                    {
                        epicScreen({ text: right.name, for: 1.8 });
                    }
                    else
                    {
                        word(right.name, v3.set(RING.x, CY + RING_TOP + 3.2, RING.z).clone(), { size: 1.4, fill: '#FFD34A', life: 1.6 });
                    }
                }

                // its moments, and the thud as he lands
                if (ph === was.phase && was.t < mv.done)
                {
                    mv.beats?.({ context: { ...right.c, t: time }, fx: FX, t0: was.t, t1: Math.min(time, mv.done) });
                }

                if (crossed(mv.lands))
                {
                    dust(where(rikishiModel3), 24, 1.8);
                    rikishiModel3.kick(9);
                    rikishiModel4.kick(2);
                    hit(0.55, 0.3, 1.2);

                    if (rikishiModel3.kind === 'octopus')
                    {
                        inkFx(where(rikishiModel3.bellyAt), 34);
                    }
                }

                // the puffer, pushed out, goes down like a balloon
                if (rikishiModel3.kind === 'puffer' && !right.name && crossed(1.4))
                {
                    word('PFFFT', where(rikishiModel3.neck).setY(CY + 2.4), { size: 1.0, fill: '#F7EFD6', life: 1.0 });
                }

                // (the bow, in the aftermath)
                if (crossed(mv.done + UP + 1.5 * ((len - mv.done - UP) / 5.3)))
                {
                    react('bow');
                }
            };

            applyRikishiModel3();
        }
    }
}

const toW  = (point: V3) => new Vector3(RING.x + point[0], CY + point[1], RING.z + point[2]);
const PART = { hips: (rikishiModel2: RikishiModel) => rikishiModel2.hips, belly: (rikishiModel2: RikishiModel) => rikishiModel2.bellyAt, chest: (rikishiModel2: RikishiModel) => rikishiModel2.chestAt, head: (rikishiModel2: RikishiModel) => rikishiModel2.neck, hand0: (rikishiModel2: RikishiModel) => rikishiModel2.arms[0].hand, hand1: (rikishiModel2: RikishiModel) => rikishiModel2.arms[1].hand, foot0: (rikishiModel2: RikishiModel) => rikishiModel2.legs[0].foot, foot1: (rikishiModel2: RikishiModel) => rikishiModel2.legs[1].foot };

const who = (width2: 'W' | 'L') =>
{
    const chooseWho = () =>
    {
        if (res)
        {
            if (width2 === 'W')
            {
                return res.c.W;
            }

            return res.c.L;
        }

        return champ;
    };

    return (chooseWho());
};

const FX: Fx = {
    word:  (text, point, object) => word(text, toW(point), object),
    dust:  (point, count = 8, big = 1) => dust(toW(point), count, big),
    burst: (point, size) => burst(toW(point), size),
    hit,
    ink:   (point, count = 24) => inkFx(toW(point), count),
    slime: point => slimeFx(toW(point)),
    react,
    kick:  (width2, value) => who(width2).kick(value),
    at:    (width2, part) =>
    {
        const vector = where(PART[part](who(width2)));

        return [vector.x - RING.x, vector.y - CY, vector.z - RING.z];
    },
    screen: object => epicScreen(object),
};

export function fightBeats(progress: number, dt: number)
{
    const tug = currentFight().bout.tug;
    // how fast the push is going, and which way (smoothed): a turn of it is a heave, while they're locked on
    const before = drive;
    drive += ((tug - lastTug) / Math.max(dt, 1e-3) - drive) * Math.min(1, dt * 8);
    lastTug = tug;
    footPh += dt * (2.5 + 10 * Math.min(1, Math.abs(drive) * 1.6));
    const group = gripped(progress);

    if (progress > FIGHT_BEATS_PROGRESS_THRESHOLD && group > FIGHT_BEATS_GROUP_THRESHOLD && Math.sign(before) !== Math.sign(drive) && Math.abs(drive) > FIGHT_BEATS_DRIVE_THRESHOLD)
    {
        dust(mid(), 8, 1.1);
        champ.kick(3);
        rival.kick(3);
        hit(0.14, 0, 0.45);
    }

    if (progress < FIGHT_BEATS_PROGRESS_THRESHOLD_2 || group > FIGHT_BEATS_GROUP_THRESHOLD_2 || bump(progress))
    {
        sl.forEach(scale2 =>
        {
            scale2.snap = Math.max(0, scale2.snap - dt * 7);
            scale2.recoil *= Math.exp(-dt * 4);
        });

        return;
    }

    sl.forEach((scale2, i) =>
    {
        const ours = (i === 0) === (drive > 0);
        const was  = scale2.arm;
        scale2.arm = (scale2.arm + dt * (ours ? 5.2 : 2.4)) % 1;

        if (scale2.arm < was)
        {
            scale2.n++;
        }

        if (was < FIGHT_BEATS_WAS_THRESHOLD && scale2.arm >= FIGHT_BEATS_SCALE2_ARM_THRESHOLD)
        {
            const me     = i ? rival : champ;
            const them   = i ? champ : rival;
            const vector = where(them.neck).lerp(where(me.neck), 0.35);
            burst(vector, 0.7);
            them.kick(ours ? 2.5 : 1.2);
            sl[1 - i].snap = 1;
            sl[1 - i].recoil += ours ? 0.05 : 0.02;
            const say = i && rival.kind ? SLAPS[rival.kind] : ['PAF!', 'SLAP!', 'WHAP!'];

            if (ours && scale2.n % 3 === 0)
            {
                word(say[(scale2.n / 3) % 3], vector.setY(vector.y + 0.4), { size: 0.9 });
            }
        }

        scale2.snap = Math.max(0, scale2.snap - dt * 7);
        scale2.recoil *= Math.exp(-dt * 4);
    });
}
