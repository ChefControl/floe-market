// The player: where they are, and how they walk, hop and stand. What they do with their hands is still with the browser.
import { FY, groundY, keepOnFloor, walkable, type Places } from './floorPlan';
import type { Spot } from './marketPlan';
import { keepClear, keepClearBelow, type Obstacles } from './obstacles';
import type { Stride } from './walk';

const START = { x: -1.5, y: FY, z: -2.0 };
const SPEED = 4.2;
const TURN  = 14;

const POSE_TURN = 8;
const CLIMB     = 14;

// A drop or a rise bigger than this is a floor away: they're put there, not walked there.
const ANOTHER_FLOOR = 5;

const HOP_SECONDS = 0.5;
const HOP_HEIGHT  = 0.45;

const SWAY_RATE  = 5.5;
const SWAY_ANGLE = 0.9;

export type Hold = 'offer' | 'coin' | 'ladder' | 'stage' | 'rally' | 'meet' | 'cry' | 'stall';

interface Hop {
    from: Spot;
    to:   Spot;
    // 0 as they leave the ground, 1 as they land.
    t:    number;
}

export interface Player extends Stride {
    x:      number;
    y:      number;
    z:      number;
    // How long each step is: shorter in the cellar's small rooms.
    stride: number;
    hop:    Hop | null;
    // Where they turn to while they stand, to be looked at.
    posing: number | null;
    // The scenes they're in. They can't walk away while there's one.
    holds:  Set<Hold>;
    tipsy:  { left: number; clock: number };
}

export interface Surroundings {
    places:    Places;
    obstacles: Obstacles;
}

export const newPlayer = (): Player => ({
    ...START, h: 0, speed: SPEED, stride: 1, moving: false, hop: null, posing: null, holds: new Set<Hold>(), tipsy: { left: 0, clock: 0 },
});

export function hopTo(player: Player, to: Spot)
{
    player.hop = { from: { x: player.x, z: player.z }, to: { x: to.x, z: to.z }, t: 0 };
}

// `steer` is which way they're pressed to go: at most 1 long, or nothing.
export function movePlayer(player: Player, { steer, surroundings }: { steer: Spot | null; surroundings: Surroundings }, dt: number)
{
    player.tipsy.left = Math.max(0, player.tipsy.left - dt);

    if (player.hop)
    {
        moveHop(player, player.hop, dt);
    }
    else if (steer && !player.holds.size)
    {
        step(player, steer, dt);
    }
    else if (!player.holds.size)
    {
        player.moving = false;
    }

    if (player.posing !== null && !player.moving)
    {
        turnTo(player, { to: player.posing, rate: POSE_TURN }, dt);
    }

    keepOnFloor(player, walkable(surroundings.places));
    keepOutOfThings(player, surroundings);
    climb(player, surroundings.places, dt);
}

// Back they go, easing out, whatever's pressed.
function moveHop(player: Player, hop: Hop, dt: number)
{
    const { from, to } = hop;
    hop.t = Math.min(1, hop.t + dt / HOP_SECONDS);
    const factor = 1 - (1 - hop.t) ** 2;
    player.x = from.x + (to.x - from.x) * factor;
    player.z = from.z + (to.z - from.z) * factor;
    player.moving = false;

    if (hop.t >= 1)
    {
        player.hop = null;
    }
}

function step(player: Player, steer: Spot, dt: number)
{
    player.tipsy.clock += dt;
    const { x, z } = player.tipsy.left > 0 ? swayed(steer, player.tipsy) : steer;
    const length   = player.speed * player.stride * dt;
    player.x += x * length;
    player.z += z * length;
    player.h += turnBetween(player.h, Math.atan2(x, z)) * Math.min(1, dt * TURN);
    player.moving = true;
}

// How tipsy, 0 to 1: full until the last second, then wearing off.
export const tipsiness = ({ tipsy }: Player) => Math.min(1, tipsy.left);

// After too much champagne they weave from side to side.
function swayed({ x, z }: Spot, { left, clock }: Player['tipsy']): Spot
{
    const angle  = Math.sin(clock * SWAY_RATE) * SWAY_ANGLE * Math.min(1, left);
    const cosine = Math.cos(angle);
    const sine   = Math.sin(angle);

    return { x: x * cosine - z * sine, z: x * sine + z * cosine };
}

// Puts them straight down somewhere, facing the same way unless told otherwise.
export function standAt(player: Player, { x, y = player.y, z, h: heading = player.h }: { x: number; y?: number; z: number; h?: number })
{
    Object.assign(player, { x, y, z, h: heading });
}

export function poseFor(player: Player, heading: number | null)
{
    player.posing = heading;
}

// Eases them round to a heading, the short way.
function turnTo(player: Player, { to, rate }: { to: number; rate: number }, dt: number)
{
    player.h += turnBetween(player.h, to) * Math.min(1, dt * rate);
}

// The short way round from one heading to another.
export function turnBetween(from: number, to: number)
{
    const turn = to - from;

    return Math.atan2(Math.sin(turn), Math.cos(turn));
}

function keepOutOfThings(player: Player, { places, obstacles }: Surroundings)
{
    if (places.level.down)
    {
        keepClearBelow(player, obstacles.cellar, walkable(places));
    }
    else
    {
        keepClear(player, obstacles, places);
    }
}

// Up and down the terraces, bridges and the gate smoothly, and straight down or up the ladder.
function climb(player: Player, places: Places, dt: number)
{
    const ground = groundY(places, { point: player, down: places.level.down });
    const rise   = ground - player.y;
    player.y = Math.abs(rise) > ANOTHER_FLOOR ? ground : player.y + rise * Math.min(1, dt * CLIMB);

    if (player.hop)
    {
        player.y = ground + Math.sin(Math.PI * player.hop.t) * HOP_HEIGHT;
    }
}
