import { type Object3D } from 'three';
import { HALL_BOX } from '../layout';
import { dice, quietly } from '../kit';
import { copyIn, copyOf } from '../models';
import { placed } from '../models/places';
import { FY, type XZ } from '../util';
import { GLOW, lightUp } from './glow';
import { MID } from './piece';
import { twoLooks } from './twoLooks';

const LUCK = 0x1A27;
const HIGH = FY + 3.0;

type Paint = 'red' | 'cream';

export interface Hung extends XZ {
    y:     number;
    paint: Paint;
    size?: number;
}

// The tall west wall stands under its beam, so there they hang from arms in front of it.
const WEST_X  = -9.66;
const NORTH_X = [-8.8, -6.6, -4.4, -2.2, 0, 2.2, 4.4, 6.6, 8.8];
const SOUTH_X = [-8.35, -5.8, -4.2, -2.2, 0, 2.2, 4.2, 5.8, 8.35];
const WEST_Z  = [3.3, 5.5, 7.7, 9.9, 12.1, 14.3];
const EAST_Z  = [3.3, 6.0, 7.5, 9.6, 10.9, 13.75];

// Hung from the beams, clear of the posts.
export const beamLanterns = () => lanterns([
    ...inTurn(NORTH_X.map(x => ({ x, z: HALL_BOX.z0 - MID })), ['red', 'cream']),
    ...inTurn(SOUTH_X.map(x => ({ x, z: HALL_BOX.z1 - MID })), ['cream', 'red']),
    ...inTurn(WEST_Z.map(z => ({ x: WEST_X, z: z - MID })), ['cream', 'red']),
    ...inTurn(EAST_Z.map(z => ({ x: HALL_BOX.x1, z: z - MID })), ['red', 'cream']),
]);

const inTurn = (spots: XZ[], paints: Paint[]): Hung[] => spots.map((spot, i) => ({ ...spot, y: HIGH, paint: paints[i % paints.length] }));

export function lanterns(places: Hung[])
{
    return quietly(() =>
    {
        const models: Record<Paint, Object3D[]> = { red: [], cream: [] };

        for (const place of places)
        {
            models[place.paint].push(lanternAt(place));
        }

        lightUp(models.red, GLOW.red);
        lightUp(models.cream, GLOW.cream);

        return twoLooks([...models.red, ...models.cream]);
    }, dice(LUCK));
}

function lanternAt({ paint, size = 1, ...spot }: Hung)
{
    const model = paint === 'red' ? copyOf('roofLantern') : copyIn('roofLantern', paint);
    model.scale.setScalar(size);

    return placed(model, spot);
}
