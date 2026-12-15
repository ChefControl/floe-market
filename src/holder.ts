// Stacks of items (fish, rice, boxes, bills), and the arcing flights that move items between them.
import { Mesh, Object3D, Vector3 } from 'three';
import { scene } from './render';
import { fwd, V } from './util';

const ENTRY_FACTOR_THRESHOLD = .5;

// ---------- flights ----------
interface Flight {
    m:     Object3D;
    from:  Vector3;
    toFn:  () => Vector3;
    t:     number;
    dur:   number;
    arc:   number;
    done?: () => void;
}
const flights: Flight[] = [];

export function fly({ object, toFn, dur, arc, done }: { object: Object3D; toFn: () => Vector3; dur: number; arc: number; done?: () => void })
{
    flights.push({ m: object, from: object.position.clone(), toFn, t: 0, dur, arc, done });
}

export function updFlights(dt: number)
{
    // Forward, so flights that finish on the same frame land in launch order (and in their reserved slots).
    for (let i = 0; i < flights.length; i++)
    {
        const flight = flights[i];
        flight.t += dt;
        const factor = Math.min(1, flight.t / flight.dur);
        const entry  = factor < ENTRY_FACTOR_THRESHOLD ? 2 * factor * factor : 1 - Math.pow(-2 * factor + 2, 2) / 2;
        flight.m.position.lerpVectors(flight.from, flight.toFn(), entry);
        flight.m.position.y += flight.arc * 4 * factor * (1 - factor);

        if (factor >= 1)
        {
            flights.splice(i--, 1);

            if (flight.done)
            {
                flight.done();
            }
        }
    }
}

export type Slot = (i: number) => Vector3;

export class Holder
{
    items: Mesh[] = [];

    inbound: Mesh[] = [];
    slot:    Slot;
    cap:     number;

    constructor(slot: Slot, cap: number)
    {
        this.slot = slot;
        this.cap = cap;
    }

    get incoming()
    {
        return this.inbound.length;
    }
    get totalCount()
    {
        return this.items.length + this.inbound.length;
    }
    hasRoom()
    {
        return this.totalCount < this.cap;
    }

    all()
    {
        return this.items.concat(this.inbound);
    }

    receive({ mesh, dur = 0.3, arc = 0.9, cb }: { mesh: Mesh; dur?: number; arc?: number; cb?: (mesh2: Mesh) => void })
    {
        const idx = this.totalCount;
        this.inbound.push(mesh);

        if (!mesh.parent)
        {
            scene.add(mesh);
        }

        fly({ object: mesh, toFn:   () => this.slot(idx), dur, arc, done:   () =>
        {
            this.inbound.splice(this.inbound.indexOf(mesh), 1);
            this.items.push(mesh);
            mesh.position.copy(this.slot(this.items.length - 1));

            if (cb)
            {
                cb(mesh);
            }
        } });
    }

    put(mesh: Mesh)
    {
        this.items.push(mesh);
        mesh.position.copy(this.slot(this.items.length - 1));
        scene.add(mesh);
    }

    take()
    {
        return this.items.pop() ?? null;
    }

    takeKind(kind: string)
    {
        for (let i = this.items.length - 1; i >= 0; i--)
        {
            if (this.items[i].userData.kind === kind)
            {
                return this.items.splice(i, 1)[0];
            }
        }

        return null;
    }

    count(kind: string)
    {
        return this.items.filter(mesh => mesh.userData.kind === kind).length;
    }

    layout(rotY?: number)
    {
        for (let i = 0; i < this.items.length; i++)
        {
            const mesh = this.items[i];
            mesh.position.copy(this.slot(i));

            if (rotY !== undefined)
            {
                mesh.rotation.y = rotY;
            }
        }
    }

    clear()
    {
        this.items.forEach(mesh => scene.remove(mesh));
        this.items.length = 0;
    }
}

export function carrySlot(ent: { g: Object3D; h: number }, i: number)
{
    const vector = fwd(ent.h);

    return V(ent.g.position.x + vector.x * 0.42, ent.g.position.y + 0.5 + i * 0.085, ent.g.position.z + vector.z * 0.42);
}
