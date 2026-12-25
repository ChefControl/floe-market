import { fence1 } from '../dock/fence';
import { RAIN_PAD } from '../ecs/home';
import { apart, dice } from '../kit';
import { HOUSE_PATH_Z, YARD } from '../layout';
import { road1 } from './roads';
import { scene } from '../render';
import { BY_FENCE, BY_HOUSE, BY_ROAD, FENCE_X, HEAPS } from './snowPlaces';
import { bankShape, type Collar, collarShape, heapShape, snowOf } from './driftShapes';
import { FY } from '../util';

const COLLARS: Collar[] = [
    { x: FENCE_X - 0.8, z: HOUSE_PATH_Z + 0.95, reach: 0.4, tall: 0.14 },
    { x: RAIN_PAD.x, z: YARD.z0 - 0.21, reach: 0.4, tall: 0.12, y: FY },
];

apart(() =>
{
    fence1.add(snowOf(BY_FENCE.map(bankShape)));
    road1.add(...BY_ROAD.map(bank => snowOf([bankShape(bank)])));
    scene.add(snowOf([...BY_HOUSE.map(bankShape), ...HEAPS.map(heapShape), ...COLLARS.map(collarShape)]));
}, dice(0xBA4D));
