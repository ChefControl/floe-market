export { CRATES, CROCK, DONABE, POTS, SHELF, SHOWCASE, STEAMERS, TANSU } from './ecs/cellarFurniture';
import { type BufferGeometry, Matrix4, Mesh, MeshLambertMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type CanvasTex, copyGeo } from './render';
import { add, cellar, later, parts } from './cellarFloor';
import { growRoomCorners } from './cellarMachines/growRoom';
import { lifts } from './cellarMachines/lifts';
import { stores } from './cellarMachines/stores';
import { tallyBoard } from './cellarMachines/tallyBoard';

later(() => cellar.add(lifts(), stores(), tallyBoard()));
later(() => parts.grow.add(...growRoomCorners()));

export function pictures(geo: BufferGeometry, map: CanvasTex['tex'], at: Matrix4[])
{
    return add(cellar, new Mesh(mergeGeometries(at.map(matrix => copyGeo(geo).applyMatrix4(matrix))), new MeshLambertMaterial({ map })));
}

export const placed      = ({ x, y, z, turn = 0 }: { x: number; y: number; z: number; turn?: number }) => new Matrix4().makeRotationY(turn).setPosition(x, y, z);
export const HEMP        = 0x8A6A44;
export const BLACK_IRON  = 0x1E1E22;
export const PORCELAIN   = 0xF2EEE6;
export const INDIGO      = 0x2B3A67;
export const LACQUER_RED = 0xB0302A;
export const ALUMINIUM   = 0xC8CED2;
export const POT_STEEL   = 0xB8C4CC;
export const COPPER      = 0xB86B3A;
export const CLAY_GLAZE  = 0x4A3428;
export const SHOP_GLASS  = new MeshLambertMaterial({ color: 0xCFE8F0, transparent: true, opacity: 0.2, depthWrite: false });
