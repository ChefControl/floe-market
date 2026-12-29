import { type Mesh, Object3D } from 'three';
import { cargoOf, labelCargo } from './cargo';
import { itemLooks } from './dock/fishing';
import { isHigh, onQuality } from './graphics';
import { FOOD, type Look } from './items/food';
import { quietly } from './kit';
import { pooled } from './pooled';
import { mesh, scene } from './render';
import { rand } from './util';
import type { CargoData } from './ecs/goods';
import { valueOf } from './ecs/money';
import { simulation } from './simulation';

const wearing = new WeakMap<Object3D, () => void>();

function looks<Item extends Mesh>(model: Item, low: Look, high: Look)
{
    const wear = () =>
    {
        const look = isHigh() ? high : low;

        if (model.geometry !== look.geo)
        {
            model.geometry = look.geo;
            model.material = look.mat;
        }
    };

    wear();
    model.onBeforeRender = wear;
    wearing.set(model, wear);

    return model;
}

onQuality(() => scene.traverse(object => wearing.get(object)?.()));

export const CHIP_H = 0.03;

export const newChip = (gold = false) => pooled(mesh({ geo: FOOD.pinkChip.geo, material: gold ? FOOD.goldChip.mat : FOOD.pinkChip.mat }));

export const kindOf = (model: Object3D) => cargoOf(model).kind;

const { fillet, bill } = quietly(itemLooks);

export function newFillet()
{
    return pooled(labelCargo(mesh({ geo: fillet.geo, material: fillet.mat }), { kind: 'fish' }));
}

const shown = ({ geo, mat }: Look) => mesh({ geo, material: mat, cast: true });

export function newRice()
{
    return pooled(labelCargo(looks(shown(FOOD.sack), FOOD.plainSack, FOOD.sack), { kind: 'rice' }));
}

export function newBox({ value, premium }: { value: number; premium: boolean })
{
    return pooled(labelCargo(shown(premium ? FOOD.goldBox : FOOD.box), { kind: 'box', value }));
}

export const newBowl = ({ mush = false }: { mush?: boolean } = {}) => pooled(labelCargo(shown(mush ? FOOD.mushBowl : FOOD.fishBowl), { kind: 'bowl', mush }));

export const newReadyRice = () => pooled(labelCargo(shown(FOOD.riceBall), { kind: 'rrice' }));

export function newCuredFish()
{
    return pooled(labelCargo(looks(shown(FOOD.cured), FOOD.plainCured, FOOD.cured), { kind: 'cfish' }));
}

export const newMushroom = () => pooled(labelCargo(shown(FOOD.mushroom), { kind: 'mush' }));

export function newBill(value2: number)
{
    const mesh2 = mesh({ geo: bill.geo, material: bill.mat });
    mesh2.rotation.y = rand(-.15, .15);

    return pooled(labelCargo(mesh2, { kind: 'bill', value: value2 }));
}

export const billValue = (model: Object3D) => valueOf(cargoOf(model));

// The sushi is the plate's child, so it can be eaten off it.
export function newPlate({ value, premium }: { value: number; premium: boolean })
{
    const plate        = shown(premium ? FOOD.goldPlate : FOOD.plate);
    const { geo, mat } = premium ? FOOD.fineSushi : FOOD.sushi;
    plate.add(mesh({ geo, material: mat }));

    return pooled(labelCargo(plate, { kind: 'plate', value }));
}

// A model for any goods there are.
export function newGoods(cargo: CargoData)
{
    const { restaurant: { premium } } = simulation;
    const value                       = valueOf(cargo);

    switch (cargo.kind)
    {
        case 'fish':
            return newFillet();
        case 'rice':
            return newRice();
        case 'rrice':
            return newReadyRice();
        case 'cfish':
            return newCuredFish();
        case 'mush':
            return newMushroom();
        case 'bowl':
            return newBowl({ mush: cargo.mush });
        case 'box':
            return newBox({ value, premium });
        case 'plate':
            return newPlate({ value, premium });
        case 'bill':
            return newBill(value);
    }
}
