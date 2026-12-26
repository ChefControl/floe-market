import { showCulvert } from './casino/quay';
import { between } from './ecs/luck';
import { house, racks, turnWheel } from './farm/house';
import { hill, lanternGlow, springLamp } from './farm/spring';
import { HILL } from './propsSpring';
import { mist, updMist } from './farm/mist';
import { updSteam } from './farm/steam';
import { warmth } from './ground/warmPlaces';
import { seaEdges, ways } from './farm/stream';
import { terracePieces } from './farm/terraces';
import { dice } from './kit';
import { casinoBoat } from './layout';
import { scene } from './render';
import { treeGroup } from './world';

export { springLamp };

const FARM_STEP_COUNT   = 9;
const FARM_STEP_COUNT_2 = 4;
const HILL_TREES        = 0x4111;
const LAMP_FULL         = 9;

const pines = treeGroup(hillTrees(hill.position.x, hill.position.z));
pines.position.y = HILL.y;
hill.add(pines);

// The same trees on every start.
function hillTrees(cx: number, cz: number)
{
    const luck                              = dice(HILL_TREES);
    const roll                              = (least: number, most: number) => between(luck, least, most);
    const trees: [number, number, number][] = [];

    for (let i = 0; i < FARM_STEP_COUNT; i++)
    {
        trees.push([roll(HILL.x0 + 1, HILL.x0 + 4.5) - cx, roll(HILL.z0 + 1, HILL.z1 - 1) - cz, roll(.8, 1.2)]);
    }

    for (let i = 0; i < FARM_STEP_COUNT_2; i++)
    {
        trees.push([roll(-33.5, -32) - cx, roll(HILL.z0 + 1, HILL.z0 + 3) - cz, roll(.8, 1.1)]);
    }

    return trees;
}

export const farmPieces = [ways, ...terracePieces, hill, house, racks];

export function showFarm()
{
    farmPieces.forEach(group =>
    {
        group.visible = true;
    });
    scene.add(springLamp, mist);
}

export function updFarm(dt: number)
{
    warmth.value = hill.visible ? 1 : 0;

    if (!hill.visible)
    {
        return;
    }

    const lit = springLamp.intensity / LAMP_FULL;
    seaEdges.visible = !casinoBoat.open;
    showCulvert();
    turnWheel(dt);
    updSteam(dt, lit);
    updMist(dt, lit);
    lanternGlow.emissiveIntensity = 0.12 + 0.88 * lit;
}
