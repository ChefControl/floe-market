import type { Mesh, Object3D } from 'three';
import { newDockOn } from './flags';

export interface Spot {
    x:      number;
    y:      number;
    z:      number;
    turn?:  number;
    tall?:  number;
    tied?:  boolean;
    along?: 'x' | 'z';
}

// Something the game drew in code, and where its new model goes instead.
export interface OldLook {
    parent:  Object3D;
    old:     Object3D[];
    spots?:  Spot[];
    size?:   { width: number; distance: number; top: number };
    colour?: number;
    screen?: Mesh;
}

type Taker = (look: OldLook) => void;

const waiting = new Map<string, OldLook[]>();
const takers  = new Map<string, Taker>();
let kept      = false;

export function oldLook(name: string, look: OldLook)
{
    if (kept || !newDockOn())
    {
        return;
    }

    const taker = takers.get(name);

    if (taker)
    {
        taker(look);

        return;
    }

    const list = waiting.get(name) ?? [];
    list.push(look);
    waiting.set(name, list);
}

// For when the new models can't be had: everything stays as it was drawn.
export function keepOldLooks()
{
    kept = true;
    waiting.clear();
}

// `taker` gets every old look of this name: those already drawn, and those still to come.
export function replaceLooks(name: string, taker: Taker)
{
    const dressed: Taker = look =>
    {
        for (const object of look.old)
        {
            object.removeFromParent();
        }

        taker(look);
    };

    takers.set(name, dressed);

    for (const look of waiting.get(name) ?? [])
    {
        dressed(look);
    }

    waiting.delete(name);
}
