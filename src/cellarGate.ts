import { KOMO, VIP_Z } from './ecs/cellarFurniture';
import { CELLAR_PLACES_COUNT, CY, RING, cellar, compute, later, parts } from './cellarFloor';
import { places, type Place } from './cellarStand';
import { kitchenCurtain } from './cellarWalls/curtains';
import { standing } from './models/places';

for (let i = 0; i < CELLAR_PLACES_COUNT; i++)
{
    places.push({ pos: compute(RING.x - 3.15 + i * 0.9, CY + 0.25, VIP_Z - 0.05), h: Math.PI, part: 'vip' });
}

// Keeps a spectator's place hidden until it's built.
export const placeBuilt = (place: Place) => place.part === 'base' || parts[place.part].visible;

later(() =>
{
    cellar.add(kitchenCurtain('arena'), standing('sakeBarrels', [{ x: KOMO.x, y: CY, z: KOMO.z }]));
});
