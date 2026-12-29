// The two lifts that bring the goods down, their chutes, and the tray by the wall where the player takes them.
import { Group } from 'three';
import { BINS, CHUTE, LIFTS } from '../ecs/cellarPlan';
import { quietly } from '../kit';
import { copyIn, copyOf, partOf, pieceOf, without } from '../models';
import { placed, standing, still } from '../models/places';
import type { XZ } from '../util';
import { onFloor } from './onFloor';

const LAMP         = { x: -0.62, y: 2.7, z: 0.8 };
const CHUTE_MIDDLE = (CHUTE.from + CHUTE.to) / 2;

export function lifts()
{
    return quietly(() => new Group().add(
        still([shaft(LIFTS.rice), shaft(LIFTS.fish)]),
        still([lampOf(LIFTS.rice), lampOf(LIFTS.fish)]),
        standing('fishChute', [chuteTo(LIFTS.rice), chuteTo(LIFTS.fish)]),
        still([tray('riceTray', BINS.rice), tray('fishTray', BINS.fish)]),
    ));
}

// (its trays move: kitchenBar.ts)
const shaft   = (at: XZ) => placed(without(copyOf('dumbwaiterShaft'), 'tray'), onFloor(at));
const tray    = (part: string, at: XZ) => placed(pieceOf('receivingTray', part), onFloor(at));
const chuteTo = ({ z }: XZ) => onFloor({ x: CHUTE_MIDDLE, z });

function lampOf(at: XZ)
{
    const lamp  = partOf(copyIn('paperLantern', 'paper'), 'lantern');
    const { y } = onFloor(at);

    return placed(lamp, { x: at.x + LAMP.x, y: y + LAMP.y, z: at.z + LAMP.z });
}
