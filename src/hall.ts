import { floor, frame, roof, walls } from './hall/building';
import { garden } from './hall/frontGarden';
import { gate } from './hall/gate';
import { lamps } from './hall/glow';
import { closedSign, kiosk, kioskRoof } from './hall/kiosk';
import { fadeRoofs } from './hall/roof';
import { HALL_BOX, KIOSK_BOOTH } from './layout';
import { scene } from './render';
import { shelter } from './season';
import { FY, type XZ } from './util';

export { glowMats, lamps } from './hall/glow';
export { KIOSK } from './hall/kiosk';

// In the order in which the opening scene grows them.
export const hallPieces = [floor, frame, walls, roof, gate, garden];

// No snow (or seeds, or leaves) inside the restaurant, its courtyard included, or under the kiosk's roof.
shelter({ x0: HALL_BOX.x0 - 0.6, x1: HALL_BOX.x1 + 0.6, z0: HALL_BOX.z0 - 0.6, z1: HALL_BOX.z1 + 0.6, top: FY + 4.3, on: () => roof.visible });
shelter({ x0: 9.9, x1: 12.9, z0: KIOSK_BOOTH.z0 - 0.2, z1: KIOSK_BOOTH.z1 + 0.2, top: FY + 2.8, on: () => kioskRoof.visible });

export function showShutKiosk()
{
    kiosk.visible = closedSign.visible = true;
    kioskRoof.visible = false;

    return [kiosk];
}

export function openKiosk()
{
    closedSign.visible = false;
    kioskRoof.visible = true;

    return [kioskRoof];
}

export function updRoof(dt: number, point: XZ, all: boolean)
{
    if (roof.visible)
    {
        fadeRoofs(dt, point, all);
    }
}

export function showHall()
{
    for (const part of hallPieces)
    {
        part.visible = true;
    }

    scene.add(...lamps);
}
