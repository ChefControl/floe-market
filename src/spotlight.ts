import { Box3, type Object3D, type Vector3 } from 'three';
import { level } from './layout';
import { player } from './player';
import { view } from './stageView';
import { V } from './util';

const EASE_FACTOR_THRESHOLD = .5;

export const SPOT = { over: 0.6, hold: 1.6, back: 0.7 };

export const SPOT_WAIT = 2.0;

const STRAY = 30;

const TOGETHER = 4.5;

export const SPOT_CLOSE = 0.6;
const ease              = (factor: number) => factor < EASE_FACTOR_THRESHOLD ? 2 * factor * factor : 1 - Math.pow(-2 * factor + 2, 2) / 2;

interface Cue { at: number; run: () => void }

interface Lit { o: Object3D; up: Vector3 }

interface Hold { hold: number; leave: (() => boolean) | null }
interface Shot extends Hold { t: number; on: Lit[]; close: number; was: Vector3; cue: Cue | null; snap: boolean; down: boolean }
let shot: Shot | null = null;

interface Due extends Hold { on: Object3D[][]; t: number; wait: number; close: number; cue: Cue | null; when: (() => boolean) | null; down: boolean }
let due: Due | null = null;
const mid           = V(0, 0, 0);
const tmp           = V(0, 0, 0);
const box           = new Box3();

function lit(object: Object3D): Lit
{

    const factor  = object.scale.x;
    const popping = factor < 1 && object.scale.y === factor && object.scale.z === factor;

    if (popping)
    {
        object.scale.setScalar(1);
        object.updateMatrixWorld(true);
    }

    const foot  = object.getWorldPosition(V(0, 0, 0));
    const empty = box.setFromObject(object).isEmpty();
    const up    = empty ? V(0, 0, 0) : box.getCenter(V(0, 0, 0)).sub(foot);

    if (popping)
    {
        object.scale.setScalar(factor);
        object.updateMatrixWorld(true);
    }

    return { o: object, up };
}

export function spotlight(on: Object3D[], { close = SPOT_CLOSE, cue, when, wait = SPOT_WAIT, hold = SPOT.hold, leave }: {
    close?: number; cue?: Cue; when?: () => boolean; wait?: number; hold?: number; leave?: () => boolean;
} = {})
{
    if (!on.length || reducedMotion())
    {
        return false;
    }

    // (one bought before it that had a cue of its own: that's done at once, as its close-up's now this one's)
    due?.cue?.run();
    due = {
        on:    [...(due && due.down === level.down ? due.on : []), on], t:     0, wait, close, cue:   cue ?? null, when:  when ?? null, down:  level.down,
        hold, leave: leave ?? null,
    };

    if (wait <= 0)
    {
        start(due);
    }

    return true;
}

function together(runs: Object3D[][])
{
    const all = [...new Set(runs.flat())];
    const at  = all.map(object => box.setFromObject(object).isEmpty() ? object.getWorldPosition(V(0, 0, 0)) : box.getCenter(V(0, 0, 0)));
    const far = at.some(vector => at.some(second => Math.hypot(vector.x - second.x, vector.z - second.z) > TOGETHER));

    return far ? runs[runs.length - 1] : all;
}

function start(due2: Due)
{
    due = null;

    if (due2.down !== level.down || (due2.when && !due2.when()))
    {
        due2.cue?.run();

        return;
    }

    const on = together(due2.on);
    // (nowhere near the player: not what was built, whatever it is, so no close-up)
    const lits = on.map(lit);
    mid.set(0, 0, 0);

    for (const { o, up } of lits)
    {
        mid.add(o.getWorldPosition(tmp)).add(up);
    }

    mid.divideScalar(lits.length);

    if (mid.distanceTo(player.g.position) > STRAY)
    {
        due2.cue?.run();

        return;
    }

    // a second upgrade while one's still showing: the camera stays in close and goes straight on over to the new one
    shot?.cue?.run();
    const { hold, leave } = due2;
    shot = shot
        ? { t: Math.min(shot.t, SPOT.over), on: lits, close: due2.close, was: shot.was, cue: due2.cue, snap: false, down: level.down, hold, leave }
        : { t: 0, on: lits, close: due2.close, was: view.focus.clone(), cue: due2.cue, snap: true, down: level.down, hold, leave };
}

export const spotBusy = () => !!shot || !!due;

export const spotOn = () => !!shot;

export function updSpotlight(dt: number)
{
    if (due && (due.t += dt) >= due.wait)
    {
        start(due);
    }

    const shot2 = shot;

    if (!shot2)
    {
        return;
    }

    if (shot2.down !== level.down)
    {
        shot2.cue?.run();
        view.k = 0;
        view.close = 1;
        view.focus.copy(shot2.was);
        shot = null;

        return;
    }

    shot2.t += dt;
    const { over, back } = SPOT;

    // sent back early: it eases back out from as far in as it's got (the ease is the same both ways round)
    advanceShot2(shot2);

    function advanceShot2(shot2: Shot)
    {
        if (shot2.leave && shot2.t < over + shot2.hold && shot2.leave())
        {
            shot2.t = over + back * (1 - Math.min(1, shot2.t / over));
            shot2.hold = 0;
            shot2.leave = null;
        }
    }

    const cameraShot = shot2;
    addShot2();

    function addShot2()
    {
        if (cameraShot.cue && cameraShot.t >= cameraShot.cue.at)
        {
            cameraShot.cue.run();
            cameraShot.cue = null;
        }

        mid.set(0, 0, 0);

        for (const { o, up } of cameraShot.on)
        {
            mid.add(o.getWorldPosition(tmp)).add(up);
        }

        mid.divideScalar(cameraShot.on.length);

        if (cameraShot.snap)
        {
            view.focus.copy(mid);
            cameraShot.snap = false;
        }
        else
        {
            view.focus.lerp(mid, Math.min(1, dt * 6));
        }

        const { hold } = cameraShot;
        const factor   = cameraShot.t < over + hold ? ease(Math.min(1, cameraShot.t / over)) : 1 - ease(Math.min(1, (cameraShot.t - over - hold) / back));
        view.k = factor;
        view.close = 1 - (1 - cameraShot.close) * factor;

        if (cameraShot.t >= over + hold + back)
        {
            view.k = 0;
            view.close = 1;
            view.focus.copy(cameraShot.was);
            shot = null;
        }
    }
}

function reducedMotion()
{
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
