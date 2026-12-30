import { CanvasTexture, Sprite, Vector3 } from 'three';
import { CY } from './cellar';
import { nearBar } from './ecs/cellarPlan';
import { bossOf, currentFight, finish } from './fight';
import { inUndertow, level } from './layout';
import { player } from './player';
import { camera, ctx2d, FONT, rr } from './render';
import type { XZ } from './util';
import { viewSize } from './viewSize';
import { ARMS_THRESHOLD, CHARGE_BOUT2_T_THRESHOLD, OURS, SWARM_FAN2_Y_THRESHOLD, TALK_FANS_SIZE_LIMIT, TALK_MOVES_LIMIT, UPD_SWARM_DISTANCE_THRESHOLD, UPD_SWARM_FAN2_PH_THRESHOLD, UPD_SWARM_FANS_SIZE_LIMIT, UPD_SWARM_LOOK_THRESHOLD } from './fanPaths';

export { MAX_FANS, BOSS_COLOR, OURS } from './fanPaths';
import { HOME_PACE, LEAST_PX, LINES, ROUTES_A_FRAME, RUN, SAY_FOR, SIT_LEGS, SIT_RATE, bubbleAt, fans, feelingOf, lineFor, rnd, route, shot, speech, sync, turned, type Fan, wayLeft } from './fanSeats';
import { numberOf } from './swarm/shape';
import { seeWrestlers, stepAside } from './swarm/aside';
import { castShadows, clearFigures, drawFan, makeFigures, pose, setShadows } from './swarm/figures';

export { figures, shot } from './fanSeats';

const ARM_LEFT      = 0;
const ARM_RIGHT     = 1;
const LEG_LEFT      = 2;
const LEG_RIGHT     = 3;
const ARMS_UP       = -2.7;
const ARMS_WAVE     = 0.25;
const WAVE_PACE     = 0.9;
const WAVES_APART   = 1.3;
const ARMS_ON_KNEES = -0.35;
const ARM_STRIDE    = 0.5;
const LEG_STRIDE    = 0.7;

// Frame times while the swarm's big, to see whether it should drop its shadows.
let slow              = 0;
export const turnedAt = () => turned;
export const fanAt    = (key: number): XZ | undefined => fans.get(key);

export const heading = () =>
{
    let count2 = 0;

    for (const fan2 of fans.values())
    {
        if (fan2.via && !fan2.out)
        {
            count2++;
        }
    }

    return count2;
};

export function updSwarm(dt: number)
{
    turned.length = 0;
    sync();
    const on = level.down;

    if (on && fans.size)
    {
        makeFigures();
    }

    const right = currentFight().rush;

    const bout2 = currentFight().bout;

    // (a boss's crowd floods in, and everyone hurries to their seats when the bout's about to start)
    const choosePace = () =>
    {
        if (bout2.phase === 'sit')
        {
            return 5;
        }

        if (right || bout2.phase !== 'prep')
        {
            return 4.2;
        }

        return 2.6;
    };

    const pace = choosePace();
    // who's on their feet: everyone for the charge, then the side that's ahead the most (and the winners after)
    const charge = bout2.phase === 'fight' && bout2.t < CHARGE_BOUT2_T_THRESHOLD;

    const ahead = bout2.phase === 'fight' ? bout2.tug >= 0 : bout2.win;
    let routes  = 0;

    clearFigures();
    seeWrestlers();
    animateCrowd();

    advanceFans();

    function animateCrowd()
    {
        for (const fan2 of fans.values())
        {
            const updateRoute = () =>
            {
                fan2.t += dt;

                if (fan2.t > 0 && !fan2.routed && routes < ROUTES_A_FRAME)
                {
                    route(fan2);
                    routes++;
                }
            };

            updateRoute();

            let moving = false;

            const makeSat2 = () =>
            {
                const makeSat = () =>
                {
                    if (fan2.t > 0 && fan2.way.length)
                    {
                        const point = fan2.way[0];

                        const followPath = () =>
                        {
                            const dx       = point.x - fan2.x;
                            const dz       = point.z - fan2.z;
                            const distance = Math.hypot(dx, dz);

                            let value = (fan2.out ? HOME_PACE : pace) * fan2.speed * dt;

                            const makeFan2 = () =>
                            {
                                if (fan2.out)
                                {
                                    // (at a walk)
                                }
                                else if (right && right.walk > 0 && !fan2.seat)
                                {
                                    value = Math.max(value, (distance + wayLeft(fan2)) / Math.max(dt, right.walk) * dt);
                                }

                                else if (!right && !fan2.seat && fan2.due > 0)
                                {
                                    value = Math.max(value, Math.min(RUN * dt, (distance + wayLeft(fan2)) / Math.max(dt, fan2.due - currentFight().t) * dt));
                                }
                                else if (fan2.via)
                                {
                                    value = Math.max(value, 3.2 * fan2.speed * dt);
                                }

                                // (the last step onto a bench climbs it)
                                const last = fan2.way.length === 1;
                                const ty   = last && fan2.seat ? fan2.seat.y : 0;

                                if (distance > UPD_SWARM_DISTANCE_THRESHOLD)
                                {
                                    fan2.h = Math.atan2(dx, dz);
                                }

                                return ty;
                            };

                            const ty = makeFan2();

                            if (distance <= value)
                            {
                                fan2.x = point.x;
                                fan2.z = point.z;
                                fan2.y = ty;
                                fan2.way.shift();

                                // (at the bar: they've got their bowl, and they're yours)
                                if (fan2.via && point.x === fan2.via.x && point.z === fan2.via.z)
                                {
                                    fan2.via = null;
                                    fan2.c = OURS;
                                    turned.push({ x: fan2.x, z: fan2.z, key: fan2.key });
                                }
                            }
                            else
                            {
                                fan2.x += dx / distance * value;
                                fan2.z += dz / distance * value;
                                fan2.y += (ty - fan2.y) * Math.min(1, value / distance);
                            }

                            moving = true;
                            // (a stride the length a walker's is, whatever their pace)
                            fan2.step += value * 11 / 1.5;
                        };

                        followPath();
                    }
                    else
                    {
                        fan2.step = 0;
                    }

                    const sat    = !moving && fan2.routed && !!fan2.seat && !fan2.out;
                    const mine   = fan2.c === OURS;
                    const onFeet = sat && (bout2.phase === 'fight' || bout2.phase === 'pay') && (
                        (charge && bout2.t > fan2.react) || Math.sin(currentFight().t * (0.7 + fan2.beat * 0.05) + fan2.ph * 5) > (mine === ahead ? -0.3 : 0.75));

                    return { sat, onFeet };
                };

                const { sat, onFeet } = makeSat();

                const cheer = onFeet && Math.sin(currentFight().t * fan2.beat * 0.35 + fan2.ph) > -0.6;

                fan2.sit += Math.sign((sat && !onFeet ? 1 : 0) - fan2.sit) * Math.min(Math.abs((sat && !onFeet ? 1 : 0) - fan2.sit), dt * SIT_RATE);

                return { sat, onFeet, cheer };
            };

            const { sat, onFeet, cheer } = makeSat2();
            // how they hold themselves: walking's bob, the queue's shuffle and looking about, sitting still, jumping up
            let bounce = 0;
            let turn: number;

            const chooseTurn = () =>
            {
                if (moving)
                {
                    bounce = Math.abs(Math.sin(fan2.step)) * 0.04;
                    turn = fan2.h;
                }
                else if (fan2.seat && sat)
                {
                    bounce = onFeet ? Math.abs(Math.sin(currentFight().t * fan2.beat + fan2.ph)) * 0.14 : 0;
                    turn = fan2.seat.face + Math.sin(currentFight().t * 0.5 + fan2.ph * 3) * 0.3 * Math.max(0, Math.sin(currentFight().t * 0.21 + fan2.ph));
                }
                else
                {
                    const look = Math.sin(currentFight().t * 0.4 * fan2.speed + fan2.ph * 2);
                    bounce = right ? Math.abs(Math.sin(currentFight().t * fan2.beat * 0.8 + fan2.ph)) * 0.07 : Math.max(0, Math.sin(currentFight().t * 1.3 + fan2.ph)) * 0.03;
                    // (towards the nearest of the square's counters)
                    const at = nearBar(fan2);
                    turn = Math.atan2(at.x - fan2.x, at.z - fan2.z) + (look > UPD_SWARM_LOOK_THRESHOLD ? (look - 0.6) * 2.2 : 0) * (fan2.ph > UPD_SWARM_FAN2_PH_THRESHOLD ? 1 : -1);
                }

                return turn;
            };

            pose.turn = chooseTurn();

            if (!on || shot.hide?.(fan2.x, fan2.z))
            {
                continue;
            }

            const arms = cheer || (!fan2.seat && right && Math.sin(currentFight().t * 0.8 + fan2.ph * 4) > ARMS_THRESHOLD);
            rest(fan2, bounce);

            if (moving)
            {
                stride(fan2);
            }

            if (arms)
            {
                wave(fan2);
            }

            pullFace(fan2, dt);
            drawFan(fan2.look);
        }
    }

    function advanceFans()
    {
        talk(dt);

        // the shadow fallback: a big swarm on a slow device stops casting shadows (and casts them again once it's gone)
        if (fans.size > UPD_SWARM_FANS_SIZE_LIMIT && on)
        {
            slow = dt > 1 / 45 ? slow + dt : Math.max(0, slow - dt * 0.5);

            if (slow > 2 && castShadows())
            {
                setShadows(false);
            }
        }
        else if (!fans.size && !castShadows())
        {
            slow = 0;
            setShadows(true);
        }
    }
}

function pullFace(fan: Fan, dt: number)
{
    fan.face.update(feelingOf(fan), dt);
    pose.mood[0] = numberOf(fan.face.look);
}

function rest(fan: Fan, bounce: number)
{
    const { sit, c: colour } = fan;

    standAt(fan, bounce);
    pose.sit = sit;
    colour.toArray(pose.colour);
    pose.limbs[ARM_LEFT] = pose.limbs[ARM_RIGHT] = ARMS_ON_KNEES * sit;
    pose.limbs[LEG_LEFT] = pose.limbs[LEG_RIGHT] = SIT_LEGS * sit;
}

function standAt({ x, y, z }: Fan, bounce: number)
{
    pose.x = x;
    pose.y = y + bounce;
    pose.z = z;
    stepAside(pose);
}

function stride({ step }: Fan)
{
    const swing = Math.sin(step);

    pose.limbs[ARM_LEFT] = swing * ARM_STRIDE;
    pose.limbs[ARM_RIGHT] = -swing * ARM_STRIDE;
    pose.limbs[LEG_LEFT] = -swing * LEG_STRIDE;
    pose.limbs[LEG_RIGHT] = swing * LEG_STRIDE;
}

function wave({ beat, ph }: Fan)
{
    const swing = currentFight().t * beat * WAVE_PACE + ph;

    pose.limbs[ARM_LEFT] = ARMS_UP + Math.sin(swing) * ARMS_WAVE;
    pose.limbs[ARM_RIGHT] = ARMS_UP + Math.sin(swing + WAVES_APART) * ARMS_WAVE;
}

export interface Speech { s: Sprite; c: HTMLCanvasElement; tex: CanvasTexture; fan: Fan | null; t: number; text: string }
const ahead = new Vector3();

// Whether a fan's in the view: only one you can see says anything (their bubble's drawn over everything, walls too).
const inView = (fan2: Fan) =>
{
    bubbleAt.set(fan2.x, CY + fan2.y + 1.3 - 0.3 * fan2.sit, fan2.z).project(camera);

    return bubbleAt.z < 1 && Math.abs(bubbleAt.x) <= 1 && Math.abs(bubbleAt.y) <= 1;
};

let nextSay = 1;

function draw(sp: Speech, text: string)
{
    const context = ctx2d(sp.c);
    const width2  = sp.c.width;
    const height2 = sp.c.height;
    context.clearRect(0, 0, width2, height2);
    context.font = `800 44px ${FONT}`;
    const bw = Math.min(width2 - 8, context.measureText(text).width + 52);
    const x  = (width2 - bw) / 2;
    context.fillStyle = '#fff';
    rr({ context, x, y: 6, width: bw, height: 112, radius: 40 });
    drawCenter();

    function drawCenter()
    {
        context.fill();
        context.beginPath();
        context.moveTo(width2 / 2 - 16, 116);
        context.lineTo(width2 / 2, 148);
        context.lineTo(width2 / 2 + 16, 116);
        context.fill();
        context.fillStyle = '#173042';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(text, width2 / 2, 64, width2 - 40);
        sp.tex.needsUpdate = true;
        sp.text = text;
    }
}

function talk(dt: number)
{

    const on = level.down && fans.size > 0 && !inUndertow(player.g.position) && !shot.quiet && !finish();
    nextSay -= dt;
    const rushNow = currentFight().rush;

    if (on && nextSay <= 0)
    {
        // busier when the crowd's bigger, and in the fight
        nextSay = (currentFight().bout.phase === 'fight' ? 0.5 : 1) * (0.6 + rnd() * 0.9) * (fans.size > TALK_FANS_SIZE_LIMIT ? 0.7 : 1);
        const free = speech.find(sp => !sp.fan);
        const all  = [...fans.values()].filter(fan2 => fan2.t > 0 && !speech.some(sp => sp.fan === fan2) && inView(fan2));

        if (free && all.length)
        {
            const fan2 = all[Math.floor(rnd() * all.length)];
            const boss = rushNow ? bossOf(rushNow.boss).name : 'the local';

            // (never the same thing twice on screen at once)
            const collectFilter = () =>
            {
                const result = [];

                for (const label of LINES[lineFor(fan2)].map(label => label.split('{boss}').join(boss)))
                {
                    if (!speech.some(sp => sp.fan && sp.text === label))
                    {
                        result.push(label);
                    }
                }

                return result;
            };

            const lines = collectFilter();

            if (lines.length)
            {
                draw(free, lines[Math.floor(rnd() * lines.length)]);
                free.fan = fan2;
                free.t = 0;
            }
        }
    }

    const up: { x: number; y: number; hx: number; hy: number }[] = [];
    // (which way the camera looks, worked out for the first bubble up: it's the same for them all)
    let aimed = false;

    addFan3();

    function addFan3()
    {
        for (const sp of speech)
        {
            const fan3 = sp.fan;

            if (fan3 && (!on || sp.t >= SAY_FOR || !fans.has(fan3.key) || !inView(fan3)))
            {
                sp.fan = null;
            }

            sp.s.visible = !!sp.fan;

            if (!sp.fan || !fan3)
            {
                continue;
            }

            sp.t += dt;
            // (popping up, and over their head wherever they go)
            const factor = Math.min(1, sp.t / 0.15);
            sp.s.position.set(fan3.x, CY + fan3.y + 2.2 - 0.3 * fan3.sit, fan3.z);

            if (!aimed)
            {
                camera.getWorldDirection(ahead);
                aimed = true;
            }

            const depth = Math.max(0.1, bubbleAt.copy(sp.s.position).sub(camera.position).dot(ahead));
            const viewH = 2 * depth * Math.tan(camera.fov * Math.PI / 360);

            const addKeep = () =>
            {
                const height2 = Math.max(0.9, LEAST_PX * viewH / viewSize.h);
                const width2  = height2 * 2.9 / 0.9;
                sp.s.scale.set(width2 * factor, height2 * factor, 1);

                bubbleAt.copy(sp.s.position).project(camera);
                const hx   = width2 / (viewH * camera.aspect);
                const hy   = height2 / viewH;
                const keep = (value: number, model: number) => Math.min(1 - model, Math.max(model - 1, value));
                const x    = keep(bubbleAt.x, hx);
                let y      = keep(bubbleAt.y, hy);

                { let i = 0;

                    const avoidOverlap = () =>
                    {
                        for (let  moves = 0; i < up.length && moves < TALK_MOVES_LIMIT; i++)
                        {
                            const object = up[i];

                            if (Math.abs(x - object.x) >= hx + object.hx || Math.abs(y - object.y) >= hy + object.hy)
                            {
                                continue;
                            }

                            y = object.y + object.hy + hy <= 1 ? object.y + object.hy + hy : object.y - object.hy - hy;
                            i = -1;
                            moves++;
                        }
                    };

                    avoidOverlap();
                }

                up.push({ x, y, hx, hy });

                if (x !== bubbleAt.x || y !== bubbleAt.y)
                {
                    sp.s.position.copy(bubbleAt.set(x, y, bubbleAt.z).unproject(camera));
                }
            };

            addKeep();
        }
    }
}

export const said = () =>
{
    const result = [];

    for (const sp of speech.filter(sp => sp.fan))
    {
        result.push(sp.text);
    }

    return result;
};

export const swarm = () =>
{
    const all = [...fans.values()].filter(fan2 => !fan2.out);
    const sat = all.filter(fan2 => fan2.seat && fan2.routed && !fan2.way.length);

    return { n: all.length, ours: all.filter(fan2 => fan2.c === OURS).length, seated: sat.length, benched: sat.filter(fan2 => fan2.y > SWARM_FAN2_Y_THRESHOLD).length, shadows: castShadows() };
};

export const inHall      = () => fans.size;
export const whereabouts = () => [...fans.values()].map(fan2 => ({ key: fan2.key, x: fan2.x, z: fan2.z, out: fan2.out }));
export const ways        = () => [...fans.values()].map(fan2 => [{ x: fan2.x, z: fan2.z }, ...fan2.way]);
