// Draws the rice terraces, the farmer and the rice porter. What they do is decided in src/ecs/farm.ts and porter.ts.
import { Group, Mesh } from 'three';
import { animPerson, Person } from './characters';
import { isRipe, middleOfPatch, type Cell, type Farmer } from './ecs/farm';
import { riceWith, type Porter } from './ecs/porter';
import { carrySlot, Holder, holderOf } from './holder';
import { newRice } from './items';
import { FIELD_STACK } from './ecs/marketPlan';
import { groundY } from './layout';
import { isHigh, onQuality } from './graphics';
import { standing } from './models/places';
import { pooled } from './pooled';
import { scene } from './render';
import { clump } from './rice/clump';
import { swish } from './sfx';
import { simulation } from './simulation';
import { rand, V, type XZ } from './util';

const { farm } = simulation;

export const PATCH_AT = middleOfPatch();

const STACK = { ...FIELD_STACK, y: 0.06 };

export const fieldStack = new Holder(i =>
{
    const j = i % 4;

    return V(STACK.x + ((j % 2) - 0.5) * 0.34, STACK.y + 0.06 + Math.floor(i / 4) * 0.085, STACK.z + (Math.floor(j / 2) - 0.5) * 0.28);
}, simulation.stores.fieldStack);
// The pallet under the stack, hidden until there's a farmer.
const pallet = standing('ricePallet', [STACK]);
pallet.visible = false;
scene.add(pallet);

interface CellView {
    cell:   Cell;
    g:      Group;
    stalks: Mesh;
    heads:  Mesh;
}

const views = new Map<Cell, CellView>();

export const viewOf = (cell: Cell) => views.get(cell)!;

onQuality(() => views.forEach(shape));

function shape({ stalks }: CellView)
{
    stalks.geometry = isHigh() ? clump.stalks : clump.low;
}

function drawGrowth({ cell, g: group, stalks, heads }: CellView)
{
    const ripe = isRipe(cell);
    group.scale.y = 0.25 + 0.75 * Math.min(1, cell.grow);
    stalks.material = ripe ? clump.ripe : clump.growing;
    heads.visible = ripe;
}

function addClump(cell: Cell)
{
    const group = new Group();
    group.position.set(cell.x, cell.y, cell.z);
    group.rotation.y = rand(0, 6);
    const stalks = new Mesh(clump.stalks, clump.growing);
    const heads  = new Mesh(clump.heads, clump.grain);
    stalks.castShadow = stalks.receiveShadow = heads.receiveShadow = true;
    group.add(stalks, heads);
    pooled(group);
    scene.add(group);
    const view = { cell, g: group, stalks, heads };
    views.set(cell, view);
    shape(view);
    drawGrowth(view);

    return group;
}

// The rice that has just been planted.
export const showNewRice = () => farm.cells.slice(views.size).map(addClump);

farm.watch.harvested = (cell, rice, into) =>
{
    drawGrowth(viewOf(cell));
    swish(cell);
    const bag = newRice();
    bag.position.set(cell.x, cell.y + 0.4, cell.z);
    holderOf(into).show(rice, bag);
};

// ---------- the farmer and the porter ----------
let farmer: { g: Person; worker: Farmer } | null               = null;
let porter: { g: Person; worker: Porter; back: Holder } | null = null;

export const riceFarmer     = () => farmer;
export const ricePorter     = () => porter;
export const riceWithPorter = () => riceWith(farm);

export function showFarmer()
{
    const worker = farm.farmer!;
    const person = new Person(0x7A9E3B, 'farmer');
    scene.add(person);
    stand(person, worker);
    pallet.visible = true; // the farmer stacks what they harvest on it
    farmer = { g: person, worker };

    return person;
}

export function showPorter()
{
    const worker = farm.porter!;
    const person = new Person(0x4E7FBF);
    scene.add(person);
    stand(person, worker);
    porter = { g: person, worker, back: new Holder(i => carrySlot(person, worker.h, i), worker.back) };

    return person;
}

function stand(person: Person, { x, z }: XZ)
{
    person.position.x = x;
    person.position.z = z;
    person.position.y = groundY({ point: person.position });
}

export function drawFarm(dt: number)
{
    views.forEach(drawGrowth);

    if (farmer)
    {
        const { g: person, worker } = farmer;
        stand(person, worker);
        person.rotation.y = worker.h;
        animPerson({ person, moving: worker.moving, dt, carrying: false });

        if (worker.state === 'cut')
        {
            person.arms[1].rotation.x = -0.6 - Math.abs(Math.sin(worker.t * 16)) * 0.9;
        }
    }

    if (porter)
    {
        const { g: person, worker, back } = porter;
        stand(person, worker);
        person.rotation.y = worker.h;
        animPerson({ person, moving: worker.moving, dt, carrying: back.totalCount > 0 });
        back.layout(worker.h);
    }
}
