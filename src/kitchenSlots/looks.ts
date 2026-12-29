// What each line's machine looks like, as bought and once it's better.
import { Group } from 'three';
import type { Ing } from '../ecs/cellarPlan';
import { copyOf } from '../models';

const LOOKS: Record<Ing, { first: string; better: string; turn: number }> = {
    rice: { first: 'riceDryingRack', better: 'riceSteamer', turn: 0 },
    // (the fish line stands the other way round, and its models as they are in the room)
    fish: { first: 'saltBarrel', better: 'fishSmokehouse', turn: Math.PI },
    mush: { first: 'mushroomLogBed', better: 'mushroomShelves', turn: 0 },
};

export function looksOf(ing: Ing, slot: Group): [Group, Group]
{
    const { first, better, turn } = LOOKS[ing];

    return [lookIn(slot, first, turn), lookIn(slot, better, turn)];
}

function lookIn(slot: Group, name: string, turn: number)
{
    const look = new Group().add(copyOf(name));
    look.rotation.y = turn;
    slot.add(look);

    return look;
}
