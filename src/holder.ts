// Draws stacks of goods (fish, rice, boxes, bills), and whatever flies in an arc.
import type { Mesh, Object3D, Vector3 } from 'three';
import { addGoods, Cargo, clearLanded, Flight, flyingGoods, In, landedIn, lastIn, removeGoods, roomIn, stockOf, tossIn, total, totalOf, type CargoData, type Kind } from './ecs/goods';
import { cargoOf, labelCargo } from './cargo';
import { scene } from './render';
import { simulation } from './simulation';
import { fwd, V } from './util';
import type { Entity } from './vendor/koota/index';

const ENTRY_FACTOR_THRESHOLD = .5;

interface Arc {
    m:     Object3D;
    from:  Vector3;
    toFn:  () => Vector3;
    t:     number;
    dur:   number;
    arc:   number;
    done?: () => void;
}
const arcs: Arc[] = [];

export function fly({ object, toFn, dur, arc, done }: { object: Object3D; toFn: () => Vector3; dur: number; arc: number; done?: () => void })
{
    arcs.push({ m: object, from: object.position.clone(), toFn, t: 0, dur, arc, done });
}

export function updArcs(dt: number)
{
    // Forward, so arcs that end on the same frame end in the order they were launched.
    for (let i = 0; i < arcs.length; i++)
    {
        const flight = arcs[i];
        flight.t += dt;
        const factor = Math.min(1, flight.t / flight.dur);
        drawArc({ object: flight.m, from: flight.from, to: flight.toFn(), factor, height: flight.arc });

        if (factor >= 1)
        {
            arcs.splice(i--, 1);

            if (flight.done)
            {
                flight.done();
            }
        }
    }
}

function drawArc({ object, from, to, factor, height }: { object: Object3D; from: Vector3; to: Vector3; factor: number; height: number })
{
    const entry = factor < ENTRY_FACTOR_THRESHOLD ? 2 * factor * factor : 1 - Math.pow(-2 * factor + 2, 2) / 2;
    object.position.lerpVectors(from, to, entry);
    object.position.y += height * 4 * factor * (1 - factor);
}

export type Slot = (i: number) => Vector3;

// The goods' models. One goes when its goods go, unless it was taken first: then it's the taker's.
const models = new Map<Entity, Mesh>();
const tosses = new Map<Entity, { from: Vector3; cb?: (mesh: Mesh) => void }>();
const views  = new Map<Entity, Holder>();

simulation.world.onRemove(Cargo, goods =>
{
    const mesh = models.get(goods);

    if (mesh)
    {
        scene.remove(mesh);
        models.delete(goods);
    }

    tosses.delete(goods);
});

export const holderOf = (stock: Entity) => views.get(stock)!;

export const modelOf = (goods: Entity) => models.get(goods)!;

// The goods are about to go, but their model stays with whoever asks for it.
export function keepModel(goods: Entity)
{
    const mesh = modelOf(goods);
    models.delete(goods);

    return mesh;
}

function release(goods: Entity)
{
    const mesh = models.get(goods) ?? null;
    models.delete(goods);
    removeGoods(goods);

    return mesh;
}

// Where one stock's goods are drawn, and how the parts of the game that haven't moved to src/ecs reach them.
export class Holder
{
    readonly stock: Entity;
    readonly slot:  Slot;
    // Told when something lands here.
    onLand?:        (mesh: Mesh) => void;

    private landed:  Mesh[] = [];
    private flying:  Mesh[] = [];
    private changes: number = -1;

    constructor(slot: Slot, stock: Entity)
    {
        this.slot = slot;
        this.stock = stock;
        views.set(stock, this);
    }

    get cap()
    {
        return stockOf(this.stock).cap;
    }

    set cap(cap: number)
    {
        stockOf(this.stock).cap = cap;
    }

    get items(): readonly Mesh[]
    {
        this.refresh();

        return this.landed;
    }

    get inbound(): readonly Mesh[]
    {
        this.refresh();

        return this.flying;
    }

    get incoming()
    {
        return stockOf(this.stock).inbound.length;
    }

    get totalCount()
    {
        return total(this.stock);
    }

    hasRoom()
    {
        return roomIn(this.stock) > 0;
    }

    all()
    {
        return this.items.concat(this.inbound);
    }

    receive({ mesh, dur = 0.3, arc = 0.9, cb }: { mesh: Mesh; dur?: number; arc?: number; cb?: (mesh2: Mesh) => void })
    {
        const goods = tossIn({ world: simulation.world, stock: this.stock, cargo: cargoOf(mesh), toss: { duration: dur, height: arc } });
        models.set(goods, mesh);
        tosses.set(goods, { from: mesh.position.clone(), cb });

        if (!mesh.parent)
        {
            scene.add(mesh);
        }

        return goods;
    }

    // Gives goods that are already on their way here a model to fly as, from where it is now.
    show(goods: Entity, mesh: Mesh)
    {
        mesh.userData.cargo = goods.get(Cargo);
        models.set(goods, mesh);
        scene.add(mesh);
    }

    put(mesh: Mesh)
    {
        models.set(addGoods({ world: simulation.world, stock: this.stock, cargo: cargoOf(mesh) }), mesh);
        mesh.position.copy(this.slot(landedIn(this.stock) - 1));
        scene.add(mesh);
    }

    take()
    {
        const goods = lastIn(this.stock);

        return goods === null ? null : release(goods);
    }

    takeKind(kind: Kind)
    {
        const goods = lastIn(this.stock, kind);

        return goods === null ? null : release(goods);
    }

    takeThis(mesh: Mesh)
    {
        const goods = stockOf(this.stock).landed.find(each => models.get(each) === mesh);

        if (goods === undefined)
        {
            throw new Error("That isn't in this stock");
        }

        release(goods);
    }

    takeAll()
    {
        const taken = this.items.slice();
        taken.forEach(mesh => this.takeThis(mesh));

        return taken;
    }

    count(kind: Kind)
    {
        return totalOf(this.stock, kind);
    }

    layout(rotY?: number)
    {
        const { items } = this;

        for (let i = 0; i < items.length; i++)
        {
            const mesh = items[i];
            mesh.position.copy(this.slot(i));

            if (rotY !== undefined)
            {
                mesh.rotation.y = rotY;
            }
        }
    }

    clear()
    {
        clearLanded(this.stock);
    }

    // The simulation is done with this stock.
    forget()
    {
        this.refresh();
        views.delete(this.stock);
    }

    private refresh()
    {
        if (!this.stock.isAlive())
        {
            return;
        }

        const { landed, inbound, changes } = stockOf(this.stock);

        if (changes !== this.changes)
        {
            this.changes = changes;
            showModels(landed, this.landed);
            showModels(inbound, this.flying);
        }
    }
}

// Gives everything that lies somewhere without a model one, such as when a save's just been loaded.
export function showStocked(make: (cargo: CargoData) => Mesh)
{
    for (const { stock, slot } of views.values())
    {
        for (const [i, goods] of stockOf(stock).landed.entries())
        {
            if (!models.has(goods))
            {
                const cargo = goods.get(Cargo)!;
                const mesh  = labelCargo(make(cargo), cargo);
                mesh.position.copy(slot(i));
                models.set(goods, mesh);
                scene.add(mesh);
            }
        }
    }
}

function showModels(goods: readonly Entity[], into: Mesh[])
{
    into.length = 0;

    for (const each of goods)
    {
        const mesh = models.get(each);

        if (mesh)
        {
            into.push(mesh);
        }
    }
}

// Draws the goods in the air, and puts down the ones that have just landed.
export function drawGoods(landed: readonly Entity[])
{
    for (const goods of landed)
    {
        // a bill that reached the player is spent already
        if (goods.isAlive())
        {
            drawLanding(goods);
        }
    }

    for (const goods of flyingGoods(simulation.world))
    {
        drawFlight(goods);
    }
}

function drawLanding(goods: Entity)
{
    const view = views.get(goods.targetFor(In)!);
    const mesh = models.get(goods);
    const toss = tosses.get(goods);
    tosses.delete(goods);

    if (view && mesh)
    {
        mesh.position.copy(view.slot(stockOf(view.stock).landed.indexOf(goods)));
        view.onLand?.(mesh);
        toss?.cb?.(mesh);
    }
}

function drawFlight(goods: Entity)
{
    const view = views.get(goods.targetFor(In)!);
    const mesh = models.get(goods);

    if (!view || !mesh)
    {
        return;
    }

    let toss = tosses.get(goods);

    if (!toss)
    {
        toss = { from: mesh.position.clone() };
        tosses.set(goods, toss);
    }

    const { elapsed, duration, height, place } = goods.get(Flight)!;
    drawArc({ object: mesh, from: toss.from, to: view.slot(place), factor: Math.min(1, elapsed / duration), height });
}

export function carrySlot(person: Object3D, heading: number, i: number)
{
    const vector = fwd(heading);

    return V(person.position.x + vector.x * 0.42, person.position.y + 0.5 + i * 0.085, person.position.z + vector.z * 0.42);
}
