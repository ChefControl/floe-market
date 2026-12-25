import { Group, type Material, type Mesh } from 'three';
import { dice, quietly } from './kit';
import { placed, type Spot } from './models/places';
import { copyOf, joined, partOf } from './models';

const BULB_LUCK = 0xB01B;

// Bulbs hanging from these spots on a wire, which runs along each one's turn: one mesh of glass and one of sockets.
export function bulbsAt(spots: Spot[], glass: Material)
{
    return quietly(() =>
    {
        const bulbs = joined(new Group().add(...spots.map(spot => bulbAt(spot, glass))));

        for (const mesh of bulbs.children as Mesh[])
        {
            mesh.castShadow = false;
        }

        return bulbs;
    }, dice(BULB_LUCK));
}

function bulbAt(spot: Spot, glass: Material)
{
    const bulb = copyOf('bulbString');
    (partOf(bulb, 'bulb') as Mesh).material = glass;

    return placed(bulb, spot);
}
