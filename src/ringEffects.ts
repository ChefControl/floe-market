import { CanvasTexture, Sprite, SpriteMaterial, Vector3 } from 'three';
import { CY, DRUMS, parts, RING, RING_TOP } from './cellar';
import { TEPPO } from './ecs/cellarPlan';
import { belowGround, Person } from './characters';
import { currentFight, FINISH, finish, slamLanded, slamOn } from './fight';
import { quietly } from './kit';
import { camera, ctx2d, scene } from './render';
import { crowd, react } from './ringSound';
import { mixPose, pose, RikishiModel } from './rikishi';
import { BRACE, DRIVE, RISE, SHIKO_LOW, shikoUp } from './poses';
import { BLOCK, CORNER, FINISH_FX_FINISH_CAM_K_THRESHOLD, LOUD_CROWD_EXCITE_THRESHOLD, POINT_COLOR_THRESHOLD, POINT_COLOR_THRESHOLD_2, POINT_COLOR_THRESHOLD_3, SHIKO, TEMPER_SECOND_THRESHOLD, TEMPER_SECOND_THRESHOLD_2, TEMPER_TIME_LIMIT, TEMPER_TIME_THRESHOLD, TEMPER_TIME_THRESHOLD_2, TEMPER_TIME_THRESHOLD_3, TEMPER_TIME_THRESHOLD_4, UPD_HITS_FACTOR_THRESHOLD, UPD_HITS_SECOND_T_THRESHOLD, at, champ, clamp01, ease, ground, hit, partner, ringCam, rival, type At, word, words } from './ringRitual';
import { burst, bursts, dust, where } from './ringBeats';

export const ORIGIN = new Vector3(RING.x, CY, RING.z);

export function updHits(dt: number)
{
    placeWord2();

    for (const second of bursts)
    {
        if (!second.s.visible)
        {
            continue;
        }

        second.t += dt;

        if (second.t > UPD_HITS_SECOND_T_THRESHOLD)
        {
            second.s.visible = false;
            continue;
        }

        const factor2 = second.t / 0.3;
        second.s.scale.setScalar(second.size * (0.4 + factor2 * 1.1));
        second.s.material.opacity = 0.9 * (1 - factor2);
    }

    ringCam.shake = Math.max(0, ringCam.shake - dt * 1.6);
    ringCam.punch = Math.max(0, ringCam.punch - dt * 0.9);
    ringCam.flash = Math.max(0, ringCam.flash - dt * 3);

    function placeWord2()
    {
        for (const word2 of words)
        {
            if (!word2.s.visible)
            {
                continue;
            }

            word2.t += dt;

            if (word2.t >= word2.life)
            {
                word2.s.visible = false;
                continue;
            }

            const factor = word2.t / word2.life;
            const grow   = word2.bubble ? Math.min(1, word2.t * 8) : Math.min(1.25, 0.4 + word2.t * 9);

            if (!word2.bubble)
            {
                word2.s.position.y += 0.7 * dt;
            }

            word2.s.scale.set(word2.size * grow * 1.9, word2.size * grow * 0.95, 1);
            word2.s.material.opacity = factor > UPD_HITS_FACTOR_THRESHOLD ? (1 - factor) * 4 : 1;
        }
    }
}

const mark = quietly(() =>
{
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const x = ctx2d(canvas);

    if (x)
    {
        x.lineWidth = 34;
        x.strokeStyle = '#2A0F16';
        x.beginPath();
        x.arc(128, 128, 92, 0, Math.PI * 2);
        x.stroke();
        x.lineWidth = 20;
        x.strokeStyle = '#fff';
        x.stroke();
    }

    const sprite = new Sprite(new SpriteMaterial({ map: new CanvasTexture(canvas), depthTest: false, transparent: true }));
    sprite.visible = false;
    sprite.renderOrder = 7;
    scene.add(sprite);

    return sprite;
});
export const finishCam = { k: 0, pos: new Vector3(), look: new Vector3() };
let nWas               = 0;
let landWas            = false;
const GOLD             = 0xFFD34A;

export function finishFx(dt: number)
{
    const fin     = finish();
    const pushing = fin?.step === 'push';
    // (the slow motion, the hold and the slam's fall: on him alone)
    const onHim = !!fin && (slamOn() || fin.step === 'slammed');

    // (an epic's own camera, looking up after him, has his flight till then)
    const chooseWant = () =>
    {
        if (!fin)
        {
            return 0;
        }

        if (pushing || onHim || !ringCam.take)
        {
            return 1;
        }

        return 0;
    };

    const want = chooseWant();
    finishCam.k = Math.max(0, Math.min(1, finishCam.k + (finishCam.k < want ? dt * 4 : -dt * 1.5)));
    mark.visible = false;

    if (!fin)
    {
        nWas = 0;
        landWas = false;

        return;
    }

    const finisherNow = fin;
    applyVector2();

    return showFinisher();

    function applyVector2()
    {
        if (!pushing)
        {

            const vector  = where(champ.chestAt);
            const second  = where(rival.chestAt);
            const vector2 = onHim ? second.clone() : vector.clone().lerp(second, 0.65);

            const chooseSlow = () =>
            {
                if (slamOn())
                {
                    return 1 - Math.max(0, finisherNow.holdAt - currentFight().bout.t) / FINISH.slowFor;
                }

                if (onHim)
                {
                    return 1;
                }

                return 0;
            };

            const slow = chooseSlow();
            const base = camera.aspect < 1 ? 6.2 : 4.6;
            const far  = (onHim ? base * (1 - 0.2 * slow) : Math.max(base, vector.distanceTo(second) * (camera.aspect < 1 ? 1.5 : 1.1) + 2));
            // (on him, from higher up and looking down on him: thrown out among the crowd, the front rows aren't in the way)
            const look = new Vector3(vector2.x, vector2.y - 0.1, vector2.z);
            const pos  = onHim ? new Vector3(vector2.x, vector2.y + far * 0.8, vector2.z + far * 0.65) : new Vector3(vector2.x + (vector.x - second.x) * 0.2, vector2.y + far * 0.4, vector2.z + far);

            // (coming back from an epic's own camera: from where that one is)
            if (finishCam.k < FINISH_FX_FINISH_CAM_K_THRESHOLD)
            {
                finishCam.pos.copy(camera.position);
                finishCam.look.copy(look);
            }

            const factor = 1 - Math.exp(-dt * (onHim ? 9 : 6));
            finishCam.look.lerp(look, factor);
            finishCam.pos.lerp(pos, factor);
        }
    }

    function showFinisher()
    {
        if (pushing)
        {

            const vector3 = where(champ.chestAt);
            const vector4 = where(rival.chestAt);
            const vector5 = vector3.clone().lerp(vector4, 0.5);
            const far     = (camera.aspect < 1 ? 6.2 : 4.6) * (1 - 0.25 * fin.n / FINISH.need);
            finishCam.look.set(vector5.x, vector5.y - 0.1, vector5.z);
            finishCam.pos.set(vector5.x + (vector3.x - vector4.x) * 0.3, vector5.y + far * 0.36, vector5.z + far);

            if (fin.n > nWas + 0.5)
            {
                champ.kick(5);
                rival.kick(4);
                dust(where(rival.legs[0].foot), 10, 1.2);
                burst(vector5, 0.8);
                hit(0.2, 0.06, 0.35);

                if (Math.floor(fin.n) % 3 === 0)
                {
                    react('edge');
                }
            }

            nWas = fin.n;

            return;
        }

        // his finisher's last moment: a ring closing on him in the slow motion, white as it holds
        placeFin();

        function placeFin()
        {
            if (slamOn())
            {
                const left = Math.max(0, finisherNow.holdAt - currentFight().bout.t) / FINISH.slowFor;
                mark.visible = true;
                mark.position.copy(where(rival.bellyAt));
                mark.scale.setScalar(1 + 1.6 * left);
                mark.material.color.setHex(left <= 0 ? 0xFFFFFF : GOLD);
            }

            // the slam, as he hits: the boom, the dust, the shake, the word
            const land = slamLanded();

            if (land && !landWas)
            {
                const point = where(rival.chestAt);
                burst(point, finisherNow.slam > 1 ? 2.2 : 1.6);
                dust(point.clone().setY(CY + RING_TOP), 24, 1.8);
                hit(finisherNow.slam > 1 ? 0.7 : 0.45, finisherNow.slam > 1 ? 0.9 : 0.5, 1.3);
                react('edge');
                word(finisherNow.slam > 1 ? 'SLAM!!' : 'SLAM!', point.setY(point.y + 0.6), { size: finisherNow.slam > 1 ? 1.7 : 1.3, fill: '#FFD34A', life: 1.1, always: true });
            }

            landWas = land;
        }
    }
}

export function finishPose(pair: [At, At])
{
    if (finish()?.step !== 'push')
    {
        return;
    }

    pair[0].p = mixPose(pair[0].p, DRIVE, 0.8);
    pair[1].p = mixPose(pair[1].p, BRACE, 0.8);
}

// ---------- the drummers (the Underground Arena's) ----------
const drummers: Person[] = [];

export function drums()
{
    if (!parts.drums.visible)
    {
        return;
    }

    if (!drummers.length)
    {
        for (const vector of DRUMS)
        {
            const person = belowGround(new Person(0xF4F1EA));
            person.headband(0xC0392B);
            person.position.set(vector.x + 0.8, CY, vector.z);
            person.rotation.y = -Math.PI / 2;
            scene.add(person);
            drummers.push(person);
        }
    }

    const loud = crowd.excite > LOUD_CROWD_EXCITE_THRESHOLD;
    drummers.forEach((person2, i) =>
    {
        person2.arms.forEach((group, j) =>
        {
            group.rotation.x = loud ? -1.4 + Math.sin(currentFight().t * 11 + i + j * Math.PI) * 0.6 : -0.4;
        });
    });
}

// The sparring partner's in the ring for his practice fight (and so not at the teppo post).
const sparring = () =>
{
    const rushNow = currentFight().rush;

    return !!rushNow && rushNow.boss < 0;
};

export const shown: [At, At] = [at({ who: 0, x: CORNER }), at({ who: 1, x: -CORNER })];
export const BLEND           = 0.5;

export function place(rikishiModel2: RikishiModel, at2: At, dt: number)
{
    rikishiModel2.position.set(RING.x + at2.x, CY + ground(at2.x, at2.z) + at2.air, RING.z + at2.z);
    rikishiModel2.rotation.set(0, at2.yaw, 0);
    rikishiModel2.apply(at2.p, dt);
}

// Fukure's temper: blown up for the glare, the charge, while he's winning and for his win; down when he's beaten.
export function temper(ph: string, time: number)
{
    if (ph === 'prep')
    {
        const second = (time - 0.4 - 6.5) % BLOCK;

        return time > TEMPER_TIME_THRESHOLD && second > TEMPER_SECOND_THRESHOLD && second < TEMPER_SECOND_THRESHOLD_2 ? 1 : 0;
    }

    if (ph === 'sit')
    {
        return time > TEMPER_TIME_THRESHOLD_2 ? 0.7 : 0;
    }

    if (ph === 'fight')
    {
        return time < TEMPER_TIME_THRESHOLD_3 || currentFight().bout.tug < -0.25 ? 1 : 0.3;
    }

    {
        if (!currentFight().bout.win)
        {
            if (time < TEMPER_TIME_LIMIT)
            {
                return 1;
            }

            return 0;
        }

        if (time < TEMPER_TIME_THRESHOLD_4)
        {
            return 0.8;
        }

        return 0;
    }
}

const WARM_UP = { x: TEPPO.x - 1.95 - RING.x, z: TEPPO.z + 0.25 - RING.z };

// The champion's stamps, over and over, while he waits for the doors to open.
export function warmUp(time: number): At
{
    const color2 = time % SHIKO;
    const leg    = Math.floor(time / SHIKO) % 2;

    const choosePoint2 = () =>
    {
        if (color2 < POINT_COLOR_THRESHOLD)
        {
            return mixPose(RISE, shikoUp(leg), ease(color2 / 0.8));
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

    const point = choosePoint2();

    return { ...WARM_UP, yaw: 0, p: point, air: 0 };
}

const TEPPO_REACH = 1;
const TEPPO_SLAP  = pose({ bend: 0.25, a0z: -0.55, a1z: -0.55, l0x: 0.3, l0z: 0.35, l0k: 0.45, l1x: -0.2, l1z: 0.3, l1k: 0.15, head: -0.2 });

export function spar(dt: number)
{
    // (off to the ring for his practice fight)
    partner.visible = !sparring();
    partner.position.set(TEPPO.x - TEPPO_REACH, CY, TEPPO.z);
    partner.rotation.y = Math.PI / 2;
    const sine = Math.sin(currentFight().t * 5);
    partner.apply({ ...TEPPO_SLAP, a0x: 1.45 - Math.max(0, sine) * 0.5, a0e: 0.2 + Math.max(0, sine) * 0.9, a1x: 1.45 - Math.max(0, -sine) * 0.5, a1e: 0.2 + Math.max(0, -sine) * 0.9 }, dt);
}
