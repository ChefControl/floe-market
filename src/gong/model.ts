import { Group, type Mesh } from 'three';
import { cellar, CY, later } from '../cellarFloor';
import { GONG } from '../ecs/cellarPlan';
import { copyOf, type Finished, partOf } from '../models';
import { placed, still } from '../models/places';

const HANGS_AT = 2.38;
const GLOW     = 0.3;

// Swings from the frame's bar when it's struck.
export const gongDisc       = new Group();
let bronze: Finished | null = null;

export const gongMaterial = () => bronze;

later(() =>
{
    const model = copyOf('fightGong');
    const disc  = partOf(model, 'disc') as Mesh;
    bronze = shiningBronze(disc);
    disc.material = bronze;
    disc.position.set(0, 0, 0);
    gongDisc.position.set(GONG.x, CY + HANGS_AT, GONG.z);
    gongDisc.add(disc);
    cellar.add(still([placed(model, { x: GONG.x, y: CY, z: GONG.z })]), gongDisc);
});

// A paint of its own, since it flares up when it's struck.
function shiningBronze(disc: Mesh)
{
    const paint = (disc.material as Finished).clone();
    paint.emissive.setScalar(GLOW);
    paint.emissiveMap = paint.map;

    return paint;
}
