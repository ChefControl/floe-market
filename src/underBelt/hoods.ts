// The steel hoods at the ends of a belt, which the bowls come and go under.
import { Group } from 'three';
import { copyOf } from '../models';
import { placed, type Spot } from '../models/places';

// So the bowls come and go in the dark under a hood, not in front of it.
const OVER_THE_BELT = 0.2;

export const hoodAtStart = (belt: Group) => hood(belt, { x: 0, y: 0, z: OVER_THE_BELT });

export const hoodAtEnd = (belt: Group, end: number) => hood(belt, { x: 0, y: 0, z: end - OVER_THE_BELT, turn: Math.PI });

function hood(belt: Group, spot: Spot)
{
    const group = new Group().add(placed(copyOf('beltHood'), spot));
    belt.add(group);

    return group;
}
