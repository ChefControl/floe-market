import { Color, Group, type InstancedMesh, Object3D, Sphere, Vector3 } from 'three';
import { TANK } from '../ecs/cellarFurniture';
import { dice, quietly } from '../kit';
import { CELLAR_Y } from '../layout';
import { many } from '../models/places';

const COLOURS = [0xE8833A, 0xF2C14E, 0x4FA3D9, 0xE85A6A, 0xF4F1EA, 0xE8833A];
const LOWEST  = 1.06;
const APART   = 0.13;
const FAR     = 0.55;
const TURNING = 6;
const WAGS    = 11;

// Where the tail hangs on the body.
const TAIL_BACK = 0.065;
const WATER     = new Sphere(new Vector3(0, LOWEST + 0.2, 0), 1);

interface Swimmer { x: number; y: number; pace: number; phase: number; turn: number }

const swimmers: Swimmer[] = COLOURS.map((_, i) => ({ x: ((i % 3) - 1) * APART, y: LOWEST + i * 0.075, pace: 0.45 + (i % 4) * 0.12, phase: i * 1.7, turn: 0 }));

const { bodies, tails, body, tail, school } = quietly(makeFish, dice(0xF154));

export const tankFish = school;

let swimT = 0;

export function swimTank(dt: number)
{
    swimT += dt;

    for (let i = 0; i < swimmers.length; i++)
    {
        placeSwimmer(swimmers[i], dt);
        body.updateMatrixWorld();
        bodies.setMatrixAt(i, body.matrixWorld);
        tails.setMatrixAt(i, tail.matrixWorld);
    }

    bodies.instanceMatrix.needsUpdate = true;
    tails.instanceMatrix.needsUpdate = true;
}

function placeSwimmer(swimmer: Swimmer, dt: number)
{
    const angle = swimT * swimmer.pace + swimmer.phase;
    const ahead = Math.cos(angle) >= 0 ? 0 : Math.PI;
    swimmer.turn += (ahead - swimmer.turn) * Math.min(1, dt * TURNING);
    body.position.set(swimmer.x, swimmer.y + Math.sin(angle * 2.3) * 0.02, Math.sin(angle) * FAR);
    body.rotation.y = swimmer.turn;
    tail.rotation.y = Math.sin(swimT * WAGS + swimmer.phase) * 0.5;
}

// `body` and `tail` are never drawn: they work out where each fish and its tail are.
function makeFish()
{
    const bodies = coloured('body');
    const tails  = coloured('tail');
    const school = new Group().add(bodies, tails);
    const body   = new Object3D();
    const tail   = new Object3D();
    school.position.set(TANK.x, CELLAR_Y, TANK.z);
    tail.position.z = -TAIL_BACK;
    body.add(tail);

    return { bodies, tails, body, tail, school };
}

function coloured(part: string): InstancedMesh
{
    const fish = many('tankFish', part, COLOURS.length);
    fish.boundingSphere = WATER;
    COLOURS.forEach((colour, i) => fish.setColorAt(i, new Color(colour)));

    return fish;
}
