import { MathUtils, Vector3 } from 'three';
import { CY } from '../cellar';
import { champ, rival } from '../ringRitual';

const ROOM     = 0.95;
const OVERHEAD = 1.5;
const FAR_OVER = 2.5;

const wrestlers = [champ, rival];
const spots     = wrestlers.map(() => ({ hips: new Vector3(), chest: new Vector3() }));

export function seeWrestlers()
{
    for (let i = 0; i < wrestlers.length; i++)
    {
        wrestlers[i].hips.getWorldPosition(spots[i].hips);
        wrestlers[i].chestAt.getWorldPosition(spots[i].chest);
    }
}

// Thrown out of the ring, a wrestler comes down among the fans: they make room for him, and take their places again after.
export function stepAside(fan: Place)
{
    for (const { hips, chest } of spots)
    {
        moveFrom(hips, fan);
        moveFrom(chest, fan);
    }
}

interface Place { x: number; y: number; z: number }

function moveFrom(spot: Vector3, fan: Place)
{
    const x        = fan.x - spot.x;
    const z        = fan.z - spot.z;
    const distance = Math.hypot(x, z);
    const room     = ROOM * MathUtils.mapLinear(MathUtils.clamp(spot.y - CY - fan.y, OVERHEAD, FAR_OVER), OVERHEAD, FAR_OVER, 1, 0);

    if (distance > 0 && distance < room)
    {
        fan.x = spot.x + x / distance * room;
        fan.z = spot.z + z / distance * room;
    }
}
