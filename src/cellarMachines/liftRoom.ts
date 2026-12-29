import { STORES } from '../ecs/cellarPlan';
import { SACKS } from '../ecs/cellarFurniture';
import { quietly } from '../kit';
import { copyOf } from '../models';
import { castAsOne, placed, still } from '../models/places';
import { inkBoard } from './inkBoard';
import { liftModels } from './lifts';
import { onFloor } from './onFloor';
import { writtenOn } from './writtenOn';

// The lifts, the rice tub and the fish's ice box which their chutes fill, and the bales of rice beside them.
export function liftRoom()
{
    return quietly(() =>
    {
        const tub   = placed(copyOf('riceTub'), onFloor(STORES.rice));
        const ice   = placed(copyOf('fishIceBox'), onFloor(STORES.fish));
        const bales = placed(copyOf('riceBales'), onFloor(SACKS));
        const words = [writtenOn(tub, inkBoard('米')), writtenOn(ice, inkBoard('魚'))];

        return castAsOne(still([...liftModels(), tub, ice, bales])).add(...words);
    });
}
