import type { Mesh, Object3D } from 'three';
import { cellar, CY } from '../cellarFloor';
import { ARENA } from '../layout';
import { copyIn, copyOf, partOf } from '../models';
import { placed, type Spot, still } from '../models/places';
import { quietly } from '../kit';
import { litUp } from './lamplight';
import { withoutShadow } from './pieces';

const TOP        = 0.35;
const LONG_CORD  = 0.6;
const TO_THE_ARM = 0.58;

const WALL_Y = CY + 3.6;
const OFF    = 0.1;
const FIRST  = 1.5;
const APART  = 2.4;
const LAST   = 1;

interface Lantern { red: boolean; arm?: boolean; cord?: number }

// Hanging on its cord from somewhere above.
export function lantern({ parent, x, y, z, red }: { parent: Object3D; x: number; y: number; z: number; red: boolean })
{
    parent.add(quietly(() => hung([lanternModel({ red, cord: LONG_CORD }, { x, y, z })])));
}

// Straight from a hook, without a cord.
export const hookedLantern = (spot: Spot) => hung([lanternModel({ red: true }, spot)]);

// Red and white by turns along the arena's two tall walls, each from an arm of its own.
export function lightArena()
{
    const north = hooksAlong(ARENA.x0, ARENA.x1).map((x, i) => wallLantern(i % 2 === 0, { x, y: WALL_Y, z: ARENA.z0 + OFF }));
    const west  = hooksAlong(ARENA.z0, ARENA.z1).map((z, i) => wallLantern(i % 2 === 1, { x: ARENA.x0 + OFF, y: WALL_Y, z, turn: Math.PI / 2 }));
    cellar.add(hung([...north, ...west]));
}

export function hooksAlong(from: number, to: number)
{
    const hooks: number[] = [];

    for (let at = from + FIRST; at <= to - LAST; at += APART)
    {
        hooks.push(at);
    }

    return hooks;
}

const hung        = (lanterns: Object3D[]) => withoutShadow(litUp(still(lanterns)));
const wallLantern = (red: boolean, spot: Spot) => lanternModel({ red, arm: true, cord: TO_THE_ARM }, spot);

function lanternModel({ red, arm = false, cord }: Lantern, spot: Spot)
{
    const model  = red ? copyOf('paperLantern') : paperOne();
    const string = partOf(model, 'cord');
    string.position.set(0, TOP, 0);
    string.scale.y = cord ?? 1;

    if (!cord)
    {
        string.removeFromParent();
    }

    if (!arm)
    {
        partOf(model, 'arm').removeFromParent();
    }

    return placed(model, spot);
}

// Only the lantern itself in the other paint, so every arm and cord is still one drawing.
function paperOne()
{
    const model   = copyOf('paperLantern');
    const lantern = partOf(model, 'lantern') as Mesh;
    lantern.material = (partOf(copyIn('paperLantern', 'paper'), 'lantern') as Mesh).material;

    return model;
}
