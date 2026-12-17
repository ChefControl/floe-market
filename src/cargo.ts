// What a model stands for. In a stock, the goods themselves hold this same record (src/ecs/goods.ts).
import type { Object3D } from 'three';
import type { CargoData } from './ecs/goods';

export function labelCargo<Model extends Object3D>(model: Model, cargo: CargoData)
{
    model.userData.cargo = cargo;

    return model;
}

export function cargoOf(model: Object3D)
{
    const cargo = model.userData.cargo as CargoData | undefined;

    if (!cargo)
    {
        throw new Error("This model doesn't stand for any goods");
    }

    return cargo;
}
