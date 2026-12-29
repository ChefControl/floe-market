import { cellar, CY } from '../cellarFloor';
import { TUNNELS } from '../ecs/cellarPlan';
import { ARENA } from '../layout';
import { type Spot, standing } from '../models/places';
import { hookedLantern } from './lanterns';

const LANTERN = { y: 2.75, inFront: 0.2 };

// The ways the fans come in by, dug into the rock behind the arena's two tall walls, a red lantern over each.
export function digTunnels()
{
    cellar.add(standing('fanTunnel', TUNNELS.map(mouthOf)), ...TUNNELS.map(tunnel => hookedLantern(overMouth(tunnel))));
}

type Tunnel = typeof TUNNELS[number];

function mouthOf({ side, at }: Tunnel): Spot
{
    if (side === 'w')
    {
        return { x: ARENA.x0, y: CY, z: at, turn: Math.PI / 2 };
    }

    return { x: at, y: CY, z: ARENA.z0 };
}

function overMouth(tunnel: Tunnel): Spot
{
    const mouth = mouthOf(tunnel);

    if (tunnel.side === 'w')
    {
        return { x: mouth.x + LANTERN.inFront, y: CY + LANTERN.y, z: mouth.z };
    }

    return { x: mouth.x, y: CY + LANTERN.y, z: mouth.z + LANTERN.inFront };
}
