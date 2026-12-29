import { Group, type Object3D } from 'three';
import { CY, WALL } from '../cellar';
import { withoutShadow } from '../cellarWalls/pieces';
import { MAMA_COUNTER, TILL } from '../ecs/cellarPlan';
import { quietly } from '../kit';
import { copyIn, copyOf } from '../models';
import { placed, type Spot, standing, still } from '../models/places';
import { lacqueredName, woodenName, writeOn } from './words';

const TOP       = 1.04;
const POT_SCALE = 0.6;

const COUNTER: Spot   = { x: (MAMA_COUNTER.x0 + MAMA_COUNTER.x1) / 2, y: CY, z: (MAMA_COUNTER.z0 + MAMA_COUNTER.z1) / 2 };
const BACK_WALL: Spot = { x: 1.015, y: CY + WALL, z: 7.5 };
const NAME: Spot      = { x: 1.065, y: CY + WALL + 0.42, z: 7.56 };
const HER_TILL: Spot  = { x: TILL.x, y: CY + TOP, z: TILL.z };
const HER_POT: Spot   = { x: 2.45, y: CY + TOP, z: TILL.z };

export const woodenFront    = () => quietly(() => front(copyOf, writeOn(copyOf('chankoNameBoard'), woodenName())));
export const lacqueredFront = () => quietly(() => front(inLacquer, writeOn(inLacquer('chankoNameBoard'), lacqueredName())));

const inLacquer = (name: string) => copyIn(name, 'lacquer');

export interface Front { group: Group; board: Object3D }

function front(copy: (name: string) => Object3D, name: Object3D): Front
{
    const counter = still([placed(copy('mamaCounter'), COUNTER), placed(copy('mamaBackWall'), BACK_WALL)]);
    const board   = withoutShadow(placed(name, NAME));

    return { group: new Group().add(counter, board), board };
}

export function counterThings()
{
    return quietly(() =>
    {
        const pot = placed(copyOf('nabePot'), HER_POT);
        pot.scale.setScalar(POT_SCALE);

        return still([placed(copyOf('mamaTill'), HER_TILL), pot]);
    });
}

export const counterSheet = () => standing('dustSheet', [COUNTER]);
