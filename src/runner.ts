// Draws the runners. What they do is decided in src/ecs/runners.ts.
import { animPerson, Person } from './characters';
import { C1, SLED } from './counters';
import { boost } from './economy';
import { hireRunner as hireOne, type MarketFacts, type Pose, type RunnerJob } from './ecs/runners';
import { carrySlot, Holder } from './holder';
import { groundY } from './layout';
import { scene } from './render';
import { sushi } from './restaurant';
import { field, riceFarmer } from './rice';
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

export function hireRunner(): Runner
{
    const { pose, job } = hireOne(simulation.crew);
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
    position.y = sushi.built ? groundY({ point: position }) : FY;
    person.rotation.y = pose.h;
    animPerson({ person, moving: pose.moving, dt, carrying: back.totalCount > 0 });
    back.layout(pose.h);
}

export const marketFacts = (): MarketFacts => ({
    restaurantOpen: sushi.built,
    counterOpen:    C1.enabled,
    sledOpen:       SLED.enabled,
    fieldBuilt:     field.built,
    farmerHired:    !!riceFarmer(),
    trainingBoost:  boost('training'),
    crewBoost:      boost('crew'),
});
