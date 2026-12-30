import { Group, MeshLambertMaterial } from 'three';
import { CY, RING } from '../cellarFloor';
import { flat, sawdust } from '../cellarMaterials';
import { standing } from '../models/places';

const DUST: [x: number, z: number, width: number, depth: number][] = [
    [-9.6, -3.2, 2.0, 1.6], [-9.2, 2.6, 2.4, 1.8], [-6.2, 3.6, 2.2, 1.4], [-2.6, 3.4, 1.8, 1.4], [-0.2, -2.0, 1.8, 1.6], [-6.6, -6.2, 2.0, 1.4],
];

// Pallets, planks and a sack of clay on swept-up sawdust, while the ring's being mended.
export function clutter()
{
    const dust  = new MeshLambertMaterial({ map: sawdust().tex, transparent: true, depthWrite: false });
    const floor = new Group();
    flat({ object: floor, material: dust, list: DUST, y: CY + 0.006 });

    return [floor, standing('arenaClutter', [{ x: RING.x, y: CY, z: RING.z }])];
}
