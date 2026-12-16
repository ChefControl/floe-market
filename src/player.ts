// Draws the player, and keeps what their hands are up to. Where they are is decided in src/ecs/player.ts.
import { hopTo, standAt, turnTo } from './ecs/player';
import { Person } from './characters';
import { Holder, carrySlot } from './holder';
import { scene } from './render';
import { simulation } from './simulation';
import { V, type XZ } from './util';

const walker = simulation.player;
const person = new Person(0xFF6B4A);

export const player = {
    g:    person,
    back: new Holder(i => carrySlot(person, walker.h, i), simulation.hands.arms),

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

export function placePlayer(spot: XZ & { y?: number; h?: number })
{
    standAt(walker, spot);
    drawPlayer();
}

export const turnPlayer = (turn: { to: number; rate: number }, dt: number) => turnTo(walker, turn, dt);

export function drawPlayer()
{
    person.position.set(walker.x, walker.y, walker.z);
}

export const boop = (to: XZ) => hopTo(walker, to);

drawPlayer();
scene.add(person);

// Where bills fly to.
new Holder(() => V(walker.x, walker.y + 0.75, walker.z), simulation.hands.pocket);
