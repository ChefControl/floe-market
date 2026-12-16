import { Box3, BufferAttribute, BufferGeometry, Group, MeshBasicMaterial, MeshLambertMaterial, type Object3D, Plane, Raycaster, SphereGeometry, Vector2, Vector3 } from 'three';
import { POT } from './ecs/cellarPlan';
import { steamFx } from './fx';
import { camera, mesh } from './render';
import { V } from './util';
import { viewSize } from './viewSize';
import { BROTH_R, DOWN_THRESHOLD_LIMIT, DYE_V, FOAM_K, MOVE_THRESHOLD_LIMIT, STARS, STEW_R, STEW_Y, STIR_BAND, STIR_GRACE, STIR_S, UPDATE_LV_THRESHOLD, UPDATE_THIS__STARS_VALUE, UPD_STEW_AGE_THRESHOLD, UPD_STEW_END2_RISE_THRESHOLD, UPD_STEW_LV_THRESHOLD, UPD_STEW_THRESHOLD_LIMIT, add, bits, clamp, cream, ease, effectOrigin, end2, lerp, shadeC, soupSurfaceState, stewH, updDrawn, wave, waves } from './soupSurface';
import type { Set, Step } from './soupSeason';

export const soupStirState = {
    get stirring()
    {
        return stirring;
    },
    set stirring(value)
    {
        stirring = value;
    },
};

export function sakuFace(context: CanvasRenderingContext2D, width: number, height: number)
{
    const canvasGradient = context.createLinearGradient(0, 0, 0, height);
    canvasGradient.addColorStop(0, '#8A4E2C');
    canvasGradient.addColorStop(0.55, '#AE6A3E');
    canvasGradient.addColorStop(1, '#91532F');
    context.fillStyle = canvasGradient;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = 'rgba(242,214,178,.7)';
    context.lineWidth = 2.5;
    context.lineCap = 'round';

    drawQuadraticCurveTo();

    context.fillStyle = 'rgba(242,214,178,.8)';
    context.fillRect(0, height * 0.15, width, height * 0.06);
    context.fillStyle = '#8A7A6A';
    context.fillRect(0, height * 0.12, width, height * 0.035);
    context.fillStyle = '#2B2622';
    context.fillRect(0, 0, width, height * 0.125);

    function drawQuadraticCurveTo()
    {
        for (let x = -20; x < width + 20; x += 16)
        {
            context.beginPath();
            context.moveTo(x, height * 0.24);
            context.quadraticCurveTo(x + 8, height * 0.5, x + 13, height * 0.62);
            context.quadraticCurveTo(x + 6, height * 0.8, x - 2, height);
            context.stroke();
        }
    }
}

export const unlit = (color2: number) => new MeshBasicMaterial({ color: color2 });
export const STEEL = new MeshLambertMaterial({ color: 0xD6DCE1 });

export function fit({ object, width, height, depth: distance }: { object: Object3D; width: number; height: number; depth: number })
{
    const vector = new Box3().setFromObject(object).getSize(V(0, 0, 0));

    if (vector.z > vector.x)
    {
        object.rotation.y = Math.PI / 2;
        [vector.x, vector.z] = [vector.z, vector.x];
    }

    object.scale.set(width / vector.x, height / vector.y, distance / vector.z);

    return object;
}

const heap  = new SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const grain = new SphereGeometry(1, 6, 4);

export function driedRice()
{
    const group = new Group();
    add(group, mesh({ geo: heap, material: 0xEFE5CC, x: 0, y: 0, z: 0, cast: true })).scale.set(0.09, 0.05, 0.08);
    const count = 34;

    for (let i = 0; i < count; i++)
    {
        const root2 = Math.sqrt((i + 0.5) / count) * 0.92;
        const angle = i * 2.39996;
        const x     = Math.cos(angle) * root2 * 0.09;
        const z     = Math.sin(angle) * root2 * 0.08;
        const y     = 0.05 * Math.sqrt(1 - root2 * root2);
        const mesh2 = add(group, mesh({ geo: grain, material: i % 3 ? 0xFFFBEF : 0xF3EAD6, x, y, z }));
        mesh2.scale.set(0.014, 0.0055, 0.0065);
        mesh2.rotation.set(0, angle * 1.7, -x / 0.09 * 0.6);
    }

    return group;
}

export function band({ callback, r0, r1, wob, count, a0 = 0, a1 = Math.PI * 2, taper = false, dip = (_r: number) => 0 }: { callback: () => number; r0: number; r1: number; wob: number; count: number; a0?: number; a1?: number; taper?: boolean; dip?: (_r: number) => number })
{
    const pos: number[] = [];
    const idx: number[] = [];
    const whole         = a1 - a0 >= Math.PI * 2 - 1e-6;
    const model         = whole ? count : count + 1;

    for (let index = 0; index < model; index++)
    {
        const angle  = a0 + (a1 - a0) * index / count;
        const entry  = taper ? Math.sin(Math.PI * index / count) : 1;
        const width  = (callback() * 2 - 1) * wob;
        const color2 = (r0 + r1) / 2;
        const half   = (r1 - r0) / 2 * entry;
        const i      = color2 - half + width * entry;
        const object = whole ? r1 : color2 + half + width * entry;
        pos.push(Math.cos(angle) * i, dip(i), Math.sin(angle) * i, Math.cos(angle) * object, dip(object), Math.sin(angle) * object);
    }

    for (let index2 = 0; index2 < count; index2++)
    {
        const first2 = index2 * 2;
        const second = ((index2 + 1) % model) * 2;
        idx.push(first2, second, first2 + 1, second, second + 1, first2 + 1);
    }

    return { pos, idx };
}

export const shape = (pos: number[], idx: number[]) =>
{
    const geometry2 = new BufferGeometry();
    geometry2.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geometry2.setIndex(idx);
    geometry2.computeVertexNormals();

    return geometry2;
};

export function updStew(dt: number)
{
    const values = soupSurfaceState.set!;
    end2.t += dt;

    while (waves.length && end2.t - waves[0].t > UPD_STEW_THRESHOLD_LIMIT)
    {
        waves.shift();
    }

    if (end2.dye && (end2.t - end2.dye.t) * DYE_V > 2 * BROTH_R + 0.4)
    {
        end2.was.copy(end2.now);
        end2.dye = null;
    }

    const geo                            = values.broth.geometry;
    const pos                            = geo.attributes.position.array as Float32Array;
    const col                            = geo.attributes.color.array as Float32Array;
    const { pts, tri, mid, foamFrom, h } = soupSurfaceState.topCut!;

    for (let index = 0; index < h.length; index++)
    {
        h[index] = stewH(POT.x + pts[index * 2], POT.z + pts[index * 2 + 1]);
    }

    placeTriangles();

    // patches of fat on top, drifting, and going round with the stew
    placeProgress();

    if (!stirring)
    {
        end2.whirl *= Math.exp(-dt * 1.5);
        end2.boil += (0.15 - end2.boil) * Math.min(1, dt * 2);
    }

    function placeTriangles()
    {
        for (let time = 0; time < tri.length / 3; time++)
        {
            let factor = 1;

            if (end2.dye)
            {
                const x        = POT.x + mid[time * 2];
                const z        = POT.z + mid[time * 2 + 1];
                const distance = Math.hypot(x - end2.dye.x, z - end2.dye.z);
                const th       = Math.atan2(z - end2.dye.z, x - end2.dye.x);
                factor = clamp(((end2.t - end2.dye.t) * DYE_V * (1 + 0.3 * Math.sin(3 * th + end2.dye.t * 7 + end2.swirl)) - distance) / 0.25, 0, 1);
            }

            shadeC.copy(end2.was).lerp(end2.now, factor);

            if (time >= foamFrom)
            {
                shadeC.lerp(cream, FOAM_K);
            }

            for (let index2 = time * 3; index2 < time * 3 + 3; index2++)
            {
                pos[index2 * 3 + 1] = h[tri[index2]];
                col[index2 * 3] = shadeC.r;
                col[index2 * 3 + 1] = shadeC.g;
                col[index2 * 3 + 2] = shadeC.b;
            }
        }

        geo.attributes.position.needsUpdate = true;
        geo.attributes.color.needsUpdate = true;
        updDrawn(dt);

        bits.forEach((bit, j) =>
        {
            const age     = end2.t - bit.t;
            const factor2 = ease(clamp(age / 1.3, 0, 1));

            // (out of sight at the bottom, it's moved round to a place of its own, so what comes back up is spread over the pot)
            if (factor2 >= 1 && !bit.placed && end2.rise < UPD_STEW_END2_RISE_THRESHOLD)
            {
                bit.placed = true;
                bit.a = j * 2.4 + 0.5;
                bit.r = 0.14 + ((j * 0.37) % 0.46);
            }

            if (!bit.gloop && age > UPD_STEW_AGE_THRESHOLD)
            {
                bit.gloop = true;
                wave({ x: POT.x + Math.cos(bit.a) * bit.r, z: POT.z + Math.sin(bit.a) * bit.r, first2: 0.012 });
            }

            bit.a += end2.whirl * dt * 1.7 * (1.3 - bit.r / BROTH_R);
            const x = POT.x + Math.cos(bit.a) * bit.r;
            const z = POT.z + Math.sin(bit.a) * bit.r;
            const y = lerp(lerp(0.015, -0.13, factor2), -0.012, bit.up ? end2.rise : 0);
            bit.o.position.set(x, STEW_Y + stewH(x, z) + y, z);
            bit.o.rotation.set(bit.tip * 0.5 * factor2 * (1 - end2.rise), bit.a * 0.6, bit.tip * 0.3 * factor2 * (1 - end2.rise));
        });
    }

    function placeProgress()
    {
        for (const mesh2 of values.fat)
        {
            const progress = mesh2.userData as { a: number; r: number; v: number };
            progress.a += (end2.whirl * 1.7 * (1.3 - progress.r / BROTH_R) + progress.v) * dt;
            const x = POT.x + Math.cos(progress.a) * progress.r;
            const z = POT.z + Math.sin(progress.a) * progress.r;
            mesh2.position.set(x, STEW_Y + stewH(x, z) + 0.004, z);
        }

        // bubbles, more and quicker the harder it boils, and steam
        const lv = end2.boil;
        values.bubbles.forEach((second, j) =>
        {
            second.userData.t += dt * (0.6 + lv * 2.5);
            const factor2 = second.userData.t % 1;
            const angle   = j * 2.4 + Math.floor(Number(second.userData.t)) * 1.7;
            const radius  = 0.15 + ((j * 0.37 + Math.floor(Number(second.userData.t)) * 0.23) % 0.55);
            const x       = POT.x + Math.cos(angle) * radius;
            const z       = POT.z + Math.sin(angle) * radius;
            second.visible = j < 2 + lv * 10;
            second.position.set(x, STEW_Y + stewH(x, z) + 0.01, z);
            // (each its own size, squat)
            const width = (0.028 + (j * 0.61 % 1) * 0.026) * Math.sin(factor2 * Math.PI);
            second.scale.set(width, width * 0.7, width);

            // (and each one that bursts sends out a little ring)
            if (second.visible && factor2 < (second.userData.k ?? 1))
            {
                wave({ x, z, first2: 0.003 + lv * 0.004 });
            }

            second.userData.k = factor2;
        });

        if ((end2.puff -= dt) <= 0)
        {
            end2.puff = 0.45 - lv * 0.3;
            steamFx(effectOrigin.set(POT.x, STEW_Y + 0.1, POT.z), lv > UPD_STEW_LV_THRESHOLD ? 3 : 1);
        }
    }
}

let stirring                                                                                                        = false;
export const hops: { o: Object3D; a: Vector3; b: Vector3; t: number; up: number; dur: number; then?: () => void }[] = [];

export function callout({ text, at, score, big = false }: { text: string; at: Vector3; score: number; big?: boolean })
{
    const el = document.createElement('div');

    const chooseClassName = () =>
    {
        if (score >= 1)
        {
            return ' top';
        }

        if (score > 0)
        {
            return '';
        }

        return ' miss';
    };

    el.className = `shPop${chooseClassName()}${big ? ' big' : ''}`;
    el.textContent = text;
    const vector = at.clone().project(camera);
    el.style.left = `${(vector.x + 1) / 2 * 100}%`;
    el.style.top = `${(1 - vector.y) / 2 * 100}%`;
    ui.pops.append(el);
    setTimeout(() => el.remove(), 1000);
}

export function stirStep(values: Set, got: number[]): Step
{
    if (got.length < 2)
    {
        got.splice(0, got.length, 0, 0);
    }

    let acc                 = 0;
    let speed               = 0;
    let last: number | null = null;
    let ang                 = -Math.PI / 2;
    let on                  = false;
    let idle                = 0;
    let spin                = 0;
    let wake                = 0;

    const toScreen = (x: number, z: number) =>
    {
        const point = V(x, STEW_Y, z).project(camera);

        return { x: (point.x + 1) / 2 * viewSize.w, y: (1 - point.y) / 2 * viewSize.h };
    };

    const centre = () => toScreen(POT.x, POT.z);
    // (the band drifts a little and slowly, and it's wide: a finger's circles are never even)
    const band        = () => 0.5 + Math.sin(got[0] * 0.8) * 0.08;
    const this_: Step = {
        name: 'Stir', kanji: '混', cap: 'Press the soup, then circle round', shot: 'stir', stars: 0, done: false,
        start()
        {
            values.ladle.visible = true;
            stirring = true;
            boil(0, band(), '');
        },
        update(dt)
        {
            idle += dt;

            // (nothing counts till the ladle's been taken up, on the soup)
            if (on)
            {
                got[0] += dt;
            }

            const time = got[0];
            const inst = acc / Math.max(dt, 1e-3);
            acc = 0;
            // (smoothed over about half a second, so an uneven circle or a frame without a move doesn't jolt the boil)
            speed += (inst - speed) * Math.min(1, dt * 2);
            speed *= Math.exp(-dt * 0.3);
            // (full boil at 1.6 turns a second: the band's middle, under one, is a pace a mouse keeps up too)
            const lv     = clamp(speed / (Math.PI * 2 * 1.6), 0, 1.15);
            const color2 = band();
            const ok     = Math.abs(lv - color2) < STIR_BAND;

            placeEnd2();

            if (time >= STIR_GRACE + STIR_S)
            {
                this_.stars = STARS[3](got);
                callout({ text: `${Math.round(got[1] / STIR_S * 100)}% in the band`, at: effectOrigin.set(POT.x, STEW_Y + 0.4, POT.z), score: this_.stars / 3, big: this_.stars === UPDATE_THIS__STARS_VALUE });
                this_.done = true;
                boil(null);
                stirring = false;
                end2.rise = 1;
            }

            function placeEnd2()
            {
                if (on && time > STIR_GRACE && time <= STIR_GRACE + STIR_S && ok)
                {
                    got[1] += dt;
                }

                const chooseBoil = (): string | undefined =>
                {
                    if (ok)
                    {
                        return 'Nice simmer';
                    }

                    if (lv < color2)
                    {
                        return 'Faster!';
                    }

                    return 'Boiling over!';
                };

                boil(lv, color2, on && time > STIR_GRACE ? chooseBoil() : '');

                end2.whirl = lv;
                end2.boil = 0.15 + lv * 0.85;
                end2.swirl += speed * dt * 0.35;
                end2.rise = Math.max(end2.rise, clamp(time / (STIR_GRACE + STIR_S) * 1.4, 0, 1));

                // the ladle goes round with the finger (and till it's taken up, it bobs where it lies, asking to be), leaving a wake
                if (last == null)
                {
                    ang += speed * dt;
                }

                const lx = POT.x + Math.cos(ang) * 0.42;
                const lz = POT.z + Math.sin(ang) * 0.42;
                values.ladle.position.set(lx, STEW_Y + stewH(lx, lz) + 0.02 + (on ? 0 : Math.abs(Math.sin(idle * 4)) * 0.05), lz);
                values.ladle.rotation.set(Math.sin(ang) * 0.5, 0, -Math.cos(ang) * 0.5);

                if (lv > UPDATE_LV_THRESHOLD && (wake -= dt) <= 0)
                {
                    wake = 0.12;
                    wave({ x: lx, z: lz, first2: 0.004 + lv * 0.008 });
                }
            }
        },
        down(x, y)
        {
            // (the first press has to be on the soup: that's where the ladle is)
            if (!on)
            {
                const vector = onStew(x, y);

                if (!vector || Math.hypot(vector.x - POT.x, vector.z - POT.z) > STEW_R)
                {
                    callout({ text: 'On the soup!', at: V(POT.x, STEW_Y + 0.3, POT.z), score: 0.5 });

                    return;
                }

                on = true;
                wave({ x: vector.x, z: vector.z, first2: 0.02 });
            }

            const color2 = centre();
            last = Math.hypot(x - color2.x, y - color2.y) > DOWN_THRESHOLD_LIMIT ? Math.atan2(y - color2.y, x - color2.x) : null;
        },
        move(x, y)
        {
            if (!on)
            {
                return;
            }

            const color2 = centre();
            const angle  = Math.atan2(y - color2.y, x - color2.x);

            // (right over the middle the angle swings wildly for a tiny move: it doesn't count there)
            if (Math.hypot(x - color2.x, y - color2.y) < MOVE_THRESHOLD_LIMIT)
            {
                last = null;

                return;
            }

            if (last == null)
            {
                last = angle;

                return;
            }

            let distance = angle - last;

            while (distance > Math.PI)
            {
                distance -= Math.PI * 2;
            }

            while (distance < -Math.PI)
            {
                distance += Math.PI * 2;
            }

            acc += Math.min(Math.abs(distance), 1);
            last = angle;
            // (the screen's y runs down, the world's z towards the camera: the same way round)
            ang = angle;
        },
        // (letting go doesn't stop it: the ladle goes on following the mouse; a finger lifted just leaves it there)
        up()
        {
            // the next press picks the ladle up where it's pointed
        },
        // (each press of the key takes the ladle a step round, on the soup half way out)
        key()
        {
            const color2 = centre();
            const entry  = toScreen(POT.x + STEW_R / 2, POT.z);
            const radius = Math.max(30, Math.hypot(entry.x - color2.x, entry.y - color2.y));
            this_.down!(color2.x + Math.cos(spin) * radius, color2.y + Math.sin(spin) * radius);
            spin += 1.4;
            this_.move!(color2.x + Math.cos(spin) * radius, color2.y + Math.sin(spin) * radius);
        },
        leave()
        {
            stirring = false;
        },
    };

    return this_;
}

// ---------- the broadcast's frame ----------
export const elementById = (id: string) => document.getElementById(id)!;

export const ui = {
    root:   elementById('show'), steps:  elementById('showSteps'), banner: elementById('showBanner'), pops:   elementById('showPops'), cap:    elementById('showCap'),
    meter:  elementById('showMeter'), boil:   elementById('showBoil'), card:   elementById('showCard'), intro:  elementById('showIntro'), btn:    elementById('cook') as HTMLButtonElement,
    bonus:  elementById('potBonus'),
};

export function boil(lv: number | null, color2 = 0.5, msg = '')
{
    ui.boil.hidden = lv == null;

    if (lv == null)
    {
        return;
    }

    ui.boil.style.setProperty('--lv', String(Math.min(1.1, lv) / 1.1));
    ui.boil.style.setProperty('--c', String(color2 / 1.1));
    ui.boil.dataset.ok = String(Math.abs(lv - color2) < STIR_BAND);
    ui.boil.querySelector('b')!.textContent = msg;
}

// ---------- input ----------
const ray     = new Raycaster();
const ndc     = new Vector2();
const stewTop = new Plane(V(0, 1, 0), -STEW_Y);

export function onStew(x: number, y: number)
{
    ndc.set(x / viewSize.w * 2 - 1, -(y / viewSize.h) * 2 + 1);
    ray.setFromCamera(ndc, camera);

    return ray.ray.intersectPlane(stewTop, V(0, 0, 0));
}
