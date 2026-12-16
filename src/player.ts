import { Person, type Walker } from './characters';
import { Holder, carrySlot } from './holder';
import { scene } from './render';
import { addStock } from './simulation';
import type { Tile } from './unlocks';
import { FY, type XZ } from './util';

export interface Player extends Walker {
    g:      Person;
    back:   Holder;
    // cooldowns (seconds)
    tPick:  number;
    tDrop:  number;
    tCash:  number;
    tCatch: number;
    tPay:   number;

    onTile: Tile | null;

    booped: { x0: number; z0: number; x1: number; z1: number; t: number } | null;

    held: boolean;

    stride: number;
}

export const player: Player = {
    g:      new Person(0xFF6B4A), h:      0, speed:  4.2, moving: false,
    tPick:  0, tDrop:  0, tCash:  0, tCatch: 0, tPay:   0,
    onTile: null, booped: null, held:   false, stride: 1,
    back:   new Holder(i => carrySlot(player.g, player.h, i), addStock(6)),
};
player.g.position.set(-1.5, FY, -2.0);
scene.add(player.g);

export const BOOP_SECS = 0.5;

export function boop(to: XZ)
{
    const point = player.g.position;
    player.booped = { x0: point.x, z0: point.z, x1: to.x, z1: to.z, t: 0 };
}
