import type { Object3D } from 'three';
import { CY, type Place, places } from '../cellar';
import { seatGroups } from '../cellarMaterials';
import { withoutShadow } from '../cellarWalls/pieces';
import { copyIn, copyOf } from '../models';
import { placed, type Spot, still } from '../models/places';

const ON_THE_BENCH = 0.025;
const ON_THE_MATS  = CY + 0.42;

export const navyCushion   = () => copyOf('seatCushion');
export const purpleCushion = () => copyIn('seatCushion', 'purple');

// One for every fan's seat, each part of the stands in a group of its own, shown once that's built.
export function cushions(cushion: () => Object3D)
{
    return [...new Set(places.map(({ part }) => part))].map(part =>
    {
        const own   = places.filter(place => place.part === part);
        const group = withoutShadow(still(own.map(place => placed(cushion(), spotOf(place)))));
        seatGroups.push({ g: group, part });

        return group;
    });
}

function spotOf({ pos, part }: Place): Spot
{
    if (part === 'vip')
    {
        return { x: pos.x, y: ON_THE_MATS, z: pos.z + 0.1 };
    }

    return { x: pos.x, y: pos.y + ON_THE_BENCH, z: pos.z };
}
