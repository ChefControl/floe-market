// Draws the runners. What they do is decided in src/ecs/runners.ts.
import { animPerson, Person } from './characters';
import { type Pose, type RunnerJob } from './ecs/runners';
import { carrySlot, Holder } from './holder';
import { groundY } from './layout';
import { scene } from './render';
import { simulation } from './simulation';
import { FY } from './util';

const SHIRTS = [0xFFC93C, 0x4FB3BF, 0xE86A92];

interface Runner {
    g:    Person;
    back: Holder;
    pose: Pose;
    job:  RunnerJob;
}

export const runners: Runner[] = [];

// The one who has just been hired.
export function showRunner(): Runner
{
    const { pose, job } = simulation.crew.runners[runners.length];
    const person        = new Person(SHIRTS[runners.length]);
    person.position.set(pose.x, FY, pose.z);
    scene.add(person);
    const runner = { g: person, back: new Holder(i => carrySlot(person, pose.h, i), job.pack), pose, job };
    runners.push(runner);

    return runner;
}

export function drawRunners(dt: number)
{
    for (const runner of runners)
    {
        drawRunner(runner, dt);
    }
}

function drawRunner({ g: person, back, pose }: Runner, dt: number)
{
    const { position } = person;
    position.x = pose.x;
    position.z = pose.z;
    position.y = simulation.restaurant.open ? groundY({ point: position }) : FY;
    person.rotation.y = pose.h;
    animPerson({ person, moving: pose.moving, dt, carrying: back.totalCount > 0 });
    back.layout(pose.h);
}
