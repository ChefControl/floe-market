import { MeshBasicMaterial, type Object3D, Vector3 } from 'three';
import { POT } from './ecs/cellarPlan';
import { growOpen } from './fight';
import { splashFx } from './fx';
import { isHigh } from './graphics';
import { V, type XZ } from './util';
import { viewSize } from './viewSize';
import { throwNow, type Show } from './ecs/cooking';
import { PIECES, SEASONINGS, STEW_R, TIP } from './ecs/cookingPlan';
import { piecesLeft, type Hand } from './ecs/cookingSteps';
import { simulation } from './simulation';
import { BOARD, STEW_Y, bits, clamp, end2, rnd, soupSurfaceState, stewH, wave } from './soupSurface';
import { callout, onStew, ui } from './soupStir';
import { AIM_DOTS, hop, slot } from './soupCut';
import { BOARD_TOP, HALF_A_PIECE } from './soupCut/things';
import type { Set, Step } from './soupSeason';

const { watch } = simulation.cooking;

function drown({ object, x, z, up = true, under = false }: { object: Object3D; x: number; z: number; up?: boolean; under?: boolean })
{
    const dx = x - POT.x;
    const dz = z - POT.z;
    soupSurfaceState.set!.g.add(object);
    object.visible = true;
    bits.push({ o: object, a: Math.atan2(dz, dx), r: Math.min(0.6, Math.hypot(dx, dz)), t: under ? -99 : end2.t, tip: rnd(-1, 1), up, gloop: under, sinks: Number(object.userData.sinks ?? 0) });
}

const MUSH_AT = V(BOARD.x + 0.8, BOARD.y, BOARD.z - 0.05);
const RICE_AT = V(BOARD.x + 1.05, BOARD.y, BOARD.z + 0.03);
const ARC     = 0.55;

const overBoard = (object: Object3D) => Number(object.userData.y) - BOARD_TOP;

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

interface Held { parts: Object3D[]; offs: Vector3[]; up: boolean }

export function throwStep(values: Set, { toss }: Show): Step
{
    const REST                                 = V(BOARD.x + 0.32, BOARD.y + BOARD_TOP, BOARD.z + 0.04);
    let time                                   = 0;
    let drag: { x: number; y: number } | null  = null;
    let fly: { a: Vector3; b: Vector3 } | null = null;
    // Where it'll land, while it's aimed (anywhere on the stew's level, in the pot or not).
    let aimAt: Vector3 | null = null;

    watch.offered = hand =>
    {
        const { parts, offs } = held(hand);
        parts.forEach((object, index) =>
        {
            object.rotation.set(0, 0, 0);
            hop({ object, to: REST.clone().add(offs[index]), up: 0.22 });
        });
    };

    watch.grabbed = hand =>
    {
        const { parts, offs } = held(hand);
        values.hand.position.copy(REST);
        values.hand.rotation.set(0, 0, 0);
        parts.forEach((object, index) =>
        {
            values.hand.add(object);
            object.position.copy(offs[index]);
        });
    };

    watch.landed = (hand, at, score) => splash(held(hand), at, score);
    watch.tipped = tipRest;

    return {
        kanji: '投', cap: 'Drag up to aim, let go', shot: 'throw',
        start()
        {
            values.target.visible = false;
            aimArc({ vector: null, second: null });
            layOut(toss.i);
        },
        settle()
        {
            layOut(Infinity);
        },
        draw(dt)
        {
            time += dt;

            if (toss.doing === 'fly' && fly)
            {
                arcAt({ vector: fly.a, second: fly.b, factor: toss.t, out: values.hand.position });
                values.hand.rotation.x += dt * 9;
                values.hand.rotation.z += dt * 5;
            }
            else if (toss.doing === 'ready' && !drag)
            {
                values.hand.position.y = REST.y + Math.abs(Math.sin(time * 5)) * 0.03;
            }

            // while it's aimed, the dotted arc it'll fly along, from where it's held to where it'll land
            aimArc({ vector: drag && aimAt ? values.hand.position : null, second: drag ? aimAt : null, time, inPot: !!aimAt && overPot(aimAt) });
        },
        down(x, y)
        {
            if (toss.doing === 'ready')
            {
                drag = { x, y };
            }
        },
        move(x, y)
        {
            if (!drag || toss.doing !== 'ready')
            {
                return;
            }

            // (it follows the finger a little, up off the board, and its shadow shows where it'd land)
            const dy = clamp((drag.y - y) / viewSize.h, 0, 0.2);
            values.hand.position.set(REST.x + clamp((x - drag.x) / viewSize.w, -0.15, 0.15) * 0.8, REST.y + dy * 0.6, REST.z - dy * 0.4);
            aimAt = y < drag.y - DRAGGED ? landing(drag, x, y) : null;
            values.target.visible = !!aimAt && overPot(aimAt);

            if (aimAt)
            {
                values.target.position.set(aimAt.x, STEW_Y + stewH(aimAt.x, aimAt.z) + 0.012, aimAt.z);
            }
        },
        up(x, y)
        {
            const from = toss.doing === 'ready' ? drag : null;
            drag = null;

            if (from)
            {
                letGo(from, x, y);
            }
        },
    };

    function letGo(from: { x: number; y: number }, x: number, y: number)
    {
        values.target.visible = false;
        aimAt = null;
        aimArc({ vector: null, second: null });

        if (y - from.y > -DRAGGED)
        {
            values.hand.position.copy(REST);
            callout({ text: 'Drag it up', at: REST.clone().setY(REST.y + 0.25), score: 0.5 });

            return;
        }

        const target = landing(from, x, y);

        if (target)
        {
            fly = { a: values.hand.position.clone(), b: target };
            throwNow(simulation.cooking, target);
        }
    }

    // The set as it is with so many thrown: those are in the pot, under the top.
    function layOut(count: number)
    {
        values.row.visible = values.knife.visible = false;
        values.mush.visible = growOpen();
        values.rice.visible = true;
        values.g.add(values.mush);
        values.mush.position.copy(MUSH_AT).y += Number(values.mush.userData.y);
        values.g.add(values.rice);
        values.rice.position.copy(RICE_AT).y += Number(values.rice.userData.y);
        values.pieces.forEach((object, index) =>
        {
            values.g.add(object);
            object.visible = true;
            object.position.copy(slot(index));
            object.rotation.set(0, index * 1.3, 0);
        });

        for (const [i, hand] of toss.hands.slice(0, count).entries())
        {
            sinkThrown(held(hand), toss.got[i]);
        }

        // (every throw made: what was left in the basket went in after them)
        if (count >= toss.hands.length)
        {
            for (const [index, piece] of piecesLeft(toss).entries())
            {
                drown({ object: values.pieces[piece], ...tipAt(index), up: true, under: true });
            }
        }
    }

    function sinkThrown({ parts, up }: Held, score: number)
    {
        if (!(score > 0))
        {
            parts.forEach(object =>
            {
                object.visible = false;
            });

            return;
        }

        const angle  = rnd(0, 6);
        const radius = rnd(0, 0.4);
        parts.forEach(object => drown({ object, x: POT.x + Math.cos(angle) * radius + rnd(-0.1, 0.1), z: POT.z + Math.sin(angle) * radius + rnd(-0.1, 0.1), up, under: true }));
    }

    function held({ pieces, what }: Hand): Held
    {
        if (what !== 'pieces')
        {
            return { parts: [values[what]], offs: [V(0, overBoard(values[what]), 0)], up: what === 'mush' };
        }

        const whole = pieces.reduce((total2, id) => total2 + PIECES[id].len, 0);
        let x       = -whole / 2;
        const offs  = pieces.map(id =>
        {
            const vector = V(x + PIECES[id].len / 2, overBoard(values.pieces[id]), 0);
            x += PIECES[id].len;

            return vector;
        });

        return { parts: pieces.map(id => values.pieces[id]), offs, up: true };
    }

    function tipRest()
    {
        for (const [index, piece] of piecesLeft(toss).entries())
        {
            const object   = values.pieces[piece];
            const { x, z } = tipAt(index);
            hop({ object, to:      V(x, STEW_Y + 0.02 - HALF_A_PIECE, z), up:      0.55, options: {
                dur:  TIP.seconds, wait: index * TIP.apart,
                then: () =>
                {
                    wave({ x, z, first2: 0.03, ring: !isHigh() });
                    splashFx({ x, z }, STEW_Y);
                    drown({ object, x, z });
                },
            } });
        }
    }

    function splash({ parts, offs, up }: Held, { x, z }: XZ, score: number)
    {
        callout({ text: THROWN.find(({ least }) => score >= least)!.text, at: V(x, STEW_Y + 0.25, z), score, big: score === 1 });
        fly = null;

        if (!score)
        {
            parts.forEach(object =>
            {
                values.g.add(object);
                object.visible = false;
            });

            return;
        }

        // (on High the splash draws its own ring: fx.ts)
        splashFx({ x, z }, STEW_Y);
        wave({ x, z, first2: 0.045, ring: !isHigh() });
        // (a joined run lands a little apart)
        parts.forEach((object, index) => drown({ object, x: x + offs[index].x * 0.7 + rnd(-0.05, 0.05), z: z + rnd(-0.08, 0.08), up }));
    }
}

const THROWN = [{ least: 1, text: 'Bullseye!' }, { least: 0.1, text: 'In!' }, { least: 0, text: 'Splash!' }];

// How far up it has to be dragged to count as a throw, and how many times as far as the drag it goes.
const DRAGGED = 14;
const REACH   = 2.7;

const landing = (from: { x: number; y: number }, x: number, y: number) => onStew(from.x + (x - from.x) * REACH, from.y + (y - from.y) * REACH);
const overPot = ({ x, z }: XZ) => Math.hypot(x - POT.x, z - POT.z) < STEW_R;

function tipAt(i: number): XZ
{
    const angle  = i * 2.1 + 0.4;
    const radius = 0.22 + (i % 3) * 0.13;

    return { x: POT.x + Math.cos(angle) * radius, z: POT.z + Math.sin(angle) * radius };
}

// How much of one seasoning is in, and the line to stop at. No seasoning hides it.
export function meter(pour: { name: string; line: number; level: number } | null)
{
    ui.meter.hidden = !pour;

    if (!pour)
    {
        return;
    }

    ui.meter.style.setProperty('--c', String(pour.line));
    ui.meter.style.setProperty('--lv', String(pour.level));
    ui.meter.dataset.k = pour.name;
    ui.meter.querySelector('b')!.textContent = pour.name;
    ui.meter.querySelectorAll('i.dot').forEach((element, j) =>
    {
        (element as HTMLElement).dataset.on = String(SEASONINGS[j] === pour.name);
    });
}
