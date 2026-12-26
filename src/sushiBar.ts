import { platePrice as priceFor, sushiBoost as boostFor } from './ecs/kitchen';
import { Group, Matrix4, Quaternion, Vector3 as V3 } from 'three';
import { decal, drawPad } from './decals';
import { BAR, BAR_H, barPoint, DESK, GARDEN_Y, KITCHEN, PASS, PERIM, SP, STEP } from './ecs/restaurantPlan';
import { DROP_REACH, FISH_DROP as FISH_AT, RICE_DROP as RICE_AT} from './ecs/marketPlan';
import { isHigh } from './graphics';
import { Holder } from './holder';
import { steamer } from './fx';
import { stage } from './layout';
import { scene } from './render';
import { clink } from './sfx';
import { simulation } from './simulation';
import { barCounter, beltSlats, beltStool, kitchenLine, steamVents, tillDesk, WORKTOP } from './sushiBar/furniture';
import { FY, V } from './util';

export { DESK, KITCHEN };

const { restaurant } = simulation;

const PLATE_LAYER = 0.11;
const ON_SLATS    = 0.02;

export const FISH_DROP = V(FISH_AT.x, FY, FISH_AT.z);
export const RICE_DROP = V(RICE_AT.x, FY, RICE_AT.z);
export const REGISTER  = V(simulation.tills.register.at.x, 0, simulation.tills.register.at.z);

export const fishTray = new Holder(i =>
{
    const j = i % 12;

    return V(FISH_DROP.x + ((j % 4) - 1.5) * 0.42, FY + WORKTOP + Math.floor(i / 12) * 0.085, KITCHEN.z + (Math.floor(j / 4) - 1) * 0.28);
}, simulation.stores.fishTray);

export const ricePot = new Holder(i =>
{
    const j = i % 8;

    return V(RICE_DROP.x + ((j % 4) - 1.5) * 0.34, FY + WORKTOP + Math.floor(i / 8) * 0.085, KITCHEN.z + (Math.floor(j / 4) - 0.5) * 0.3);
}, simulation.stores.ricePot);
export const servingPass = new Holder(i => V(PASS.x + ((i % 5) - 2) * 0.34, GARDEN_Y + PASS.h + Math.floor(i / 5) * PLATE_LAYER, PASS.z), restaurant.pass);
servingPass.onLand = plate => clink(plate.position);

export const register = new Holder(i =>
{
    const j = i % 6;

    return V(REGISTER.x + ((j % 2) - 0.5) * 0.44, FY + 0.03 + Math.floor(i / 6) * 0.065, REGISTER.z + (Math.floor(j / 2) - 1) * 0.28);
}, simulation.tills.register.cash);

export const pads = [
    decal(DROP_REACH * 2, (context, width, height) => drawPad({ context, width, height, icon: '🐟' })), decal(DROP_REACH * 2, (context, width, height) => drawPad({ context, width, height, icon: '🍚' })),
];
pads.forEach((decal2, i) =>
{
    const at = i ? RICE_DROP : FISH_DROP;
    decal2.mesh.position.set(at.x, FY + 0.01, at.z);
    decal2.mesh.visible = false;
});
export const sushiBoost = () => boostFor(restaurant);
export const platePrice = () => priceFor(restaurant);

function slotPos(j: number)
{
    const { x, z } = barPoint((j + restaurant.belt.offset + restaurant.belt.t / STEP) * SP);

    return V(x, FY + BAR_H + ON_SLATS, z);
}

// Each place on the belt, with its plate.
export const beltSlots = restaurant.belt.slots.map((slot, j) =>
{
    const holder = new Holder(() => slotPos(j), slot);
    holder.onLand = plate => clink(plate.position);

    return holder;
});

// ---------- furniture ----------
function group(x: number, z: number)
{
    const group2 = new Group();
    group2.position.set(x, 0, z);
    group2.visible = false;
    scene.add(group2);

    return group2;
}

function beltAt(scale2: number, out: { x: number; z: number; ry: number })
{
    const { L, R } = BAR;
    scale2 = ((scale2 % PERIM) + PERIM) % PERIM;
    let angle: number;
    let cx = L;

    if (scale2 < 2 * L)
    {
        out.x = -L + scale2;
        out.z = -R;
        out.ry = 0;

        return;
    }

    scale2 -= 2 * L;

    return finishOut();

    function finishOut()
    {
        if (scale2 < Math.PI * R)
        {
            angle = -Math.PI / 2 + scale2 / R;
        }
        else
        {
            scale2 -= Math.PI * R;

            if (scale2 < 2 * L)
            {
                out.x = L - scale2;
                out.z = R;
                out.ry = Math.PI;

                return;
            }

            angle = Math.PI / 2 + (scale2 - 2 * L) / R;
            cx = -L;
        }

        out.x = cx + R * Math.cos(angle);
        out.z = R * Math.sin(angle);
        // running clockwise seen from above: along (-sin a, cos a)
        out.ry = -Math.atan2(Math.cos(angle), -Math.sin(angle));
    }
}

const SLATS = Math.round(PERIM / 0.2);
const slats = beltSlats(SLATS);

export const bar = group(BAR.x, BAR.z);
bar.add(barCounter(), slats);

const slat  = { x: 0, z: 0, ry: 0 };
const slatM = new Matrix4();
const slatQ = new Quaternion();
const slatP = new V3();
const ONE   = new V3(1, 1, 1);
const UP    = new V3(0, 1, 0);

// The belt with its plates. Its slats move on with them (High only: Low shows the belt painted on the counter).
export function drawBelt()
{
    for (const slot of beltSlots)
    {
        slot.layout();
    }

    if (!isHigh())
    {
        return;
    }

    slats.count = SLATS;
    const run = (restaurant.belt.offset + restaurant.belt.t / STEP) * SP;
    const gap = PERIM / SLATS;

    for (let index = 0; index < SLATS; index++)
    {
        beltAt(run + index * gap, slat);
        slatM.compose(slatP.set(slat.x, 0, slat.z), slatQ.setFromAxisAngle(UP, slat.ry), ONE);
        slats.setMatrixAt(index, slatM);
    }

    slats.instanceMatrix.needsUpdate = true;
}

export const kitchen = group(KITCHEN.x, KITCHEN.z);
kitchen.add(kitchenLine());

for (const { x, y, z } of steamVents())
{
    steamer(V(x, y, z), () => stage.n === 2);
}

export const desk = group(DESK.x, DESK.z);
desk.add(tillDesk());

export function stool(x: number, z: number)
{
    const seat = beltStool();
    seat.position.set(x, FY, z);
    scene.add(seat);

    return seat;
}
