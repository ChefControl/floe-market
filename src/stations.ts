// Fixed work stations on the deck: fishing pad, chopping block, fish pile.
import { Group } from 'three';
import { decal, drawPad } from './decals';
import { pieceOf } from './dockModels';
import { standing } from './dockPlaces';
import { CHOP, PAD, PILE } from './ecs/marketPlan';
import { Holder } from './holder';
import { quietly } from './kit';
import { scene } from './render';
import { simulation } from './simulation';
import { FY, V } from './util';

export { CHOP, PAD };
decal(2.3, (context, width, height) => drawPad({ context, width, height, icon: '🎣' })).mesh.position.set(PAD.x, FY + 0.01, PAD.z);

export const chopTop = V(CHOP.x, FY + 0.82, CHOP.z);

scene.add(
    standing('choppingTable', [{ x: CHOP.x, y: FY, z: CHOP.z }]),
    standing('headBucket', [{ x: CHOP.x - 1.06, y: FY, z: CHOP.z + 0.25 }]),
    standing('iceTray', [{ x: PILE.x, y: FY - 0.01, z: PILE.z }]),
);

export const BLADE_Y    = FY + 1.25;
export const BLADE_HOME = V(CHOP.x + 0.45, BLADE_Y, CHOP.z);
export const blade      = new Group();

blade.add(quietly(() => pieceOf('cleaver', 'blade')));
blade.position.copy(BLADE_HOME);
scene.add(blade);

export { PILE };

export const pile = new Holder(i =>
{
    const j = i % 9;

    return V(PILE.x + ((j % 3) - 1) * 0.42, FY + 0.05 + Math.floor(i / 9) * 0.085, PILE.z + (Math.floor(j / 3) - 1) * 0.42);
}, simulation.stores.pile);
