// Draws the player, and keeps what their hands are up to. Where they are is decided in src/ecs/player.ts.
import { Person } from './characters';
import { hopTo, turnBetween, type Hold } from './ecs/player';
import { updWalk } from './ecs/walk';
import { Holder, carrySlot } from './holder';
import { scene } from './render';
import { simulation } from './simulation';
import type { Tile } from './unlocks';
import { V, type XZ } from './util';

const walker = simulation.player;
const person = new Person(0xFF6B4A);

export const player = {
    g:      person,
    back:   new Holder(i => carrySlot(person, walker.h, i), simulation.hands.arms),
    // seconds before they can catch a fish again
    tCatch: 0,
    onTile: null as Tile | null,

    get h()
    {
        return walker.h;
    },

    get speed()
    {
        return walker.speed;
    },

    get moving()
    {
        return walker.moving;
    },

    get hopping()
    {
        return walker.hop !== null;
    },

    get held()
    {
        return walker.holds.size > 0;
    },
};

// Puts them straight down somewhere, facing the same way unless told otherwise.
export function placePlayer({ x, y = walker.y, z, h: heading = walker.h }: XZ & { y?: number; h?: number })
{
    Object.assign(walker, { x, y, z, h: heading });
    drawPlayer();
}

export function facePlayer(heading: number)
{
    walker.h = heading;
}

// Eases them round to a heading, the short way.
export function turnPlayer({ to, rate }: { to: number; rate: number }, dt: number)
{
    walker.h += turnBetween(walker.h, to) * Math.min(1, dt * rate);
}

// A scene walking them somewhere, at its own pace. True once they're there.
export function walkPlayer({ to, speed }: { to: XZ; speed: number }, dt: number)
{
    const usual = walker.speed;
    walker.speed = speed;
    const there = updWalk(walker, walker, to, dt);
    walker.speed = usual;
    drawPlayer();

    return there;
}

export function drawPlayer()
{
    person.position.set(walker.x, walker.y, walker.z);
}

export function holdPlayer(scene2: Hold)
{
    walker.holds.add(scene2);
    walker.moving = false;
}

export function releasePlayer(scene2: Hold)
{
    walker.holds.delete(scene2);
}

export function makeTipsy(seconds: number)
{
    walker.tipsy.left = seconds;
}

export function freePlayer()
{
    walker.holds.clear();
}

export const boop = (to: XZ) => hopTo(walker, to);

drawPlayer();
scene.add(person);

// Where bills fly to.
new Holder(() => V(walker.x, walker.y + 0.75, walker.z), simulation.hands.pocket);
