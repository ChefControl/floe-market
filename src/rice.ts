// Draws the rice terraces, the farmer and the rice porter. What they do is decided in src/ecs/farm.ts and porter.ts.
import { BoxGeometry, Group, Mesh } from 'three';
import { animPerson, Person } from './characters';
import { hireFarmer as hireOne, isRipe, middleOfPatch, plantPatch as patch, plantTerrace as terrace, type Cell, type Farmer } from './ecs/farm';
import { hirePorter, riceWith, type Porter } from './ecs/porter';
import { carrySlot, Holder, holderOf } from './holder';
import { newRice } from './items';
import { FIELD_STACK } from './ecs/marketPlan';
import { groundY } from './layout';
import { isHigh, onQuality } from './graphics';
import { detail, quietly } from './kit';
import { pallet as palletHigh, riceClump } from './propsFarm';
import { bake, G, mat, mesh, scene, type Part } from './render';
import { swish } from './sfx';
import { simulation } from './simulation';
import { rand, V, type XZ } from './util';

const RICE_STALKSCOUNT = 6;

const { farm } = simulation;

export const PATCH_AT = middleOfPatch();

const STACK = { ...FIELD_STACK, y: 0.06 };

export const fieldStack = new Holder(i =>
{
    const j = i % 4;

    return V(STACK.x + ((j % 2) - 0.5) * 0.34, STACK.y + 0.06 + Math.floor(i / 4) * 0.085, STACK.z + (Math.floor(j / 2) - 0.5) * 0.28);
}, simulation.stores.fieldStack);
// The pallet under the stack, hidden until there's a farmer: a plain board on Low, slats on bearers on High.
const pallet = quietly(() => new Group());

{
    const low  = mesh({ geo: new BoxGeometry(0.8, 0.06, 0.7), material: 0x8A5A3B, x: STACK.x, y: STACK.y + 0.03, z: STACK.z, cast: true });
    const high = quietly(() => palletHigh(0.8, 0.7).mesh());
    high.position.set(STACK.x, STACK.y, STACK.z);
    pallet.add(low, high);
    detail(low, high);
}

pallet.visible = false;
scene.add(pallet);

// One clump of rice: six stalks and their seed heads, each baked into a single geometry all clumps share.
const STALKS: Part[] = [];
const HEADS: Part[]  = [];

for (let i = 0; i < RICE_STALKSCOUNT; i++)
{
    const angle  = i / 6 * Math.PI * 2;
    const radius = 0.17;
    STALKS.push({ geo: G.cone, at: [Math.cos(angle) * radius, 0.32, Math.sin(angle) * radius], rot: [-Math.sin(angle) * 0.15, 0, Math.cos(angle) * 0.15], scale: [0.05, 0.64, 0.05] });
    HEADS.push({ geo: G.sphere, at: [Math.cos(angle) * radius * 1.3, 0.62, Math.sin(angle) * radius * 1.3], scale: [0.05, 0.09, 0.05] });
}

const stalksGeo = bake(STALKS);
const headsGeo  = bake(HEADS);
// On High, every clump draws a finer shape instead (propsFarm.ts), with the same materials.
const HIGH = quietly(riceClump);

function shape({ stalks, heads }: CellView)
{
    const enabled = isHigh();
    stalks.geometry = enabled ? HIGH.stalks : stalksGeo;
    heads.geometry = enabled ? HIGH.heads : headsGeo;
}

interface CellView {
    cell:   Cell;
    g:      Group;
    stalks: Mesh;
    heads:  Mesh;
}

const views = new Map<Cell, CellView>();

export const viewOf = (cell: Cell) => views.get(cell)!;

onQuality(() => views.forEach(shape));
const green = mat(0x5E9B3E);
const gold  = mat(0xE0B84A);
const grain = mat(0xF2C14E);

function drawGrowth({ cell, g: group, stalks, heads }: CellView)
{
    const ripe = isRipe(cell);
    group.scale.y = 0.25 + 0.75 * Math.min(1, cell.grow);
    stalks.material = ripe ? gold : green;
    heads.visible = ripe;
}

function addClump(cell: Cell)
{
    const group = new Group();
    group.position.set(cell.x, cell.y, cell.z);
    group.rotation.y = rand(0, 6);
    const stalks = mesh({ geo: stalksGeo, material: green, x: 0, y: 0, z: 0, cast: true });
    const heads  = mesh({ geo: headsGeo, material: grain });
    group.add(stalks, heads);
    scene.add(group);
    const view = { cell, g: group, stalks, heads };
    views.set(cell, view);
    shape(view);
    drawGrowth(view);

    return group;
}

export const plantPatch   = () => patch(farm).map(addClump);
export const plantTerrace = (i: number) => terrace(farm, i).map(addClump);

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

export function hireFarmer()
{
    const worker = hireOne(farm);
    const person = new Person(0x7A9E3B, 'farmer');
    scene.add(person);
    stand(person, worker);
    pallet.visible = true; // the farmer stacks what they harvest on it
    farmer = { g: person, worker };

    return person;
}

export function hireRicePorter()
{
    const worker = hirePorter(farm);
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
