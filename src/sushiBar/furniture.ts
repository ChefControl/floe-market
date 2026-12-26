import { Group } from 'three';
import { newTuna } from '../dock/fishing';
import { BAR_H, KITCHEN } from '../ecs/restaurantPlan';
import { detail, dice, quietly } from '../kit';
import { copyOf, partOf } from '../models';
import { many, placed, plainerOnLow, still } from '../models/places';
import { FY } from '../util';

export const WORKTOP = 0.84;

const COOKERS     = [-5.3, -4.4];
const VENT        = { x: 0.2, y: 0.62, z: -0.06 };
const FISH_BOARD  = { x: 4.95, y: FY + 0.89 };
const HALF_A_TUNA = 0.215;
const BELT_Y      = FY + BAR_H + 0.008;

const luck = dice(0x5B0A7);

const onFloor = (name: string) => placed(copyOf(name), { x: 0, y: FY, z: 0 });

export const barCounter = () => quietly(() => still([onFloor('sushiBarCounter')]), luck);

export const tillDesk = () => quietly(() => still([onFloor('registerDesk')]), luck);

export function beltSlats(count: number)
{
    return quietly(() =>
    {
        const slats = many('barBeltSlat', 'body', count);
        slats.position.y = BELT_Y;
        slats.receiveShadow = true;
        // it moves its slats itself, every frame, so it's never left out for where they were when it was first drawn
        slats.frustumCulled = false;
        slats.count = 0;
        detail(null, slats);

        return slats;
    }, luck);
}

export function kitchenLine()
{
    return quietly(() =>
    {
        const y       = FY + WORKTOP;
        const cookers = COOKERS.map(x => placed(copyOf('sushiRiceCooker'), { x, y, z: 0 }));
        const line    = still([onFloor('kitchenLine'), placed(copyOf('fishDisplayCase'), { x: 0, y, z: 0 }), ...cookers]);

        return line.add(tunaOnBoard());
    }, luck);
}

function tunaOnBoard()
{
    const { g: tuna } = newTuna();
    tuna.position.set(FISH_BOARD.x, FISH_BOARD.y + HALF_A_TUNA, 0);
    tuna.rotation.x = Math.PI / 2;

    return tuna;
}

export const steamVents = () => COOKERS.map(x => ({ x: KITCHEN.x + x + VENT.x, y: FY + WORKTOP + VENT.y, z: KITCHEN.z + VENT.z }));

export function beltStool()
{
    return quietly(() =>
    {
        const model = copyOf('beltStool');

        return new Group().add(plainerOnLow(partOf(model, 'body'), partOf(model, 'low')));
    }, luck);
}
