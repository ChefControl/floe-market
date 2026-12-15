import { gameSession } from './ecs/session';
import { createPlayer } from './ecs/workers';
import { actorShirt, backpack } from './ecs/crew';
import { Control, teleport } from './ecs/motion';
import { project } from './ecs/project';
import { bindWalker } from './actorView';
import { Person, type Walker } from './characters';
import { Holder, carrySlot } from './holder';
import { scene } from './render';
import type { Tile } from './unlocks';
import { FY, type XZ } from './util';

export interface Player extends Walker {
  teleportTo(point:XZ & { y:number }):void;
  teleport(x:number,y:number,z:number): import('three').Vector3;
  g: Person;
  back: Holder;
  // cooldowns (seconds)
  tPick: number;
  tDrop: number;
  tCash: number;
  tCatch: number;
  tPay: number;
  /** Unlock tile being stood on, and for how long. */
  onTile: Tile | null;
  /** Booped off the road by a driver: hopping from (x0, z0) to (x1, z1), `t` 0 to 1 of the way. */
  booped: { x0: number; z0: number; x1: number; z1: number; t: number } | null;
  /** In a scene that holds them still or moves them itself (Mr. Fugu's offer, up or down the cellar's ladder, a cry in
   *  the casino's restroom): what's pressed doesn't move them. */
  held: boolean;
  /** How much of `speed` they walk at: less where the camera's come in closer (down the Undertow's tunnel and in the
   *  club), so they cross as much of the screen a second as anywhere else and the place feels as big as it looks. */
  stride: number;
}

const owner = gameSession();
const actor = createPlayer(owner.world);
export const player: Player = {
  teleportTo(point) { teleport(owner,actor,point); },
  teleport(x,y,z) { return placePlayer(x,z,y); },
  g: new Person(actorShirt(actor)), h: 0, speed: 4.2, moving: false,
  tPick: 0, tDrop: 0, tCash: 0, tCatch: 0, tPay: 0,
  onTile: null, booped: null, held: false, stride: 1,
  back: new Holder(i => carrySlot(player, i), 0, backpack(actor)),
};
export function placePlayer(x:number,z:number,y=FY) {
  teleport(owner,actor,{x,y,z});
  return playerPosition;
}
project(player, actor.get(Control)!);
export const playerPosition = bindWalker(player, actor);
scene.add(player.g);

/** Seconds a boop's hop takes, out of your hands. */
export {BOOP_SECS} from './ecs/motion';
/** A driver's boop: a hop backwards onto the pavement at `to`. */
export function boop(to: XZ) {
  const p = playerPosition;
  player.booped = { x0: p.x, z0: p.z, x1: to.x, z1: to.z, t: 0 };
}
