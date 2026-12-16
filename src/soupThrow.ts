import { MeshBasicMaterial, type Object3D, Vector3 } from 'three';
import { POT } from './ecs/cellarPlan';
import { growOpen } from './fight';
import { splashFx } from './fx';
import { isHigh } from './graphics';
import { V } from './util';
import { viewSize } from './viewSize';
import { BOARD, LINES, PIECES, ROW, SC_DISTANCE_THRESHOLD, STARS, STEW_R, STEW_Y, bits, clamp, end2, rnd, soupSurfaceState, stewH, wave } from './soupSurface';
import { callout, hops, onStew, ui } from './soupStir';
import { AIM_DOTS, hop, slot } from './soupCut';
import type { Season, Set, Step } from './soupSeason';

function drown({ object, x, z, up = true, under = false }: { object: Object3D; x: number; z: number; up?: boolean; under?: boolean })
{
    const dx = x - POT.x;
    const dz = z - POT.z;
    soupSurfaceState.set!.g.add(object);
    object.visible = true;
    bits.push({ o: object, a: Math.atan2(dz, dx), r: Math.min(0.6, Math.hypot(dx, dz)), t: under ? -99 : end2.t, tip: rnd(-1, 1), up, gloop: under });
}

const MUSH_AT = V(BOARD.x + 0.8, BOARD.y + 0.07, BOARD.z - 0.05);
const RICE_AT = V(BOARD.x + 1.05, BOARD.y + 0.07, BOARD.z + 0.03);
const ARC     = 0.55;

const arcAt = ({ vector, second, factor, out = V(0, 0, 0) }: { vector: Vector3; second: Vector3; factor: number; out?: Vector3 }) =>
{
    out.lerpVectors(vector, second, factor);
    out.y += Math.sin(factor * Math.PI) * ARC;

    return out;
};

function aimArc({ vector, second, time = 0, inPot = true }: { vector: Vector3 | null; second: Vector3 | null; time?: number; inPot?: boolean })
{
    soupSurfaceState.set!.dots.forEach((mesh2, j) =>
    {
        mesh2.visible = !!vector && !!second;

        if (!vector || !second)
        {
            return;
        }

        const factor = (j + (time * 1.6) % 1) / AIM_DOTS;
        arcAt({ vector, second, factor, out: mesh2.position });
        mesh2.material = (inPot ? mesh2.userData.in : mesh2.userData.out) as MeshBasicMaterial;
        // (smaller at the hand, bigger coming down onto the stew)
        mesh2.scale.setScalar(0.015 + 0.01 * factor);
    });
}

export function throwStep(values: Set, cut: number[], got: number[]): Step
{
    type Hand = { parts: Object3D[]; offs: Vector3[]; up: boolean };
    let hands: Hand[]                                = [];
    let i                                            = got.length;
    let time                                         = 0;
    let wait                                         = 0;
    let st: 'hop' | 'ready' | 'fly' | 'wait' | 'tip' = 'ready';

    let rest: Object3D[]                                  = [];
    let drag: { x: number; y: number } | null             = null;
    let fly: { a: Vector3; b: Vector3; t: number } | null = null;
    // Where it'll land, while it's aimed (anywhere on the stew's level, in the pot or not).
    let aimAt: Vector3 | null = null;

    return finishRest();

    function finishRest()
    {
        const REST = V(BOARD.x + 0.32, BOARD.y + 0.031, BOARD.z + 0.04);

        function lay(count: number)
        {
            values.row.visible = values.knife.visible = false;
            hands = [...cutPieces(),
                ...(growOpen() ? [{ parts: [values.mush], offs: [V(0, 0.039, 0)], up: true }] : []), { parts: [values.rice], offs: [V(0, 0.039, 0)], up: false }];
            values.mush.visible = growOpen();
            values.rice.visible = true;
            values.g.add(values.mush);
            values.mush.position.copy(MUSH_AT);
            values.g.add(values.rice);
            values.rice.position.copy(RICE_AT);
            values.pieces.forEach((object, index) =>
            {
                values.g.add(object);
                object.visible = true;
                object.position.copy(slot(index));
                object.rotation.set(0, index * 1.3, 0);
            });
            hands.slice(0, count).forEach((hand2, j) =>
            {
                if (!(got[j] > 0))
                {
                    hand2.parts.forEach(object =>
                    {
                        object.visible = false;
                    });

                    return;
                }

                const angle  = rnd(0, 6);
                const radius = rnd(0, 0.4);
                hand2.parts.forEach(object => drown({ object, x: POT.x + Math.cos(angle) * radius + rnd(-0.1, 0.1), z: POT.z + Math.sin(angle) * radius + rnd(-0.1, 0.1), up: hand2.up, under: true }));
            });
            const thrown = hands.flatMap(hand2 => hand2.parts);
            rest = values.pieces.filter(object => !thrown.includes(object));

            // (every throw made: what was left in the basket went in after them)
            if (count >= hands.length)
            {
                rest.forEach((object, index) =>
                {
                    const [x, z] = tipAt(index);
                    drown({ object, x, z, up: true, under: true });
                });
            }
        }

        const tipAt = (factor: number) =>
        {
            const angle  = factor * 2.1 + 0.4;
            const radius = 0.22 + (factor % 3) * 0.13;

            return [POT.x + Math.cos(angle) * radius, POT.z + Math.sin(angle) * radius];
        };

        const finish = () =>
        {
            this_.stars = STARS[1](got);
            this_.done = true;
        };

        const this_: Step = {
            name: 'Throw', kanji: '投', cap: 'Drag up to aim, let go', shot: 'throw', stars: 0, done: false,
            start()
            {
                values.target.visible = false;
                aimArc({ vector: null, second: null });
                lay(i);
                next();
            },
            settle()
            {
                lay(Infinity);
            },
            update(dt)
            {
                time += dt;

                placeFly();

                // while it's aimed, the dotted arc it'll fly along, from where it's held to where it'll land
                aimArc({ vector: drag && aimAt ? values.hand.position : null, second: drag ? aimAt : null, time, inPot: !!aimAt && Math.hypot(aimAt.x - POT.x, aimAt.z - POT.z) < STEW_R });

                function placeFly()
                {
                    if (st === 'hop' && !hops.some(x => hands[i].parts.includes(x.o)))
                    {
                        grab();
                    }
                    else if (st === 'tip')
                    {
                        if (!hops.some(x => rest.includes(x.o)))
                        {
                            finish();
                        }
                    }
                    else if (st === 'fly' && fly)
                    {
                        fly.t = Math.min(1, fly.t + dt / 0.55);
                        const factor = fly.t;
                        arcAt({ vector: fly.a, second: fly.b, factor, out: values.hand.position });
                        values.hand.rotation.x += dt * 9;
                        values.hand.rotation.z += dt * 5;

                        if (factor >= 1)
                        {
                            land();
                        }
                    }
                    else if (st === 'wait' && (wait -= dt) <= 0)
                    {
                        i++;
                        next();
                    }
                    else if (st === 'ready' && !drag)
                    {
                        values.hand.position.y = REST.y + Math.abs(Math.sin(time * 5)) * 0.03;
                    }
                }
            },
            down(x, y)
            {
                if (st === 'ready')
                {
                    drag = { x, y };
                }
            },
            move(x, y)
            {
                if (!drag || st !== 'ready')
                {
                    return;
                }

                // (it follows the finger a little, up off the board, and its shadow shows where it'd land)
                const dy = clamp((drag.y - y) / viewSize.h, 0, 0.2);
                values.hand.position.set(REST.x + clamp((x - drag.x) / viewSize.w, -0.15, 0.15) * 0.8, REST.y + dy * 0.6, REST.z - dy * 0.4);
                const vector = y < drag.y - 14 ? onStew(drag.x + (x - drag.x) * 2.7, drag.y + (y - drag.y) * 2.7) : null;
                values.target.visible = !!vector && Math.hypot(vector.x - POT.x, vector.z - POT.z) < STEW_R;

                if (vector)
                {
                    values.target.position.set(vector.x, STEW_Y + stewH(vector.x, vector.z) + 0.012, vector.z);
                }

                aimAt = vector;
            },
            up(x, y)
            {
                if (!drag || st !== 'ready')
                {
                    drag = null;

                    return;
                }

                const dx   = x - drag.x;
                const dy   = y - drag.y;
                const from = drag;
                drag = null;
                values.target.visible = false;
                aimAt = null;
                aimArc({ vector: null, second: null });

                // where the drag points, carried on 2.7 times as far
                if (dy > -14)
                {
                    values.hand.position.copy(REST);
                    callout({ text: 'Drag it up', at: REST.clone().setY(REST.y + 0.25), score: 0.5 });

                    return;
                }

                const vector = onStew(from.x + dx * 2.7, from.y + dy * 2.7);

                if (!vector)
                {
                    return;
                }

                fly = { a: values.hand.position.clone(), b: vector, t: 0 };
                st = 'fly';
            },
            leave()
            {
                land();

                if (got.length >= hands.length)
                {
                    finish();
                }
            },
        };

        return this_;

        function cutPieces(): Hand[]
        {
            return ROW.map((_, item) =>
            {
                const all   = PIECES.flatMap((point, index) => (point.item === item ? [index] : []));
                const first = LINES.findIndex((left2, j) => PIECES[left2.i].item === item && cut[j] > 0);
                const ids   = first < 0 ? all : all.filter(factor => factor <= LINES[first].i);
                const whole = ids.reduce((total2, id) => total2 + PIECES[id].len, 0);
                let x       = -whole / 2;
                const offs  = ids.map(id =>
                {
                    const vector = V(x + PIECES[id].len / 2, values.pieces[id].userData.y - 0.031, 0);
                    x += PIECES[id].len;

                    return vector;
                });

                return { parts: ids.map(id => values.pieces[id]), offs, up: true };
            });
        }

        function tip()
        {
            st = 'tip';
            rest.forEach((object, index) =>
            {
                const [x, z] = tipAt(index);
                hop({ object, to:      V(x, STEW_Y + 0.02, z), up:      0.55, options: {
                    dur:  0.5, wait: index * 0.14,
                    then: () =>
                    {
                        wave({ x, z, first2: 0.03, ring: !isHigh() });
                        splashFx({ x, z }, STEW_Y);
                        drown({ object, x, z });
                    },
                } });
            });
        }

        function next()
        {
            if (i >= hands.length)
            {
                if (rest.length)
                {
                    tip();
                }
                else
                {
                    finish();
                }

                return;
            }

            const hand2 = hands[i];
            hand2.parts.forEach((object, index) =>
            {
                object.rotation.set(0, 0, 0);
                hop({ object, to: REST.clone().add(hand2.offs[index]), up: 0.22 });
            });
            st = 'hop';
        }

        function grab()
        {
            const hand2 = hands[i];
            values.hand.position.copy(REST);
            values.hand.rotation.set(0, 0, 0);
            hand2.parts.forEach((object, index) =>
            {
                values.hand.add(object);
                object.position.copy(hand2.offs[index]);
            });
            st = 'ready';
        }

        function land()
        {
            if (!fly)
            {
                return;
            }

            const hand2    = hands[i];
            const distance = Math.hypot(fly.b.x - POT.x, fly.b.z - POT.z) / STEW_R;
            const inPot    = distance < 1;

            const chooseSc = () =>
            {
                if (!inPot)
                {
                    return 0;
                }

                if (distance < SC_DISTANCE_THRESHOLD)
                {
                    return 1;
                }

                return 0.6;
            };

            const sc = chooseSc();
            got.push(sc);

            const chooseText2 = (): string =>
            {
                if (sc === 1)
                {
                    return 'Bullseye!';
                }

                if (sc)
                {
                    return 'In!';
                }

                return 'Splash!';
            };

            callout({ text: chooseText2(), at: fly.b.clone().setY(STEW_Y + 0.25), score: sc, big: sc === 1 });

            if (inPot)
            {
            // (on High the splash draws its own ring: fx.ts)
                splashFx({ x: fly.b.x, z: fly.b.z }, STEW_Y);
                wave({ x: fly.b.x, z: fly.b.z, first2: 0.045, ring: !isHigh() });
                // (a joined run lands a little apart)
                hand2.parts.forEach((object, index) => drown({ object, x: fly!.b.x + hand2.offs[index].x * 0.7 + rnd(-0.05, 0.05), z: fly!.b.z + rnd(-0.08, 0.08), up: hand2.up }));
            }
            else
            {
                hand2.parts.forEach(object =>
                {
                    values.g.add(object);
                    object.visible = false;
                });
            }

            fly = null;
            st = 'wait';
            wait = 0.3;
        }
    }
}

const SEAS = ['Salt', 'Soy', 'Miso'];

export function meter(season2: Season | null)
{
    ui.meter.hidden = !season2;

    if (!season2)
    {
        return;
    }

    ui.meter.style.setProperty('--c', String(season2.c));
    ui.meter.style.setProperty('--lv', String(season2.level));
    ui.meter.dataset.k = season2.name;
    ui.meter.querySelector('b')!.textContent = season2.name;
    ui.meter.querySelectorAll('i.dot').forEach((element, j) =>
    {
        (element as HTMLElement).dataset.on = String(SEAS[j] === season2.name);
    });
}
