import { animPerson, moveEnt, Person, type Walker } from './characters';
import { C1, COUNTERS, SLED } from './counters';
import { boost } from './economy';
import { carrySlot, Holder } from './holder';
import { scene } from './render';
import { groundY } from './layout';
import { FISH_DROP, fishTray, ricePot, sushi } from './restaurant';
import { riceFarmer, fieldStack, stackStand, TO_POT } from './rice';
import { PILE_STAND, pile } from './stations';
import { FY, V, type XZ } from './util';

const RICE_WANTED_ITEMS_LENGTH         = 4;
const RICE_WANTED_RICE_ROOM_LIMIT      = 4;
const UPD_RUNNER_RUNNER_WAIT_THRESHOLD = 1.2;
const UPD_RUNNER_RUNNER_WAIT_LIMIT     = 3;
const WANT_THRESHOLD_LIMIT             = 4;

interface Target { pos: XZ; stock: Holder; h: number }

interface Runner extends Walker {
    g: Person;

    i:     number;
    back:  Holder;
    state: 'toPile' | 'load' | 'toTarget' | 'unload' | 'toStack' | 'loadRice' | 'toRice' | 'unloadRice';

    path: XZ[];
    bags: number;

    t:      number;
    // Time spent at the pile without picking anything up.
    wait:   number;
    target: Target | null;
}

const SIDE = [0, -0.7, 0.7];

const SHIRTS     = [0xFFC93C, 0x4FB3BF, 0xE86A92];
const beside     = (runner: Runner, at: XZ) => V(at.x + SIDE[runner.i], FY, at.z);
const besideSled = (runner: Runner, at: XZ) => V(at.x, FY, at.z + SIDE[runner.i]);

const tray = (runner: Runner): Target => ({ pos: beside(runner, V(FISH_DROP.x, FY, FISH_DROP.z - 0.1)), stock: fishTray, h: 0 });

// The kitchen line once the restaurant is open; otherwise the open counter with the fewest fillets.
function pickTarget(runner: Runner): Target
{
    if (sushi.built)
    {
        return tray(runner);
    }

    const counter = COUNTERS.filter(counter2 => counter2.enabled && counter2.dropPos).sort((first, second) => first.stock.totalCount - second.stock.totalCount)[0] ?? C1;

    return counter === SLED ? { pos: besideSled(runner, counter.dropPos!), stock: counter.stock, h: Math.PI / 2 } : { pos: beside(runner, counter.dropPos!), stock: counter.stock, h: 0 };
}

export const runners: Runner[] = [];

export function hireRunner(): Runner
{
    const runner: Runner = {
        g:      new Person(SHIRTS[runners.length]), i:      runners.length, h:      0, speed:  3.3, moving: false,
        state:  'toPile', t:      0, wait:   0, target: null, path:   [], bags:   0,
        back:   new Holder(i => carrySlot(runner, i), 8),
    };
    runner.g.position.copy(beside(runner, PILE_STAND));
    scene.add(runner.g);
    runners.push(runner);

    return runner;
}

export const runnersLoad = () => runners.reduce((total, runner) => total + runner.back.count('fish'), 0);
export const runnersRice = () => runners.reduce((total, runner) => total + runner.back.count('rice'), 0);

const pace = () => Math.min(2, boost(sushi.built ? 'crew' : 'training'));

const riceRoom = () => ricePot.cap - ricePot.totalCount - runners.reduce((total, runner) =>
{
    const chooseReduce = () =>
    {
        if (runner.bags <= 0)
        {
            return 0;
        }

        if (runner.state === 'toRice' || runner.state === 'unloadRice')
        {
            return runner.back.totalCount;
        }

        return runner.bags;
    };

    return total + (chooseReduce());
}, 0);

const fishRoom = (me: Runner) => fishTray.cap - fishTray.totalCount - runners.reduce((total, runner) => total + (runner !== me && (runner.state === 'toTarget' || runner.state === 'unload') ? runner.back.totalCount : 0), 0);

const riceWanted = (runner: Runner) =>
{
    if (!sushi.built || !riceFarmer() || fieldStack.items.length < RICE_WANTED_ITEMS_LENGTH || riceRoom() < RICE_WANTED_RICE_ROOM_LIMIT)
    {
        return false;
    }

    const fish = fishRoom(runner);

    return fish < runner.back.cap || riceRoom() / ricePot.cap > fish / fishTray.cap;
};

const toStack = (runner: Runner) => [...TO_POT].reverse().slice(1).map(vector => ({ x: vector.x, z: vector.z })).concat([stackStand(1 + runner.i)]);

export function updRunners(dt: number)
{
    for (const runner of runners)
    {
        updRunner(runner, dt);
    }
}

function updRunner(runner: Runner, dt: number)
{
    const factor = makeAdvanceAdvanceRunner6();

    function makeAdvanceAdvanceRunner6()
    {
        const factor = pace();
        advanceAdvanceRunner6();

        function advanceAdvanceRunner6()
        {
            runner.speed = 3.3 * factor;

            // A counter closing under them (the stage-up) sends them on to the kitchen line.
            advanceRunner6();

            function advanceRunner6()
            {
                if (runner.target && runner.target.stock !== fishTray && sushi.built)
                {
                    runner.target = tray(runner);

                    if (runner.state === 'unload')
                    {
                        runner.state = 'toTarget';
                    }
                }
            }
        }

        return factor;
    }

    if (runner.state === 'toPile')
    {
        const advanceLoad = () =>
        {
            if (moveEnt(runner, beside(runner, PILE_STAND), dt))
            {
                runner.state = 'load';
                runner.wait = 0;
            }
        };

        advanceLoad();
    }
    else if (runner.state === 'load' && runner.bags < 0)
    {
    // (fish the kitchen line had no room for, back on the pile; with the pile full, into the bin behind it)
        const advanceRunner5 = () =>
        {
            runner.h = Math.PI;
            runner.t -= dt;

            if (runner.t <= 0 && runner.back.items.length)
            {
                runner.t = 0.08 / factor;

                if (pile.hasRoom())
                {
                    pile.receive({ mesh: runner.back.take()!, dur: 0.25, arc: 0.7 });
                }
                else
                {
                    scene.remove(runner.back.take()!);
                }
            }

            if (!runner.back.totalCount)
            {
                runner.bags = 0;
            }
        };

        advanceRunner5();
    }
    else if (runner.state === 'load' && !runner.back.totalCount && riceWanted(runner))
    {
        const advanceRunner9 = () =>
        {
            runner.bags = Math.min(runner.back.cap, riceRoom());
            runner.state = 'toStack';
            runner.path = toStack(runner);
        };

        advanceRunner9();
    }
    else if (runner.state === 'toStack' || runner.state === 'toRice')
    {
        const advanceRunner7 = () =>
        {
            if (moveEnt(runner, runner.path[0], dt))
            {
                runner.path.shift();
            }

            if (!runner.path.length)
            {
                runner.state = runner.state === 'toStack' ? 'loadRice' : 'unloadRice';
                runner.wait = 0;
            }
        };

        advanceRunner7();
    }
    else
    {
        serveTarget();

        function serveTarget()
        {
            if (runner.state === 'loadRice')
            {
                const advanceRunner = () =>
                {
                    runner.h = 0;
                    runner.t -= dt;
                    runner.wait += dt;

                    // (bags it couldn't get into the rice pot go back on the stack first; with the stack full, into the bin by it)
                    if (runner.t <= 0 && runner.bags < 0 && runner.back.items.length)
                    {
                        runner.t = 0.08 / factor;

                        if (fieldStack.hasRoom())
                        {
                            fieldStack.receive({ mesh: runner.back.take()!, dur: 0.25, arc: 0.7 });
                        }
                        else
                        {
                            scene.remove(runner.back.take()!);
                        }
                    }
                    else if (runner.t <= 0 && runner.bags > runner.back.totalCount && fieldStack.items.length)
                    {
                        runner.t = 0.08 / factor;
                        runner.back.receive({ mesh: fieldStack.take()!, dur: 0.25, arc: 0.7 });
                        runner.wait = 0;
                    }

                    if (runner.bags < 0 ? !runner.back.totalCount : runner.back.totalCount >= runner.bags || (runner.wait > UPD_RUNNER_RUNNER_WAIT_THRESHOLD && !fieldStack.items.length))
                    {
                        if (runner.back.totalCount && runner.bags > 0)
                        {
                            runner.state = 'toRice';
                            runner.path = TO_POT.map(vector => ({ x: vector.x + SIDE[runner.i] * 0.5, z: vector.z }));
                        }
                        else
                        {
                            runner.bags = 0;
                            runner.state = 'toPile';
                        }
                    }
                };

                advanceRunner();
            }
            else if (runner.state === 'unloadRice')
            {
                const advanceRunner4 = () =>
                {
                    runner.h = 0;
                    runner.t -= dt;
                    runner.wait += dt;

                    if (runner.t <= 0 && runner.back.items.length && ricePot.hasRoom())
                    {
                        runner.t = 0.08 / factor;
                        ricePot.receive({ mesh: runner.back.take()!, dur: 0.25, arc: 0.8 });
                        runner.wait = 0;
                    }

                    if (runner.back.totalCount === 0)
                    {
                        runner.bags = 0;
                        runner.state = 'toPile';
                    }
                    // (someone else filled the pot meanwhile: the rest goes back on the stack, so the fish isn't held up)
                    else if (runner.wait > UPD_RUNNER_RUNNER_WAIT_LIMIT)
                    {
                        runner.bags = -1;
                        runner.state = 'toStack';
                        runner.path = toStack(runner);
                    }
                };

                advanceRunner4();
            }
            else if (runner.state === 'load')
            {
                const advanceRunner2 = () =>
                {
                    runner.h = Math.PI;
                    runner.t -= dt;
                    runner.wait += dt;

                    const want = !sushi.built || (fishRoom(runner) > runner.back.totalCount && (runner.back.totalCount > 0 || fishRoom(runner) >= WANT_THRESHOLD_LIMIT));

                    if (runner.t <= 0 && runner.back.hasRoom() && pile.items.length && want)
                    {
                        runner.t = 0.08 / factor;
                        runner.back.receive({ mesh: pile.take()!, dur: 0.25, arc: 0.7 });
                        runner.wait = 0;
                    }

                    if (!runner.back.hasRoom() || (runner.back.totalCount > 0 && runner.wait > UPD_RUNNER_RUNNER_WAIT_THRESHOLD && (!pile.items.length || !want)))
                    {
                        runner.target = pickTarget(runner);
                        runner.state = 'toTarget';
                    }
                };

                advanceRunner2();
            }
            else if (runner.state === 'toTarget')
            {
                const advanceRunner8 = () =>
                {
                    if (moveEnt(runner, runner.target!.pos, dt))
                    {
                        runner.state = 'unload';
                        runner.wait = 0;
                    }
                };

                advanceRunner8();
            }
            else
            {
                const advanceRunner3 = () =>
                {
                    const tg = runner.target!;
                    runner.h = tg.h;
                    runner.t -= dt;
                    runner.wait += dt;

                    if (runner.t <= 0 && runner.back.items.length && tg.stock.hasRoom())
                    {
                        runner.t = 0.08 / factor;
                        tg.stock.receive({ mesh: runner.back.take()!, dur: 0.25, arc: 0.8 });
                        runner.wait = 0;
                    }

                    if (runner.back.totalCount === 0)
                    {
                        runner.state = 'toPile';
                    }
                    // (stage 2: with the tray full and rice waiting on the stack, the rest of the fish goes back on the pile)
                    else if (sushi.built && runner.wait > 2 && !tg.stock.hasRoom() && riceWanted(runner))
                    {
                        runner.bags = -1;
                        runner.state = 'toPile';
                    }
                };

                advanceRunner3();
            }
        }
    }

    placeRunner();

    function placeRunner()
    {
        runner.g.position.y = sushi.built ? groundY({ point: runner.g.position }) : FY;
        runner.g.rotation.y = runner.h;
        animPerson({ person: runner.g, moving: runner.moving, dt, carrying: runner.back.totalCount > 0 });
        runner.back.layout(runner.h);
    }
}
